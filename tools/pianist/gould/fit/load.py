"""ICT-FaceKit (MIT) gathered into one file. -> ict.pkl"""
import os, sys; WORK = os.path.expanduser(os.environ['WORK']).rstrip('/') + '/'
import numpy as np, glob, os
D=os.path.expanduser(os.environ['ICT']).rstrip('/')+'/'
def obj(p, full=False):
    v=[];vt=[];f=[];ft=[];m=[];cur=None
    for l in open(p):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif full and l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
        elif full and l.startswith('usemtl'): cur=l.split()[1]
        elif full and l.startswith('f '):
            t=[x.split('/') for x in l.split()[1:]]; f.append([int(x[0])-1 for x in t]); ft.append([int(x[1])-1 for x in t]); m.append(cur)
    return (np.array(v),np.array(vt),f,ft,m) if full else np.array(v)
v,vt,f,ft,m=obj(D+'generic_neutral_mesh.obj',True)
ids=np.stack([obj(D+'identity%03d.obj'%i)-v for i in range(100)])
ex=sorted(os.path.basename(p)[:-4] for p in glob.glob(D+'*.obj') if not os.path.basename(p).startswith(('identity','generic')))
E=np.stack([obj(D+e+'.obj')-v for e in ex])
import pickle
pickle.dump(dict(v=v.astype('f4'),vt=vt,f=f,ft=ft,m=m,ids=ids.astype('f4'),ex=ex,E=E.astype('f4')),open(WORK+'ict.pkl','wb'))
print(v.min(0),v.max(0),ids.shape,np.abs(ids).max((1,2))[:5],E.shape,ex)
