"""Rewires every material: final = albedo x baked light map (emission) + glossy reflection. usage: python 05_finalize.py scene.blend bake_dir out.blend"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import refcams
b,bd,out=sys.argv[1:4];bpy.ops.wm.open_mainfile(filepath=b);s=bpy.context.scene;O=bpy.data.objects
# exposure trim per zone (linear gain on baked light)
GAIN={'EXT':1.0,'G':1.0,'CAB':1.0,'F1':1.0,'R1':1.0,'TABLE':1.0}
import json
gp=os.path.join(PR,'scripts','gains.json')
if os.path.exists(gp):GAIN.update(json.load(open(gp)))
def zone(n):
    if n.startswith('EXT'):return 'EXT'
    if n.startswith(('G_','entrance','lift_landing_G')):return 'G'
    if n.startswith(('CAB','lift_cab','button')):return 'CAB'
    if n.startswith(('F1','lift_landing_F1')):return 'F1'
    if n.startswith(('TABLE','HOLDER')):return 'TABLE'
    return 'R1'
gn={}
def gain(z,nt):
    if z not in gn:
        g=bpy.data.node_groups.new('EXPOSURE_'+z,'ShaderNodeTree');g.interface.new_socket('gain',in_out='OUTPUT',socket_type='NodeSocketFloat');v=g.nodes.new('ShaderNodeValue');v.name='V';v.outputs[0].default_value=GAIN[z];go=g.nodes.new('NodeGroupOutput');g.links.new(v.outputs[0],go.inputs[0]);gn[z]=g
    n=nt.nodes.new('ShaderNodeGroup');n.node_tree=gn[z];return n.outputs[0]
SPEC={'steel':.36,'steel_d':.3,'ash':.4,'gold':.35}
def final(base,oname,lmimg):
    key=f'{base}@{oname}'
    m=bpy.data.materials.get(key)
    if m:return m
    m=bpy.data.materials[base].copy();m.name=key;nt=m.node_tree;L=nt.links.new;N=nt.nodes
    for x in list(N):
        if x.name=='BK' or x.type in('BSDF_DIFFUSE','EMISSION'):N.remove(x)
    col=N['COL'];col=col.outputs[2] if col.type=='MIX' else col.outputs[0];lm=M[base][6];f0,r=M[base][4],M[base][5]
    em=N.new('ShaderNodeEmission');em.name='EM'
    if lm==1 and lmimg:
        uv=N.new('ShaderNodeUVMap');uv.uv_map='LM';t=N.new('ShaderNodeTexImage');t.image=lmimg;t.interpolation='Linear';t.name='LIGHTMAP';L(uv.outputs[0],t.inputs[0])
        mx=N.new('ShaderNodeVectorMath');mx.operation='MULTIPLY';L(col,mx.inputs[0]);L(t.outputs[0],mx.inputs[1]);L(mx.outputs[0],em.inputs[0]);L(gain(zone(oname),nt),em.inputs[1])
    else:
        L(col,em.inputs[0]);em.inputs[1].default_value=1
        if lm==0 and base not in('glass',):em.inputs[1].default_value=.8
    if base=='signband':
        t=N.new('ShaderNodeTexImage');t.image=img('e_sign');t.name='SIGN_GLOW';uv=N.new('ShaderNodeUVMap');uv.uv_map='UV';L(uv.outputs[0],t.inputs[0]);e2=N.new('ShaderNodeEmission');e2.inputs[1].default_value=1.7;L(t.outputs[0],e2.inputs[0]);ad=N.new('ShaderNodeAddShader');L(em.outputs[0],ad.inputs[0]);L(e2.outputs[0],ad.inputs[1]);sh=ad.outputs[0]
    else:sh=em.outputs[0]
    if f0>0:
        g=N.new('ShaderNodeBsdfAnisotropic');g.inputs['Roughness'].default_value=r;g.name='GLOSS'
        if base in SPEC:
            g.inputs['Color'].default_value=(.95,.88,.78,1);mix=N.new('ShaderNodeMixShader');mix.inputs[0].default_value=SPEC[base];L(sh,mix.inputs[1]);L(g.outputs[0],mix.inputs[2]);sh=mix.outputs[0]
        else:
            fr=N.new('ShaderNodeFresnel');fr.inputs[0].default_value=(1+f0**.5)/(1-f0**.5);mu=N.new('ShaderNodeMath');mu.operation='MULTIPLY';mu.inputs[1].default_value=1 if r<.2 else .8;L(fr.outputs[0],mu.inputs[0])
            mix=N.new('ShaderNodeMixShader');L(mu.outputs[0],mix.inputs[0]);L(sh,mix.inputs[1]);L(g.outputs[0],mix.inputs[2]);sh=mix.outputs[0]
    if lm==2 and base in('e_lampw','e_lampy'):em.inputs[1].default_value=1
    L(sh,N['OUT'].inputs[0]);m.cycles.emission_sampling='NONE';return m
def lmimg(n):
    im=bpy.data.images.get('LM_'+n)
    if not im:im=bpy.data.images.load(f'{bd}/{n}.exr');im.name='LM_'+n;im.colorspace_settings.name='Linear Rec.709'
    return im
for o in list(O):
    if o.type!='MESH':continue
    k=o.get('lm');n=o.name;me=o.data;im=None
    if k in(1,4,5):
        im=lmimg(n);uv=np.load(f'{bd}/{n}.uv.npy') if os.path.exists(f'{bd}/{n}.uv.npy') else None
        u=me.uv_layers.get('LM') or me.uv_layers.new(name='LM')
        if uv is not None:u.data.foreach_set('uv',uv)
        else:me.uv_layers['LM'].data.foreach_set('uv',np.array([c for l in me.uv_layers['UV'].data for c in l.uv],np.float32))
    if k==3:  # perforated skins share the slab proxy light map through planar coordinates
        im=lmimg('room_door_proxy');co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3);li=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',li);c=co[li];U=-c[:,0]/.905*.5;fr='front' in n
        if not fr:U=1-U
        u=me.uv_layers.get('LM') or me.uv_layers.new(name='LM');uv=np.stack([np.clip(U,.004,.996),np.clip((c[:,2]-.02)/1.98,.004,.996)],1).astype(np.float32);u.data.foreach_set('uv',uv.ravel())
    for i,sl in enumerate(me.materials):me.materials[i]=final(sl.name.split('@')[0],n if k!=3 else 'room_door_skin',im)
if 'room_door_proxy' in O:bpy.data.objects.remove(O['room_door_proxy'])
# button 1: off/on mix
B=O['button_1'];mt=[m for m in B.data.materials if m.name.startswith('b_1')][0];nt=mt.node_tree;N=nt.nodes;L=nt.links.new
e=N.new('ShaderNodeEmission');t=N.new('ShaderNodeTexImage');t.image=img('btn_1_on');uv=N.new('ShaderNodeUVMap');uv.uv_map='UV';L(uv.outputs[0],t.inputs[0]);L(t.outputs[0],e.inputs[0]);e.inputs[1].default_value=1.05
mx=N.new('ShaderNodeMixShader');mx.name='LIT';src=N['OUT'].inputs[0].links[0].from_socket;L(src,mx.inputs[1]);L(e.outputs[0],mx.inputs[2]);L(mx.outputs[0],N['OUT'].inputs[0]);mx.inputs[0].default_value=0
bpy.data.collections['LAMPS_bake_only'].hide_render=True;bpy.data.collections['LAMPS_bake_only'].hide_viewport=True
for o in O:
    if o.type=='LIGHT':o.hide_render=True
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.0009,.0011,.0018,1)
s.render.engine='CYCLES';c=s.cycles;c.max_bounces=2;c.glossy_bounces=2;c.diffuse_bounces=0;c.transmission_bounces=0;c.use_light_tree=False;c.sample_clamp_indirect=.8;c.pixel_filter_type='BLACKMAN_HARRIS'
s.view_settings.view_transform='Standard';s.render.resolution_x,s.render.resolution_y=1920,1080;s.render.fps=30;s.render.use_persistent_data=True;refcams.make()
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=out,compress=True);print('SAVED',out,os.path.getsize(out)/1e6)
