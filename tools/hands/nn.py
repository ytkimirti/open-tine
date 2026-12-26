# Learns from filmed pianists which hand and finger takes each note, from the notes around it. Used to steer the solver, which still decides.
import torch,torch.nn as nn,torch.nn.functional as Fn,numpy as np,json,glob,sys,time,os
torch.set_num_threads(int(os.environ.get('TH','5'))); from keys import keyx,black
KX=np.array([keyx(m) if 21<=m<=108 else 0 for m in range(128)]); BL=np.array([float(black(m)) for m in range(128)])
def feats(on,off,key,v):
    d=np.clip(off-on,.02,3); prev=np.diff(on,prepend=on[0]-1).clip(0,2); nx=np.diff(on,append=on[-1]+1).clip(0,2); pc=np.eye(12)[key%12]
    return np.c_[KX[key]/300,BL[key],np.log(d),v,np.sqrt(prev),np.sqrt(nx),pc].astype(np.float32)
class Net(nn.Module):
    def __init__(s,d=128,h=4,L=4):
        super().__init__(); s.inp=nn.Linear(18,d); s.h=h; s.bias=nn.Sequential(nn.Linear(9,48),nn.GELU(),nn.Linear(48,h)); s.L=nn.ModuleList([nn.ModuleDict(dict(n1=nn.LayerNorm(d),qkv=nn.Linear(d,3*d),o=nn.Linear(d,d),n2=nn.LayerNorm(d),f=nn.Sequential(nn.Linear(d,3*d),nn.GELU(),nn.Dropout(.1),nn.Linear(3*d,d)))) for _ in range(L)]); s.out=nn.Sequential(nn.LayerNorm(d),nn.Linear(d,10)); s.dr=nn.Dropout(.1)
    def forward(s,x,on,off,kx,mask):
        dt=on[:,None]-on[:,:,None]; dk=(kx[:,None]-kx[:,:,None])/100; ov=((off[:,:,None]>on[:,None]+.02)&(on[:,:,None]<=on[:,None])).float(); ov2=ov.transpose(1,2); a=dt.abs()
        r=torch.stack([dk.clamp(-4,4),dk.abs().clamp(0,4),torch.sign(dt)*torch.sqrt(a.clamp(0,4)),torch.exp(-a/.06),torch.exp(-a/.3),torch.exp(-a/1.2),ov,ov2,torch.sign(dk)*torch.exp(-dk.abs()*2)],-1)
        b=s.bias(r).permute(0,3,1,2)-2*(a[:,None]/2).clamp(0,8); b=b.masked_fill(~mask[:,None,None],-1e9); h=s.inp(x); B,N,D=h.shape
        for l in s.L: q,k,v=l['qkv'](l['n1'](h)).reshape(B,N,3,s.h,D//s.h).permute(2,0,3,1,4); w=torch.softmax(q@k.transpose(-1,-2)/(D//s.h)**.5+b,-1); h=h+s.dr(l['o']((w@v).transpose(1,2).reshape(B,N,D))); h=h+s.dr(l['f'](l['n2'](h)))
        return s.out(h)
def piece(p):
    d=json.load(open(p)); n=np.array(d['notes']); l=np.array(d['lab']); return dict(on=n[:,0],off=n[:,1],key=n[:,2].astype(int),v=n[:,3],y=(l[:,0]*5+l[:,1]-1).astype(int),ok=(l[:,2]<12)&(l[:,3]>5))
def batch(ps,idx,N,aug):
    X,O,F_,K,Y,M=[],[],[],[],[],[]
    for p,i in idx:
        q=ps[p]; s=slice(i,i+N); key=q['key'][s].copy(); y=q['y'][s].copy(); v=q['v'][s]; st=1.
        if aug and np.random.rand()<.5: key=124-key; y=(1-y//5)*5+y%5
        if aug: sh=12*np.random.randint(-1,2); key=key+sh if key.min()+sh>=21 and key.max()+sh<=108 else key; st=np.exp(np.random.randn()*.15); v=np.clip(v+np.random.randn()*.08,0,1)
        key=np.clip(key,21,108); on=(q['on'][s]-q['on'][i])*st; off=on+(q['off'][s]-q['on'][s])*st*(np.exp(np.random.randn(len(on))*.25) if aug else 1); n=len(on); pad=N-n; P=lambda a,c=0:np.pad(a,[(0,pad)]+[(0,0)]*(a.ndim-1),constant_values=c)
        X.append(P(feats(on,off,key,v))); O.append(P(on,1e4)); F_.append(P(off,1e4)); K.append(P(KX[key])); Y.append(P(np.where(q['ok'][s],y,-100),-100)); M.append(P(np.ones(n,bool),False))
    T=lambda a,t=torch.float32:torch.tensor(np.stack(a),dtype=t); return T(X),T(O),T(F_),T(K),T(M,torch.bool),T(Y,torch.long)
def predict(net,q,N=120):
    net.eval(); n=len(q['on']); out=np.zeros((n,10)); w=np.zeros(n)
    with torch.no_grad():
        for i in range(0,max(1,n-N//2),N//2):
            p=torch.zeros(1)
            for m in (0,1):
                qq=dict(q,y=np.zeros(n,int),ok=np.ones(n,bool)); 
                if m: qq['key']=124-q['key']
                X,O,F_,K,M,_=batch([qq],[(0,i)],N,False); r=torch.softmax(net(X,O,F_,K,M),-1)[0].numpy(); k=min(N,n-i); r=r[:k]; r=np.concatenate([r[:,5:],r[:,:5]],1) if m else r; e=np.minimum(np.arange(k)+1,k-np.arange(k)).clip(1,64)[:,None]; out[i:i+k]+=r*e; w[i:i+k]+=e[:,0]
    return out/w[:,None]
if __name__=='__main__':
    ids=sorted(int(f.split('/')[-1][:-5]) for f in glob.glob('fe/[0-9]*.json')); val=[7,10,16,81]; ps=[piece(f'fe/{i}.json') for i in ids]; tr=[k for k,i in enumerate(ids) if i not in val]; va=[k for k,i in enumerate(ids) if i in val]
    size=np.array([len(ps[k]['on']) for k in tr]); jazz={7,8,9,10,11,13,14,95,44,45}; pr=size*np.array([4. if ids[k] in jazz else 1. for k in tr]); pr/=pr.sum(); print('train notes',size.sum(),'pieces',len(tr),flush=True)
    N,Bz,MIN=120,24,float(sys.argv[1]); net=Net(); opt=torch.optim.AdamW(net.parameters(),lr=1.2e-3,weight_decay=.03); t0=time.time(); st=0; best=0
    while (e:=(time.time()-t0)/60)<MIN:
        for g in opt.param_groups: g['lr']=1.2e-3*min(1,st/150)*max(.03,.5+.5*np.cos(np.pi*e/MIN))
        idx=[(k,np.random.randint(0,max(1,len(ps[k]['on'])-N//2))) for k in np.random.choice(tr,Bz,p=pr)]; net.train(); *x,y=batch(ps,idx,N,True); l=Fn.cross_entropy(net(*x).flatten(0,1),y.flatten(),ignore_index=-100,label_smoothing=.03); opt.zero_grad(); l.backward(); nn.utils.clip_grad_norm_(net.parameters(),1.); opt.step(); st+=1
        if st%250==0 or (time.time()-t0)/60>=MIN:
            r=[]
            for k in va: q=ps[k]; p=predict(net,q).argmax(1); o=q['ok']; h=(p//5==q['y']//5); r.append((ids[k],round(float(h[o].mean()),3),round(float((p==q['y'])[o][h[o]].mean()),3)))
            print(st,round(e,1),round(float(l),3),r,flush=True); torch.save(net.state_dict(),'nn.pt')
