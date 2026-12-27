# Prepara el lector: del alfabeto de 18.710 signos deja solo los del español, y pasa los dos modelos al formato del motor (MNN)
import onnx,sys,numpy as np
from onnx import numpy_helper as nh
det,rec,sal=sys.argv[1:4]
m=onnx.load(rec); C=['']+[p.value for p in m.metadata_props if p.key=='character'][0].splitlines()+[' ']
Q="ABCDEFGHIJKLMNOPQRSTUVWXYZÁÉÍÓÚÜÑabcdefghijklmnopqrstuvwxyzáéíóúüñ0123456789¿?!.,;:-—'\"“”«»()…&/ "
idx=[0]+[C.index(c) for c in Q]; N=len(C); print(N,'->',len(idx))
n=0
for i in m.graph.initializer:
    a=nh.to_array(i)
    if N in a.shape: ax=a.shape.index(N); i.CopyFrom(nh.from_array(np.take(a,idx,axis=ax),i.name)); n+=1; print(i.name,a.shape)
for nd in m.graph.node:
    for at in nd.attribute:
        if at.type==onnx.AttributeProto.TENSOR:
            a=nh.to_array(at.t)
            if N in a.shape: print('nodo',nd.op_type,a.shape); ax=a.shape.index(N); at.t.CopyFrom(nh.from_array(np.take(a,idx,axis=ax))); n+=1
del m.graph.value_info[:]; 
for o in m.graph.output: o.type.tensor_type.shape.dim[2].dim_param='c'
onnx.save(m,sal+'/rec.onnx'); open(sal+'/signos.txt','w',encoding='utf-8').write(Q); print('cambios',n)
import collections; print(collections.Counter(x.op_type for x in m.graph.node)); print(collections.Counter(x.op_type for x in onnx.load(det).graph.node))
