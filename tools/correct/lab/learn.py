"""learn.py : how to weigh the evidence. Learns on the tune pieces only, judged by leaving pieces out; prints what each kind of evidence is worth. --test also scores the pieces never used"""
import sys,pickle,warnings; warnings.filterwarnings('ignore'); sys.path.insert(0,'lab'); from score import *; from weigh import NAMES; import lightgbm as lgb
EV=os.environ.get('EV','ev'); L=[i for i in (open('data/list.txt').read().split() if os.path.exists('data/list.txt') else []) if os.path.exists(f'cache/{EV}/{i}.pkl')]; piece=lambda i:i.split('.')[0]
def votes(i,C):
    """how strongly each candidate is believed in on the faster and slower copies"""
    w=pickle.load(open(f'cache/vw/{i}.pkl','rb')); X=np.full((len(C),6),-12.,np.float32)
    for a,s in enumerate((1,-1)):
        v=w[s]; ks={k:j for j,k in enumerate(v['keys'])}; n=len(v['O'])
        for q,c in enumerate(C):
            k=ks.get(int(c[0])+s); t=c[1]/v['r']; b=min(int(t//8),n-1)
            if k is None: continue
            O=v['O'][b]; f=int(round((t-b*8)/v['dt'])); f0,f1=max(0,f-3),min(O.shape[1],f+4)
            if f0<f1: X[q,2*a:2*a+2]=np.maximum(O[:,f0:f1,k].max(1),-12)
    X[:,4]=X[:,[0,2]].mean(1); X[:,5]=X[:,[1,3]].mean(1); return X
def feats(i,d):
    Z=[d['X'],votes(i,d['C'])]
    if EV=='ev2': Z+=[pickle.load(open(f'cache/ev/{i}.pkl','rb'))['X'][:,5:24]]
    return np.concatenate(Z,1)
def load(i):
    d=pickle.load(open(f'cache/{EV}/{i}.pkl','rb')); d['X']=feats(i,d); s=align(T[i]['notes'],d['N']); tn=[q for q in T[i]['notes'] if q[2]>0]; e=[[q[0],q[1]-s,q[2]-s,q[3]] for q in d['N']]; hit={a for a,_ in match(tn,e)}; M=[q for a,q in enumerate(tn) if a not in hit]; c=[[q[0],q[1]-s,q[2]-s,q[3]] for q in d['C']]; g={b for _,b in match(M,c)}; d.update(id=i,y=np.array([j in g for j in range(len(c))],float),good={b for _,b in match(tn,e)}); 
    base=match(tn,e); d['nt']=len([q for q in T[i]['notes'] if .3<q[1]<59]); d['in']=np.array([.3<q[1]<59 for q in c]); return d
P=dict(objective='binary',learning_rate=.05,num_leaves=15,min_child_samples=40,feature_fraction=.6,bagging_fraction=.8,bagging_freq=1,lambda_l2=5,verbose=-1,num_threads=4)
def train(D,cols,seeds=3): X=np.concatenate([d['X'][:,cols] for d in D]); y=np.concatenate([d['y'] for d in D]); return [lgb.train(dict(P,seed=s),lgb.Dataset(X,y),260) for s in range(seeds)]
pred=lambda ms,X:np.mean([m.predict(X) for m in ms],0)
def result(D,Q,th):
    """onset F1 with the accepted candidates added"""
    tp=fp=nt=ne=0
    for d,q in zip(D,Q): a=(q>th)&d['in']; tp+=d['base'][0]+int(d['y'][a].sum()); ne+=d['base'][1]+int(a.sum()); nt+=d['nt']
    return 2*tp/(nt+ne),tp/ne,tp/nt
def prep(I):
    D=[load(i) for i in I]
    for d in D: c=counts(d['id'],d['N'],d['P']); d['base']=(c['on'],c['ne'])
    return D
NAMES=NAMES+['up0','up1','dn0','dn1','v0','v1']+(['first '+n for n in NAMES[5:24]] if EV=='ev2' else []); TKO=['std','aug','stdup','augup','key','vel','dur','up0','up1','dn0','dn1','v0','v1']
SETS={'transcriber with extra votes':TKO,'transcriber alone':['std','aug'],'+ both, key, strength, length':['std','aug','stdup','augup','key','vel','dur'],'+ surroundings':NAMES[:5]+NAMES[24:43]+['rank','stdup','augup'],'+ piano model, no surroundings':NAMES[:24]+['loss','level','stdup','augup'],'everything':NAMES}
def folds(D,cols,seeds=2,n=8):
    pc=sorted({piece(d['id']) for d in D}); fold={p:j%n for j,p in enumerate(pc)}; Q=[None]*len(D)
    for f in range(n):
        ms=train([d for d in D if fold[piece(d['id'])]!=f],cols,seeds)
        for j,d in enumerate(D):
            if fold[piece(d['id'])]==f: Q[j]=pred(ms,d['X'][:,cols])
    return Q
if __name__=='__main__':
    D=prep([i for i in L if T[i]['split']=='tune']); r=result(D,[np.zeros(len(d['y'])) for d in D],2); print(f'raw transcriber: F {r[0]:.4f} P {r[1]:.4f} R {r[2]:.4f}'); todo=sys.argv[1].replace('_',' ').split(',') if len(sys.argv)>1 else ['everything']
    for n,c in SETS.items():
        if n not in todo: continue
        Q=folds(D,[NAMES.index(z) for z in c]); best=max((result(D,Q,t)+(t,) for t in np.arange(.2,.9,.05))); r5=result(D,Q,.5); print(f'{n:34s} at .5: F {r5[0]:.4f} P {r5[1]:.4f} R {r5[2]:.4f} | best F {best[0]:.4f} P {best[1]:.4f} R {best[2]:.4f} at {best[3]:.2f}',flush=True)
    al=[NAMES.index(z) for z in SETS['everything']]; ms=train(D,al); pickle.dump(ms,open(f'cache/model-{EV}.pkl','wb')); g=np.mean([m.feature_importance('gain') for m in ms],0); print(' '.join(f'{NAMES[i]}:{g[i]/g.sum():.2f}' for i in np.argsort(-g)[:16])); os.makedirs(f'cache/p-{EV}',exist_ok=True)
    for d,q in zip(D,Q): pickle.dump(q,open(f"cache/p-{EV}/{d['id']}.pkl",'wb'))
    for i in L:
        if T[i]['split']=='test': d=pickle.load(open(f'cache/{EV}/{i}.pkl','rb')); pickle.dump(pred(ms,feats(i,d)),open(f'cache/p-{EV}/{i}.pkl','wb'))
