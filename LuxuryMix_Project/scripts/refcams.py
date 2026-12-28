import bpy,math
# n:(x,y,z,yaw(+ = clockwise from +Y),pitch,lens,shiftY)
RC={1:(0.05,-17.6,1.42,0,0,24,.11),2:(-4.4,-4.2,1.75,0,0,24,0),3:(-5.55,.55,1.55,25,-3,24,0),4:(-4.12,3.22,1.75,150,-14,16,0),5:(-3.2,5.75,1.35,180,0,24,0),6:(-3.25,4.4,1.35,180,0,24,0),7:(-3.35,.95,1.35,0,0,20,0),
8:(-3.55,1.15,1.62,-28,-38,20,0),9:(-3.3,1.10,1.70,-4,-32,18,0),10:(-3.2,1.2,5.5,0,-6,20,0),11:(-3.0,4.95,5.5,14,-8,20,0),12:(-3.0,5.35,5.55,98,-3,20,0),13:(-.35,6.0,5.40,180,0,24,0),14:(-.05,5.35,5.35,190,-10,24,0),
15:(.45,4.55,6.05,214,-26,18,0),16:(-.285,2.425,5.62,9.3,-43.5,17.2,0),17:(.03,2.62,4.84,31,-47,26,0),18:(-.23,2.42,4.90,14,-28,24,0)}
def make(coll='REF_CAMERAS'):
    c=bpy.data.collections.get(coll) or bpy.data.collections.new(coll)
    if c.name not in bpy.context.scene.collection.children:bpy.context.scene.collection.children.link(c)
    for i,(x,y,z,yw,p,l,sh) in RC.items():
        if f'REF_{i:02}' in bpy.data.objects:continue
        cd=bpy.data.cameras.new(f'REF_{i:02}');cd.lens=l;cd.shift_y=sh;cd.clip_start=.02;cd.clip_end=300;o=bpy.data.objects.new(f'REF_{i:02}',cd);c.objects.link(o);o.location=(x,y,z);o.rotation_euler=(math.radians(90+p),0,math.radians(-yw))
def pose(i):
    """door poses that match the photo"""
    O=bpy.data.objects;f=lambda n:O[n]
    lift=.43 if i in(6,7,10) else 0;tag='F1' if i>=10 else 'G';O['ELEVATOR_DRIVE'].location.z=4 if i>=10 else 0
    for t in('cab','landing_G','landing_F1'):
        o=lift if t in('cab','landing_'+tag) else 0;f(f'MOVER_lift_{t}_L').location.x=-o;f(f'MOVER_lift_{t}_R').location.x=o
    f('MOVER_entrance_door').rotation_euler.z=math.radians(88) if i==3 else 0
    f('MOVER_F1_door').rotation_euler.z=math.radians(88) if i>10 else 0;f('MOVER_room1_door').rotation_euler.z=math.radians(88) if i>13 else 0
