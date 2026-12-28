"""Quick look at the pose beside a stand-in keyboard: blender -b -P seat.py -- out.png"""
import bpy, sys, math; sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent)); from pose import *
import mathutils
out=sys.argv[sys.argv.index('--')+1]; bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; Y=mathutils.Matrix.Rotation(math.pi/2,4,'X')
def mat(n,img=None,col=(.5,.5,.5,1),rough=.5):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=col; b.inputs['Roughness'].default_value=rough
    if img: i=m.node_tree.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(str(img)); m.node_tree.links.new(i.outputs[0],b.inputs['Base Color'])
    return m
def add(n,v,t,F,Ft,m,sub=1):
    me=bpy.data.meshes.new(n); me.from_pydata([tuple(x/1000) for x in v],[],F); u=me.uv_layers.new(); k=0
    for f in Ft:
        for c in f: u.data[k].uv=t[c]; k+=1
    o=bpy.data.objects.new(n,me); o.matrix_world=Y; S.collection.objects.link(o); me.materials.append(m); me.shade_smooth()
    if sub: q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=sub
    return o
b=body(); q=bones(b['rig']); P=bend(b['v'],b['W'],b['names'],q); Z={n:np.load(__import__('human').W/(n+'.npz')) for n in ('jacket','trousers')}; m=mat('suit',A/'sys/clothes/male_elegantsuit01/male_elegantsuit01_diffuse.png',rough=.9)
for n in ('jacket','trousers'): f=Z[n]['f']; add(n,Z[n]['v'],Z[n]['uv'].reshape(-1,2),f.tolist(),np.arange(f.size).reshape(f.shape).tolist(),m,0)
w=Wear(A/'sys/clothes/shoes04'); add('shoes',bend(w.on(b['v']),w.weights(b['W']),b['names'],q),w.t,w.F,w.Ft,mat('sh',A/'sys/clothes/shoes04/shoes04_diffuse.png'))
gone=set(Wear(A/'sys/clothes/male_elegantsuit01').gone)|set(w.gone)
k=[i for i in range(len(b['F'])) if b['G'][i]=='body' and not all(c in gone for c in b['F'][i])]; add('skin',P,b['t'],[b['F'][i] for i in k],[b['Ft'][i] for i in k],mat('skin',A/'sys/skins/young_caucasian_male/young_lightskinned_male_diffuse.png'))
def box(x0,x1,y0,y1,z0,z1,c):
    v=np.array([[x,y,z] for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)],float); add('box',v,np.zeros((1,2)),[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]],[[0]*4]*6,mat('b',col=c),0)
box(-600,600,30,50,404,554,(.8,.8,.75,1)); box(-610,610,-30,30,0,585,(.05,.05,.05,1)); box(-610,610,30,185,0,400,(.05,.05,.05,1)); box(-330,330,float(Z['jacket']['seat'])-50,float(Z['jacket']['seat']),850,1210,(.06,.04,.03,1)); box(-1500,1500,FLOOR-10,FLOOR,-600,2000,(.4,.3,.25,1)); box(80,130,FLOOR+20,FLOOR+35,370,470,(.8,.6,.2,1))
for (x,y,z),p,s in (((-1.5,2,.2),900,1.),((1.5,1.6,1.8),500,1.),((0,2.4,.2),300,1.)):
    l=bpy.data.lights.new('l','AREA'); l.energy=p/7; l.size=s; o=bpy.data.objects.new('l',l); o.location=(x,-z,y); S.collection.objects.link(o); o.rotation_euler=(mathutils.Vector((0,-.7,.1))-o.location).to_track_quat('-Z','Y').to_euler()
S.world=bpy.data.worlds.new('w'); S.world.use_nodes=True; S.world.node_tree.nodes['Background'].inputs[0].default_value=(.3,.3,.33,1)
S.render.engine='CYCLES'; S.cycles.samples=10; S.cycles.use_denoising=True; S.render.threads_mode='FIXED'; S.render.threads=12; X,Z=420,420; S.render.resolution_x=X; S.render.resolution_y=Z; S.view_settings.view_transform='Standard'
c=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',c); S.collection.objects.link(cam); S.camera=cam; c.lens=50; c.sensor_width=20; R=[]
V=mathutils.Vector
for i,(p,t) in enumerate((((-3.4,.15,.8),(0,-.08,.8)),((-1.6,.55,2.9),(0,.05,.75)),((-1.9,.8,-.9),(0,.0,.75)),((1.7,.5,2.5),(0,.05,.75)))):
    cam.location=V((p[0],-p[2],p[1])); tg=V((t[0],-t[2],t[1])); cam.rotation_euler=(tg-cam.location).to_track_quat('-Z','Y').to_euler(); S.render.filepath=f'/tmp/seat{i}.png'; bpy.ops.render.render(write_still=True); im=bpy.data.images.load(S.render.filepath); R.append(np.array(im.pixels[:]).reshape(Z,X,4))
o=np.concatenate(R,1); im=bpy.data.images.new('o',o.shape[1],Z); im.pixels=o.ravel(); im.filepath_raw=out; im.file_format='PNG'; im.save()
