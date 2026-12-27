# Gives the scanned hand the proportions of a pianist's, measured on photographs of tenths, and lets the skin between thumb and index fold inwards
# when the thumb opens instead of standing out like a sail. Once, on the output of skeleton.py and export_mesh.py: python proportions.py <their folder> <static/hands> , with hand.json in the work folder.
import json,sys,numpy as np
SIZE=dict(palm=(1.05,1.04,1.05),thumb0=1.04,thumb1=1.04,thumb2=1.03,index0=.96,index1=.98,index2=.98,middle0=1.02,middle1=1.02,middle2=1.02,ring0=1.06,ring1=1.09,ring2=1.09,little0=1.07,little1=1.13,little2=1.13); THICK=1.03; WEB=2.
def main(src,out):
    J=json.load(open(src+'/hand.json')); H=json.load(open('hand.json')); assert 'size' not in J,'done already'; b=open(src+'/hand.bin','rb').read(); n=J['verts']; o=n*6
    V=np.frombuffer(b,'<i2',n*3,0).reshape(-1,3)*.008; N=np.frombuffer(b,'i1',n*3,o).reshape(-1,3)/127; o+=n*3; o+=o%2; uv=b[o:o+n*4]; o+=n*4; I=np.frombuffer(b,'u1',n*4,o).reshape(-1,4); o+=n*4; w=np.frombuffer(b,'u1',n*4,o).reshape(-1,4)/255; o+=n*4; o+=o%2; ix=b[o:]
    B=J['bones']; nm=[x['name'] for x in B]; at=np.array([x['at'] for x in B],float); K=len(B); kid={i:next((j for j in range(K) if B[j]['parent']==i),None) for i in range(K)}; tips=H['tips']; pal=np.array(SIZE['palm']); A=[]; new=np.zeros_like(at)
    for i,x in enumerate(B): # where each joint goes, and how what hangs on it is stretched along the bone and thickened around it
        p=x['parent']; m=x['name']
        if p<0: A.append(np.diag(pal)); continue
        new[i]=new[p]+A[p]@(at[i]-at[p])
        if m.startswith('palm'): A.append(np.diag(pal)); continue
        e=np.array(tips[m[:-1]]) if m.endswith('2') else at[kid[i]]; d=e-at[i]; d/=np.linalg.norm(d); A.append(np.eye(3)*THICK+(SIZE[m]-THICK)*np.outer(d,d))
    go=lambda i,x:new[i]+A[i]@(np.asarray(x)-at[i]); A.append(np.diag([1.05,1.04,1.])); W=np.zeros((n,K+1)); np.add.at(W,(np.arange(n)[:,None],I),w)
    X=np.zeros_like(V); M=np.zeros((n,3,3))
    for i in range(K+1): k=W[:,i:i+1]; X+=k*((new[i] if i<K else 0)+(V-(at[i] if i<K else 0))@A[i].T); M+=k[...,None]*A[i]
    N=np.einsum('nij,nj->ni',np.linalg.inv(M).transpose(0,2,1),N); N/=np.linalg.norm(N,axis=1)[:,None]
    # the web: what lies between the two bones, towards the fingers, stays with the palm for longer
    th=[nm.index(f'thumb{i}') for i in range(3)]; pa=[nm.index(x) for x in ('hand','palm_index','index0','palm_middle')]; a=W[:,th].sum(1); c=W[:,pa].sum(1); t=a/np.maximum(a+c,1e-9); ax=at[th[1]]-at[th[0]]; s=((V-at[th[0]])@ax)/(ax@ax); q=np.clip((s-.1)/.6,0,1); q=q*q*(3-2*q); u=t**(1+WEB*q); same=np.unique(np.round(V/.008).astype(int),axis=0,return_inverse=True)[1].reshape(-1); m=same.max()+1; E=np.frombuffer(ix,'<u2',J['index']).reshape(-1,3); e=same[np.r_[E[:,[0,1]],E[:,[1,2]],E[:,[2,0]]]]; e=np.r_[e,e[:,::-1]]
    f=np.zeros(m); f[same]=u-t; cnt=np.maximum(np.bincount(e[:,0],minlength=m),1)
    for _ in range(40): f=.4*f+.6*np.bincount(e[:,0],f[e[:,1]],m)/cnt # the change itself is spread evenly, or the skin creases
    u=np.where((a>0)&(c>0),np.clip(t+1.25*f[same],0,1),t); W[:,th]*=(u/np.maximum(t,1e-9))[:,None]*(a[:,None]>0)+(a[:,None]<=0); W[:,pa]*=((1-u)/np.maximum(1-t,1e-9))[:,None]*(c[:,None]>0)+(c[:,None]<=0)
    top=np.argsort(-W,1)[:,:4]; ww=np.take_along_axis(W,top,1); ww/=ww.sum(1,keepdims=True); qq=np.round(ww*255).astype(int); qq[:,0]+=255-qq.sum(1)
    r=np.round(X/.008).astype('<i2').tobytes()+np.round(N*127).astype('i1').tobytes()+b'\0'*(n%2)+uv+top.astype('u1').tobytes()+qq.astype('u1').tobytes(); r+=b'\0'*(len(r)%2)+ix
    for i,x in enumerate(B): x['at']=np.round(new[i],3).tolist()
    F=['thumb','index','middle','ring','little']; J['balls']=[[k,*np.round(go(k,[x,y,z]),3).tolist(),round(R*THICK,3)] for k,x,y,z,R in J['balls']]; J['tips']={f:np.round(go(nm.index(f+'2'),tips[f]),3).tolist() for f in F}; J['size']=1
    open(out+'/hand.bin','wb').write(r); json.dump(J,open(out+'/hand.json','w'),separators=(',',':')); print('knuckles',{f:B[nm.index(f+'0')]['at'] for f in F},'tips',J['tips'])
if __name__=='__main__': main(sys.argv[1],sys.argv[2])
