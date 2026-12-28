"""OIDN-denoise the baked maps (gutter filled first so chart borders stay clean). usage: python 04b_denoise.py raw_dir out_dir"""
import sys,os,glob,bpy,numpy as np,shutil
from scipy.ndimage import distance_transform_edt
rd,od=sys.argv[1:3];os.makedirs(od,exist_ok=True);bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
s.camera=bpy.data.objects.new('c',bpy.data.cameras.new('c'));s.collection.objects.link(s.camera)
s.use_nodes=True;nt=s.node_tree;nt.nodes.clear();i=nt.nodes.new('CompositorNodeImage');d=nt.nodes.new('CompositorNodeDenoise');c=nt.nodes.new('CompositorNodeComposite');d.use_hdr=True;nt.links.new(i.outputs[0],d.inputs[0]);nt.links.new(d.outputs[0],c.inputs[0])
s.render.engine='CYCLES';s.cycles.samples=1;s.view_settings.view_transform='Standard';im=s.render.image_settings;im.file_format='OPEN_EXR';im.color_depth='16';im.exr_codec='DWAA';im.color_mode='RGB';im.quality=92;s.render.resolution_percentage=100
for f in sorted(glob.glob(rd+'/*.raw.npy')):
    n=os.path.basename(f)[:-8];o=f'{od}/{n}.exr'
    if os.path.exists(f'{rd}/{n}.uv.npy'):shutil.copy(f'{rd}/{n}.uv.npy',f'{od}/{n}.uv.npy')
    if os.path.exists(o):continue
    a=np.load(f).astype(np.float32);N=a.shape[0];m=a.max(2)<=0
    if m.any() and not m.all():
        ix=distance_transform_edt(m,return_distances=False,return_indices=True);a=a[ix[0],ix[1]]
    a=np.minimum(a,np.percentile(a,99.95)*1.5)
    if not n.startswith('EXT'):a=a*np.array([.96,1,1.12],np.float32)  # white-balance trim to the references
    g=bpy.data.images.new('t',N,N,float_buffer=True,alpha=False);g.colorspace_settings.name='Linear Rec.709';g.pixels.foreach_set(np.dstack([a,np.ones((N,N),np.float32)]).ravel());g.update();i.image=g
    s.render.resolution_x=s.render.resolution_y=N;s.render.filepath=o;bpy.ops.render.render(write_still=True);bpy.data.images.remove(g);print('DN',n,N,round(os.path.getsize(o)/1e6,2),flush=True)
