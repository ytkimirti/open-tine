# Where a finger goes through a key: worst moments with what the finger is doing. python where.py <take> [try|whole]
import sys,json,numpy as np,torch
from move import *
def spots(tch,q,right,t0,lim=2.):
    sgn=-1. if right else 1.; T=len(q); t=t0+np.arange(T)/60; P=chain(torch.tensor(q),False)[0].numpy(); br=BR.numpy(); lev=np.zeros((T,HI-LO+1)); held=np.full((T,5),-1)
    for i,n in enumerate(tch):
        k=(t>=n['s'])&(t<=n['u']); lev[k,n['key']-LO]=np.maximum(lev[k,n['key']-LO],[level(n,x) for x in t[k]]); k=(t>=n['s']-.05)&(t<=n['u']+.03); held[k,n['finger']-1]=n['key']
    kx=np.array([sgn*keyx(m) for m in range(LO,HI+1)]); w=np.where([black(m) for m in range(LO,HI+1)])[0]; out=[]
    for f in range(5):
        c=P[:,f,3]; nb=w[np.abs(c[:,None,0]-kx[w]).argmin(1)]; dn=(c[:,2]-BALB)*DIPB*lev[np.arange(T),nb]; d=np.stack([np.abs(c[:,0]-kx[nb])-5.25,np.abs(c[:,1]-(BT-13.5-dn))-13.5,np.abs(c[:,2]-450-ZB)-53],-1); sdf=np.where((d>0).any(1),np.linalg.norm(np.maximum(d,0),axis=1),d.max(1)); cut=np.where(held[:,f]==nb+LO,0,np.maximum(0,br[f]-sdf))
        i=0
        while i<T:
            if cut[i]>lim:
                j=i
                while j<T and cut[j]>lim*.5: j+=1
                m=i+int(cut[i:j].argmax()); nx=[n for n in tch if n['finger']-1==f and n['s']>t[m]]; pv=[n for n in tch if n['finger']-1==f and n['s']<=t[m]]; out.append((round(float(cut[m]),1),'f%d'%(f+1),'t %.2f for %.2fs'%(t[m],(j-i)/60),'black %d down %.1f'%(nb[m]+LO,lev[m,nb[m]]),'holding %d'%held[m,f],'next %s'%([(n['key'],round(n['s']-t[m],2)) for n in nx[:1]]),'prev %s'%([(n['key'],round(t[m]-n['u'],2)) for n in pv[-1:]]),'at',np.round(c[m]-[kx[nb[m]],0,404],0).tolist())); i=j
            else: i+=1
    return sorted(out,reverse=True)
if __name__=='__main__':
    n=sys.argv[1]; k=sys.argv[2] if len(sys.argv)>2 else 'try'; r=np.load(f'out/{n}.{k}.npz'); tch=json.load(open(f'out/{n}.{k}.json'))
    for h in (0,1):
        s=spots([x for x in tch if x['hand']==h],r['q'+'LR'[h]],h==1,float(r['t0'])); print(n,'LR'[h],len(s)); [print('  ',*x) for x in s[:9]]
