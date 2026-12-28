"""Sits the body at the keys the way he sat, laid over a photograph from Kongsberg, 1970, in its own camera: at the back of the bench, upright to the shoulder blades, then over, the head hanging, one foot out on the pedal. Frame of the hands: x to the right, y up, z towards the player, white keys' top at y = 50, their front at z = 554."""
import numpy as np
from human import *; from shape import MIX, AGE
TALL=1833.74; UP=TALL-1790 # a longer back carries the head this much higher than head.py has it
FLOOR=-660; BENCH=(736,1106) # from its front to its back edge
def rx(a): c,s=np.cos(np.radians(a)),np.sin(np.radians(a)); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def ry(a): c,s=np.cos(np.radians(a)),np.sin(np.radians(a)); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rz(a): c,s=np.cos(np.radians(a)),np.sin(np.radians(a)); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
unit=lambda v: v/np.linalg.norm(v)
def frame(d,n): d=unit(d); n=unit(n-d*(n@d)); return np.stack([d,n,np.cross(d,n)],1)
FACE=ry(180) # he looks towards -z
# How much each bone bends forward, degrees, on top of the one below.
BEND=dict(root=-18,spine05=12,spine04=9,spine03=9,spine02=16.5,spine01=22,neck01=28,neck02=8,neck03=4,head=-17)
HIP=np.array([0,-118,1006.]); WRIST=dict(L=np.array([-190.,92,626]),R=np.array([150.,92,626])); POLE=dict(L=np.array([-.5,-.75,.4]),R=np.array([.5,-.75,.4]))
ANKLE=dict(L=np.array([-165.,FLOOR+92,625]),R=np.array([95.,FLOOR+104,395])); KNEE=dict(L=np.array([-.35,1,-.6]),R=np.array([.18,1,-.6])); FOOT=dict(L=(-14,0),R=(6,9))
def ik(a,b,l1,l2,pole):
    d=b-a; L=min(np.linalg.norm(d),(l1+l2)*.9995); u=unit(d); c=(l1*l1+L*L-l2*l2)/(2*l1*L); p=unit(pole-u*(pole@u)); return a+u*l1*c+p*l1*np.sqrt(max(0,1-c*c))
def bones(rig,bend=BEND,hip=HIP,shrug=(14,8)):
    """Where every bone's joint goes and how it turns: name -> (rest head, R, posed head)."""
    B,_=rig; P={}; R={}; rest={n:b[1] for n,b in B.items()}; tail={n:b[2] for n,b in B.items()}
    mid=(rest['upperleg01.L']+rest['upperleg01.R'])/2
    def put(n,Rg,at=None):
        p=B[n][0]; R[n]=Rg; P[n]=(R[p]@(rest[n]-rest[p])+P[p]) if at is None else at
    put('root',FACE@rx(bend['root']-14),hip+FACE@rx(bend['root']-14)@(rest['root']-mid))
    for n in ('spine05','spine04','spine03','spine02','spine01','neck01','neck02','neck03','head'): put(n,R[B[n][0]]@rx(bend[n]))
    for s,x in (('L',-1),('R',1)): # MakeHuman's left is +x; he faces away, so it lands on -x, as it should
        k='.'+s; sg=1 if s=='L' else -1
        put('clavicle'+k,R['spine01']@ry(-sg*shrug[0])@rz(sg*shrug[1])); put('shoulder01'+k,R['clavicle'+k])
        up,lo,wr=rest['upperarm01'+k],rest['lowerarm01'+k],rest['wrist'+k]; S=R['shoulder01'+k]@(up-rest['shoulder01'+k])+P['shoulder01'+k]; w=WRIST[s]; E=ik(S,w,np.linalg.norm(lo-up),np.linalg.norm(wr-lo),POLE[s])
        n0=np.cross(lo-up,wr-lo); n1=np.cross(E-S,w-E); U=frame(E-S,n1)@frame(lo-up,n0).T; L=frame(w-E,n1)@frame(wr-lo,n0).T
        put('upperarm01'+k,U,S); put('upperarm02'+k,U); put('lowerarm01'+k,L,E); put('lowerarm02'+k,L); put('wrist'+k,L)
        up,lo,an=rest['upperleg01'+k],rest['lowerleg01'+k],rest['foot'+k]; H=R['root']@(up-rest['root'])+P['root']; a=ANKLE[s]; K=ik(H,a,np.linalg.norm(lo-up),np.linalg.norm(an-lo),KNEE[s])
        n0=np.cross(lo-up,an-lo) ; n0=n0 if np.linalg.norm(n0)>1e-3*np.linalg.norm(lo-up)**2 and n0[0]>0 else np.array([1.,0,0]); n1=np.cross(K-H,a-K); U=frame(K-H,n1)@frame(lo-up,n0).T; L=frame(a-K,n1)@frame(an-lo,n0).T
        for m in ('pelvis',): put(m+k,R['root'])
        put('upperleg01'+k,U,H); put('upperleg02'+k,U); put('lowerleg01'+k,L,K); put('lowerleg02'+k,L); put('foot'+k,ry(180+FOOT[s][0])@rx(-FOOT[s][1]))
    for n,b in B.items():
        if n not in R:
            q=n
            while q not in R: q=B[q][0]
            R[n]=R[q]; P[n]=R[q]@(rest[n]-rest[q])+P[q]
    return {n:(rest[n],R[n],P[n]) for n in B}
def body():
    v,t,F,Ft,G=shaped(MIX); s=TALL/(v[:13380,1].max()-v[:13380,1].min()); v=v*s; v[:,1]-=v[:13380,1].min(); B,w=rig(v); names=list(B); W=np.zeros((len(v),len(names)))
    for i,n in enumerate(names):
        for a,b in w.get(n,[]): W[a,i]=b
    W/=np.maximum(1e-9,W.sum(1))[:,None]; v=v+shaped(AGE,np.zeros_like(v))[0]*s*(lambda t:t*t*(3-2*t))(np.clip((v[:,1:2]-UP-1492)/40,0,1)) # from the neck up, so that the suit still fits
    return dict(v=v,t=t,F=F,Ft=Ft,G=G,rig=(B,w),names=names,W=W)
def bend(v,W,names,pose):
    o=np.zeros_like(v)
    for i,n in enumerate(names):
        k=W[:,i]>0
        if k.any(): r,R,p=pose[n]; o[k]+=W[k,i][:,None]*((v[k]-r)@R.T+p)
    return o
if __name__=='__main__':
    b=body(); q=bones(b['rig']); h=b['v'][:13380]
    for n in ('root','spine01','neck01','head','clavicle.L','upperarm01.L','lowerarm01.L','wrist.L','upperarm01.R','lowerarm01.R','lowerleg01.R','foot.R'): print(n,q[n][2].round())
    p=bend(b['v'],b['W'],b['names'],q)[:13380]; i=np.argmax(h[:,2]*(h[:,1]>h[:,1].max()-200)); print('nose',p[i].round(),'crown',p[np.argmax(h[:,1])].round(),'lowest head',p[h[:,1]>h[:,1].max()-240][:,1].min().round())
