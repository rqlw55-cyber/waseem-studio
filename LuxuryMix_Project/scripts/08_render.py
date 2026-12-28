"""Resumable PNG sequence. usage: python 08_render.py anim.blend frames_dir width samples start end [step]  (existing frames are skipped)"""
import bpy,sys,os,time
b,out,w,spp,a,z=sys.argv[1:7];st=int(sys.argv[7]) if len(sys.argv)>7 else 1
bpy.ops.wm.open_mainfile(filepath=b);s=bpy.context.scene;c=s.cycles;w=int(w);spp=int(spp)
c.samples=spp;c.use_adaptive_sampling=True;c.adaptive_threshold=.015;c.adaptive_min_samples=min(8,spp);c.use_denoising=False;c.seed=0;c.use_animated_seed=False
s.render.resolution_x,s.render.resolution_y=w,w*9//16;s.render.resolution_percentage=100;s.render.use_persistent_data=True;im=s.render.image_settings;im.file_format='PNG';im.color_mode='RGB';im.color_depth='8';im.compression=25
os.makedirs(out,exist_ok=True)
for f in range(int(a),int(z)+1,st):
    p=f'{out}/{f:04d}.png'
    if os.path.exists(p) and os.path.getsize(p)>1000:continue
    t=time.time();s.frame_set(f);s.render.filepath=p[:-4]+'.part.png';bpy.ops.render.render(write_still=True);os.replace(p[:-4]+'.part.png',p);print('F',f,round(time.time()-t,2),flush=True)
