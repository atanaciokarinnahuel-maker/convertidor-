# Pasa el modelo de 6 instrumentos (HT-Demucs, de Meta, licencia MIT) al formato propio. uso: pasar_instr.py salida.sep [carpeta de prueba]
import sys, numpy as np, torch
from demucs.pretrained import get_model
from pasar import escribir
m = get_model('htdemucs_6s').models[0].eval(); s = m.state_dict(); T = {}
for k, v in s.items():
    k = k.replace('crosstransformer.', 'x.').replace('layers_t.', 'lt.').replace('dconv.layers.', 'dc.').replace('.layers.', '.l.').replace('x.layers.', 'x.l.').replace('self_attn', 'at').replace('cross_attn', 'at')
    a = v.float().numpy(); T[k] = a.astype(np.float16) if a.ndim > 1 else a.astype(np.float32)
T['franja'] = (T.pop('freq_emb.embedding.weight').astype(np.float32) * m.freq_emb.scale * m.freq_emb_scale).T.copy()   # [canal][fila]
print(m.sources, len(T), max(len(k) for k in T)); assert m.sources == ['drums', 'bass', 'other', 'vocals', 'guitar', 'piano']; escribir(sys.argv[1], T)
if len(sys.argv) > 2:
    torch.manual_seed(1); n = 343980; t = torch.arange(n) / 44100; x = torch.zeros(2, n)
    for i, f in enumerate((110, 220, 277.18, 329.63, 440, 880)): e = torch.exp(-((t - .4 * i) % 1.6) * 3) * .1; x += torch.stack([torch.sin(2 * np.pi * f * t + 2 * torch.sin(2 * np.pi * 5 * t)) * e, torch.sin(2 * np.pi * f * 1.001 * t) * e])
    x += torch.randn(2, n) * .1 * torch.exp(-(t % .5) * 30); mix = x
    with torch.no_grad(): y = m(mix[None])[0]
    mix.T.contiguous().numpy().astype(np.float32).tofile(sys.argv[2] + '/entra.f32'); y.reshape(12, -1).numpy().astype(np.float16).tofile(sys.argv[2] + '/sale.f16'); print(y.pow(2).mean((1, 2)).sqrt())
