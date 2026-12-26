# Turns the rigged scan into the hand the solver and the app share: millimetres, palm down, fingers towards the fallboard (-z), up = y.
# It is a left hand (thumb at +x); the right one is its mirror image.
import numpy as np, json, struct
MM=110.0; F=['thumb','index','middle','ring','little']
S=json.load(open('src/skel.json')); J={k:np.array(v) for k,v in S['joints'].items()}; W=np.array(S['wrist']); A=np.array(S['arm']); D=np.load('src/rig.npz',allow_pickle=True)
fwd=(J['index'][0]+J['middle'][0]+J['ring'][0]+J['little'][0])/4-W; fwd/=np.linalg.norm(fwd); lat=J['index'][0]-J['little'][0]; lat-=fwd*(lat@fwd); lat/=np.linalg.norm(lat); up=np.cross(-fwd,lat) # x cross y = z -> y = z cross x with z=-fwd
R0=np.stack([lat,up,-fwd]); can=lambda p:(np.asarray(p)-W)@R0.T*MM
j={k:can(v) for k,v in J.items()}; arm=can(A); v=can(D['v']); n=D['n']@R0.T; names=[str(x) for x in D['names']]; w=D['w']; w/=w.sum(1,keepdims=True)
nail=np.array([.12,-1,0])@R0.T; unit=lambda a:a/np.linalg.norm(a); orth=lambda a,b:unit(a-b*(a@b))
hinge={}; X=np.array([1.,0,0]); Yv=np.array([0,1.,0])
bones=[] # name, parent, pivot, axes [(axis, dof, gain)]
dof=['cup']; add=lambda *a: bones.append(a); add('hand',-1,[0,0,0],[])
idx=lambda m:[b[0] for b in bones].index(m)
rest={}
for f in F:
    p=j[f]; d=[unit(p[i+1]-p[i]) for i in range(3)]
    if f=='thumb':
        a1=orth(-Yv,d[0]); a2=unit(np.cross(d[0],a1)); a2=-a2 if np.cross(a2,d[0])[1]>0 else a2 # a1 swings it out from the palm, a2 lowers it
        a1=-a1 if np.cross(a1,d[0])[0]<0 else a1; tw=d[0]
        dof+=['thumb_out','thumb_down','thumb_mcp','thumb_ip']; add('thumb0','hand',p[0],[(a1,'thumb_out',1),(a2,'thumb_down',1),(tw,'thumb_down',0.35)])
        for i,q in ((1,'thumb_mcp'),(2,'thumb_ip')): h=unit(np.cross(d[i],nail)); h=-h if np.cross(h,d[i])@nail>0 else h; add(f'thumb{i}',f'thumb{i-1}',p[i],[(h,q,1)])
        rest['thumb_ip']=np.degrees(np.arccos(d[1]@d[2])); rest['thumb_mcp']=np.degrees(np.arccos(d[0]@d[1])); continue
    m=unit(p[0]); h0=-orth(X,d[0]); cup={'ring':0.5,'little':1.0}.get(f,0)
    add('palm_'+f,'hand',(p[0]*.12),[(-orth(X,m),'cup',cup)] if cup else [])
    dof+=[f+'_out',f+'_mcp',f+'_pip',f+'_dip']; add(f+'0','palm_'+f,p[0],[(-orth(Yv,d[0]),f+'_out',1),(h0,f+'_mcp',1)])
    add(f+'1',f+'0',p[1],[(-orth(X,d[1]),f+'_pip',1)]); add(f+'2',f+'1',p[2],[(-orth(X,d[2]),f+'_dip',1)])
    sag=lambda a,b: np.degrees(np.arcsin(np.clip(np.cross(a,b)@-X/np.linalg.norm(np.cross([0,*a[1:]],X))/np.linalg.norm(np.cross([0,*b[1:]],X)),-1,1)))
    rest[f+'_mcp'],rest[f+'_pip'],rest[f+'_dip']=sag(m,d[0]),sag(d[0],d[1]),sag(d[1],d[2]); rest[f+'_out']=float(np.degrees(np.arctan2(d[0][0],-d[0][2])))
# the pad each finger plays with: a ball fitted to the skin under the last joint
own=np.array([np.argmin([min(np.linalg.norm(q-a-np.clip(((q-a)@(b-a))/((b-a)@(b-a)),0,1)*(b-a)) for a,b in zip(j[f],j[f][1:])) for f in F]) for q in v]); balls={}
for k,f in enumerate(F):
    a,b=j[f][2],j[f][3]; d=unit(b-a); L=np.linalg.norm(b-a); s=(v-a)@d; down=(nail*-1 if f=='thumb' else -np.cross(X,d)*-1); down=orth(down,d); down=down if f=='thumb' or down[1]<0 or True else -down
    side=np.einsum('ij,j->i',v-a-s[:,None]*d,down); r=np.linalg.norm(v-a-s[:,None]*d,axis=1); q=v[(own==k)&(s>.45*L)&(side>-.15*r)]
    M=np.c_[2*q,np.ones(len(q))]; c=np.linalg.lstsq(M,(q**2).sum(1),rcond=None)[0]; rad=np.sqrt(c[3]+c[:3]@c[:3]); res=np.linalg.norm(q-c[:3],axis=1)-rad; balls[f]=[*c[:3],rad]; print(f,'ball along',round(float((c[:3]-a)@d/L),2),'r',round(float(rad),1),'fit rms',round(float(res.std()),2),'L',round(float(L),1),'n',len(q))
    for i in range(1,3):
        k2=(own==k)&(np.linalg.norm(v-j[f][i],axis=1)<16); print('   joint r',round(float(np.median(np.linalg.norm(v[k2]-j[f][i],axis=1))),1),end='')
    print()
print('rest',{k:round(float(x)) for k,x in rest.items()}); print('mcp',{f:np.round(j[f][0]).tolist() for f in F},'arm',np.round(arm)); print('tips',{f:np.round(j[f][3]).tolist() for f in F})
json.dump(dict(dof=dof,rest={k:round(float(x),2) for k,x in rest.items()},balls={k:np.round(x,3).tolist() for k,x in balls.items()},tips={f:np.round(j[f][3],3).tolist() for f in F},arm=np.round(arm,2).tolist(),
  bones=[dict(name=b[0],parent=(-1 if b[1]==-1 else idx(b[1])),at=np.round(b[2],3).tolist(),axes=[[*np.round(a,5).tolist(),dof.index(q),g] for a,q,g in b[3]]) for b in bones]),open('hand.json','w'))
np.savez('canon.npz',v=v,n=n,own=own,w=w,names=names)
