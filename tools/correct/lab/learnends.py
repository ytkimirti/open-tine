"""learnends.py : which of the possible moments a note stops at. Learns on tune pieces, judged leaving pieces out"""
import sys; sys.path.insert(0,'lab'); from learn import *; OUT=os.environ.get('OUT','en2'); from ends import NM
def loade(i):
    d=pickle.load(open(f'cache/{OUT}/{i}.pkl','rb')); t=T[i]; s=align(t['notes'],d['n']); th=held(t['notes'],t['pedal']); e=[[q[0],q[1]-s,q[2]-s,q[3]] for q in d['n']]; m={b:a for a,b in match([q for q in th],e)}; y=np.full(len(d['R']),np.nan)
    for r,(z,u) in enumerate(d['R']):
        if z in m: q=th[m[z]]; y[r]=abs(min(u-s,60)-min(q[2],60))<=max(.05,.2*(min(q[2],60)-q[1]))
    d.update(id=i,s=s,y=y,e=e); return d
def choose(d,q):
    E=[list(x) for x in d['h']]; b={}
    for (z,u),p in zip(d['R'],q):
        if z not in b or p>b[z][0]: b[z]=(p,u)
    for z,(p,u) in b.items(): E[z][2]=u
    return E,b
def final(i,E,ped=()):
    """scores with ends as heard already"""
    t=T[i]; s=align(t['notes'],E); tn=[q for q in held(t['notes'],t['pedal']) if .3<q[1]<59]; e=[[q[0],q[1]-s,min(q[2]-s,60),q[3]] for q in E if .2<q[1]-s<59.1]; m=match(tn,e); ins={b for _,b in m}; e=[q for j,q in enumerate(e) if j in ins or .3<q[1]<59]; tn=[[*q[:2],min(q[2],60),q[3]] for q in tn]; return dict(on=len(match(tn,e)),hold=len(match(tn,e,.2)),nt=len(tn),ne=len(e))
def tot(C): s=lambda k:sum(c[k] for c in C); f=2/(s('nt')+s('ne')); return f"onset F {s('on')*f:.4f} heard-end F {s('hold')*f:.4f}"
def raw(i,k):
    d=pickle.load(open(f'cache/tk/{i}.pkl','rb')); n,p=split(d[k]); return [x[:4] for x in (held(n,p) if k=='notes' else held(n,[]))]
if __name__=='__main__':
    I=[i for i in L if T[i]['split']=='tune' and os.path.exists(f'cache/{OUT}/{i}.pkl')]; D=[loade(i) for i in I]; print('raw transcriber     ',tot([final(i,raw(i,'notes')) for i in I])); print('other checkpoint    ',tot([final(i,raw(i,'aug')) for i in I])); print('+ notes, old ends   ',tot([final(d['id'],d['h']) for d in D]))
    ok=[~np.isnan(d['y']) for d in D]; pc=sorted({piece(i) for i in I}); fold={p:j%8 for j,p in enumerate(pc)}; tr=lambda DD,cols,n=2:[lgb.train(dict(P,seed=s),lgb.Dataset(np.concatenate([d['X'][~np.isnan(d['y'])][:,cols] for d in DD]),np.concatenate([d['y'][~np.isnan(d['y'])] for d in DD])),300) for s in range(n)]
    pm=['ll','llgap','lln','dropo','dropc','dropd']; al=list(range(len(NM))); old=[j for j,c in enumerate(NM) if c not in pm and j<NM.index('a_up')]
    for n,cols in (('first votes only',old),('without the piano model',[j for j,c in enumerate(NM) if c not in pm]),('with the piano model',al)):
        Q=[None]*len(D)
        for f in range(8):
            ms=tr([d for d in D if fold[piece(d['id'])]!=f],cols)
            for j,d in enumerate(D):
                if fold[piece(d['id'])]==f: Q[j]=pred(ms,d['X'][:,cols])
        print(f'{n:20s}',tot([final(d['id'],choose(d,q)[0]) for d,q in zip(D,Q)]),flush=True)
    or_=[np.nan_to_num(d['y'],nan=0.) for d in D]; print('best of the options ',tot([final(d['id'],choose(d,q)[0]) for d,q in zip(D,or_)])); ms=tr(D,al,3); pickle.dump(ms,open(f'cache/model-{OUT}.pkl','wb')); g=np.mean([m.feature_importance('gain') for m in ms],0); print(' '.join(f'{NM[i]}:{g[i]/g.sum():.2f}' for i in np.argsort(-g)[:12]))

    os.makedirs('cache/cor',exist_ok=True)
    for i in L:
        d=loade(i) if T[i]['split']=='tune' else pickle.load(open(f'cache/{OUT}/{i}.pkl','rb')); q=Q[I.index(i)] if i in I else pred(ms,d['X']); d.setdefault('id',i); E,b=choose(d,q); pickle.dump(dict(notes=E,new=[x[4] for x in d['n']],sure=[float(b[z][0]) if z in b else 0. for z in range(len(E))],ped=d['ped'],ped2=d['ped2']),open(f'cache/cor/{i}.pkl','wb'))
