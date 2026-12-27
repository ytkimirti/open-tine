"""views.py <clip id> : the same two checkpoints on the clip played a semitone faster and slower, as extra votes. Keeps only how strongly each key is believed to start, on the clip's own clock"""
import sys,os,pickle; sys.path.insert(0,'lab'); import numpy as np,torch,scipy.signal as ss,soundfile as sf; import listen; import notes as N
torch.set_num_threads(1); i=sys.argv[1]; J=int(os.environ.get('JOBS','1')); os.makedirs('cache/ve',exist_ok=True); ns=listen.nets(); y,sr=sf.read(f'data/clip/{i}.wav',dtype='float32',always_2d=True); out={}
with torch.inference_mode():
    for s,(u,d) in {1:(101,107),-1:(107,101)}.items():
        x=ss.resample_poly(y,u,d,axis=0).T.astype(np.float32); r=d/u; dt=ns[0].hopSize/N.SR; n=int(np.ceil(x.shape[1]/sr/N.HOP)); full=[]; ends=[]
        def one(w):
            o=[]; g=[]; a=int(round(N.EDGE/dt)); z=slice(a,a+int(round(N.HOP/dt)))
            for net in ns: S,O,E=listen.curves(net,N.features(net,x,w*N.HOP-N.EDGE)); o.append(O); g.append(E); del S
            return np.stack(o)[:,z],((w*N.HOP-N.EDGE+np.stack(g)[:,z]*dt)*r).astype(np.float32)
        q=N.fork_map(one,list(range(n)),J) if J>1 else [one(w) for w in range(n)]; full=[y_[0] for y_ in q]; ends=[y_[1] for y_ in q]
        keys=list(ns[0].targetMIDIPitch); out[s]=dict(O=full,E=ends,r=r,dt=dt,keys=keys)
pickle.dump(out,open(f'cache/ve/{i}.pkl','wb')); print(i,flush=True)
