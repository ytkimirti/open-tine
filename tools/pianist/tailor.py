"""Cuts the suit and lets him sit down in it. The folds form on an even net without collar, lapels or pockets; those then ride on it as they were cut. blender -b -P tailor.py -- [jacket|trousers] [name=value]"""
import sys, subprocess; sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent)); from cloth import *
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []; arg=dict(a.split('=') for a in args if '=' in a); g=lambda n,d: float(arg.get(n,d)); ONLY=[a for a in args if '=' not in a] or ['trousers','jacket']; WD=__import__('human').W; TAG=arg.get('tag','')
SIT_,REST=int(g('sit',130)),int(g('rest',90)); N=SIT_+REST; HEM=g('hem',835); K=KEEP.index
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
b=body(); W=merged(b); q=bones(b['rig']); way=[sit(q,min(1,(f-1)/(SIT_-1))) for f in range(1,N+1)]; suit=Wear(A/'sys/clothes/male_elegantsuit01'); sv=suit.on(b['v']); sW=suit.weights(W); uv=np.zeros((len(sv),2)); F=[list(f) for f in suit.F]
for f,t in zip(suit.F,suit.Ft): uv[f]=suit.t[t]
p=np.arange(len(sv))
def top(a):
    while p[a]!=a: p[a]=p[p[a]]; a=p[a]
    return a
for f in F:
    for c in f[1:]: p[top(c)]=top(f[0])
r=np.array([top(i) for i in range(len(sv))]); coat=r==np.argmax(np.bincount(r)); arms=sW[:,[K(a+s) for a in('upperarm01','lowerarm01') for s in('.L','.R')]].sum(1)
# The cut: long enough to sit on, straight from the arm down as they were worn, trousers narrower towards the shoe.
trunk=coat&(arms<.5); y0,ys=1100.,sv[coat][:,1].min(); mid=np.array([0,0,(sv[trunk&(np.abs(sv[:,1]-1100)<60)][:,2]).mean()]); low=trunk&(sv[:,1]<y0); fore=sm(-60,110,sv[:,2]-mid[2]); hem_=(HEM+g('tail',60)*(1-fore)-g('fall',35)*fore)[low]; sv[low,1]=y0-(y0-sv[low,1])*(y0-hem_)/(y0-ys); wide=1+g('ease',.1)*sm(840,1010,sv[:,1])*sm(1330,1180,sv[:,1])+g('box',.07)*np.exp(-((sv[:,1]-1090)/75)**2)*(1-sm(.0,.5,arms)); wide=np.where(coat,wide,1.); sv[:,[0,2]]=mid[[0,2]]+(sv[:,[0,2]]-mid[[0,2]])*wide[:,None]
cuff_=sv[~coat][:,1].min(); leg_=~coat&(sv[:,1]<500); sv[leg_,1]=500-(500-sv[leg_,1])*(500-g('ankle',205))/(500-cuff_) # they ended above the ankle once he sat
for s in('.L','.R'):
    k,n=b['rig'][0]['lowerleg01'+s][1],b['rig'][0]['foot'+s][1]; m=~coat&((sv[:,0]>0)==(s=='.L')); t=np.clip((k[1]+120-sv[:,1])/(k[1]+120-n[1]),0,1); ax=k+(n-k)*((sv[:,1]-k[1])/(n[1]-k[1]))[:,None]; nar=1-g('taper',-.2)*sm(0,1,t); sv=np.where((m&(t>0))[:,None]&(np.arange(3)!=1),ax+(sv-ax)*nar[:,None],sv)
# Open below the button: a cut up the middle of the front, where one side lies over the other.
def slit():
    global sv,uv,sW,coat,arms
    import heapq; front=coat&(sv[:,2]>mid[2])&(np.abs(sv[:,0])<70)&(sv[:,1]<1130); E={}
    for f in F:
        for i in range(len(f)): a,c=f[i],f[(i+1)%len(f)]; (E.setdefault(a,set()).add(c),E.setdefault(c,set()).add(a)) if front[a] and front[c] else 0
    pts=np.where(front)[0]; hem=pts[sv[pts,1]<HEM+10]; x0=float(sv[hem][np.argmin(sv[hem,1]+np.abs(sv[hem,0])*.5),0]); a0=int(hem[np.argmin(np.abs(sv[hem,0]-x0)+sv[hem,1]-HEM)]); dist={a0:0.}; prev={}; h=[(0.,a0)]
    while h:
        d,a=heapq.heappop(h)
        if d>dist[a]: continue
        for c in E.get(a,()):
            w=d+np.linalg.norm(sv[a]-sv[c])*(1+abs(sv[c,0]-x0)/4)
            if w<dist.get(c,1e9): dist[c]=w; prev[c]=a; heapq.heappush(h,(w,c))
    end=min((c for c in dist if sv[c,1]>1040),key=lambda c: abs(sv[c,1]-1050)+4*abs(sv[c,0]-x0)); path=[end]
    while path[-1] in prev: path.append(prev[path[-1]])
    on=set(path[1:]); new={a:len(sv)+i for i,a in enumerate(path[1:])}; order=sorted(path,key=lambda a: sv[a,1]); py,px=sv[order,1],sv[order,0]; sv=np.concatenate([sv,sv[path[1:]]]); uv=np.concatenate([uv,uv[path[1:]]]); sW=np.concatenate([sW,sW[path[1:]]]); coat=np.concatenate([coat,coat[path[1:]]]); arms=np.concatenate([arms,arms[path[1:]]])
    for f in F:
        if on&set(f) and sv[f][:,0].mean()>np.interp(sv[f][:,1].mean(),py,px): f[:]=[new.get(c,c) for c in f]
    print('open below',round(sv[end,1]),'at x',round(x0),len(path),'points')
slit()
def sewn(): # the vent at the back is sewn up: loose, it would hang over the bench. A strip joins its two sides
    global F,FT
    own={}
    for i,f in enumerate(F):
        if coat[f[0]]:
            for k in range(len(f)): own.setdefault(tuple(sorted((f[k],f[(k+1)%len(f)]))),[]).append((i,k))
    near={}; back=lambda a: abs(sv[a,0])<45 and sv[a,2]<mid[2] and sv[a,1]<1110
    for (a,c),m in own.items():
        if len(m)==1 and back(a) and back(c): near.setdefault(a,[]).append(c); near.setdefault(c,[]).append(a)
    tip=max(near,key=lambda a: sv[a,1]); sides=[]
    for a in near[tip]:
        way_=[tip,a]
        while True:
            c=[x for x in near[way_[-1]] if x!=way_[-2]]
            if not c or sv[c[0],1]>sv[way_[-1],1]-3 or len(way_)>40: break
            way_.append(c[0])
        sides.append(way_)
    A_,B_=sides; i=j=0; new=[]; tex=[]
    def put(a,c,o): # one triangle on the edge a-c, wound against the face it joins, in the colour of that edge
        f,k=own[tuple(sorted((a,c)))][0]; n=len(F[f]); x,y_=F[f][k],F[f][(k+1)%n]; tx,ty=FT[f][k],FT[f][(k+1)%n]; new.append([y_,x,o]); tex.append([ty,tx,tx])
    while i<len(A_)-1 or j<len(B_)-1:
        if j==len(B_)-1 or (i<len(A_)-1 and sv[A_[i+1],1]>=sv[B_[j+1],1]): i+=1; (put(A_[i-1],A_[i],B_[j]) if B_[j]!=tip else None)
        else: j+=1; (put(B_[j-1],B_[j],A_[i]) if A_[i]!=tip else None)
    print('vent sewn from',sv[tip].round(),'to',sv[A_[-1]].round(),sv[B_[-1]].round(),len(new),'faces'); F=F+new; FT=FT+tex
FT=[list(t) for t in suit.Ft]; sewn()
def even(v,F,it): # without what is sewn on
    e=np.array(sorted({tuple(sorted((f[i],f[(i+1)%len(f)]))) for f in F for i in range(len(f))})); c={}
    for f in F:
        for i in range(len(f)): t=tuple(sorted((f[i],f[(i+1)%len(f)]))); c[t]=c.get(t,0)+1
    rim=np.zeros(len(v),bool); rim[[x for t,m in c.items() if m==1 for x in t]]=True; d=np.maximum(1,np.bincount(e.ravel(),minlength=len(v)))[:,None]
    for i in range(it): s=np.zeros_like(v); np.add.at(s,e[:,0],v[e[:,1]]); np.add.at(s,e[:,1],v[e[:,0]]); v=np.where(rim[:,None],v,v+(s/d-v)*(.6 if i%2==0 else -.624))
    return v
tris=lambda F: np.array([[f[0],f[i],f[i+1]] for f in F for i in range(1,len(f)-1) if len({f[0],f[i],f[i+1]})==3])
def net(name,v,F,L,it):
    i,o=TMP/(name+'.npz'),TMP/(name+'-even.npz'); np.savez(i,v=even(v,F,it),f=tris(F)); print(subprocess.run(['uv','run','--no-project','--with','gpytoolbox','--with','numpy','--with','scipy','python',str(Path(__file__).with_name('even.py')),str(i),str(o),str(L)],capture_output=True,text=True).stdout.strip()); z=np.load(o); return z['v'],z['f']
Path=__import__('pathlib').Path
def ride(v,rv,rf): # where each point lies on the net: a triangle, how far along it, and how far off
    t=BVHTree.FromPolygons([tuple(x) for x in rv],rf.tolist()); I=np.array([t.find_nearest(mathutils.Vector(x))[2] for x in v]); a,b_,c=(rv[rf[I,j]] for j in range(3)); e0,e1,d=b_-a,c-a,v-a; d00,d01,d11,d20,d21=(e0*e0).sum(1),(e0*e1).sum(1),(e1*e1).sum(1),(d*e0).sum(1),(d*e1).sum(1); D=np.maximum(1e-9,d00*d11-d01*d01); y=(d11*d20-d01*d21)/D; z=(d00*d21-d01*d20)/D; w=np.clip(np.stack([1-y-z,y,z],1),0,1); w/=w.sum(1)[:,None]; return I,w
def turned(rv,pv,rf): # how each point of the net has turned: from the way its triangles lie
    def axes(v): e=v[rf[:,1]]-v[rf[:,0]]; n=np.cross(e,v[rf[:,2]]-v[rf[:,0]]); return e,n
    e,n0=axes(rv); d,n1=axes(pv); m0=np.stack([rv[rf[:,1]]-rv[rf[:,0]],rv[rf[:,2]]-rv[rf[:,0]],n0/np.sqrt(np.linalg.norm(n0,axis=1))[:,None]],2); m1=np.stack([pv[rf[:,1]]-pv[rf[:,0]],pv[rf[:,2]]-pv[rf[:,0]],n1/np.sqrt(np.maximum(1e-9,np.linalg.norm(n1,axis=1)))[:,None]],2); G=m1@np.linalg.inv(m0); M=np.zeros((len(rv),3,3)); [np.add.at(M,rf[:,j],G) for j in range(3)]; u,_,vt=np.linalg.svd(M); s=np.sign(np.linalg.det(u@vt)); u[:,:,2]*=s[:,None]; return u@vt
def onto(v,rv,rf,pv): # what is sewn on, carried along
    I,w=ride(v,rv,rf); R=turned(rv,pv,rf); foot=(rv[rf[I]]*w[...,None]).sum(1); M=(R[rf[I]]*w[...,None,None]).sum(1); u,_,vt=np.linalg.svd(M); return (pv[rf[I]]*w[...,None]).sum(1)+np.einsum('ijk,ik->ij',u@vt,v-foot)
def pressed(v,deep=5.): # a crease down the front and the back of each leg
    v=v.copy()
    for s in(-1,1):
        m=np.where((v[:,0]*s>0)&(v[:,1]<900))[0]; h=np.arange(40,921,40); c=np.array([v[m][np.abs(v[m][:,1]-y)<45][:,[0,2]].mean(0) if (np.abs(v[m][:,1]-y)<45).sum()>8 else [np.nan]*2 for y in h]); ok=~np.isnan(c[:,0]); d=v[m][:,[0,2]]-np.stack([np.interp(v[m][:,1],h[ok],c[ok,i]) for i in(0,1)],1); r=np.linalg.norm(d,axis=1); a=np.arctan2(d[:,0],np.abs(d[:,1])); v[np.ix_(m,[0,2])]+=d/r[:,None]*(deep*np.exp(-np.abs(a)/.13)*sm(900,760,v[m][:,1]))[:,None]
    return v
def raised(v,o,deep=4.): # the collar lies on the back of the coat as a second cloth, with an edge of its own
    me=o.data; n=np.array([x.normal for x in me.vertices]); u=uvs(o); on=(u[:,0]>.1)&(u[:,0]<.23)&(v[:,1]>1380+UP); return v+n*(deep*on*sm(.8605,.8655,u[:,1]-.018*(np.abs(u[:,0]-.1625)/.045)**2))[:,None]
def collar(dv,df,dw):
    """The wide collar of 1970, long points in front: a sheet that starts round the neck and walks out over the coat, as far as it was cut."""
    t=BVHTree.FromPolygons([tuple(x) for x in dv],[tuple(int(c) for c in f) for f in df]); V_=mathutils.Vector; top=g('neck',1530)+UP; ring=dv[(np.abs(dv[:,1]-top)<14)&(np.abs(dv[:,0])<95)]; ax=np.array([0,top,(ring[:,2].min()+ring[:,2].max())/2]); n,m=121,13; A_=np.linspace(-1,1,n)*(180-g('open',34)); O=[]; print('neck',ring.min(0).round(),ring.max(0).round())
    for a in A_: # from one point round the back to the other: 0 is the back
        r=np.array([np.sin(np.radians(a)),0,-np.cos(np.radians(a))]); f=abs(a)/(180-g('open',34)); h=t.ray_cast(V_(ax+r*190+[0,16*(1-f),0]),V_(-r),190); p=np.array(h[0]) if h[0] is not None else ax+r*66; L=np.interp(f,[0,.4,.62,.82,1],[74,78,96,132,g('point',178)]); w_=sm(.6,1,f); r_=r*(1-w_)+np.array([np.sign(a)*.40,-1,.1])*w_; row=[]
        for k in range(m):
            l,no,_,_=t.find_nearest(V_(p)); l,no=np.array(l),np.array(no); no=no if no@(l-ax+[0,60,0])>0 else -no; u=k/(m-1); row.append(l+no*(5+5*np.sin(np.pi*min(1,u*1.25))*(1-u)+2*(1-f))); d=r_-no*(r_@no); d-=no*(d@no); p=l+unit(d)*L/(m-1)
        row+=[row[-1]-no*2.2,row[-2]-no*3.4,row[-4]-no*3.4]; O.append(row)
    G=np.array(O); 
    for _ in range(4): G[1:-1]=G[1:-1]*.5+(G[:-2]+G[2:])*.25
    for _ in range(3): G[:,1:m-1]=G[:,1:m-1]*.5+(G[:,:m-2]+G[:,2:m])*.25
    k_=np.abs(A_)/(180-g('open',34)); soft_=sm(.72,.5,k_)[:,None,None]
    for _ in range(90): H=G.copy(); H[1:-1]=G[1:-1]*.5+(G[:-2]+G[2:])*.25; G=G+(H-G)*soft_ # an even edge across the back
    for i,j in np.ndindex(n,m):
        l,no,_,_=t.find_nearest(V_(G[i,j])); l,no=np.array(l),np.array(no); no=no if no@(l-ax+[0,60,0])>0 else -no; d=(G[i,j]-l)@no; G[i,j]+=no*max(0,4.5-d)
    G[:,m]=G[:,m-1]*1.; G[:,m,1]-=2.; G[:,m+1]=G[:,m-2]-(G[:,m-3]-G[:,m-2])*0; G[:,m+1,1]-=3.
    # the stand it folds over: up the neck behind, low in front. Inside, over the top edge, and out again onto the coat
    r_=np.stack([np.sin(np.radians(A_)),0*A_,-np.cos(np.radians(A_))],1); high=(8+g('stand',38)*sm(1.,.3,k_))[:,None]; up_=np.array([0,1.,0]); p0=G[:,0]; G=np.concatenate([np.stack([p0-r_*a_+up_*(high*h_+o_) for a_,h_,o_ in((13,0,-8),(12,.6,0),(10.5,1,-1.5),(8.5,1,.8),(6,1,0),(3.6,.75,0),(1.4,.4,0),(.2,.15,0))],1),G],1)
    M=G.shape[1]; v=G.reshape(-1,3); f=np.array([[i*M+j,i*M+j+1,(i+1)*M+j+1,(i+1)*M+j] for i in range(n-1) for j in range(M-1)]); c=v[f].mean(1); nn=np.cross(v[f[:,2]]-v[f[:,0]],v[f[:,3]]-v[f[:,1]]); s_=np.median((nn*(c-ax)).sum(1)[np.arange(len(f))%(M-1)-8<m-1]); f=f if s_>0 else f[:,::-1]
    kd=KDTree(len(dv)); [kd.insert(tuple(x),i) for i,x in enumerate(dv)]; kd.balance(); w=dw[[kd.find(tuple(x))[1] for x in v]]; uv=np.stack([.06+(np.repeat(np.arange(n),M)/n)*.08,.70+np.tile(np.arange(M)/M,n)*.03],1); return v,f,uv[f],w
P=bend(b['v'],W,KEEP,q); k=[i for i in range(len(b['F'])) if b['G'][i]=='body' and 90<b['v'][b['F'][i]][:,1].mean()<1540]
LIMB={'upperarm01.L':1,'lowerarm01.L':1,'upperarm01.R':2,'lowerarm01.R':2,'upperleg01.L':8,'lowerleg01.L':8,'foot.L':8,'upperleg01.R':16,'lowerleg01.R':16,'foot.R':16}; limb=np.array([LIMB.get(n,4) for n in KEEP])[W.argmax(1)]
bt=tris([b['F'][i] for i in k]); on=np.unique(bt); to=-np.ones(len(W),int); to[on]=np.arange(len(on)); bl=limb[bt]; bl=bl[:,0]|bl[:,1]|bl[:,2]; bt=to[bt]; skin=np.array([bend(b['v'][on],W[on],KEEP,w) for w in way],np.float32); y=P[:13380][(P[:13380,2]>930)&(np.abs(P[:13380,0])<200)][:,1].min()+4; print('seat at',round(y))
out_=lambda v,f: f if np.einsum('ij,ij->',v[f[:,0]]-v.mean(0),np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]))>0 else f[:,::-1]
exe=__import__('os').environ.get('DRAPE') or TMP/'drape' # or a script that runs it on a bigger machine
if not __import__('os').environ.get('DRAPE'): subprocess.run(['g++','-O3','-march=native','-ffast-math','-fopenmp',str(Path(__file__).with_name('drape.cpp')),'-o',str(exe)],check=True)
def settle(name,rv,rf,film,pin,mask,under=None,**k):
    """drape.cpp: the film is where the cloth would be if it were skin, pin how much it holds to that (1: altogether), mask which limbs it lies on, the second set as far as it touches them."""
    e=np.unique(np.sort(np.concatenate([rf[:,[0,1]],rf[:,[1,2]],rf[:,[2,0]]]),1),axis=0); far={}
    for t in rf:
        for i in range(3): far.setdefault(tuple(sorted((t[i],t[(i+1)%3]))),[]).append(t[(i+2)%3])
    d=np.array([x for x in far.values() if len(x)==2]); L=lambda q: np.linalg.norm(rv[q[:,0]]-rv[q[:,1]],axis=1); more=1+k.get('ease',.02)*(pin<1); el=L(e)*(more[e[:,0]]+more[e[:,1]])/2; stiff=k.get('stiff',np.ones(len(rv))); u,ut=(under[0],out_(under[0][0],under[1])) if under else (np.zeros((0,0,3),np.float32),np.zeros((0,3),int))
    h=np.array([len(rv),len(rf),N,skin.shape[1],len(bt),u.shape[1] if under else 0,len(ut),len(e),len(d),int(g('sub',12)),0,0],np.int32); o=np.zeros(20,np.float32); o[:17]=[60,g('soft',2e-7),g('push',8),k.get('bend',g('bend',1e-5)),g('thick',9),k.get('gap',3),g('drag',2.),g('rub',.5),y,420,.18,.36,g('over',4),0,g('calm',.5),*BENCH]
    a=TMP/(name+'.in'); a.write_bytes(b''.join(np.ascontiguousarray(x).astype(t).tobytes() for x,t in ((h,'i4'),(o,'f4'),(rv,'f4'),(out_(rv,rf),'i4'),(e,'i4'),(el,'f4'),(d,'i4'),(L(d),'f4'),((stiff[d[:,0]]+stiff[d[:,1]])/2,'f4'),(pin,'f4'),(mask,'i4'),(film,'f4'),(skin,'f4'),(out_(skin[0],bt),'i4'),(bl,'i4'),(u,'f4'),(ut,'i4')))); t=time.time(); r=subprocess.run([str(exe),str(a),str(a)+'.out'],capture_output=True,text=True,env={**__import__('os').environ,'OMP_NUM_THREADS':str(int(g('cores',6))),'OMP_WAIT_POLICY':'passive'}); print(r.stdout+r.stderr+f'{name} settled in {time.time()-t:.0f} s',flush=True); return np.concatenate([np.float32(film[:1]),np.fromfile(str(a)+'.out',np.float32).reshape(N-1,-1,3)])
for name in ('trousers','jacket'):
    if name not in ONLY: continue
    m=coat if name=='jacket' else ~coat; ix=np.where(m)[0]; to=-np.ones(len(sv),int); to[ix]=np.arange(len(ix)); fk=[i for i,f in enumerate(F) if m[f[0]]]; f_=[[int(to[c]) for c in F[i]] for i in fk]; v=sv[ix]
    rv,rf=net(name,v,f_,g('mm',11 if name=='jacket' else 12),60 if name=='jacket' else 12); I,w=ride(rv,v,(tt:=tris(f_))); rW=(sW[ix][tt[I]]*w[...,None]).sum(1); rW/=rW.sum(1)[:,None]; rU=(uv[ix][tt[I]]*w[...,None]).sum(1); film=np.array([bend(rv,rW,KEEP,x) for x in way],np.float32); left=rv[:,0]>0
    if name=='trousers': # the hems are drawn down the shins a little, or the legs would gather above the shoe
        for i,x in enumerate(way): down=np.where(left[:,None],x['lowerleg01.L'][1]@[0,-1.,0],x['lowerleg01.R'][1]@[0,-1.,0]); film[i]+=down*(g('pull',60)*sm(.5,1,i/(N-1))*sm(480,215,rv[:,1]))[:,None]
        pin=np.maximum(np.clip((rv[:,1]-rv[:,1].max()+45)/30,0,1),g("cling",.12)*sm(g("ankle",205)+190,g("ankle",205)+10,rv[:,1])); path=settle(name,rv,rf,film,pin,np.stack([np.where(left,8,16)|4,0*left],1),ease=g('ease2',.02),bend=g('bend2',2.5e-5),stiff=1+g('press',3)*sm(560,420,rv[:,1])+g('cuffs',8)*sm(255,205,rv[:,1])) # pressed below the knee, and the hem is double
    else:
        shirt=(rU[:,0]>.32)&(rU[:,0]<.5)&(rU[:,1]>.81)&~((rU[:,0]>.42)&(rU[:,1]<.895)); far=np.zeros(len(rv))
        for s in 'LR': e,n=q['lowerarm01.'+s][0],b['rig'][0]['wrist.'+s][1]; a=((rv-e)@(n-e))/((n-e)@(n-e)); near=np.linalg.norm(np.cross(rv-e,unit(n-e)),axis=1)<130; far=np.maximum(far,np.where(near,sm(.5,.8,a),0))
        arm=rW[:,[K(a+s) for a in('upperarm01','lowerarm01') for s in('.L','.R')]].sum(1); pad=.25*sm(1395+UP,1450+UP,rv[:,1])*(1-sm(.2,.6,arm)); neck=np.clip((rv[:,1]-1462-UP)/30,0,1); pin=np.maximum.reduce([shirt*1.,far,neck,pad]); own=np.where(left,1,2); mask=np.stack([np.where(arm>.45,own,4|8|16),np.where(arm>.45,4,np.where(arm>.12,own,0))],1); z=np.load(WD/('trousers'+TAG+'.npz')) if g('legs',1) else None
        chest=1+g('canvas',60)*(rv[:,2]>mid[2])*sm(1050,1150,rv[:,1])*(1-sm(.1,.4,arm)); path=settle(name,rv,rf,film,pin,mask,(z['path'],z['rf']) if z is not None else None,ease=g('ease1',.035)+(g('ease3',.13)-g('ease1',.035))*sm(.35,.7,arm),gap=5,stiff=(chest+g('pocket',60)*sm(62,30,np.abs(rv[:,1]-1012))*sm(110,70,np.abs(rv[:,2]-mid[2]-35))*(np.abs(rv[:,0])>90)*(1-sm(.1,.4,arm)))*(1-(1-g('thin',.35))*sm(.35,.7,arm)))
    pv=path[-1].astype(float)
    do,dv,dw=mesh(name+'-cut',v,suit.t,f_,[FT[i] for i in fk],sW[ix],1 if name=='jacket' else 2); dv=pressed(dv) if name=='trousers' else raised(dv,do,0.); out=onto(dv,rv,rf,pv); df=np.array([list(x.vertices) for x in do.data.polygons]); du=np.array([l.uv for l in do.data.uv_layers[0].data]).reshape(-1,4,2)
    if name=='jacket' and g('collar',1): cv,cf,cu,cw=collar(dv,df,dw); out=np.concatenate([out,onto(cv,rv,rf,pv)]); df=np.concatenate([df,cf+len(dv)]); du=np.concatenate([du,cu]); dw=np.concatenate([dw,cw]); dv=np.concatenate([dv,cv])
    np.savez(WD/(name+TAG+'.npz'),v=out,f=df,uv=du,w=dw,cut=dv,path=np.array(path,np.float32),rf=rf,pv=pv,seat=y); print('saved',name,len(dv),flush=True)
