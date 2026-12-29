"""Light-map clean-up. usage: python 04b_denoise.py raw_dir out_dir
1 true UV coverage; texels sealed inside other geometry (exactly 0) are treated as gutter -> no jagged dark leaks at skirtings
2 OIDN   3 where OIDN kept grain (chart borders / dark corners) fall back to a per-chart normalised blur of the raw bake"""
import sys,os,glob,bpy,cv2,numpy as np,shutil
from scipy.ndimage import distance_transform_edt
rd,od=sys.argv[1:3];os.makedirs(od,exist_ok=True);bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
s.camera=bpy.data.objects.new('c',bpy.data.cameras.new('c'));s.collection.objects.link(s.camera)
s.use_nodes=True;nt=s.node_tree;nt.nodes.clear();i=nt.nodes.new('CompositorNodeImage');d=nt.nodes.new('CompositorNodeDenoise');c=nt.nodes.new('CompositorNodeComposite');d.use_hdr=True;nt.links.new(i.outputs[0],d.inputs[0]);nt.links.new(d.outputs[0],c.inputs[0])
s.render.engine='CYCLES';s.cycles.samples=1;s.view_settings.view_transform='Standard';im=s.render.image_settings;im.file_format='OPEN_EXR';im.color_mode='RGB';s.render.resolution_percentage=100
def write(a,o,codec):
    N=a.shape[0];g=bpy.data.images.new('t',N,N,float_buffer=True,alpha=False);g.colorspace_settings.name='Linear Rec.709';g.pixels.foreach_set(np.dstack([a,np.ones((N,N),np.float32)]).astype(np.float32).ravel());g.update();return g
def oidn(a):
    N=a.shape[0];g=write(a,None,None);i.image=g;s.render.resolution_x=s.render.resolution_y=N;p=od+'/_t.exr';im.color_depth='32';im.exr_codec='NONE';s.render.filepath=p;bpy.ops.render.render(write_still=True);bpy.data.images.remove(g)
    r=bpy.data.images.load(p);r.colorspace_settings.name='Linear Rec.709';b=np.empty(N*N*4,np.float32);r.pixels.foreach_get(b);bpy.data.images.remove(r);os.remove(p);return b.reshape(N,N,4)[...,:3]
def fill(a,m):
    ix=distance_transform_edt(~m,return_distances=False,return_indices=True);return a[ix[0],ix[1]]
B=lambda x,q:cv2.GaussianBlur(x,(0,0),q,borderType=cv2.BORDER_CONSTANT)
for f in sorted(glob.glob(rd+'/*.raw.npy')):
    n=os.path.basename(f)[:-8];o=f'{od}/{n}.exr';uvf=f'{rd}/{n}.uv.npy'
    if os.path.exists(uvf):shutil.copy(uvf,f'{od}/{n}.uv.npy')
    if os.path.exists(o):continue
    a=np.load(f).astype(np.float32);N=a.shape[0];a=np.minimum(a,np.percentile(a,99.9)*1.3)
    if os.path.exists(uvf) and N>=512:
        uv=np.load(uvf).reshape(-1,2);cnt=np.load(f'{rd}/{n}.cnt.npy');cov=np.zeros((N,N),np.uint8);k=0
        for q in cnt:cv2.fillPoly(cov,[np.round(uv[k:k+q]*N*16-8).astype(np.int32)],1,shift=4);k+=q
        dead=((a.max(2)<=1e-6)&(cov>0)).astype(np.uint8);dead=cv2.morphologyEx(dead,cv2.MORPH_OPEN,np.ones((2,2),np.uint8));dead=cv2.dilate(dead,np.ones((5,5),np.uint8))
        m=(cov>0)&(dead==0);nl,lab,st,_=cv2.connectedComponentsWithStats(cov,connectivity=8);b=oidn(fill(a,m));w=np.full_like(b,0);w[:]=b
        for j in range(1,nl):
            x,y,ww,hh,ar=st[j]
            if ar<6:continue
            sl=(slice(y,y+hh),slice(x,x+ww));M_=(lab[sl]==j)&m[sl]
            if not M_.any():continue
            K=M_.astype(np.float32);D=np.maximum(B(K,6.),1e-4);g=B(a[sl]*K[...,None],6.)/D[...,None];l=b[sl].mean(2);lg=B(l*K,2.5)/np.maximum(B(K,2.5),1e-4)
            sp=B(np.abs(l-lg)*K,5.)/np.maximum(B(K,5.),1e-4)/np.maximum(lg,.02);t=np.clip((sp-.018)/.03,0,1)[...,None];r=b[sl]*(1-t)+g*t;w[sl][M_]=r[M_]
        b=fill(w,m)
    else:
        m=a.max(2)>0;b=oidn(fill(a,m) if m.any() and not m.all() else a)
    if n=='G_interior':b=np.where(b>.32,.32+(b-.32)/(1+(b-.32)/.24),b)  # soft shoulder on the stair hot-spot
    if not n.startswith('EXT'):b=b*np.array([.96,1,1.12] if 'cab' in n or 'lift' in n else [.89,1,1.15],np.float32)  # white-balance trim to the references
    g=write(b,None,None);im.color_depth='16';im.exr_codec='DWAA';im.quality=92;g.save_render(o,scene=s);bpy.data.images.remove(g);print('DN',n,N,round(os.path.getsize(o)/1e6,2),flush=True)
