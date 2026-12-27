"""The sleeves again, four times finer and softer, hung on the jacket cloth.py made: an elbow this bent has a fan of folds inside and is smooth outside. blender -b -P sleeves.py"""
import sys; sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent)); from cloth import *; import cloth
f=__import__('human').W/'suit.npz'; Z=dict(np.load(f)); path=Z['jacket_path'].astype(float); N=cloth.N=len(path)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.gravity=(0,-9.8,0); S.frame_end=N; S.render.fps=24
b=body(); W=merged(b); q=bones(b['rig']); way=[sit(q,(t-1)/(N-1)) for t in range(1,N+1)]; K=KEEP.index
c=bpy.data.meshes.new('rough'); c.from_pydata([tuple(x/1000) for x in path[0]],[],Z['jacket_ff'].tolist()); o=bpy.data.objects.new('rough',c); S.collection.objects.link(o); moves(o,path); m=o.modifiers.new('s','SUBSURF'); m.levels=1; fine=[]
for t in range(1,N+1): S.frame_set(t); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices; v=np.empty(len(e)*3,np.float32); e.foreach_get('co',v); fine.append(v.reshape(-1,3).astype(float)*1000)
fine=np.array(fine); bpy.data.objects.remove(o); w,F=Z['jacket_w'],Z['jacket_f']; assert fine.shape[1]==len(w); arm=sum(w[:,K(a+s)] for a in('upperarm01','lowerarm01') for s in('.L','.R')); F=F[(arm[F]>.35).all(1)]; ix=np.unique(F); to=-np.ones(len(w),int); to[ix]=np.arange(len(ix)); print('sleeves',len(ix),flush=True)
k=[i for i in range(len(b['F'])) if b['G'][i]=='body' and 90<b['v'][b['F'][i]][:,1].mean()<1540]; sk=bpy.data.meshes.new('skin'); sk.from_pydata([tuple(x/1000) for x in b['v']],[],[b['F'][i] for i in k]); so=bpy.data.objects.new('skin',sk); S.collection.objects.link(so); moves(so,[bend(b['v'],W,KEEP,x) for x in way]); hard(so,.004,3)
me=bpy.data.meshes.new('sleeves'); me.from_pydata([tuple(x/1000) for x in fine[0][ix]],[],to[F].tolist()); o=bpy.data.objects.new('sleeves',me); S.collection.objects.link(o)
along=np.full(len(ix),-9.) # 0 at the elbow, 1 at the wrist, on the arm as it lies on the first frame
for s in('.L','.R'):
    e=way[0]['lowerarm01'+s][2]; n=way[0]['lowerarm01'+s][1]@(b['rig'][0]['wrist'+s][1]-q['lowerarm01'+s][0]); r=fine[0][ix]-e; mine=w[ix][:,K('lowerarm01'+s)]+w[ix][:,K('upperarm01'+s)]>.35; along[mine]=(r[mine]@n)/(n@n)
pin=np.maximum(1-sm(.4,.97,arm[ix]),sm(.5,.78,along)); pin=np.maximum(pin,.004); moves(o,list(fine[:,ix])); cloth.was['sleeves']=fine[-1][ix]
arg=dict(a.split('=') for a in sys.argv[sys.argv.index('--')+1:]) if '--' in sys.argv else {}; g=lambda n,d: float(arg.get(n,d))
sew(o,None,pin,q=int(g('q',7)),ten=g('ten',16),shear=g('shear',5),bend=g('bend',.6),room=g('room',.09),own=True); v=smooth(settle(o)[-1],o,1); u=Z['jacket_v'].copy(); a=1-sm(.4,.6,1-arm[ix]); u[ix]=u[ix]*(1-a[:,None])+v*a[:,None]; Z['jacket_v']=u; Z['jacket_rest']=fine[0]
ed=np.unique(np.sort(np.concatenate([F[:,[i,(i+1)%4]] for i in range(4)]),1),axis=0); deg=np.maximum(1,np.bincount(ed.ravel(),minlength=len(w)))[:,None]; low=[K('lowerarm01.L'),K('lowerarm01.R')]; bendy=np.zeros(len(w)); bendy[ix]=sm(-.55,-.35,along)*sm(.5,.35,along)*a
for _ in range(14): # the elbow gives over a hand's breadth, not in a line
    s_=np.zeros_like(w); np.add.at(s_,ed[:,0],w[ed[:,1]]); np.add.at(s_,ed[:,1],w[ed[:,0]]); w=w+(s_/deg-w)*.6*bendy[:,None]
Z['jacket_w']=w/w.sum(1)[:,None]; np.savez(f.with_name('suit2.npz'),**Z); print('saved')
