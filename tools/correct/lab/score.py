"""How right a set of notes is against the exact performance: onsets within 50 ms, ends (as written, and as heard with the pedal), strength, pedal."""
import json,os,numpy as np,mir_eval
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; hz=lambda p:440*2**((np.array(p,float)-69)/12); T={} # the known performances, only there when learning or scoring
for f in ('data/truth.json','data/truth-synth.json','data/truth-electric.json'):
    if os.path.exists(R+f): T.update({t['id']:t for t in json.load(open(R+f))})
def held(notes,ped):
    """note ends as heard: the pedal keeps a note until it comes up, or the key is struck again"""
    P=np.array(ped,float).reshape(-1,2); by={}; [by.setdefault(n[0],[]).append(n[1]) for n in notes]; [v.sort() for v in by.values()]; o=[]
    for n in notes:
        e=n[2]; i=np.searchsorted(P[:,0],e,'right')-1
        if len(P) and i>=0 and P[i,0]<=e<P[i,1]: e=P[i,1]
        v=by[n[0]]; j=np.searchsorted(v,n[1]+1e-6); e=min(e,v[j]) if j<len(v) else e; o.append([n[0],n[1],max(e,n[1]+.02),n[3]])
    return o
def match(t,e,off=None):
    if not len(t) or not len(e): return []
    A=lambda q:np.array([[max(x[1],0),max(x[2],x[1]+.01,.01)] for x in q]); return mir_eval.transcription.match_notes(A(t),hz([x[0] for x in t]),A(e),hz([x[0] for x in e]),offset_ratio=off,offset_min_tolerance=.05)
def align(t,e):
    m=match(t,e); return float(np.median([e[j][1]-t[i][1] for i,j in m])) if m else 0.
def pedframes(P,L=60,dt=.01):
    z=np.zeros(int(L/dt),bool)
    for a,b in P: z[max(0,int(a/dt)):max(0,int(b/dt))]=True
    return z
def counts(id,notes,ped,shift=None):
    t=T[id]; tn=[n for n in t['notes'] if .3<n[1]<59]; s=align(tn,notes) if shift is None else shift; e=[[n[0],n[1]-s,n[2]-s,n[3]] for n in notes if .2<n[1]-s<59.1]; P=[[a-s,b-s] for a,b in ped]
    m=match(tn,e); ins={j for _,j in m}; e=[n for j,n in enumerate(e) if j in ins or .3<n[1]<59]; m=match(tn,e); tn2=[[n[0],n[1],min(n[2],60),n[3]] for n in tn]; e2=[[n[0],n[1],min(n[2],60),n[3]] for n in e]
    H=lambda q,p:[[n[0],n[1],min(n[2],60),n[3]] for n in held(q,p)]; a=np.array([tn[i][3] for i,_ in m],float); b=np.array([e[j][3] for _,j in m],float); a0,b0=pedframes(t['pedal']),pedframes(P)
    ve=float(np.abs(a-np.polyval(np.polyfit(b,a,1),b)).mean()) if len(m)>5 else 0
    return dict(nt=len(tn),ne=len(e),on=len(m),off=len(match(tn2,e2,.2)),hold=len(match(H(tn,t['pedal']),H(e,P),.2)),ve=ve,dt=float(np.mean([abs(e[j][1]-tn[i][1]) for i,j in m])*1000) if m else 0,ptp=int((a0&b0).sum()),pt=int(a0.sum()),pe=int(b0.sum()))
def total(C):
    s=lambda k:sum(c[k] for c in C); F=lambda k:2*s(k)/(s('nt')+s('ne')); return dict(P=s('on')/s('ne'),R=s('on')/s('nt'),F=F('on'),Foff=F('off'),Fhold=F('hold'),ve=np.mean([c['ve'] for c in C]),dt=np.mean([c['dt'] for c in C]),ped=2*s('ptp')/max(1,s('pt')+s('pe')),wrong=s('nt')+s('ne')-2*s('on'),n=s('nt'))
def show(name,C): r=total(C); print(f"{name:28s} "+' '.join(f'{k} {v:.4f}' if k in('P','R','F','Foff','Fhold','ped') else f'{k} {v:.1f}' for k,v in r.items()),flush=True); return r
def split(stitched): return [n for n in stitched if n[0]>0],[[n[1],n[2]] for n in stitched if n[0]==-64]
