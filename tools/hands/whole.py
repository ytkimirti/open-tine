# A whole piece: cut at quiet moments, solved side by side, joined where neighbours overlap. python whole.py <take> [workers] [from] [to]
import json,sys,time,numpy as np,multiprocessing as mp
from pathlib import Path; from keys import score,target
def job(a):
    import move; from move import play
    N,t0,t1,st,move.HOME[:]=a; log=[]; r=play(N,t0,t1,rounds=1,style=st,log=lambda *x:log.append(' '.join(map(str,x)))); return t0,t1,r['qL'],r['qR'],log
def fitted(T,q,t0):
    from fit import fit; o=[]
    for h in (0,1): l=[x for x in T if x['hand']==h]; fit(l,q[h],h==1,t0); o+=l
    return sorted(o,key=lambda n:n['s'])
def homes(N,t): # near the last thing the hand played, or the next
    from keys import keyx; o=[]
    for h in (0,1): l=sorted((abs(n['on']-t),n['key'],n['finger']) for n in N if n['hand']==h); o.append((1 if h==0 else -1)*keyx(l[0][1])+0. if l else -190.)
    return o
def stay(N,ped):
    """With the pedal down nobody hears a key come up, so when it did is only a guess. The hand stays on its keys until it is needed elsewhere, the string is struck again or the pedal comes up."""
    from keys import keyx; pt=[p[0] for p in ped]; k=0; import bisect as bi; on=[sorted((n['on'],n['key']) for n in N if n['hand']==h) for h in (0,1)]; again={}
    for n in N: again.setdefault(n['key'],[]).append(n['on'])
    for l in again.values(): l.sort()
    for n in N:
        i=bi.bisect_right(pt,n['off']+.05)-1
        if i<0 or ped[i][1]<=50: continue
        up=next((p[0] for p in ped[i+1:] if p[1]<=50),n['off']+4.); l=on[n['hand']]; j=bi.bisect_right(l,(max(n['off']-.05,n['on']+.06),999)); to=min(up,n['on']+6.); r=again[n['key']]; m=bi.bisect_right(r,n['on'])
        if m<len(r): to=min(to,r[m]-.12)
        if j<len(l): t=l[j][0]; to=min(to,t-.09-max(0.,max(abs(keyx(q)-keyx(n['key'])) for s,q in l[j:j+5] if s<t+.05)-60)/1000*.8)
        if to>n['off']+.03: n['off']=to; k+=1
    return k
def leaps(N,ped):
    """Before a leap the hand lets go early and the pedal carries the sound, as any pianist does."""
    from keys import keyx; OFF=[48.,24,2,-20,-42]; pt=np.array([p[0] for p in ped]+[1e9]); down=lambda t:any(p[1]>50 for p in ped[max(0,np.searchsorted(pt,t,'right')-1):][:1]); k=0
    for h in (0,1):
        l=sorted((n for n in N if n['hand']==h),key=lambda n:n['on']); c=[(1 if h==0 else -1)*keyx(n['key'])-OFF[n['finger']-1] for n in l]
        for j,b in enumerate(l):
            for i in range(j-1,max(-1,j-14),-1):
                a=l[i]; D=abs(c[i]-c[j]); need=max(0.,D-60)/1000*.8
                if a['on']>b['on']-.06 or D<90 or a['off']<b['on']-.08-need: continue
                if a['off']>b['on'] and D<125: continue
                to=max(a['on']+.1,b['on']-.08-need); to=to if down(max(to,b['on']-.1)) else max(to,min(a['off'],b['on'])-.09-.4*need)
                if to<a['off']: a['off']=to; k+=1
    return k
def job2(a):
    import move; T,t0,t1,st,ql,qr,move.HOME[:]=a; return t0,t1,*move.replay(T,t0,t1,ql,qr,style=st,log=lambda *x:0),[]
def cutst(x,lo,hi): t=lo+np.arange(int(round((hi-lo)*60))+1)/60; f=np.arange(len(x))/30; return np.stack([np.interp(t,f,x[:,k]) for k in range(x.shape[1])],-1)
def styles(N,T): # targets for both hands over the whole piece, brought back to the liveliness of the real player
    from style import ask; import torch; from scipy.ndimage import gaussian_filter1d as gf; out=[]; real=torch.load('style.pt',weights_only=False)['real']
    from style import SC
    for h in (0,1):
        y,c=ask([(n['on'],n['off'],n['key'],n['v'],n['finger']-1) for n in N if n['hand']==h],h==1,T); a=np.zeros(len(y),bool)
        for n in N:
            if n['hand']==h: a[max(0,int((n['on']-.5)*30)):int((n['off']+.3)*30)]=True
        g=np.clip(real*SC/(y[a].std(0)+1e-6),1.,1.6); m=gf(y,45,axis=0); y=m+(y-m)*g; out.append((gf(y,.6,axis=0),c,np.median(y[a],0)))
    return plan(N,out)
def plan(N,Y,fps=30):
    """What neither hand can know alone: when it waits and where, when it rests in the lap, and which hand is on top where both play the same keys. Outward millimetres, 30 a second."""
    from keys import black; from scipy.ndimage import gaussian_filter1d as gf,maximum_filter1d as mf; F=len(Y[0][0]); t=np.arange(F)/fps; ss=lambda x:(lambda k:k*k*(3-2*k))(np.clip(x,0,1)); idle,out,down,busy,dark=[np.zeros((2,F)) for _ in range(5)]; C=[Y[h][1].copy() for h in (0,1)]
    for h in (0,1):
        l=sorted((n['on'],n['off'],black(n['key'])) for n in N if n['hand']==h); end=-9.; w=np.zeros(F)+1e-6
        for a,b,k in l:
            i=slice(max(0,int((a-.35)*fps)),int((b+.35)*fps)+1); busy[h,i]=1; w[i]+=1; dark[h,i]+=k
        dark[h]/=w; ed=[(-9.,0.)]+[(a,b) for a,b,_ in l]+[(t[-1]+9,0.)]
        for (a0,b0),(a1,_) in zip(ed,ed[1:]):
            end=max(end,b0) if a0>-9 else -9.
            if a1-end<.9: continue
            idle[h]=np.maximum(idle[h],ss((t-end-.15)/.5)*ss((a1-.45-t)/.4))
            if a0>-9 and a1<=t[-1]+8 and a1-end>5.: out[h]=np.maximum(out[h],ss((t-end-.5)/.8)*ss((a1-.5-t)/.8)); down[h]=np.maximum(down[h],ss((t-end-1.)/.9)*ss((a1-1.-t)/.9))
    for h in (0,1): # a waiting hand stays on its own side of the other, and near the middle of the body when it rests
        k=idle[h]*np.maximum(0,175-C[0]-C[1])*(1-.5*idle[1-h]); C[h]=C[h]+gf(k,4); C[h]=C[h]*(1-out[h])+(180,130)[h]*out[h]
    s=mf(np.clip((118-C[0]-C[1])/45,0,1)*busy[0]*busy[1],int(.5*fps)); on=np.r_[0,(s>0)*1,0]; d=np.diff(on); top=np.zeros(F)
    for a,b in zip(np.where(d==1)[0],np.where(d==-1)[0]): top[a:b]=1. if (dark[0,a:b]*s[a:b]).sum()>=(dark[1,a:b]*s[a:b]).sum() else -1. # the hand with more black keys goes over and further in
    s=gf(s*top,4); r=[]
    for h in (0,1):
        y,_,m=Y[h]; y=y.copy(); rest=np.tile(m,(F,1)); rest[:,2]=3+.05*C[h]; rest[:,10]=m[10]; u=idle[h][:,None]; y[:,:11]=y[:,:11]*(1-u)+rest[:,:11]*u; r.append(np.c_[y,idle[h],out[h],down[h],s if h==0 else -s,C[h]+np.clip(y[:,10],-25,25)])
    return r
def cuts(N,T0,T1,L=13.):
    c=[T0]; 
    while T1-c[-1]>L*1.5:
        g=np.arange(c[-1]+L*.75,c[-1]+L*1.25,.05); k=[sum(n['on']-.3<t<n['off']+.15 for n in N)+2*sum(abs(n['on']-t)<.35 for n in N) for t in g]; c.append(float(np.round(g[int(np.argmin(k))]*60)/60))
    return c+[T1]
def whole(N,T0,T1,workers=8,pad=1.5,style=None):
    from move import touches; N=[n for n in N if n['hand']>=0]; c=cuts(N,T0,T1); J=[]
    for a,b in zip(c,c[1:]): lo,hi=max(T0,a-pad),min(T1,b+pad); J.append(([n for n in N if n['off']>lo-.1 and n['on']<hi+.15],lo,hi,(None,None) if style is None else tuple(cutst(x,lo,hi) for x in style),homes(N,(a+b)/2)))
    q=joined(spread(job,J,workers),c,T0,T1); T=fitted(touches(N),q,T0); J2=[]
    for (N_,lo,hi,st,hm) in J: i=int(round((lo-T0)*60)); n=int(round((hi-lo)*60))+1; J2.append(([x for x in T if x['u']>lo-.1 and x['s']<hi+.1],lo,hi,st,q[0][i:i+n],q[1][i:i+n],hm))
    q=joined(spread(job2,J2,workers),c,T0,T1); return q,fitted(T,q,T0),len(c)-1
def spread(f,J,workers):
    with mp.get_context('spawn').Pool(workers) as p: o=sorted(range(len(J)),key=lambda i:J[i][1]-J[i][2]); r=dict(zip(o,p.map(f,[J[i] for i in o],chunksize=1))); return [r[i] for i in range(len(J))]
def joined(R,c,T0,T1):
    F=int(round((T1-T0)*60))+1; q=[np.zeros((F,27)) for _ in 'LR']; w=np.zeros(F); t=T0+np.arange(F)/60
    for (a,b),(lo,hi,l,r,_) in zip(zip(c,c[1:]),R):
        i=int(round((lo-T0)*60)); k=slice(i,i+len(l)); tt=t[k]; s=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1)); u=(1. if a==T0 else s((tt-a+.35)/.7))*(1. if b==T1 else 1-s((tt-b+.35)/.7)); q[0][k]+=l*np.reshape(u,(-1,1)); q[1][k]+=r*np.reshape(u,(-1,1)); w[k]+=u
    return [x/w[:,None] for x in q]
def notes(n,a=0.,b=1e9):
    """A take's notes with their fingers, choices made by hand put in, let go early where the hand has to leap."""
    d=score(n); N=json.load(open(f'out/{n}.fing.json')); fix=json.load(open(Path(__file__).with_name('fixes.json'))).get(n.split('.')[0],{})
    for i,(h,f) in fix.items(): x=N[int(i)]; x.update(hand=h,finger=f,off=x.get('off0',x['off']))
    N=[x for x in N if a<=x['on']<=b-.3 and x['hand']>=0]; ped=[(e[0]/1000,e[3]) for e in d['ev'] if e[1]==2]; print('stay on the keys under the pedal',stay(N,ped)); print('let go early before leaps',leaps(N,ped)); return N,d
if __name__=='__main__':
    from move import touches; from audit import audit; from pack import pack
    n=sys.argv[1]; W=int(sys.argv[2]) if len(sys.argv)>2 else 8; a=float(sys.argv[3]) if len(sys.argv)>3 else 0.; b=float(sys.argv[4]) if len(sys.argv)>4 else float(np.ceil(score(n)['length'])); N,d=notes(n,a,b); t=time.time(); q,T,parts=whole(N,a,b,W,style=styles(N,b)); print(n,'solved in',round(time.time()-t),'s',parts,'parts'); np.savez(f'out/{n}.whole.npz',qL=q[0],qR=q[1],t0=a); json.dump(T,open(f'out/{n}.whole.json','w'))
    for h in (0,1): print('LR'[h]); audit([x for x in T if x['hand']==h],q[h],h==1,a)
    k=int(round(a*60)); q=[np.concatenate([np.repeat(x[:1],k,0),x]) for x in q]; print(pack(target(n),q,T))
