"""An even net over a piece of clothing, for cloth to fold on: MakeHuman's own points lie 3 to 35 mm apart. uv run --no-project --with gpytoolbox --with numpy --with scipy python even.py in.npz out.npz mm"""
import sys, numpy as np, gpytoolbox as g
z=np.load(sys.argv[1]); L=float(sys.argv[3]); v,f=z['v'].astype(float),z['f'].astype(np.int32); k=np.unique(f); to=-np.ones(len(v),int); to[k]=np.arange(len(k)); v,f=v[k],to[f].astype(np.int32)
for _ in range(3): # the rim is left as it is: long edges in halves first
    if np.percentile(np.linalg.norm(v[f[:,0]]-v[f[:,1]],axis=1),90)<L*1.4: break
    v,f=g.subdivide(v,f)[:2]; f=f.astype(np.int32)
v,f=g.remesh_botsch(v,f,12,L,True,feature=g.boundary_vertices(f).astype(np.int32)); print('net of',len(v),'points'); np.savez(sys.argv[2],v=v,f=f)
