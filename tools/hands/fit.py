# The finger moves the key, so the key's own timing follows the finished finger: when it starts down, lands, starts up. Shifts stay within a few hundredths of a second.
import json,sys,numpy as np,torch
from move import *
def fit(tch,q,right,t0):
    sgn=-1. if right else 1.; F=len(q); t=t0+np.arange(F)/60; P=chain(torch.tensor(q),False)[0].numpy(); br=BR.numpy(); n_=0
    for n in tch:
        f=n['finger']-1; b=black(n['key']); lim=5.6 if b else 11.9; kx=sgn*keyx(n['key']); zl,zh=(404,503+ZB) if b else (404,556)
        i0,i1=max(0,int((n['s']-.12-t0)*60)),min(F,int((n['u']+.1-t0)*60)+2)
        if i1-i0<4: continue
        tt=np.linspace(t[i0],t[i1-1],(i1-i0-1)*4+1); c=np.stack([np.interp(tt,t[i0:i1],P[i0:i1,f,3,d]) for d in range(3)],-1); over=(np.abs(c[:,0]-kx)<lim)&(c[:,2]>zl)&(c[:,2]<zh); full=(c[:,2]-bal(b))*dip(b); top=BT if b else 50.; gap=c[:,1]-br[f]+.9-top # finger against the key at rest
        ease=lambda x:x*x*(3-2*x); C=lambda *g:[x.reshape(-1,1) for x in np.broadcast_arrays(*g)]
        def err(s,b_,e,u): # each a column of candidates
            p=np.clip((tt-s)/(b_-s),0,1)**1.7*(1-ease(np.clip((tt-e)/(u-e),0,1))); d=gap+full*p; return np.where((tt>=s)&(tt<=e),np.maximum(np.abs(d),np.where(over,0,8.)),np.where(over,np.maximum(0,-d-.9),0))
        def best(cost,now): i=int(cost.argmin()); return i if cost[i]<now-.05 else None
        one=C(n['s'],n['b'],n['e'],n['u']); a=err(*one)[0]; w=tt<=(n['b']+n['e'])/2; moved=False
        if w.any() and a[w].max()>.7:
            s_,b_=[x.ravel() for x in np.meshgrid(n['s']+np.arange(-.07,.0301,.005),n['b']+np.arange(-.02,.0201,.005))]; g=(b_-s_>.011)&(b_<n['e']-.004)&(b_<=max(n['b'],n['on']+.055)); s_,b_=s_[g],b_[g]
            if len(s_):
                i=best(err(*C(s_,b_,n['e'],n['u']))[:,w].max(1)+6*np.abs(b_-n['b'])+2*np.abs(s_-n['s']),a[w].max())
                if i is not None: n['s'],n['b']=float(s_[i]),float(b_[i]); moved=True
        w=~w
        if w.any() and a[w].max()>.7:
            e_,u_=[x.ravel() for x in np.meshgrid(n['e']+np.arange(-.12,.0301,.005),n['u']-n['e']+np.arange(-.06,.0201,.01))]; u_=e_+np.maximum(.02,u_); g=e_>n['b']+.004; e_,u_=e_[g],u_[g]
            if len(e_):
                i=best(err(*C(n['s'],n['b'],e_,u_))[:,w].max(1)+4*np.abs(e_-n['e']),a[w].max())
                if i is not None: n['e'],n['u']=float(e_[i]),float(u_[i]); moved=True
        n_+=moved
    # a key must be up before it goes down again
    by={}
    for n in sorted(tch,key=lambda n:n['s']):
        p=by.get(n['key'])
        if p and p['u']>n['s']-.004: p['u']=max(p['e']+.012,n['s']-.004)
        by[n['key']]=n
    return n_
if __name__=='__main__':
    from bad import bad
    n=sys.argv[1]; r=np.load(f'out/{n}.whole.npz'); T=json.load(open(f'out/{n}.whole.json')); b0={id(x):x['b'] for x in T}
    for h in (0,1):
        l=[x for x in T if x['hand']==h]; q=r['q'+'LR'[h]]; k=len(bad(l,q,h==1,0.)); m=fit(l,q,h==1,float(r['t0'])); B=bad(l,q,h==1,0.); print(n,'LR'[h],'retimed',m,'wrong before',k,'after',len(B),'landing moved ms max',round(max(abs(x['b']-b0[id(x)]) for x in l)*1000)); [print('  %.2f key %d f%d (%.2f-%.2f)'%(m['on'],m['key'],m['finger'],m['s'],m['e']),'height',y,'side',d,'at %.2f'%tb) for m,y,d,tb in B[:40]]
    json.dump(T,open(f'out/{n}.fit.json','w'))
