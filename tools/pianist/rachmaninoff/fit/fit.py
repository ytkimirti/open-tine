"""First his face as a mixture of the faces ICT-FaceKit knows, together with a camera and an expression for every photograph: python fit.py 2.4 6 -> fit.pkl"""
import os, sys; WORK = os.path.expanduser(os.environ['WORK']).rstrip('/') + '/'
HERE = os.path.dirname(os.path.abspath(__file__)) + '/'
import pickle,json,numpy as np,cv2,sys; from scipy.optimize import least_squares; from ras import *; import marks as lm
M=pickle.load(open(WORK+'ict.pkl','rb')); v=M['v'].astype('f8'); ids=M['ids'].astype('f8'); E=M['E'].astype('f8'); up_=lambda a,x:np.maximum(0,x-a)**2/np.maximum(1e-9,x-a+4); BEND=np.stack([v*[0,.05,0],v*[0,0,.05],up_(4,v[:,1:2])*[0,.1,0],up_(-4,-v[:,2:3])*[0,0,-.08]]); ids=np.concatenate([ids,BEND]); ex=M['ex']; co=json.load(open(HERE+'corr.json')); I=np.array(co['idx']); mp=json.load(open(HERE+'points.json'))
face=np.arange(11248)
def pick(z,y,side):
    s=side*v[face,0]; m=s>4; d=np.hypot(v[face,2]-z,v[face,1]-y)+np.where(m,0,99)-.03*s; return int(face[np.argmin(d)])
S={}
for n,sg in (('L',1),('R',-1)): S.update({'earTop'+n:pick(-.2,3.55,sg),'earBack'+n:pick(-1.68,1.8,sg),'lobe'+n:pick(1.3,-1.95,sg),'trag'+n:pick(1.35,.5,sg),'gon'+n:pick(3.0,-4.6,sg)})
near=lambda x,y,z:int(face[np.argmin(((v[face]-[x,y,z])**2).sum(1))])
S.update(tip=near(0,-.1,13.1),subn=near(0,-1.05,11.6),alaL=near(1.95,-.4,10.5),alaR=near(-1.95,-.4,10.5),corL=int(I[291]),corR=int(I[61]),ltop=int(I[0]),lbot=int(I[17]),eyeoL=int(I[263]),eyeoR=int(I[33]))
# expressions a photograph may have
EX=[i for i,e in enumerate(ex) if e.startswith(('jawOpen','jawForward','mouthClose','mouthFunnel','mouthPucker','mouthUpperUp','mouthLowerDown','mouthSmile','mouthFrown','mouthPress','mouthShrug','browDown','browInnerUp','browOuterUp','eyeBlink','eyeSquint','eyeLookDown'))]
T=tris([f for f,m in zip(M['f'],M['m']) if m in('M_Face','M_BackHead')]); T=T[(T<11248).all(1)]
good=np.array(co['spread'])<.35; JAW=[172,136,150,149,176,148,152,377,400,378,379,365,397,288,361,323,454,356,389,251,284,332,297,338,10,109,67,103,54,21,162,127,234,93,132,58]
views={}; FR=('deck','upr','gen','mant','desk','arm')
def mpv(n,w=1.,drop=()):
    L=np.array(mp[n])[:,:2]; k=np.array([i for i in range(468) if good[i] and i not in JAW and i not in drop]); views[n]=dict(i=I[k],p=L[k],w=np.full(len(k),w),sil=[])
def hand(n,w=1.):
    P=lm.PTS[n]; k=list(P); views[n]=dict(i=np.array([S[a] for a in k]),p=np.array([P[a][:2] for a in k],float),w=np.array([w*4*(P[a][2] if len(P[a])>2 else 1)*(.35 if a.startswith('gon') else 1) for a in k]),sil=lm.SIL.get(n,[]))
S.update(eyeiL=int(I[362]),eyeiR=int(I[133]),gn=int(I[152]))
for n,w in dict(deck=.5,gen=.4,kub=.35,chin=.25,mant=.4,desk=.35,arm=.35,fire=.35,upr=.2).items(): mpv(n,w)
for n,w in dict(grand=1.,prof=1.,mis=.12,late=.15).items(): hand(n,w)
for n,w in(('deck',1.),('gen',.6),('mant',.6),('desk',.6),('arm',.6),('upr',.5)):
    a=views[n]; hand(n,w); b=views[n]; b['i']=np.r_[a['i'],b['i']]; b['p']=np.r_[a['p'],b['p']]; b['w']=np.r_[a['w'],b['w']]
N=list(views); NE=len(EX); NV=7+NE; NI=len(ids); LOOSE=np.r_[np.ones(100),np.full(4,.6)]
size={n:mp['size'][n] for n in N}
sg=np.linspace(0,1,9)[1:-1]
def dens(c): # contour points and their outward normals (to the outside of the face)
    c=np.array(c,float); o=[];nn=[]
    for a,b in zip(c[:-1],c[1:]):
        t=(b-a)/np.linalg.norm(b-a); m=max(1,int(np.linalg.norm(b-a)/12)); 
        for k in range(m): o.append(a+(b-a)*(k+.5)/m); nn.append([t[1],-t[0]])
    return np.array(o),np.array(nn)
def cam(p,X):
    R=cv2.Rodrigues(p[:3])[0]; C=X@R.T; D=np.exp(p[6])*100; s=np.exp(p[5])*40; q=D/(D-C[:,2]); return np.stack([p[3]*400+s*C[:,0]*q, p[4]*400-s*C[:,1]*q],1),C
def shape(a,e,idx): return v[idx]+np.tensordot(a,ids[:,idx],1)+np.tensordot(e,E[EX][:,idx],1)
yaw0=dict(prof=-1.35,grand=-1.25,late=1.2,mis=1.5,upr=.5,mant=-.3,desk=-.4,arm=-.4,fire=-.4,chin=-.3)
x0=np.zeros(NI+NV*len(N))
for k,n in enumerate(N):
    h,w=size[n][:2]; o=NI+k*NV; x0[o:o+3]=cv2.Rodrigues(cv2.Rodrigues(np.array([0,0,-.8 if n=='mis' else 0.]))[0]@cv2.Rodrigues(np.array([0,float(yaw0.get(n,0)),0]))[0])[0][:,0]; x0[o+3]=w/800; x0[o+4]=h/800; x0[o+5]=0.; x0[o+6]=.4
sil={}; SW={}; TURN=dict(prof=-1.2,grand=-1.06) # how far he is turned, judged by how much of the far brow shows
def turned(p): R=cv2.Rodrigues(p[:3])[0][:,2]; return np.arctan2(R[0],np.hypot(R[1],R[2])*np.sign(R[2]))
def silhouettes(x):
    for k,n in enumerate(N):
        if not views[n]['sil']: continue
        o=NI+k*NV; X=shape(x[:NI],x[o+7:o+NV],np.arange(11248)); U,C=cam(x[o:],X); a_=U[T[:,1]]-U[T[:,0]]; b_=U[T[:,2]]-U[T[:,0]]; f=a_[:,0]*b_[:,1]-a_[:,1]*b_[:,0]; fr=f<0 
        front=np.zeros(11248,bool);back=front.copy(); front[T[fr].ravel()]=1; back[T[~fr].ravel()]=1; c=np.where(front&back&(v[:11248,2]>(2 if n in FR else 5))&(v[:11248,1]>-8.6))[0]
        Nn=normals(C,T)[c][:,:2]*[1,-1]; Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-9; ii=[];pp=[];nn=[];lw=[]
        for s in views[n]['sil']:
            P,Q=dens(s); cen=np.median(U[c],0) if n in FR else None
            # outward: towards the side the nose is on
            sgn=np.sign((U[S['tip']]-U[S['tragL']])[0]); Q=Q*np.sign(Q[:,:1]*sgn+1e-3) if abs(np.diff(np.array(s)[:,0]).sum())<abs(np.diff(np.array(s)[:,1]).sum()) else Q*np.sign(Q[:,1:]+1e-3)
            if cen is not None: Q=Q*np.sign(((P-cen)*Q).sum(1))[:,None]
            for a,b in zip(P,Q):
                d=np.linalg.norm(U[c]-a,axis=1)+np.where(Nn@b>.5,0,1e3); j=np.argmin(d)
                if d[j]<70: ii.append(c[j]);pp.append(a);nn.append(b);lw.append(.12 if n in('prof','grand') and -5.<v[c[j],1]<-1.3 else .02 if n=='mis' else 1.)
        if n in lm.SKULL: # the outline of his hair, taken in by how thick it is there
            q=np.array(lm.SKULL[n][0],float); of=np.array(lm.SKULL[n][1]); m0=np.array([U[:,0].mean(),(U[c,1].min()+U[c,1].max())/2]); ce=(U[S['earTopL']]+U[S['earTopR']])/2; an=np.unwrap(np.sort(np.arctan2(q[:,0]-ce[0],ce[1]-q[:,1]))); od=np.argsort(np.arctan2(q[:,0]-ce[0],ce[1]-q[:,1])); q=q[od]; of=of[od]
            cc=np.where(front&back&(v[:11248,1]>-3)&~((np.abs(v[:11248,0])>6.6)&(v[:11248,1]<5.6)&(v[:11248,2]<4.2)&(v[:11248,2]>-3.6)))[0]; N2=normals(C,T)[cc][:,:2]*[1,-1]; N2/=np.linalg.norm(N2,axis=1,keepdims=True)+1e-9; px=np.exp(p[5] if 0 else x[o+5])*40
            for a,b,f0,f1 in zip(q[:-1],q[1:],of[:-1],of[1:]):
                t=(b-a)/np.linalg.norm(b-a); nn_=np.array([t[1],-t[0]]); nn_=nn_*np.sign((a-ce)@nn_)
                for w_ in (.15,.5,.85):
                    P=a+(b-a)*w_-nn_*(f0+(f1-f0)*w_)*px; d=np.linalg.norm(U[cc]-P,axis=1)+np.where(N2@nn_>.6,0,1e3); j=np.argmin(d)
                    if d[j]<160: ii.append(cc[j]);pp.append(P);nn.append(nn_);lw.append(.35 if n!='mis' else .01)
        sil[n]=(np.array(ii,int),np.array(pp).reshape(-1,2),np.array(nn).reshape(-1,2)); SW[n]=np.array(lw)
LI,LE=[float(a) for a in (sys.argv[1:3] if len(sys.argv)>2 and sys.argv[1][0].isdigit() else (1.1,2.5))]
IDS=ids[:,:11248]; EXS=E[EX][:,:11248]
PAIR=[(i,j) for i,a in enumerate(EX) for j,b in enumerate(EX) if ex[a].endswith('_L') and ex[b]==ex[a][:-2]+'_R']
def solve(x,rounds=14,li=None,le=None):
    """Gauss-Newton; every view touches only the identity and its own numbers"""
    li=li or LI; le=le or LE; n_=len(x)
    for r_ in range(rounds):
        silhouettes(x); A=np.zeros((n_,n_)); b=np.zeros(n_); A[range(NI),range(NI)]+=(li*LOOSE)**2; b[:NI]-=(li*LOOSE)**2*x[:NI]; cost=0
        for k,n in enumerate(N):
            o=NI+k*NV; V_=views[n]; p=x[o:o+NV]; idx=V_['i']; m=len(idx); ii=idx
            if n in sil and len(sil[n][0]): ii=np.r_[idx,sil[n][0]]
            X=v[ii]+np.tensordot(x[:NI],IDS[:,ii],1)+np.tensordot(p[7:],EXS[:,ii],1); U,_=cam(p,X); h=1e-4
            dX=np.stack([(cam(p,X+h*np.eye(3)[c])[0]-U)/h for c in range(3)],2) # m,2,3
            Ji=np.einsum('mac,kmc->mak',dX,IDS[:,ii]); Je=np.einsum('mac,kmc->mak',dX,EXS[:,ii]); Jc=np.zeros((len(ii),2,7))
            for c in range(7): q=p.copy(); q[c]+=h; Jc[:,:,c]=(cam(q,X)[0]-U)/h
            J=np.concatenate([Ji,Jc,Je],2); d=(U[:m]-V_['p'])/5; w=V_['w']**2/(1+((d**2).sum(1)*V_['w']**2/36))**1.5; rr=[d.ravel()]; JJ=[J[:m].reshape(2*m,-1)/5]; ww=[np.repeat(w,2)]
            if len(ii)>m:
                _,P_,Q_=sil[n]; sw_=SW[n]; ds=((U[m:]-P_)*Q_).sum(1)/3; rr.append(ds); JJ.append(np.einsum('ma,mak->mk',Q_,J[m:])/3); ww.append(sw_/(1+ds**2/36)**1.5)
            R_=np.concatenate(rr); J=np.concatenate(JJ); W_=np.concatenate(ww); g=np.r_[np.arange(NI),np.arange(o,o+NV)]; cost+=(W_*R_**2).sum(); A[np.ix_(g,g)]+=(J.T*W_)@J; b[g]-=(J.T*W_)@R_
            e=p[7:]; we=(le*np.where(e<0,8,1))**2; j=np.arange(o+7,o+NV); A[j,j]+=we; b[j]-=we*e
            for a_,b_ in PAIR: t_=(2*le)**2; q_=e[a_]-e[b_]; A[o+7+a_,o+7+a_]+=t_; A[o+7+b_,o+7+b_]+=t_; A[o+7+a_,o+7+b_]-=t_; A[o+7+b_,o+7+a_]-=t_; b[o+7+a_]-=t_*q_; b[o+7+b_]+=t_*q_
            if n in TURN: r0=turned(p); jt=np.array([(turned(p+1e-4*np.eye(len(p))[c])-r0)/1e-4 for c in range(3)]); q_=np.arange(o,o+3); A[np.ix_(q_,q_)]+=4e3*np.outer(jt,jt); b[q_]-=4e3*jt*(r0-TURN[n])
            A[o+6,o+6]+=300; b[o+6]-=300*(p[6]-.4); A[np.arange(o,o+7),np.arange(o,o+7)]+=1e-3
        dx=np.linalg.solve(A,b); st=min(1,.5/np.abs(dx).max()) if r_<4 else 1; x=x+st*dx
    return x,cost
if __name__=='__main__':
    x=x0.copy()
    for k,n in enumerate(N):
        o=NI+k*NV
        def g(p,o=o,n=n): V_=views[n]; U,_=cam(p,v[V_['i']]); return np.r_[((U-V_['p'])/5*V_['w'][:,None]).ravel(),(p[6]-.4)*60,(turned(p)-TURN[n])*70 if n in TURN else 0]
        x[o:o+7]=least_squares(g,x[o:o+7],loss='soft_l1').x
    x,c=solve(x); print('cost',round(c,1),'id max',np.abs(x[:NI]).max().round(2),'rms',np.sqrt((x[:NI]**2).mean()).round(2))
    pickle.dump(dict(x=x,N=N,EX=EX,NV=NV,S=S),open(WORK+'fit.pkl','wb'))
    for k,n in enumerate(N):
        o=NI+k*NV; U,_=cam(x[o:],shape(x[:NI],x[o+7:o+NV],views[n]['i'])); e=x[o+7:o+NV]; print(n,'cam',x[o:o+7].round(2),'err px',np.median(np.linalg.norm(U-views[n]['p'],axis=1)).round(1),'sil',np.abs(((cam(x[o:],shape(x[:NI],e,sil[n][0]))[0]-sil[n][1])*sil[n][2]).sum(1)).mean().round(1) if n in sil else '',{ex[EX[i]]:float(round(e[i],2)) for i in np.argsort(-abs(e))[:4]})
