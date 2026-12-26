"""Exporta HT-Demucs de 6 pistas (Meta, licencia MIT) a ONNX, para correrlo dentro del teléfono.

La transformada de Fourier queda afuera del modelo (la hace separador/separar.cpp): así el archivo pesa
menos de la mitad y corre más rápido. Los pesos se guardan en 16 bits y se calculan en 32.
"""
import copy, sys, types
import numpy as np
import onnx
import torch
import torch.nn as nn
import torch.nn.functional as F
from demucs.pretrained import get_model
from demucs_onnx.export.pos_embed import disable_random_pos_shift
from demucs_onnx.export.segment import coerce_segment_to_float

N = 343980          # 7,8 segundos a 44100 Hz
TROZOS = 6          # la atención se calcula por partes para usar menos memoria


def atencion(self, query, key, value, key_padding_mask=None, need_weights=True, attn_mask=None,
             average_attn_weights=True, is_causal=False):
    if self.batch_first:
        query, key, value = (x.transpose(0, 1) for x in (query, key, value))
    lq, b, dim = query.shape
    lk = key.shape[0]
    h = self.num_heads
    d = dim // h
    wq, wk, wv = self.in_proj_weight.chunk(3, dim=0)
    bq, bk, bv = self.in_proj_bias.chunk(3, dim=0) if self.in_proj_bias is not None else (None,) * 3
    q = F.linear(query, wq, bq).view(lq, b * h, d).transpose(0, 1) * d ** -0.5
    k = F.linear(key, wk, bk).view(lk, b * h, d).permute(1, 2, 0)
    v = F.linear(value, wv, bv).view(lk, b * h, d).transpose(0, 1)
    paso = -(-lq // TROZOS)
    sal = [torch.bmm(F.softmax(torch.bmm(q[:, i:i + paso], k), dim=-1), v) for i in range(0, lq, paso)]
    s = torch.cat(sal, dim=1).transpose(0, 1).contiguous().view(lq, b, dim)
    s = self.out_proj(s)
    return (s.transpose(0, 1) if self.batch_first else s), None


class Nucleo(nn.Module):
    """El modelo sin la transformada: recibe el audio y su espectro, devuelve las dos ramas por separado."""

    def __init__(self, m):
        super().__init__()
        self.m = m
        m._spec = types.MethodType(lambda s, x: self._mag, m)
        m._magnitude = types.MethodType(lambda s, z: z, m)
        m._mask = types.MethodType(lambda s, z, x: x, m)

        def ispec(s, z, length=0, scale=0):
            self._freq = z
            return z.new_zeros(1)
        m._ispec = types.MethodType(ispec, m)

    def forward(self, mezcla, espectro):
        self._mag = espectro
        tiempo = self.m(mezcla)
        return self._freq, tiempo


def pesos_16(origen, destino):
    """Guarda los pesos grandes en 16 bits, con una conversión a 32 al cargarlos."""
    m = onnx.load(origen)
    g = m.graph
    nuevos, casts = [], []
    for t in g.initializer:
        a = onnx.numpy_helper.to_array(t)
        if a.dtype == np.float32 and a.size > 512:
            nuevos.append(onnx.numpy_helper.from_array(a.astype(np.float16), t.name + "_16"))
            casts.append(onnx.helper.make_node("Cast", [t.name + "_16"], [t.name], to=onnx.TensorProto.FLOAT))
        else:
            nuevos.append(t)
    # Constantes sueltas dentro del grafo
    nodos = []
    for n in g.node:
        if n.op_type == "Constant" and n.attribute[0].name == "value":
            a = onnx.numpy_helper.to_array(n.attribute[0].t)
            if a.dtype == np.float32 and a.size > 512:
                k = n.output[0]
                nuevos.append(onnx.numpy_helper.from_array(a.astype(np.float16), k + "_16"))
                casts.append(onnx.helper.make_node("Cast", [k + "_16"], [k], to=onnx.TensorProto.FLOAT))
                continue
        nodos.append(n)
    del g.initializer[:]
    g.initializer.extend(nuevos)
    del g.node[:]
    g.node.extend(casts + nodos)
    onnx.save(m, destino)


def main(destino):
    bolsa = get_model("htdemucs_6s")
    m = bolsa.models[0].eval()
    print("pistas:", m.sources, "parametros:", sum(p.numel() for p in m.parameters()))
    torch.manual_seed(0)
    x = torch.randn(1, 2, N) * .1
    with torch.no_grad():
        original = m(x)
        z = m._spec(x)
        mag = m._magnitude(z)
        p = copy.deepcopy(m)
        coerce_segment_to_float(p)
        disable_random_pos_shift(p)
        for c in p.modules():
            if isinstance(c, nn.MultiheadAttention):
                c.forward = types.MethodType(atencion, c)
        nuc = Nucleo(p).eval()
        freq, tiempo = nuc(x, mag)
        junto = tiempo + m._ispec(m._mask(z, freq), N)
        print("diferencia sin la transformada:", float((junto - original).abs().max()))
        assert float((junto - original).abs().max()) < 1e-4
        torch.onnx.export(nuc, (x, mag), "/tmp/nucleo.onnx", opset_version=17, input_names=["mezcla", "espectro"],
                          output_names=["frecuencia", "tiempo"], do_constant_folding=True, dynamo=False)
    pesos_16("/tmp/nucleo.onnx", destino)
    onnx.checker.check_model(destino)
    import onnxruntime as ort
    s = ort.InferenceSession(destino, providers=["CPUExecutionProvider"])
    f2, t2 = s.run(None, {"mezcla": x.numpy(), "espectro": mag.numpy()})
    with torch.no_grad():
        otra = torch.from_numpy(t2) + m._ispec(m._mask(z, torch.from_numpy(f2)), N)
    d = float((otra - original).abs().max())
    import os
    print("diferencia ONNX:", d, "MB:", os.path.getsize(destino) / 1e6, "forma:", f2.shape, t2.shape)
    assert d < 5e-3


if __name__ == "__main__":
    main(sys.argv[1])
