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
mz,sz,mx,sx=z.mean(),z.std(ddof=1),x.mean(),x.std(ddof=1); X=((x-mx)/(1e-5+sx)).astype('f4'); Z=((z-mz)/(1e-5+sz)).astype('f4')
total=lambda r:(np.array(r[0]).reshape(ref[0].shape),np.array(r[1]).reshape(ref[1].shape))
import resource
for modelo,prec,mem,h in (('l16','normal','normal',4),('l16','low','normal',4),('l16','low','normal',2),('l16','low','normal',1),('l8','low','low',4),('l8','normal','low',4),('l8','low','normal',4),('l8b','low','low',4),('l8b','normal','low',4),('l4b','low','low',4)):
    rt=nn.create_runtime_manager(({'backend':'CPU','precision':prec,'numThread':h,'memory':mem,'power':'high'},))
    m=nn.load_module_from_file(modelo+'.mnn',['mezcla','espectro'],['frecuencia','tiempo'],runtime_manager=rt,shape_mutable=False)
    def run():
        a=F.placeholder([1,2,N],F.NCHW); a.write(X); b=F.placeholder([1,4,2048,336],F.NCHW); b.write(Z); t=time.time(); o=m.forward([a,b]); r=[np.array(i.read()) for i in o]; return r,time.time()-t
    r,t1=run(); r,t=run(); r=total(r); r=(r[0]*sz+mz,r[1]*sx+mx); print(f'::notice::{modelo} {prec} memoria {mem} {h} hilos {t:.2f} s, primera {t1:.2f}, parecido {snr(ref[0],r[0]):.1f} y {snr(ref[1],r[1]):.1f} dB; por pista '+' '.join(f'{snr(ref[0][:,k],r[0][:,k]):.0f}/{snr(ref[1][:,k],r[1][:,k]):.0f}' for k in range(6)))
