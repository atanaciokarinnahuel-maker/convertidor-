"""Prepara el modelo para MNN: resuelve lo que es constante y saca afuera la normalización (esas cuentas pierden precisión en 16 bits)."""
import sys, collections, onnx, onnxslim
m = onnxslim.slim(onnx.load(sys.argv[1]))
g = m.graph; hechos = {o: n for n in g.node for o in n.output}; usos = collections.defaultdict(list)
for n in g.node:
    for i in n.input: usos[i].append(n)
def tras(e):  # (x - media) / (1e-5 + desvío): devuelve la salida de esa división
    resta = [n for n in usos[e] if n.op_type == 'Sub' and any(d.op_type == 'Div' for d in usos[n.output[0]])]
    for r in resta:
        for d in usos[r.output[0]]:
            if d.op_type == 'Div' and any(c.op_type == 'Conv' for c in usos[d.output[0]]): return d.output[0]
    raise SystemExit('no encontré la normalización de ' + e)
def antes(s):  # x * desvío + media: devuelve x
    n = hechos[s]
    while n.op_type in ('Identity', 'Cast', 'Reshape'): n = hechos[n.input[0]]
    assert n.op_type == 'Add', n.op_type
    for i in n.input:
        k = hechos.get(i)
        if k is not None and k.op_type == 'Mul':
            for j in k.input:
                if j in hechos and hechos[j].op_type in ('Reshape', 'Conv', 'ConvTranspose', 'Slice'): return j
    raise SystemExit('no encontré la salida ' + s)
ent = [tras('mezcla'), tras('espectro')]; sal = [antes('frecuencia'), antes('tiempo')]
print(ent, sal)
onnx.save(onnx.shape_inference.infer_shapes(m), '/tmp/s.onnx')
onnx.utils.extract_model('/tmp/s.onnx', '/tmp/e.onnx', ent, sal, check_model=False)
e = onnx.load('/tmp/e.onnx'); nuevos = dict(zip(ent + sal, ['mezcla', 'espectro', 'frecuencia', 'tiempo']))
for n in e.graph.node:
    for l in (n.input, n.output):
        for k, v in enumerate(l):
            if v in nuevos: l[k] = nuevos[v]
for v in list(e.graph.input) + list(e.graph.output): v.name = nuevos.get(v.name, v.name)
del e.graph.value_info[:]
onnx.save(e, sys.argv[2]); print(collections.Counter(n.op_type for n in e.graph.node))
for v in list(e.graph.input) + list(e.graph.output): print(v.name, [d.dim_value for d in v.type.tensor_type.shape.dim])
# lo que se repite en un eje se guarda una sola vez (el motor lo expande solo al sumar)
import numpy as np
from onnx import numpy_helper as nh
usos = collections.defaultdict(list)
for n in e.graph.node:
    for i in n.input: usos[i].append(n)
for t in e.graph.initializer:
    if len(t.dims) < 2 or np.prod(t.dims) < 1e6 or any(n.op_type not in ('Add', 'Mul') for n in usos[t.name]): continue
    a = nh.to_array(t); 
    for eje in range(a.ndim):
        if a.shape[eje] > 1 and np.array_equal(a, np.repeat(a.take([0], eje), a.shape[eje], eje)): a = a.take([0], eje)
    if a.size < np.prod(t.dims): print('achicado', t.name, list(t.dims), a.shape); t.CopyFrom(nh.from_array(np.ascontiguousarray(a), t.name))
onnx.save(e, sys.argv[2])
