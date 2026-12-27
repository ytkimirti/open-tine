"""His head: hair combed wet from a side parting, horn-rimmed glasses, a cigarette in the corner of the mouth. Everything is built on the upright body and bends with it afterwards."""
import numpy as np, mathutils
from mathutils.bvhtree import BVHTree
from human import *
V=mathutils.Vector; sm=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); rad=np.radians
C=np.array([0,1650.,40.]) # between the ears: the hair runs in circles round them
PART=29.
def grain(x,seed=0): # smooth noise in one dimension
    r=np.random.default_rng(seed).random(4096); i=np.floor(x).astype(int); f=x-i; f=f*f*(3-2*f); return (r[i%4096]*(1-f)+r[(i+1)%4096]*f)*2-1
FRONT=[(0,46),(14,46),(24,49),(33,56),(41,53),(48,40),(55,22),(61,6),(66,-8),(72,-26),(80,-26)]; BACK=[(0,229),(25,229),(42,224),(54,212),(63,190),(70,165),(76,130),(80,110)]
def hair(skull,cols=150,rows=104,lift=0.,seed=3):
    """A sheet over the skull. uv: millimetres across the strands and along them; edge: millimetres to the hairline."""
    ph=np.linspace(-79,79,cols); ps=np.linspace(-30,232,rows); A,B=np.meshgrid(ph,ps); d=np.stack([np.sin(rad(A)),np.cos(rad(A))*np.sin(rad(B)),np.cos(rad(A))*np.cos(rad(B))],-1); R=np.full(A.shape,np.nan)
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
    a=np.abs(A); lo=np.interp(a,*zip(*FRONT)); hi=np.interp(a,*zip(*BACK)); ring=R*np.cos(rad(A)); edge=np.minimum(rad(B-lo)*np.maximum(ring,30),rad(hi-B)*np.maximum(ring,30)); edge=np.minimum(edge,rad(78-a)*R)
    q=C+d*R[...,None]; ear=ringear(q[...,1],q[...,2]); edge=np.where(a>40,np.minimum(edge,ear),edge) # cut short round the ears
    # across the strands: from the parting they are combed over and back
    side=np.where(A<PART,-1,1); t=sm(45,150,B); u=rad(A-PART)*R-side*t*np.where(A<PART,20,6)*sm(2,30,np.abs(A-PART)); v=rad(B)*np.maximum(ring,30)
    top=sm(62,30,a)*sm(222,150,B); full=4.2+np.where(A<PART,10.5,7.)*top; full=full*(1-.35*sm(75,48,B)*top); full*=1-.78*np.exp(-((A-PART)/3.1)**2)*sm(140,110,B)
    thick=full*(1-np.exp(-np.maximum(edge,0)/(6+5*top)))-1.2*sm(1,-4,edge); lock=u+2.2*np.sin(v*.021+grain(u*.05,9)*3)
    thick+=(2.1*grain(lock/13,seed)+1.15*grain(lock/5.2,seed+1)+.45*grain(lock/2.2,seed+2))*sm(2,16,edge)*(.35+.65*top); thick+=lift*sm(-1,9,edge)
    P=C+d*(R+thick)[...,None]; ix=np.arange(rows*cols).reshape(rows,cols); keep=np.stack([edge[:-1,:-1],edge[1:,:-1],edge[:-1,1:],edge[1:,1:]],-1).max(-1)>-3.5
    F=np.stack([ix[:-1,:-1],ix[:-1,1:],ix[1:,1:],ix[1:,:-1]],-1)[keep]; return P.reshape(-1,3),F,np.stack([lock,v],-1).reshape(-1,2),edge.reshape(-1)
ringear=lambda y,z: (np.hypot((z-45+(y-1641)*.18)/20,(y-1641)/34)-1)*25-1 # millimetres clear of the ear, seen from the side
def ringed(path,shape,closed=False): # rings of points joined up; shape(i) gives the ring round path[i]
    n=len(path); G=[shape(i) for i in range(n)]; m=len(G[0]); v=np.concatenate(G); F=[]
    for i in range(n if closed else n-1):
        for j in range(m): F.append([i*m+j,i*m+(j+1)%m,(i+1)%n*m+(j+1)%m,(i+1)%n*m+j])
    if not closed: F+= [[(j) for j in (0,m-1-k,m-2-k,m-2-k)] for k in range(m-2)]; F+=[[(n-1)*m+j for j in (0,k+1,k+2,k+2)] for k in range(m-2)]
    return v,F
def slab(c,e1,e2,w,h,k=12,p=3.2): # a rounded rectangle, w along e1 and h along e2
    a=np.arange(k)/k*2*np.pi; x=np.sign(np.cos(a))*np.abs(np.cos(a))**(2/p); y=np.sign(np.sin(a))*np.abs(np.sin(a))**(2/p); return c+np.outer(x*w/2,e1)+np.outer(y*h/2,e2)
def glasses(skin):
    """Round-cornered lenses under a heavy brow, a keyhole over the nose, straight arms to the ears."""
    parts=[]; lens=[]; E=np.array([29.5,1667.5,161.]); tilt=rad(8); up=np.array([0,np.cos(tilt),np.sin(tilt)]); n=56
    for s in (1,-1):
        c=E*[s,1,1]; out=np.array([s*np.cos(rad(6)),0,-np.sin(rad(6))]); fw=np.cross(out,up)*s; a=np.arange(n)/n*2*np.pi
        rx=np.where(np.cos(a)>0,22.5,21.); ry=np.where(np.sin(a)>0,15.8,17.8); q=2/np.where(np.sin(a)>0,2.75,2.3); x=np.sign(np.cos(a))*np.abs(np.cos(a))**q*rx; y=np.sign(np.sin(a))*np.abs(np.sin(a))**q*ry; w=2.7+3.6*sm(-.1,.85,np.sin(a))+.8*sm(.5,1,np.cos(a))
        nx=np.gradient(np.r_[y[-1],y,y[0]])[1:-1]; ny=-np.gradient(np.r_[x[-1],x,x[0]])[1:-1]; l=np.hypot(nx,ny); nx/=l; ny/=l
        pt=lambda i,o: c+out*(x[i]+nx[i]*o)+up*(y[i]+ny[i]*o)
        parts.append(ringed(range(n),lambda i: slab(pt(i,w[i]/2),out*nx[i]+up*ny[i],fw,w[i],4.4),True)); disc=np.stack([c]+[pt(i,.3) for i in range(n)]); disc[0]+=fw*1.4; lens.append((disc,[[0,i+1,(i+1)%n+1,(i+1)%n+1] for i in range(n)]))
        # the arm: from the hinge along the temple, over the ear and down behind it
        h=c+out*25.5+up*11; X=lambda z,y: max(abs(h[0]),max([abs(k[0][0]) for k in [skin.ray_cast(V((s*140,y+dy,z)),V((-s,0,0)),110) for dy in(-3,0,3)] if k[0] is not None] or [0])+2.6)
        zy=[(h[2]-1,h[1]),(h[2]-10,h[1])]+[(z,h[1]+(1683-h[1])*(h[2]-z)/(h[2]-44)) for z in np.linspace(h[2]-22,44,8)]+[(35,1680),(28,1671),(23,1659),(20,1646)]; xs=np.array([X(z,y) if z>50 else 0 for z,y in zy]); xs[xs==0]=xs[xs>0][-1]; xs=np.maximum.accumulate(np.r_[abs(h[0]),abs(h[0]),xs[2:]]); xs[-4:]-=np.array([.5,1.5,2.5,3.5]); path=np.array([[s*xx,y,z] for xx,(z,y) in zip(xs,zy)])
        tg=np.gradient(path,axis=0); hh=np.r_[6.6,6.4,np.linspace(6,4.2,8),4.2,4.4,4.6,4.]; parts.append(ringed(path,lambda i:(lambda t:(lambda e:slab(path[i],e,np.cross(t,e),2.6,hh[i],10))(unit3(np.cross(t,[0,1,0]) if abs(t[1])<.8*np.linalg.norm(t) else np.cross(t,[0,0,-1]))))(unit3(tg[i]))))
        parts.append(ringed([0,1],lambda i: slab(h+out*(-1.5+i*3.2)-np.array([0,0,1.])*i*1.5,up,fw,7.5,4.6)))
    b=[E*[t,1,1]+up*(6.4+3.4*np.cos(np.pi*t/.32*.5))+np.array([0,0,1.8*(1-(t/.32)**2)]) for t in np.linspace(-.3,.3,9)]; parts.append(ringed(b,lambda i: slab(b[i],up,np.array([0,0,1.]),5.2,4.6)))
    return join(parts),join(lens)
unit3=lambda v: np.asarray(v)/np.linalg.norm(v)
def join(P):
    v,F,o=[],[],0
    for a,f in P: v.append(a); F+=[[x+o for x in q] for q in f]; o+=len(a)
    return np.concatenate(v),F
MOUTH=np.array([-7,1594.2,158.5]); CIG=unit3([-np.sin(rad(9))*np.cos(rad(13)),np.sin(rad(13)),np.cos(rad(9))*np.cos(rad(13))])
def cigarette():
    """Eighty millimetres of paper, smoked down a little, with its ash still on. tone: 0 paper, 1 tip paper, 2 ember, 3 ash."""
    z=np.r_[-9,0,13,13.05,25,40,57,57.1,58.6,59.2,61,64,67,69,69.6]; r=np.r_[3.7,3.4,3.9,3.95,3.95,3.95,3.95,3.95,3.85,3.75,3.7,3.6,3.3,2.2,.1]; tone=np.r_[1,1,1,0,0,0,0,0,2,2,3,3,3,3,3]; e1=unit3(np.cross(CIG,[0,1,0])); e2=np.cross(e1,CIG); rng=np.random.default_rng(5); k=16; a=np.arange(k)/k*2*np.pi
    v=np.concatenate([MOUTH+CIG*zz+np.outer(np.cos(a)*rr*(1+(rng.random(k)-.5)*(.22 if t==3 else 0)),e1)+np.outer(np.sin(a)*rr*(1+(rng.random(k)-.5)*(.22 if t==3 else 0)),e2)+CIG*(np.outer(rng.random(k)-.5,[1.6 if t==3 and rr>1 else 0])) for zz,rr,t in zip(z,r,tone)]); v[-2*k:]+=np.array([0,-1.6,0])
    F=[[i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j] for i in range(len(z)-1) for j in range(k)]; return v,F,np.repeat(tone,k),np.repeat(z,k)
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
    beard=on*sm(1612,1596,y+np.abs(x)*.12)*sm(45,70,z)*sm(1532,1556,y); lip=sm(1.,.0,((x/27)**2+((y-1594)/8.5)**2)); beard=np.maximum(beard,on*sm(1602,1605,y)*sm(1616,1612,y)*sm(30,22,np.abs(x))*(z>120))*(1-lip); mul*=1-(beard*(.16+.2*(spots>.72)))[...,None]*[1.,.9,.72]
    ph=np.degrees(np.arctan2(np.abs(x),np.hypot(y-C[1],z-C[2]))); ps=np.degrees(np.arctan2(y-C[1],z-C[2])); ps=np.where(ps<-60,ps+360,ps); r=np.linalg.norm(np.stack([x,y,z],-1)-C,axis=-1); e=np.minimum(rad(ps-np.interp(ph,*zip(*FRONT))),rad(np.interp(ph,*zip(*BACK))-ps))*r*np.cos(rad(ph)); e=np.where(np.abs(x)>48,np.minimum(e,ringear(y,z)),e); root=on*sm(-7,5,e+(spots-.5)*7)*(y>1560); img=img*mul; img=img*(1-root[...,None])+np.array([.028,.017,.011])*root[...,None]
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
