"""-> free.pkl"""
# lets the surface leave the average faces: a smooth, nearly symmetrical displacement that brings the points and outlines of all photographs together
from fit import *; import scipy.sparse as sp, scipy.sparse.linalg as sl; from scipy.spatial import cKDTree
d=pickle.load(open(WORK+'fit.pkl','rb')); x=d['x']; n0=11248; V0=v[:n0]+np.tensordot(x[:NI],IDS,1)
_,mir=cKDTree(v[:n0]).query(v[:n0]*[-1,1,1]); F=np.array([-1,1,1]); V0=.15*V0+.85*(V0+V0[mir]*F)/2
Ed=np.unique(np.sort(np.r_[T[:,:2],T[:,1:],T[:,[0,2]]],1),axis=0); W=sp.coo_matrix((np.ones(len(Ed)*2),(np.r_[Ed[:,0],Ed[:,1]],np.r_[Ed[:,1],Ed[:,0]])),(n0,n0)).tocsr(); deg=np.asarray(W.sum(1)).ravel(); Lp=sp.diags(1/np.maximum(deg,1))@W-sp.eye(n0)
# seams: points of the two halves of the model that lie on each other move together
pr=cKDTree(v[:n0]).query_pairs(1e-4,output_type='ndarray'); Sm=sp.coo_matrix((np.r_[np.ones(len(pr)),-np.ones(len(pr))],(np.r_[np.arange(len(pr)),np.arange(len(pr))],np.r_[pr[:,0],pr[:,1]])),(len(pr),n0)).tocsr() if len(pr) else None
SKULL=lm.SKULL
def go(D,LB=130.,LS=6.,LM=.1):
    K=LB**2*(Lp.T@Lp)+LM**2*sp.eye(n0); P=sp.coo_matrix((np.ones(n0),(np.arange(n0),mir)),(n0,n0)).tocsr(); K=K+(1e3*(Sm.T@Sm) if Sm is not None else 0); K3=sp.block_diag([K]*3).tocsr(); g=-(K3@D.T.ravel())
    B=[]
    for c in range(3): Q=sp.eye(n0)-F[c]*P; B.append(LS**2*(Q.T@Q))
    B=sp.block_diag(B).tocsr(); K3=K3+B; g-=B@D.T.ravel(); err={}
    for k,n in enumerate(N):
        o=NI+k*NV; p=x[o:o+NV]; V_=views[n]; X=V0+D+np.tensordot(p[7:],EXS,1); U,C=cam(p,X); h=1e-4
        def add(ii,r,Q,w): # r residual px along Q (m,2)
            dX=np.stack([(cam(p,X[ii]+h*np.eye(3)[c])[0]-U[ii])/h for c in range(3)],2); J=np.einsum('ma,mac->mc',Q,dX); m=len(ii); A=sp.coo_matrix((J.T.ravel(),(np.tile(np.arange(m),3),np.concatenate([ii+c*n0 for c in range(3)]))),(m,3*n0)).tocsr(); W_=sp.diags(w); return A.T@W_@A,-(A.T@(w*r))
        w=V_['w']**2/25; r=U[V_['i']]-V_['p']; w=w/(1+(r**2).sum(1)*w/36)**1.5
        for c in range(2): a,b_=add(V_['i'],r[:,c],np.tile(np.eye(2)[c],(len(r),1)),w); K3=K3+a; g+=b_
        if n in sil and len(sil[n][0]): i,q,m_=sil[n]; r=((U[i]-q)*m_).sum(1); err[n]=float(np.abs(r).mean().round(1)); a,b_=add(i,r,m_,SW[n]/9/(1+r**2/324)**1.5); K3=K3+a; g+=b_
        if n in SKULL: # hair stands this far off the skull (cm)
            c_=np.array(SKULL[n][0],float); s=np.exp(p[5])*40; hull=cv2.convexHull(U.astype('f4'))[:,0]; m_=c_-np.array([U[:,0].mean(),U[:,1].min()+ (U[:,1].max()-U[:,1].min())*.35]); m_/=np.linalg.norm(m_,axis=1,keepdims=True); ii=[];rr=[]
            for a,b_,off in zip(c_,m_,SKULL[n][1]): t=U@b_; per=np.abs((U-a)@[-b_[1],b_[0]]); j=np.argmax(np.where((per<25)&(v[:n0,1]>-3),t,-1e9)); ii.append(j); rr.append(t[j]-(a@b_-off*s))
            a,b_=add(np.array(ii),np.array(rr),m_,np.full(len(ii),.12)); K3=K3+a; g+=b_
    D=D+sl.spsolve(K3.tocsc(),g).reshape(3,n0).T; return D,err
def cams(D):
    for k,n in enumerate(N):
        o=NI+k*NV; V_=views[n]; Xv=V0[V_['i']]+D[V_['i']]; Ee=EXS[:,V_['i']]
        si=sil.get(n); Xs=V0[si[0]]+D[si[0]] if si is not None and len(si[0]) else None; Es=EXS[:,si[0]] if Xs is not None else None
        def out(p):
            if Xs is None: return np.zeros(0)
            r=((cam(p,Xs+np.tensordot(p[7:],Es,1))[0]-si[1])*si[2]).sum(1)/4; return r/np.sqrt(1+(r/6)**2)
        def g(p): U,_=cam(p,Xv+np.tensordot(p[7:],Ee,1)); r=(U-V_['p'])/5*V_['w'][:,None]; r=r/np.sqrt(1+(r/6)**2); e=p[7:]; return np.r_[out(p),r.ravel(),4*np.where(e<0,6,1)*e,[8*(e[a]-e[b]) for a,b in PAIR],(p[6]-.4)*17]
        x[o:o+NV]=least_squares(g,x[o:o+NV],max_nfev=4).x
def sils(D):
    global shape_; import fit
    old=fit.shape; fit.shape=lambda a,e,idx:(V0+D+np.tensordot(e,EXS,1))[idx]; silhouettes(x); fit.shape=old
if __name__=='__main__':
    D=np.zeros((n0,3))
    for r in range(6):
        sils(D); D,err=go(D); 
        if r in(1,3): cams(D)
    print('outline px',err,'moved cm',np.linalg.norm(D,axis=1).max().round(2)); pickle.dump(dict(V=V0+D,x=x),open(WORK+'free.pkl','wb'))
