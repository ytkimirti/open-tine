"""The correction's ear. Fits a grand piano to one recording from the notes we already trust, then says for any note how much better or worse it makes the recording explained."""
import json,os,sys,numpy as np,torch,soundfile as sf,scipy.signal as ss
H=os.path.dirname(os.path.abspath(__file__)); SR=22050; N=4096; HOP=512; FMAX=5500; Fr=SR/N; BINS=int(FMAX/Fr); PM=32; N2=1024; H2=128; win=np.hanning(N); win2=np.hanning(N2)
J=json.load(open(H+'/table.json')); KT=J['keys']; V=np.array(J['V'],float); pad=lambda z,v=0.:(list(z[:PM])+[v]*PM)[:PM]
AMP=np.log(np.array([[pad(q) for q in k['amp'][2]] for k in KT])+1e-12)+np.log(np.array([pad([(a*a+b*b)**.5 for a,b in zip(k['l'],k['r'])]) for k in KT])+1e-12)[:,None] # key, strength, overtone
WY=np.zeros((88,PM,6))
for a,k in enumerate(KT):
    for j,z in enumerate(k['ways'][:PM]): WY[a,j]=[z[1],z[3],z[5],*[z[6+2*y]**2+z[7+2*y]**2+z[12+2*y]**2+z[13+2*y]**2 for y in range(3)]]
    for j in range(len(k['ways']),PM): WY[a,j]=WY[a,len(k['ways'])-1]
F0=np.array([k['f0'] for k in KT]); BB=np.array([k['B'] for k in KT]); jj=np.arange(1,PM+1)
def spec(x,n,h,w,bins): F=(len(x)-n)//h+1; return np.concatenate([np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(x,n)[::h][i:i+800]*w,axis=-1)[:,:bins])**2 for i in range(0,F,800)]).astype(np.float32)/(w.sum()/2)**2
def load(f):
    x,sr=sf.read(f,dtype='float32',always_2d=True); g=np.gcd(sr,SR); x=ss.resample_poly(x,SR//g,sr//g,axis=0); x=x/np.sqrt((x**2).mean())*.05; p=np.zeros((N//2,x.shape[1]),np.float32); y=np.concatenate([p,x,p]); S=sum(spec(y[:,c],N,HOP,win,BINS+4) for c in range(x.shape[1])); p=np.zeros((N2//2,x.shape[1]),np.float32); y=np.concatenate([p,x,p]); S2=sum(spec(y[:,c],N2,H2,win2,int(FMAX/SR*N2)+3) for c in range(x.shape[1])); return S,S2
def lobe(d): d=np.abs(d)+1e-9; return (np.sinc(d)/(1-d*d+1e-12))**2
CUM=np.cumsum(win)/win.sum()
def tuning(S,notes):
    """cents per key, from the loudest clean overtones, smoothed over the keyboard"""
    got={}; L=np.log(S+1e-12)
    for k,t,e,v,*_ in notes:
        fr=int((t+.12)*SR/HOP)
        if fr>=len(S) or e-t<.1: continue
        for j in range(1,9):
            f=j*F0[k-21]*np.sqrt(1+BB[k-21]*j*j); r=max(f*.018,2*Fr); a,b=int((f-r)/Fr),int((f+r)/Fr)+2
            if f>4500 or b-a<3: continue
            p=a+int(np.argmax(S[fr,a:b]))
            if p<=a or p>=b-1 or S[fr,p]<60*np.median(S[fr,max(1,p-40):p+40]): continue
            u,w,z=L[fr,p-1:p+2]; got.setdefault(k,[]).append(1200*np.log2((p+.5*(u-z)/(u-2*w+z))*Fr/f))
    al=np.concatenate([np.clip(q,-40,40) for q in got.values()]) if got else np.zeros(1); m=np.median(al); K=np.arange(21,109); num=np.full(88,m*4.); den=np.full(88,4.)
    for k,q in got.items(): w=len(q)*np.exp(-.5*((K-k)/1.2)**2); num+=w*np.median(q); den+=w
    return num/den
class Ear:
    def __init__(o,audio,dur=None):
        o.S,o.S2=load(audio); o.T=len(o.S); o.tc=np.arange(o.T)*HOP/SR; fl=np.quantile(o.S[:, :BINS],.04,axis=0)*3+1e-10; o.floor=np.exp(np.convolve(np.pad(np.log(fl),25,'edge'),np.ones(51)/51,'valid')).astype(np.float32); c=np.cumsum(np.pad(o.S[:,:BINS],((0,0),(41,40)),'edge'),1); o.haze=((c[:,80:]-np.pad(c[:,:-81],((0,0),(1,0)))[:,:c.shape[1]-80])/80)[:,:BINS].astype(np.float32); pk=o.S.max(1); o.env=np.maximum(np.array([pk[max(0,i-20):i+21].max() for i in range(o.T)]),pk.max()*1e-5).astype(np.float32); o.p=None
    def tracks(o,notes,span=5.,step=1):
        """index lists: which note, overtone, frame, bin of the peak, time since blow, time since damper, window weight; and the shares of the bins around the peak"""
        I=[[] for _ in range(7)]; Gs=[]
        for i,(k,t,e,v) in enumerate(notes):
            f=o.fq[k-21]; loud=AMP[k-21,np.searchsorted(V,min(v,126))]; js=np.where((f<FMAX-4*Fr)&(f>25)&(loud>loud.max()-7.5))[0]; a=max(0,int((t-N/2/SR*.8)*SR/HOP)); b=min(o.T,int(min(t+span,e+.7)*SR/HOP)+1); fr=np.arange(a+(-a)%step,b,step); c=np.interp((o.tc[fr]-t)*SR/N+.5,np.arange(N)/N,CUM); ok=c>.02; fr=fr[ok]; c=c[ok]
            if not len(fr): continue
            nf=len(fr); bf=f[js]/Fr; b0=np.round(bf).astype(int); n=len(js); I[0].append(np.full(n*nf,i)); I[1].append(np.repeat(js,nf)); I[2].append(np.tile(fr,n)); I[3].append(np.repeat(b0,nf)); I[4].append(np.tile(np.maximum(o.tc[fr]-t,0),n)); I[5].append(np.tile(np.maximum(o.tc[fr]-e,0),n)); I[6].append(np.tile(2*np.log(c),n)); Gs.append(np.repeat(lobe(b0[:,None]+np.arange(-1,2)-bf[:,None]),nf,0))
        return ([np.concatenate(z) for z in I],np.concatenate(Gs)) if Gs else ([np.zeros(0,int)]*7,np.zeros((0,3)))
    @staticmethod
    def curve(p,x,lo,hi):
        n=p.shape[-1]; u=((x-lo)/(hi-lo)*(n-1)).clamp(0,n-1.001); i=u.long(); r=u-i; return p[...,i]*(1-r)+p[...,i+1]*r
    def params(o,n):
        z=torch.zeros; return dict(gain=z(1),eq=z(24),reg=z(6,8),own=z(88,PM),edge=z(8),df=z(8),ds=z(8),odf=z(88),dv=z(n),rel=torch.full((8,),np.log(9.)),wet=torch.full((8,),-3.5),rt=torch.full((8,),np.log(1.2)),nf=z(12),hz=torch.tensor([-5.]),kn=torch.full((12,),-9.),ks=torch.tensor([1.5]))
    def surfaces(o,p):
        """per key and overtone: level, growth with strength, fades"""
        lf=torch.log(torch.tensor(np.clip(o.fq,25,FMAX),dtype=torch.float32)); A,B=np.log(25),np.log(FMAX); kz=(torch.arange(88.)/88*5).clamp(max=4.999); i=kz.long(); r=(kz-i)[:,None]; reg=torch.stack([Ear.curve(q,lf,A,B) for q in p['reg']]); reg=reg[i,torch.arange(88)]*(1-r)+reg[i+1,torch.arange(88)]*r
        return p['gain']+Ear.curve(p['eq'],lf,A,B)+reg+p['own'],Ear.curve(p['edge'],lf,A,B),Ear.curve(p['df'],lf,A,B)+p['odf'][:,None],Ear.curve(p['ds'],lf,A,B)+p['odf'][:,None],torch.exp(Ear.curve(p['rel'],lf,A,B)),Ear.curve(p['wet'],lf,A,B),torch.exp(Ear.curve(p['rt'],lf,A,B))
    def energy(o,p,sf_,k,v,j,since,lift,lw):
        L,E,DF,DS,R,W,RT=sf_; v=v.clamp(2,127); u=torch.bucketize(v,o.V).clamp(1,len(V)-1); r=(v-o.V[u-1])/(o.V[u]-o.V[u-1]); a=o.A[k,u-1,j]*(1-r)+o.A[k,u,j]*r; w=o.W[k,j]; fast=torch.sigmoid((torch.log(w[:,:3])-1.4)*2); rate=w[:,:3]*torch.exp(DF[k,j][:,None]*fast+DS[k,j][:,None]*(1-fast)); e=(w[:,3:]*torch.exp(-2*rate*since[:,None])).sum(1)
        und=(k>=68)*1.; rr=torch.exp(W[k,j]); d=(1-rr)*torch.exp(-2*R[k,j]*lift*(1-und))+rr*torch.exp(-13.8*lift/RT[k,j]); return torch.exp((2*(a+L[k,j]+E[k,j]*(v-64)/20)+lw).clamp(-60,20))*e*d
    def base(o,p,on,vel,step=1):
        x=torch.log((torch.arange(BINS)+.5)*Fr); A,B=np.log(25),np.log(FMAX); M=torch.tensor(o.floor)*torch.exp(Ear.curve(p['nf'],x,A,B))+torch.exp(p['hz'])*torch.tensor(o.haze); K=torch.zeros(o.T).index_add_(0,on[1],torch.exp(p['ks']*2*torch.log(vel[on[0]]/64))*on[2]); return M[::step]+K[::step,None]*torch.exp(Ear.curve(p['kn'],x,A,B))
    def fit(o,notes,it=80,seed=0):
        """notes: [key, blow, damper down, strength]"""
        torch.manual_seed(seed); torch.set_num_threads(int(os.environ.get('TH','1')))
        c=tuning(o.S[:,:BINS],notes); o.fq=np.stack([jj*F0[k]*2**(c[k]/1200)*np.sqrt(1+BB[k]*jj*jj) for k in range(88)]); o.V=torch.tensor(V,dtype=torch.float32); o.A=torch.tensor(AMP,dtype=torch.float32); o.W=torch.tensor(WY,dtype=torch.float32)
        I,G=o.tracks(notes,step=2); Tf=(o.T+1)//2; key=np.array([n[0]-21 for n in notes]); T_=lambda z,l=False:torch.tensor(z,dtype=torch.long if l else torch.float32); ni=T_(I[0],1); k=T_(key,1)[ni]; j=T_(I[1],1); cell=[T_(I[2]//2*BINS+I[3]+q,1) for q in (-1,0,1)]; G=[T_(G[:,q]) for q in range(3)]; si,li,lw=map(T_,I[4:]); vel=T_([n[3] for n in notes]); p=o.params(len(notes)); 
        a=[];
        for i,n in enumerate(notes):
            f=np.arange(max(0,int((n[1]-N/2/SR)*SR/HOP)),min(o.T,int((n[1]+N/2/SR)*SR/HOP)+1)); a.append((np.full(len(f),i),f,win[np.clip(((n[1]-o.tc[f])*SR+N/2).astype(int),0,N-1)]**2))
        o.onx=[T_(np.concatenate([z[0] for z in a]),1),T_(np.concatenate([z[1] for z in a]),1),T_(np.concatenate([z[2] for z in a]))]
        S=torch.tensor(o.S[::2,:BINS]); sm=lambda Z:.5*Z+.25*(torch.nn.functional.pad(Z,(1,0))[:,:-1]+torch.nn.functional.pad(Z,(0,1))[:,1:]); lS=torch.log(sm(S)+1e-12); env=torch.log(torch.tensor(o.env[::2]))[:,None]; 
        with torch.no_grad(): p['gain'][0]=.5*np.log(o.S[::2,:BINS].sum()/1.5/float(o.energy(p,o.surfaces(p),k,vel[ni],j,si,li,lw).sum()))
        for q in p.values(): q.requires_grad_(True)
        lr=dict(gain=.05,eq=.06,reg=.03,own=.05,edge=.03,df=.05,ds=.05,odf=.03,dv=1.,rel=.08,wet=.08,rt=.05,nf=.05,hz=.08,kn=.15,ks=.03); op=torch.optim.Adam([dict(params=[p[q]],lr=lr[q]) for q in p],betas=(.8,.95))
        for s in range(it):
            for g,q in zip(op.param_groups,p): g['lr']=lr[q]*min(1,(it-s)/(it*.4))
            v=vel+p['dv']; e=o.energy(p,o.surfaces(p),k,v[ni],j,si,li,lw); M=torch.zeros(Tf*BINS).index_add_(0,cell[0],e*G[0]).index_add_(0,cell[1],e*G[1]).index_add_(0,cell[2],e*G[2]).reshape(Tf,BINS)+o.base(p,o.onx,v.clamp(2,127),2); lM=torch.log(sm(M)+1e-12); w=((torch.maximum(lS,lM.detach())-env)/2.3+4.5).clamp(0,3)/3; r=lS-lM+.25; loss=(w*(torch.sqrt(r*r+.09)-.3)).sum()/w.sum()
            pen=(p['own']**2).mean()*.15+(p['reg']**2).mean()*.05+(p['odf']**2).mean()*.05+(p['dv']**2).mean()*.0006+(p['edge']**2).mean()*.3+sum(((p[q][1:]-p[q][:-1])**2).mean() for q in ('eq','df','ds','rel','wet','rt','nf','kn'))*.02; op.zero_grad(); (loss+pen).backward(); op.step()
            with torch.no_grad(): p['wet'].clamp_(-7,-.7); p['rt'].clamp_(np.log(.3),np.log(4)); p['rel'].clamp_(np.log(1),np.log(40)); p['hz'].clamp_(-9,-2); p['edge'].clamp_(-.15,.5)
        o.p={q:z.detach() for q,z in p.items()}; o.loss=float(loss.detach())*4.34; o.vel=(vel+o.p['dv']).clamp(2,127).numpy(); o.sf=[z.detach() for z in o.surfaces(o.p)]; o.notes=[[*n[:3],float(v)] for n,v in zip(notes,o.vel)]; return o
    def picture(o):
        """the whole recording as the model hears it, every frame"""
        I,G=o.tracks(o.notes); e=o.eval(I,np.array([n[0] for n in o.notes])[I[0]],o.vel[I[0]]); M=o.base(o.p,o.onx,torch.tensor(o.vel,dtype=torch.float32)).numpy().astype(np.float64)
        for q in range(3): M.ravel()[:]+=np.bincount(I[2]*BINS+I[3]+q-1,e*G[:,q],M.size)
        o.M=M; return M
    def eval(o,I,key,v):
        T_=lambda z,l=False:torch.tensor(z,dtype=torch.long if l else torch.float32); return o.energy(o.p,o.sf,T_(np.broadcast_to(key,I[1].shape)-21,1),T_(np.broadcast_to(v,I[1].shape).copy()),T_(I[1],1),T_(I[4]),T_(I[5]),T_(I[6])).numpy()
if __name__=='__main__':
    import pickle,time; sys.path.insert(0,H); from score import *; pass
    for i in sys.argv[1:]:
        d=pickle.load(open(f'cache/tk/{i}.pkl','rb')); n,p=split(d['notes']); t=time.time(); E=Ear(f'data/clip/{i}.wav'); t1=time.time(); E.fit([x[:4] for x in held(n,p)]); print(i,len(n),f'load {t1-t:.0f} s fit {time.time()-t1:.0f} s, error {E.loss:.2f} dB', 'dv sd %.1f'%float(E.p['dv'].std()),'haze %.1f'%float(E.p['hz']),'rel',np.exp(E.p['rel'].numpy()).round(1),'wet',E.p['wet'].numpy().round(1)); cl=[x[:4] for x in held(T[i]['notes'],T[i]['pedal'])]; cl=[[k,a+align(T[i]['notes'],n),b,v] for k,a,b,v in cl]; E.fit(cl); print('   with the exact notes',round(E.loss,2))
