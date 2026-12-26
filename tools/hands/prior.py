# What the filmed pianists would most likely do: chances for the ten fingers, note by note. python prior.py <take or fe piece>...
import sys,json,numpy as np,torch
from nn import Net,predict,piece
net=Net(); net.load_state_dict(torch.load('nn.pt',weights_only=True))
from pathlib import Path; W=str(Path(__file__).resolve().parents[2]/'static/takes')+'/'
def take(n): # the same note list as fingers-cli.ts makes
    N,held=[],{}
    for ms,kind,key,v in json.load(open(W+n+'.json'))['ev']:
        t=ms/1000
        if kind==2: continue
        if key in held: w=held.pop(key); w[1]=min(w[1],t)
        if kind==1: held[key]=x=[t,t+4,key,v/127]; N.append(x)
    a=np.array(N); return dict(on=a[:,0],off=a[:,1],key=a[:,2].astype(int),v=a[:,3])
for n in sys.argv[1:]:
    q=piece(f'fe/{n}.json') if n.isdigit() else take(n); p=predict(net,q); json.dump(np.round(p,4).tolist(),open(f'out/{n}.prior.json','w')); print(n,p.shape,'sure of',round(float((p.max(1)>.6).mean()),2),flush=True)
