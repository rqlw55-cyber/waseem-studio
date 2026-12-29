import bpy,bmesh,math,os
from mathutils import Vector,Matrix
import numpy as np
PR=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));T=PR+'/textures/'
H1=4.0
# name: (texture|None, tile_u m, tile_v m, tint linear rgb, F0 gloss, roughness, lightmapped)
M={
'wood_a':('wood_a',1.30,2.33,(1,1,1),.030,.32,1),'wood_b':('wood_b',2.1,4.9,(1,1,1),.030,.32,1),
'cream':(None,1,1,(.70,.60,.47),.02,.4,1),'white':(None,1,1,(.74,.69,.60),.0,.5,1),'ceil':(None,1,1,(.70,.62,.52),.0,.5,1),
'stucco':('stucco',2.06,2.46,(1,1,1),0,.5,1),'band':(None,1,1,(.19,.135,.085),0,.5,1),'granite':('granite',.5,.5,(.62,.57,.52),.04,.2,1),
'gstair':('granite_stair',.42,.42,(1,1,1),.04,.2,1),'tile':('tile_floor',1.334,1.334,(1,1,1),.045,.16,1),'skirt':(None,1,1,(.50,.42,.33),.03,.25,1),
'paving':('paving',1.6,1.6,(1,1,1),0,.5,1),'asphalt':('asphalt',4,4,(1,1,1),0,.5,1),'curb':(None,1,1,(.22,.19,.16),0,.5,1),
'ochre':(None,1,1,(.36,.20,.075),0,.5,1),'ochre_t':(None,1,1,(.55,.42,.24),0,.5,1),'dirt':('asphalt',3,3,(1.5,1.15,.8),0,.5,1),
'alu':(None,1,1,(.34,.35,.38),.08,.25,1),'alu_w':(None,1,1,(.72,.69,.62),.05,.25,1),'dgrey':(None,1,1,(.052,.046,.043),.04,.3,1),
'steel':('steel',1.2,1.5,(.62,.62,.62),.42,.17,1),'steel_d':(None,1,1,(.10,.092,.08),.30,.2,1),'cabceil':(None,1,1,(.045,.04,.036),.06,.2,1),
'velvet':('velvet_mix',.80,.53,(1,1,1),0,.6,1),'plastic':(None,1,1,(.72,.66,.54),.04,.2,1),'switch_red':(None,1,1,(.5,.02,.02),.04,.2,1),
'doorcream':(None,1,1,(.70,.565,.405),.03,.3,1),'frost':('frost',.9,2.1,(1.12,.93,.84),.04,.22,1),
'black':(None,1,1,(.007,.007,.007),.035,.22,0),'hole':(None,1,1,(.013,.011,.009),0,.5,0),'glass':(None,1,1,(.0022,.0025,.0035),.05,.0,0),
'gold':(None,1,1,(.55,.36,.13),.25,.2,1),
# decals
'd_board':('board',0,0,(1,1,1),.045,.12,1),'d_load':('load_sign',0,0,(1.1,1.1,1.1),.04,.15,1),'d_disp':('display0',0,0,(1,1,1),0,.2,2),
'd_plate':('plate1',0,0,(1.15,1.15,1.15),.03,.25,1),'d_open':('open_sticker',0,0,(1,1,1),0,.2,1),'d_nolift':('no_lift',0,0,(1.4,1.2,1.2),0,.2,2),
'd_neigh':('neigh_sign',0,0,(1,1,1),0,.2,2),'d_disc':('logo_disc',0,0,(1.1,1.1,1.1),0,.2,2),'d_stripl':('strip_l',0,0,(1.2,1.2,1.2),0,.2,1),'d_stripr':('strip_r',0,0,(1.2,1.2,1.2),0,.2,1),
'd_sticker':('sticker',0,0,(.72,.72,.72),.04,.12,1),'d_door':('door_tex',0,0,(1,1,1),.02,.3,1),
'e_fam':('e_families',0,0,(1.35,1.35,1.35),.05,0,2),'e_sing':('e_singles',0,0,(1.35,1.35,1.35),.05,0,2),
'e_lampw':(None,1,1,(6,6.3,7),0,.5,2),'e_lampy':(None,1,1,(5,3.9,2.6),0,.5,2),'e_city':(None,1,1,(5,2.4,.6),0,.5,2),
'letter':(None,1,1,(.10,.042,.010),.06,.2,0),'signband':(None,1,1,(.19,.135,.085),0,.5,1),
# table
'slate':('slate',.45,.29,(1,1,1),.03,.38,1),'orange':(None,1,1,(.86,.20,.006),.04,.3,1),'wire':(None,1,1,(.012,.012,.012),.05,.25,1),
'ash':(None,1,1,(.42,.39,.35),.40,.14,1),'bellred':(None,1,1,(.42,.012,.022),.09,.16,1),'bellwhite':(None,1,1,(.75,.72,.68),.05,.2,1),'d_bell':('bell_face',0,0,(1,1,1),.045,.08,1),
'hblack':(None,1,1,(.010,.010,.011),.05,.12,1),'d_holder':('holder_front',0,0,(1.7,1.6,1.6),.022,.12,1),'straw':(None,1,1,(.010,.010,.012),.05,.16,1),
'wrap':(None,1,1,(.42,.42,.42),.06,.15,1),'d_c18':('crop18',0,0,(1.25,1.25,1.25),0,.4,1),'paper':(None,1,1,(.80,.79,.77),0,.5,1),
}
for b in ('0','1','2','3','open','bell','close'):M['b_'+b]=('btn_'+b,0,0,(1.1,1.1,1.1),.05,.2,2 if b in('0','bell') else 1)
def img(n,cs='sRGB'):
    i=bpy.data.images.get(n+'.png') or bpy.data.images.load(T+n+'.png');i.colorspace_settings.name=cs;return i
def mat(n):
    """bake-stage material: plain diffuse albedo (emissive ones emit)"""
    m=bpy.data.materials.get(n)
    if m:return m
    t,tu,tv,c,f0,r,lm=M[n];m=bpy.data.materials.new(n);m.use_nodes=True;nt=m.node_tree;nt.nodes.clear()
    o=nt.nodes.new('ShaderNodeOutputMaterial');o.name='OUT'
    if t:
        ti=nt.nodes.new('ShaderNodeTexImage');ti.image=img(t);ti.name='ALB';ti.extension='REPEAT' if tu else 'EXTEND';uv=nt.nodes.new('ShaderNodeUVMap');uv.uv_map='UV';nt.links.new(uv.outputs[0],ti.inputs[0])
        mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;mx.inputs[7].default_value=(*c,1);nt.links.new(ti.outputs[0],mx.inputs[6]);src=mx.outputs[2];mx.name='COL'
    else:
        rg=nt.nodes.new('ShaderNodeRGB');rg.outputs[0].default_value=(*c,1);src=rg.outputs[0];rg.name='COL'
    if lm==2:
        s=nt.nodes.new('ShaderNodeEmission');nt.links.new(src,s.inputs[0]);s.inputs[1].default_value=0 if n in('e_lampw','e_lampy') else 1
    else:
        s=nt.nodes.new('ShaderNodeBsdfDiffuse');nt.links.new(src,s.inputs[0])
    nt.links.new(s.outputs[0],o.inputs[0]);m.diffuse_color=(*[min(1,x) for x in c],1);return m
def link(o,coll):
    c=bpy.data.collections.get(coll)
    if not c:c=bpy.data.collections.new(coll);bpy.context.scene.collection.children.link(c)
    c.objects.link(o);return o
class Z:
    """zone: accumulates faces -> one light-mapped mesh + one trim mesh"""
    def __init__(s,name,coll,off=(0,0,0)):
        s.n=name;s.c=coll;s.d={0:[[],[],[],[]],1:[[],[],[],[]]};s.off=Vector(off)
    def face(s,vs,m,uv=None):
        b=s.d[1 if M[m][6] else 0];vs=[Vector(v) for v in vs]
        if uv is None:
            n=(vs[1]-vs[0]).cross(vs[2]-vs[0])
            if n.length<1e-12 and len(vs)>3:n=(vs[2]-vs[0]).cross(vs[3]-vs[0])
            ax=max(range(3),key=lambda i:abs(n[i]));tu,tv=M[m][1] or 1,M[m][2] or 1
            uv=[((v.y if ax==0 else v.x)/tu,(v.y if ax==2 else v.z)/tv) for v in vs]
        i=len(b[0]);b[0]+=[tuple(v+s.off) for v in vs];b[1].append(tuple(range(i,i+len(vs))));b[2]+=uv;b[3].append(m)
    def box(s,x0,x1,y0,y1,z0,z1,m,skip=''):
        if x1<x0:x0,x1=x1,x0
        if y1<y0:y0,y1=y1,y0
        F={'-y':[(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1)],'+y':[(x1,y1,z0),(x0,y1,z0),(x0,y1,z1),(x1,y1,z1)],
        '-x':[(x0,y1,z0),(x0,y0,z0),(x0,y0,z1),(x0,y1,z1)],'+x':[(x1,y0,z0),(x1,y1,z0),(x1,y1,z1),(x1,y0,z1)],
        '+z':[(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],'-z':[(x0,y1,z0),(x1,y1,z0),(x1,y0,z0),(x0,y0,z0)]}
        for k,f in F.items():
            if k not in skip:s.face(f,m[k] if isinstance(m,dict) and k in m else (m['*'] if isinstance(m,dict) else m))
    def dec(s,bl,br,tr,tl,m,uv=((0,0),(1,0),(1,1),(0,1))):s.face([bl,br,tr,tl],m,list(uv))
    def bm(s,bm,m,uvs=1.):
        """add bmesh (box projected uv)"""
        for f in bm.faces:s.face([v.co for v in f.verts],m)
        bm.free()
    def cyl(s,c,r,h,m,axis='z',seg=24,top=None,r2=None,caps=True):
        c=Vector(c);r2=r if r2 is None else r2
        A={'z':(Vector((1,0,0)),Vector((0,1,0)),Vector((0,0,1))),'y':(Vector((1,0,0)),Vector((0,0,1)),Vector((0,-1,0))),'x':(Vector((0,1,0)),Vector((0,0,1)),Vector((1,0,0)))}
        if isinstance(axis,str):a,b,n=A[axis]
        else:
            n=Vector(axis).normalized();a=n.orthogonal().normalized();b=n.cross(a)
        P=[a*math.cos(t)+b*math.sin(t) for t in [2*math.pi*i/seg for i in range(seg)]]
        lo=[c+p*r for p in P];hi=[c+p*r2+n*h for p in P]
        for i in range(seg):
            j=(i+1)%seg;s.face([lo[i],lo[j],hi[j],hi[i]],m,[(i/seg,0),((i+1)/seg,0),((i+1)/seg,1),(i/seg,1)])
        if caps:
            s.face(hi,top or m,[(.5+.5*math.cos(2*math.pi*i/seg),.5+.5*math.sin(2*math.pi*i/seg)) for i in range(seg)]);s.face(lo[::-1],m)
    def rod(s,a,b,r,m,seg=8):a,b=Vector(a),Vector(b);s.cyl(a,r,(b-a).length,m,axis=b-a,seg=seg)
    def cushion(s,x0,x1,y0,y1,z0,z1,m,bev=.03,seg=3,rot=None):
        b=bmesh.new();bmesh.ops.create_cube(b,size=1)
        for v in b.verts:v.co=Vector(((x0+x1)/2+v.co.x*(x1-x0),(y0+y1)/2+v.co.y*(y1-y0),(z0+z1)/2+v.co.z*(z1-z0)))
        bmesh.ops.bevel(b,geom=b.edges[:],offset=bev,segments=seg,profile=.5,affect='EDGES')
        if rot:bmesh.ops.rotate(b,verts=b.verts,cent=rot[0],matrix=rot[1])
        s.bm(b,m)
    def build(s,parent=None,name=None):
        out=[]
        for k in (1,0):
            v,f,uv,ms=s.d[k]
            if not f:continue
            nm=(name or s.n)+('' if k else '_trim');me=bpy.data.meshes.new(nm);me.from_pydata(v,[],f);u=me.uv_layers.new(name='UV');u.data.foreach_set('uv',np.array(uv,np.float32).ravel())
            names=sorted(set(ms));[me.materials.append(mat(n)) for n in names];me.polygons.foreach_set('material_index',[names.index(x) for x in ms])
            b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-5);b.to_mesh(me);b.free()
            me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.set_sharp_from_angle(angle=math.radians(35));me.update()
            o=link(bpy.data.objects.new(nm,me),s.c);o['lm']=k
            if parent:o.parent=parent
            out.append(o)
        return out
def empty(n,loc,coll,parent=None):
    e=bpy.data.objects.new(n,None);e.location=loc;e.empty_display_size=.2;link(e,coll)
    if parent:e.parent=parent
    return e
def mask_mesh(name,png,w,h,depth,invert=False,eps=.7,border=None,min_area=30):
    """original reference mask -> traced contours -> extruded solid in local XZ plane (x 0..w, z 0..h, front at y=0, back at y=depth)"""
    import cv2
    m=cv2.imread(T+png+'.png',0);H,W=m.shape;m=(m>127).astype(np.uint8)
    cs,hi=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE);cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='2D';cu.fill_mode='BOTH';cu.extrude=depth/2
    def add(pts):
        sp=cu.splines.new('POLY');sp.points.add(len(pts)-1);sp.points.foreach_set('co',np.array([(x,y,0,1) for x,y in pts],np.float32).ravel());sp.use_cyclic_u=True
    for c in cs:
        if cv2.contourArea(c)<min_area:continue
        p=c[:,0].astype(np.float64);k=np.hanning(9);k/=k.sum()
        if len(p)>30:p=np.stack([np.convolve(np.r_[p[-4:,i],p[:,i],p[:4,i]],k,'valid') for i in (0,1)],1)
        p=cv2.approxPolyDP(p.astype(np.float32)[:,None],eps,True)[:,0]
        if len(p)>2:add([(x/W*w,(1-y/H)*h) for x,y in p])
    if border:add([(border[0],border[1]),(border[2],border[1]),(border[2],border[3]),(border[0],border[3])])
    o=bpy.data.objects.new(name,cu);bpy.context.scene.collection.objects.link(o);dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));bpy.data.objects.remove(o)
    me.transform(Matrix.Translation((0,depth/2,0))@Matrix.Rotation(math.pi/2,4,'X'));me.name=name;return me
