import os; ROOT=os.getcwd()+"/"
import bpy, bmesh, numpy as np, json, math
from mathutils import Vector, Matrix
bpy.ops.wm.open_mainfile(filepath=ROOT+'src/hand0.blend'); o=[x for x in bpy.data.objects if x.type=='MESH'][0]
bpy.context.view_layer.objects.active=o; o.select_set(True)
# joint centres in the model's own units; each finger refined to the middle of its cross-section
v=np.array([x.co[:] for x in o.data.vertices]); M=np.load('src/medial.npz')
G=dict(thumb=[(0,-.15,.34),(.07,-.40,.03),(.022,-.488,-.285),(.062,-.50,-.555)],index=[(.42,-.33,-.05),(.60,-.36,-.475),(.615,-.383,-.70),(.614,-.402,-.915)],middle=[(.42,-.15,0),(.555,-.148,-.47),(.53,-.155,-.757),(.44,-.175,-.985)],ring=[(.39,.04,-.01),(.485,.047,-.465),(.455,.043,-.695),(.37,.022,-.875)],little=[(.34,.19,-.08),(.402,.212,-.395),(.392,.20,-.58),(.369,.158,-.742)])
C={n:[np.array(j,float) for j in J] for n,J in G.items()}
def near(q,n):
    b=np.full(len(q),9.)
    for a,c in zip(C[n],C[n][1:]): h=np.clip(((q-a)@(c-a))/((c-a)@(c-a)),0,1); b=np.minimum(b,np.linalg.norm(q-a-h[:,None]*(c-a),axis=1))
    return b
own=np.array(list(C))[np.argmin([near(v,n) for n in C],0)]
for n,J in G.items():
    J=[np.array(j,float) for j in J]
    for i in ((2,) if n=='thumb' else (1,2)):
        ax=J[i+1]-J[i-1]; ax/=np.linalg.norm(ax)
        for _ in range(4):
            k=(own==n)&(np.abs((v-J[i])@ax)<.012)&(np.linalg.norm(v-J[i],axis=1)<.125); p=v[k]; u=np.linalg.svd(p-p.mean(0))[2][:2]; q=(p-p.mean(0))@u.T; c=p.mean(0)+((q.max(0)+q.min(0))/2)@u; J[i]=J[i]+(c-J[i])-ax*((c-J[i])@ax)
    G[n]=J; print('INFO',n,[np.round(j,3).tolist() for j in J],'len',[round(float(np.linalg.norm(J[i+1]-J[i])),3) for i in range(3)])
W=np.array((-.07,.08,.42)); A=np.array((-.50,.19,.80)); json.dump(dict(joints={n:[j.tolist() for j in J] for n,J in G.items()},wrist=W.tolist(),arm=A.tolist()),open('src/skel.json','w'))
d=o.modifiers.new('D','DECIMATE'); d.ratio=.34; bpy.ops.object.modifier_apply(modifier='D'); print('INFO verts',len(o.data.vertices),len(o.data.polygons))
a=bpy.data.armatures.new('A'); r=bpy.data.objects.new('A',a); bpy.context.collection.objects.link(r); bpy.context.view_layer.objects.active=r; bpy.ops.object.mode_set(mode='EDIT')
def bone(n,h,t,p=None):
    b=a.edit_bones.new(n); b.head=h; b.tail=t; b.parent=p and a.edit_bones[p]; return b
bone('arm',A,W); bone('hand',W,(G['middle'][0]+W)/2,'arm')
for n,J in G.items():
    if n!='thumb': bone('palm_'+n,W+(J[0]-W)*.12,J[0],'hand')
    for i in range(3): bone(f'{n}{i}',J[i],J[i+1],('hand' if n=='thumb' else 'palm_'+n) if i==0 else f'{n}{i-1}')
bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); r.select_set(True); bpy.context.view_layer.objects.active=r
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
names=[g.name for g in o.vertex_groups]; w=np.zeros((len(o.data.vertices),len(names)))
for x in o.data.vertices:
    for g in x.groups: w[x.index,g.group]=g.weight
print('INFO unweighted',(w.sum(1)<.5).sum(),names)
bpy.ops.wm.save_as_mainfile(filepath=ROOT+'src/rig.blend')
m=o.data; co=np.array([x.co[:] for x in m.vertices]); uv=np.array([l.uv[:] for l in m.uv_layers[0].data]); m.calc_loop_triangles(); tri=np.array([t.vertices[:] for t in m.loop_triangles]); tl=np.array([t.loops[:] for t in m.loop_triangles]); no=np.array([x.normal[:] for x in m.vertices]); np.savez('src/rig.npz',v=co,n=no,uv=uv,tri=tri,tl=tl,w=w,names=names)
