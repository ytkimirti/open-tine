"""Puts the suit on the bent body and lets it settle: every seam keeps the length it was cut to, so the folds are where a real jacket has them. blender -b -P cloth.py -- [frames]"""
import bpy, sys, math, time, struct, tempfile; sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent)); from pose import *
import mathutils
TMP=__import__('pathlib').Path(tempfile.mkdtemp())
N=int(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else 45
# The few bones the page moves, and which of MakeHuman's go into each.
KEEP=['root','spine05','spine04','spine03','spine02','spine01','neck01','neck02','head']+[a+s for s in('.L','.R') for a in('clavicle','upperarm01','lowerarm01','upperleg01','lowerleg01','foot')]
PAR=dict(spine05='root',spine04='spine05',spine03='spine04',spine02='spine03',spine01='spine02',neck01='spine01',neck02='neck01',head='neck02')
for _s in('.L','.R'): PAR|={'clavicle'+_s:'spine01','upperarm01'+_s:'clavicle'+_s,'lowerarm01'+_s:'upperarm01'+_s,'upperleg01'+_s:'root','lowerleg01'+_s:'upperleg01'+_s,'foot'+_s:'lowerleg01'+_s}
def merged(b):
    B,_=b['rig']; to={}
    for n in b['names']:
        q=n
        while q not in KEEP: q=B[q][0]
        to[n]=q
    M=np.zeros((len(b['v']),len(KEEP)))
    for i,n in enumerate(b['names']): M[:,KEEP.index(to[n])]+=b['W'][:,i]
    return M
sm=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def mesh(n,v,t,F,Ft,W,sub):
    me=bpy.data.meshes.new(n); me.from_pydata([tuple(x/1000) for x in v],[],F); u=me.uv_layers.new(); k=0
    for f in Ft:
        for c in f: u.data[k].uv=t[c]; k+=1
    o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o)
    for i,b in enumerate(KEEP):
        g=o.vertex_groups.new(name=b)
        for j in np.where(W[:,i]>1e-4)[0]: g.add([int(j)],float(W[j,i]),'REPLACE')
    return (o,*(finer(o,sub) if sub else read(o)))
def finer(o,sub=1):
    if sub:
        s=o.modifiers.new('s','SUBSURF'); s.levels=sub; s.uv_smooth='PRESERVE_BOUNDARIES'; bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='s')
    return read(o)
def read(o):
    v=np.array([x.co for x in o.data.vertices])*1000; W=np.zeros((len(v),len(KEEP)))
    for x in o.data.vertices:
        for g in x.groups:
            if g.group<len(KEEP): W[x.index,g.group]=g.weight
    return v,W/np.maximum(1e-9,W.sum(1))[:,None]
def uvs(o): # one uv for each corner, by vertex: the mean is enough for painting masks
    n=len(o.data.vertices); s=np.zeros((n,2)); c=np.zeros(n); u=o.data.uv_layers[0].data
    for l in o.data.loops: s[l.vertex_index]+=u[l.index].uv; c[l.vertex_index]+=1
    return s/np.maximum(1,c)[:,None]
def moves(o,frames): # the object goes through these shapes, one a frame
    f=TMP/(o.name+'.pc2'); f.write_bytes(struct.pack('<12siiffi',b'POINTCACHE2\0',1,len(frames[0]),1.,1.,len(frames))+np.asarray(frames,np.float32).__truediv__(1000).astype(np.float32).tobytes())
    m=o.modifiers.new('moves','MESH_CACHE'); m.cache_format='PC2'; m.filepath=str(f); m.frame_start=1; m.interpolation='NONE'
def sit(q,s):
    """On the way from standing with the arms a little out (0) to the keys (1)."""
    P,R={},{}; Q0=mathutils.Matrix(FACE.tolist()).to_quaternion()
    for n in KEEP:
        r,Rn,p=q[n]; leg=n[:5] in('upper','lower','foot.') and 'leg' in n or n[:4]=='foot'; k=sm(0,.3,s) if leg else sm(.4,.8,s); R[n]=np.array(Q0.slerp(mathutils.Matrix(Rn.tolist()).to_quaternion(),k).to_matrix()); u=PAR.get(n)
        P[n]=p if u is None else R[u]@(r-q[u][0])+P[u]
    return {n:(q[n][0],R[n],P[n]) for n in KEEP}
def hard(o,out=.003,fr=8): m=o.modifiers.new('c','COLLISION'); c=o.collision; c.thickness_outer=out; c.thickness_inner=.02; c.cloth_friction=fr; c.use_culling=False; c.use_normal=o.name=='skin'
def sew(o,rest,pin,**k):
    g=o.vertex_groups.new(name='pin')
    for i in np.where(pin>.001)[0]: g.add([int(i)],float(pin[i]),'REPLACE')
    m=o.modifiers.new('cloth','CLOTH'); s=m.settings; s.quality=k.get('q',9); s.mass=.35; s.air_damping=2.5; s.tension_stiffness=s.compression_stiffness=k.get('ten',22); s.shear_stiffness=k.get('shear',9); s.bending_stiffness=k.get('bend',1.6); s.tension_damping=s.compression_damping=s.shear_damping=9; s.bending_damping=1.; s.vertex_group_mass='pin'; s.pin_stiffness=1.2; s.shrink_min=-k.get('room',.03)
    c=m.collision_settings; c.collision_quality=4; c.distance_min=.003; c.use_self_collision=k.get('own',False); c.self_distance_min=.004; m.point_cache.frame_start=1; m.point_cache.frame_end=N; return m
def settle(o):
    S=bpy.context.scene; t=time.time(); path=[]
    for f in range(1,N+1):
        S.frame_set(f)
        e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); v=np.empty(len(e.data.vertices)*3,np.float32); e.data.vertices.foreach_get('co',v); v=v.reshape(-1,3).astype(float)*1000; path.append(v)
        if f%10==0 or f<4: print(o.name,f,round(time.time()-t),'s',flush=True)
    print(o.name,len(v),'settled in',round(time.time()-t),'s','moved',np.percentile(np.linalg.norm(v-was[o.name],axis=1),[50,95,100]).round(1)); return path
def smooth(v,o,n=3): # take out the crumbs, keep the folds
    e=np.array([x.vertices[:] for x in o.data.edges]); d=np.bincount(e.ravel(),minlength=len(v))[:,None]; rim=np.zeros(len(v),bool); c={}
    for p in o.data.polygons:
        for k in p.edge_keys: c[k]=c.get(k,0)+1
    for k,x in c.items():
        if x==1: rim[list(k)]=True
    for i in range(2*n):
        s=np.zeros_like(v); np.add.at(s,e[:,0],v[e[:,1]]); np.add.at(s,e[:,1],v[e[:,0]]); v=np.where(rim[:,None],v,v+(s/np.maximum(1,d)-v)*(.5 if i%2==0 else -.52))
    return v
was={}
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.gravity=(0,-9.8,0); S.frame_end=N; S.render.fps=24
    b=body(); W=merged(b); q=bones(b['rig']); way=[sit(q,(f-1)/(N-1)) for f in range(1,N+1)]; P=bend(b['v'],W,KEEP,q); suit=Wear(A/'sys/clothes/male_elegantsuit01'); sv=suit.on(b['v']); sW=suit.weights(W)
    HEM=30 # cut this much shorter: sitting, his jacket ends where the bench begins
    p=np.arange(len(sv))
    def f(a):
        while p[a]!=a: p[a]=p[p[a]]; a=p[a]
        return a
    for F in suit.F:
        for c in F[1:]: p[f(c)]=f(F[0])
    r=np.array([f(i) for i in range(len(sv))]); big=np.argmax(np.bincount(r)); legs=r!=big; out={}
    # what the cloth lies on: the body without hands, the bench
    k=[i for i in range(len(b['F'])) if b['G'][i]=='body' and 90<b['v'][b['F'][i]][:,1].mean()<1540 and W[b['F'][i]][:,[KEEP.index('lowerarm01.L'),KEEP.index('lowerarm01.R')]].sum(1).mean()<.95]; sk=bpy.data.meshes.new('skin'); sk.from_pydata([tuple(x/1000) for x in P],[],[b['F'][i] for i in k]); so=bpy.data.objects.new('skin',sk); S.collection.objects.link(so); moves(so,[bend(b['v'],W,KEEP,w_) for w_ in way]); hard(so,.004,4)
    y=P[:13380][(P[:13380,2]>930)&(np.abs(P[:13380,0])<200)][:,1].min()+4; print('seat at',round(y)); bm=bpy.data.meshes.new('bench'); bm.from_pydata([(x*.33,a,z) for a in(0,-.05) for z in(.84,1.2) for x in(-1,1)],[],[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]); bo=bpy.data.objects.new('bench',bm); S.collection.objects.link(bo); bv=np.array([x.co for x in bm.vertices])*1000; moves(bo,[bv+[0,y-420*(1-sm(.26,.5,f/N)),0] for f in range(1,N+1)]); hard(bo,.004,4)
    for name,m,sub in (('trousers',legs,0),('jacket',~legs,0)):
        ix=np.where(m)[0]; to=-np.ones(len(sv),int); to[ix]=np.arange(len(ix)); fk=[i for i,F in enumerate(suit.F) if m[F[0]]]
        if name=='jacket': y0,ys=1075.,sv[ix][:,1].min(); sv[ix]=np.where((sv[ix][:,1:2]<y0)&(np.abs(sv[ix][:,:1])<260)&(np.arange(3)==1),y0-(y0-sv[ix])*(1-HEM/(y0-ys)),sv[ix]); print('hem',ys.round())
        o,rest,w=mesh(name,sv[ix],suit.t,[[int(to[c]) for c in suit.F[i]] for i in fk],[suit.Ft[i] for i in fk],sW[ix],sub); at=bend(rest,w,KEEP,q); was[name]=at; moves(o,[bend(rest,w,KEEP,w_) for w_ in way]); u=uvs(o)
        if name=='trousers': pin=np.clip((rest[:,1]-rest[:,1].max()+45)/30,0,1); pin=np.maximum.reduce([pin,np.full(len(rest),.03),np.clip((170-rest[:,1])/70,0,1),.15*np.clip((440-rest[:,1])/60,0,1)]); d=sew(o,rest,pin,ten=22,bend=5.,room=.03)
        else:
            shirt=(u[:,0]>.32)&(u[:,0]<.5)&(u[:,1]>.81)&~((u[:,0]>.42)&(u[:,1]<.895)); d1=np.abs(rest[:,0])/rest[:,0].max(); low=w[:,[KEEP.index('lowerarm01.L'),KEEP.index('lowerarm01.R')]].sum(1); wr=np.array([q['lowerarm01.'+s][0]+(b['rig'][0]['wrist.'+s][1]-q['lowerarm01.'+s][0])*.45 for s in 'LR']); far=np.zeros(len(rest))
            for s,(e,n) in {s:(q['lowerarm01.'+s][0],b['rig'][0]['wrist.'+s][1]) for s in 'LR'}.items(): L=np.linalg.norm(n-e); a=((rest-e)@unit(n-e))/L; near=np.linalg.norm(np.cross(rest-e,unit(n-e)),axis=1)<130; far=np.maximum(far,np.where(near,np.clip((a-.02)/.3,0,1),0))
            neck=np.clip((rest[:,1]-1490*TALL/1790)/25,0,1); pin=np.maximum.reduce([shirt*1.,far,neck,np.full(len(rest),.012)]); d=sew(o,rest,pin,ten=18,shear=8,bend=5.,room=.045)
        rough=[list(x.vertices) for x in o.data.polygons]; path=settle(o); v=smooth(path[-1],o,1); d.show_viewport=False; o.modifiers.clear()
        if name=='trousers': moves(o,path); hard(o,.003,12)
        if name=='trousers': film=o; o=o.copy(); o.data=film.data.copy(); o.modifiers.clear(); S.collection.objects.link(o)
        o.data.vertices.foreach_set('co',(v/1000).ravel()); v,w=finer(o)
        fs=[list(x.vertices) for x in o.data.polygons]; uv=np.array([l.uv for l in o.data.uv_layers[0].data]); out|={name+'_v':v,name+'_f':np.array(fs),name+'_ff':np.array(rough),name+'_uv':uv.reshape(-1,4,2),name+'_w':w,name+'_path':np.array(path,np.float32),name+'_film':np.array([path[int(f*(N-1))] for f in(.4,.5,.6,.7,.85)])}
    out['body_film']=np.array([bend(b['v'],W,KEEP,way[int(f*(N-1))]) for f in(.4,.5,.6,.7,.85)]); out['body_f']=np.array([b['F'][i] for i in k])
    np.savez(__import__('human').W/'suit.npz',seat=y,**out); print('saved')
