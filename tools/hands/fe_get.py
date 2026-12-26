# Pull one piece's joints, wrist rotation and MIDI out of the remote zip; the big vertex arrays are dropped.
import sys, io, pickle, numpy as np
from remotezip import RemoteZip
U='https://huggingface.co/datasets/rcwang/for_elise/resolve/main/dataset.zip'
class Safe(pickle.Unpickler):  # numpy arrays only: the file comes from the internet
    def find_class(s,m,n):
        if m.split('.')[0]=='numpy' and n in('_reconstruct','ndarray','dtype','scalar','_frombuffer'): return super().find_class(m,n)
        raise pickle.UnpicklingError(f'{m}.{n}')
for pid in (sys.argv[1:] if __name__=="__main__" else []):
    with RemoteZip(U) as z:
        names=[n for n in z.namelist() if f'/{int(pid):03d}/' in '/'+n and n.endswith(('motion.pkl','midi.mid'))]
        for n in names:
            b=z.read(n)
            if n.endswith('.mid'): open(f'fe/{pid}.mid','wb').write(b); continue
            d=Safe(io.BytesIO(b)).load(); o={}
            for h in('left','right'):
                o[h+'_j']=np.asarray(d[h]['joints'],np.float32); p=d[h]['mano_params']
                o[h+'_R']=np.asarray(p['global_rotation'],np.float32); o[h+'_shape']=np.asarray(p['shape'],np.float32); o[h+'_pose']=np.asarray(p['pose'],np.float32)
            np.savez_compressed(f'fe/{pid}.npz',**o); print(pid,len(b)>>20,'MB',o['left_j'].shape,flush=True)
