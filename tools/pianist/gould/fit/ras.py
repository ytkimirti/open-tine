"""A small renderer for looking at a mesh."""
import numpy as np, numba as nb
@nb.njit(cache=True)
def _ras(P,T,H,W):
    z=np.full((H,W),1e18); t=np.full((H,W),-1,np.int32); b=np.zeros((H,W,3),np.float32)
    for k in range(len(T)):
        a,c,d=P[T[k,0]],P[T[k,1]],P[T[k,2]]
        den=(c[1]-d[1])*(a[0]-d[0])+(d[0]-c[0])*(a[1]-d[1])
        if abs(den)<1e-9: continue
        x0=max(0,int(np.floor(min(a[0],c[0],d[0])))); x1=min(W-1,int(np.ceil(max(a[0],c[0],d[0])))); y0=max(0,int(np.floor(min(a[1],c[1],d[1])))); y1=min(H-1,int(np.ceil(max(a[1],c[1],d[1]))))
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                u=((c[1]-d[1])*(x-d[0])+(d[0]-c[0])*(y-d[1]))/den; v=((d[1]-a[1])*(x-d[0])+(a[0]-d[0])*(y-d[1]))/den; w=1-u-v
                if u<0 or v<0 or w<0: continue
                q=u*a[2]+v*c[2]+w*d[2]
                if q<z[y,x]: z[y,x]=q; t[y,x]=k; b[y,x,0]=u; b[y,x,1]=v; b[y,x,2]=w
    return z,t,b
def normals(V,T):
    n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); N=np.zeros_like(V)
    for k in range(3): np.add.at(N,T[:,k],n)
    return N/np.maximum(1e-12,np.linalg.norm(N,axis=1,keepdims=True))
def render(P,V,T,H,W,L=(-.4,.5,.75),col=None,bg=40,amb=.18):
    """P screen xy+depth, V in camera space (y up, z to the viewer) for shading"""
    z,t,b=_ras(P.astype('f8'),T.astype('i4'),H,W); N=normals(V,T); m=t>=0; im=np.full((H,W,3),bg,np.float32); f=T[t[m]]; n=(N[f]*b[m][...,None]).sum(1); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    L=np.array(L)/np.linalg.norm(L); d=np.clip(n@L,0,1); c=np.full((len(f),3),.8) if col is None else (col[f]*b[m][...,None]).sum(1); im[m]=255*np.clip(c*(amb+(1-amb)*d)[:,None],0,1)**(1/1.8); return im.astype('u1'),t,b
def tris(faces,keep=None):
    o=[]
    for f in faces:
        for i in range(1,len(f)-1): o.append((f[0],f[i],f[i+1]))
    return np.array(o,np.int32)
