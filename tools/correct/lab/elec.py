"""elec.py <list> : for Rhodes and Wurlitzer, every note anyone heard (two Transkun checkpoints at three speeds, Basic Pitch) with the evidence for it and for where it stops. Writes cache/el/<id>.pkl"""
import sys,pickle; sys.path.insert(0,'lab'); from score import *; from cand import extra; from ends import more; import hear; from multiprocessing import Pool
FPS=22050/256; BT=(lambda f:f/FPS-(f//172)*((172-43844/256)/FPS+.0018))(np.arange(200000)) # Basic Pitch's own clock: its windows overlap
BF=lambda t:int(np.searchsorted(BT,t)); VN=['up0','up1','dn0','dn1']
def votes(i,C):
    w=pickle.load(open(f'cache/ve/{i}.pkl','rb')); X=np.full((len(C),4),-12.,np.float32)
    for a,s in enumerate((1,-1)):
        v=w[s]; ks={k:j for j,k in enumerate(v['keys'])}; n=len(v['O'])
        for q,c in enumerate(C):
            k=ks.get(int(c[0])+s); t=c[1]/v['r']; b=min(int(t//8),n-1)
            if k is None: continue
            O=v['O'][b]; f=int(round((t-b*8)/v['dt'])); f0,f1=max(0,f-3),min(O.shape[1],f+4)
            if f0<f1: X[q,2*a:2*a+2]=np.maximum(O[:,f0:f1,k].max(1),-12)
    return X
NM='key vel dur std aug up0 up1 dn0 dn1 mean mn wr0 wr1 bon bno bbf bend since until ring chord lag o12 o19 o24 u12 u7 top dense same rel_lo rel_hi rel_any flux1 flux2 fluxw loud'.split()
EN='key len len0 k_raw k_ped k_aug k_bp k_next k_view n_raw n_ped n_aug n_bp n_up n_dn n_rup n_rdn n_med votes until pedin bdrop bafter edrop p'.split()
def go(i,acc=None):
    """acc: which candidates are accepted; without it only the evidence for the notes is gathered"""
    d=pickle.load(open(f'cache/tk/{i}.pkl','rb')); b=np.load(f'cache/bp/{i}.npz'); BN,BO=b['note'],b['onset']; n,ped=split(d['notes']); an,ped2=split(d['aug']); kp={(x[0],round(x[1],3)) for x in n}
    C=[[x[0],x[1],x[2],x[3],x[4],-12.,1] for x in n]+[[*c,0] for c in extra(d,-7.)]; by={}; [by.setdefault(c[0],[]).append(c[1]) for c in C]
    pk=(BO>.2)&(BO>=np.roll(BO,1,0))&(BO>=np.roll(BO,-1,0))
    for f,k in zip(*pk.nonzero()):
        t=float(BT[f]); k=k+21
        if all(abs(t-u)>.06 for u in by.get(k,[])): by.setdefault(k,[]).append(t); C.append([k,t,t+.3,60.,-12.,-12.,0])
    for c in C: # the other checkpoint's view at the written notes
        w=d['win'][min(int(c[1]//8),max(d['win']))]; j=w['keys'].index(c[0]); f=int(round((c[1]-(min(int(c[1]//8),max(d['win']))*8-4))/(1024/44100))); q0,q1=w['O0'][max(0,f-3):f+4,j],w['O1'][max(0,f-3):f+4,j]; c[4]=max(c[4],float(q0.max()) if len(q0) else -12,-12); c[5]=max(c[5],float(q1.max()) if len(q1) else -12,-12)
    C.sort(key=lambda c:c[1]); V=votes(i,C); S,S2=hear.load(f'data/clip/{i}.wav'); lp=10*np.log10(S2.sum(1)+1e-12); o=type('o',(),dict(S2=S2))(); from weigh import fl2; M=np.concatenate([[[c[4],c[5]] for c in C],V],1); me=M.mean(1); T_=np.array([c[1] for c in C]); K=np.array([c[0] for c in C]); lik=np.where(me>-4)[0]; tl,kl=T_[lik],K[lik]; X=[]; ei={}; [ei.setdefault(x[0],[]).append(x) for x in an]; fr=lambda t:int(np.clip(BF(t-.006),0,len(BN)-1)); mo=more(i)
    def bpend(k,t):
        f=fr(t+.05); m=BN[f:,k-21]; z=np.where(m<.2)[0]; return min(float(BT[f+z[0]]) if len(z) else 60.,t+12)
    for q,c in enumerate(C):
        k,t=c[:2]; f=fr(t); a,z=np.searchsorted(T_,[t-.05,t+.05]); near=[j for j in range(a,z) if K[j]!=k]; at=lambda h:max([me[j] for j in near if K[j]==k-h] or [-12.]); a,z=np.searchsorted(tl,[t-.5,t+.5]); sk=tl[kl==k]; pr=sk[sk<t-.03]; nx=sk[sk>t+.03]; f0=440*2**((k-69)/12); F=fl2(o,f0*np.arange(1,7),t); wr1=any(abs(x[1]-t)<.05 for x in ei.get(k,[])); g=[j for j in near if me[j]>-4]
        X.append([k,c[3],min(c[2]-t,3),c[4],c[5],*V[q],me[q],M[q].min(),c[6],wr1,BO[max(0,f-4):f+5,k-21].max(),BN[f+2:f+18,k-21].mean() if f+2<len(BN) else 0,BN[max(0,f-10):max(1,f-3),k-21].mean(),bpend(k,t)-t,min(t-pr.max(),9) if len(pr) else 9,min(nx.min()-t,9) if len(nx) else 9,BN[max(0,f-6),k-21],len(g),min([abs(T_[j]-t) for j in g] or [.1]),at(12),at(19),at(24),at(-12),at(7),max([C[j][3] for j in g] or [0]),z-a,(kl[a:z]==k).sum(),max([me[j] for j in near if K[j]<k] or [-12.]),max([me[j] for j in near if K[j]>k] or [-12.]),me[q]-max([me[j] for j in near] or [-12.]),F[0],F[1],F.mean(),lp[min(int(t*hear.SR/hear.H2),len(lp)-1)]-np.quantile(lp,.9)])
    # ends
    E=[]; er=[]; H=held([c[:4] for c in C],ped)
    if acc is None: os.makedirs('cache/el',exist_ok=True); pickle.dump(dict(C=C,X=np.array(X,np.float32),ped=ped),open(f'cache/el/{i}.pkl','wb')); return i,len(C)
    lik=np.where(acc)[0]; tl,kl=T_[lik],K[lik]; H=dict(zip(lik,held([C[q][:4] for q in lik],ped)))
    for q,c in enumerate(C):
        if not acc[q]: continue
        k,t=c[:2]; nxt=min([x for x in tl[kl==k] if x>t+.04] or [1e9]); A=[x[2] for x in ei.get(k,[]) if abs(x[1]-t)<.06]; aug=A[0] if A else None; mm=mo(k,t); be=bpend(k,t); op=[(c[2],0)]+[(b_,1) for a_,b_ in ped if b_>t+.03 and a_<c[2]+3][:4]+([(aug,2)] if aug else [])+[(be,3)]+([(nxt,4)] if nxt<t+8 else [])+[(x,5) for x in mm if x is not None and x>t]; hp=H[q][2]; near=lambda u,x:min(abs(u-min(x,nxt)),2.) if x is not None else 3.; av=[min(x,nxt) for x in (aug,*mm[:2]) if x is not None]; md=float(np.median(av)) if av else None; seen=[]
        for u,kd in op:
            u=min(max(u,t+.02),nxt,60.)
            if any(abs(u-x)<.02 for x in seen): continue
            seen.append(u); f=fr(u); col=440*2**((k-69)/12)*np.arange(1,4); s0=int(np.clip((u-.08)*hear.SR/hear.HOP,0,len(S)-1)); s1=int(np.clip((u+.2)*hear.SR/hear.HOP,0,len(S)-1)); bb=np.clip(np.round(col/hear.Fr).astype(int),1,S.shape[1]-2); en=lambda s:10*np.log10(sum(S[s,bb+w] for w in (-1,0,1)).sum()+1e-11)
            E.append([k,u-t,c[2]-t,*[float(kd==w) for w in range(6)],near(u,c[2]),near(u,hp),near(u,aug),near(u,be),*[near(u,x) for x in mm],near(u,md),sum(x is not None and abs(min(x,nxt)-u)<max(.05,.2*(u-t)) for x in (c[2],hp,aug,be,*mm)),min(nxt-u,5.),float(any(a_<=u<b_-.02 for a_,b_ in ped)),BN[max(0,f-8):f+1,k-21].mean()-BN[f+3:f+14,k-21].mean() if f+3<len(BN) else 0,BN[f+3:f+14,k-21].mean() if f+3<len(BN) else 0,en(s1)-en(s0)]); er.append((q,u))
    d=pickle.load(open(f'cache/el/{i}.pkl','rb')); d.update(E=np.array(E,np.float32),R=er,acc=acc); os.makedirs('cache/el2',exist_ok=True); pickle.dump(d,open(f'cache/el2/{i}.pkl','wb')); return i,len(C)
def go2(i): return go(i,pickle.load(open(f'cache/el/{i}.acc.pkl','rb')))
if __name__=='__main__':
    two='ends' in sys.argv; I=open(sys.argv[1]).read().split()
    with Pool(int(os.environ.get('JOBS','6'))) as p: print(len(list(p.imap_unordered(go2 if two else go,I))))
