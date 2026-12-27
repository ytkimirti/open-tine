# The hand as a chain of joints, in torch, and the keyboard it has to live with. Millimetres and radians.
import os
for k_ in ("OMP_NUM_THREADS","OPENBLAS_NUM_THREADS"): os.environ.setdefault(k_,"1")
import torch, json, numpy as np
from keys import *; from keys import W,STATIC
torch.set_default_dtype(torch.float64); torch.set_num_threads(int(__import__("os").environ.get("TH","1")))
H=json.load(open(STATIC/'hands/hand.json')); F=['thumb','index','middle','ring','little']; H['balls']={f:x[1:] for f,x in zip(F,H['balls'])}; DOF=H['dof']; B=H['bones']; ND=6+len(DOF)
di={d:6+i for i,d in enumerate(DOF)}; bi={b['name']:i for i,b in enumerate(B)}
at=torch.tensor([b['at'] for b in B]); FLAT=[(i,b['parent'],[(torch.tensor(a[:3]),6+a[3],a[4]) for a in b['axes']]) for i,b in enumerate(B)]
def rot(a,t): # Rodrigues; a unit axis (3), t scalar
    s,c=torch.sin(t),torch.cos(t); x,y,z=a; C=1-c
    return torch.stack([torch.stack([c+x*x*C,x*y*C-z*s,x*z*C+y*s]),torch.stack([y*x*C+z*s,c+y*y*C,y*z*C-x*s]),torch.stack([z*x*C-y*s,z*y*C+x*s,c+z*z*C])])
X,Y,Z=torch.eye(3)
def bones(q):
    """q: x y z of the wrist, yaw pitch roll, then every joint as a change from the scan's own pose. Returns rotations and pivots."""
    R0=rot(Y,q[3])@rot(X,q[4])@rot(Z,q[5]); Rs,Ps=[],[]
    for i,p,ax in FLAT:
        if p<0: R,P=R0,q[:3]
        else:
            R=Rs[p]; P=Ps[p]+R@(at[i]-at[p])
            for a,d,g in ax: R=R@rot(a,q[d]*g)
        Rs.append(R); Ps.append(P)
    return Rs,Ps
last=[bi[f+'2'] for f in F]; mid=[bi[f+'1'] for f in F]; root=[bi[f+'0'] for f in F]
ball=torch.tensor([H['balls'][f][:3] for f in F]); BR=torch.tensor([H['balls'][f][3] for f in F]); tip=torch.tensor([H['tips'][f] for f in F]); JR=torch.tensor([[10.5,10.0],[9.0,8.4],[9.4,8.6],[8.8,8.0],[7.8,7.2]])
def points(q):
    """Per finger: knuckle, middle joint, last joint, playing ball; plus wrist. 5x4x3."""
    Rs,Ps=bones(q); o=[]
    for k in range(5): R,P=Rs[last[k]],Ps[last[k]]; o.append(torch.stack([Ps[root[k]],Ps[mid[k]],P,P+R@(ball[k]-at[last[k]])]))
    return torch.stack(o)
FRONT=554.
def top(z,press,blk): return (BT if blk else 50.)-(z-bal(blk))*dip(blk)*press

# The same chain for all frames at once, with exact derivatives: turning a joint moves a point at right angles to the line from the joint.
def rotb(a,t):
    s,c=torch.sin(t),torch.cos(t); x,y,z=[float(k) for k in a]; C=1-c
    return torch.stack([c+x*x*C,x*y*C-z*s,x*z*C+y*s,y*x*C+z*s,c+y*y*C,y*z*C-x*s,z*x*C-y*s,z*y*C+x*s,c+z*z*C],-1).reshape(-1,3,3)
CH=[[0]]+[[0] for _ in range(4)]
def chain(q,jac=True):
    T=len(q); Ry,Rx,Rz=rotb(Y,q[:,3]),rotb(X,q[:,4]),rotb(Z,q[:,5]); Rxy=Ry@Rx; Rs=[Rxy@Rz]; Ps=[q[:,:3]]; J=[]; turn=[(3,Y.expand(T,3),q[:,:3],1.),(4,Ry[:,:,0],q[:,:3],1.),(5,Rxy[:,:,2],q[:,:3],1.)]; per={0:[]}
    for i,p,ax in FLAT[1:]:
        R=Rs[p]; P=Ps[p]+(R@(at[i]-at[p])); l=list(per[p])
        for a,d,g in ax: l.append((d,R@a,P,g)); R=R@rotb(a,q[:,d]*g)
        Rs.append(R); Ps.append(P); per[i]=l
    pts=torch.zeros(T,5,4,3); D=torch.zeros(T,5,4,3,ND) if jac else None
    for k in range(5):
        c=[root[k],mid[k],last[k]]; l=[(Ps[c[0]],per[FLAT[c[0]][1]] if FLAT[c[0]][1]>=0 else []),(Ps[c[1]],per[c[0]]),(Ps[c[2]],per[c[1]]),(Ps[c[2]]+Rs[c[2]]@(ball[k]-at[c[2]]),per[c[2]])]
        for a,(p,ts) in enumerate(l):
            pts[:,k,a]=p
            if jac:
                for d in range(3): D[:,k,a,d,d]=1
                for d,w,o,g in turn+ts: D[:,k,a,:,d]+=g*torch.linalg.cross(w,p-o)
    return pts,D
