# Arma himnos de prueba con las pistas verdaderas por separado: coro real (Choral Singing Dataset, CC BY 4.0) + piano y otros
# instrumentos tocando las mismas notas, que es el caso más difícil y el más común en un himno.
import glob, os, re, subprocess, sys
import numpy as np, soundfile as sf, pretty_midi
from scipy.signal import fftconvolve, resample_poly
R = 44100; rng = np.random.default_rng(7)
base, sal = sys.argv[1], sys.argv[2]; os.makedirs(sal, exist_ok=True)
SF = '/usr/share/sounds/sf3/MuseScore_General_Lite.sf3' if len(sys.argv) < 4 else sys.argv[3]

def eco(seg, brillo):                                   # sala: ruido que se apaga, distinto en cada oído
    n = int(seg * R); t = np.arange(n) / R
    ir = rng.standard_normal((n, 2)) * np.exp(-6.9 * t / seg)[:, None]
    f = np.fft.rfft(ir, axis=0); w = np.fft.rfftfreq(n, 1 / R); f *= (1 / (1 + (w / brillo) ** 2))[:, None]; f[w < 150] *= .2
    ir = np.fft.irfft(f, n, axis=0); return ir / np.sqrt((ir ** 2).sum(0))
def sala(x, seg, mezcla, brillo=5000):
    ir = eco(seg, brillo); h = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1); return x * (1 - mezcla) + h * mezcla
def pan(x, p): a = (p + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1)
def tocar(pm, nombre):
    pm.write('/tmp/t.mid'); subprocess.run(['fluidsynth', '-ni', '-g', '0.6', '-R', '0', '-C', '0', '-r', str(R), '-F', '/tmp/t.wav', SF, '/tmp/t.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    x, r = sf.read('/tmp/t.wav', always_2d=True); assert r == R; return x[:, :2]
def rms(x): return np.sqrt((x ** 2).mean() + 1e-12)

wavs = glob.glob(base + '/**/*.wav', recursive=True); mids = glob.glob(base + '/**/*.mid*', recursive=True)
print(len(wavs), 'pistas;', len(mids), 'midis'); print([os.path.basename(w) for w in wavs[:6]], [os.path.basename(m) for m in mids])
casos = 0
for clave, ini in (('LI', 20), ('ND', 15), ('ER', 15)):
    ws = [w for w in wavs if re.search(r'(^|_)' + clave + '(_|\\.)', os.path.basename(w)) and 'mix' not in w.lower() and 'reverb' not in w.lower()]
    ms = [m for m in mids if re.search(r'(^|_)' + clave + '(_|\\.)', os.path.basename(m))]
    if not ws or not ms: print('SIN', clave, len(ws), len(ms)); continue
    voces = {}
    for w in sorted(ws):
        x, r = sf.read(w, always_2d=True); x = x[:, 0]
        if r != R: x = resample_poly(x, R, r)
        voces[os.path.basename(w)] = x
    n = min(max(len(v) for v in voces.values()), int((ini + 45) * R)); a = int(ini * R)
    coro = np.zeros((n, 2)); solo = np.zeros((n, 2))
    for i, (k, v) in enumerate(voces.items()):
        v = v[:n]; v = np.pad(v, (0, n - len(v))); coro += pan(v, .8 * ((i * 7) % 16) / 7.5 - .8)
    sop = [v for k, v in voces.items() if 'soprano' in k.lower()][0][:n]; solo = pan(np.pad(sop, (0, n - len(sop))), 0)
    notas = [(x.start, x.end, x.pitch) for m in ms for i in pretty_midi.PrettyMIDI(m).instruments for x in i.notes]
    def parte(prog, f, vel):
        p = pretty_midi.PrettyMIDI(); ins = pretty_midi.Instrument(prog); 
        for s, e, h in notas: f(ins, s, max(e, s + .12), h, vel)
        p.instruments.append(ins); x = tocar(p, 't')[:n]; return np.pad(x, ((0, n - len(x)), (0, 0)))
    N = lambda i, s, e, h, v: i.notes.append(pretty_midi.Note(int(v + rng.integers(-9, 9)), h, s, e))
    def llano(i, s, e, h, v): N(i, s, e, h, v); (h < 55) and N(i, s, e, h - 12, v)
    def arpegio(i, s, e, h, v):
        N(i, s, e, h, v); t = s + .25
        while t < e - .1: N(i, t, min(t + .3, e), h + 12 * int(rng.integers(0, 2)), v - 18); t += .25
    piano = parte(0, llano, 78); piano2 = parte(0, arpegio, 74); organo = parte(19, llano, 60)
    trompeta = parte(56, lambda i, s, e, h, v: h >= 65 and N(i, s, e, h, v), 80); cuerdas = parte(48, llano, 70)
    combos = {'coro-piano': (coro, piano, 0, .35, 1.8), 'coro-arpegio': (coro, piano2, -4, .25, 1.4), 'coro-organo': (coro, organo, 2, .45, 2.6),
              'coro-piano-trompeta': (coro, piano + .5 * trompeta, 0, .3, 1.6), 'coro-cuerdas': (coro, .6 * piano + cuerdas, 0, .35, 2.0), 'solista-piano': (solo, piano2, 2, .2, 1.2)}
    for nom, (v, m, db, mez, seg) in combos.items():
        v = sala(v, seg, mez)[a:n]; m = sala(m, seg, mez * .7)[a:n]
        v = v / rms(v) * 10 ** (db / 20); m = m / rms(m); k = .8 / np.abs(v + m).max(); v, m = v * k, m * k
        d = f'{sal}/{clave}-{nom}'; os.makedirs(d, exist_ok=True)
        sf.write(d + '/voz.wav', v, R, subtype='FLOAT'); sf.write(d + '/pista.wav', m, R, subtype='FLOAT'); sf.write(d + '/mezcla.wav', v + m, R, subtype='FLOAT'); casos += 1
print('casos:', casos)
