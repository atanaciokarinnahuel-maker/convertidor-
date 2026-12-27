# Comprueba que el motor propio dé lo mismo que las redes originales con un sonido inventado. uso: igual.py <programa uno> <carpeta con los .sep y originales>
import os, subprocess, sys, numpy as np, torch, yaml
sys.path.insert(0, 'msst'); torch.set_grad_enabled(False); torch.manual_seed(1); prog, dir_ = sys.argv[1:3]
n = 343980; t = torch.arange(n) / 44100; x = torch.zeros(2, n)
for i, f in enumerate((110, 220, 277.18, 329.63, 440, 880)): # notas que se repiten, con vibrato en un lado, y golpes de ruido
    e = torch.exp(-((t - .4 * i) % 1.6) * 3) * .1; x += torch.stack([torch.sin(2 * np.pi * f * t + 2 * torch.sin(2 * np.pi * 5 * t)) * e, torch.sin(2 * np.pi * f * 1.001 * t) * e])
x += torch.randn(2, n) * .1 * torch.exp(-(t % .5) * 30); x.T.contiguous().numpy().astype(np.float32).tofile('/tmp/x.f32')
def propio(modelo, pistas, **amb):
    juego = '256' if not os.environ.get('JUEGO') else os.environ['JUEGO']; r = subprocess.run([prog, f'{dir_}/{modelo}.sep', '/tmp/x.f32', '/tmp/y.f32', juego, str(os.cpu_count())] + (['i'] if modelo == 'instrumentos' else []), env={**os.environ, **amb}, capture_output=True, text=True); print(r.stdout.replace('\n', '  ')); return np.fromfile('/tmp/y.f32', np.float32).reshape(pistas, 2, -1)
def parecido(a, b): return 10 * np.log10((a ** 2).sum() / ((a - b) ** 2).sum())
from voces import Y; from models.bs_roformer import BSRoformer; from demucs.pretrained import get_model
T = 289; N = (T - 1) * 512; m = BSRoformer(**yaml.load(open(f'{dir_}/voces.yaml'), Y)['model']).eval(); s = {k: v.float() for k, v in torch.load(f'{dir_}/voces.ckpt', map_location='cpu').items()}
for k in s:
    if k.endswith('inv_freqs'): s[k] = 10000. ** -(torch.arange(64).double() / 64).float()
m.load_state_dict(s); a = m(x[None, :, :N])[0].numpy(); b = propio('voces', 1, CUADROS=str(T)); v = parecido(a, b[0]); print('voces: %.1f dB de parecido' % v)
a = get_model('htdemucs_6s').models[0].eval()(x[None])[0].numpy(); b = propio('instrumentos', 6); i = parecido(a, b); print('instrumentos: %.1f dB de parecido' % i); assert v > 38 and i > 55
