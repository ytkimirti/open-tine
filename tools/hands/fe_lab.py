import numpy as np, sys, json
from fe_label import notes
from keys import keyx, black
FPS=59.94; TIP=[4,8,12,16,20]
def load(p):
    d=np.load(f'fe/{p}.npz'); J=np.stack([d['left_j'],d['right_j']])*1000 # hand,frame,joint,xyz : x depth, y pitch, z up
    n,ped=notes(f'fe/{p}.mid'); return J,n,ped
def label(p,shift=0.0):
    J,n,ped=load(p); F=J.shape[1]; T=J[:,:,TIP]
    # time offset and keyboard position: robust fit of tip y against key x
    kx=np.array([keyx(m) for _,_,m,_ in n]); fr=np.array([min(F-1,int(round((a+0.02+shift)*FPS))) for a,_,_,_ in n])
    tips=T[:,fr].transpose(1,0,2,3).reshape(len(n),10,3) # note, tip(L1..L5,R1..R5)
    best=None
    for off in np.arange(450,750,2.0):
        r=np.abs(tips[:,:,1]-(kx[:,None]+off)).min(1); s=np.median(r)
        if best is None or s<best[0]: best=(s,off)
    a,b=1.0,best[1]
    for _ in range(20):
        e=tips[:,:,1]-(a*kx[:,None]+b); w=e+0; score=np.abs(e)+0.6*np.maximum(0,tips[:,:,2]-np.median(tips[:,:,2]))*0
        k=np.abs(e).argmin(1); y=tips[np.arange(len(n)),k,1]; ok=np.abs(e[np.arange(len(n)),k])<8; a,b=np.polyfit(kx[ok],y[ok],1)
    e=np.abs(tips[:,:,1]-(a*kx[:,None]+b))
    # the finger that is lowest and closest while the key is down
    g=[]
    for i,(t0,t1,m,v) in enumerate(n):
        f0=int((t0+shift+0.01)*FPS); f1=max(f0+1,min(F,int((min(t1,t0+0.12)+shift)*FPS)+1)); q=T[:,f0:f1].mean(1).reshape(10,3) if f0<F-1 else tips[i]
        c=np.abs(q[:,1]-(a*kx[i]+b))+0.7*np.maximum(0,q[:,2]-(14 if black(m) else 2)); o=np.argsort(c); g.append((int(o[0]),float(c[o[0]]),float(c[o[1]])))
    return J,n,ped,(a,b),g
if __name__=='__main__':
    for p in sys.argv[1:]:
        for sh in (0,):
            J,n,ped,ab,g=label(p,sh); c=np.array([x[1] for x in g]); d=np.array([x[2]-x[1] for x in g]); f=np.array([x[0] for x in g])
            print(p,'notes',len(n),'fit',np.round(ab,4),'cost med/p90',np.round(np.percentile(c,[50,90]),1),'confident',np.mean((c<12)&(d>5)).round(3),'fingers',np.bincount(f,minlength=10))
