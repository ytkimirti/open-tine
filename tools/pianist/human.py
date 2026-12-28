"""The pianist's body, from MakeHuman's CC0 mesh: shaped by its morph targets, dressed, and hung on a skeleton. Units: millimetres, y up, facing +z, feet at y = 0."""
import json, os, numpy as np
from pathlib import Path
W=Path(os.environ.get('EVANS',Path.home()/'storage/evans')); D=W/'mhsrc/makehuman/data'; A=W/'mh'
def obj(f):
    v,t,F,Ft,G=[],[],[],[],[]; g=''
    for l in open(f):
        s=l.split()
        if not s: continue
        if s[0]=='v': v.append([float(x) for x in s[1:4]])
        elif s[0]=='vt': t.append([float(x) for x in s[1:3]])
        elif s[0]=='g': g=s[1]
        elif s[0]=='f': p=[x.split('/') for x in s[1:]]; F.append([int(x[0])-1 for x in p]); Ft.append([int(x[1])-1 if len(x)>1 and x[1] else 0 for x in p]); G.append(g)
    return np.array(v),np.array(t) if t else np.zeros((1,2)),F,Ft,np.array(G)
def target(n):
    f=D/'targets'/(n+'.target'); i,d=[],[]
    for l in open(f):
        s=l.split()
        if len(s)==4 and s[0]!='#': i.append(int(s[0])); d.append([float(x) for x in s[1:]])
    return np.array(i,int),np.array(d,float).reshape(-1,3)
def shaped(mix,v0=None):
    v,t,F,Ft,G=obj(D/'3dobjs/base.obj'); v=v if v0 is None else v0
    for n,w in mix.items():
        for m in ([n.replace('*',s) for s in 'lr'] if '*' in n else [n]): i,d=target(m); np.add.at(v,i,d*w)
    return v,t,F,Ft,G
class Wear:
    """Something fitted to the body: each corner rides on a triangle of it."""
    def __init__(s,folder):
        f=next(Path(folder).glob('*.mhclo')); s.idx,s.w,s.off,s.scale,s.gone=[],[],[],{},[]; mode=''
        for l in open(f):
            p=l.split()
            if not p or p[0]=='#': continue
            if p[0] in('x_scale','y_scale','z_scale'): s.scale['xyz'.index(p[0][0])]=(int(p[1]),int(p[2]),float(p[3])); continue
            if p[0]=='verts': mode='v'; continue
            if p[0]=='delete_verts': mode='d'; continue
            if p[0]=='obj_file': s.v0,s.t,s.F,s.Ft,s.G=obj(f.parent/p[1])
            if mode=='v' and p[0].lstrip('-').isdigit():
                if len(p)==1: s.idx.append([int(p[0])]*3); s.w.append([1,0,0]); s.off.append([0,0,0])
                else: s.idx.append([int(x) for x in p[:3]]); s.w.append([float(x) for x in p[3:6]]); s.off.append([float(x) for x in p[6:9]] if len(p)>6 else [0,0,0])
            elif mode=='d':
                k=0
                while k<len(p):
                    if k+2<len(p) and p[k+1]=='-': s.gone+=range(int(p[k]),int(p[k+2])+1); k+=3
                    elif p[k].isdigit(): s.gone.append(int(p[k])); k+=1
                    else: break
        s.idx,s.w,s.off=np.array(s.idx),np.array(s.w),np.array(s.off)
    def on(s,v):
        k=np.array([abs(v[a][i]-v[b][i])/d if i in s.scale else 1. for i in range(3) for a,b,d in [s.scale.get(i,(0,0,1.))]]); return (v[s.idx]*s.w[:,:,None]).sum(1)+s.off*k
    def weights(s,W): return (W[s.idx]*np.abs(s.w)[:,:,None]).sum(1)/np.maximum(1e-9,np.abs(s.w).sum(1))[:,None]
def rig(v):
    j=json.load(open(D/'rigs/default.mhskel')); at={k:v[i].mean(0) for k,i in j['joints'].items()}; w=json.load(open(D/'rigs/default_weights.mhw'))['weights']
    return {n:(b['parent'],at[b['head']],at[b['tail']]) for n,b in j['bones'].items()},w
