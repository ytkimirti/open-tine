"""evidence.py <clip id> ... : fit the piano to a clip from Transkun's notes and save the evidence for every second-chance note and every written one"""
import sys,pickle; sys.path.insert(0,'lab'); from score import *; from cand import extra; from hear import Ear; import weigh
os.makedirs('cache/ev',exist_ok=True)
for i in sys.argv[1:]:
    if os.path.exists(f'cache/ev/{i}.pkl'): continue
    d=pickle.load(open(f'cache/tk/{i}.pkl','rb')); n,p=split(d['notes']); h=[x[:4] for x in held(n,p)]; o=Ear(f'data/clip/{i}.wav').fit(h); o.picture(); C=[c for c in extra(d) if max(c[4],c[5])>-8]; hc=held([c[:4] for c in C],p) if C else []
    by={}; [by.setdefault(x[0],[]).append(x[1]) for x in h]; [v.sort() for v in by.values()]
    for q in hc: v=by.get(q[0],[]); j=np.searchsorted(v,q[1]+.02); q[2]=max(q[1]+.05,min(q[2],v[j])) if j<len(v) else q[2]
    X=weigh.weigh(o,[[*a[:4],c[4],c[5]] for a,c in zip(hc,C)],o.notes); A=[[*a[:4],x[4],9.] for a,x in zip(o.notes,n)]; Y=weigh.weigh(o,A,o.notes,own=True); pickle.dump(dict(C=C,X=X,N=n,P=p,Y=Y,loss=o.loss,vel=o.vel),open(f'cache/ev/{i}.pkl','wb')); print(i,len(C),round(o.loss,2),flush=True)
