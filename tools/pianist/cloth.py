"""What the suit and the figure share: the few bones the page moves, meshes with weights, and how he sits down."""
import bpy, sys, math, time, struct, tempfile; sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent)); from pose import *
import mathutils
TMP=__import__('pathlib').Path(tempfile.mkdtemp())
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
def sit(q,s):
    """On the way from standing with the arms a little out (0) to the keys (1)."""
    P,R={},{}; Q0=mathutils.Matrix(FACE.tolist()).to_quaternion()
    for n in KEEP:
        r,Rn,p=q[n]; leg=n[:5] in('upper','lower','foot.') and 'leg' in n or n[:4]=='foot'; k=sm(0,.45,s) if leg else sm(.42,.92,s); R[n]=np.array(Q0.slerp(mathutils.Matrix(Rn.tolist()).to_quaternion(),k).to_matrix()); u=PAR.get(n)
        P[n]=p if u is None else R[u]@(r-q[u][0])+P[u]
    return {n:(q[n][0],R[n],P[n]) for n in KEEP}
