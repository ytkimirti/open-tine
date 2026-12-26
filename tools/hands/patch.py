# Solve a few seconds again and blend them into a finished piece. python patch.py <take> <from> <to> [workers]
import sys,json,numpy as np
from whole import *
if __name__=='__main__':
    from audit import audit; from pack import pack
    n,a,b=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); W=int(sys.argv[4]) if len(sys.argv)>4 else 2; N,d=notes(n); st=styles(N,b+3); r=np.load(f'out/{n}.whole.npz'); T=json.load(open(f'out/{n}.whole.json')); q=[r['qL'].copy(),r['qR'].copy()]
    near=[x for x in N if x['off']>a-1.6 and x['on']<b+1.6]; p,t,_=whole(near,a,b,W,style=st); i=int(round(a*60)); F=len(p[0]); u=np.clip(np.minimum(np.arange(F),np.arange(F)[::-1])/36,0,1); u=(u*u*(3-2*u))[:,None]
    for h in (0,1): q[h][i:i+F]=q[h][i:i+F]*(1-u)+p[h]*u
    lo,hi=a+.3,b-.3; T=sorted([x for x in T if not lo<=x['on']<hi]+[x for x in t if lo<=x['on']<hi],key=lambda x:x['s']); assert len(T)==len(N),(len(T),len(N)); T=fitted(T,q,0.); np.savez(f'out/{n}.whole.npz',qL=q[0],qR=q[1],t0=0.); json.dump(T,open(f'out/{n}.whole.json','w'))
    for h in (0,1): print('LR'[h]); audit([x for x in T if x['hand']==h],q[h],h==1,0.)
    print(pack(TAKES+n+'.hands',q,T))
