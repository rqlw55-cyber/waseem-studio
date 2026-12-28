"""Camera + movers from path.json. usage: python 06_animate.py in.blend out.blend"""
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d
J=json.load(open(PR+'/scripts/path.json'));NF=1500
def track(K,sig):
    K=np.array(K,float);t=np.arange(-60,NF+60)/30;tt=np.clip(t,K[0,0],K[-1,0]);v=PchipInterpolator(K[:,0],K[:,1:],axis=0)(tt)
    # keep initial push alive before frame 1 so the shot starts already in motion
    v[:60]=v[60]+(v[61]-v[60])*np.arange(-60,0)[:,None]
    return gaussian_filter1d(v,sig,axis=0)[60:-60] if sig else v[60:-60]
def camtrack():
    v=track(J['cam'],J['smooth_frames']);yr=np.gradient(v[:,3])*30;sp=np.linalg.norm(np.gradient(v[:,:3],axis=0),axis=1)*30
    roll=np.clip(yr/90,-1,1)*np.clip(sp/1.2,0,1)*2.0;return v,gaussian_filter1d(roll,8)
def fr(t):return 1+round(30*t)
def curves(idb,path,idx,vals,act=None):
    idb.animation_data_create();a=idb.animation_data
    if not a.action:a.action=bpy.data.actions.new(idb.name+'_ACT')
    ac=a.action;f=ac.fcurves.find(path,index=idx)
    if f:ac.fcurves.remove(f)
    f=ac.fcurves.new(path,index=idx);f.keyframe_points.add(len(vals));co=np.stack([np.arange(1,len(vals)+1),vals],1).astype(np.float32);f.keyframe_points.foreach_set('co',co.ravel());f.keyframe_points.foreach_set('interpolation',[1]*len(vals));f.update();a.action_slot=ac.slots[0];return f
def keys(idb,path,idx,K):
    idb.animation_data_create();a=idb.animation_data
    if not a.action:a.action=bpy.data.actions.new(idb.name+'_ACT')
    f=a.action.fcurves.new(path,index=idx);f.keyframe_points.add(len(K))
    for kp,(t,v) in zip(f.keyframe_points,K):kp.co=(fr(t),v);kp.interpolation='SINE';kp.easing='EASE_IN_OUT'
    f.update();a.action_slot=a.action.slots[0]
if __name__=='__main__':
    bpy.ops.wm.open_mainfile(filepath=sys.argv[1]);s=bpy.context.scene;O=bpy.data.objects
    for o in O:
        if o.name.startswith(('MOVER','ELEVATOR','DRONE')):o.animation_data_clear();
    for n in('DRONE_CAMERA',):
        if n in O:O.remove(O[n])
    dr=O['ELEVATOR_DRIVE'];cd=bpy.data.cameras.new('DRONE_CAMERA');cam=link(O.new('DRONE_CAMERA',cd),'CAMERA');cam.parent=dr;cam.rotation_mode='QUATERNION';cd.lens=J['lens_mm'];cd.clip_start=.02;cd.clip_end=200;cd.dof.use_dof=True;s.camera=cam
    v,roll=camtrack();q=[];last=None
    for (x,y,z,yw,p),r in zip(v,roll):
        R=Matrix.Rotation(math.radians(-yw),4,'Z')@Matrix.Rotation(math.radians(90+p),4,'X')@Matrix.Rotation(math.radians(-r),4,'Z');k=R.to_quaternion()
        if last and k.dot(last)<0:k.negate()
        q.append(tuple(k));last=k
    q=np.array(q)
    for i in range(3):curves(cam,'location',i,v[:,i])
    for i in range(4):curves(cam,'rotation_quaternion',i,q[:,i])
    curves(cd,'dof.focus_distance',0,track(J['focus'],6)[:,0]);curves(cd,'dof.aperture_fstop',0,track(J['fstop'],4)[:,0]);curves(s,'view_settings.exposure',0,track(J['exposure'],8)[:,0])
    for n,(kind,K) in J['movers'].items():
        if kind=='rz':keys(O[n],'rotation_euler',2,[(t,math.radians(a)) for t,a in K])
        elif kind=='z':keys(O[n],'location',2,K)
        elif kind=='y':keys(O[n],'location',1,[(t,O[n].location.y*0+1.788+a) for t,a in K])
        elif kind=='slide':
            t_=n.replace('lift_','')
            keys(O[f'MOVER_lift_{t_}_L'],'location',0,[(t,-a) for t,a in K]);keys(O[f'MOVER_lift_{t_}_R'],'location',0,[(t,a) for t,a in K])
        elif kind=='lit':
            m=[m for m in O['button_1'].data.materials if m.name.startswith('b_1')][0]
            if 'LIT' in m.node_tree.nodes:keys(m.node_tree,'nodes["LIT"].inputs[0].default_value',0,K)
    s.frame_start,s.frame_end=1,NF;s.render.use_motion_blur=True;s.render.motion_blur_shutter=J['shutter'];s.render.fps=30
    for a,b in ((0,'01 facade'),(3,'02 families entrance'),(6,'03 licences'),(9,'05 lift door'),(11,'06 doors open'),(13,'07 turn right'),(16.5,'08 panel'),(18,'09 press 1'),(19,'doors close'),(21,'ascend'),(25,'10 F1 lobby'),(28,'11 F1 door'),(31,'12 corridor'),(34,'13 room door'),(37,'15 room'),(41,'16 table logo'),(44,'17 bell'),(46.5,'18 holder'),(49,'settle')):s.timeline_markers.new(b,frame=fr(a))
    t=bpy.data.texts.get('path.json') or bpy.data.texts.new('path.json');t.clear();t.write(open(PR+'/scripts/path.json').read())
    bpy.ops.wm.save_as_mainfile(filepath=sys.argv[2],compress=True);print('OK')
