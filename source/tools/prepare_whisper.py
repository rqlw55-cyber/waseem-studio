"""Shrinks sherpa-onnx's MIT-licensed Whisper base export and exposes the cross-attention
needed for audio-based word timing. usage: prepare_whisper.py <srcdir> <outdir>"""
import onnx,sys,numpy as np,os
from onnx import helper as H,numpy_helper as N
src,out=sys.argv[1:3]
m=onnx.load(f'{src}/base-decoder.int8.onnx'); g=m.graph
E='textDecoder.token_embedding.weight'
w=next(i for i in g.initializer if i.name==E); a=N.to_array(w)
s=np.maximum(np.abs(a).max(1)/127,1e-8).astype(np.float32); q=np.clip(np.round(a/s[:,None]),-127,127).astype(np.int8)
g.initializer.remove(w)
g.initializer.extend([N.from_array(q,E+'_q'),N.from_array(s,E+'_s'),N.from_array(np.zeros(len(s),np.int8),E+'_z')])
g.node.insert(0,H.make_node('DequantizeLinear',[E+'_q',E+'_s',E+'_z'],[E],axis=0))
outs=[]
for l,h in {3:[1],4:[2,3,7],5:[1,2,4,6]}.items():
    g.initializer.append(N.from_array(np.array(h,np.int64),f'al_h{l}')); g.node.append(H.make_node('Gather',[f'/Softmax_{2*l+1}_output_0',f'al_h{l}'],[f'al_{l}'],axis=1)); outs.append(f'al_{l}')
g.node.append(H.make_node('Concat',outs,['align'],axis=1))
t=next((v for v in g.value_info if v.name=='/Softmax_7_output_0'),None)
g.output.append(H.make_tensor_value_info('align',onnx.TensorProto.FLOAT,[None,8,None,None]))
onnx.save(m,f'{out}/whisper-dec.onnx')
import shutil; shutil.copy(f'{src}/base-encoder.int8.onnx',f'{out}/whisper-enc.onnx'); shutil.copy(f'{src}/base-tokens.txt',f'{out}/whisper-tokens.txt')
