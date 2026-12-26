import numpy as np, json
from PIL import Image
D=np.load('src/rig.npz',allow_pickle=True); C=np.load('canon.npz',allow_pickle=True); H=json.load(open('hand.json')); v,n=C['v'],C['n']; uv,tri,tl,w=D['uv'],D['tri'],D['tl'],D['w']; names=[str(x) for x in D['names']]
bones=[b['name'] for b in H['bones']]+['arm']; W=np.zeros((len(v),len(bones)))
for i,m in enumerate(names): W[:,bones.index(m)]+=w[:,i]
# split where the skin is cut open for the texture
key={}; I=[]; V=[]
for a,b in zip(tri.reshape(-1),tl.reshape(-1)):
    k=(int(a),round(float(uv[b][0]),4),round(float(uv[b][1]),4)); 
    if k not in key: key[k]=len(V); V.append((a,uv[b][0],uv[b][1]))
    I.append(key[k])
vi=np.array([x[0] for x in V]); U=np.array([x[1:] for x in V]); I=np.array(I); P=v[vi]; N=n[vi]; N/=np.linalg.norm(N,axis=1)[:,None]; o=np.argsort(-W[vi],1)[:,:4]; ww=np.take_along_axis(W[vi],o,1); ww/=ww.sum(1,keepdims=True); q=np.round(ww*255).astype(int); q[:,0]+=255-q.sum(1)
print('verts',len(V),'tris',len(I)//3,'bounds',P.min(0),P.max(0)); assert len(V)<65536
f=np.cross(P[I[1::3]]-P[I[0::3]],P[I[2::3]]-P[I[0::3]]); print('outward',np.mean((f*N[I[0::3]]).sum(1)>0))
from pathlib import Path; out=str(Path(__file__).resolve().parents[2]/'static/hands')+'/'
b=np.round(P/.008).astype('<i2').tobytes()+np.round(N*127).astype('i1').tobytes()+b'\0'*(len(N)%2)+np.round(np.clip(U,0,1)*65535).astype('<u2').tobytes()+o.astype('u1').tobytes()+q.astype('u1').tobytes(); b+=b'\0'*(len(b)%2)+I.astype('<u2').tobytes()
open(out+'hand.bin','wb').write(b); json.dump(dict(verts=len(V),index=len(I),bones=H['bones'],arm=H['arm'],dof=H['dof'],rest=H['rest'],balls=[[[b['name'] for b in H['bones']].index(f+'2'),*H['balls'][f]] for f in('thumb','index','middle','ring','little')]),open(out+'hand.json','w'),separators=(',',':'))
im=[Image.open(f'src/tex_Image_{i}.png').convert('RGB') for i in range(3)]
for a,i in zip(im,range(3)): print(i,np.asarray(a).reshape(-1,3).mean(0).round(),np.asarray(a).reshape(-1,3).std(0).round())
im[0].save(out+'skin.webp',quality=90); im[2].save(out+'bumps.webp',quality=92); im[1].save(out+'shine.webp',quality=88)
