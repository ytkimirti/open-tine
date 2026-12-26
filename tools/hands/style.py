# How a real player carries the hand: from which finger plays what and when, the height of wrist and knuckles, the turn and tilt of the hand,
# how deep in the keys it sits and how high each finger waits. Learned from the filmed performances, asked for the jazz pianist among them.
import torch,torch.nn as nn,numpy as np,json,glob,sys,time,os
torch.set_num_threads(int(os.environ.get('TH','4'))); from keys import keyx,black
R=30; OFF=np.array([-48.,-24,-2,20,42]) # outward from the hand's middle, thumb first
OUT=['wrist','knuckle','yaw','roll','z','tip1','tip2','tip3','tip4','tip5','dx']; SC=np.array([20,16,9,8,18,12,14,14,12,14,14.])
def features(N,right,F,t0=0.,fps=R,ped=None):
    """N: notes of this hand [on,off,key,v,finger 0-4] -> F x 58, and the middle of the hand over time (outward mm)."""
    t=t0+np.arange(F)/fps; s=1 if right else -1; X=np.zeros((F,5,11),np.float32); num=np.zeros(F); den=np.zeros(F)+1e-9
    for on,off,k,v,f in N: w=np.exp(-np.maximum(0,np.maximum(on-t,t-off))/.12); num+=w*(s*keyx(int(k))-OFF[int(f)]); den+=w
    g=den>1e-6; c=np.interp(t,t[g],(num/den)[g]) if g.any() else np.zeros(F); w=np.hanning(9 if fps==30 else 17); w/=w.sum(); c=np.convolve(np.pad(c,len(w)//2,'edge'),w,'valid')
    for f in range(5):
        l=sorted([n for n in N if int(n[4])==f],key=lambda n:n[0]); 
        if not l: continue
        on=np.array([n[0] for n in l]); off=np.array([n[1] for n in l]); kx=np.array([s*keyx(int(n[2])) for n in l]); bl=np.array([float(black(int(n[2]))) for n in l]); v=np.array([n[3] for n in l]); i=np.searchsorted(on,t,side='right'); j=np.clip(i,0,len(l)-1); p=np.clip(i-1,0,len(l)-1); tn=np.where(i<len(l),on[j]-t,9.); ts=np.where(i>0,t-on[p],9.); down=(i>0)&(t<off[p]); te=np.where(down|(i==0),9.,t-off[p])
        a,b=np.exp(-tn/.12),np.exp(-tn/.5); X[:,f]=np.stack([down,a,b,np.exp(-ts/.12),np.exp(-te/.15),(kx[j]-c-OFF[f])/50*b,(kx[p]-c-OFF[f])/50*down,bl[j]*b,bl[p]*down,v[j]*b,v[p]*np.exp(-ts/.5)],-1)
    al=np.array(sorted(n[0] for n in N)); tn=np.array([min((al[al>x]-x).min() if (al>x).any() else 4,4) for x in t[::3]]).repeat(3)[:F] if len(al) else np.full(F,4.); 
    return np.c_[X.reshape(F,55),c/300,np.gradient(c)*fps/500,np.sqrt(tn)].astype(np.float32),c
class Style(nn.Module):
    def __init__(s,w=96):
        super().__init__(); s.who=nn.Embedding(15,16); s.i=nn.Conv1d(74,w,1); s.b=nn.ModuleList([nn.Sequential(nn.GELU(),nn.Conv1d(w,w,5,padding=2*d,dilation=d),nn.GELU(),nn.Dropout(.1),nn.Conv1d(w,w,1)) for d in (1,2,4,8,16,4,1)]); s.o=nn.Conv1d(w,len(OUT),1)
    def forward(s,x,who): h=s.i(torch.cat([x,s.who(who)[:,None].expand(-1,x.shape[1],-1)],-1).transpose(1,2)); 
    def forward(s,x,who):
        h=s.i(torch.cat([x,s.who(who)[:,None].expand(-1,x.shape[1],-1)],-1).transpose(1,2))
        for b in s.b: h=h+b(h)
        return s.o(h).transpose(1,2)
def load(p):
    from fe_lab import label,FPS,TIP; from scipy.signal import savgol_filter as sg
    J,n,ped,(a,b),g=label(p); J=J.copy(); J[...,1]=(J[...,1]-b)/a; ok=[(x[0]//5,int((m[0]+.05)*FPS),TIP[x[0]%5]) for m,x in zip(n,g) if not black(m[2]) and m[0]*FPS<J.shape[1]-9 and x[1]<12]; w0=np.median([J[k][2] for k in ok]); z0=np.median([J[k][0] for k in ok]); T=int(J.shape[1]/FPS*R)-2; f=np.arange(T)/R; r=[]
    for h in (0,1):
        s=1 if h else -1; M=sg(J[h],7,2,axis=0); M=np.stack([np.interp(f,np.arange(len(M))/FPS,M[:,j,d]) for j in range(21) for d in range(3)],-1).reshape(-1,21,3); mc=M[:,[5,9,13,17]]; fw=mc.mean(1)-M[:,0]; la=mc[:,3]-mc[:,0]
        N=[(m[0],m[1],m[2],m[3]/127,x[0]%5) for m,x in zip(n,g) if x[0]//5==h]
        if len(N)<20: continue
        X,c=features(N,h==1,T); Yv=np.c_[M[:,0,2]-w0,mc[...,2].mean(1)-w0,np.degrees(np.arctan2(s*fw[:,1],-fw[:,0])),np.degrees(np.arctan2(la[:,2],np.hypot(la[:,0],la[:,1]))),mc[...,0].mean(1)-z0,M[:,TIP,2]-w0,s*mc[:,1:3,1].mean(1)-c]
        act=np.zeros(T,bool)
        for m in N: act[max(0,int((m[0]-.6)*R)):int((min(m[1],m[0]+3)+.4)*R)]=True
        act&=(np.abs(Yv[:,10])<90)&(Yv[:,0]<160)&(Yv[:,0]>-60); r.append((X,(Yv/SC).astype(np.float32),act))
    return r
def ask(N,right,T,who=0,fps=60,net=None):
    if net is None: net=Style(); net.load_state_dict(torch.load('style.pt',weights_only=False)['m']); net.eval()
    F=int(T*R)+2; X,c=features(N,right,F); 
    with torch.no_grad(): y=net(torch.tensor(X)[None],torch.tensor([who]))[0].numpy()*SC
    return y,c
if __name__=='__main__':
    meta={m['piece_id']:m['subject_id'] for m in json.load(open('fe/metadata.json'))}; ids=sorted(int(f.split('/')[-1][:-4]) for f in glob.glob('fe/[0-9]*.npz')); import multiprocessing as mp
    if not os.path.exists('style.data.npy'):
        with mp.Pool(6) as p: D=[(i,meta[i],*x) for i,r in zip(ids,p.map(load,ids)) for x in r]
        np.save('style.data.npy',np.array(D,dtype=object),allow_pickle=True)
    D=np.load('style.data.npy',allow_pickle=True); val={10,7,16}; tr=[d for d in D if d[0] not in val]; va=[d for d in D if d[0] in val]; pr=np.array([len(d[2])*(5. if d[1]==0 else 1.) for d in tr]); pr/=pr.sum(); print('frames',sum(len(d[2]) for d in tr),flush=True)
    MIN=float(sys.argv[1]); net=Style(); opt=torch.optim.AdamW(net.parameters(),lr=2e-3,weight_decay=.02); t0=time.time(); st=0; L=300
    while (e:=(time.time()-t0)/60)<MIN:
        for g in opt.param_groups: g['lr']=2e-3*min(1,st/100)*max(.02,.5+.5*np.cos(np.pi*e/MIN))
        k=np.random.choice(len(tr),32,p=pr); i=[np.random.randint(0,max(1,len(tr[a][2])-L)) for a in k]; b=lambda q,dt=torch.float32:torch.tensor(np.stack([np.pad(tr[a][q][j:j+L],[(0,L-len(tr[a][q][j:j+L]))]+[(0,0)]*(tr[a][q].ndim-1)) for a,j in zip(k,i)]),dtype=dt)
        X,Yt,A=b(2),b(3),b(4); net.train(); y=net(X,torch.tensor([tr[a][1] if np.random.rand()>.1 else np.random.randint(15) for a in k])); d=(y-Yt); dv=(y[:,1:]-y[:,:-1]-Yt[:,1:]+Yt[:,:-1])*6; hu=lambda x:torch.sqrt(x*x+.04)-.2; l=(hu(d).mean(-1)*A).sum()/A.sum()+.5*(hu(dv).mean(-1)*A[:,1:]).sum()/A.sum(); opt.zero_grad(); l.backward(); nn.utils.clip_grad_norm_(net.parameters(),1.); opt.step(); st+=1
        if st%400==0 or (time.time()-t0)/60>=MIN:
            net.eval(); s=[]
            for d in va:
                with torch.no_grad(): y=net(torch.tensor(d[2])[None],torch.tensor([d[1]]))[0].numpy(); 
                a=d[4]; s.append((d[0],[round(float(np.corrcoef(y[a][:,q],d[3][a][:,q])[0,1]),2) for q in range(11)],[round(float(y[a][:,q].std()/d[3][a][:,q].std()),2) for q in range(11)]))
            print(st,round(e,1),round(float(l),3),*['\n   %d r %s spread %s'%x for x in s if x[0]!=16],flush=True); gain=np.mean([[d[3][d[4]][:,q].std() for q in range(11)] for d in va if d[1]==0],0); torch.save(dict(m=net.state_dict(),real=gain),'style.pt')
