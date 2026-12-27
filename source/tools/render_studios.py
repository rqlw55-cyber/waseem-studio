"""Original 3D studio sets, built and rendered procedurally with Blender Cycles.
usage: python render_studios.py <scene> <L|P> <outdir> [scale%] [samples]"""
import bpy, sys, math, random
from mathutils import Vector
name, orient, out = sys.argv[1:4]
scale = int(sys.argv[4]) if len(sys.argv)>4 else 100
samples = int(sys.argv[5]) if len(sys.argv)>5 else 96
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; random.seed(7)
FG=[]
fg_mode=False
def reg(o):
    if fg_mode: FG.append(o)
    return o
def mat(n,col,rough=.6,metal=0,bump=0,bscale=30,var=0,vscale=3,emit=0,stretch=None,coat=0,col2=None,alpha=None):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; N=t.nodes; L=t.links
    b=next(x for x in N if x.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if coat: b.inputs['Coat Weight'].default_value=coat
    if emit: b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=emit
    if var or bump:
        tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); L.new(tc.outputs['Object'],mp.inputs[0])
        if stretch: mp.inputs['Scale'].default_value=stretch
    if var:
        nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=vscale; nz.inputs['Detail'].default_value=9; nz.inputs['Roughness'].default_value=.62
        L.new(mp.outputs[0],nz.inputs['Vector'])
        r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[1].position=.68
        c2=col2 or tuple(max(0,c*(1-var)) for c in col)
        r.color_ramp.elements[0].color=(*c2,1); r.color_ramp.elements[1].color=(*col,1)
        L.new(nz.outputs[0],r.inputs[0]); L.new(r.outputs[0],b.inputs['Base Color'])
    if bump:
        n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=bscale; n2.inputs['Detail'].default_value=8
        L.new(mp.outputs[0],n2.inputs['Vector']); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.02
        L.new(n2.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
    return m
def box(x,y,z,sx,sy,sz,m,bev=.006,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=rot); o=bpy.context.object; o.scale=(sx,sy,sz)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=min(bev,min(sx,sy,sz)*.45); b.segments=3; b.harden_normals=False
        for p in o.data.polygons:p.use_smooth=True
        b.harden_normals=True
    o.data.materials.append(m); return reg(o)
def cyl(x,y,z,r,h,m,rot=(0,0,0),r2=None,v=64):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=(x,y,z),rotation=rot,vertices=v)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r,radius2=r2,depth=h,location=(x,y,z),rotation=rot,vertices=v,end_fill_type='NOTHING')
    o=bpy.context.object
    for p in o.data.polygons: p.use_smooth=len(p.vertices)<5
    o.data.materials.append(m); return reg(o)
def sph(x,y,z,r,m,s=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=(x,y,z),segments=48,ring_count=24); o=bpy.context.object; o.scale=s
    for p in o.data.polygons:p.use_smooth=True
    o.data.materials.append(m); return reg(o)
def rod(a,b,r,m):
    a,b=Vector(a),Vector(b); d=b-a; o=cyl(*((a+b)/2),r,d.length,m,v=24); o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); return o
def area(x,y,z,tx,ty,tz,sx,sy,e,col=(1,1,1)):
    d=bpy.data.lights.new('a','AREA'); d.shape='RECTANGLE'; d.size=sx; d.size_y=sy; d.energy=e; d.color=col
    o=bpy.data.objects.new('a',d); o.location=(x,y,z); o.rotation_euler=(Vector((tx,ty,tz))-o.location).to_track_quat('-Z','Y').to_euler()
    S.collection.objects.link(o); o.visible_camera=False; return o
def point(x,y,z,e,col,r=.04):
    d=bpy.data.lights.new('p','POINT'); d.energy=e; d.color=col; d.shadow_soft_size=r
    o=bpy.data.objects.new('p',d); o.location=(x,y,z); S.collection.objects.link(o); return o
WARM=(1,.62,.32); SOFT=(1,.82,.64); COOL=(.62,.79,1); DAY=(.84,.92,1)
def world(c,s):
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND'); b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=s
walnut=mat('walnut',(.21,.10,.05),.42,0,.12,60,.6,3,stretch=(9,9,.7)); oak=mat('oak',(.46,.29,.16),.5,0,.1,60,.4,3,stretch=(.7,9,9))
black=mat('blk',(.015,.015,.017),.45,0,.05,200); metal=mat('met',(.5,.5,.52),.28,1); brass=mat('brass',(.72,.48,.2),.3,1); darkmetal=mat('dm',(.05,.05,.055),.35,.9)
def shade_mat(col,e): return mat('shade',col,.8,emit=e)
def books(x0,x1,y,z,h=.25):
    x=x0
    pal=[(.33,.09,.06),(.07,.12,.17),(.62,.56,.45),(.08,.13,.09),(.45,.27,.1),(.03,.03,.035),(.5,.48,.45),(.16,.07,.05)]
    while x<x1-.02:
        w=random.uniform(.018,.045); hh=h*random.uniform(.72,1); 
        if random.random()<.1: x+=random.uniform(.05,.12); continue
        box(x+w/2,y+random.uniform(-.01,.015),z+hh/2,w*.94,.17,hh,mat('bk',random.choice(pal),.7,0,.05,90),.003); x+=w
def vase(x,y,z,s,m):
    pts=[(.0,0),(.05,0),(.075,.05),(.08,.1),(.06,.17),(.03,.21),(.035,.25),(.028,.25)]
    me=bpy.data.meshes.new('v'); me.from_pydata([(p[0]*s,0,p[1]*s) for p in pts],[(i,i+1) for i in range(len(pts)-1)],[]); o=bpy.data.objects.new('v',me); S.collection.objects.link(o); o.location=(x,y,z)
    k=o.modifiers.new('s','SCREW'); k.steps=48; k.render_steps=48; k.use_smooth_shade=True; q=o.modifiers.new('q','SUBSURF'); q.levels=q.render_levels=2; me.materials.append(m); return reg(o)
def plant(x,y,z,h,n=26,spread=.5,pot=True):
    leaf=mat('leaf',(.045,.12,.035),.42,0,.1,20,.5,6); stem=mat('stem',(.07,.09,.035),.7)
    if pot: cyl(x,y,z+.15,.13,.3,mat('pot',(.1,.095,.09),.8,0,.2,40),r2=.17); cyl(x,y,z+.28,.15,.01,mat('soil',(.03,.02,.015),1)); z+=.28
    for i in range(n):
        a=random.uniform(0,6.283); hh=h*random.uniform(.45,1); s=spread*random.uniform(.35,1)*(hh/h)**.5; tip=Vector((x+math.cos(a)*s,y+math.sin(a)*s*.8,z+hh)); base=Vector((x+math.cos(a)*.03,y+math.sin(a)*.03,z)); mid=Vector((x+math.cos(a)*s*.35,y+math.sin(a)*s*.3,z+hh*.7))
        rod(base,mid,.005,stem); rod(mid,tip,.004,stem)
        L=random.uniform(.2,.34); W=L*.32; vs=[];fs=[]; K=9
        d=(tip-mid).normalized(); side=d.cross(Vector((0,0,1))).normalized(); up=side.cross(d)
        for k in range(K+1):
            t=k/K; w=W*math.sin(math.pi*min(1,t*.96+.02))**.8*(1-t*.35); c=tip+d*(L*t)-Vector((0,0,1))*(L*.75*t*t)
            vs+= [c-side*w+up*w*.35,c,c+side*w+up*w*.35]
        for k in range(K):
            i0=k*3; fs+=[(i0,i0+1,i0+4,i0+3),(i0+1,i0+2,i0+5,i0+4)]
        me=bpy.data.meshes.new('lf'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('lf',me); S.collection.objects.link(o); me.materials.append(leaf)
        for p in me.polygons:p.use_smooth=True
        reg(o)
def table_lamp(x,y,z,s=1,e=25,col=WARM):
    cyl(x,y,z+.01*s,.07*s,.02*s,brass); cyl(x,y,z+.16*s,.012*s,.3*s,brass); cyl(x,y,z+.38*s,.15*s,.2*s,shade_mat((1,.68,.4),2.2),r2=.1*s); point(x,y,z+.36*s,e,col,.05)
def floor_lamp(x,y,h=1.65,e=40):
    cyl(x,y,.015,.14,.03,black); cyl(x,y,h/2,.012,h,brass); cyl(x,y,h+.08,.2,.26,shade_mat((1,.7,.42),2),r2=.15); point(x,y,h+.06,e,WARM,.06)
def slats(x0,x1,y,h,m,step=.075,w=.045,d=.04):
    x=x0
    while x<x1: box(x,y,h/2,w,d,h,m,.004); x+=step
def room(y,wallm,floorm,w=9,h=3.4,side=None):
    box(0,y+.1,h/2,w,.2,h,wallm,0); box(0,y/2-1,-.05,w,y+6,.1,floorm,0); box(0,y/2-1,h+.05,w,y+6,.1,mat('ceil',(.12,.12,.12),.9),0)
    for s in(-1,1): box(s*w/2,y/2-1,h/2,.2,y+6,h,side or wallm,0)
def mic(x,y,z):
    m=mat('mic',(.02,.02,.022),.4,.6); cyl(x,y,z,.032,.17,m,rot=(math.radians(68),0,math.radians(12))); cyl(x+.012,y+.085,z+.034,.036,.06,mat('foam',(.02,.02,.02),1,0,.6,300),rot=(math.radians(68),0,math.radians(12)))
def desk(y,z,m,w=2.6,d=.75): box(0,y,z,w,d,.045,m,.01)

world((.5,.55,.6),.02)
floorw=mat('fl',(.17,.10,.06),.35,0,.06,50,.45,3,stretch=(9,.6,9)); carpet=mat('car',(.05,.05,.055),.95,0,.4,260)
if name=='podcast':
    room(4.2,mat('w',(.05,.047,.045),.85,0,.15,40),floorw); slats(-4.4,1.05,4.05,3.4,walnut)
    foam=mat('foam',(.055,.052,.05),.95,0,.35,260)
    for i in range(4):
        for j in range(5): box(1.55+i*.62,4.06,.35+j*.62,.58,.08,.58,foam,.05)
    box(-2.15,3.85,1.05,1.9,.3,.05,walnut); box(-2.15,3.85,1.72,1.9,.3,.05,walnut)
    books(-3.05,-2.2,3.83,1.075); vase(-1.75,3.82,1.075,1.2,mat('cer',(.62,.55,.46),.6,0,.2,40)); vase(-1.5,3.85,1.075,.8,mat('cer2',(.1,.1,.1),.5)); books(-1.95,-1.3,3.83,1.745,.22); vase(-2.8,3.84,1.745,1,brass); sph(-2.4,3.82,1.83,.085,black)
    box(-2.15,3.72,1.02,1.86,.015,.012,mat('led',(1,.55,.25),.5,emit=14),0); box(-2.15,3.72,1.69,1.86,.015,.012,mat('led',(1,.55,.25),.5,emit=14),0)
    floor_lamp(1.35,3.5,1.5,35); plant(2.15,3.5,0,1.35,24,.45)
    box(1.05,4.02,1.7,.025,.03,3.4,mat('led2',(1,.6,.3),.5,emit=9),0)
    area(-2.4,1.2,3.1,-1,4,1.4,1.4,1,55,SOFT); area(2.8,1.8,3,1,4,1.2,1,1,35,COOL); area(0,-.6,2.6,0,1,.8,2,1,30,SOFT)
    fg_mode=True; desk(.98,.80,walnut); rod((.62,1.2,.82),(.62,1.2,1.12),.011,darkmetal); rod((.62,1.2,1.12),(.36,1.05,1.0),.009,darkmetal); mic(.33,.99,1.0); cyl(-.5,.98,.87,.042,.095,mat('mug',(.55,.5,.43),.4)); 
elif name=='dark':
    pl=mat('pl',(.06,.062,.066),.8,0,.3,6,.45,1.4); room(4.4,pl,floorw)
    for x in(-1.9,1.55): box(x,4.28,1.7,.022,.03,3.3,mat('led',(1,.72,.45),.5,emit=16),0)
    box(-2.6,4.2,1.7,1.2,.1,3.4,walnut,.004)
    sofa=mat('sofa',(.085,.075,.066),.95,0,.35,260); box(1.65,3.7,.32,2.3,.85,.3,sofa,.09); box(1.65,4.02,.62,2.3,.25,.6,sofa,.1); box(1.1,3.66,.52,1.05,.7,.18,sofa,.07); box(2.2,3.66,.52,1.05,.7,.18,sofa,.07); box(.42,3.7,.45,.24,.85,.5,sofa,.09)
    box(1.1,3.85,.76,.42,.15,.4,mat('cu',(.32,.19,.1),.95,0,.3,240),.07,(-.25,0,.1))
    floor_lamp(-1.35,3.75,1.6,42); plant(-2.35,3.6,0,1.5,28,.5)
    box(.75,4.27,1.95,.75,.03,1.0,black,.004); box(.75,4.25,1.95,.68,.02,.93,mat('art',(.4,.36,.3),.9,0,.2,20,.85,1.6),0)
    area(-3,1.5,3,-1,4.3,1.5,1.2,1.2,40,SOFT); area(3,1.4,3,1.5,4,1,1.4,1,45,COOL)
elif name=='white':
    wm=mat('wm',(.83,.83,.82),.75,0,.03,50); vs=[];fs=[];pr=[(-4,0)]+[(3.0+1.5*math.sin(a),1.5-1.5*math.cos(a)) for a in[math.pi/2*i/24 for i in range(25)]]+[(4.5,5)]
    for y,z in pr: vs+=[(-7,y,z),(7,y,z)]
    for i in range(len(pr)-1): fs.append((2*i,2*i+1,2*i+3,2*i+2))
    me=bpy.data.meshes.new('cyc'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('cyc',me); S.collection.objects.link(o); me.materials.append(wm)
    for p in me.polygons:p.use_smooth=True
    world((1,1,1),.28); area(-3.2,.8,3.6,.4,4.4,1.2,2.4,2.4,210,(1,.98,.95)); area(3.4,.4,3.2,0,4.2,1,2,2,75,DAY)
    box(-1.75,3.3,.4,.5,.5,.8,mat('pl',(.78,.77,.75),.7),.01); vase(-1.75,3.3,.8,1.9,mat('cer',(.68,.63,.57),.6,0,.2,30)); plant(1.95,3.3,0,1.35,22,.42)
elif name=='news':
    navy=mat('navy',(.02,.035,.07),.4,.2,.02,40); room(4.6,navy,mat('gl',(.015,.02,.03),.08,.1,coat=.6))
    scr=bpy.data.materials.new('scr'); scr.use_nodes=True; t=scr.node_tree; t.nodes.clear(); o_=t.nodes.new('ShaderNodeOutputMaterial'); e_=t.nodes.new('ShaderNodeEmission'); e_.inputs[1].default_value=.42; r=t.nodes.new('ShaderNodeValToRGB'); w=t.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value=.55; w.inputs['Detail'].default_value=2; tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,2.6); mp.inputs['Rotation'].default_value=(0,.5,0)
    r.color_ramp.elements[0].position=.3; r.color_ramp.elements[0].color=(.004,.012,.04,1); r.color_ramp.elements[1].position=.75; r.color_ramp.elements[1].color=(.05,.2,.52,1)
    t.links.new(tc.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],w.inputs['Vector']); t.links.new(w.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],e_.inputs[0]); t.links.new(e_.outputs[0],o_.inputs[0])
    for i,x in enumerate((-2.72,-1.36,0,1.36,2.72)):
        box(x,4.45,1.75,1.3,.06,2.1,black,.01); box(x,4.41,1.75,1.25,.02,2.05,scr,0)
    li=mat('li',(.45,.72,1),.5,emit=9); box(0,4.38,.62,7,.03,.02,li,0); box(0,4.38,2.9,7,.03,.02,li,0)
    for x in(-2.04,2.04): box(x,4.1,1.7,.16,.35,3.4,metal,.01); box(x,3.91,1.7,.02,.02,3.2,mat('l2',(1,.86,.7),.5,emit=6),0)
    area(0,2,3.3,0,4,1,4,.6,60,COOL); area(-2.5,.4,3,0,2,.8,1.2,1.2,50,(1,.96,.9)); area(2.5,.4,3,0,2,.8,1.2,1.2,40,(1,.96,.9))
    fg_mode=True; box(0,.98,.79,2.8,.72,.05,mat('dk',(.03,.045,.075),.15,.2,coat=1),.02); box(0,.66,.775,2.8,.012,.02,li,0); box(-.42,1,.822,.21,.297,.006,mat('pap',(.82,.82,.8),.8),.001,(0,0,.12))
elif name=='office':
    wl=mat('wl',(.5,.47,.43),.85,0,.08,60); room(4.0,wl,floorw)
    wn=mat('wn',(.8,.89,1),.5,emit=5.5); box(-2.25,3.95,1.75,1.9,.02,1.75,wn,0)
    fr=mat('fr',(.7,.69,.67),.5)
    for x in(-3.2,-2.25,-1.3): box(x,3.9,1.75,.05,.08,1.85,fr)
    for z in(.86,2.64): box(-2.25,3.9,z,1.95,.1,.06,fr)
    for i in range(34): box(-2.25,3.82,.92+i*.051,1.84,.045,.003,mat('bl',(.76,.74,.7),.6),0,(math.radians(38),0,0))
    sh=oak
    for z in(.5,.95,1.4,1.85,2.3): box(1.75,3.82,z,1.9,.3,.035,sh)
    for x in(.8,1.75,2.7): box(x,3.82,1.16,.035,.3,2.32,sh)
    for z in(.517,.967,1.417,1.867): books(.84,1.45,3.8,z,.3); books(2.0,2.62,3.8,z,.3)
    vase(1.6,3.8,1.417,1.1,mat('c',(.6,.42,.3),.7,0,.2,40)); vase(1.92,3.8,.967,.9,mat('c2',(.12,.15,.16),.4)); vase(1.58,3.8,1.867,.8,brass)
    box(.05,3.97,1.8,.7,.03,.9,black,.004); box(.05,3.95,1.8,.62,.02,.82,mat('art',(.62,.55,.46),.9,0,.1,20,.7,2,col2=(.12,.19,.2)),0)
    plant(-.75,3.45,0,1.35,26,.42); table_lamp(1.05,3.72,2.317,.7,8)
    area(-2.2,3.3,1.9,.9,.6,1,1.5,1.5,95,DAY); area(1.6,.6,3.1,1.4,3.8,1.2,1.6,1,48,SOFT)
    fg_mode=True; desk(.98,.79,oak); box(-.52,1.02,.822,.24,.32,.016,mat('nb',(.05,.05,.055),.6),.004,(0,0,.2)); cyl(.52,1.05,.86,.04,.09,mat('mug',(.7,.68,.64),.4)); cyl(-.44,.98,.835,.004,.15,brass,rot=(math.pi/2,0,.6))
elif name=='doc':
    cv=mat('cv',(.16,.145,.125),.92,0,.35,5,.62,1.1); room(3.9,cv,mat('ofl',(.12,.085,.06),.5,0,.1,50,.5,3,stretch=(9,.6,9)))
    table_y=3.35; box(1.55,table_y,.68,.62,.45,.04,walnut)
    for a in(-.26,.26):
        for b in(-.18,.18): rod((1.55+a,table_y+b,.66),(1.55+a*1.1,table_y+b*1.1,0),.016,walnut)
    table_lamp(1.6,table_y,.7,1.05,24); box(1.36,table_y-.05,.72,.2,.14,.035,mat('b1',(.25,.1,.06),.7)); box(1.37,table_y-.05,.755,.18,.13,.03,mat('b2',(.09,.12,.13),.7),.004,(0,0,.2))
    lea=mat('lea',(.15,.075,.04),.45,0,.25,130,.4,5); box(-1.75,3.25,.42,.75,.7,.16,lea,.06); box(-1.75,3.55,.78,.72,.14,.7,lea,.06,(-.14,0,0))
    for a in(-.33,.33):
        for b in(-.28,.28): rod((-1.75+a,3.25+b,.38),(-1.75+a*1.12,3.25+b*1.12,0),.018,walnut)
    area(-2.8,1.6,2.8,.2,3.9,1.5,1,1,75,SOFT); area(2.6,.6,2.8,1,3.6,.8,1.4,1,14,COOL)
elif name=='concrete':
    cn=mat('cn',(.36,.355,.345),.82,0,.28,9,.38,1.7); room(3.9,mat('dk',(.12,.12,.12),.9),mat('cf',(.17,.168,.163),.35,0,.12,12,.4,1.5))
    hole=mat('hole',(.02,.02,.02),.9)
    for i in range(-3,4):
        for j in range(3):
            o=box(i*1.5,3.82,.58+j*1.17,1.492,.1,1.162,cn,.004); o.data.materials.clear(); m=cn.copy(); mpn=[n for n in m.node_tree.nodes if n.type=='MAPPING'][0]; mpn.inputs['Location'].default_value=(i*3.1,j*7.7,i+j); o.data.materials.append(m)
            for a in(-.58,.58):
                for b in(-.42,.42): cyl(i*1.5+a,3.768,.58+j*1.17+b,.016,.004,hole,rot=(math.pi/2,0,0),v=24)
    area(-3.6,2.5,2.4,1.2,3.9,1.3,.8,1.8,120,(1,.88,.74)); area(3.6,1.2,2.6,1.5,3.9,1,1.4,1.4,16,COOL)
    box(1.9,3.3,.225,1.3,.4,.45,cn,.01); vase(2.2,3.3,.45,1.4,black)
elif name=='tech':
    room(4.2,mat('w',(.10,.105,.115),.75,0,.08,60),mat('f',(.05,.05,.055),.3,0,.05,50))
    pg=mat('pg',(.055,.058,.065),.6); box(-1.75,4.05,1.72,1.9,.05,1.5,pg,.02)
    for i in range(18):
        for j in range(14): cyl(-2.62+i*.102,4.022,1.06+j*.102,.011,.004,mat('h',(.004,.004,.005),.9) if i+j==0 else bpy.data.materials['h'],rot=(math.pi/2,0,0),v=16)
    al=mat('al',(.62,.63,.65),.32,.9); gls=mat('gls',(.012,.014,.018),.08,.1,coat=1)
    box(-1.75,3.94,1.32,1.5,.2,.025,al); box(-2.25,3.93,1.47,.2,.03,.27,gls,.01,(-.15,0,.1)); cyl(-1.75,3.93,1.42,.07,.17,mat('spk',(.12,.12,.13),.95,0,.4,300)); box(-1.3,3.93,1.405,.17,.09,.14,al,.02); cyl(-1.3,3.88,1.405,.045,.05,gls,rot=(math.pi/2,0,0))
    for r0,x in((.1,-2.2),(.1,-2.0)): pass
    bpy.ops.mesh.primitive_torus_add(major_radius=.09,minor_radius=.018,location=(-1.5,3.97,1.95),rotation=(math.pi/2,0,0)); o=bpy.context.object; o.data.materials.append(al); box(-2.2,3.98,1.98,.32,.03,.2,gls,.01)
    bar=mat('bar',(.72,.86,1),.5,emit=13); box(1.0,4.05,1.75,.03,.03,2.4,bar,0); box(1.35,4.05,1.95,.03,.03,2.0,mat('bar2',(1,.78,.55),.5,emit=11),0); box(1.7,4.05,1.6,.03,.03,1.7,bar,0)
    box(2.0,3.75,.72,1.9,.55,.04,mat('dt',(.5,.5,.5),.5)); 
    for x in(1.2,2.8): box(x,3.75,.35,.04,.45,.7,darkmetal)
    box(2.2,3.8,1.12,.78,.03,.46,gls,.01); box(2.2,3.782,1.12,.74,.004,.42,mat('scr',(.05,.09,.13),.3,emit=1.6),0); box(2.2,3.84,.85,.05,.04,.22,al); box(2.2,3.8,.75,.24,.18,.01,al); plant(-.45,3.75,0,1.1,18,.32)
    area(-2.6,1.4,3.1,-1.4,4.1,1.5,1.6,1,60,(1,.96,.92)); area(2.8,1.2,3.1,1.8,4.1,1,1.4,1,42,COOL)
fg_mode=False
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co
co.location=(0,-.35 if orient=='L' else -1.55,1.38); co.rotation_euler=(math.radians(88.2),0,0); cam.sensor_width=36; cam.sensor_fit='HORIZONTAL' if orient=='L' else 'VERTICAL'
cam.lens=27 if orient=='L' else 31; cam.sensor_height=36
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=samples; S.cycles.use_denoising=True; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.03; S.cycles.max_bounces=6; S.cycles.sample_clamp_indirect=4
S.render.resolution_x,S.render.resolution_y=(1920,1080) if orient=='L' else (1080,1920); S.render.resolution_percentage=scale
S.view_settings.view_transform='AgX'
try: S.view_settings.look='AgX - Medium High Contrast'
except Exception as e: print(e)
S.view_settings.exposure={'white':.25,'news':.7,'dark':1.0,'podcast':.9,'doc':.9,'concrete':.6,'tech':.8,'office':.35}[name]
def rend(p,fmt='PNG',mode='RGB'):
    S.render.image_settings.file_format=fmt; S.render.image_settings.color_mode=mode; S.render.filepath=p; bpy.ops.render.render(write_still=True)
for o in FG:o.hide_render=True
rend(f'{out}/{name}_{orient}.png')
if FG:
    for o in FG:o.hide_render=False
    for o in S.objects:
        if o.type=='MESH' and o not in FG:o.visible_camera=False
    S.render.film_transparent=True; S.cycles.samples=samples//2; rend(f'{out}/{name}_{orient}_fg.png',mode='RGBA'); S.render.film_transparent=False
    for o in S.objects:
        if o.type=='MESH':o.visible_camera=True
    for o in FG:o.hide_render=True
dm=bpy.data.materials.new('d'); dm.use_nodes=True; t=dm.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); e=t.nodes.new('ShaderNodeEmission'); c=t.nodes.new('ShaderNodeCameraData'); r=t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=1; r.inputs[2].default_value=6
t.links.new(c.outputs['View Z Depth'],r.inputs[0]); t.links.new(r.outputs[0],e.inputs[0]); t.links.new(e.outputs[0],o.inputs[0]); S.view_layers[0].material_override=dm
S.view_settings.view_transform='Raw'; S.view_settings.look='None'; S.view_settings.exposure=0; S.cycles.samples=4; S.cycles.use_denoising=False; S.render.resolution_percentage=25; rend(f'{out}/{name}_{orient}_d.png',mode='RGB')
