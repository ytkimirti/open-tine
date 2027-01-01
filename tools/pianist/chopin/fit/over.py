"""Looks at the fit: every reference beside the model through its camera. python over.py <out.jpg> [names,]"""
import sys; from fit import *
OUT=sys.argv[1]; which=sys.argv[2].split(',') if len(sys.argv)>2 else N; sys.argv=sys.argv[:1]; d=pickle.load(open(WORK+'free.pkl','rb')); V=np.load(WORK+'sculpted.npy') if os.environ.get('SCULPTED') else d['V']; x=d['x']; n0=11248; PIC=os.environ.get('PICTURES','/tmp/pianist-chopin/f/')
def cell(n,H=520):
    k=N.index(n); o=NI+k*NV; p=x[o:o+NV]; X=V+np.tensordot(p[7:],EXS,1); U,C=cam(p,X); im=cv2.imread(PIC+n+'.png'); h,w=im.shape[:2]; r,t,_=render(np.c_[U,-C[:,2]],C,T,h,w,amb=.25); ed=cv2.Canny((t>=0).astype('u1')*255,50,150)>0; mix=im.copy(); mix[cv2.dilate(ed.astype('u1'),np.ones((3,3)))>0]=(0,0,255); mix=np.where((t>=0)[...,None],(.6*mix+.4*r).astype('u1'),mix); return cv2.resize(np.hstack([r,mix]),None,fx=H/h,fy=H/h,interpolation=cv2.INTER_AREA)
c=[cell(n) for n in which]; rows=[]; row=[]
for a in c:
    if sum(q.shape[1] for q in row)+a.shape[1]>2400: rows.append(np.hstack(row)); row=[]
    row.append(a)
rows.append(np.hstack(row)); w=max(r.shape[1] for r in rows); cv2.imwrite(OUT,np.vstack([np.pad(r,((0,0),(0,w-r.shape[1]),(0,0))) for r in rows]))
