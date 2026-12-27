# Pasa a nuestro formato lo que aprendió un modelo "RoFormer" de voces. uso: voces.py config.yaml pesos.ckpt salida.sep
import struct, sys, numpy as np, torch, yaml
class Y(yaml.SafeLoader): pass
Y.add_constructor('tag:yaml.org,2002:python/tuple', lambda l, n: tuple(l.construct_sequence(n)))
def escribir(ruta, T):
    cab = b'SEPARA01' + struct.pack('<II', len(T), 0); o = (len(cab) + 80 * len(T) + 63) // 64 * 64; ind = b''; dat = []
    for n, a in T.items():
        a = np.asarray(a); a = a.astype(np.int32) if a.dtype.kind in 'iub' else a if a.dtype == np.float32 else a.astype(np.float16); tipo = {'i': 0}.get(a.dtype.kind, 1 if a.dtype == np.float16 else 2)
        d = list(a.shape) or [1]; assert len(d) <= 4 and len(n) < 48; d += [1] * (4 - len(d)); b = a.tobytes(); ind += n.encode().ljust(48, b'\0') + struct.pack('<iiiiiiQ', tipo, *d, 0, o); dat.append(b + b'\0' * (-len(b) % 64)); o += len(dat[-1])
    with open(ruta, 'wb') as f: x = cab + ind; f.write(x + b'\0' * (-len(x) % 64)); [f.write(b) for b in dat]
if __name__ == '__main__':
    c = yaml.load(open(sys.argv[1]), Y); m = c['model']; s = torch.load(sys.argv[2], map_location='cpu', weights_only=False); s = s.get('state_dict', s); s = {k: v.float().numpy() for k, v in s.items()}
    mel = 'num_bands' in m; polar = bool(m.get('use_pope')); T = {}; h = np.float16; dh = m['dim_head']
    if mel:
        import librosa; b = librosa.filters.mel(sr=m['sample_rate'], n_fft=m['stft_n_fft'], n_mels=m['num_bands']); b[0][0] = 1; b[-1, -1] = 1; b = b > 0; idx = np.concatenate([np.nonzero(r)[0] for r in b]); cu = b.sum(1)
    else: cu = np.array(m['freqs_per_bands']); idx = np.arange(cu.sum())
    fr = len(cu); chunk = int(sys.argv[4]) if len(sys.argv) > 4 else c['audio']['chunk_size']
    for k, v in dict(franjas=fr, ancho=m['dim'], cabezas=m['heads'], cabeza=dh, capas=m['depth'], fft=m['stft_n_fft'], salto=m['stft_hop_length'], polar=int(polar), cuadros=chunk // m['stft_hop_length'] + 1, pistas=m.get('num_stems', 1)).items(): T[k] = np.array([v], np.int32)
    T['indices'] = idx; T['porfranja'] = cu
    T['frec'] = (10000. ** -(np.arange(dh) / dh) if polar else 1 / 10000. ** (np.arange(0, dh, 2) / dh)).astype(np.float32)
    if 'final_norm.gamma' in s: T['gfin'] = s['final_norm.gamma'].astype(np.float32)
    for i in range(m['depth']):
        for j in (0, 1):
            q = f'layers.{i}.{j}.layers.0.'; p = f'c{2*i+j}.'
            T[p + 'ga'] = s[q + '0.norm.gamma']; T[p + 'gf'] = s[q + '1.net.0.gamma']; fin = f'layers.{i}.{j}.norm.gamma'
            if fin in s: T[p + 'gn'] = s[fin]
            if polar: T[p + 'sesgo'] = s[q + '0.pope_embed.bias']
            for a, z in (('qkv', '0.to_qkv.weight'), ('pu', '0.to_gates.weight'), ('pub', '0.to_gates.bias'), ('sal', '0.to_out.0.weight'), ('f1', '1.net.1.weight'), ('f1b', '1.net.1.bias'), ('f2', '1.net.4.weight'), ('f2b', '1.net.4.bias')): T[p + a] = s[q + z].astype(h)
    for f in range(fr):
        p = f'f{f}.'; T[p + 'g'] = s[f'band_split.to_features.{f}.0.gamma']; T[p + 'e'] = s[f'band_split.to_features.{f}.1.weight'].astype(h); T[p + 'eb'] = s[f'band_split.to_features.{f}.1.bias'].astype(h)
        for st in range(m.get('num_stems', 1)):
            q = f'mask_estimators.{st}.to_freqs.{f}.0.'; zs = sorted({int(k[len(q):].split('.')[0]) for k in s if k.startswith(q)})
            for a, z in zip('ab' if len(zs) == 2 else 'ahb', zs): T[f'{p}m{st}{a}'] = s[f'mask_estimators.{st}.to_freqs.{f}.0.{z}.weight'].astype(h); T[f'{p}m{st}{a}b'] = s[f'mask_estimators.{st}.to_freqs.{f}.0.{z}.bias'].astype(h)
    escribir(sys.argv[3], T); print(len(T), 'tablas;', fr, 'franjas;', T['cuadros'][0], 'cuadros')
