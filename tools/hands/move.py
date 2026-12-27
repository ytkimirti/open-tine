# Finds the movement of one hand for a whole piece at once: joint angles for every frame, such that each fingertip is on its key while the key is
import os
for k_ in ("OMP_NUM_THREADS","OPENBLAS_NUM_THREADS"): os.environ.setdefault(k_,"1")
# down, nothing passes through anything, joints stay inside what joints can do, and it moves as smoothly as an arm with weight moves.
import torch, numpy as np, json, sys, time
from torch.func import vmap, jacfwd
from scipy.linalg import solveh_banded
from body import *
FPS=60; rad=np.pi/180; REST=H['rest']
# ---------- keys in time
def lead(v): f=2**((v*127-52)/25); return min(.15,.0895*f**-.72)       # finger-key contact to hammer, after Goebl, Bresin & Galembo
def after(v): f=2**((v*127-52)/25); return float(np.clip(.020*f**-.9-.006,-.003,.030)) # hammer to key bottom
def touches(notes):
    """notes: key on off v hand finger, in seconds. Adds when the key starts down, lands, starts up and is up again."""
    byk={}; out=[]
    for n in sorted(notes,key=lambda n:n['on']): byk.setdefault(n['key'],[]).append(n)
    for l in byk.values():
        for i,n in enumerate(l):
            s=n['on']-lead(n['v']); b=n['on']+after(n['v']); e=max(b+.02,n['off']-.025); u=e+.065
            if i+1<len(l): m=l[i+1]['on']-lead(l[i+1]['v']); lim=m-.004; u=min(u,max(lim,b+.05)); e=min(e,u-.045) if u-.045>b+.01 else (b+u)/2
            if i and out_last['u']>s: s=min(out_last['u'],n['on']-.018)
            b=max(b,s+.018); e=max(e,b+.008); u=max(u,e+.02); out_last=dict(n,s=s,b=b,e=e,u=u); out.append(out_last)
    for h in (0,1):
        for f in range(1,6): # a finger has to leave one key before it can take the next
            l=sorted((n for n in out if n['hand']==h and n['finger']==f),key=lambda n:n['s'])
            for a,b in zip(l,l[1:]):
                d=abs(keyx(a['key'])-keyx(b['key']))
                if a['key']==b['key'] or (abs(a['s']-b['s'])<.045 and black(a['key'])==black(b['key']) and d<30): continue
                slide=black(a['key']) and not black(b['key']) and d<17; w=.004 if slide else min(.11,.04+d/2600); a['b']=min(a['b'],max(a['s']+.018,b['s']-w-.01,a['on']-.035)); a['e']=max(a['b']+.008,min(a['e'],b['s']-w)); a['u']=max(a['e']+.02,min(a['u'],a['e']+.05))
                if a['e']>b['s']-.004: b['s']=min(b['on']-.014,a['e']+.004); b['b']=max(b['b'],b['s']+.018)
    return sorted(out,key=lambda n:n['s'])
def level(n,t):
    d=np.clip((t-n['s'])/(n['b']-n['s']),0,1)**1.7; r=np.clip((t-n['e'])/(n['u']-n['e']),0,1); r=r*r*(3-2*r); return d*(1-r)
LIM={'cup':(-6,14),'thumb_out':(-28,46),'thumb_down':(-28,34),'thumb_mcp':(-8,58),'thumb_ip':(-18,68)}
WANT={'cup':(2,5),'thumb_out':(4,13),'thumb_down':(4,12),'thumb_mcp':(18,12),'thumb_ip':(14,13)} # absolute, spread
for f,m,p,o in (('index',24,38,4),('middle',25,26,0),('ring',26,24,-3),('little',26,13,-8)):
    LIM.update({f+'_mcp':(-28,82),f+'_pip':(3,100),f+'_dip':(-9,62),f+'_out':(-24,24)}); WANT.update({f+'_mcp':(m,18),f+'_pip':(p,15),f+'_dip':(.35*p,9),f+'_out':(o,8)})
LIM['little_out']=(-62,20); LIM['index_out']=(-20,30); ACC=dict(cup=30,mcp=190,pip=190,dip=150,out=60,down=85,ip=130)
HOME=[190.,190.] # where a hand that plays nothing for a while waits, outward from the middle
SPAN={(1,2):(90,145),(1,3):(125,190),(1,4):(150,202),(1,5):(172,224),(2,3):(36,78),(2,4):(62,112),(2,5):(95,150),(3,4):(33,60),(3,5):(62,105),(4,5):(36,74)} # mm between two fingertips: easy, most (as in finger.ts)
FAN=np.array([48.,24,2,-20,-42]) # how far each fingertip lies from the hand's middle
V=dict(yaw=2.,rollmax=8.,roll=2.,reach=5.,fan=5.,depth=6.,curl=56.,curlw=6.,gap=4.,carry=12.,aim=35.) # an opened hand: how much freer it turns, tilts and reaches, how flat it lies (degrees), how closely index, middle and ring keep together, how freely those three choose their depth; any hand: how far a finger folds and how firmly that holds, how firmly neighbours stay together, how closely the palm follows what is played, how far a waiting finger reaches ahead of it (mm)
# The hand opened for a tenth, measured on photographs of a pianist's (degrees): what each joint does and how much that varies, and how far neighbouring fingers fan apart.
OPEN={'cup':(3,4),'thumb_out':(38,7),'thumb_down':(-7,8),'thumb_mcp':(27,9),'thumb_ip':(2,12),'index_mcp':(8,10),'index_pip':(9,14),'middle_mcp':(8,9),'middle_pip':(14,9),'ring_mcp':(11,9),'ring_pip':(6,8),'little_mcp':(12,10),'little_pip':(5,7)}
OPEN.update({f+'_dip':(.45*OPEN[f+'_pip'][0],7) for f in F[1:]}); FANW=((8.,8.),(8.5,5.),(32.5,5.))
OPENS={(1,5):(150,188),(1,4):(140,180),(2,5):(98,125)} # mm between two fingertips: where the hand begins to open like that, and where it is all the way there
LAP=[-18.,0.] # how high the pianist's thighs are under each hand, left and right
PLAN=['idle','lap_out','lap_down','over'] # columns after the learnt style: the hand waits; it has left the keys towards the player, and down to the lap; it plays above the other hand (1) or below it (-1)
FLESH=torch.cat([torch.cat([torch.full((5,1),10.),JR,BR[:,None]],1).reshape(20),torch.full((4,),14.)])
def flesh(P): return torch.cat([P.reshape(len(P),20,*P.shape[3:]),(P[:,:1,0]+P[:,1:,0])/2],1) # every joint, and four places in the palm, as balls that the other hand keeps out of
def solve(T0,T1,tch,other=None,q0=None,iters=22,log=print,right=False,style=None):
    """tch: this hand's touches in its own mirrored space (x grows towards the thumb)."""
    T=int(round((T1-T0)*FPS))+1; t=T0+np.arange(T)/FPS; sgn=-1. if right else 1.
    eng=-np.ones((T,5),int); nxt=-np.ones((T,5),int); prv=-np.ones((T,5),int); x=np.array([sgn*keyx(n['key']) for n in tch]+[0.]); blk=np.array([black(n['key']) for n in tch]+[False]); dbl=np.zeros(len(tch)+1,bool)
    byf=[[i for i,n in enumerate(tch) if n['finger']==f+1] for f in range(5)]
    for f in range(5):
        l=byf[f]
        for a,b in zip(l,l[1:]): # one finger on two keys
            if abs(tch[a]['s']-tch[b]['s'])<.045 and abs(x[a]-x[b])<29 and tch[a]['key']!=tch[b]['key']: m=(x[a]+x[b])/2; x[a]=x[b]=m; dbl[a]=dbl[b]=True
        for i in l:
            n=tch[i]; k=(t>=n['s']-.004)&(t<=n['e']+.004); eng[k,f]=i
        for i in l[::-1]: nxt[t<tch[i]['s'],f]=i
        for i in l: prv[t>tch[i]['e'],f]=i
    s=np.array([n['s'] for n in tch]+[1e9]); on=eng>=0; press=np.zeros((T,5))
    for f in range(5):
        for i in byf[f]:
            k=(t>=tch[i]['s']-.02)&(t<=tch[i]['u']); press[k,f]=np.maximum(press[k,f],level(tch[i],t[k]))
    loud=np.array([n['v'] for n in tch]+[.4]); kx=x[eng]; kb=blk[eng]; kd=dbl[eng]; tau=np.where(nxt>=0,s[nxt]-t[:,None],9.); nx=x[nxt]; nb=blk[nxt]; own=np.where(on,eng,np.where(tau<.1,nxt,prv))
    for f in range(5): # the depth that counts for a finger is that of the key it is on, or was last on, never of the one it just left
        for m in np.unique(own[:,f]): k=own[:,f]==m; press[k,f]=level(tch[m],t[k]) if m>=0 and m<len(tch) else 0.
    # two keys at once that no hand spans: the finger further from the rest of what the hand plays only comes close, instead of breaking the hand
    give=np.ones(len(tch)+1); cen=np.array([x[i]-FAN[n['finger']-1] for i,n in enumerate(tch)])
    for i,n in enumerate(tch):
        for j in range(i+1,len(tch)):
            m=tch[j]
            if min(n['e'],m['e'])-max(n['s'],m['s'])<.015 or n['finger']==m['finger'] or abs(cen[i]-cen[j])<110: continue
            p,r=(i,j) if n['finger']<m['finger'] else (j,i)
            if -60<x[p]-x[r]<SPAN[tch[p]['finger'],tch[r]['finger']][1]*1.07: continue
            near=[sum(min(1.,abs(o['e']-o['s'])/.1) for k,o in enumerate(tch) if abs(o['s']-n['s'])<.3 and abs(cen[k]-cen[z])<70) for z in (i,j)]; give[i if near[0]<near[1] else j]=.04
    # a leap too quick for an arm: the fingers leave before their time, instead of holding on while the hand is already gone
    gone=np.ones((T,5))
    for i,n in enumerate(tch):
        for j in range(i+1,len(tch)):
            m=tch[j]
            if m['s']>n['e']+.3: break
            D=abs(cen[i]-cen[j])
            if D<150 or m['s']<n['s']+.05 or give[i]<1 or give[j]<1: continue
            f=n['finger']-1; gone[(eng[:,f]==i)&(t>max(n['b']+.02,m['s']-D/2600)),f]=.03
    GV=torch.tensor(np.where(on,give[eng],1.)*gone); GN=torch.tensor(np.where(nxt>=0,give[nxt],1.))
    # how far the hand is opened: 0 up to an easy span, 1 at the most two fingers reach
    wide=np.zeros(T)
    for (a,b),(ez,mx) in SPAN.items():
        k=on[:,a-1]&on[:,b-1]&(give[eng[:,a-1]]==1)&(give[eng[:,b-1]]==1); d=kx[:,a-1]-kx[:,b-1]; wide=np.maximum(wide,np.where(k,np.clip((d-ez)/(mx-ez),0,1),0))
    wide=np.convolve(np.pad(np.max([np.roll(np.pad(wide,9),i)[9:-9] for i in range(-9,10)],0),10,'edge'),np.hanning(23)[1:-1]/np.hanning(23).sum(),'valid'); WD=torch.tensor(np.sqrt(wide)); opn=np.zeros(T); dz=np.zeros(T)
    for (a,b),(ez,mx) in OPENS.items():
        k=on[:,a-1]&on[:,b-1]&(give[eng[:,a-1]]==1)&(give[eng[:,b-1]]==1); opn=np.maximum(opn,np.where(k,np.clip((kx[:,a-1]-kx[:,b-1]-ez)/(mx-ez),0,1),0))
    opn=np.convolve(np.pad(np.max([np.roll(np.pad(opn,9),i)[9:-9] for i in range(-9,10)],0),10,'edge'),np.hanning(23)[1:-1]/np.hanning(23).sum(),'valid'); OW=torch.tensor(opn*opn*(3-2*opn))
    lie=np.array([[538.,495.],[507.,493.]]); k=on[:,0]|on[:,4]; tz=np.where(on[:,0],lie[0][kb[:,0]*1],lie[0][0]); lz=np.where(on[:,4],lie[1][kb[:,4]*1],lie[1][1]); g=np.where(k)[0]; dz=np.interp(np.arange(T),g,(tz-lz)[g]) if len(g) else dz; dz=np.convolve(np.pad(dz,10,'edge'),np.hanning(23)[1:-1]/np.hanning(23).sum(),'valid'); DZ=torch.tensor(dz) # how much nearer to the player the thumb lies than the little finger
    # start from where the fingering says the hand is
    num=np.zeros(T); den=np.full(T,1e-6)
    for i,n in enumerate(tch):
        if i<len(tch): w=give[i]*np.exp(-np.maximum(0,np.maximum(n['s']-t,t-n['e']))/.12); num+=w*(x[i]-FAN[n['finger']-1]); den+=w
    c=np.where(den>1e-5,num/den,np.nan); g=np.isfinite(c); c=np.interp(t,t[g],c[g]) if g.any() else np.full(T,HOME[1 if right else 0]); k=np.hanning(15); k/=k.sum(); c=np.convolve(np.pad(c,7,'edge'),k,'valid')
    lo,hi,want,sd,acc=[np.zeros(ND) for _ in range(5)]
    for d in DOF:
        r=REST.get(d,0.); i=di[d]; lo[i],hi[i]=(np.array(LIM[d])-r)*rad; want[i],sd[i]=(WANT[d][0]-r)*rad,WANT[d][1]*rad; acc[i]=ACC[d.split('_')[-1]]
    wo,so=want.copy(),sd.copy()
    for d,(a,b) in OPEN.items(): wo[di[d]],so[di[d]]=(a-REST.get(d,0.))*rad,b*rad
    for d,a in (('index_out',1),('middle_out',-6),('ring_out',-14),('little_out',-46)): wo[di[d]],so[di[d]]=(a-REST[d])*rad,14*rad
    WO_,SDO=torch.tensor(wo),torch.tensor(np.where(so>0,so,1))
    acc[:3]=(2300,6500,2600); acc[3:6]=(30,60,40); jrk=acc*FPS*.55
    out=-c; yaw=(3+.05*out)*rad
    if q0 is None:
        q=np.tile(want,(T,1)); q[:,3]=yaw; q[:,4]=3*rad; q[:,5]=8*rad; q[:,0]=c+4; q[:,1]=94; q[:,2]=655
    else: q=q0.copy()
    q=torch.tensor(q); tt=torch.tensor; ON=tt(on); KX=tt(kx); KB=tt(kb); NX=tt(nx); NB=tt(nb); TAU=tt(tau); PR=tt(press); LOUD=tt(loud[nxt]); KD=tt(kd)
    ST=None if style is None else tt(style); ZM=0. if style is None else 578.-float(np.median(style[:,4]))
    has=ST is not None and ST.shape[1]>11; zz=torch.zeros(T); IDLE,OUT_,DOWN,OV=[ST[:,11+i] if has else zz for i in range(4)]; TOP,LOW_=OV.clamp(min=0),(-OV).clamp(min=0); MIDC=-(ST[:,15]) if has else tt(c); HOLD=ON.any(1)
    # black keys around each finger are looked up from here
    bx=np.sort(np.array([sgn*keyx(m) for m in range(LO,HI+1) if black(m)])); BX=tt(bx); anchor=None
    def terms(q,jac,stage):
        P,D=chain(q,jac); R=[]; JtJ=torch.zeros(T,ND,ND) if jac else None; Jtr=torch.zeros(T,ND) if jac else None; cost=0.; tag={}
        def put(name,r,J): # r: T x m, J: T x m x ND
            nonlocal cost,JtJ,Jtr
            c=float((r*r).sum()); cost+=c; tag[name]=tag.get(name,0)+c
            if jac: JtJ+=J.transpose(1,2)@J; Jtr+=(J.transpose(1,2)@r[...,None])[...,0]
        def lin(name,val,w,J): put(name,val*w,J*w[...,None] if jac else None)
        ballP=P[:,:,3]; bD=D[:,:,3] if jac else None; g=lambda a:bD[:,:,a] if jac else None; zero=torch.zeros(T,5)
        y,xx,z=ballP[...,1],ballP[...,0],ballP[...,2]; rest=torch.where(KB,BT,50.); surf=rest-torch.where(KB,(z-BALB)*DIPB,(z-BALW)*DIPW)*PR; on1=ON*GV
        lin('contact',y-BR-surf+.9,on1/.25,g(1))
        dx=xx-KX; lim=torch.where(KB,2.6,5.6); lim=torch.where(KD,1.,lim); h=torch.sign(dx)*torch.relu(dx.abs()-lim); lin('side',h,on1*(h!=0)/.35,g(0)); lin('mid',dx,on1/torch.where(~KB&(z<508),2.2,6.),g(0))
        z0=torch.where(KB,487.+ZB,527.).clone(); z0[:,0]+=4; z0[:,4]+=2; z0=torch.where(KD&~KB,z0+8,z0); z0=z0+(-26*TOP+12*LOW_)[:,None]; z0=torch.minimum(z0,torch.where(KB,495.,543.)); zo=torch.where(KB,torch.tensor([495.,438,434,442,493]),torch.tensor([538.,446,440,448,507]))+torch.where(KB,ZB,0.); z0=z0+OW[:,None]*(zo-z0); inner=torch.tensor([0.,1,1,1,0]); lin('depth',z-z0,on1/18./(1+V['depth']*WD[:,None]*inner*(1-.35*OW[:,None])),g(2)); zl,zh=torch.where(KB,424.,torch.where(KD,514.,430.)),torch.where(KB,497.+ZB,545.); h=torch.relu(z-zh)-torch.relu(zl-z); lin('edge',h,on1*(h!=0)/.45,g(2))
        reach_=P[:,:,0,2]-z; h=torch.relu(torch.tensor([-99.,58,64,58,42])-reach_)*on1; lin('unfold',-h,(h>0)/6.,(D[:,:,0,2]-bD[:,:,2]) if jac else None) # a playing finger reaches out from its knuckle, never back under the hand
        if anchor is not None: ax,az=anchor; lin('slip',xx-ax,on1/.8,g(0)); lin('slip',z-az,on1/torch.where((inner>0)&(WD[:,None]>.05),9.,1.2),g(2))
        # waiting fingers
        off=1-on1; lev=torch.where(z<556,50.-0*z,30.); lev=torch.where((OUT_[:,None]>.02)&(z>590),LAP[right],lev); under=torch.where(TAU<.12,NB,tt(blk[prv]))
        ownsurf=torch.where((PR>0)&(~tt(blk[own])),50.-(z-BALW)*DIPW*PR,lev); h=torch.relu(ownsurf+1.6-(y-BR)); lin('floor',-h,off*(h>0)/.35,g(1))
        # among the black keys a waiting finger stays above them, unless it is on its way down between two of them or just coming up
        ib=torch.searchsorted(BX,xx.contiguous()); db=torch.minimum((xx-BX[ib.clamp(0,len(bx)-1)]).abs(),(xx-BX[(ib-1).clamp(0,len(bx)-1)]).abs()); XO=tt(x[own]); WO=~tt(blk[own]); amid=(~ON)&(z<509)&(db<5.25+BR+1.5)&~((TAU<.075)&~NB&((xx-NX).abs()<6.5))&~((PR>.15)&WO&((xx-XO).abs()<6.5))
        base=torch.where(amid|(NB&(TAU<.5)),BT,50.); h=torch.relu(BT+1.5-(y-BR))*amid; lin('clear',-h,(h>0)/1.3,g(1))
        lin('hover',y-BR-((torch.where(NB&(TAU<.5),BT,50.)+9.) if ST is None else torch.maximum(39.6+ST[:,5:10]+22*TOP[:,None],base+3.5)),off/(11. if ST is None else 4.)*(1-OUT_[:,None]),g(1))
        w=torch.clamp(1-TAU/.42,0,1)**2*off*GN; lin('aim',xx-NX,w/3./torch.sqrt(1+((xx-NX)/V['aim'])**2*torch.clamp(TAU/.1,0,1)),g(0)); nz=torch.where(NB,487.+ZB,527.); lin('aimz',z-nz,w/9.,g(2))
        prep=torch.where(NB,BT,50.)+2.5+9*LOUD; wp=torch.exp(-((TAU-.055)/.035)**2)*off; lin('prep',y-BR-prep,wp/3.5,g(1))
        lin('fall',torch.relu(FALL+8-z)*-1.,(z<FALL+8)/.8,g(2))
        # joints above the keys
        for a in (1,2): r=JR[:,a-1]; yy=P[:,:,a,1]; h=torch.relu(50+r+.5-yy)*(P[:,:,a,2]<560); lin('knuckle',-h,(h>0)/.6,D[:,:,a,1] if jac else None)
        # black keys as boxes
        for a in (3,2,1):
            p=P[:,:,a]; r=(BR if a==3 else JR[:,a-1]).expand(T,5); r=torch.where(ON&(~KB),r*(.9 if a==3 else .88),r) if a>1 else r; ix=torch.searchsorted(BX,p[...,0].contiguous())
            for s_ in (-1,0):
                b=BX[(ix+s_).clamp(0,len(bx)-1)]; mine=(a==3)&(((ON&KB)&((b-KX).abs()<14))|(~ON&(PR>0)&tt(blk[own])&((b-tt(x[own])).abs()<4)))
                d=torch.stack([p[...,0]-b,p[...,1]-(BT-13.5),p[...,2]-450.-ZB],-1); hx=tt([5.,13.5,52.]); e=d.abs()-hx; o=torch.relu(e); ol=o.norm(dim=-1); inside=ol<1e-6
                up=(a==3)&(~ON)&(e[...,0]<-1.2); ch=torch.where(up,1,e[...,:2].argmax(-1)); n=torch.where(inside[...,None],torch.nn.functional.one_hot(ch,3)*1.,o/ol.clamp(min=1e-6)[...,None])*torch.where((up&inside)[...,None],1.,torch.sign(d)); sdf=torch.where(inside,torch.where(up,e[...,1],e[...,:2].max(-1).values),ol); 
                if a>=2: # on, or on the way to or from, a white key: this side of its black neighbour and no other, however far it strayed
                    side_=torch.sign(XO-b); lock=WO&(ON|(PR>0)|(TAU<.06))&((XO-b).abs()<22)&(p[...,2]<502)&(p[...,1]<BT+.5)&~KD; ex=(p[...,0]-b)*side_-5.; sdf=torch.where(lock,ex,sdf); n=torch.where(lock[...,None],torch.stack([side_,0*b,0*b],-1),n)
                h=torch.relu(r-sdf)*(~mine); lin('black',-h,(h>0)/.45,(D[:,:,a]*n[...,None]).sum(-2) if jac else None)
        # fingers against each other
        p1,p2=P[:,PI,PA],P[:,PJ,PB]; d=p1-p2; l=d.norm(dim=-1).clamp(min=1e-3); h=torch.relu(PK-l); hit=(h>0).any(0).nonzero()[:,0]
        if len(hit): n=(d/l[...,None])[:,hit]; lin('fingers',-h[:,hit],(h[:,hit]>0)/.8,((D[:,PI[hit],PA[hit]]-D[:,PJ[hit],PB[hit]])*n[...,None]).sum(2) if jac else None)
        for i in range(1,4):
            for a in (1,2,3): d=P[:,i,a,0]-P[:,i+1,a,0]; h=torch.relu((13. if a<3 else 11.)-d); lin('order',-h[:,None],((h>0)/1.5)[:,None],(D[:,i,a,0]-D[:,i+1,a,0])[:,None] if jac else None)
        if other is not None: # the other hand, already placed
            OP,OR=other; me=flesh(P); mr=FLESH; d=me[:,:,None]-OP[:,None]; l=d.norm(dim=-1).clamp(min=1e-3); h=torch.relu(mr[None,:,None]+OR[None,None]+2-l); m,ix=h.max(-1); n=torch.gather(d/l[...,None],2,ix[...,None,None].expand(-1,-1,1,3))[:,:,0]; lin('hands',-m,(m>0)/1.5,(flesh(D)*n[...,None]).sum(2) if jac else None)
        # how the arm likes to hold the hand
        I=torch.eye(ND); mc=P[:,1:,0]; hgt=mc[...,1].mean(1); col=lambda v:v[:,None]; one=torch.ones(T,1); S_=ST is not None
        kn=47+ST[:,1] if S_ else torch.full((T,),101.); wr=47+ST[:,0] if S_ else torch.full((T,),93.); kn=kn+30*TOP-4*LOW_+(LAP[right]+44-101)*DOWN+18*(OUT_-DOWN).clamp(min=0); wr=wr+40*TOP-6*LOW_+(LAP[right]+34-93)*DOWN+18*(OUT_-DOWN).clamp(min=0); lin('arch',col(hgt-kn),one/(3.2 if S_ else 9.),D[:,1:,0,1].mean(1)[:,None] if jac else None); lin('wrist',col(q[:,1]-wr),one/(3.5 if S_ else 13.),I[1].expand(T,1,ND))
        if has: # the palm goes where the notes are, and waits where it was
            lin('carry',col(mc[:,1:3,0].mean(1)-MIDC),col(torch.where(HOLD,1/60.,1/V['carry'])*(1-.5*OUT_)),D[:,2:4,0,0].mean(1)[:,None] if jac else None)
        if S_: tgt=ST[:,2]*rad; Jy=I[3]
        else: tgt=(3-.05*q[:,0])*rad; Jy=I[3].clone(); Jy[0]=.05*rad
        if S_: tgt=tgt+OW*((19-.31*DZ+.03*(-q[:,0].detach()-150).clamp(-150,250))*rad-tgt)
        lin('yaw',col(q[:,3]-tgt),one/((4.5 if S_ else 6)*rad*col(1+V['yaw']*WD*(1-OW))),Jy.expand(T,1,ND)); lin('pitch',col(q[:,4]-3*rad),one/((14 if S_ else 6)*rad),I[4].expand(T,1,ND)); rl=-ST[:,3] if S_ else torch.full((T,),9.); rl=rl+WD*(torch.clamp(rl,max=V['rollmax'])-rl); lin('roll',col(q[:,5]-rl*rad),one/((5 if S_ else 6)*rad)*col(1+V['roll']*WD),I[5].expand(T,1,ND)); h=torch.relu(q[:,5]/rad-34)-torch.relu(-20-q[:,5]/rad); lin('tilt',col(h),col((h!=0)/3.),I[5].expand(T,1,ND)/rad)
        mz=mc[...,2].mean(1); rz=(ST[:,4]+ZM if S_ else torch.full((T,),578.)); rz=rz+OW*(511+.3*DZ-rz); lin('reach',col(mz-(rz-36*TOP+26*LOW_+235*OUT_)),one/((12. if S_ else 40.)*col(1+V['reach']*WD*(1-OV.abs())*(1-.7*OW))),D[:,1:,0,2].mean(1)[:,None] if jac else None)
        W_=tt(want); SD=tt(np.where(sd>0,sd,1)); m=slice(6,ND); lin('pose',(q-W_-OW[:,None]*(WO_-W_))[:,m],1/(SD+OW[:,None]*(SDO-SD))[:,m],I[m].expand(T,-1,-1)); h=torch.relu(q-tt(hi))-torch.relu(tt(lo)-q); lin('limit',h[:,m],(h[:,m]!=0)/(.8*rad),I[m].expand(T,-1,-1))
        for f in F[1:]: a=torch.zeros(ND); a[di[f+'_dip']]=1; a[di[f+'_pip']]=-.45; v=q@a+(REST[f+'_dip']-.45*REST[f+'_pip'])*rad; lin('tendon',v[:,None],torch.full((T,1),1/(7*rad)),a.expand(T,1,ND))
        for f1,f2,w in (('index','middle',24),('middle','ring',15),('ring','little',17)): a=torch.zeros(ND); a[di[f1+'_mcp']]=1; a[di[f2+'_mcp']]=-1; v=q@a+(REST[f1+'_mcp']-REST[f2+'_mcp'])*rad; lin('ties',v[:,None],torch.full((T,1),1/(w*rad)),a.expand(T,1,ND))
        for (f1,f2,g0,lo_,hi_),(gw,gs) in zip((('index','middle',6.,-3.,13.),('middle','ring',4.,-3.,11.),('ring','little',None,-4.,24.)),FANW): # opened wide, thumb and little finger reach out, and the three between fan out less
            a=torch.zeros(ND); a[di[f1+'_out']]=1; a[di[f2+'_out']]=-1; v=(q@a+(REST[f1+'_out']-REST[f2+'_out'])*rad)/rad; lin('fan',(v-(g0 or 0.))[:,None],col(WD*(1-OW))*(0. if g0 is None else 1/V['fan']),a.expand(T,1,ND)/rad); lin('fan',(v-gw)[:,None],col(OW)/gs,a.expand(T,1,ND)/rad); h=torch.relu(v-hi_)-torch.relu(lo_-v); lin('together',h[:,None],((h!=0)*1.*(1-WD*(g0 is None))*(1-OW))[:,None]/V['gap'],a.expand(T,1,ND)/rad)
        for f in F[1:]: a=torch.zeros(ND); a[di[f+'_pip']]=1/rad; v=q@a+REST[f+'_pip']-V['curl']; h=torch.relu(v); lin('curl',h[:,None],((h>0)/V['curlw'])[:,None],a.expand(T,1,ND)) # a filmed finger hardly ever folds further
        return P,JtJ,Jtr,cost,tag
    sA=1/acc; sJ=1/jrk
    def smooth(q):
        a=(q[2:]-2*q[1:-1]+q[:-2])*FPS**2*tt(sA); j=(q[3:]-3*q[2:-1]+3*q[1:-2]-q[:-3])*FPS**3*tt(sJ); return float((a*a).sum()+(j*j).sum())
    # banded pattern of the smoothness terms, the same for every dof up to scale
    def band(coef,T):
        n=len(coef); B_=np.zeros((4,T))
        for i in range(T-n+1):
            pass
        for a in range(n):
            for b in range(a,n): B_[b-a,a:T-n+1+a]+=coef[a]*coef[b]
        return B_
    A2=band([1,-2,1],T)*FPS**4; A3=band([-1,3,-3,1],T)*FPS**6; mu=1e-3; hist=[]
    P,JJ,Jr,cost,tag=terms(q,True,0); cost+=smooth(q)
    for it in range(iters):
        ab=np.zeros((3*ND+1,T*ND)); jj=JJ.numpy(); 
        for a in range(ND):
            for b in range(a+1): ab[a-b,b::ND]=jj[:,a,b]
        for k in range(4): v=(A2[k][:,None]*sA**2+A3[k][:,None]*sJ**2); ab[k*ND]+=v.reshape(-1)
        rhs=Jr.numpy().copy(); qn=q.numpy()
        for k in range(4):
            v=A2[k][:,None]*sA**2+A3[k][:,None]*sJ**2
            if k==0: rhs+=v*qn
            else: rhs[:-k]+=v[:T-k]*qn[k:]; rhs[k:]+=v[:T-k]*qn[:-k]
        ok=False
        for _ in range(6):
            M=ab.copy(); M[0]+=mu*np.maximum(np.tile(np.array([.02]*3+[60.]*(ND-3)),T),0)+1e-9; d=solveh_banded(M,rhs.reshape(-1),lower=True,overwrite_ab=True,check_finite=False).reshape(T,ND); st=1.; d[:,3:]=np.clip(d[:,3:],-.35,.35); d[:,:3]=np.clip(d[:,:3],-60,60)
            qq=q-tt(d); c2=terms(qq,False,0)[3]+smooth(qq)
            if c2<cost: ok=True; break
            mu=max(mu,1e-3)*12
        if not ok: log('stuck',it); 
        if ok: q=qq; gain=(cost-c2)/cost; mu=max(mu*.2,1e-6)
        if it==iters//2 and anchor is None: # from here on a finger stays where it landed
            Pn=chain(q,False)[0].numpy()[:,:,3]; ax,az=np.zeros((T,5)),np.zeros((T,5))
            for f in range(5):
                for i in np.unique(eng[:,f]):
                    if i<0: continue
                    k=eng[:,f]==i; lm=1. if dbl[i] else (2.6 if blk[i] else 5.6 if np.median(Pn[k,f,2])>510 else 2.5); ax[k,f]=np.clip(np.median(Pn[k,f,0]),x[i]-lm,x[i]+lm); az[k,f]=np.clip(np.median(Pn[k,f,2]),424 if blk[i] else 430,497+ZB if blk[i] else 545)
            anchor=(tt(ax),tt(az))
        P,JJ,Jr,cost,tag=terms(q,True,0); cost+=smooth(q)
        if ok and gain<2e-4 and anchor is not None and it>iters//2+1: break
    P=P.numpy(); y=P[:,:,3,1]; sf=np.where(kb,BT-(P[:,:,3,2]-BALB)*DIPB*press,50-(P[:,:,3,2]-BALW)*DIPW*press); e=np.abs(y-BR.numpy()-sf+.9); ex=np.maximum(0,np.abs(P[:,:,3,0]-kx)-np.where(kb,2.6,5.6)); bad={}
    for f in range(5):
        for i in np.unique(eng[:,f]):
            if i>=0: k=eng[:,f]==i; bad[int(i)]=(float(np.max(e[k,f])),float(np.max(ex[k,f])))
    log('frames',T,'iters',it+1,'cost/frame',round(cost/T,2),{k:round(v/T,2) for k,v in sorted(tag.items(),key=lambda a:-a[1])[:12]},'smooth',round(smooth(q)/T,2))
    return q.numpy(),P,bad
rr=lambda i,a:[10.,*JR[i].tolist(),float(BR[i])][a]
PAIRS=[(i,a,i+1,b,(rr(i,a)+rr(i+1,b))*.86) for i in range(1,4) for a,b in ((3,3),(2,2),(1,1),(3,2),(2,3),(2,1),(1,2))]+[(0,a,j,b,(rr(0,a)+rr(j,b))*.86) for a in (2,3) for j in (1,2,3,4) for b in (0,1,2,3)]+[(0,1,1,b,(rr(0,1)+rr(1,b))*.8) for b in (1,2,3)]
PI,PA,PJ,PB=[torch.tensor([p[k] for p in PAIRS]) for k in range(4)]; PK=torch.tensor([p[4] for p in PAIRS])
def replay(tch,T0,T1,qL,qR,style=(None,None),log=print):
    """Once more over a finished movement, now that each key's timing follows its finger."""
    L=[n for n in tch if n['hand']==0]; R=[n for n in tch if n['hand']==1]; mir=np.array([-1.,1,1]); obs=lambda P:(flesh(torch.tensor(P*mir)),FLESH)
    qR,PR_,_=solve(T0,T1,R,other=obs(chain(torch.tensor(qL),False)[0].numpy()),q0=qR,iters=12,right=True,log=log,style=style[1]); qL,_,_=solve(T0,T1,L,other=obs(PR_),q0=qL,iters=12,log=log,style=style[0]); return qL,qR
def play(notes,T0,T1,rounds=2,log=print,style=(None,None)):
    """notes with hand and finger -> angles for both hands."""
    tch=touches(notes); L=[n for n in tch if n['hand']==0]; R=[n for n in tch if n['hand']==1]; mir=np.array([-1.,1,1])
    qR,PR_,bR=solve(T0,T1,R,right=True,log=log,style=style[1]); obs=lambda P:(flesh(torch.tensor(P*mir)),FLESH)
    qL,PL,bL=solve(T0,T1,L,other=obs(PR_),log=log,style=style[0])
    for _ in range(rounds-1): qR,PR_,bR=solve(T0,T1,R,other=obs(PL),q0=qR,iters=8,right=True,log=log,style=style[1]); qL,PL,bL=solve(T0,T1,L,other=obs(PR_),q0=qL,iters=8,log=log,style=style[0])
    return dict(tch=tch,L=L,R=R,qL=qL,qR=qR,PL=PL,PR=PR_,badL=bL,badR=bR)
