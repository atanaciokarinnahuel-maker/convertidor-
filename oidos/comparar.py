# Corre un modelo sobre los himnos de prueba. uso: comparar.py <nombre> <carpeta de himnos>
import glob, json, os, sys, time, urllib.request
import numpy as np, soundfile as sf, torch, yaml
sys.path.insert(0, 'oidos'); sys.path.insert(0, 'msst')
from medir import sdr, partes
nombre, dir_ = sys.argv[1], sys.argv[2]; torch.set_num_threads(os.cpu_count()); torch.set_grad_enabled(False)
class C(yaml.SafeLoader): pass
C.add_constructor('tag:yaml.org,2002:python/tuple', lambda l, n: tuple(l.construct_sequence(n)))
def bajar(u, d):
    if not os.path.exists(d): urllib.request.urlretrieve(u, d)
    return d
def hf(repo):
    i = json.load(urllib.request.urlopen('https://huggingface.co/api/models/' + repo)); print(repo, 'licencia:', (i.get('cardData') or {}).get('license'), [s['rfilename'] for s in i['siblings']]); return i
G = 'https://github.com/ZFTurbo/Music-Source-Separation-Training/releases/download/'
def red(tipo, cfg, ck):
    c = yaml.load(open(cfg), C); m = c['model']
    if tipo == 'mel': from models.bs_roformer import MelBandRoformer as K
    else: from models.bs_roformer import BSRoformer as K
    r = K(**m); s = torch.load(ck, map_location='cpu', weights_only=False); s = s.get('state_dict', s) if isinstance(s, dict) else s
    print(r.load_state_dict({k: v.float() for k, v in s.items()}, strict=True), sum(p.numel() for p in r.parameters()) / 1e6, 'M'); return r.eval(), c
def demix(r, x, chunk, over):                             # x: (2, n). Ventanas solapadas con fundido
    paso = chunk // over; b = chunk - paso; X = np.pad(x, ((0, 0), (b, b + chunk)), mode='reflect') if x.shape[1] > b + chunk else np.pad(x, ((0, 0), (b, b + chunk)))
    w = torch.hann_window(chunk + 2)[1:-1].numpy() ** (1 if over == 2 else .5); y = None; q = np.zeros(X.shape[1])
    for i in range(0, x.shape[1] + b, paso):
        s = X[:, i:i + chunk]; s = np.pad(s, ((0, 0), (0, chunk - s.shape[1]))); o = r(torch.from_numpy(s).float()[None])[0].numpy()
        o = o.reshape(-1, 2, o.shape[-1]); y = np.zeros((o.shape[0], 2, X.shape[1])) if y is None else y
        k = min(chunk, X.shape[1] - i); y[..., i:i + k] += (o[..., :chunk] * w)[..., :k]; q[i:i + k] += w[:k]
    return (y / np.maximum(q, 1e-6))[..., b:b + x.shape[1]]
if nombre == 'actual':
    from demucs.pretrained import get_model; from demucs.apply import apply_model
    red_ = get_model('htdemucs_6s').models[0]; red_.eval()
    def f(x):
        t = torch.from_numpy(x).float(); r = t.mean(0); y = apply_model(red_, ((t - r.mean()) / r.std())[None], shifts=0, overlap=.1)[0] * r.std() + r.mean(); v = y[red_.sources.index('vocals')].numpy(); return v, y.sum(0).numpy() - v
else:
    if nombre == 'polar': r, c = red('bs', bajar(G + 'v1.0.20/model_bs_polarformer_float16.yaml', 'p.yaml'), bajar(G + 'v1.0.20/model_bs_polarformer_float16.ckpt', 'p.ckpt'))
    elif nombre == 'kim': hf('KimberleyJSN/melbandroformer'); r, c = red('mel', 'msst/configs/KimberleyJensen/config_vocals_mel_band_roformer_kj.yaml', bajar('https://huggingface.co/KimberleyJSN/melbandroformer/resolve/main/MelBandRoformer.ckpt', 'k.ckpt'))
    else:
        i = hf(nombre); fs = [s['rfilename'] for s in i['siblings']]; y = [a for a in fs if a.endswith(('.yaml', '.yml'))][0]; k = [a for a in fs if a.endswith('.ckpt')][0]
        u = f'https://huggingface.co/{nombre}/resolve/main/'; r, c = red('mel' if 'mel' in nombre else 'bs', bajar(u + y, 'o.yaml'), bajar(u + k, 'o.ckpt'))
    ch = c['audio']['chunk_size']; print('tramo', ch); ins = c['training']['instruments']; print(ins, c['training'].get('target_instrument'))
    def f(x):
        o = demix(r, x, ch, 2)
        if len(o) == 1: return o[0], x - o[0]
        iv = [i for i, n in enumerate(ins) if 'ocal' in n][0]; return o[iv], o[1 - iv] if len(o) == 2 else x - o[iv]
tot = []
for d in sorted(glob.glob(dir_ + '/*')):
    x, v, m = (sf.read(f'{d}/{n}.wav')[0].T for n in ('mezcla', 'voz', 'pista')); t = time.time(); ev, em = f(x); t = time.time() - t
    fuga, ruido = partes(em.T, m.T, v.T); fila = [sdr(m, em), sdr(v, ev), fuga, ruido, t / (x.shape[1] / 44100)]; tot.append(fila)
    np.save(f'/tmp/{os.path.basename(d)}-{nombre.replace("/", "_")}.npy', em.astype(np.float32))
    print(f'{os.path.basename(d):28s} pista {fila[0]:6.2f} dB  voz {fila[1]:6.2f} dB  voz que queda {fuga:6.1f} dB  daño {ruido:6.1f} dB  {fila[4]:.1f}x', flush=True)
a = np.array(tot); print(f'TOTAL {nombre:22s} pista {a[:,0].mean():.2f}  voz {a[:,1].mean():.2f}  voz que queda {a[:,2].mean():.1f} (peor {a[:,2].max():.1f})  daño {a[:,3].mean():.1f}  {a[:,4].mean():.1f}x')
