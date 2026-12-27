# Prueba maneras de sacar todavía más voz a partir de lo que ya separaron los modelos (salidas/<nombre>/*.flac)
import glob, os, subprocess, sys, numpy as np, soundfile as sf
from scipy.signal import stft, istft
sys.path.insert(0, 'oidos'); from medir import sdr, partes
def S(x): return stft(x.T, 44100, nperseg=4096, noverlap=3072)[2]
def T(X, n): return istft(X, 44100, nperseg=4096, noverlap=3072)[1].T[:n]
tot = {}
def nota(k, c, m, v, x, em):
    ev = x - em; a, b = partes(em, m, v); tot.setdefault(k, []).append([sdr(m, em), sdr(v, ev), a, b])
for d in sorted(glob.glob('himnos/*')):
    c = os.path.basename(d)
    if not os.path.exists(f'salidas/kim/{c}.flac'): continue
    x, v, m = (sf.read(f'{d}/{n}.wav', dtype='float32')[0] for n in ('mezcla', 'voz', 'pista')); n = len(x)
    p, k = (sf.read(f'salidas/{q}/{c}.flac', dtype='float32')[0] for q in ('polar', 'kim')); nota('polar', c, m, v, x, p); nota('kim', c, m, v, x, k); nota('promedio', c, m, v, x, (p + k) / 2)
    P, K, X = S(p), S(k), S(x); A = np.where(abs(P) < abs(K), P, K); nota('el menor de los dos', c, m, v, x, T(A, n)); nota('mitad promedio, mitad menor', c, m, v, x, T((A + (P + K) / 2) / 2, n))
    B = (P + K) / 2; V = X - B
    for be in (.03, .1, .3, 1): g = abs(B) ** 2 / (abs(B) ** 2 + be * abs(V) ** 2 + 1e-12); nota(f'promedio y filtro {be}', c, m, v, x, T(B * g, n))
    if len(sys.argv) > 1: # segunda vuelta: se le vuelve a sacar la voz a la pista
        for nom, y in (('polar', p), ('promedio', (p + k) / 2)):
            y.astype(np.float32).tofile('/tmp/e2.f32'); os.makedirs('/tmp/s2', exist_ok=True); subprocess.run([sys.argv[1], '/tmp/e2.f32', '/tmp/s2', 'voz', 'normal', 'polar.sep', '-', '/tmp/notas'], check=True, capture_output=True); nota(nom + ' + segunda vuelta', c, m, v, x, sf.read('/tmp/s2/pista.wav', dtype='float32')[0])
    print(c, {q: np.round(r[-1], 1).tolist() for q, r in tot.items()}, flush=True)
for q, r in tot.items(): a = np.array(r); print(f'TOTAL {q:32s} pista {a[:,0].mean():.2f}  voz {a[:,1].mean():.2f}  voz que queda {a[:,2].mean():.1f} (peor {a[:,2].max():.1f})  daño {a[:,3].mean():.1f}')
