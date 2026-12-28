"""His head: hair combed wet from a side parting, horn-rimmed glasses, a cigarette in the corner of the mouth. Everything is built on the upright body and bends with it afterwards."""
import numpy as np, mathutils
from mathutils.bvhtree import BVHTree
from human import *
V=mathutils.Vector; sm=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); rad=np.radians
C=np.array([0,1650.,40.]) # between the ears: the hair runs in circles round them
PART=29.; LOW=262.; HEM=1566.
def grain(x,seed=0): # smooth noise in one dimension
    r=np.random.default_rng(seed).random(4096); i=np.floor(x).astype(int); f=x-i; f=f*f*(3-2*f); return (r[i%4096]*(1-f)+r[(i+1)%4096]*f)*2-1
FRONT=[(0,50),(10,51),(20,56),(27,61),(32,57),(36,44),(39,30),(43,22),(49,17),(53,8),(55,-8),(60,-13),(80,-13)]; BACK=[(0,262),(25,262),(45,258),(54,250),(61,240),(66,216),(70,196),(76,150),(80,112)] # high at the temples; short in front of the ear, down to the collar behind it
def scalp(skull,cols=150,rows=124):
    """The skull round C: how far out it is in every direction, how far the hairline, and how high the hair stands."""
    ph=np.linspace(-79,79,cols); ps=np.linspace(-62,LOW,rows); A,B=np.meshgrid(ph,ps); d=np.stack([np.sin(rad(A)),np.cos(rad(A))*np.sin(rad(B)),np.cos(rad(A))*np.cos(rad(B))],-1); R=np.full(A.shape,np.nan)
    for i in np.ndindex(A.shape):
        h=skull.ray_cast(V(C+d[i]*320),V(-d[i]),260)
        if h[0] is not None: R[i]=np.linalg.norm(np.array(h[0])-C)
    for _ in range(3): # the ears are not skull: carry the shape across their holes
        bad=~np.isfinite(R); bad[:,[0,-1]]=False; R[:,[0,-1]]=74.
        for r in range(rows):
            g=~bad[r]
            if g.any(): R[r]=np.interp(np.arange(cols),np.where(g)[0],R[r][g])
    k=np.array([1,4,6,4,1])/16
    for _ in range(3): R=np.apply_along_axis(lambda x:np.convolve(np.pad(x,2,'edge'),k,'valid'),0,R); R=np.apply_along_axis(lambda x:np.convolve(np.pad(x,2,'edge'),k,'valid'),1,R)
    R=np.minimum(R,np.interp(B,[180,205,230],[200,84,60])/np.maximum(.05,np.abs(np.sin(rad(A))))) # no wider than the neck
    a=np.abs(A); lo=np.interp(a,*zip(*FRONT)); hi=np.interp(a,*zip(*BACK)); ring=np.maximum(R*np.cos(rad(A)),30); edge=np.minimum(np.minimum(rad(B-lo),rad(hi-B))*ring,rad(78-a)*R)
    q=C+d*R[...,None]; edge=np.where(a>40,np.minimum(edge,ringear(q[...,1],q[...,2])),edge); edge=np.where(B>150,np.minimum(edge,q[...,1]-HEM-6*np.cos(rad(A)*1.5)),edge) # cut short round the ears, straight above the collar
    gap=rad(np.abs(A-PART))*R+60*sm(98,120,B); top=sm(64,34,a)*sm(205,120,B); over=sm(2,16,rad(PART-A)*R)
    full=np.where(A<PART,4.6+top*(8.5+6.5*sm(125,70,B)),4.2+2.2*top)*(.45+.55*sm(0,14,edge)); full=np.where(gap<14,full*(.6+.4*sm(0,9,gap)),full); full*=1-.15*sm(150,205,B); full*=1-.4*sm(30,2,edge)*sm(120,150,B) # down to the collar, as worn in 1970
    return dict(A=A,B=B,d=d,R=R,edge=edge,gap=gap,full=full)
def cap(S):
    """What is under the strands: hair too deep to tell apart."""
    e=S['edge']; P=C+S['d']*(S['R']+S['full']*.4*sm(1,16,e)*(1-.45*sm(170,200,S['B']))-1.1*sm(2,-3,e))[...,None]; r,c=S['A'].shape; ix=np.arange(r*c).reshape(r,c); keep=np.stack([e[:-1,:-1],e[1:,:-1],e[:-1,1:],e[1:,1:]],-1).max(-1)>1
    F=np.stack([ix[:-1,:-1],ix[:-1,1:],ix[1:,1:],ix[1:,:-1]],-1)[keep]; return P.reshape(-1,3),F,np.stack([rad(S['A'])*S['R'],rad(S['B'])*S['R']],-1).reshape(-1,2),e.reshape(-1)
def look(S,g,p): # a field of the scalp, seen from C towards p
    d=p-C+1e-6; d=d/np.linalg.norm(d,axis=-1,keepdims=True); A=np.degrees(np.arcsin(np.clip(d[...,0],-1,1))); B=np.degrees(np.arctan2(d[...,1],d[...,2])); B=np.where(B<LOW-360,B+360,B); r,c=S['A'].shape; x=np.clip((A+79)/158*(c-1),0,c-1.001); y=np.clip((B+62)/(LOW+62)*(r-1),0,r-1.001); i,j=y.astype(int),x.astype(int); u,v=x-j,y-i
    return [(G[i,j]*(1-u)*(1-v)+G[i,j+1]*u*(1-v)+G[i+1,j]*(1-u)*v+G[i+1,j+1]*u*v) for G in g],A,B,d
def comb(p,A,B):
    """Which way it was combed: from a parting on his left over to the right and back, the sides straight back, the nape down."""
    b=lambda *x: np.array(x,float); right=(A<PART)[...,None]; w=lambda x: x[...,None]; front=w(sm(105,55,B)); down=w(sm(135,190,B)); side=w(sm(38,62,np.abs(A))); near=w(np.exp(-np.abs(rad(A-PART))*95/14)*sm(140,115,B))
    f=np.where(right,b(-.42,.0,-.9)*(1-front)+b(-.72,.3,-.62)*front,b(.2,-.35,-.92)); f=f*(1-side)+b(0,-.42,-.9)*side; f=f*(1-down)+(b(0,-1,-.12)+np.stack([-p[...,0]*.0035,0*A,0*A],-1))*down; burn=w(sm(12,-12,B)*sm(48,54,np.abs(A))); f=f*(1-burn)+b(0,-1,-.1)*burn; return f+np.where(right,b(-1.,0,0),b(.9,-.4,0))*near
SEG=9
def grow(S,p0,L,rng,wave):
    n=len(p0); q=p0.copy(); out=[q.copy()]; cut=np.ones(n); on=np.ones(n,bool); st=L/(SEG-1); sub=3
    for k in range(SEG-1):
        for _ in range(sub):
            (R,e),A,B,d=look(S,(S['R'],S['edge']),q); f=comb(q,A,B); f=f-d*(f*d).sum(-1,keepdims=True); f/=np.maximum(1e-6,np.linalg.norm(f,axis=-1,keepdims=True)); s=np.cross(d,f); f=f+s*(wave[0]*np.cos(k/(SEG-1)*wave[1]+wave[2]))[:,None]; q=q+f*(st/sub*on)[:,None]; (R,e),A,B,d=look(S,(S['R'],S['edge']),q); q=C+d*R[:,None]; on&=~((e<-2.5)&(k>0)) # trimmed at the ears and the collar
        out.append(q.copy())
    return np.stack(out,1)
def strands(S,n=5000,seed=4):
    """Flat ribbons of a few hairs, each a path of SEG points from the scalp. Neighbours lean together into locks; a few come loose."""
    rng=np.random.default_rng(seed); 
    def roots(m,rim=1e9):
        o=[]
        while sum(map(len,o))<m:
            a=np.degrees(np.arcsin(rng.uniform(-.978,.978,m*4))); b_=rng.uniform(-62,LOW,m*4); d=np.stack([np.sin(rad(a)),np.cos(rad(a))*np.sin(rad(b_)),np.cos(rad(a))*np.cos(rad(b_))],-1); (R,e,g),*_=look(S,(S['R'],S['edge'],S['gap']),C+d*90); o.append((C+d*R[:,None])[(e>rng.random(len(e))*3-.6)&(e<rim)])
        return np.concatenate(o)[:m]
    def length(p): (e,),A,B,_=look(S,(S['edge'],),p); t=sm(58,36,np.abs(A))*sm(185,120,B); l=np.where(A<PART,42+66*t,42+18*t); return l*(1-.25*sm(160,205,B))*(1-.55*sm(10,-20,B)*sm(50,56,np.abs(A)))*np.where(B>120,.45+.55*sm(0,22,e),1)*np.where(np.abs(A)>56,.55+.45*sm(0,16,e),1)
    g0=roots(210); gl=length(g0); m=len(g0); wv=(rng.normal(size=m)*.16,rng.uniform(3,7,m),rng.uniform(0,6.3,m)); G=grow(S,g0,gl,rng,wv); p0=np.concatenate([roots(n-n//3),roots(n//3,11)]); D=np.linalg.norm(p0[:,None]-g0[None],axis=2); (_g,),A0,B0,_=look(S,(S['gap'],),p0); (_g,),A1,B1,_=look(S,(S['gap'],),g0); D+=1e3*((A0[:,None]<PART)!=(A1[None]<PART))*(B0[:,None]<130); k=D.argmin(1); l=length(p0)*rng.uniform(.72,1.08,n); P=grow(S,p0,l,rng,(wv[0][k]+rng.normal(size=n)*.05,wv[1][k],wv[2][k]))
    t=np.linspace(0,1,SEG); near=np.linalg.norm(p0-g0[k],axis=1); pull=(.8*t[None]**.9)*sm(24,8,near)[:,None]; P=P+(G[k]-P)*pull[...,None]; rank=rng.random(n)**.5; loose=rng.random(n)<.025; (R,full),A,B,d=look(S,(S['R'],S['full']),P); s=t[None]*l[:,None]; lift=rng.random(m)[k]
    top=sm(60,36,np.abs(A))*sm(190,130,B); h=full*(.3+.7*rank[:,None])*(1-np.exp(-s/(5+7*rank[:,None])))*(.72+.56*lift[:,None]); h+=top*np.where(A<PART,1,.3)*(1.7*np.sin(s*.085+lift[:,None]*21)+1.1*lift[:,None])*sm(.12,.5,t)[None]; h+=np.where(loose,rng.uniform(.8,2.6,n),0)[:,None]*sm(.35,1,t)[None]*(.35+.65*top); h=np.maximum(h,.25+rank[:,None]*.8); h[:,0]=-.6
    return dict(P=C+d*(R+h)[...,None],rank=rank,width=np.where(loose,.7,1.)*rng.uniform(1.5,2.6,n)*(.55+.45*sm(12,45,l)),long=l,lock=rng.random(m)[k])
ringear=lambda y,z: (np.hypot((z-45+(y-1641)*.18)/20,(y-1641)/34)-1)*25-1 # millimetres clear of the ear, seen from the side
def ringed(path,shape,closed=False): # rings of points joined up; shape(i) gives the ring round path[i]
    n=len(path); G=[shape(i) for i in range(n)]; m=len(G[0]); v=np.concatenate(G); F=[]
    for i in range(n if closed else n-1):
        for j in range(m): F.append([i*m+j,i*m+(j+1)%m,(i+1)%n*m+(j+1)%m,(i+1)%n*m+j])
    if not closed: F+= [[(j) for j in (0,m-1-k,m-2-k,m-2-k)] for k in range(m-2)]; F+=[[(n-1)*m+j for j in (0,k+1,k+2,k+2)] for k in range(m-2)]
    return v,F
def slab(c,e1,e2,w,h,k=12,p=3.2): # a rounded rectangle, w along e1 and h along e2
    a=np.arange(k)/k*2*np.pi; x=np.sign(np.cos(a))*np.abs(np.cos(a))**(2/p); y=np.sign(np.sin(a))*np.abs(np.sin(a))**(2/p); return c+np.outer(x*w/2,e1)+np.outer(y*h/2,e2)
def glasses(skin,S):
    """Round-cornered lenses under a heavy brow, a keyhole over the nose, straight arms to the ears."""
    parts=[]; lens=[]; E=np.array([29.5,1667.5,161.]); tilt=rad(8); up=np.array([0,np.cos(tilt),np.sin(tilt)]); n=56
    for s in (1,-1):
        c=E*[s,1,1]; out=np.array([s*np.cos(rad(6)),0,-np.sin(rad(6))]); fw=np.cross(out,up)*s; a=np.arange(n)/n*2*np.pi
        rx=np.where(np.cos(a)>0,24.,22.); ry=np.where(np.sin(a)>0,15.8,18.4); q=2/np.where(np.sin(a)>0,4.,3.1); x=np.sign(np.cos(a))*np.abs(np.cos(a))**q*rx; y=np.sign(np.sin(a))*np.abs(np.sin(a))**q*ry; w=3.3+4.2*sm(-.1,.85,np.sin(a))+1.6*sm(.5,1,np.cos(a))
        nx=np.gradient(np.r_[y[-1],y,y[0]])[1:-1]; ny=-np.gradient(np.r_[x[-1],x,x[0]])[1:-1]; l=np.hypot(nx,ny); nx/=l; ny/=l
        pt=lambda i,o: c+out*(x[i]+nx[i]*o)+up*(y[i]+ny[i]*o)
        parts.append(ringed(range(n),lambda i: slab(pt(i,w[i]/2),out*nx[i]+up*ny[i],fw,w[i],5.),True)); disc=np.stack([c]+[pt(i,.3) for i in range(n)]); disc[0]+=fw*1.4; lens.append((disc,[[0,i+1,(i+1)%n+1,(i+1)%n+1] for i in range(n)]))
        # the arm: from the hinge along the temple, over the ear and down behind it
        h=c+out*25.5+up*11
        def X(z,y): # as far out as the temple, and what hair lies on it
            hit=[abs(k[0][0]) for k in [skin.ray_cast(V((s*140,y+dy,z)),V((-s,0,0)),110) for dy in(-4,-2,0,2,4)] if k[0] is not None]; x=max(hit or [0]); (full,e),*_=look(S,(S['full'],S['edge']),np.array([[s*x,y,z]])); return x+3.+.8*full[0]*sm(-2,4,e[0])
        zy=[(h[2]-1,h[1]),(h[2]-10,h[1])]+[(z,h[1]+(1679-h[1])*(h[2]-z)/(h[2]-44)) for z in np.linspace(h[2]-22,44,8)]+[(36,1676),(29,1668),(24,1655),(21,1644)]; need=[(X(z,y)-abs(h[0]))/(h[2]-z) for z,y in zy[2:] if z>58]; slope=max(need); xs=np.array([abs(h[0])+slope*(h[2]-max(z,44)) for z,y in zy]); xs[:2]=abs(h[0]); xs[-4:]-=np.array([0,1,2.5,4]); path=np.array([[s*xx,y,z] for xx,(z,y) in zip(xs,zy)])
        tg=np.gradient(path,axis=0); hh=np.r_[9.5,9.2,np.linspace(8.8,6.2,8),5.6,5.2,5,4.4]; parts.append(ringed(path,lambda i:(lambda t:(lambda e:slab(path[i],e,np.cross(t,e),3.4,hh[i],10))(unit3(np.cross(t,[0,1,0]) if abs(t[1])<.8*np.linalg.norm(t) else np.cross(t,[0,0,-1]))))(unit3(tg[i]))))
        parts.append(ringed([0,1],lambda i: slab(h+out*(-1.5+i*3.2)-np.array([0,0,1.])*i*1.5,up,fw,10.5,5.2)))
    b=[E*[t,1,1]+up*(6.4+3.4*np.cos(np.pi*t/.32*.5))+np.array([0,0,1.8*(1-(t/.32)**2)]) for t in np.linspace(-.3,.3,9)]; parts.append(ringed(b,lambda i: slab(b[i],up,np.array([0,0,1.]),5.2,4.6)))
    return join(parts),join(lens)
unit3=lambda v: np.asarray(v)/np.linalg.norm(v)
def join(P):
    v,F,o=[],[],0
    for a,f in P: v.append(a); F+=[[x+o for x in q] for q in f]; o+=len(a)
    return np.concatenate(v),F
MOUTH=np.array([-12,1594.2,157.]); CIG=unit3([-np.sin(rad(30)),-np.sin(rad(9)),np.cos(rad(30))])
def cigarette():
    """Eighty millimetres of paper, smoked down a little, with its ash still on. tone: 0 paper, 1 tip paper, 2 ember, 3 ash."""
    z=np.r_[-9,0,13,13.05,25,40,57,57.1,58.6,59.2,61,64,67,69,69.6]; r=np.r_[3.7,3.4,3.9,3.95,3.95,3.95,3.95,3.95,3.85,3.75,3.7,3.6,3.3,2.2,.1]; tone=np.r_[1,1,1,0,0,0,0,0,2,2,3,3,3,3,3]; e1=unit3(np.cross(CIG,[0,1,0])); e2=np.cross(e1,CIG); rng=np.random.default_rng(5); k=16; a=np.arange(k)/k*2*np.pi
    v=np.concatenate([MOUTH+CIG*zz+np.outer(np.cos(a)*rr*(1+(rng.random(k)-.5)*(.22 if t==3 else 0)),e1)+np.outer(np.sin(a)*rr*(1+(rng.random(k)-.5)*(.22 if t==3 else 0)),e2)+CIG*(np.outer(rng.random(k)-.5,[1.6 if t==3 and rr>1 else 0])) for zz,rr,t in zip(z,r,tone)]); v[-2*k:]+=np.array([0,-1.6,0])
    F=[[i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j] for i in range(len(z)-1) for j in range(k)]; return v,F,np.repeat(tone,k),np.repeat(z,k)
AIR=dict(at=[-110.,1480.,-110.],step=10.,size=[23,35,33])
def air(skin,S):
    """How far every point round the head is from skin or hair, for the smoke to find its way past. Millimetres, half a one apart, minus inside."""
    n=AIR['size']; g=np.stack(np.meshgrid(*[AIR['at'][i]+np.arange(n[i])*AIR['step'] for i in range(3)],indexing='ij'),-1).reshape(-1,3); (R,full,e),A,B,d=look(S,(S['R'],S['full'],S['edge']),g); r=np.linalg.norm(g-C,axis=1); hair=np.where((e>-2)&(np.abs(A)<78),r-R-full,99.); o=np.empty(len(g))
    for i,p in enumerate(g): l,nn,_,far=skin.find_nearest(V(p)); o[i]=far*(1 if (V(p)-l).dot(nn)>0 else -1)
    return np.minimum(o,hair).reshape(n)
def ears(v): return {int(i) for s in 'lr' for i in target(f'ears/{s}-ear-scale-incr')[0] if i<13380 and abs(v[i,0])>60}
def paint(img,uv0,size,b,tris,tuv,skin):
    """Brows, a day's beard, darker roots where the hair starts, painted where they fall on the skin. img: linear rgb, rows from v = 0."""
    H,Wd=img.shape[:2]; v=b['v']; pos=np.full((H,Wd,3),np.nan)
    for T,U in zip(tris,tuv):
        q=(U-uv0)/size*[Wd,H]; a,c=np.floor(q.min(0)).astype(int),np.ceil(q.max(0)).astype(int); a=np.maximum(a,0); c=np.minimum(c,[Wd-1,H-1]); 
        if (c<a).any(): continue
        X,Y=np.meshgrid(np.arange(a[0],c[0]+1),np.arange(a[1],c[1]+1)); M=np.array([[q[0,0],q[1,0],q[2,0]],[q[0,1],q[1,1],q[2,1]],[1,1,1]]); 
        if abs(np.linalg.det(M))<1e-9: continue
        w=np.linalg.inv(M)@np.stack([X.ravel()+.5,Y.ravel()+.5,np.ones(X.size)]); g=(w>-.02).all(0)
        if g.any(): pos[Y.ravel()[g],X.ravel()[g]]=(w[:,g].T@v[T])
    x,y,z=np.nan_to_num(pos,nan=0.).transpose(2,0,1); on=np.isfinite(pos[...,0]); rng=np.random.default_rng(1); spots=rng.random((H,Wd)); mul=np.ones((H,Wd,3))
    beard=on*sm(1612,1596,y+np.abs(x)*.12)*sm(45,70,z)*sm(1532,1556,y); lip=sm(1.,.0,((x/27)**2+((y-1594)/8.5)**2)); beard=np.maximum(beard,on*sm(1602,1605,y)*sm(1616,1612,y)*sm(30,22,np.abs(x))*(z>120))*(1-lip); mul*=1-(beard*(.13+.12*(spots>.72)))[...,None]*[1.,.9,.72]
    ph=np.degrees(np.arctan2(np.abs(x),np.hypot(y-C[1],z-C[2]))); ps=np.degrees(np.arctan2(y-C[1],z-C[2])); ps=np.where(ps<LOW-360,ps+360,ps); r=np.linalg.norm(np.stack([x,y,z],-1)-C,axis=-1); e=np.minimum(rad(ps-np.interp(ph,*zip(*FRONT))),rad(np.interp(ph,*zip(*BACK))-ps))*r*np.cos(rad(ph)); e=np.where(np.abs(x)>48,np.minimum(e,ringear(y,z)),e); e=np.where(ps>150,np.minimum(e,y-HEM),e); line=rad(np.abs(np.degrees(np.arcsin(np.clip(x/np.maximum(r,1),-1,1)))-PART))*r+60*sm(98,120,ps); root=on*sm(-7,5,e+(spots-.5)*7)*(y>1560); img=img*mul; img=img*(1-root[...,None])+np.array([.028,.017,.011])*root[...,None]
    tr=BVHTree.FromPolygons([tuple(p) for p in v],[tuple(int(c) for c in T) for T in tris]); ink=np.zeros((H,Wd))
    def at(p):
        l,_,i,_=tr.find_nearest(V(p)); T,U=tris[i],tuv[i]; A_=np.stack([v[T[1]]-v[T[0]],v[T[2]]-v[T[0]]],1); st=np.linalg.lstsq(A_,np.array(l)-v[T[0]],rcond=None)[0]; return (U[0]+(U[1]-U[0])*st[0]+(U[2]-U[0])*st[1]-uv0)/size*[Wd,H]
    for s in (1,-1):
        for _ in range(620):
            t=rng.random(); cy=np.interp(t,[0,.55,1],[1683,1689.5,1682]); hgt=np.interp(t,[0,.3,1],[5.5,5.5,2.]); q=np.array([s*(12+45*t),cy+(rng.random()-.5)*hgt*1.5,150]); an=np.interp(t,[0,.4,1],[70,32,-14])+rng.normal()*9; L=rng.uniform(4,8.5); d=np.array([s*np.cos(rad(an)),np.sin(rad(an)),-.35*t]); p0,p1=at(q),at(q+d*L)
            if np.linalg.norm(p1-p0)>60: continue
            for k in np.linspace(0,1,26):
                c=p0+(p1-p0)*k; i,j=int(c[1]),int(c[0])
                if 1<=i<H-1 and 1<=j<Wd-1:
                    for di in (-1,0,1):
                        for dj in (-1,0,1): ink[i+di,j+dj]=max(ink[i+di,j+dj],(1-.6*k)*.95*np.exp(-((i+di+.5-c[1])**2+(j+dj+.5-c[0])**2)*1.1))
    return img*(1-ink[...,None])+np.array([.03,.018,.011])*ink[...,None],on,on&(z>80)&(y>1560)&(y<1700)&(np.abs(x)<60)
