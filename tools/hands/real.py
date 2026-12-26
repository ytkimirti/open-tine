# Same notes, same fingers: the filmed hands against the solved ones.
import sys,json,numpy as np
from fe_lab import *; from move import play,FPS as F60,REST
p,a,b=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); J,n,ped,(A,B),g=label(p); J=J.copy(); J[...,1]=(J[...,1]-B)/A
N=[dict(on=x[0],off=x[1],key=x[2],v=x[3]/127,hand=l[0]//5,finger=l[0]%5+1) for x,l in zip(n,g) if a<=x[0]<b-.4]; 
if '--plain' in sys.argv: st=(None,None)
else:
    from whole import styles,cutst; al=[dict(on=x[0],off=x[1],key=x[2],v=x[3]/127,hand=l[0]//5,finger=l[0]%5+1) for x,l in zip(n,g)]; st=tuple(cutst(x,a,b) for x in styles(al,b+3))
r=play(N,a,b,rounds=1,log=lambda *x:0,style=st); f=np.arange(len(r['qL']))/60+a
w0=np.median(np.concatenate([J[x[0]//5,int((m[0]+.05)*FPS),TIP[x[0]%5],2][None] for m,x in zip(n,g) if not black(m[2]) and m[0]*FPS<J.shape[1]-9]))
from scipy.signal import savgol_filter as sg
out={}
for h in (0,1):
    M=np.stack([np.interp(f,np.arange(J.shape[1])/FPS,J[h,:,j,d]) for j in range(21) for d in range(3)],-1).reshape(-1,21,3); M=sg(M,9,2,axis=0); s=1 if h else -1; q=r['q'+'LR'[h]]; P=r['P'+'LR'[h]]
    act=np.zeros(len(f),bool); 
    for m in N:
        if m['hand']==h: act|=(f>m['on']-.3)&(f<m['off']+.1)
    real=dict(x=s*M[:,9,1],z=-M[:,9,0],wrist_y=M[:,0,2]-w0,knuckle_y=M[:,[5,9,13,17],2].mean(1)-w0); fw=M[:,[5,9,13,17]].mean(1)-M[:,0]; real['yaw']=np.degrees(np.arctan2(s*fw[:,1],-fw[:,0]))
    mc=P[:,1:,0].mean(1); mine=dict(x=-P[:,2,0,0],z=-P[:,2,0,2],wrist_y=q[:,1]-47,knuckle_y=mc[:,1]-47); e=mc-q[:,:3]; mine['yaw']=np.degrees(np.arctan2(-e[:,0],-e[:,2]))
    print('LR'[h],'active',round(act.mean(),2),{k:dict(r=round(float(np.corrcoef(real[k][act],mine[k][act])[0,1]),2),off=round(float(np.median(np.abs((real[k]-np.median(real[k][act])*(k=='z'))[act]-(mine[k]-np.median(mine[k][act])*(k=='z'))[act]))),1),spread=(round(float(real[k][act].std()),1),round(float(mine[k][act].std()),1)),mean=(round(float(real[k][act].mean())),round(float(mine[k][act].mean())))) for k in real})
    v=lambda x:np.gradient(x)*60
    print('   speed p95 x,y:',[ (round(float(np.percentile(np.abs(v(real[k])[act]),95))),round(float(np.percentile(np.abs(v(mine[k])[act]),95)))) for k in('x','wrist_y','knuckle_y')])
    def bend(M,i): u,w=M[:,i+1]-M[:,i],M[:,i+2]-M[:,i+1]; return np.degrees(np.arccos(np.clip((u*w).sum(1)/np.linalg.norm(u,axis=1)/np.linalg.norm(w,axis=1),-1,1)))
    print('   middle-joint bend real/mine (median, spread)',[(round(float(np.median(bend(M,i)[act]))),round(float(np.median(bend(P[:,k],0)[act]))),round(float(bend(M,i)[act].std())),round(float(bend(P[:,k],0)[act].std()))) for k,i in ((1,5),(2,9),(3,13),(4,17))])
    tip=lambda k:(M[:,4+4*k,2]-w0,P[:,k,3,1]-47-3); idle=act.copy(); print('   fingertip height real/mine p50,p90',[(np.round(np.percentile(tip(k)[0][act],[50,90])).tolist(),np.round(np.percentile(tip(k)[1][act],[50,90])).tolist()) for k in range(5)])
