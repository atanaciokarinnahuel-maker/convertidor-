# Prueba filtros para sacar todavía más voz a partir de lo que ya separó el modelo (salidas/polar/*.flac)
import glob, os, sys, numpy as np, soundfile as sf
from scipy.signal import stft, istft
from scipy.ndimage import uniform_filter
sys.path.insert(0, 'oidos'); from medir import sdr, partes
tot = {}
def nota(k, m, v, x, em): a, b = partes(em, m, v); tot.setdefault(k, []).append([sdr(m, em), sdr(v, x - em), a, b])
for d in sorted(glob.glob('himnos/*')):
    c = os.path.basename(d)
    if not os.path.exists(f'salidas/polar/{c}.flac'): continue
    x, v, m = (sf.read(f'{d}/{n}.wav', dtype='float32')[0] for n in ('mezcla', 'voz', 'pista')); n = len(x); p = sf.read(f'salidas/polar/{c}.flac', dtype='float32')[0]; nota('polar', m, v, x, p)
    for w in (2048, 4096, 8192):
        S = lambda y: stft(y.T, 44100, nperseg=w, noverlap=w * 3 // 4)[2]; P, V = S(p), S(x - p); T = lambda X: istft(X, 44100, nperseg=w, noverlap=w * 3 // 4)[1].T[:n]
        PP, VV = abs(P) ** 2, abs(V) ** 2; pp, vv = (uniform_filter(q.sum(0), (3, 3))[None] for q in (PP, VV))
        for be in (.1, .3, 1): nota(f'{w} por punto {be}', m, v, x, T(P * PP / (PP + be * VV + 1e-14)))
        for be in (.1, .3): nota(f'{w} suavizado {be}', m, v, x, T(P * pp / (pp + be * vv + 1e-14)))
        for al in (.1, .2): nota(f'{w} resta {al}', m, v, x, T(P * np.maximum(1 - al * np.sqrt(VV / (PP + 1e-14)), .1)))
    print(c, flush=True)
for q, r in tot.items(): a = np.array(r); print(f'TOTAL {q:32s} pista {a[:,0].mean():.2f}  voz {a[:,1].mean():.2f}  voz que queda {a[:,2].mean():.1f} (peor {a[:,2].max():.1f})  daño {a[:,3].mean():.1f}')
