"""Quick look at the head, upright: blender -b -P headlook.py -- out.png"""
import bpy, sys, math, time; sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent)); from pose import *; from head import *
out=sys.argv[sys.argv.index('--')+1]; bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; Y=mathutils.Matrix.Rotation(math.pi/2,4,'X'); T0=time.time()
b=body(); b['v']=v=b['v']-[0,UP,0]; keep=[i for i in range(len(b['F'])) if b['G'][i]=='body' and v[b['F'][i]][:,1].min()>1470 and np.abs(v[b['F'][i]][:,0]).max()<130]
tri=lambda F: np.array([t for f in F for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]]) if len(set(t))==3])
F=[b['F'][i] for i in keep]; Ft=[b['Ft'][i] for i in keep]; tr=tri(F); tu=np.array([t for f in Ft for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])]); E=ears(v); full=BVHTree.FromPolygons([tuple(x) for x in v],[tuple(t) for t in tr.tolist()]); skull=BVHTree.FromPolygons([tuple(x) for x in v],[tuple(t) for t in tr.tolist() if not any(c in E for c in t)])
im=bpy.data.images.load(str(A/'sys/skins/young_caucasian_male/young_lightskinned_male_diffuse.png')); a=np.array(im.pixels[:]).reshape(2048,2048,-1)[...,:3]; a=np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4)
uv=b['t'][np.unique(np.array(Ft))]; lo=uv.min(0)-.003; hi=uv.max(0)+.003; lo,hi=np.maximum(lo,0),np.minimum(hi,1); r0,r1,c0,c1=int(lo[1]*2048),int(hi[1]*2048),int(lo[0]*2048),int(hi[0]*2048); lo=np.array([c0,r0])/2048; size=np.array([c1-c0,r1-r0])/2048; a=a[r0:r0+(r1-r0)//2*2,c0:c0+(c1-c0)//2*2]; a=(a[::2,::2]+a[1::2,::2]+a[::2,1::2]+a[1::2,1::2])/4; pic,on,_=paint(a,lo,size,b,tr,b['t'][tu],skull); print('texture',pic.shape,'cheek',pic[on].mean(0).round(3),round(time.time()-T0),'s')
def mat(n,col,rough=.5,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; p=m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(*col,1); p.inputs['Roughness'].default_value=rough
    for a_,x in k.items(): p.inputs[a_].default_value=x
    return m
def add(n,v,F,m,uv=None,smooth=True):
    me=bpy.data.meshes.new(n); F=[f if len(f)<4 or f[2]!=f[3] else f[:3] for f in ([int(c) for c in f] for f in F)]; me.from_pydata([tuple(x/1000) for x in v],[],F); o=bpy.data.objects.new(n,me); o.matrix_world=Y; S.collection.objects.link(o); me.materials.append(m); smooth and me.shade_smooth()
    if uv is not None: u=me.uv_layers.new(); [setattr(u.data[k],'uv',uv[k]) for k in range(len(uv))]
    return o
sk=mat('skin',(.5,.3,.2),.5); ti=sk.node_tree.nodes.new('ShaderNodeTexImage'); I=bpy.data.images.new('p',pic.shape[1],pic.shape[0],float_buffer=True); I.colorspace_settings.name='Non-Color'; I.pixels=np.dstack([pic,np.ones(pic.shape[:2])]).ravel().astype(np.float32); ti.image=I; sk.node_tree.links.new(ti.outputs[0],sk.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
o=add('skin',v,F,sk,(b['t'][np.concatenate(Ft)]-lo)/size); q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=1
S_=scalp(skull); hv,hF,huv,he=cap(S_); add('cap',hv,hF,mat('cap',(.012,.008,.005),.9)); H_=strands(S_); P_=H_['P']; print('strands',P_.shape,np.isfinite(P_).all(),round(time.time()-T0),'s'); cu=bpy.data.curves.new('h','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.00032; cu.bevel_resolution=0; rr=np.random.default_rng(1)
for p,w_ in zip(P_,H_['width']):
    T=np.gradient(p,axis=0); s=np.cross(T,p-C); s/=np.maximum(1e-6,np.linalg.norm(s,axis=1))[:,None]
    for k in range(4): sp=cu.splines.new('POLY'); sp.points.add(len(p)-1); q_=p+s*w_*(rr.random()-.5)*np.linspace(1,.6,len(p))[:,None]; sp.points.foreach_set('co',np.c_[q_/1000,np.ones(len(p))].ravel())
ho=bpy.data.objects.new('h',cu); ho.matrix_world=Y; S.collection.objects.link(ho); cu.materials.append(mat('hair',(.022,.013,.008),.42))
(gv,gF),(lv,lF)=glasses(full,S_); add('horn',gv,gF,mat('horn',(.012,.008,.006),.22)); add('lens',lv,lF,mat('lens',(1,1,1),.02,**{'Transmission Weight':1.,'Alpha':.12,'IOR':1.5}))
cv,cF,ct,_=cigarette(); add('cig',cv,cF,mat('cig',(.8,.78,.72),.8)); suit=Wear(A/'sys/clothes/male_elegantsuit01'); s_=add('suit',suit.on(v),suit.F,mat('suit',(.03,.032,.038),.9))
for (x,y,z),p,s in (((-1.2,2.4,1.6),500,1.),((1.6,2,1.2),160,1.),((0,2.6,-1.5),320,1.)):
    l=bpy.data.lights.new('l','AREA'); l.energy=p/9; l.size=s; ob=bpy.data.objects.new('l',l); ob.location=(x,-z,y); S.collection.objects.link(ob); ob.rotation_euler=(V((0,0,1.65))-ob.location).to_track_quat('-Z','Y').to_euler()
S.world=bpy.data.worlds.new('w'); S.world.use_nodes=True; S.world.node_tree.nodes['Background'].inputs[0].default_value=(.2,.2,.22,1)
S.render.engine='CYCLES'; S.cycles.samples=14; S.cycles.use_denoising=True; S.render.threads_mode='FIXED'; S.render.threads=8; X=Z=440; S.render.resolution_x=X; S.render.resolution_y=Z; S.view_settings.view_transform='Standard'; c=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',c); S.collection.objects.link(cam); S.camera=cam; c.lens=60; c.sensor_width=20; R=[]
for i,(an,el) in enumerate(((0,0),(-90,5),(-40,8),(150,35))):
    t=V((0,-.06,1.66)); an,el=math.radians(an),math.radians(el); cam.location=t+V((math.sin(an)*math.cos(el),-math.cos(an)*math.cos(el),math.sin(el)))*1.15; cam.rotation_euler=(t-cam.location).to_track_quat('-Z','Y').to_euler(); S.render.filepath=f'/tmp/hl{i}.png'; bpy.ops.render.render(write_still=True); im=bpy.data.images.load(S.render.filepath); R.append(np.array(im.pixels[:]).reshape(Z,X,4))
o=np.concatenate(R,1); im=bpy.data.images.new('o',o.shape[1],Z); im.pixels=o.ravel(); im.filepath_raw=out; im.file_format='PNG'; im.save()
