"""Compara lo separado por el teléfono con el modelo original corrido con más precisión (32 bits) sobre los mismos tramos."""
import sys, wave, numpy as np, onnxruntime as ort
N = 343980; NOMBRES = ["bateria", "bajo", "otros", "voz", "guitarra", "piano"]
e = np.fromfile(sys.argv[2], '<f4').reshape(-1, 2).T
def leer(d, n): w = wave.open(f'{d}/{n}.wav'); return np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2).T / 32768
db = lambda a, b: 10 * np.log10((a ** 2).sum() / max(1e-12, ((a - b) ** 2).sum()))
def espectro(m):
    w = .5 - .5 * np.cos(2 * np.pi * np.arange(4096) / 4096); out = []
    for c in m:
        a = np.pad(np.pad(c, (1536, 1536 + 336 * 1024 - N), mode='reflect'), (2048, 2048), mode='reflect')
        f = np.stack([np.fft.rfft(a[(t + 2) * 1024:(t + 2) * 1024 + 4096] * w)[:2048] / 64 for t in range(336)], 1); out += [f.real, f.imag]
    return np.stack(out)[None].astype('f4')
def inversa(F):
    w = .5 - .5 * np.cos(2 * np.pi * np.arange(4096) / 4096); T = 336 * 1024 + 3072 + 4096; y = np.zeros(T); p = np.zeros(T)
    for t in range(340): p[t * 1024:t * 1024 + 4096] += w * w
    for t in range(336): y[(t + 2) * 1024:(t + 2) * 1024 + 4096] += np.fft.irfft(np.append(F[:, t], 0) * 64) * w
    return (y / np.maximum(p, 1e-8))[2048 + 1536:][:N]
mono = e.mean(0); med, des = mono.mean(), mono.std(); s = ort.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
ini = N; x = ((e[:, ini:ini + N] - med) / des).astype('f4'); f, t = s.run(None, {'mezcla': x[None], 'espectro': espectro(x)})
# Tramo del medio, lejos de los bordes, donde "rápido" usa casi una sola ventana
for d in sys.argv[3:]:
    P = {n: leer(d, n) for n in NOMBRES}; suma = sum(P.values()); L = suma.shape[1]
    print(f'::notice::{d}: la suma de las pistas se parece al original en {db(e[:, :L], suma):.1f} dB'); assert db(e[:, :L], suma) > 12
    r = []
    for k, n in enumerate(NOMBRES):
        ref = np.stack([inversa(f[0, k, 2 * c] + 1j * f[0, k, 2 * c + 1]) + t[0, k, c] for c in (0, 1)]) * des + med; a, b = N // 4, 3 * N // 4
        r.append((n, db(ref[:, a:b], P[n][:, ini + a:ini + b]), 20 * np.log10(np.sqrt((ref[:, a:b] ** 2).mean()) + 1e-9)))
    print(f'::notice::{d}: parecido con el modelo original en otra ventana: ' + ', '.join(f'{n} {v:.1f} dB (nivel {q:.0f})' for n, v, q in r))
