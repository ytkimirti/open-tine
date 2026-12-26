import os; ROOT=os.getcwd()+"/"
import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='obja/a43c9c90.glb')
ms=[o for o in bpy.context.scene.objects if o.type=='MESH']
for o in ms: print('INFO',o.name,len(o.data.vertices),len(o.data.polygons),[u.name for u in o.data.uv_layers],[(n.type,n.image.name,n.image.size[:]) for m in o.data.materials for n in m.node_tree.nodes if n.type=='TEX_IMAGE'])
for m in bpy.data.materials:
    for l in m.node_tree.links: print('INFO',l.from_node.name,l.from_socket.name,'->',l.to_node.name,l.to_socket.name)
for i in bpy.data.images: i.filepath_raw=ROOT+f'src/tex_{i.name}.png'; i.file_format='PNG'; i.save()
bpy.ops.object.select_all(action='DESELECT')
for o in ms: o.select_set(True)
bpy.context.view_layer.objects.active=ms[0]; bpy.ops.object.join(); o=bpy.context.object; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
import bmesh; b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-5); b.to_mesh(o.data); v=np.array([x.co[:] for x in o.data.vertices]); 
# islands
seen=np.zeros(len(b.verts),bool); b.verts.ensure_lookup_table(); isl=[]
for s in b.verts:
    if seen[s.index]: continue
    st=[s]; seen[s.index]=True; k=[]
    while st:
        x=st.pop(); k.append(x.index)
        for e in x.link_edges:
            y=e.other_vert(x)
            if not seen[y.index]: seen[y.index]=True; st.append(y)
    isl.append(len(k))
print('INFO islands',sorted(isl)[::-1][:12],'verts',len(v),'bounds',v.min(0),v.max(0),'boundary',sum(e.is_boundary for e in b.edges))
bpy.ops.wm.save_as_mainfile(filepath=ROOT+'src/hand0.blend')
f=[tuple(p.vertices) for p in o.data.polygons]; t=[(q[0],q[i],q[i+1]) for q in f for i in range(1,len(q)-1)]; np.savez('src/hand0.npz',v=v,t=np.array(t))
