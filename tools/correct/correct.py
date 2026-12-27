"""correct.py <audio> <name> [electric] : a solo grand, or with "electric" a solo Rhodes or Wurlitzer, in; a corrected performance out.

  out/<name>.events.json   notes and pedal, [seconds, MIDI status, key or controller, value]
  out/<name>.mid           the same as MIDI
  out/<name>.unsure.txt    what to check by ear, least sure first
  out/<name>.raw.mid       Transkun as it was

Transkun drafts the notes. Two checkpoints, each on the recording as it is, a semitone faster and a semitone slower, vote on the notes it turned down and on where notes stop.
A piano fitted to this recording says how well each choice explains the sound. Two judges, taught on performances with known notes, weigh all that (lab/learn.py, lab/learnends.py).
For electric pianos Basic Pitch votes too, written notes can be thrown out as well, and no piano is fitted (lab/elec.py, lab/learnel.py)."""
import sys,os,subprocess,pickle,json; H=os.path.dirname(os.path.abspath(__file__))
def judges(n): import lightgbm,glob; return [lightgbm.Booster(model_file=f) for f in sorted(glob.glob(f'models/{n}.*.txt'))]
if __name__=='__main__':
    if len(sys.argv)<3: sys.exit(__doc__)
    f,n=os.path.abspath(sys.argv[1]),sys.argv[2]; os.chdir(H); sys.path.insert(0,'lab'); J=os.environ.get('JOBS','4'); env=dict(os.environ,OMP_NUM_THREADS='1',MALLOC_ARENA_MAX='1',MALLOC_MMAP_THRESHOLD_='4294967296',MALLOC_TRIM_THRESHOLD_='17179869184',JOBS=J); py=[sys.executable,'-W','ignore']; [os.makedirs(d,exist_ok=True) for d in ('data/clip','cache/tk','out')]; w=f'data/clip/{n}.wav'
    if not os.path.exists(w): subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-ar','44100','-ac','2',w],check=True)
    if not os.path.exists(f'cache/tk/{n}.pkl'): subprocess.run([*py,'lab/listen.py','cache/tk',w],check=True,env=env)
    if not os.path.exists(f'cache/ve/{n}.pkl'): subprocess.run([*py,'lab/views.py',n],check=True,env=env)
    from write import playable; import notes as NN; from score import held,split; import numpy as np; L=.004 # the transcriber hears every note 4 ms late
    if 'electric' in sys.argv[3:]:
        os.makedirs('cache/bp',exist_ok=True); os.path.exists(f'cache/bp/{n}.npz') or subprocess.run([os.environ.get('BASIC_PITCH_PYTHON','env-bp/bin/python'),'lab/bp.py',w,f'cache/bp/{n}.npz'],check=True,stdout=subprocess.DEVNULL); import elec,learnel as Q; elec.go(n); A,B=judges('notes-electric'),judges('ends-electric'); d=pickle.load(open(f'cache/el/{n}.pkl','rb')); p=Q.pred(A,d['X'][:,Q.nc]); elec.go(n,Q.accept(d,p)); d=pickle.load(open(f'cache/el2/{n}.pkl','rb')); R=sorted(Q.notes(d,B),key=lambda x:x[1]); raw=[[*x[:2],d['C'][x[5]][2],x[3]] for x in R]
        N,P,g=playable(raw,[x[:4] for x in R],d['ped']); vel={(x[0],x[1]):int(x[3]) for x in R}; e=dict(C=d['C']); q=p; b={z:(x[4],x[2]) for z,x in enumerate(R)}; E=R; d['n']=R; d['loss']=0.
    else:
        os.path.exists(f'cache/vw/{n}.pkl') or (os.makedirs('cache/vw',exist_ok=True),os.symlink(os.path.abspath(f'cache/ve/{n}.pkl'),f'cache/vw/{n}.pkl'))
        env.update(TH=J,OMP_NUM_THREADS=J); subprocess.run([*py,'lab/evidence.py',n],check=True,env=env)
        from learn import feats,pred; from learnends import choose; 
        e=pickle.load(open(f'cache/ev/{n}.pkl','rb')); q=pred(judges('notes-grand'),feats(n,e)); os.makedirs('cache/p-ev',exist_ok=True); pickle.dump(q,open(f'cache/p-ev/{n}.pkl','wb')); os.path.exists(f'cache/en2/{n}.pkl') or subprocess.run([*py,'lab/ends.py',n],check=True,env=env)
        d=pickle.load(open(f'cache/en2/{n}.pkl','rb')); E,b=choose(d,pred(judges('ends-grand'),d['X'])); vel={(x[0],x[1]):int(round((x[3]+v)/2)) for x,v in zip(d['n'],d['vel'])}; N,P,g=playable(d['n'],E,d['ped'])
    ev=[z for x in N for z in ((round(x[1]-L,5),0x90,x[0],max(1,min(127,vel[x[0],x[1]]))),(round(x[2]-L,5),0x80,x[0],0))]+[z for a,c in P for z in ((round(a-L,5),0xb0,64,127),(round(c-L,5),0xb0,64,0))]; ev.sort(key=lambda z:(z[0],{0xb0:0,0x80:1,0x90:2}[z[1]])); json.dump([[float(z[0]),int(z[1]),int(z[2]),int(z[3])] for z in ev],open(f'out/{n}.events.json','w'))
    NN.write_midi([[x[0],x[1]-L,x[2]-L,vel[x[0],x[1]]] for x in N]+[[-64,a-L,c-L,127] for a,c in P],f'out/{n}.mid'); t=pickle.load(open(f'cache/tk/{n}.pkl','rb'))['notes']; NN.write_midi([[x[0],x[1]-L,x[2]-L,x[3]] for x in t if x[0]>0 or x[0]==-64],f'out/{n}.raw.mid')
    nm=lambda k:'C C# D D# E F F# G G# A A# B'.split()[k%12]+str(k//12-1); at=lambda s:f'{int(s//60)}:{s%60:05.2f}'; U=[(abs(z-.5),c[1],f"{'in: ' if z>.5 else 'left out: '}{nm(c[0])}, {z*100:.0f}% sure it is there") for c,z in zip(e['C'],q) if .25<z<.75]+[(b[z][0]/2,x[1],f'{nm(x[0])} stops at {at(E[z][2])}, {b[z][0]*100:.0f}% sure') for z,x in enumerate(d['n']) if z in b and b[z][0]<.4 and E[z][2]-x[1]>.3]
    open(f'out/{n}.unsure.txt','w').write('\n'.join(f'{at(s)}  {m}' for _,s,m in sorted(U))+'\n'); r=held([x[:4] for x in split(t)[0]],split(t)[1]); hh=held(N,P); ix={(x[0],round(x[1],3)):x[2] for x in hh}; ch=sum(abs(ix.get((x[0],round(x[1],3)),x[2])-x[2])>max(.05,.2*(x[2]-x[1])) for x in r)
    print(json.dumps({k:float(v) for k,v in dict(notes_before=len(r),notes_after=len(N),ends_changed=ch,pedal_lifts=len(g),unsure=len(U),fit_error_dB=d["loss"]).items()}))
