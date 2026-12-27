# Pasa a nuestro formato lo que aprendió HT-Demucs de 6 instrumentos (Meta, licencia MIT). uso: instrumentos.py salida.sep
import sys, numpy as np, torch
from demucs.pretrained import get_model
from voces import escribir
m = get_model('htdemucs_6s').models[0].eval(); s = m.state_dict(); T = {}
for k, v in s.items():
    k = k.replace('crosstransformer.', 'x.').replace('layers_t.', 'lt.').replace('dconv.layers.', 'dc.').replace('.layers.', '.l.').replace('x.layers.', 'x.l.').replace('self_attn', 'at').replace('cross_attn', 'at')
    a = v.float().numpy(); T[k] = a.astype(np.float16) if a.ndim > 1 else a.astype(np.float32)
T['franja'] = (T.pop('freq_emb.embedding.weight').astype(np.float32) * m.freq_emb.scale * m.freq_emb_scale).T.copy()   # [canal][fila]
print(m.sources, len(T), max(len(k) for k in T)); assert m.sources == ['drums', 'bass', 'other', 'vocals', 'guitar', 'piano']; escribir(sys.argv[1], T)
