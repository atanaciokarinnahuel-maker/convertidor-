"""Comprueba que el modelo MNN dé lo mismo que el ONNX original."""
import sys, numpy as np, onnxruntime as ort, MNN, MNN.expr as F, MNN.nn as nn
N = 343980; g = np.random.default_rng(1); x = (g.normal(size=(1, 2, N)) * .1 + .01).astype('f4'); z = (g.normal(size=(1, 4, 2048, 336)) * .05).astype('f4')
a = ort.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider']).run(None, {'mezcla': x, 'espectro': z})
m = lambda v: (v.mean(), v.std(ddof=1)); (mx, sx), (mz, sz) = m(x), m(z)
rt = nn.create_runtime_manager(({'backend': 'CPU', 'precision': 'normal', 'numThread': 4},)); red = nn.load_module_from_file(sys.argv[2], ['mezcla', 'espectro'], ['frecuencia', 'tiempo'], runtime_manager=rt)
def en(v, s): p = F.placeholder(list(s), F.NCHW); p.write(v.astype('f4')); return p
b = [np.array(o.read()) for o in red.forward([en((x - mx) / (1e-5 + sx), x.shape), en((z - mz) / (1e-5 + sz), z.shape)])]
for n, p, q in zip(('frecuencia', 'tiempo'), a, (b[0] * sz + mz, b[1] * sx + mx)):
    q = q.reshape(p.shape); d = 10 * np.log10((p ** 2).sum() / ((p - q) ** 2).sum()); print(f'::notice::{n}: parecido con el original {d:.1f} dB'); assert d > 35
