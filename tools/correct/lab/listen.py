"""listen.py <out dir> <wav> ... : Transkun's own notes, plus how strongly each of two checkpoints believes in an onset on every key at every moment (also where it said no)."""
import sys,os,pickle,numpy as np,torch,soundfile as sf,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import notes as N
from transkun import CRF
AUG=os.path.dirname(os.path.abspath(__file__))+'/aug'
def nets():
    import glob; c=glob.glob(AUG+'/**/*.conf',recursive=True); w=glob.glob(AUG+'/**/*.pt',recursive=True); return [N.load(),N.load(w[0],c[0])]
def curves(net,ctx):
    S=net.scorer(ctx)[0].flatten(-2,-1); T,K=S.shape[0],S.shape[-1]                 # end, begin, key
    m=torch.full((T,T),True).tril()[...,None]; Z=S.masked_fill(~m,-99.); O,E=Z.max(0); return S,O.numpy().astype(np.float16),E.numpy().astype(np.int16)
def window(ns,x,i):
    out={}; cx=[]
    for q,net in enumerate(ns):
        c=N.features(net,x,i*N.HOP-N.EDGE); cx.append(c); S,O,E=curves(net,c); out[f'O{q}'],out[f'E{q}']=O,E; del S; out[f'n{q}']=N.decode([(net,c,1.)])
    net=ns[0]; keys=net.targetMIDIPitch; O=torch.tensor(out['O0'].astype(np.float32)); ob=[]; out['keys']=list(keys)
    # velocity and exact time for every onset peak worth a second look, also the rejected ones
    P=(O>-12)&(O>=torch.nn.functional.pad(O,(0,0,1,0))[:-1])&(O>=torch.nn.functional.pad(O,(0,0,0,1))[1:]); b,k=P.nonzero(as_tuple=True); e=torch.tensor(out['E0'].astype(np.int64))[b,k]
    A,B=cx[0][0,k,b],cx[0][0,k,e]; f=torch.cat([A,B,A*B],-1); v,p=net.refinedOFPredictor(f).chunk(2,-1); vel=net.velocityPredictor(f).argmax(-1); of=((torch.distributions.ContinuousBernoulli(logits=v).mean-.5)/.99).clamp(-.5,.5); dt=net.hopSize/N.SR; t0=i*N.HOP-N.EDGE
    out['peaks']=np.stack([np.array(keys)[k.numpy()],t0+(b.numpy()+of[:,0].numpy())*dt,t0+(e.numpy()+of[:,1].numpy())*dt,vel.numpy(),O[b,k].numpy(),torch.tensor(out['O1'].astype(np.float32))[(b[None]+torch.arange(-2,3)[:,None]).clamp(0,O.shape[0]-1),k].amax(0).numpy()],1); return out
if __name__=='__main__':
    d=sys.argv[1]; J=int(os.environ.get('JOBS','8')); fs=[f for f in sys.argv[2:] if not os.path.exists(f"{d}/{os.path.basename(f)[:-4]}.pkl")]; ns=nets(); x={}; items=[]
    for f in fs: y,sr=sf.read(f,dtype='float32'); assert sr==44100; x[f]=np.stack([y,y]) if y.ndim==1 else y.T; items+=[(f,i) for i in range(int(np.ceil(x[f].shape[1]/sr/N.HOP)))]
    t=time.time(); R=N.fork_map(lambda q:window(ns,x[q[0]],q[1]),items,J); G={}
    for (f,i),r in zip(items,R): G.setdefault(f,{})[i]=r
    for f,w in G.items():
        n=[N.stitch({i:r[f'n{q}'] for i,r in w.items()}) for q in (0,1)]; pickle.dump(dict(notes=n[0],aug=n[1],win=w,dur=x[f].shape[1]/44100),open(f"{d}/{os.path.basename(f)[:-4]}.pkl",'wb')); print(os.path.basename(f),len(n[0]),len(n[1]),flush=True)
    print(f'{time.time()-t:.0f} s for {len(items)*8} s of audio')
