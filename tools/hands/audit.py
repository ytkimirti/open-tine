# The checks a picky pianist would make, on the finished movement: contact, passing through things, joint limits, speed, shaking.
import numpy as np, torch, json, sys
from move import *
def audit(tch,q,right,t0=0.,fps=60,verbose=True,vr=False):
    sgn=-1. if right else 1.; T=len(q); t=t0+np.arange(T)/fps; P=chain(torch.tensor(q),False)[0].numpy(); ball=P[:,:,3]; br=BR.numpy(); out={}; held=np.zeros((T,5),bool); H_,S_=[],[]; worst=[]
    for n in tch:
        f=n['finger']-1; k=(t>=n['s'])&(t<=n['e']); 
        if not k.any(): continue
        held[k,f]=True; p=np.array([level(n,x) for x in t[k]]); b=black(n['key']); y=ball[k,f,1]-br[f]-((BT if b else 50)-(ball[k,f,2]-bal(b))*dip(b)*p)+.9; dx=np.abs(ball[k,f,0]-sgn*keyx(n['key'])); lim=5.25 if b else 11.8; H_.append(np.abs(y).max()); S_.append(dx.max()-lim); z=ball[k,f,2]; zz=(404,503+ZB) if b else (404,554); worst.append((round(float(dx.max()-lim),1),round(float(np.abs(y).max()),1),round(n['on'],2),n['key'],n['finger'],round(float(max(zz[0]-z.min(),z.max()-zz[1])),1)))
    H_,S_=np.array(H_),np.array(S_); out['touches']=len(H_); out['height off mm p50/99/max']=np.percentile(H_,[50,99,100]).round(2).tolist(); out['off its key']=int((S_>0).sum()); out['side p99']=round(float(np.percentile(S_,99)),1)
    # a waiting finger below the surface of a key it is not playing
    lev=np.full((T,HI-LO+1),0.); 
    for n in tch: k=(t>=n['s'])&(t<=n['u']); lev[k,n['key']-LO]=np.maximum(lev[k,n['key']-LO],[level(n,x) for x in t[k]])
    kx=np.array([sgn*keyx(m) for m in range(LO,HI+1)]); bl=np.array([black(m) for m in range(LO,HI+1)]); w=np.where(bl)[0]; wh=np.where(~bl)[0]; sink=np.zeros((T,5)); cut=np.zeros((T,5))
    for f in range(5):
        c=ball[:,f]; near=wh[np.abs(c[:,None,0]-kx[wh]).argmin(1)]; y=50-(c[:,2]-BALW)*DIPW*lev[np.arange(T),near]; sink[:,f]=np.where((c[:,2]<554)&~held[:,f],np.maximum(0,y-(c[:,1]-br[f])),0)
        nb=w[np.abs(c[:,None,0]-kx[w]).argmin(1)]; dn=(c[:,2]-BALB)*DIPB*lev[np.arange(T),nb]; d=np.stack([np.abs(c[:,0]-kx[nb])-5.25,np.abs(c[:,1]-(BT-13.5-dn))-13.5,np.abs(c[:,2]-450-ZB)-53],-1); sdf=np.where((d>0).any(1),np.linalg.norm(np.maximum(d,0),axis=1),d.max(1)); cut[:,f]=np.maximum(0,br[f]-sdf)
        # its own black key does not count
        for n in tch:
            if n['finger']-1==f and black(n['key']): k=(t>=n['s']-.05)&(t<=n['u']+.03)&(nb==n['key']-LO); cut[k,f]=0
    out['waiting finger sinks into a white key: % frames >1mm, max']=[round(float((sink>1).any(1).mean()*100),2),round(float(sink.max()),1)]; out['finger inside a black key: % frames >2mm, max']=[round(float((cut>2).any(1).mean()*100),2),round(float(cut.max()),1)]
    gap=np.stack([np.linalg.norm(P[:,PAIRS[i][0],PAIRS[i][1]]-P[:,PAIRS[i][2],PAIRS[i][3]],axis=1)-PAIRS[i][4]/.86*.86 for i in range(len(PAIRS))],1).min(1); out['fingers overlap: % frames >2mm, max']=[round(float((gap<-2).mean()*100),2),round(float(max(0,-gap.min())),1)]
    a=np.degrees(q[:,6:]); r=np.array([REST.get(d,0) for d in DOF]); over=np.maximum(np.array([LIM[d][0] for d in DOF])-a-r,a+r-np.array([LIM[d][1] for d in DOF])); out['joint past its limit deg max']=round(float(over.max()),1); out['worst joint']=DOF[int(over.max(0).argmax())]
    v=np.diff(q[:,:3],axis=0)*fps; ac=np.diff(v,axis=0)*fps; s=np.linalg.norm(v,axis=1); out['wrist mm/s p50/95/99/max']=np.percentile(s,[50,95,99,100]).round().tolist(); out['wrist acc rms']=np.sqrt((ac**2).mean(0)).round().tolist(); tv=np.abs(np.diff(ball[:,:,1],axis=0)*fps); out['fingertip up/down mm/s p95/99']=np.percentile(tv,[95,99]).round().tolist()
    ang=np.diff(np.degrees(q[:,3:]),axis=0)*fps; out['joint deg/s p99/max']=np.percentile(np.abs(ang),[99,100]).round().tolist()
    out['pose pitch/roll/yaw med']=np.degrees(np.median(q[:,3:6],0))[[1,2,0]].round(1).tolist(); out['wrist/knuckle height']=[round(float(np.median(q[:,1])-47)),round(float(np.median(P[:,1:,0,1])-47))]
    if verbose:
        for k,x in out.items(): print('  ',k,x)
        print('   worst sideways',sorted(worst,reverse=True)[:8])
    return out
if __name__=='__main__':
    n=sys.argv[1]; r=np.load(f'out/{n}.try.npz'); tch=json.load(open(f'out/{n}.try.json'))
    for h in (0,1): print('LR'[h]); audit([x for x in tch if x['hand']==h],r['q'+'LR'[h]],h==1,float(r['t0']))
