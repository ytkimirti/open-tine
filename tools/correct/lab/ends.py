"""ends.py <clip id> : with the accepted notes added and the piano fitted again, tries every plausible moment each note could stop, and saves how well each explains the recording"""
import sys,pickle; sys.path.insert(0,'lab'); from score import *; from hear import *
TH=float(os.environ.get('ACCEPT','.5')); OUT=os.environ.get('OUT','en2'); NM='key vel len kind_raw kind_ped kind_aug kind_other near_raw near_ped near_aug votes ll llgap lln dropo dropc dropd nup until oaug pedin loss ntype a_up a_dn r_up r_dn a_med votes2'.split()
def more(i):
    """where each checkpoint ends a note on the faster and slower copies: f(key, blow) -> [other up, other down, first up, first down], None where it heard no such note"""
    w=pickle.load(open(f'cache/ve/{i}.pkl','rb'))
    def f(k,t):
        o=[None]*4
        for a,s in enumerate((1,-1)):
            v=w[s]
            if k+s not in v['keys']: continue
            j=v['keys'].index(k+s); u=t/v['r']; b=min(int(u//8),len(v['O'])-1); q=int(round((u-b*8)/v['dt'])); f0,f1=max(0,q-3),min(v['O'][b].shape[1],q+4)
            if f0>=f1: continue
            for n in (0,1):
                z=v['O'][b][n,f0:f1,j]; c=int(z.argmax())
                if z[c]>-6: o[(1-n)*2+a]=float(v['E'][b][n,f0+c,j])
        return o
    return f
def options(n,ped,ped2,aug,nxt,extra=()):
    """[(end, kind)]: as written, at the pedals' next lifts, where the other checkpoint ends it, at the next blow"""
    k,t,e,v=n[:4]; o=[(e,0)]; 
    for P,kd in ((ped,1),(ped2,3)):
        c=0
        for a,b in P:
            if b>t+.03 and a<max(e,t)+3 and b<nxt+.05 and c<4: o.append((b,kd)); c+=1
    if aug is not None: o.append((aug,2))
    o+=[(x,3) for x in extra if x is not None and x>t]
    if nxt<t+8: o.append((nxt,3))
    out=[]
    for u,kd in sorted(o,key=lambda z:z[1]):
        u=min(max(u,t+.02),nxt)
        if all(abs(u-w)>.02 for w,_ in out): out.append((u,kd))
    return out
def go(i):
    d=pickle.load(open(f'cache/tk/{i}.pkl','rb')); ev=pickle.load(open(f'cache/ev/{i}.pkl','rb')); q=pickle.load(open(f"cache/{os.environ.get('PV','p-ev')}/{i}.pkl",'rb')); n,ped=split(d['notes']); an,ped2=split(d['aug']); n=[x[:4]+[0] for x in n]+[[c[0],c[1],c[2],c[3],1] for c,z in zip(ev['C'],q) if z>TH]; n.sort(key=lambda x:x[1]); by={}; [by.setdefault(x[0],[]).append(x[1]) for x in n]; ab={}; [ab.setdefault(x[0],[]).append(x) for x in an]
    h=held([x[:4] for x in n],ped); o=Ear(f'data/clip/{i}.wav').fit([x[:4] for x in h]); o.picture(); X=[];R=[]; S,M=o.S,o.M; mo=more(i)
    for z,(x,hh,w) in enumerate(zip(n,h,o.vel)):
        k,t,e,v,nw=x; nxt=min([u for u in by[k] if u>t+.02] or [1e9]); a=[y for y in ab.get(k,[]) if abs(y[1]-t)<.06]; aug=a[0][2] if a else None; mm=mo(k,t); op=options(x,ped,ped2,aug,nxt,mm[:2]); far=max(max(u for u,_ in op)+.35,hh[2]+.35); far=min(far,t+6,nxt+.05)
        I0,g0=o.tracks([(k,t,hh[2],64)],span=6.3)
        if not len(I0[0]): continue
        ns=o.tracks([(k,t,far,64)],span=6.3); I,g=ns; m=I[2]*HOP/SR<=far; I=[y[m] for y in I]; g=g[m]; e0=o.eval(I0,k,w)*g0.sum(1); own={(j,f):y for j,f,y in zip(I0[1],I0[2],e0)}; cur=np.array([own.get((j,f),0.) for j,f in zip(I[1],I[2])]); sum3=lambda Z:Z[I[2],I[3]-1]+Z[I[2],I[3]]+Z[I[2],I[3]+1]; Ob=sum3(S)+1e-12; U=np.maximum(sum3(M)-cur,sum3(M)*.02)+1e-12; tt=I[2]*HOP/SR; L=[]; W=None; full=None
        lo=np.log(Ob); env=o.env[I[2]]
        for u,kd in sorted(op,key=lambda y:-y[0]):
            II=list(I); II[5]=np.maximum(tt-u,0); D=o.eval(II,k,w)*g.sum(1)
            if W is None: W=np.clip(np.log(np.maximum(np.maximum(Ob,U+D)/env,1e-9))/2.3+4.5,0,3)/3*np.clip(D/(U+D)*3,0,1); full=D
            L.append((u,kd,float((W*(np.sqrt((lo-np.log(U+D)+.25)**2+.09)-.3)).sum()),D))
        best=min(l[2] for l in L); wa=W.sum()+1e-6
        for u,kd,l,D in L:
            pre=(tt>u-.16)&(tt<u-.04); post=(tt>u+.08)&(tt<u+.26); ww=W+1e-4; av=lambda Z,m:float((np.log(Z)*ww)[m].sum()/ww[m].sum()) if m.any() else 0.; dr=av(Ob,post)-av(Ob,pre); dc=av(U+full,post)-av(U+full,pre); dd=av(U+D,post)-av(U+D,pre)
            near=lambda c:min(abs(u-c),2.) if c is not None else 3.; hp=held([[k,t,e,v]],ped)[0][2]; av_=[min(x_,nxt) for x_ in (aug,*mm[:2]) if x_ is not None]; md=float(np.median(av_)) if av_ else None; X.append([k,w,u-t,kd==0,kd==1,kd==2,kd==3,near(e),near(min(hp,nxt)),near(aug),sum(near(c)<max(.05,.2*(u-t)) for c in (e,min(hp,nxt),aug)),l,l-best,(l-best)/wa,dr,dc,dd,sum(abs(y[2]-u)<.05 for y in h[max(0,z-40):z+40]),min(nxt-u,5.),kd==2,float(any(a_<=u<b_-.02 for a_,b_ in ped)),o.loss,nw,*[near(min(x_,nxt) if x_ is not None else None) for x_ in mm],near(md),sum(abs(min(x_,nxt)-u)<max(.05,.2*(u-t)) for x_ in mm if x_ is not None)]); R.append((z,u))
    os.makedirs(f'cache/{OUT}',exist_ok=True); pickle.dump(dict(n=n,h=h,X=np.array(X,np.float32),R=R,ped=ped,ped2=ped2,loss=o.loss,vel=o.vel),open(f'cache/{OUT}/{i}.pkl','wb')); print(i,len(n),round(o.loss,2),flush=True)
if __name__=='__main__':
    for i in sys.argv[1:]: go(i)
