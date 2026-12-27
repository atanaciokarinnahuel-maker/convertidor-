# Mide el motor propio con los himnos. uso: medir_motor.py <nombre> <programa> <voces.sep> <casos: todos|pocos|LI|ND|ER>
import glob, os, shutil, subprocess, sys, time, numpy as np, soundfile as sf
sys.path.insert(0, 'oidos'); from medir import sdr, partes
nom, prog, voces, cuales = sys.argv[1:5]; tot = {}; os.makedirs('salidas/' + nom, exist_ok=True)
for d in sorted(glob.glob('himnos/*')):
    c = os.path.basename(d)
    if cuales == 'pocos' and not c.endswith(('coro-piano', 'coro-arpegio')): continue
    if len(cuales) == 2 and not (c.startswith(cuales) and c.endswith(('coro-piano', 'coro-arpegio', 'coro-organo'))): continue
    x, v, m = (sf.read(f'{d}/{n}.wav', dtype='float32')[0] for n in ('mezcla', 'voz', 'pista')); x.tofile('/tmp/e.f32'); os.makedirs('/tmp/s', exist_ok=True); t = time.time()
    r = subprocess.run([prog, '/tmp/e.f32', '/tmp/s', 'voz', voces, '-', '/tmp/notas'], capture_output=True, text=True); t = time.time() - t
    if r.returncode: print(r.stderr[-500:]); sys.exit(1)
    ev, p, q = (sf.read(f'/tmp/s/{n}.wav', dtype='float32')[0] for n in ('voz', 'pista', 'restos'))
    for k, g in (('llena', 1), ('intermedia', .4), ('limpia', 0)):
        em = p + g * q; fuga, ruido = partes(em, m, v); f = [sdr(m, em), sdr(v, x - em), fuga, ruido, t / (len(x) / 44100)]; tot.setdefault(k, []).append(f)
        print(f'{c:28s} {k:10s} pista {f[0]:6.2f} dB  voz que queda {fuga:6.1f} dB  daño {ruido:6.1f} dB  {f[4]:.2f}x', flush=True)
for k, l in tot.items(): a = np.array(l); print(f'TOTAL {nom} {k:10s} pista {a[:,0].mean():.2f}  voz que queda {a[:,2].mean():.1f} (peor {a[:,2].max():.1f})  daño {a[:,3].mean():.1f}  {a[:,4].mean():.2f}x')
