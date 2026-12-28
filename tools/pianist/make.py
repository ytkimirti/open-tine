"""Everything together, bent over the keys, with the shade it casts on itself, written for src/scene/pianist.ts. Run tailor.py first. blender -b -P make.py"""
import bpy, sys, json, time; from pathlib import Path; sys.path.insert(0,str(Path(__file__).parent)); from cloth import *; from head import *
OUT=Path(__file__).resolve().parents[2]/'static/pianist'; OUT.mkdir(exist_ok=True); T0=time.time(); WD=__import__('human').W
b=body(); v=b['v']; q=bones(b['rig']); W=merged(b); J,T_=np.load(WD/'jacket.npz'),np.load(WD/'trousers.npz'); parts=[]; K=KEEP.index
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
# head and neck
suit=Wear(A/'sys/clothes/male_elegantsuit01'); gone=set(suit.gone); k=[i for i in range(len(b['F'])) if b['G'][i]=='body' and v[b['F'][i]][:,1].min()>1470+UP and np.abs(v[b['F'][i]][:,0]).max()<130 and not all(c in gone for c in b['F'][i])]
F=[b['F'][i] for i in k]; Ft=[b['Ft'][i] for i in k]; tr=np.array([t for f in F for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])]); tu=np.array([t for f in Ft for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])]); E=ears(v); hb=v-[0,UP,0]; tup=[tuple(x) for x in hb]; skull=BVHTree.FromPolygons(tup,[tuple(t) for t in tr.tolist() if not any(c in E for c in t)])
a=load(A/'sys/skins/young_caucasian_male/young_lightskinned_male_diffuse.png'); uv=b['t'][np.unique(np.array(Ft))]; lo=np.floor(uv.min(0)*1024-2).clip(0).astype(int)*2; hi=np.ceil(uv.max(0)*1024+2).clip(0,1024).astype(int)*2; a=half(a[lo[1]:hi[1],lo[0]:hi[0]]); lo,size=lo/2048,(hi-lo)/2048; pic,on,front=paint(a,lo,size,b|dict(v=hb),tr,b['t'][tu],skull)
flesh=np.median(pic[front],0); pic=pic*np.array([.47,.25,.168])/flesh; wide=on.copy()
for _ in range(6): wide[1:]|=wide[:-1]; wide[:-1]|=wide[1:]; wide[:,1:]|=wide[:,:-1]; wide[:,:-1]|=wide[:,1:]
pic[~wide]=[.47,.25,.168]; save('face',pic); P=bend(v,W,KEEP,q); part('skin',P,F,(b['t'][np.concatenate(Ft)]-lo)/size,W)
top=scalp(skull); hv,hF,huv,he=cap(top); part('hair',hold(hv),hF,None,None,'head',np.stack([he,np.zeros(len(he))],1)); o=parts[-1]; near={tuple(np.round(p,3)):i for i,p in enumerate(hold(hv))}; o['mm']=huv[[near[tuple(np.round(p,3))] for p in o['v']]]; sky=air(BVHTree.FromPolygons(tup,[tuple(t) for t in tr.tolist()]),top); locks=strands(top); locks['P']=hold(locks['P'].reshape(-1,3)).reshape(locks['P'].shape)
skin_=BVHTree.FromPolygons(tup,[tuple(t) for t in tr.tolist()]); (gv,gF),(lv,lF)=glasses(skin_,top); clear=[(V(p)-l).dot(n) for p in gv if abs(p[0])>57 for l,n,_,_ in [skin_.find_nearest(V(p))]]; print('glasses clear of his temples by',round(min(clear),1)); assert min(clear)>1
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
H_=tex.shape[0]; yy,xx=np.mgrid[0:H_,0:H_]/H_; neckwear=(xx>.34)&(xx<.5)&(yy>.8); dark=tex.min(-1)<.12; tone=np.median(tex[dark&(tex.max(-1)<.06)],0); tie=(tex[...,2]>tex[...,0]*1.25)&~dark; lum=tex.mean(-1); white_=np.median(lum[neckwear&~dark&~tie])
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
FLAP=(zmid-34,zmid+104,1040.,976.) # back, front, top and bottom
for s in(1,-1):
    zb,zf,yt,yl=FLAP; line=lambda a,b_,n=9:[U(np.array([s*1.,a[0]+(b_[0]-a[0])*k,a[1]+(b_[1]-a[1])*k])) for k in np.linspace(0,1,n)]
    for a,b_,deep,w in (((yt,zb),(yt,zf),.75,.0012),((yt,zb),(yl,zb),.6,.0011),((yt,zf),(yl,zf),.6,.0011),((yl,zb),(yl-9,(zb+zf)/2),1.15,.0016),((yl-9,(zb+zf)/2),(yl,zf),1.15,.0016)):
        L_=line(a,b_); [seam(*L_[i],*L_[i+1],deep,w) for i in range(len(L_)-1) if np.abs(L_[i+1]-L_[i]).max()<.03] # not from one piece of the pattern to another
    m_=U(np.array([s*1.,yl+18,(zb+zf)/2])); G_=np.stack([(U(np.array([s*1.,yl+18,(zb+zf)/2+8]))-m_)/8,(U(np.array([s*1.,yl+26,(zb+zf)/2]))-m_)/8],1); q_=np.einsum('ij,...j->...i',np.linalg.inv(G_),np.stack([xx-m_[0],yy-m_[1]],-1)); r_=np.linalg.norm(q_,axis=-1); cloth=np.where((r_<9.5)[...,None],np.array([.05,.035,.022])*(1+.9*np.exp(-((r_-7.6)/1.2)**2))[...,None],cloth); cloth=cloth*(1-.4*np.exp(-((r_-10.4)/1.8)**2)*(r_>9.5))[...,None] # millimetres on the cloth
save('suit',half(cloth),86)
jf,ju=jf[keep],ju[keep]
for hv,hF,s in hems: jf=np.concatenate([jf,hF+len(jv)]); ju=np.concatenate([ju,np.tile([.08,.72],(len(hF),4,1))+np.stack([hv[hF][...,0],hv[hF][...,1]],-1)*2e-4]); jv=np.concatenate([jv,hv]); jw=np.concatenate([jw,np.eye(len(KEEP))[[K('lowerarm01.'+s)]*len(hv)]])
part('jacket',jv,jf,ju.reshape(-1,2),jw); part('trousers',T_['v'],T_['f'],T_['uv'].reshape(-1,2),T_['w'])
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
k=[i for i,f in enumerate(sh.F) if sv[f][:,1].max()<190]; part('shoes',bend(sv,sw,KEEP,q),[sh.F[i] for i in k],sh.t[np.concatenate([sh.Ft[i] for i in k])],sw); leather=half(half(load(A/'sys/clothes/shoes04/shoes04_diffuse.png'))); white_=sm(.1,.3,leather.min(-1))[...,None]; save('shoes',leather*(1-white_)+.012*white_)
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
def seen_(job): # one stretch of one part
    k,i0,i1=job; p=parts[k]; n=p['n'][i0:i1]; v_=p['v'][i0:i1]; t=np.cross(n,np.where(np.abs(n[:,:1])<.7,[[1.,0,0]],[[0,1.,0]])); t/=np.linalg.norm(t,axis=1)[:,None]; bt=np.cross(n,t); ao=np.empty(len(n))
    for i in range(len(n)):
        c=V(v_[i]+n[i]*1.6); D=H@np.stack([t[i],bt[i],n[i]]); s=0.
        for d in D:
            h=tree.ray_cast(c,V(d),650); s+=1. if h[0] is None else min(1.,h[3]/650)**.7*.8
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
locked=dict(count=n,points=SEG,pos=put(np.round(locks['P']/.05).astype(np.int16)),lit=put(np.round(lit*255).astype(np.uint8)),how=put(np.stack([locks['rank']*255,locks['width']*50,locks['long']*2],1).round().clip(0,255).astype(np.uint8)))
r=lambda a: np.round(np.asarray(a,float),3).tolist(); par={'root':-1}|{n:K(m) for n,m in dict(spine05='root',spine04='spine05',spine03='spine04',spine02='spine03',spine01='spine02',neck01='spine01',neck02='neck01',head='neck02').items()}
for s in('.L','.R'): par|={'clavicle'+s:K('spine01'),'upperarm01'+s:K('clavicle'+s),'lowerarm01'+s:K('upperarm01'+s),'upperleg01'+s:K('root'),'lowerleg01'+s:K('upperleg01'+s),'foot'+s:K('lowerleg01'+s)}
m3=np.eye(4); m3[:3,:3]=q['head'][1].T; m3[:3,3]=q['head'][0]-[0,UP,0]-q['head'][1].T@q['head'][2]
json.dump(dict(step=.05,locks=locked,air=AIR|dict(data=put(np.round(sky*2).clip(-127,127).astype(np.int8)),into=r(m3[:3].ravel())),skull=r(hold(C[None])[0]),seat=r(seat),floor=FLOOR,bones=[dict(name=n,parent=par[n],at=r(q[n][2])) for n in KEEP],wrist={s:r(WRIST[s]) for s in 'LR'},pole={s:r(POLE[s]) for s in 'LR'},knee={s:r(KNEE[s]) for s in 'LR'},tip=r(hold((MOUTH+CIG*67)[None])[0]),mouth=r(hold(MOUTH[None])[0]),along=r(q['head'][1]@CIG),face=r(q['head'][1]@np.array([0,0,1.])),parts=info),open(OUT/'man.json','w'),separators=(',',':')); open(OUT/'man.bin','wb').write(blob); print('bytes',len(blob),'tris',sum(p['tri'].shape[0] for p in parts),'and',n*(SEG-1)*2,round(time.time()-T0),'s')
