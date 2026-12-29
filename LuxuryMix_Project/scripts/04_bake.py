"""Bakes path-traced irradiance (direct+indirect, no albedo) to light maps. Resumable: existing EXRs are skipped.
usage: python 04_bake.py scene.blend out_dir samples scale [name,name...]"""
import sys,os,time,math;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np,refcams,cv2
b,out,spp,scale=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4]);only=sys.argv[5].split(',') if len(sys.argv)>5 else None
os.makedirs(out,exist_ok=True);bpy.ops.wm.open_mainfile(filepath=b);s=bpy.context.scene;O=bpy.data.objects
SZ={'G_interior':4096,'F1_interior':4096,'EXT_building':4096,'CAB_interior':2048,'R1_sofa':2048,'TABLE_set':2048,'EXT_ground':2048,'HOLDER':1024,'EXT_neighbour':1024,'EXT_signband':1024,'button_1':128,'TABLE_logo':1024,'room_door_proxy':1024,'entrance_leaf':1024,'F1_door_leaf':1024}
SP={'EXT_ground':.6,'EXT_neighbour':.6,'TABLE_set':2,'HOLDER':2,'R1_sofa':1.5,'CAB_interior':2}
s.render.engine='CYCLES';c=s.cycles;c.use_denoising=False;c.max_bounces=8;c.diffuse_bounces=6;c.sample_clamp_indirect=4;c.use_adaptive_sampling=False;c.caustics_reflective=c.caustics_refractive=False;s.render.use_persistent_data=False
bk=s.render.bake;bk.use_pass_direct=bk.use_pass_indirect=True;bk.use_pass_color=False;bk.margin=8;bk.margin_type='EXTEND'
# neon / display materials do contribute; mask movers as needed
objs=[o for o in O if o.type=='MESH' and o.get('lm') in (1,4,5)]
objs.sort(key=lambda o:-SZ.get(o.name,512))
for o in objs:
    if only and o.name not in only:continue
    f=f'{out}/{o.name}.exr'
    if os.path.exists(f):continue
    t0=time.time();n=o.name
    refcams.pose(1);O['ELEVATOR_DRIVE'].location.z=4.0 if 'F1' in n else 0
    # statics are lit with hinged doors parked open & hidden, leaves are baked in their own open pose
    for m in('MOVER_entrance_door','MOVER_F1_door','MOVER_room1_door'):O[m].rotation_euler.z=math.radians(88)
    mv=[x for x in O if x.type=='MESH' and x.parent and x.parent.name in('MOVER_entrance_door','MOVER_F1_door','MOVER_room1_door')]
    for x in mv:x.hide_render=x.parent!=o.parent
    if n!='room_door_proxy':O['room_door_proxy'].hide_render=True
    else:
        for x in('room_door_core','room_door_skin_front','room_door_skin_back','room_door_core_trim'):O[x].hide_render=True
    bpy.ops.object.select_all(action='DESELECT');bpy.context.view_layer.objects.active=o;o.select_set(True)
    if 'LM' not in o.data.uv_layers:
        u=o.data.uv_layers.new(name='LM');o.data.uv_layers.active=u
        if n!='room_door_proxy':
            bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.0016 if SZ.get(n,512)>=2048 else .006,area_weight=0,correct_aspect=True,scale_to_bounds=False);bpy.ops.object.mode_set(mode='OBJECT')
            uv=np.empty(len(o.data.loops)*2,np.float32);u=o.data.uv_layers['LM'];u.data.foreach_get('uv',uv);np.save(f'{out}/{n}.uv.npy',uv);np.save(f'{out}/{n}.cnt.npy',np.array([p.loop_total for p in o.data.polygons]))
    u=o.data.uv_layers['LM'];o.data.uv_layers.active=u
    N=max(64,int(SZ.get(n,512)*scale));im=bpy.data.images.new('LM_'+n,N,N,float_buffer=True,alpha=False)
    for m in o.data.materials:
        nd=m.node_tree.nodes.get('BK') or m.node_tree.nodes.new('ShaderNodeTexImage');nd.name='BK';nd.image=im;m.node_tree.nodes.active=nd
    c.samples=max(8,int(spp*SP.get(n,1)));bpy.ops.object.bake(type='DIFFUSE',margin=8)
    a=np.empty(N*N*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(N,N,4)[...,:3]
    np.save(f'{out}/{n}.raw.npy',a.astype(np.float16));cv2.imwrite(f'{out}/{n}.png',np.clip(a[::-1,:,::-1]**(1/2.2)*255,0,255).astype(np.uint8))
    s2=s.render.image_settings;s2.file_format='OPEN_EXR';s2.color_depth='16';s2.exr_codec='ZIP';im.save_render(f,scene=s)
    bpy.data.images.remove(im);print('BAKED',n,N,c.samples,round(time.time()-t0,1),flush=True)
