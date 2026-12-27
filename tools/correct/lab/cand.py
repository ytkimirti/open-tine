"""Second-chance notes: every onset Transkun considered and turned down, in recording time."""

import numpy as np
HOP=8.
def extra(d,floor=-10.,gap=.05):
    """[pitch, start, end, strength, score, score of the other checkpoint] for peaks that are not near a note already written"""
    P=[]
    for i,w in d['win'].items():
        q=w['peaks']; P.append(q[(q[:,1]>=i*HOP)&(q[:,1]<(i+1)*HOP)&(q[:,0]>0)&(np.maximum(q[:,4],q[:,5])>floor)])
    P=np.concatenate(P); P=P[np.argsort(-np.maximum(P[:,4],P[:,5]))]; by={}
    for n in d['notes']:
        if n[0]>0: by.setdefault(n[0],[]).append(n[1])
    out=[]
    for p in P:
        v=by.setdefault(int(p[0]),[])
        if v and min(abs(p[1]-x) for x in v)<gap: continue
        v.append(p[1]); out.append([int(p[0]),*map(float,p[1:])])
    for n in d['aug']: # what the other checkpoint wrote and the first did not even consider
        if n[0]<=0: continue
        v=by.setdefault(n[0],[])
        if v and min(abs(n[1]-x) for x in v)<gap: continue
        v.append(n[1]); out.append([n[0],n[1],n[2],float(n[3]),floor,n[4]])
    return sorted(out,key=lambda n:n[1])
