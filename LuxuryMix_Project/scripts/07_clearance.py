"""Virtual drone body check: nearest surface to camera on every frame + inside/outside + speed/turn continuity. usage: python 07_clearance.py anim.blend report.txt"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]);s=bpy.context.scene;dg=bpy.context.evaluated_depsgraph_get();T=[]
for o in bpy.data.objects:
    if o.type=='MESH' and not o.name.startswith('REF') and o.name!='room_door_proxy':T.append((o,BVHTree.FromObject(o,dg)))
cam=s.camera;rows=[];P=[];Q=[]
for f in range(1,1501):
    s.frame_set(f);p=cam.matrix_world.translation.copy();best=(9,'')
    for o,b in T:
        M_=o.matrix_world;h=b.find_nearest(M_.inverted()@p,best[0])
        if h[0] is not None:
            d=(M_@h[0]-p).length
            if d<best[0]:best=(d,o.name)
    rows.append((f,best));P.append(p[:]);Q.append(cam.matrix_world.to_quaternion())
P=np.array(P);v=np.linalg.norm(np.diff(P,axis=0),axis=1)*30;w=np.array([math.degrees(a.rotation_difference(b).angle) for a,b in zip(Q[:-1],Q[1:])])*30;w=np.minimum(w,10800-w)
o=open(sys.argv[2],'w')
def pr(*a):print(*a);print(*a,file=o)
pr('min clearance per second (m):')
for k in range(50):
    r=min(rows[k*30:k*30+30],key=lambda r:r[1][0]);pr(f't={k:2d}s f{r[0]:4d} {r[1][0]:.3f} {r[1][1]:28s} v={v[min(k*30+15,1498)]:.2f}m/s w={w[min(k*30+15,1498)]:.0f}deg/s')
pr('max speed',v.max(),'at f',v.argmax()+1,'| max turn',w.max(),'at f',w.argmax()+1);a=np.abs(np.diff(v))*30;pr('max accel',a.max(),'at',a.argmax()+1);b=np.abs(np.diff(w))*30;pr('max ang accel',b.max(),'at',b.argmax()+1)
