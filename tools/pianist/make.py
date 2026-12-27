"""Everything together, bent over the keys, with the shade it casts on itself, written for src/scene/pianist.ts. Run cloth.py first. blender -b -P make.py"""
import bpy, sys, json, time; from pathlib import Path; sys.path.insert(0,str(Path(__file__).parent)); from cloth import *; from head import *
OUT=Path(__file__).resolve().parents[2]/'static/pianist'; OUT.mkdir(exist_ok=True); T0=time.time(); WD=__import__('human').W
b=body(); v=b['v']; q=bones(b['rig']); W=merged(b); Z=np.load(WD/'suit.npz'); parts=[]; K=KEEP.index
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
hold=lambda x,bone='head': (x-q[bone][0])@q[bone][1].T+q[bone][2] # rides rigidly on a bone
# head and neck
suit=Wear(A/'sys/clothes/male_elegantsuit01'); gone=set(suit.gone); k=[i for i in range(len(b['F'])) if b['G'][i]=='body' and v[b['F'][i]][:,1].min()>1470 and np.abs(v[b['F'][i]][:,0]).max()<130 and not all(c in gone for c in b['F'][i])]
F=[b['F'][i] for i in k]; Ft=[b['Ft'][i] for i in k]; tr=np.array([t for f in F for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])]); tu=np.array([t for f in Ft for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])]); E=ears(v); tup=[tuple(x) for x in v]; skull=BVHTree.FromPolygons(tup,[tuple(t) for t in tr.tolist() if not any(c in E for c in t)])
a=load(A/'sys/skins/young_caucasian_male/young_lightskinned_male_diffuse.png'); uv=b['t'][np.unique(np.array(Ft))]; lo=np.floor(uv.min(0)*1024-2).clip(0).astype(int)*2; hi=np.ceil(uv.max(0)*1024+2).clip(0,1024).astype(int)*2; a=half(a[lo[1]:hi[1],lo[0]:hi[0]]); lo,size=lo/2048,(hi-lo)/2048; pic,on,front=paint(a,lo,size,b,tr,b['t'][tu],skull)
flesh=np.median(pic[front],0); pic=pic*np.array([.47,.25,.168])/flesh; wide=on.copy()
for _ in range(6): wide[1:]|=wide[:-1]; wide[:-1]|=wide[1:]; wide[:,1:]|=wide[:,:-1]; wide[:,:-1]|=wide[:,1:]
pic[~wide]=[.47,.25,.168]; save('face',pic); P=bend(v,W,KEEP,q); part('skin',P,F,(b['t'][np.concatenate(Ft)]-lo)/size,W)
top=scalp(skull); hv,hF,huv,he=cap(top); part('hair',hold(hv),hF,None,None,'head',np.stack([he,np.zeros(len(he))],1)); o=parts[-1]; near={tuple(np.round(p,3)):i for i,p in enumerate(hold(hv))}; o['mm']=huv[[near[tuple(np.round(p,3))] for p in o['v']]]; sky=air(BVHTree.FromPolygons(tup,[tuple(t) for t in tr.tolist()]),top); locks=strands(top); locks['P']=hold(locks['P'].reshape(-1,3)).reshape(locks['P'].shape)
(gv,gF),(lv,lF)=glasses(skull); part('horn',hold(gv),gF,None,None,'head'); part('lens',hold(lv),lF,None,None,'head'); cv,cF,ct,cz=cigarette(); part('cigarette',hold(cv),cF,None,None,'head',np.stack([ct,cz],1))
# the suit: its forearms become the sleeves the hands already wear, so that one can stand in for the other
def fore(s):
    e,w=q['lowerarm01.'+s][2],WRIST[s]; m=np.diag([1.,1,1]) if s=='L' else np.diag([-1.,1,1]); d0=unit(np.array([-.164,-.082,1.])); d=unit(m@(e-w)); x=np.cross(d0,d); c=d0@d; X=np.array([[0,-x[2],x[1]],[x[2],0,-x[0]],[-x[1],x[0],0]]); return m@(np.eye(3)+X+X@X/(1+c))@m,w,m
ridge=lambda x: 1-np.abs(np.sin(x))**.8
def folds(a,z): return 2.1*np.exp(-(((z-78)/40)**2))*ridge(z*.062+.9*np.sin(a+.7)+.5*np.sin(2*a+z*.03))*(.45+.55*np.sin(a*1.5+.4)**2)+4.2*sm(95,210,z)*ridge(z*.031+1.5*np.cos(a-2.1)+.35*np.sin(3*a))+.9*np.sin(2*a+z*.045)*sm(34,60,z)+.5*np.sin(5*a-z*.07)*sm(40,90,z)
jv=Z['jacket_v'].copy(); jw=Z['jacket_w']; jf=Z['jacket_f']; ju=Z['jacket_uv']; tex=load(A/'sys/clothes/male_elegantsuit01/male_elegantsuit01_diffuse.png'); mid=ju.mean(1); at=tex[np.clip((mid[:,1]*2048).astype(int),0,2047),np.clip((mid[:,0]*2048).astype(int),0,2047)]; white=at.min(1)>.2
cz=jv[jf].mean(1); wrist=np.zeros(len(jf),bool)
for s in 'LR':
    R,w,m=fore(s); lw=jw[:,K('lowerarm01.'+s)]; p=((jv-w)@R)@m; g=lw>.35; cuff=white&(np.linalg.norm(cz-w,axis=1)<140); wrist|=cuff; rim=np.unique(jf[cuff]); z0=np.percentile(p[np.setdiff1d(np.unique(jf[~cuff&g[jf].all(1)]),rim)][:,2],.3); z=np.where(p[:,2]<150,28+(p[:,2]-z0)*(122/(150-z0)),p[:,2]); cx=-1.1-.164*(z-4); cy=-2.6-.082*(z-4)-3; t=((np.maximum(z,28)-28)/240)**.85; ww,hh=39.5+24*t,32.5+24*t; an=np.arctan2((p[:,1]-cy)/hh,(p[:,0]-cx)/ww); f=folds(an,z); k=np.where(g,1-sm(140,225,p[:,2]),0)[:,None]; new=np.stack([cx+np.cos(an)*(ww+f),cy+np.sin(an)*(hh+f),z],1); jv=np.where(g[:,None],((p*(1-k)+new*k)@m)@R.T+w,jv); print(s,'sleeve starts',round(z0))
keep=~wrist; dark=tex.min(-1)<.12; tone=np.median(tex[dark&(tex.max(-1)<.06)],0); cloth=np.where(dark[...,None],tex/tone*np.array([.0296,.0319,.0409]),tex); tie=(tex[...,2]>tex[...,0]*1.25)&~dark; cloth=np.where(tie[...,None],cloth*.28,cloth); cloth=np.where((~dark&~tie)[...,None],np.minimum(1,cloth*1.15),cloth); H_=cloth.shape[0]; yy,xx=np.mgrid[0:H_,0:H_]/H_; yy=1-yy # the pattern pieces, seen from above
def seam(x0,y0,x1,y1,deep=.5,w=.0011):
    global cloth
    d=np.array([x1-x0,y1-y0]); L=np.hypot(*d); t=np.clip(((xx-x0)*d[0]+(yy-y0)*d[1])/L**2,0,1); a=np.hypot(xx-x0-t*d[0],yy-y0-t*d[1]); side=((xx-x0)*d[1]-(yy-y0)*d[0])/L; cloth=cloth*(1-deep*np.exp(-(a/w)**2)+.16*np.exp(-((a-w*2.4)/w)**2)*(side>0))[...,None]
seam(.1625,.118,.1625,.40,.36)
for a,b_ in ((.418,.497),(.602,.681)): # a flap over each pocket, a welt on the breast
    seam(a,.352,b_,.352,.55); seam(a,.352,a+.001,.379,.45); seam(b_,.352,b_-.001,.379,.45); seam(a+.001,.379,b_-.001,.379,.7,.0014); g=(xx>a)&(xx<b_)&(yy>.379)&(yy<.388); cloth=np.where(g[...,None],cloth*(.72+.28*np.clip((yy-.379)/.009,0,1))[...,None],cloth)
seam(.612,.222,.652,.214,.5)
save('suit',half(cloth),86)
part('jacket',jv,jf[keep],ju[keep].reshape(-1,2),jw); tf=Z['trousers_f']; part('trousers',Z['trousers_v'],tf,Z['trousers_uv'].reshape(-1,2),Z['trousers_w'])
sh=Wear(A/'sys/clothes/shoes04'); part('shoes',bend(sh.on(v),sh.weights(W),KEEP,q),sh.F,sh.t[np.concatenate(sh.Ft)],sh.weights(W)); save('shoes',half(half(load(A/'sys/clothes/shoes04/shoes04_diffuse.png'))))
# how much of the room each point sees, past the rest of him, the bench and the keys
seat=float(Z['seat']); o=0; av,at_=[],[]
for p in parts:
    if p['name'] in('lens','cigarette'): continue
    av.append(p['v']); at_.append(p['tri']+o); o+=len(p['v'])
def box(x0,x1,y0,y1,z0,z1):
    global o
    av.append(np.array([[x,y,z] for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)],float)); at_.append(np.array([[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]])+o); o+=8
box(-330,330,seat-50,seat-2,850,1210); box(-600,600,-30,48,60,554); box(-2000,2000,FLOOR-20,FLOOR,-1500,2500)
tree=BVHTree.FromPolygons([tuple(x) for x in np.concatenate(av)],[tuple(t) for t in np.concatenate(at_).tolist()]); N=40; g=np.arange(N)+.5; th=np.pi*(1+5**.5)*g; ct_=np.sqrt(1-g/N); st=np.sqrt(g/N); H=np.stack([st*np.cos(th),st*np.sin(th),ct_],1)
for p in parts:
    n=p['n']; t=np.cross(n,np.where(np.abs(n[:,:1])<.7,[[1.,0,0]],[[0,1.,0]])); t/=np.linalg.norm(t,axis=1)[:,None]; bt=np.cross(n,t); ao=np.empty(len(n))
    for i in range(len(n)):
        c=V(p['v'][i]+n[i]*1.6); D=H@np.stack([t[i],bt[i],n[i]]); s=0.
        for d in D:
            h=tree.ray_cast(c,V(d),650); s+=1. if h[0] is None else min(1.,h[3]/650)**.7*.8
        ao[i]=s/N
    if p['name']=='lens': ao[:]=1
    p['ao']=ao; print(p['name'],'light',np.percentile(ao,[5,50,95]).round(2),round(time.time()-T0),'s',flush=True)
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
m3=np.eye(4); m3[:3,:3]=q['head'][1].T; m3[:3,3]=q['head'][0]-q['head'][1].T@q['head'][2]
json.dump(dict(step=.05,locks=locked,air=AIR|dict(data=put(np.round(sky*2).clip(-127,127).astype(np.int8)),into=r(m3[:3].ravel())),skull=r(hold(C[None])[0]),seat=r(seat),floor=FLOOR,bones=[dict(name=n,parent=par[n],at=r(q[n][2])) for n in KEEP],wrist={s:r(WRIST[s]) for s in 'LR'},pole={s:r(POLE[s]) for s in 'LR'},knee={s:r(KNEE[s]) for s in 'LR'},tip=r(hold((MOUTH+CIG*67)[None])[0]),mouth=r(hold(MOUTH[None])[0]),along=r(q['head'][1]@CIG),face=r(q['head'][1]@np.array([0,0,1.])),parts=info),open(OUT/'man.json','w'),separators=(',',':')); open(OUT/'man.bin','wb').write(blob); print('bytes',len(blob),'tris',sum(p['tri'].shape[0] for p in parts),'and',n*(SEG-1)*2,round(time.time()-T0),'s')
