"""learnel.py tune|test : the two judges for Rhodes and Wurlitzer. Learn on the engines' clips; 'tune' judges leaving clips out, 'test' scores the real instruments"""
import sys,pickle,warnings; warnings.filterwarnings('ignore'); sys.path.insert(0,'lab'); from score import *; from learnends import final,tot,raw; from elec import NM,EN; import lightgbm as lgb
P=dict(objective='binary',learning_rate=.05,num_leaves=15,min_child_samples=40,feature_fraction=.6,bagging_fraction=.8,bagging_freq=1,lambda_l2=5,verbose=-1,num_threads=4); I=[i for i in (open('data/list-electric.txt').read().split() if os.path.exists('data/list-electric.txt') else []) if os.path.exists(f'cache/el/{i}.pkl')]
SK=['vel']+[n for n in EN if n=='zz'] # strengths differ from instrument to instrument
def load(i,two=False):
    d=pickle.load(open(f'cache/el{"2" if two else ""}/{i}.pkl','rb')); t=T[i]; w=[c for c in d['C'] if c[6]]; s=align(t['notes'],w); th=held(t['notes'],t['pedal']); e=[[c[0],c[1]-s,c[2]-s,c[3]] for c in d['C']]
    me=d['X'][:,NM.index('mean')]+3*d['X'][:,NM.index('bon')]; y=np.zeros(len(e)); used=set(); by={}; [by.setdefault(c[0],[]).append(j) for j,c in enumerate(e) if not two or d['acc'][j]]; mt={}
    for a,q in enumerate(th):
        z=[j for j in by.get(q[0],[]) if abs(e[j][1]-q[1])<=.05 and j not in used]
        if z: j=max(z,key=lambda j:me[j]); used.add(j); y[j]=1; mt[j]=a
    d.update(id=i,s=s,y=y)
    if two: d['ye']=np.array([(abs(min(u-s,60)-min(th[mt[q]][2],60))<=max(.05,.2*(min(th[mt[q]][2],60)-th[mt[q]][1]))) if q in mt else np.nan for q,u in d['R']],float)
    return d
tr=lambda X,y,n=2,it=300:[lgb.train(dict(P,seed=s),lgb.Dataset(X,y),it) for s in range(n)]; pred=lambda ms,X:np.mean([m.predict(X) for m in ms],0)
nc=[j for j,n in enumerate(NM) if n not in ('vel','top','loud')]
def accept(d,p,th=.5):
    """one blow, one note: the surest of candidates closer than 40 ms"""
    A=np.zeros(len(p),bool); by={}
    for q in np.argsort(-p):
        if p[q]<=th: break
        k,t=d['C'][q][:2]
        if all(abs(t-x)>.04 for x in by.get(k,[])): by.setdefault(k,[]).append(t); A[q]=True
    return A
fA=lambda D,n=2:tr(np.concatenate([d['X'][:,nc] for d in D]),np.concatenate([d['y'] for d in D]),n)
def fE(D,n=2): m=[~np.isnan(d['ye']) for d in D]; return tr(np.concatenate([d['E'][z] for d,z in zip(D,m)]),np.concatenate([d['ye'][z] for d,z in zip(D,m)]),n)
def notes(d,ms):
    pe=pred(ms,d['E']); b={}
    for (q,u),z in zip(d['R'],pe):
        if q not in b or z>b[q][0]: b[q]=(z,u)
    return [[*d['C'][q][:2],b[q][1],d['C'][q][3],b[q][0],int(q)] for q in np.where(d['acc'])[0] if q in b]
def pr(C): s=lambda k:sum(c[k] for c in C); return f"P {s('on')/s('ne'):.3f} R {s('on')/s('nt'):.3f} "+tot(C)+f" wrong {s('nt')+s('ne')-2*s('on')}"
def show2(n,D,R):
    print(f'{n:22s} raw      ',pr([final(d['id'],raw(d['id'],'notes')) for d in D])); print(f'{"":22s} corrected',pr([final(d['id'],r) for d,r in zip(D,R)]),flush=True)
if __name__=='__main__':
    import subprocess; TU=[i for i in I if T[i]['split']=='tune']; TE=[i for i in I if T[i]['split']=='test']; F=6
    if sys.argv[1]=='tune':
        D=[load(i) for i in TU]
        for f in range(F):
            ms=fA([d for j,d in enumerate(D) if j%F!=f])
            for j,d in enumerate(D):
                if j%F==f: pickle.dump(accept(d,pred(ms,d['X'][:,nc])),open(f"cache/el/{d['id']}.acc.pkl",'wb'))
        A=fA(D,3); 
        for i in TE: d=pickle.load(open(f'cache/el/{i}.pkl','rb')); pickle.dump(accept(d,pred(A,d['X'][:,nc])),open(f'cache/el/{i}.acc.pkl','wb'))
        subprocess.run([sys.executable,'-W','ignore','lab/elec.py','data/list-electric.txt','ends'],check=True); D=[load(i,True) for i in TU]; R=[None]*len(D)
        for f in range(F):
            ms=fE([d for j,d in enumerate(D) if j%F!=f])
            for j,d in enumerate(D):
                if j%F==f: R[j]=notes(d,ms)
        for k in ('tine','reed'): z=[j for j,d in enumerate(D) if k in d['id']]; show2(k+' engine',[D[j] for j in z],[R[j] for j in z])
        B=fE(D,3); pickle.dump((A,B),open('cache/model-el.pkl','wb'))
        for ms,N,c in ((A,NM,nc),(B,EN,range(len(EN)))): g=np.mean([m.feature_importance('gain') for m in ms],0); print(' '.join(f'{N[list(c)[i]]}:{g[i]/g.sum():.2f}' for i in np.argsort(-g)[:12]))
    else:
        A,B=pickle.load(open('cache/model-el.pkl','rb')); D=[load(i,True) for i in TE]
        for g in sorted({T[d['id']]['cond'] for d in D}): z=[d for d in D if T[d['id']]['cond']==g]; show2(g,z,[notes(d,B) for d in z])
        show2('all real',D,[notes(d,B) for d in D])
