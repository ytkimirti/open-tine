import numpy as np, json, struct, zlib
def pack(path,q,touches,fps=60,pos=.025,ang=.0002):
    """q: [left,right] frames x dims; touches in seconds with key hand finger s b e u. `true`: solved for black keys where they really are, see src/scene/reach.ts."""
    F,D=q[0].shape; body=b''
    for a in q:
        i=np.round(a/np.r_[[pos]*3,[ang]*(D-3)]).astype(np.int64); assert np.abs(np.diff(i,axis=0)).max()<16000,np.abs(np.diff(i,axis=0)).max(0) # only the steps have to fit
        s=np.diff(i,axis=0,prepend=0); s=np.diff(s,axis=0,prepend=0); assert np.abs(s).max()<32768; u=(s.T.reshape(-1)&0xffff).astype('<u2'); body+=(u&255).astype('u1').tobytes()+(u>>8).astype('u1').tobytes()
    h=json.dumps(dict(fps=fps,frames=F,dims=D,pos=pos,ang=ang,true=1,touches=[[n['key']-21,n['hand'],n['finger']]+[int(round(n[k]*1e4)) for k in 'sbeu'] for n in sorted(touches,key=lambda n:n['s'])]),separators=(',',':')).encode()
    open(path,'wb').write(struct.pack('<I',len(h))+h+zlib.compress(body,9)); return len(h),len(body)
