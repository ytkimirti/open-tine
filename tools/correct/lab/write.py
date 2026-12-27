"""Turns judged notes into something a piano can play: keys and pedal that together make every note stop when it was judged to stop"""
import numpy as np; from score import held
def playable(raw,E,ped,tol=lambda L:max(.05,.2*L)):
    """raw: the notes as written [key, blow, key up, strength]; E: the same notes with the end as heard; ped: pedal down/up"""
    H=held([x[:4] for x in raw],ped); N=[list(x[:4]) for x in raw]; cut=[]
    for x,h,e in zip(N,H,E):
        L=e[2]-e[1]
        if abs(h[2]-e[2])<=tol(L)*.5: continue            # already right: leave the hands alone
        if e[2]<h[2] and any(a<=e[2]<b for a,b in ped): cut.append(e[2]) # the pedal would hold it on: lift it there
        x[2]=e[2]
    cut=sorted(cut); g=[]
    for c in cut:
        if not g or c-g[-1]>.06: g.append(c)
    P=[]
    for a,b in ped:
        s=a
        for c in [c for c in g if a+.05<c<b-.03]: P.append([s,c]); s=c+.07
        if s<b: P.append([s,b])
        if any(a<=c<=a+.05 for c in g) and P and P[-1][0]==a: P[-1][0]=min(a+.1,P[-1][1])
    for x,e in zip(N,E): # whoever should ring through a lift is held by the key instead
        if any(x[2]-.02<c<e[2]-.02 and c>x[1] for c in g): x[2]=max(x[2],e[2])
    by={}; N.sort(key=lambda n:n[1])
    for x in N: by.setdefault(x[0],[]).append(x)
    for v in by.values():
        for x,y in zip(v,v[1:]): x[2]=min(x[2],y[1]-.005)
    for x in N: x[2]=max(x[2],x[1]+.02)
    return N,[p for p in P if p[1]-p[0]>.02],g
