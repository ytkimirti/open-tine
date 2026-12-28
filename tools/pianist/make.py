"""Everything together, bent over the keys, with the shade it casts on itself, written for src/scene/pianist.ts. Run tailor.py first. blender -b -P make.py"""
import bpy, sys, json, time; from pathlib import Path; sys.path.insert(0,str(Path(__file__).parent)); from cloth import *; from head import *
OUT=Path(__file__).resolve().parents[2]/'static/pianist'; OUT.mkdir(exist_ok=True); T0=time.time(); WD=__import__('human').W
b=body(); v=b['v']; q=bones(b['rig']); W=merged(b); J,T_=({k:z[k] for k in ('v','f','uv','w','cut','seat')} for z in (np.load(WD/'jacket.npz'),np.load(WD/'trousers.npz'))); parts=[]; K=KEEP.index
lin=lambda a: np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4); srgb=lambda a: np.where(a<.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
def load(f): im=bpy.data.images.load(str(f)); return lin(np.array(im.pixels[:],np.float32).reshape(im.size[1],im.size[0],-1)[...,:3])
def save(n,a,qual=86):
    im=bpy.data.images.new(n,a.shape[1],a.shape[0]); im.pixels=np.dstack([np.clip(srgb(a),0,1),np.ones(a.shape[:2])]).ravel().astype(np.float32); s=bpy.context.scene.render.image_settings; s.file_format='WEBP'; s.color_mode='RGB'; s.quality=qual; im.save_render(str(OUT/(n+'.webp')))
bpy.context.scene.view_settings.view_transform='Standard'; half=lambda a: (lambda a:(a[::2,::2]+a[1::2,::2]+a[::2,1::2]+a[1::2,1::2])/4)(a[:a.shape[0]//2*2,:a.shape[1]//2*2])
def part(n,v,F,uv=None,w=None,bone=None,tag=None,smooth=True): # uv by corner; corners that agree are one vertex
    F=[[int(c) for c in f] for f in F]; tri,cor=[],[]; k=0
    for f in F:
        o=[k+i for i in range(len(f))]; k+=len(f)
        for t in ((0,1,2),(0,2,3)) if len(f)==4 else ((0,1,2),):
            if len({f[i] for i in t})==3: tri.append([f[i] for i in t]); cor.append([o[i] for i in t])
    tri,cor=np.array(tri),np.array(cor); fn=np.cross(v[tri[:,1]]-v[tri[:,0]],v[tri[:,2]]-v[tri[:,0]]); nr=np.zeros_like(v); [np.add.at(nr,tri[:,i],fn) for i in range(3)]; nr/=np.maximum(1e-9,np.linalg.norm(nr,axis=1))[:,None]
    U=np.zeros((k,2)) if uv is None else np.asarray(uv); a=np.concatenate([tri.ravel()[:,None],np.round(U[cor.ravel()]*65535)],1).astype(np.int64); u,inv=np.unique(a,axis=0,return_inverse=True); w=w if w is not None else np.eye(len(KEEP))[[K(bone)]*len(v)]
    parts.append(dict(name=n,v=v[u[:,0]],n=nr[u[:,0]],uv=u[:,1:]/65535,w=w[u[:,0]],tag=(np.zeros((len(v),2)) if tag is None else tag)[u[:,0]],tri=inv.reshape(-1,3),raw=uv is None)); print(n,len(u),len(tri),round(time.time()-T0),'s',flush=True)
hold=lambda x,bone='head': (x+[0,UP,0]-q[bone][0])@q[bone][1].T+q[bone][2] # rides rigidly on a bone
def worn(x): # hair rides on the head, but where it hangs down the neck it goes with the neck
    w=np.zeros((len(x),len(KEEP))); w[:,K('head')]=1; k=sm(1640,1600,x[:,1])*sm(60,20,x[:,2])
    for i in np.where(k>0)[0]: l,_,t,_=skin_.find_nearest(V(x[i])); c=tr[t]; f=1/np.maximum(1.,np.linalg.norm(hb[c]-np.array(l),axis=1)); w[i]=w[i]*(1-k[i])+k[i]*(W[c]*(f/f.sum())[:,None]).sum(0)
    return bend(x+[0,UP,0],w,KEEP,q)
# head and neck
suit=Wear(A/'sys/clothes/male_elegantsuit01'); gone=set(suit.gone); k=[i for i in range(len(b['F'])) if b['G'][i]=='body' and v[b['F'][i]][:,1].min()>1470+UP and np.abs(v[b['F'][i]][:,0]).max()<130 and not all(c in gone for c in b['F'][i])]
F=[b['F'][i] for i in k]; Ft=[b['Ft'][i] for i in k]; tr=np.array([t for f in F for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])]); tu=np.array([t for f in Ft for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])]); E=ears(v); hb=v-[0,UP,0]; tup=[tuple(x) for x in hb]; skull=BVHTree.FromPolygons(tup,[tuple(t) for t in tr.tolist() if not any(c in E for c in t)])
a=load(A/'sys/skins/middleage_caucasian_male/middleage_lightskinned_male_diffuse.png'); uv=b['t'][np.unique(np.array(Ft))]; lo=np.floor(uv.min(0)*1024-2).clip(0).astype(int)*2; hi=np.ceil(uv.max(0)*1024+2).clip(0,1024).astype(int)*2; a=half(a[lo[1]:hi[1],lo[0]:hi[0]]); lo,size=lo/2048,(hi-lo)/2048; pic,on,front=paint(a,lo,size,b|dict(v=hb),tr,b['t'][tu],skull)
flesh=np.median(pic[front],0); pic=pic*np.array([.47,.25,.168])/flesh; wide=on.copy()
for _ in range(6): wide[1:]|=wide[:-1]; wide[:-1]|=wide[1:]; wide[:,1:]|=wide[:,:-1]; wide[:,:-1]|=wide[:,1:]
pic[~wide]=[.47,.25,.168]; save('face',pic); P=bend(v,W,KEEP,q); part('skin',P,F,(b['t'][np.concatenate(Ft)]-lo)/size,W)
top=scalp(skull); skin_=BVHTree.FromPolygons(tup,[tuple(t) for t in tr.tolist()]); hv,hF,huv,he=cap(top); hp_=worn(hv); part('hair',hp_,hF,None,None,'head',np.stack([he,np.zeros(len(he))],1)); o=parts[-1]; near={tuple(np.round(p,3)):i for i,p in enumerate(hp_)}; o['mm']=huv[[near[tuple(np.round(p,3))] for p in o['v']]]; sky=air(BVHTree.FromPolygons(tup,[tuple(t) for t in tr.tolist()]),top); locks=strands(top); locks['P']=worn(locks['P'].reshape(-1,3)).reshape(locks['P'].shape)
(gv,gF),(lv,lF)=glasses(skin_,top); clear=[(V(p)-l).dot(n) for p in gv if abs(p[0])>57 for l,n,_,_ in [skin_.find_nearest(V(p))]]; print('glasses clear of his temples by',round(min(clear),1)); assert min(clear)>.3 # they rest on his ears
part('horn',hold(gv),gF,None,None,'head'); part('lens',hold(lv),lF,None,None,'head'); cv,cF,ct,cz=cigarette(); part('cigarette',hold(cv),cF,None,None,'head',np.stack([ct,cz],1))
# the suit: its forearms become the sleeves the hands already wear, so that one can stand in for the other
def fore(s):
    e,w=q['lowerarm01.'+s][2],WRIST[s]; m=np.diag([1.,1,1]) if s=='L' else np.diag([-1.,1,1]); d0=unit(np.array([-.164,-.082,1.])); d=unit(m@(e-w)); x=np.cross(d0,d); c=d0@d; X=np.array([[0,-x[2],x[1]],[x[2],0,-x[0]],[-x[1],x[0],0]]); return m@(np.eye(3)+X+X@X/(1+c))@m,w,m
ridge=lambda x: 1-np.abs(np.sin(x))**.8
def folds(a,z): return 2.1*np.exp(-(((z-78)/40)**2))*ridge(z*.062+.9*np.sin(a+.7)+.5*np.sin(2*a+z*.03))*(.45+.55*np.sin(a*1.5+.4)**2)+4.2*sm(95,210,z)*ridge(z*.031+1.5*np.cos(a-2.1)+.35*np.sin(3*a))+.9*np.sin(2*a+z*.045)*sm(34,60,z)+.5*np.sin(5*a-z*.07)*sm(40,90,z)
jv,jw,jf,ju=J['v'].copy(),J['w'],J['f'],J['uv']; tex=load(A/'sys/clothes/male_elegantsuit01/male_elegantsuit01_diffuse.png'); mid=ju.mean(1); at=tex[np.clip((mid[:,1]*2048).astype(int),0,2047),np.clip((mid[:,0]*2048).astype(int),0,2047)]; white=at.min(1)>.2
cz=jv[jf].mean(1); wrist=np.zeros(len(jf),bool)
for s in 'LR':
    R,w,m=fore(s); lw=jw[:,K('lowerarm01.'+s)]; p=((jv-w)@R)@m; g=lw>.35; cuff=white&(np.linalg.norm(cz-w,axis=1)<140); wrist|=cuff; rim=np.unique(jf[cuff]); z0=np.percentile(p[np.setdiff1d(np.unique(jf[~cuff&g[jf].all(1)]),rim)][:,2],.3); z=np.where(p[:,2]<150,28+(p[:,2]-z0)*(122/(150-z0)),p[:,2]); cx=-1.1-.164*(z-4); cy=-2.6-.082*(z-4)-3; t=((np.maximum(z,28)-28)/240)**.85; ww,hh=39.5+24*t,32.5+24*t; an=np.arctan2((p[:,1]-cy)/hh,(p[:,0]-cx)/ww); f=folds(an,z); k=np.where(g,1-sm(70,150,p[:,2]),0)[:,None]; new=np.stack([cx+np.cos(an)*(ww+f),cy+np.sin(an)*(hh+f),z],1); jv=np.where(g[:,None],((p*(1-k)+new*k)@m)@R.T+w,jv); print(s,'sleeve starts',round(z0))
keep=~wrist; root_=np.arange(len(jv)) # islands: buttons and the like, which the new sleeve would crush flat
for _ in range(400):
    lo_=root_[jf].min(1); new_=root_.copy(); [np.minimum.at(new_,jf[:,i],lo_) for i in range(4)]; new_=new_[new_]
    if (new_==root_).all(): break
    root_=new_
size_=np.bincount(root_,minlength=len(jv)); hems=[]
for s in 'LR':
    R,w,m=fore(s); p=((jv-w)@R)@m; g=jw[:,K('lowerarm01.'+s)]>.35; c=p[jf].mean(1); n_=np.cross(p[jf[:,2]]-p[jf[:,0]],p[jf[:,3]]-p[jf[:,1]])*(1 if s=='L' else -1); out_=c-np.stack([-1.1-.164*(c[:,2]-4),-5.6-.082*(c[:,2]-4),c[:,2]],1); mine=g[jf].all(1); inner=(n_*out_).sum(1); sign=np.sign(np.median(inner[mine])); small=size_[root_[jf[:,0]]]<900; print(s,'inner faces',(mine&(inner*sign<0)&(c[:,2]<130)).sum(),'small',(mine&small).sum(),np.unique(size_[root_[jf[mine][:,0]]])[:12])
    mu=ju.mean(1); knob=((mu[:,0]>.88)&(mu[:,0]<.935)&(mu[:,1]>.6)&(mu[:,1]<.77))|((mu[:,0]>.115)&(mu[:,0]<.335)&(mu[:,1]>.885)); print('knobs',(mine&knob).sum())
    keep&=~(mine&((c[:,2]<42)|small|knob|((inner*sign<0)&(c[:,2]<130))))
    M=96; an=np.arange(M)/M*2*np.pi; ring=lambda z,ww,hh,ff=0.: np.stack([-1.1-.164*(z-4)+np.cos(an)*(ww+ff),-2.6-.082*(z-4)-3+np.sin(an)*(hh+ff),np.full(M,z)],1); w0,h0=39.6,32.6; V_=[ring(z,w0-d,h0-d) for z,d in((57,2),(40,2),(28.7,2),(27.7,1.5),(27.5,.8),(27.8,.2),(28.8,0))]+[ring(z,w0+.1+24*((z-28)/240)**.85,h0+.1+24*((z-28)/240)**.85,folds(an,z)) for z in np.arange(30,47,2.)]
    hv=(np.concatenate(V_)@m)@R.T+w; hF=[[i*M+k_,i*M+(k_+1)%M,(i+1)*M+(k_+1)%M,(i+1)*M+k_] for i in range(len(V_)-1) for k_ in range(M)]; hems.append((hv,np.array(hF)[:,::-1] if s=='R' else np.array(hF),s))
CREAM,SHIRT=np.array([.6,.53,.41]),np.array([.5,.465,.4]) # as in src/scene/sleeve.ts
def front_(): # the shoulder of the coat's front reaches into the corner of the pattern where the shirt lies: which points are the coat's
    u=J['uv']; _,at=np.unique(np.round(u.reshape(-1,2)*4096).astype(int),axis=0,return_inverse=True); at=at.reshape(-1,4); root=np.arange(at.max()+1)
    while True:
        lo=root[at].min(1); new=root.copy(); [np.minimum.at(new,at[:,i],lo) for i in range(4)]; new=new[new]
        if (new==root).all(): break
        root=new
    piece=root[at[:,0]]; low=np.full(len(root),9.); np.minimum.at(low,piece,u[...,1].min(1)); H=tex.shape[0]; on=np.zeros((H,H),bool); in_=(low[piece]<.78)&(u[...,1].max(1)>.78)&(u[...,0].max(1)>.33)&(u[...,0].min(1)<.51); print('coat in the shirt\'s corner',in_.sum())
    for q in u[in_]*H:
        for t in(q[[0,1,2]],q[[0,2,3]]):
            x0,y0=np.floor(t.min(0)-3).astype(int); x1,y1=np.ceil(t.max(0)+3).astype(int); X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); e=[(b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0]) for a,b in((t[0],t[1]),(t[1],t[2]),(t[2],t[0]))]; L=[np.hypot(*(b-a))*3 for a,b in((t[0],t[1]),(t[1],t[2]),(t[2],t[0]))]; k=np.sign(sum(e).mean()) or 1; w=np.all([k*e_>-l for e_,l in zip(e,L)],0); on[np.clip(Y[w].astype(int),0,H-1),np.clip(X[w].astype(int),0,H-1)]=True
    return on
H_=tex.shape[0]; yy,xx=np.mgrid[0:H_,0:H_]/H_; neckwear=(xx>.34)&(xx<.5)&(yy>.8)&~front_(); dark=tex.min(-1)<.12; tone=np.median(tex[dark&(tex.max(-1)<.06)],0); tie=(tex[...,2]>tex[...,0]*1.25)&~dark; lum=tex.mean(-1); white_=np.median(lum[neckwear&~dark&~tie])
cloth=np.where((neckwear|tie)[...,None],SHIRT*np.where(dark|tie,.96,np.clip(lum/white_,.55,1.1))[...,None],np.where(dark[...,None],CREAM*(np.clip(tex/tone,.2,1.6).mean(-1)**.35)[...,None],tex)); yy=1-yy # the pattern pieces, seen from above
def seam(x0,y0,x1,y1,deep=.5,w=.0011): # only where it runs
    d=np.array([x1-x0,y1-y0]); L=np.hypot(*d); e=9*w; c0,c1=(int(np.clip(k,0,H_)) for k in((min(x0,x1)-e)*H_,(max(x0,x1)+e)*H_+1)); r1,r0=(int(np.clip(k,0,H_)) for k in((1-min(y0,y1)+e)*H_+1,(1-max(y0,y1)-e)*H_)); at=np.s_[r0:r1,c0:c1]; X,Y_=xx[at],yy[at]
    t=np.clip(((X-x0)*d[0]+(Y_-y0)*d[1])/L**2,0,1); a=np.hypot(X-x0-t*d[0],Y_-y0-t*d[1]); side=((X-x0)*d[1]-(Y_-y0)*d[0])/L; cloth[at]*=(1-.7*deep*np.exp(-(a/w)**2)+.08*np.exp(-((a-w*2.4)/w)**2)*(side>0))[...,None]
seam(.1625,.118,.1625,.40,.36)
seam(.612,.222,.652,.214,.5)
# the pockets low on the front, drawn where the coat was cut: a deep flap with a button
cut_=J['cut']; q4=J['f']; t3=np.concatenate([q4[:,[0,1,2]],q4[:,[0,2,3]]]); u3=np.concatenate([J['uv'][:,[0,1,2]],J['uv'][:,[0,2,3]]]); shell=BVHTree.FromPolygons([tuple(x) for x in cut_],[tuple(int(c) for c in t) for t in t3]); zmid=cut_[(np.abs(cut_[:,1]-1080)<30)&(np.abs(cut_[:,0])<220)][:,2].mean()
def U(p): # where on the pattern a place on the coat is, rows from the top
    l,_,i,_=shell.ray_cast(V((np.sign(p[0])*400,p[1],p[2])),V((-np.sign(p[0]),0,0)),400); t=t3[i]; A_=np.stack([cut_[t[1]]-cut_[t[0]],cut_[t[2]]-cut_[t[0]]],1); st=np.linalg.lstsq(A_,np.array(l)-cut_[t[0]],rcond=None)[0]; u=u3[i][0]+(u3[i][1]-u3[i][0])*st[0]+(u3[i][2]-u3[i][0])*st[1]; return np.array([u[0],1-u[1]])
FLAP=(zmid-34,zmid+104,1024.,958.) # back, front, top and bottom
cloth[:24,:24]=[.042,.03,.02] # horn, for the buttons
def pressed_(s): # the cloth under a pocket is double and hangs flat: the folds that ran through it are smoothed to the curve it has on the whole
    zb,zf,yt,yl=FLAP; c=cut_; w=sm(60,95,c[:,0]*s)*sm(zb-70,zb-14,c[:,2])*sm(zf+135,zf+62,c[:,2])*sm(yl-50,yl-12,c[:,1])*sm(yt+56,yt+18,c[:,1])*sm(.2,.04,J['w'][:,[K(a+e) for a in('upperarm01','lowerarm01') for e in('.L','.R')]].sum(1)); near=np.where(w>0)[0]; a=(c[near,2]-zb)/(zf-zb)*2-1; h=(yt-c[near,1])/(yt-yl)*2-1; B_=np.stack([np.ones_like(a),a,h,a*h,a*a,h*h,a**3,a*a*h,a*h*h,h**3],1)
    for G_ in ('v',): ww=(.15+w[near])[:,None]; fit=B_@np.linalg.lstsq(B_*ww,J['v'][near]*ww,rcond=None)[0]; print('pocket',s,len(near),'smoothed by',np.linalg.norm(fit-J['v'][near],axis=1).max().round(1)); J['v'][near]+=(fit-J['v'][near])*w[near,None]; jv[near]+=(fit-jv[near])*w[near,None]
    F=jf[(jf.max(1)<len(w))]; F=F[(w[F]>0).any(1)]; E=np.unique(np.sort(np.concatenate([F[:,[i,(i+1)%4]] for i in range(4)]),1),axis=0); E=E[E[:,0]!=E[:,1]]; deg=np.maximum(1,np.bincount(E.ravel(),minlength=len(w)))[:,None]; rim=np.setdiff1d(E,np.where(w>0)[0])
    for turn in range(8): # a fold only half smoothed lies doubled: there the cloth is pulled even until no face looks inwards
        a=np.cross(jv[F[:,2]]-jv[F[:,0]],jv[F[:,3]]-jv[F[:,1]]); a/=np.maximum(1e-9,np.linalg.norm(a,axis=1))[:,None]; k=np.zeros((len(w),3)); [np.add.at(k,F[:,i],a) for i in range(4)]
        for _ in range(6): q_=k.copy(); np.add.at(q_,E[:,0],k[E[:,1]]); np.add.at(q_,E[:,1],k[E[:,0]]); k=q_/np.maximum(1e-9,np.linalg.norm(q_,axis=1))[:,None]
        bad=(a*k[F].mean(1)).sum(1)<.25; print('doubled',bad.sum())
        if not bad.any(): break
        on=np.zeros(len(w)); on[F[bad]]=1
        for _ in range(2): on[F[on[F].any(1)]]=1
        on[rim]=0
        for _ in range(12): m=np.zeros_like(jv[:len(w)]); np.add.at(m,E[:,0],jv[E[:,1]]); np.add.at(m,E[:,1],jv[E[:,0]]); jv[:len(w)]+=(m/deg-jv[:len(w)])*(.6*on[:,None])
    J['v'][near]=np.where(w[near,None]>0,jv[near],J['v'][near])
def flap(s): # a stiff double piece of cloth of its own, sewn on along the top, a line of stitches round it and a button on it
    zb,zf,yt,yl=FLAP; W_,H_f=zf-zb,yt-yl; side=[0,1.2,4.6,5.7,6.8,9.]; uu=np.array(side+list(np.linspace(14,W_-14,25))+[W_-x for x in side[::-1]]); vv=np.array(side+list(np.linspace(13,H_f-13,9))+[H_f-x for x in side[::-1]]); X,Y_=np.meshgrid(uu,vv,indexing='ij')
    down=Y_/H_f; dip=6*np.sin(np.pi*X/W_)*down; cx=np.minimum(X,W_-X); cy=H_f-Y_; R_=13.; k=(cx<R_)&(cy<R_); d=np.hypot(R_-cx,R_-cy); sq=np.where(k,np.maximum(R_-cx,R_-cy)/np.maximum(1e-6,d),1.); nx=np.where(k,R_-(R_-cx)*sq,cx); ny=np.where(k,R_-(R_-cy)*sq,cy); X2=np.where(X<W_/2,nx,W_-nx); Y2=H_f-ny+dip # the lower corners are round
    t3v=J['v'][t3]; P=np.empty(X.shape+(3,)); Wt=np.empty(X.shape+(len(KEEP),))
    for i in np.ndindex(X.shape):
        l,_,t,_=shell.ray_cast(V((s*400,yt-Y2[i],zb+X2[i])),V((-s,0,0)),400); c=t3[t]; A_=np.stack([cut_[c[1]]-cut_[c[0]],cut_[c[2]]-cut_[c[0]]],1); st=np.linalg.lstsq(A_,np.array(l)-cut_[c[0]],rcond=None)[0]; b_=np.array([1-st.sum(),*st]); P[i]=b_@t3v[t]; Wt[i]=b_@J['w'][c]
    # it bends less than the cloth it lies on: the best smooth surface through those points, in the flap's own millimetres
    a,c=X2/W_*2-1,Y2/H_f*2-1; B_=np.stack([np.ones_like(a),a,c,a*c,a*a,c*c,a**3,a*a*c],-1).reshape(-1,8); fit=lambda Q: (B_@np.linalg.lstsq(B_,Q.reshape(-1,Q.shape[-1]),rcond=None)[0]).reshape(Q.shape); S=fit(P); Wt=np.clip(fit(Wt),0,None); Wt/=Wt.sum(-1,keepdims=True)
    n=np.cross(np.gradient(S,axis=0),np.gradient(S,axis=1)); n/=np.linalg.norm(n,axis=-1,keepdims=True); n*=np.sign((n[...,0]*S[...,0]).mean()); body_=[tuple(int(c) for c in t) for t in t3 if J['w'][t][:,[K(a+e) for a in('upperarm01','lowerarm01') for e in('.L','.R')]].sum(1).max()<.05]; coat_=BVHTree.FromPolygons([tuple(x) for x in J['v']],body_); hgt=np.zeros(X.shape)
    for i in np.ndindex(X.shape): h=coat_.ray_cast(V(S[i]+n[i]*8),V(-n[i]),46); hgt[i]=8-h[3] if h[0] is not None else 0 # a fold higher than this hangs over it
    print('flap',s,'coat under it',hgt.min().round(1),hgt.max().round(1)); up=np.stack([np.roll(np.pad(hgt,3,'edge'),(a_,c_),(0,1))[3:-3,3:-3] for a_ in range(-3,4) for c_ in range(-2,3)]).max(0)
    for _ in range(14): q_=np.pad(up,1,'edge'); up=np.maximum(hgt,(q_[:-2,1:-1]+q_[2:,1:-1]+q_[1:-1,:-2]+q_[1:-1,2:])/4)
    edge=np.minimum(np.minimum(X,W_-X),np.minimum(Y_,H_f-Y_)); lift=3.4+1.2*sm(8,30,edge)-2.*np.exp(-((edge-5.7)/.8)**2)-1.6*sm(1.2,0,edge); top_=S+n*(up+lift)[...,None]
    a_,c_=X.shape; ix=np.arange(a_*c_).reshape(a_,c_); F_=np.stack([ix[:-1,:-1],ix[1:,:-1],ix[1:,1:],ix[:-1,1:]],-1).reshape(-1,4); rim=np.concatenate([ix[:-1,0],ix[-1,:-1],ix[:0:-1,-1],ix[0,:0:-1]]); L=len(rim); under=(S+n*(np.minimum(hgt,up)-3)[...,None]).reshape(-1,3)[rim]; v_=np.concatenate([top_.reshape(-1,3),under]); o_=a_*c_; F_=np.concatenate([F_,[[rim[i],o_+i,o_+(i+1)%L,rim[(i+1)%L]] for i in range(L)]])
    t_=np.stack([wave(X2/1500,.065,.135),wave(Y2/1100,.701,.729)],-1).reshape(-1,2); T_u=np.concatenate([t_,t_[rim]]); w_=Wt.reshape(-1,len(KEEP)); w_=np.concatenate([w_,w_[rim]]); turn=lambda v_,F_: F_ if np.einsum('ij,j->',np.cross(v_[F_[:,1]]-v_[F_[:,0]],v_[F_[:,2]]-v_[F_[:,0]])[:200],n.mean((0,1)))>0 else F_[:,::-1]
    F_=turn(v_,F_); i=(a_//2,int(np.argmin(np.abs(vv-(H_f-19))))); e1=unit(np.gradient(S,axis=0)[i]); e2=np.cross(n[i],e1); at_=top_[i]-n[i]*.6; pr=[(0,3.4),(1.2,3.1),(2.1,3.2),(5.6,2.9),(6.6,3.6),(8.4,3.9),(9.6,3.1),(9.9,1.6),(9.6,0)]; m=28; an=np.arange(m)/m*2*np.pi; bv_=np.concatenate([at_+np.outer(np.cos(an)*max(r0,.01),e1)+np.outer(np.sin(an)*max(r0,.01),e2)+n[i]*z0 for r0,z0 in pr]); bF_=np.array([[k*m+j,k*m+(j+1)%m,(k+1)*m+(j+1)%m,(k+1)*m+j] for k in range(len(pr)-1) for j in range(m)]); bF_=turn(bv_,bF_)
    return [(v_,F_,T_u[F_],w_),(bv_,bF_,np.full((len(bF_),4,2),.004)+0.,np.tile(Wt[i],(len(bv_),1)))]
save('suit',half(cloth),86)
jf,ju=jf[keep],ju[keep]
for hv,hF,s in hems: jf=np.concatenate([jf,hF+len(jv)]); ju=np.concatenate([ju,np.tile([.08,.72],(len(hF),4,1))+np.stack([hv[hF][...,0],hv[hF][...,1]],-1)*2e-4]); jv=np.concatenate([jv,hv]); jw=np.concatenate([jw,np.eye(len(KEEP))[[K('lowerarm01.'+s)]*len(hv)]])
# the coat under its collar is left out as well, but for a margin: two cloths that close show through each other
CN,CM=121,24; c0_=len(cut_)-CN*CM; is_sheet=lambda: (jf.min(1)>=c0_)&(jf.max(1)<c0_+CN*CM); ce=is_sheet(); sheet_=BVHTree.FromPolygons([tuple(x) for x in jv],[tuple(int(c) for c in f) for f in jf[ce]]); cn_=np.zeros_like(jv); fn_=np.cross(jv[jf[:,2]]-jv[jf[:,0]],jv[jf[:,3]]-jv[jf[:,1]]); [np.add.at(cn_,jf[:,i],fn_) for i in range(4)]; cn_/=np.maximum(1e-9,np.linalg.norm(cn_,axis=1))[:,None]; hid=np.zeros(len(jv),bool)
for i in np.where(jv[:c0_,1]>jv[c0_:c0_+CN*CM,1].min()-5)[0]: h=sheet_.ray_cast(V(jv[i]-cn_[i]*7),V(cn_[i]),26); hid[i]=h[0] is not None
out_=~hid
for _ in range(2): m_=out_[jf].any(1)&~ce; out_[jf[m_].ravel()]=True
P_=jv[c0_:c0_+CN*CM].reshape(CN,CM,3).copy(); n_c=np.cross(np.gradient(P_[:,8:21],axis=0),np.gradient(P_[:,8:21],axis=1)); n_c/=np.maximum(1e-9,np.linalg.norm(n_c,axis=-1,keepdims=True)); mid_=P_[:,8:21].mean((0,1)); n_c*=np.sign(((P_[:,8:21]-mid_)*n_c).sum(-1).mean()); P_[:,21]=P_[:,20]-n_c[:,12]*2; P_[:,22]=P_[:,19]-n_c[:,11]*3; P_[:,23]=P_[:,17]-n_c[:,9]*3; jv[c0_:c0_+CN*CM]=P_.reshape(-1,3) # its hem turns under, not through
fall_=BVHTree.FromPolygons([tuple(x) for x in P_[:,8:21].reshape(-1,3)],[(i*13+j,i*13+j+1,(i+1)*13+j+1,(i+1)*13+j) for i in range(CN-1) for j in range(12)]); near_=__import__('mathutils.kdtree',fromlist=['x']).KDTree(CN*13); [near_.insert(tuple(x),i) for i,x in enumerate(P_[:,8:21].reshape(-1,3))]; near_.balance(); n_f=n_c.reshape(-1,3); low=0
for i in np.where(jv[:c0_,1]>P_[:,8:21,1].min()-5)[0]: # and the coat stays under it
    l,no,_,far=fall_.find_nearest(V(jv[i]),14)
    if l is None: continue
    no=np.array(no); no=no*np.sign(no@n_f[near_.find(l)[1]]); d_=jv[i]-np.array(l); up_=d_@no
    if -3.5<up_ and np.linalg.norm(d_-no*up_)<1: jv[i]-=no*(up_+3.5); low+=1
print('tucked under the collar',low)
gone_=(~out_)[jf].all(1)&~ce; print('coat left out under the collar',gone_.sum()); jf,ju=jf[~gone_],ju[~gone_]
g_=np.arange(CN*CM).reshape(CN,CM); G_c=J['cut'][c0_:].reshape(CN,CM,3); al=np.r_[0,np.cumsum(np.linalg.norm(np.diff(G_c[:,12],axis=0),axis=1))]; dn=np.concatenate([np.zeros((CN,1)),np.cumsum(np.linalg.norm(np.diff(G_c,axis=1),axis=2),1)],1); wave=lambda x,a,b: a+(b-a)*np.abs((x/(b-a)+1)%2-1); turns=lambda x,a,b: (lambda t,m: a+(b-a)*(t-2*np.round(m/2))*np.sign(m-2*np.round(m/2)))(x/(b-a),x.mean(1,keepdims=True)/(b-a)) # there and back over the patch, each face altogether one way
mine_=is_sheet(); ju=ju.copy(); q_=jf[mine_]-c0_; ju[mine_]=np.stack([turns(np.repeat(al[:,None],CM,1).ravel()[q_]/1500,.065,.135),turns(dn.ravel()[q_]/1100,.701,.729)],-1)
sewn=[P_[:,8:].reshape(-1,3)]
for s in(1,-1):
    pressed_(s)
    for fv,fF,fu,fw in flap(s): sewn.append(fv); jf=np.concatenate([jf,fF+len(jv)]); ju=np.concatenate([ju,fu]); jv=np.concatenate([jv,fv]); jw=np.concatenate([jw,fw])
part('jacket',jv,jf,ju.reshape(-1,2),jw)
# the trousers under the coat are left out where nobody can look: when he leans they would come through it
tv,tF=T_['v'],T_['f']; tn=np.zeros_like(tv); fn_=np.cross(tv[tF[:,2]]-tv[tF[:,0]],tv[tF[:,3]]-tv[tF[:,1]]); [np.add.at(tn,tF[:,i],fn_) for i in range(4)]; tn/=np.maximum(1e-9,np.linalg.norm(tn,axis=1))[:,None]; over=BVHTree.FromPolygons([tuple(x) for x in jv],[tuple(int(c) for c in f) for f in jf]); hid=np.zeros(len(tv),bool); cov=np.zeros(len(tv))
for i in np.where(tv[:,2]>620)[0]:
    a=unit(np.cross(tn[i],[0,1,0] if abs(tn[i][1])<.8 else [1,0,0])); c=np.cross(tn[i],a); got_=[(lambda h:h[0] is not None and h[3]<70)(over.ray_cast(V(tv[i]-tn[i]*4),V(unit(tn[i]+(a*np.cos(k)+c*np.sin(k))*t)),90)) for t,k in [(0,0)]+[(.8,k) for k in np.arange(6)*np.pi/3]]; cov[i]=np.mean(got_)*got_[0]; hid[i]=all(got_)
tv-=tn*(11*sm(.35,.85,cov))[:,None] # what is left of them keeps clear of it
for _ in range(2): bare=~hid; m_=bare[tF].any(1); hid[tF[m_].ravel()]=False # up to a margin
gone_=hid[tF].all(1); wu=T_['uv'].mean(1); belt=tex[np.clip((wu[:,1]*2048).astype(int),0,2047),np.clip((wu[:,0]*2048).astype(int),0,2047)]; print('trousers left out',gone_.sum(),'of',len(tF)); hi_=(~gone_)&(belt.min(1)>.03); print('of another colour',hi_.sum(),tv[tF[hi_]].reshape(-1,3).min(0).round() if hi_.any() else '',belt[hi_].mean(0).round(3) if hi_.any() else '',cloth[np.clip((wu[hi_,1]*2048).astype(int),0,2047),np.clip((wu[hi_,0]*2048).astype(int),0,2047)].mean(0).round(3) if hi_.any() else '')
part('trousers',T_['v'],T_['f'][~gone_],T_['uv'][~gone_].reshape(-1,2),T_['w'])
# a wide bow tie of black velvet, under the points of the collar: made where the suit was cut, then carried by the cloth round it
def bow():
    def wing(s): # a pillow, pinched at the knot, with two folds running out of it
        t=np.linspace(0,1,22); a=np.arange(28)/28*2*np.pi; half=9+18*sm(.05,.75,t)-3.5*sm(.86,1,t); deep=6.5+3.5*np.sin(np.pi*np.clip(t*1.05,0,1))-5*sm(.9,1,t); G=[]
        for k,x in enumerate(t): y=np.sign(np.sin(a))*np.abs(np.sin(a))**.8*half[k]; z=np.cos(a)*deep[k]*(1-.35*(1-t[k])*np.exp(-(y/5.5)**2))+1.6*np.sin(y*.42)*(1-t[k])*(np.cos(a)>0); G.append(np.stack([np.full(28,s*(5+61*x)),y-2.5*t[k]**2,z-9*t[k]**2],1))
        return ringed(range(len(t)),lambda i:G[i])
    a=np.arange(24)/24*2*np.pi; knot=ringed(range(9),lambda i:(lambda u:np.stack([np.cos(a)*(10.5-2.2*np.cos(u*np.pi)**4)*1.,np.full(24,u*13.5)+0*a,np.sin(a)*8.5+2],1)*[1,1,1])((i-4)/4*.98)); return join([wing(1),wing(-1),knot])
cut_=J['cut']; mu=np.zeros((len(cut_),2)); mu[J['f'].reshape(-1)]=J['uv'].reshape(-1,2); front=np.where((np.abs(cut_[:,0])<14)&(cut_[:,2]>60)&(cut_[:,1]>1380+UP)&(cut_[:,1]<1520+UP)&(mu[:,0]>.3)&(mu[:,0]<.52)&(mu[:,1]>.78))[0]; print('front of the neck',[(int(y),cut_[front][np.abs(cut_[front,1]-y)<8][:,2].max().round()) for y in range(1390,1530,15) if (np.abs(cut_[front,1]-y-UP*0)<8).any()])
BY=float(__import__('os').environ.get('BOW',1448+UP)); at_=np.array([0,BY,cut_[front][np.abs(cut_[front,1]-BY)<12][:,2].max()+6]); bv,bF=bow(); tip_=rad(-14); bv=bv@np.array([[1,0,0],[0,np.cos(tip_),-np.sin(tip_)],[0,np.sin(tip_),np.cos(tip_)]]).T+at_
m_=np.linalg.norm(cut_-at_,axis=1)<60; c0,c1=cut_[m_].mean(0),J['v'][m_].mean(0); u_,_,vt_=np.linalg.svd((cut_[m_]-c0).T@(J['v'][m_]-c1)); R_=(u_@np.diag([1,1,np.sign(np.linalg.det(u_@vt_))])@vt_); bw=J['w'][m_].mean(0); part('bow',(bv-c0)@R_+c1,bF,None,np.tile(bw/bw.sum(),(len(bv),1)))
sh=Wear(A/'sys/clothes/shoes04'); sv=sh.on(v); sw=sh.weights(W); print('shoes',sv.min(0).round(),sv.max(0).round()); up=sm(105,135,sv[:,1])[:,None] # the sock stays inside the trousers
for s_ in('.L','.R'): r0,r1=b['rig'][0]['foot'+s_][1],b['rig'][0]['lowerleg01'+s_][1]; mine=(sv[:,0]>0)==(s_=='.L'); ax=r0+(r1-r0)*((sv[:,1:2]-r0[1])/(r1[1]-r0[1])); sv=np.where(mine[:,None]&(np.arange(3)!=1),sv+(ax-sv)*.3*up,sv)
k=[i for i,f in enumerate(sh.F) if sv[f][:,1].max()<190]; leather=half(half(load(A/'sys/clothes/shoes04/shoes04_diffuse.png'))); sock=np.zeros(len(sv))
for i in k: c=sh.t[sh.Ft[i]].mean(0)*[leather.shape[1],leather.shape[0]]; sock[sh.F[i]]+=1 if leather[int(c[1])%leather.shape[0],int(c[0])%leather.shape[1]].min()>.12 else -9
print('sock',(sock>0).sum(),sv[sock>0].min(0).round(),sv[sock>0].max(0).round()); part('shoes',bend(sv,sw,KEEP,q),[sh.F[i] for i in k],sh.t[np.concatenate([sh.Ft[i] for i in k])],sw,None,np.stack([sock>0,0*sock],1).astype(float)); white_=sm(.1,.3,leather.min(-1))[...,None]; save('shoes',leather*(1-white_)+.012*white_)
# how much of the room each point sees, past the rest of him, the bench and the keys
seat=float(T_['seat']); o=0; av,at_=[],[]
for p in parts:
    if p['name'] in('lens','cigarette'): continue
    av.append(p['v']); at_.append(p['tri']+o); o+=len(p['v'])
def box(x0,x1,y0,y1,z0,z1):
    global o
    av.append(np.array([[x,y,z] for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)],float)); at_.append(np.array([[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]])+o); o+=8
box(-330,330,seat-50,seat-2,*BENCH); box(-600,600,-30,48,60,554); box(-2000,2000,FLOOR-20,FLOOR,-1500,2500)
tree=BVHTree.FromPolygons([tuple(x) for x in np.concatenate(av)],[tuple(t) for t in np.concatenate(at_).tolist()]); N=40; g=np.arange(N)+.5; th=np.pi*(1+5**.5)*g; ct_=np.sqrt(1-g/N); st=np.sqrt(g/N); H=np.stack([st*np.cos(th),st*np.sin(th),ct_],1)
from mathutils.kdtree import KDTree
sewn_=KDTree(sum(map(len,sewn))); [sewn_.insert(tuple(x),i) for i,x in enumerate(np.concatenate(sewn))]; sewn_.balance()
def seen_(job): # one stretch of one part
    k,i0,i1=job; p=parts[k]; n=p['n'][i0:i1]; v_=p['v'][i0:i1]; t=np.cross(n,np.where(np.abs(n[:,:1])<.7,[[1.,0,0]],[[0,1.,0]])); t/=np.linalg.norm(t,axis=1)[:,None]; bt=np.cross(n,t); ao=np.empty(len(n))
    for i in range(len(n)):
        c=V(v_[i]+n[i]*1.6); by=p['name']=='jacket' and sewn_.find(c)[2]<30; D=H@np.stack([t[i],bt[i],n[i]]); s=0.
        for d in D:
            h=tree.ray_cast(c,V(d),650)
            f_=lambda h: 1. if h[0] is None else min(1.,h[3]/650)**.7*.8
            s+=.25*f_(h)+.75*f_(tree.ray_cast(c+V(d)*(h[3]+4.6),V(d),650)) if by and h[0] is not None and h[3]<20 else f_(h) # what lies flat on the cloth hardly darkens the cloth beside it
        ao[i]=s/N
    return ao
import multiprocessing; jobs=[(k,i,min(i+1500,len(p['v']))) for k,p in enumerate(parts) for i in range(0,len(p['v']),1500)]
with multiprocessing.get_context('fork').Pool(8) as pool: got=pool.map(seen_,jobs,1)
for k,p in enumerate(parts): p['ao']=np.concatenate([g for g,j_ in zip(got,jobs) if j_[0]==k]) if p['name']!='lens' else np.ones(len(p['v'])); print(p['name'],'light',np.percentile(p['ao'],[5,50,95]).round(2),flush=True)
# pack
blob=bytearray(); info=[]
def put(a):
    global blob
    while len(blob)%4: blob+=b'\0'
    s=len(blob); blob+=a.tobytes(); return s
for p in parts:
    n=len(p['v']); w=p['w']; top=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,top,1); ww=np.round(ww/ww.sum(1)[:,None]*255).astype(int); ww[:,0]+=255-ww.sum(1); tag=p['tag']; name=p['name']
    extra=np.clip(np.stack([p['ao']*255,(tag[:,0]*4+40 if name=='hair' else tag[:,0]*60),tag[:,1]*(60 if name=='hair' else 2)+(20 if name=='cigarette' else 0)],1),0,255).round().astype(np.uint8)
    uv=np.round(p['uv']*65535).astype(np.uint16) if p.get('mm') is None else np.round((p['mm']+700)*40).clip(0,65535).astype(np.uint16)
    info.append(dict(name=name,verts=n,index=p['tri'].size,pos=put(np.round(p['v']/.05).astype(np.int16)),nor=put(np.round(p['n']*127).astype(np.int8)),uv=put(uv),tag=put(extra),bone=put(top.astype(np.uint8)),weight=put(ww.astype(np.uint8)),ix=put(p['tri'].ravel().astype(np.uint32 if n>65535 else np.uint16))))
hp=next(p for p in parts if p['name']=='hair'); from mathutils.kdtree import KDTree; kd=KDTree(len(hp['v'])); [kd.insert(tuple(x),i) for i,x in enumerate(hp['v'])]; kd.balance(); lit=np.array([hp['ao'][kd.find(tuple(x))[1]] for x in locks['P'].reshape(-1,3)]); n=len(locks['P'])
locked=dict(count=n,points=SEG,pos=put(np.round(locks['P']/.05).astype(np.int16)),lit=put(np.round(lit*255).astype(np.uint8)),how=put(np.stack([locks['rank']*255,locks['width']*50,locks['long']*2,locks['lock']*255],1).round().clip(0,255).astype(np.uint8)))
r=lambda a: np.round(np.asarray(a,float),3).tolist(); par={'root':-1}|{n:K(m) for n,m in dict(spine05='root',spine04='spine05',spine03='spine04',spine02='spine03',spine01='spine02',neck01='spine01',neck02='neck01',head='neck02').items()}
for s in('.L','.R'): par|={'clavicle'+s:K('spine01'),'upperarm01'+s:K('clavicle'+s),'lowerarm01'+s:K('upperarm01'+s),'upperleg01'+s:K('root'),'lowerleg01'+s:K('upperleg01'+s),'foot'+s:K('lowerleg01'+s)}
m3=np.eye(4); m3[:3,:3]=q['head'][1].T; m3[:3,3]=q['head'][0]-[0,UP,0]-q['head'][1].T@q['head'][2]
json.dump(dict(step=.05,locks=locked,air=AIR|dict(data=put(np.round(sky*2).clip(-127,127).astype(np.int8)),into=r(m3[:3].ravel())),skull=r(hold(C[None])[0]),seat=r(seat),floor=FLOOR,bones=[dict(name=n,parent=par[n],at=r(q[n][2])) for n in KEEP],wrist={s:r(WRIST[s]) for s in 'LR'},pole={s:r(POLE[s]) for s in 'LR'},knee={s:r(KNEE[s]) for s in 'LR'},tip=r(hold((MOUTH+CIG*67)[None])[0]),mouth=r(hold(MOUTH[None])[0]),along=r(q['head'][1]@CIG),face=r(q['head'][1]@np.array([0,0,1.])),parts=info),open(OUT/'man.json','w'),separators=(',',':')); open(OUT/'man.bin','wb').write(blob); print('bytes',len(blob),'tris',sum(p['tri'].shape[0] for p in parts),'and',n*(SEG-1)*2,round(time.time()-T0),'s')
