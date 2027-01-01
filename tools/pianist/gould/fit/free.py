"""-> free.pkl"""
# lets the surface leave the average faces: a smooth, nearly symmetrical displacement that brings the points and outlines of all photographs together
from fit import *; import scipy.sparse as sp, scipy.sparse.linalg as sl; from scipy.spatial import cKDTree
d=pickle.load(open(WORK+'fit.pkl','rb')); x=d['x']; n0=11248; V0=v[:n0]+np.tensordot(x[:NI],IDS,1)
_,mir=cKDTree(v[:n0]).query(v[:n0]*[-1,1,1]); F=np.array([-1,1,1]); V0=.15*V0+.85*(V0+V0[mir]*F)/2
Ed=np.unique(np.sort(np.r_[T[:,:2],T[:,1:],T[:,[0,2]]],1),axis=0); W=sp.coo_matrix((np.ones(len(Ed)*2),(np.r_[Ed[:,0],Ed[:,1]],np.r_[Ed[:,1],Ed[:,0]])),(n0,n0)).tocsr(); deg=np.asarray(W.sum(1)).ravel(); Lp=sp.diags(1/np.maximum(deg,1))@W-sp.eye(n0)
# seams: points of the two halves of the model that lie on each other move together
pr=cKDTree(v[:n0]).query_pairs(1e-4,output_type='ndarray'); Sm=sp.coo_matrix((np.r_[np.ones(len(pr)),-np.ones(len(pr))],(np.r_[np.arange(len(pr)),np.arange(len(pr))],np.r_[pr[:,0],pr[:,1]])),(len(pr),n0)).tocsr() if len(pr) else None
SKULL=lm.SKULL; EARS=[S[k] for k in S if k[:3] in('ear','lob','tra')] # the ears are set as a whole at the end
def go(D,LB=80.,LS=6.,LM=.1):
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
        def g(p): U,_=cam(p,Xv+np.tensordot(p[7:],Ee,1)); r=(U-V_['p'])/5*V_['w'][:,None]; r=r/np.sqrt(1+(r/6)**2); e=p[7:]; return np.r_[r.ravel(),4*np.where(e<0,6,1)*e,[8*(e[a]-e[b]) for a,b in PAIR],(p[6]-.4)*17,(p[1]-yaw0.get(n,0))*(170 if n=='pro' else 0)]
        x[o:o+NV]=least_squares(g,x[o:o+NV],max_nfev=4).x
def sils(D):
    global shape_; import fit
    old=fit.shape; fit.shape=lambda a,e,idx:(V0+D+np.tensordot(e,EXS,1))[idx]; silhouettes(x); fit.shape=old
if __name__=='__main__':
    D=np.zeros((n0,3))
    for r in range(6):
        sils(D); D,err=go(D); 
        if r in(1,3): cams(D)
    # his ears are large and stand away from his head: turned and grown as a whole until their marks lie right
    # how far a place goes along with his ear depends on the place alone, so that its front and its back never cross
    m0=v[:n0]; ax=np.abs(m0[:,0]); q=lambda a,b,t:np.clip((t-a)/(b-a),0,1)**2*(3-2*np.clip((t-a)/(b-a),0,1)); rr=np.hypot((m0[:,1]-.9)/3.6,(m0[:,2]-.2)/2.9);  BASE=np.array([6.9,1.,1.9])
    # inside the ring round the ear everything follows that ring, whatever the marks pulled at single points there: the skull behind it had come through it
    from scipy.interpolate import RBFInterpolator
    for sg_ in (1,-1):
        on=m0[:,0]*sg_>3.5; r2=np.where(on&(rr>1.12)&(rr<2.1))[0][::2]; zone=np.where(on&(rr<1.35))[0]; f_=RBFInterpolator(m0[r2],D[r2],smoothing=200.); k=q(1.3,1.02,rr[zone])[:,None]; D[zone]=D[zone]*(1-k)+f_(m0[zone])*k
    ring=np.where((rr>1.1)&(rr<2.)&(ax>4.5))[0][::2]; out_=ax-RBFInterpolator(m0[ring][:,1:],ax[ring],smoothing=5.)(m0[:,1:]); EM=q(-.45,.35,out_)*q(1.16,.98,rr)*q(2.9,1.2,m0[:,2])*(ax>4.5)
    def eared(a,V):
        W_=V.copy()
        for sg_ in (1,-1):
            f_=np.array([sg_,1,1]); on=(m0[:,0]*sg_>0); R_=cv2.Rodrigues(a[:3])[0]; L_=V[on]*f_; W_[on]=(L_+EM[on][:,None]*(np.exp(a[3])*(L_-BASE)@R_.T+BASE+a[4:7]-L_))*f_
        return W_
    def ear_err(a):
        W_=eared(a,V0+D); r=[]
        for n in lm.PTS:
            o=NI+N.index(n)*NV; k=[c for c in lm.PTS[n] if c[:3] in('ear','lob','tra')]; U,_=cam(x[o:],W_[[S[c] for c in k]]+np.tensordot(x[o+7:o+NV],EXS[:,[S[c] for c in k]],1)); r+=[((U-np.array([lm.PTS[n][c][:2] for c in k]))/6).ravel()]
        return np.r_[np.concatenate(r),a*[3,1.5,3,12,6,6,6]]
    e_=least_squares(ear_err,np.zeros(7)+1e-3,loss='soft_l1').x; print('ears',e_.round(2)); D=eared(e_,V0+D)-V0
    print('outline px',err,'moved cm',np.linalg.norm(D,axis=1).max().round(2)); pickle.dump(dict(V=V0+D,x=x),open(WORK+'free.pkl','wb'))
