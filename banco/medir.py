import os, sys, time, wave, numpy as np, subprocess
N=343980
def espectro(m):
    out=[]
    w=.5-.5*np.cos(2*np.pi*np.arange(4096)/4096)
    for c in m:
        a=np.pad(c,(1536,1536+336*1024-N),mode='reflect'); a=np.pad(a,(2048,2048),mode='reflect')
        f=np.stack([np.fft.rfft(a[(t+2)*1024:(t+2)*1024+4096]*w)[:2048]/64 for t in range(336)],1); out+= [f.real,f.imag]
    return np.stack(out)[None].astype('f4')
w=wave.open('tema.wav'); x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels())/32768
x=np.interp(np.arange(N)/44100+3, np.arange(len(x))/w.getframerate(), x[:,0]), np.interp(np.arange(N)/44100+3, np.arange(len(x))/w.getframerate(), x[:,1])
x=np.stack(x).astype('f4'); x=(x-x.mean())/x.std(); z=espectro(x); x=x[None]
def snr(a,b): b=b.reshape(a.shape); return 10*np.log10((a**2).sum()/((a-b)**2).sum())
import onnxruntime as ort
def con_ort(h,spin):
    o=ort.SessionOptions(); o.intra_op_num_threads=h; o.add_session_config_entry('session.intra_op.allow_spinning','1' if spin else '0')
    s=ort.InferenceSession('separador-6.onnx',o,providers=['CPUExecutionProvider']); s.run(None,{'mezcla':x,'espectro':z}); t=time.time(); r=s.run(None,{'mezcla':x,'espectro':z}); return r,time.time()-t
ref,t=con_ort(4,False); print(f'::notice::ORT {ort.__version__} 4 hilos sin espera activa {t:.2f} s'); _,t=con_ort(4,True); print(f'::notice::ORT {ort.__version__} 4 hilos {t:.2f} s')
import MNN, MNN.expr as F, MNN.nn as nn
for modelo in ('sep.mnn','sep32.mnn'):
  for prec in ('normal','low'):
    for h in (4,2):
        rt=nn.create_runtime_manager(({'backend':'CPU','precision':prec,'numThread':h,'memory':'normal','power':'high'},))
        t0=time.time(); m=nn.load_module_from_file(modelo,['mezcla','espectro'],['frecuencia','tiempo'],runtime_manager=rt,shape_mutable=False)
        def run():
            a=F.placeholder([1,2,N],F.NCHW); a.write(x); b=F.placeholder([1,4,2048,336],F.NCHW); b.write(z); t=time.time(); o=m.forward([a,b]); r=[np.array(i.read()) for i in o]; return r,time.time()-t
        r,t1=run(); r,t=run(); print(f'::notice::MNN {modelo} {prec} {h} hilos {t:.2f} s, primera {t1:.2f}, parecido {snr(ref[0],r[0]):.1f} y {snr(ref[1],r[1]):.1f} dB')
        if modelo=='sep32.mnn' and h==4: break
