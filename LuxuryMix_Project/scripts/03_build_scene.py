"""Builds the full metric scene (all geometry, movers, lamps). run: python 03_build_scene.py out.blend"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.unit_settings.system='METRIC'
fx=lambda p:(p-765)*.0178
fz=lambda p:(675-p)*.0178
def lamp(n,loc,e,col,typ='SPOT',size=.05,ang=110,blend=.8,rot=None,coll='LAMPS_bake_only',sy=None):
    l=bpy.data.lights.new(n,typ);l.energy=e;l.color=col
    if typ=='SPOT':l.spot_size=math.radians(ang);l.spot_blend=blend;l.shadow_soft_size=size
    elif typ=='AREA':
        l.size=size
        if sy:l.shape='RECTANGLE';l.size_y=sy
    else:l.shadow_soft_size=size
    o=link(bpy.data.objects.new(n,l),coll);o.location=loc
    if rot:o.rotation_euler=rot
    return o
WARM=(1,.83,.64);NEU=(1,.93,.84);COOL=(.93,.97,1)
# ================= EXTERIOR =================
e=Z('EXT_building','EXT')
def holes_wall(z,x0,x1,z0,z1,y,holes,m,depth=.12):
    xs=sorted({x0,x1,*[h[0] for h in holes],*[h[1] for h in holes]});zs=sorted({z0,z1,*[h[2] for h in holes],*[h[3] for h in holes]})
    for i in range(len(xs)-1):
        for j in range(len(zs)-1):
            cx,cz=(xs[i]+xs[i+1])/2,(zs[j]+zs[j+1])/2
            if not any(h[0]<cx<h[1] and h[2]<cz<h[3] for h in holes):z.face([(xs[i],y,zs[j]),(xs[i+1],y,zs[j]),(xs[i+1],y,zs[j+1]),(xs[i],y,zs[j+1])],m)
    for a,b,c,d in holes:
        Y=y+depth
        z.face([(a,y,c),(a,y,d),(a,Y,d),(a,Y,c)],m);z.face([(b,y,d),(b,y,c),(b,Y,c),(b,Y,d)],m);z.face([(a,y,d),(b,y,d),(b,Y,d),(a,Y,d)],m);z.face([(b,y,c),(a,y,c),(a,Y,c),(b,Y,c)],m)
def win(z,h,y,mull=(),trans=(),f=.045,m='alu',glass=True):
    a,b,c,d=h;Y=y+.06
    if glass:z.face([(a,y+.09,c),(b,y+.09,c),(b,y+.09,d),(a,y+.09,d)],'glass')
    for q in ((a,a+f,c,d),(b-f,b,c,d)):z.box(q[0],q[1],Y-.03,Y+.04,q[2],q[3],m)
    for q in ((c,c+f),(d-f,d)):z.box(a+f,b-f,Y-.03,Y+.04,q[0],q[1],m)
    for t in mull:z.box(t-f/2,t+f/2,Y-.03,Y+.04,c+f,d-f,m)
    for t in trans:z.box(a+f,b-f,Y-.028,Y+.038,t-f/2,t+f/2,m)
P=lambda a,b,c,d:(fx(a),fx(c),fz(d),fz(b))
FAM=(-6.18,-4.60,0.0,3.06)
tw=[P(420,132,508,265),P(541,132,579,265),P(418,307,507,456),P(541,307,579,456),FAM,P(541,503,579,670)]
mn=[P(651,308,828,407),P(921,308,1099,407),P(651,503,830,674),P(921,503,1104,670)]
TX0,TX1,MX1=-6.8,-2.95,6.8
holes_wall(e,TX0,TX1,-.0,10.45,0,tw,'stucco');holes_wall(e,TX1,MX1,0,8.9,0,mn,'stucco')
for q,mu,tr in [(tw[0],[fx(464)],[]),(tw[1],[],[]),(tw[2],[fx(464)],[]),(tw[3],[],[]),(tw[5],[],[fz(557)]),(mn[0],[fx(714),fx(762)],[]),(mn[1],[fx(986),fx(1031)],[]),(mn[2],[fx(711),fx(768)],[fz(557)]),(mn[3],[fx(984),fx(1042)],[fz(558)])]:win(e,q,0,mu,tr)
for a in (719,990):win(e,P(a,360,a+38,406),-.02,f=.04,glass=False)
e.box(fx(714),fx(768),.02,.06,0,fz(560),'alu','+y-y');win(e,(fx(713),fx(767),.02,fz(560)),-.03,f=.09,glass=True)
# sides/roof
e.face([(TX0,14,-.45),(TX0,0,-.45),(TX0,0,10.45),(TX0,14,10.45)],'stucco');e.face([(MX1,0,-.45),(MX1,14,-.45),(MX1,14,8.9),(MX1,0,8.9)],'stucco')
e.face([(TX1,0,8.9),(TX1,6,8.9),(TX1,6,10.45),(TX1,0,10.45)],'stucco')
def canopy(a,b,z0,z1,p,x0=None):e.box(a,b,-p,-.001,z0,z1,'band','+y')
canopy(TX0-.08,TX1+.08,10.0,10.47,.1);canopy(-3.0,6.93,8.58,8.92,.5);canopy(-3.02,7.14,6.85,7.28,.6);canopy(-7.03,7.3,3.44,3.83,.6)
e.box(-3.29,7.3,-.35,-.001,3.83,4.75,{'*':'band'},'+y-y')
SX0,SX1=fx(585),fx(1172);SZ0,SZ1=fz(460),fz(408)
e.face([(-3.29,-.35,3.83),(SX0,-.35,3.83),(SX0,-.35,4.75),(-3.29,-.35,4.75)],'band');e.face([(SX1,-.35,3.83),(7.3,-.35,3.83),(7.3,-.35,4.75),(SX1,-.35,4.75)],'band')
sb=Z('EXT_signband','EXT');sb.dec((SX0,-.35,3.83),(SX1,-.35,3.83),(SX1,-.35,4.75),(SX0,-.35,4.75),'signband',((0,0),(1,0),(1,1),(0,1)));sb.build()
sgn=Z('EXT_sign_disc','EXT');dc=fx(1134.3),(SZ0+SZ1)/2+0.0;
sgn.cyl((dc[0],-.352,fz(434)),.30,.03,'letter','y',48,top='d_disc');sgn.build()
me=mask_mesh('EXT_sign_letters','m_sign',SX1-SX0,.92,.035,eps=.8);me.materials.clear();me.materials.append(mat('letter'));me.polygons.foreach_set('material_index',[0]*len(me.polygons))
o=link(bpy.data.objects.new('EXT_sign_letters',me),'EXT');o.location=(SX0,-.40,3.83);o['lm']=0
# lamps on canopies
for xs,z,y in (((393,485,573,667,755,844,901,991,1080,1156),3.435,-.33),((611,687,767,843,921,1000,1079,1151),6.845,-.33),((623,711,797,884,971,1060,1148),8.575,-.28)):
    for i,px in enumerate(xs):
        e.cyl((fx(px),y,z-.012),.055,.012,'alu_w');e.dec((fx(px)-.045,y-.045,z-.014),(fx(px)+.045,y-.045,z-.014),(fx(px)+.045,y+.045,z-.014),(fx(px)-.045,y+.045,z-.014),'e_lampw')
        lamp(f'L_ext_{px}_{i}',(fx(px),y+.05,z-.03),62,COOL if z>4 else NEU,size=.03,ang=125,blend=1)
# plinth + street
e.box(TX0-.45,7.3,-1.3,.12,-.15,0,'granite','+y-z')
for i in (1,2):e.box(TX0-.45-.12*i,7.3+.12*i,-1.3-.32*i,-1.3-.32*(i-1),-.15*(i+1),-.15*i,'granite','-z+y')
e.box(TX0-.45,7.3,-1.3,0,-.45,-.15,'granite','+y-z+z')
g=Z('EXT_ground','EXT')
g.face([(-26,-7,-.45),(26,-7,-.45),(26,-1.9,-.45),(-26,-1.9,-.45)],'paving');g.face([(-26,-1.9,-.451),(7.5,-1.9,-.451),(7.5,14,-.451),(-26,14,-.451)],'paving');g.face([(7.5,-1.9,-.451),(60,-1.9,-.451),(60,90,-.46),(7.5,90,-.46)],'dirt')
for k in range(-26,26):g.box(k+.01,k+.99,-7.2,-7,-.6,-.44,'curb','-z')
g.face([(-26,-7.2,-.601),(26,-7.2,-.601),(26,-7,-.601),(-26,-7,-.601)],'curb');g.face([(-34,-32,-.6),(34,-32,-.6),(34,-7.2,-.6),(-34,-7.2,-.6)],'asphalt');g.build()
# neighbour (ochre) + dividing wall + back building + far wall
n=Z('EXT_neighbour','EXT')
NX,NY=-10.3,-2.2
hs=[(-13.4,-12.0,5.0,6.6),(-16.6,-15.2,5.0,6.6),(-15.6,-10.8,-.1,3.2)]
holes_wall(n,-24,NX,-.45,8.6,NY,hs,'ochre');win(n,hs[0],NY,[-12.7]);win(n,hs[1],NY,[-15.9]);win(n,hs[2],NY,[-14.4,-13.2,-12],[1.0,2.0])
n.face([(NX,NY,-.45),(NX,13,-.45),(NX,13,7.2),(NX,NY,8.6)],'ochre');n.box(-24,NX+.12,NY-.12,NY,8.4,8.8,'ochre_t');n.box(-24,NX+.1,NY-.35,NY,3.25,3.6,'ochre_t');n.box(-15.8,-15.6,NY-.08,NY,-.45,3.25,'ochre_t');n.box(-10.8,-10.55,NY-.08,NY,-.45,3.25,'ochre_t')
for h in hs[:2]:
    n.box(h[0]-.14,h[0],NY-.06,NY,h[2]-.14,h[3]+.14,'ochre_t');n.box(h[1],h[1]+.14,NY-.06,NY,h[2]-.14,h[3]+.14,'ochre_t');n.box(h[0],h[1],NY-.06,NY,h[3],h[3]+.22,'ochre_t');n.box(h[0],h[1],NY-.06,NY,h[2]-.14,h[2],'ochre_t')
n.box(-13.6,-11.3,NY-.18,NY,3.72,4.72,'dgrey');n.dec((-12.35,NY-.185,3.74),(-11.35,NY-.185,3.74),(-11.35,NY-.185,4.68),(-12.35,NY-.185,4.68),'d_neigh')
n.box(NX,NX+.35,3,3.9,1.7,2.4,'alu_w');n.box(NX-.02,NX+.03,6,7,3.6,5,'ochre_t');n.box(NX,NX+.04,6.12,6.88,3.72,4.88,'black')
n.box(-8.35,-8.15,-1.6,7,-.45,2.45,'white');n.box(-10.2,-7,9.5,10,-.45,7.4,'ochre');n.box(8.2,12.2,7,7.2,-.45,1.1,'ochre_t');n.box(12.4,15,9,9.2,-.45,.9,'ochre_t');n.box(19,26,10,10.2,-.45,1.0,'ochre_t');n.build()
ct=Z('EXT_city','EXT')
for i,(x,y,z,r) in enumerate([(24,60,2.6,.10),(34,62,2.5,.09),(36,60,2.7,.1),(44,63,2.7,.12),(57,66,2.8,.1),(-2,80,3,.08),(70,70,3,.1)]):ct.cyl((x,y,z),r*1.9,.1,'e_city','y',10)
ct.build()
# CCTV
e.box(-6.68,-6.36,-.05,0,2.93,2.96,'switch_red');e.cyl((-6.56,-.10,3.02),.012,.10,'alu_w');e.cyl((-6.62,-.13,3.12),.04,.18,'alu_w','x');e.cyl((-6.44,-.13,3.12),.032,.006,'black','x')
# family entrance fixed parts: frame, transom panel with red sign, side-light
F=FAM;f=.055
for a,b,c,d in ((F[0],F[0]+f,0,3.06),(F[1]-f,F[1],0,3.06),(F[0]+f,F[1]-f,3.0,3.06),(F[0]+f,F[1]-f,2.12,2.18),(-5.225,-5.165,0,2.12),(-5.165,F[1]-f,0,.05)):e.box(a,b,.03,.12,c,d,'alu')
e.build()
en=Z('G_entry_fixed','G_INT')
en.dec((F[0]+f,.075,2.18),(F[1]-f,.075,2.18),(F[1]-f,.075,3.0),(F[0]+f,.075,3.0),'e_fam',((0,-.045),(1,-.045),(1,1.045),(0,1.045)))
en.dec((F[1]-f,.085,2.18),(F[0]+f,.085,2.18),(F[0]+f,.085,3.0),(F[1]-f,.085,3.0),'glass');en.box(-5.165,F[1]-f,.07,.08,.05,2.12,'glass')
en.build()
S1=fx(712.5),fx(766.5),fz(551),fz(507);sg=Z('EXT_singles_sign','EXT');sg.dec((S1[0],.05,S1[2]),(S1[1],.05,S1[2]),(S1[1],.05,S1[3]),(S1[0],.05,S1[3]),'e_sing');sg.build()
# entrance leaf, hinge at left (outside view), opens inwards
hx=-6.125;ED=empty('MOVER_entrance_door',(hx,.075,0),'G_INT');d=Z('entrance_leaf','G_INT');w=.895
for a,b,c,q in ((0,.07,.03,2.11),(w-.07,w,.03,2.11),(.07,w-.07,.03,.15),(.07,w-.07,2.04,2.11)):d.box(a,b,-.025,.025,c,q,'alu')
d.box(.07,w-.07,-.006,.006,.15,2.04,'glass');d.dec((.36,-.008,1.57),(.56,-.008,1.57),(.56,-.008,1.66),(.36,-.008,1.66),'d_open')
for y in (-1,1):
    d.box(w-.05,w-.02,y*.025,y*.035,.86,1.10,'gold');d.cyl((w-.035,y*.03,1.05),.009,.045 if y<0 else -.045,'gold','y',12);d.box(w-.17,w-.025,y*.065,y*.082,1.04,1.06,'gold')
d.box(.08,.32,.03,.075,2.05,2.10,'alu');d.build(ED)
# ================= shared: elevator landing wall =================
EX,DX0,DX1=-3.2,-3.62,-2.78
def landing(z,ground):
    ZT=3.15 if ground else 2.9
    m='cream'
    for a,b,c,q in ((-4.45,-3.775,0,ZT),(-2.64,-2.38,0,ZT),(-3.775,-2.64,2.27,ZT)):z.box(a,b,1.99,2.05,c,q,m)
    z.box(-4.46,DX0,1.975,1.99,0,ZT,'black','+y');z.box(DX1,-2.3,1.975,1.99,0,ZT,'black','+y')
    # bevelled steel surround
    for (a,b) in ((-3.775,DX0),(DX1,-2.64)):
        z.box(a,b,1.96,2.075,0,2.27,'steel')
    z.box(-3.775,-2.64,1.96,2.076,2.10,2.27,'steel')
    for a in (DX0-.045,DX1+.041):z.box(a,a+.004,2.07,2.078,0,2.145,'steel_d')
    z.box(DX0-.045,DX1+.045,2.07,2.079,2.141,2.145,'steel_d')
    z.box(DX0,DX1,1.905,2.075,-.02,.004,'steel');[z.box(DX0,DX1,y,y+.006,.004,.006,'black') for y in (1.955,2.0,2.03)]
    for x in ((-3.98,) if ground else ()):z.box(x-.004,x+.004,2.05,2.053,.09,ZT,'black')
    z.box(-3.78,-3.774,2.05,2.053,.09,ZT,'black');z.box(-3.775,-2.64,2.05,2.053,2.27,2.276,'black');z.box(-2.386,-2.38,2.05,2.056,.09,ZT,'black')
    for a,b in ((-4.45,-3.775),(-2.64,-2.38)):z.box(a,b,2.05,2.06,0,.09,'skirt')
    if ground:
        z.box(-4.46,-4.445,2.045,2.056,.0,ZT,'black')
        z.box(-3.957,-3.845,2.05,2.072,1.455,1.80,'black');z.dec((-3.845,2.073,1.455),(-3.957,2.073,1.455),(-3.957,2.073,1.80),(-3.845,2.073,1.80),'d_disp')
        z.box(-4.337,-4.007,2.056,2.062,1.465,1.63,'plastic');z.dec((-4.007,2.063,1.465),(-4.337,2.063,1.465),(-4.337,2.063,1.63),(-4.007,2.063,1.63),'d_load')
def seams(z,axis,c,side,us,z0,z1,t=.004,w=.005):
    """thin black reveals on a wall; c=wall plane, side=+-1 outward"""
    for u in us:
        if axis=='x':z.box(min(c,c+side*t),max(c,c+side*t),u-w/2,u+w/2,z0,z1,'black')
        else:z.box(u-w/2,u+w/2,min(c,c+side*t),max(c,c+side*t),z0,z1,'black')
def down(z,x,y,zc,e,col=WARM,zoff=0,ang=130):
    z.cyl((x,y,zc-.012),.062,.012,'alu_w',seg=28);z.cyl((x,y,zc-.014),.048,.003,'e_lampy',seg=24)
    lamp(f'L_{z.n}_{x:.1f}_{y:.1f}',(x,y,zc-.03+z.off.z),e,col,size=.045,ang=ang,blend=.7)
# ================= GROUND FLOOR =================
z=Z('G_interior','G_INT');ZT=3.15
z.face([(-6.25,.12,0),(-4.45,.12,0),(-4.45,8,0),(-6.25,8,0)],'tile');z.face([(-4.45,2.05,0),(-2.38,2.05,0),(-2.38,6,0),(-4.45,6,0)],'tile')
z.face([(-6.25,3.35,ZT),(-4.45,3.35,ZT),(-4.45,.1,ZT),(-6.25,.1,ZT)],'ceil');z.face([(-4.45,3.35,ZT),(-2.38,3.35,ZT),(-2.38,2.0,ZT),(-4.45,2.0,ZT)],'ceil');z.face([(-4.1,6,ZT),(-2.38,6,ZT),(-2.38,3.35,ZT),(-4.1,3.35,ZT)],'ceil')
z.box(-6.35,-6.25,.12,3.3,0,ZT,'white','-x+z-z');z.box(-6.25,-5.5,3.3,3.4,0,ZT,'white','+z-z')
SH=3.9;z.box(-5.6,-5.5,3.4,8,0,SH,'white','-x');z.box(-5.6,-4.0,8,8.1,0,SH,'white','+y');z.box(-5.6,-4.1,3.35,8.1,SH,SH+.06,'ceil','+z');z.box(-5.6,-4.1,3.25,3.35,ZT,SH,'white')
z.box(-6.25,-6.18,.12,.2,0,ZT,'white');z.box(-4.6,-4.45,.12,.2,0,ZT,'white');z.box(-6.25,-4.45,.10,.18,3.06,ZT,'white')
# stairs
rise,tr=.17,.29
for i in range(17):
    y=3.12+i*tr;z.box(-5.5,-4.1,y-.02,y+tr,rise*i,rise*(i+1),{'*':'gstair'},'-z+y');z.box(-4.115,-4.1,y-.02,y+tr,rise*(i+1),rise*(i+1)+.17,'gstair','-z+x')
z.box(-5.5,-4.1,3.12+17*tr,8,rise*17-.1,rise*17,'gstair')
# stair/lobby dividing wall
z.box(-4.1,-3.98,3.3,8,0,SH,{'*':'white','+x':'wood_b','-y':'wood_b'},'-z');z.box(-4.104,-4.094,3.296,3.306,0,ZT,'black');z.box(-3.986,-3.976,3.296,3.306,0,ZT,'black')
seams(z,'x',-3.98,1,(4.2,5.1),.09,ZT);z.box(-3.98,-3.97,3.3,6,0,.09,'skirt');z.box(-4.1,-3.98,3.29,3.3,0,.09,'skirt')
z.box(-4.112,-4.1,3.72,3.80,1.32,1.44,'plastic');z.box(-4.118,-4.112,3.745,3.775,1.35,1.41,'alu_w')
# licence wall
z.box(-4.45,-4.40,.2,.46,0,ZT,'white','+x');z.box(-4.45,-4.40,.46,2.04,0,ZT,'wood_b','+x');seams(z,'x',-4.45,-1,(.46,),0,ZT)
z.box(-4.46,-4.45,.2,2.05,0,.09,'skirt')
bw,bh,by,bz=1.24,1.344,1.26,1.0
z.box(-4.487,-4.478,by-bw/2,by+bw/2,bz,bz+bh,'plastic','-x');z.dec((-4.488,by+bw/2,bz),(-4.488,by-bw/2,bz),(-4.488,by-bw/2,bz+bh),(-4.488,by+bw/2,bz+bh),'d_board')
for y in (by-bw/2+.03,by+bw/2-.03):
    for q in (bz+.04,bz+bh/2,bz+bh-.04):z.cyl((-4.45,y,q),.009,-.05,'alu','x',12)
landing(z,True)
# lobby right wall + end wall with dark door
z.box(-2.38,-2.30,2.05,6.05,0,ZT,'wood_b','+x+z-z');seams(z,'x',-2.38,-1,(2.95,3.9,4.95),.09,ZT);z.box(-2.39,-2.38,2.06,6,0,.09,'skirt')
z.box(-3.98,-3.68,6,6.1,0,ZT,'wood_b','+y');z.box(-2.72,-2.38,6,6.1,0,ZT,'wood_b','+y');z.box(-3.68,-2.72,6,6.1,2.17,ZT,'wood_b','+y')
seams(z,'y',6,-1,(-3.68,-2.72),.09,ZT);z.box(-3.68,-2.72,5.996,6,2.17,2.175,'black')
z.box(-3.68,-3.61,5.985,6.08,0,2.17,'dgrey');z.box(-2.79,-2.72,5.985,6.08,0,2.17,'dgrey');z.box(-3.61,-2.79,5.985,6.08,2.10,2.17,'dgrey');z.box(-3.605,-2.795,6.02,6.06,.01,2.095,'dgrey')
z.box(-2.90,-2.86,6.005,6.02,.98,1.12,'black');z.box(-3.02,-2.865,5.975,5.99,1.05,1.07,'black');z.box(-3.98,-3.68,5.99,6,0,.09,'skirt');z.box(-2.72,-2.38,5.99,6,0,.09,'skirt')
for x,y,en_ in ((-5.25,1.0,46),(-5.1,2.6,46),(-3.2,2.75,40),(-3.2,4.6,46)):down(z,x,y,ZT,en_)
lamp('L_stairs',(-4.8,5.6,3.65),34,WARM,'POINT',.15);lamp('L_stairs2',(-4.8,3.9,3.6),14,WARM,'POINT',.15)
z.build()
# ================= CABIN =================
DR=empty('ELEVATOR_DRIVE',(0,0,0),'CABIN');c=Z('CAB_interior','CABIN')
X0,X1,Y0,Y1=-4.02,-2.70,.56,1.80;CH=2.25
c.face([(X0,Y0,0),(X1,Y0,0),(X1,Y1+.10,0),(X0,Y1+.10,0)],'tile');c.face([(X0,Y1+.03,CH),(X1,Y1+.03,CH),(X1,Y0,CH),(X0,Y0,CH)],'cabceil')
c.box(X0-.04,X0,Y0,Y1+.04,0,CH,'steel','-x+z-z');c.box(X1,X1+.04,Y0,Y1+.04,0,CH,'steel','+x+z-z');c.box(X0,X1,Y0-.04,Y0,0,CH,'steel','-y+z-z')
c.box(-3.76,-2.96,Y0,Y0+.012,.01,CH-.01,'glass');seams(c,'x',X0,1,(1.05,1.45),0,CH);seams(c,'x',X1,-1,(1.05,1.45),0,CH)
c.box(X0,DX0,Y1,Y1+.04,0,CH,'steel','-x');c.box(DX1,X1,Y1,Y1+.04,0,CH,'steel','+x');c.box(DX0,DX1,Y1,Y1+.04,2.10,CH,'steel')
c.box(DX0-.03,DX0-.026,Y1-.003,Y1,0,2.2,'steel_d');c.box(X0,X1,Y0,Y0+.02,0,.07,'steel_d');c.box(X0,X0+.012,Y0,Y1,0,.07,'steel_d');c.box(X1-.012,X1,Y0,Y1,0,.07,'steel_d')
# panel plate
px,py=-3.838,Y1-.012;c.box(px-.135,px+.135,py,Y1,.95,1.96,'steel');c.box(px-.137,px+.137,py+.003,Y1,.946,1.964,'black')
c.box(px-.105,px+.105,py-.004,py,1.60,1.93,'black');c.box(px-.105,px+.105,py-.0045,py,1.585,1.605,'plastic')
for sx in (-.05,.05):
    for r,k in ((.004,1),(.011,7),(.018,12)):
        for i in range(k):c.cyl((px+sx+r*math.cos(i*6.283/k),py-.004,1.665+r*math.sin(i*6.283/k)),.0011,.0006,'alu_w','y',6)
sw,sh=.2,.256;c.dec((px-sw/2,py-.0015,1.31),(px+sw/2,py-.0015,1.31),(px+sw/2,py-.0015,1.31+sh),(px-sw/2,py-.0015,1.31+sh),'d_sticker')
def button(z,x,zz,n,y=py):
    r=.0215;z.cyl((x,y,zz),r,.005,'steel_d','y',36,caps=False);z.cyl((x,y-.005,zz),r,.0025,'steel','y',36,top='b_'+n,r2=r*.93)
for n_,zz in (('3',1.255),('2',1.203),('0',1.099)):button(c,px,zz,n_)
for n_,dx in (('open',-.057),('bell',0),('close',.057)):button(c,px+dx,1.052,n_)
for x in (-3.70,-3.02):
    for y in (.85,1.35):
        c.cyl((x,y,CH-.008),.05,.008,'alu_w',seg=28);c.cyl((x,y,CH-.010),.04,.003,'e_lampy',seg=24);lamp(f'L_cab_{x}_{y}',(x,y,CH-.03),17,(1,.88,.72),size=.04,ang=140,blend=.7).parent=DR
c.build(DR)
B1=empty('MOVER_button_1',(px,py,1.151),'CABIN',DR);b=Z('button_1','CABIN');button(b,0,0,'1',0);b.build(B1)
def leaf(name,x0,x1,y0,y1,coll,parent,lip):
    k=Z(name,coll);k.box(x0,x1,y0,y1,.006,2.13,'steel');lx=x1 if lip>0 else x0;k.box(lx-.0015,lx+.0015,y0-.001,y1+.001,.006,2.13,'black');return k.build(parent)
for tag,coll,par,y0,y1,off in (('cab','CABIN',DR,1.87,1.895,0),('landing_G','G_INT',None,1.92,1.945,0),('landing_F1','F1_INT',None,1.92,1.945,H1)):
    for sd,a,bb in (('L',-3.64,EX),('R',EX,-2.76)):
        m_=empty(f'MOVER_lift_{tag}_{sd}',(0,0,off),coll,par);leaf(f'lift_{tag}_{sd}',a,bb,y0,y1,coll,m_,1 if sd=='L' else -1)
sh_=Z('SHAFT','CABIN');sh_.box(-4.3,-2.42,.3,1.97,-.4,7.2,'hole');[sh_.d[0][1].__setitem__(i,f_[::-1]) for i,f_ in enumerate(sh_.d[0][1])]
so=sh_.build();
# shaft gets openings at both landings
bm=bmesh.new();bm.from_mesh(so[0].data);[bm.faces.remove(f_) for f_ in list(bm.faces) if all(abs(v.co.y-1.97)<1e-4 for v in f_.verts)];bm.to_mesh(so[0].data);bm.free()
# ================= FIRST FLOOR =================
z=Z('F1_interior','F1_INT',(0,0,H1));ZT=2.9;FY0,FY1=4.73,4.85
z.face([(-3.98,2.05,0),(-2.38,2.05,0),(-2.38,4.85,0),(-3.98,4.85,0)],'tile');z.face([(-3.75,4.85,0),(6.6,4.85,0),(6.6,10,0),(-3.75,10,0)],'tile');z.face([(-1.85,.2,0),(6.6,.2,0),(6.6,4.85,0),(-1.85,4.85,0)],'tile')
z.face([(-4,10,ZT),(6.6,10,ZT),(6.6,.2,ZT),(-4,.2,ZT)],'ceil')
landing(z,False)
z.box(-4.06,-3.98,2.05,4.73,0,ZT,'wood_a','-x+z-z');z.box(-2.38,-2.30,2.05,4.73,0,ZT,'wood_a','+z-z')
for x,s_,m_ in ((-3.98,1,'d_stripl'),(-2.38,-1,'d_stripr')):
    a,b_=(2.056,2.30) if s_>0 else (2.30,2.056)
    z.dec((x+s_*.003,a,.09),(x+s_*.003,b_,.09),(x+s_*.003,b_,ZT),(x+s_*.003,a,ZT),m_);seams(z,'x',x,s_,(2.30,3.1,3.9),.09,ZT);z.box(min(x,x+s_*.01),max(x,x+s_*.01),2.06,4.73,0,.09,'skirt')
# lobby door wall
z.box(-3.98,-3.70,FY0,FY1,0,ZT,'wood_a');z.box(-2.70,-2.38,FY0,FY1,0,ZT,'wood_a');z.box(-3.70,-2.70,FY0,FY1,2.16,ZT,'wood_a');z.box(-2.38,-1.85,FY0,FY1,0,ZT,'wood_a')
seams(z,'y',FY0,-1,(-3.70,-2.70),.09,ZT);z.box(-3.7,-2.7,FY0-.004,FY0,2.16,2.166,'black')
for a,b_,c_,d_ in ((-3.70,-3.62,0,2.16),(-2.78,-2.70,0,2.16),(-3.62,-2.78,2.08,2.16)):z.box(a,b_,FY0-.015,FY1+.015,c_,d_,'alu_w')
z.box(-1.858,-1.842,FY1-.004,FY1+.006,0,ZT,'black');z.box(-3.98,-3.70,FY0-.01,FY0,0,.09,'skirt');z.box(-2.70,-2.39,FY0-.01,FY0,0,.09,'skirt');z.box(-2.70,-1.85,FY1,FY1+.01,0,.13,'skirt')
# forward corridor left wall with switches, niche; end wall
z.box(-3.85,-3.75,FY1,10,0,ZT,'wood_a','-x+z-z');seams(z,'x',-3.75,1,(6.0,6.9,8.0,9.0),0,ZT);z.box(-3.75,-3.74,FY1+.02,10,0,.09,'skirt')
for i in range(3):
    for j in range(2):
        y,q=5.80+j*.10,1.62-i*.12;z.box(-3.75,-3.738,y-.043,y+.043,q-.05,q+.05,'plastic');z.box(-3.738,-3.733,y-.017,y+.017,q-.028,q+.028,'switch_red' if i==2 else 'alu_w')
z.box(-3.85,6.6,10,10.1,0,ZT,'wood_a','+y+z-z');seams(z,'y',10,-1,(-2.9,-2.0,.0,1.2,2.4,3.6,4.8),0,ZT)
z.box(-1.85,-.45,9.96,10,0,2.2,'alu_w');z.box(-1.72,-1.15,9.94,9.965,0,2.08,'cream');z.box(-1.145,-.58,9.94,9.965,0,2.08,'cream')
z.box(-1.42,-1.06,9.90,9.99,2.34,2.72,'black');z.dec((-1.41,9.895,2.35),(-1.07,9.895,2.35),(-1.07,9.895,2.71),(-1.41,9.895,2.71),'d_nolift')
z.cyl((-3.3,8.6,ZT-.05),.05,.05,'dgrey');z.box(-3.75,-3.55,7.2,7.8,2.45,2.8,'plastic')
LP=2.05
def low_front(z,y0,y1,xs,side,pl):
    """row of rooms: fixed panels, plates and door slots. xs list of room left x"""
def cap(z,a,b,c,d):z.box(a,b,c,d,LP,LP+.022,'black')
# ----- room row (street side) partitions
RX=[-1.85,.77,3.39,6.01]
for k in range(3):
    x=RX[k];xe=x+2.5
    z.box(x,-.80+x+1.85,FY0,FY1,0,LP,'wood_a','-z');z.box(x+1.05,x+1.51,FY0,FY1,0,LP,'wood_a','-z');z.box(x+1.51,x+1.55,FY0,FY1,0,LP,'wood_a','-z');[z.box(q,q+.012,y0_,y0_+.012,0,LP,'black') for q in (x+1.505,x+1.541) for y0_ in (FY0-.003,FY1-.009)]
    for s_,y in ((-1,FY0),(1,FY1)):seams(z,'y',y,s_,(x+1.05,),.13,LP);z.box(x,x+1.51,min(y,y+s_*.01),max(y,y+s_*.01),0,.13,'skirt');z.box(x,x+1.51,min(y,y+s_*.012),max(y,y+s_*.012),.128,.134,'black')
    z.box(xe-.03,xe,FY0-.003,FY1+.003,0,LP,'black');cap(z,x,x+1.55,FY0-.005,FY1+.005)
    pc=x+1.27;z.box(pc-.152,pc+.152,FY1,FY1+.008,1.69,1.865,'black')
    if k==0:z.dec((pc+.15,FY1+.0085,1.692),(pc-.15,FY1+.0085,1.692),(pc-.15,FY1+.0085,1.862),(pc+.15,FY1+.0085,1.862),'d_plate')
    if k:
        z.box(x+1.55,xe-.03,FY1-.06,FY1-.03,.02,LP-.05,'doorcream');z.dec((xe-.03,FY1-.028,.02),(x+1.55,FY1-.028,.02),(x+1.55,FY1-.028,2.0),(xe-.03,FY1-.028,2.0),'d_door')
    # side partition to next room
    z.box(xe,xe+.12,.55,FY1,0,LP,'wood_a','-z');cap(z,xe,xe+.12,.55,FY1+.005);z.box(xe,xe+.12,FY1,FY1+.004,.0,LP,'wood_a','-z-y')
    seams(z,'x',xe,-1,(1.6,2.7,3.75),.16,LP);z.box(xe-.01,xe,.55,FY0,0,.155,'wood_a');z.box(xe-.012,xe,.55,FY0,.153,.16,'black')
# facade-side wall with windows
WN=[(-1.33,.48,1.02,2.5),(1.4,3.0,1.02,2.5),(4.0,5.7,1.02,2.5)]
zz=Z('tmp','x');holes=[(a,b_,c_,d_) for a,b_,c_,d_ in WN]
def inwall(z,y):
    # wall facing +y with holes (mirror winding)
    xs=sorted({-1.85,6.6,*[h[0] for h in holes],*[h[1] for h in holes]});zs=[0,1.02,2.5,ZT]
    for i in range(len(xs)-1):
        for j in range(3):
            cx,cz=(xs[i]+xs[i+1])/2,(zs[j]+zs[j+1])/2
            if not any(h[0]<cx<h[1] and h[2]<cz<h[3] for h in holes):z.face([(xs[i+1],y,zs[j]),(xs[i],y,zs[j]),(xs[i],y,zs[j+1]),(xs[i+1],y,zs[j+1])],'wood_a')
inwall(z,.55)
for i,(a,b_,c_,d_) in enumerate(WN):
    z.box(a-.02,a,.40,.565,c_-.02,d_+.02,'alu_w');z.box(b_,b_+.02,.40,.565,c_-.02,d_+.02,'alu_w');z.box(a-.05,b_+.05,.40,.60,c_-.03,c_,'alu_w');z.box(a,b_,.40,.56,d_,d_+.02,'alu_w')
    z.face([(b_,.44,c_),(a,.44,c_),(a,.44,d_),(b_,.44,d_)],'glass');mu=b_-.42
    for q in ((a,a+.06,c_,d_),(b_-.05,b_,c_,d_),(mu-.05,mu+.05,c_,d_)):z.box(q[0],q[1],.45,.50,q[2],q[3],'alu')
    for q in ((c_,c_+.06),(d_-.05,d_)):z.box(a+.06,b_-.05,.45,.495,q[0],q[1],'alu')
    z.box(a,b_,.50,.55,2.40,2.5,'white')
    if i==0:
        for x in (a+.05,mu+.02):
            for dx in (-.012,.012):z.cyl((x+dx,.53,1.55),.0028,.86,'plastic',seg=6)
            z.cyl((x,.53,1.55),.0145,.004,'plastic','y',12)
        z.box(mu+.10,mu+.20,.50,.53,1.05,1.075,'black')
seams(z,'y',.55,1,(-1.38,),.0,ZT);seams(z,'y',.55,1,(-.4,.2),0,.99)
# room-1 long wall (shared with lift shaft) full height
z.box(-1.95,-1.85,.2,FY0,0,ZT,'wood_a','-x+z-z');seams(z,'x',-1.85,1,(.9,1.95,3.15,4.2),0,ZT)
for y,q in ((.0,0),):pass
z.box(-1.85,-1.838,2.05,2.13,1.0,1.08,'plastic');z.box(-1.63,-1.55,.55,.562,1.12,1.20,'plastic')
# corridor end wall/window
z.box(6.6,6.7,.2,10,0,ZT,'wood_a','+x+z-z');z.box(6.57,6.6,4.95,6.05,.95,2.6,'alu');z.box(6.56,6.575,5.0,5.48,1.0,1.75,'glass');z.box(6.56,6.575,5.52,6.0,1.0,1.75,'glass');z.box(6.56,6.575,5.0,5.48,1.8,2.55,'glass');z.box(6.56,6.575,5.52,6.0,1.8,2.55,'glass')
# island (opposite row)
IY=6.15
for k in range(3):
    x=-2.35+2.9*k;xe=min(x+2.9,6.6)
    z.box(x,x+1.6,IY,IY+.12,0,LP,'wood_a','-z');seams(z,'y',IY,-1,(x+.55,x+1.1),.13,LP);z.box(x,x+1.6,IY-.01,IY,0,.13,'skirt');z.box(x,x+1.6,IY-.012,IY,.128,.134,'black');cap(z,x,xe,IY-.005,IY+.125)
    z.box(x+1.15,x+1.45,IY-.008,IY,1.69,1.865,'black')
    z.box(x+1.6,x+1.64,IY-.003,IY+.12,0,LP,'black');z.box(x+1.64,x+2.5,IY+.03,IY+.06,.02,2.0,'doorcream');z.dec((x+1.64,IY+.028,.02),(x+2.5,IY+.028,.02),(x+2.5,IY+.028,2.0),(x+1.64,IY+.028,2.0),'d_door')
    for q in (1.85,1.6,.35):z.box(x+2.49,x+2.52,IY-.004,IY+.03,q-.05,q+.05,'black')
    if x+2.5<6.6:z.box(x+2.5,xe,IY,IY+.12,0,LP,'wood_a','-z')
z.box(-2.35,-2.23,IY+.12,9.2,0,LP,'wood_a','-z');cap(z,-2.355,-2.225,IY,9.205);seams(z,'x',-2.35,-1,(7.1,8.1),.13,LP);z.box(-2.36,-2.35,IY-.01,9.2,0,.13,'skirt');z.box(-2.362,-2.35,IY-.012,9.2,.128,.134,'black');z.box(-2.356,-2.344,IY-.006,IY+.006,0,LP,'black')
z.box(-2.35,6.6,9.1,9.2,0,LP,'wood_a','-z')
# ceiling: beam, vents, downlights
z.box(1.2,1.6,4.0,10,2.68,ZT,'ceil','+z')
for x,y in ((-.6,5.3),(2.6,5.7),(4.7,5.2),(-3.0,7.5)):
    z.box(x-.17,x+.17,y-.1,y+.1,ZT-.012,ZT,'alu_w');[z.box(x-.14,x+.14,y-.075+i*.025,y-.063+i*.025,ZT-.015,ZT-.011,'black') for i in range(6)]
z.cyl((-1.6,5.7,ZT-.04),.05,.04,'plastic')
for x,y,q in ((-3.2,2.75,34),(-3.2,4.1,34),(-3.05,5.5,32),(-1.3,5.5,32),(.3,5.5,32),(2.1,5.5,32),(3.7,5.5,32),(5.4,5.5,32),(-3.05,7.4,32),(-3.05,9.1,32),(-.8,7.6,30),(2.2,7.6,30),(4.8,7.6,30),(2.2,2.7,34),(4.8,2.7,34)):down(z,x,y,ZT,q)
for x,y,q in ((-.75,1.75,26),(-.75,3.45,26),(.15,2.6,20)):down(z,x,y,ZT,q,(1,.86,.69))
z.build()
# F1 lobby door (own hinge, opens into the corridor)
FD=empty('MOVER_F1_door',(-3.615,FY1-.02,H1),'F1_INT');d=Z('F1_door_leaf','F1_INT');w=.83
for a,b_,c_,q in ((0,.075,.01,2.075),(w-.075,w,.01,2.075),(.075,w-.075,.01,.09),(.075,w-.075,2.0,2.075)):d.box(a,b_,-.022,.022,c_,q,'alu_w')
d.box(.075,w-.075,-.006,.006,.09,2.0,'frost')
for y in (-1,1):d.box(w-.055,w-.02,y*.022,y*.030,.92,1.12,'alu_w');d.box(w-.155,w-.03,y*.055,y*.07,1.05,1.072,'alu_w');d.cyl((w-.038,y*.028,1.06),.009,.035 if y<0 else -.035,'alu_w','y',10)
d.build(FD)
# room-1 perforated door: solid core + two really perforated skins (depth)
RD=empty('MOVER_room1_door',(.615,FY1-.04,H1),'R1');w,h,z0=.905,1.98,.02
core=Z('room_door_core','R1');core.box(-w,0,-.0125,.0125,z0,z0+h,'hole');
e=.0015  # rim proud of the skins on every side: no coplanar faces
for a,b_,c_,q in ((-w-e,-w+.004,z0-e,z0+h+e),(-.004,e,z0-e,z0+h+e),(-w+.004,-.004,z0-e,z0+.004),(-w+.004,-.004,z0+h-.004,z0+h+e)):core.box(a,b_,-.0187,.0187,c_,q,'doorcream')
for q in (1.80,1.52,.33):core.box(-.012,.022,.012,.024,q-.065,q+.065,'black');core.cyl((.004,.024,q-.065),.007,.13,'black',seg=10)
core.build(RD)
for tag,yy in (('front',.018),('back',-.0125)):
    me=mask_mesh('room_door_skin_'+tag,'m_door',w,h,.0055,eps=.9,border=(0,0,w,h),min_area=60)
    # corridor-side view: hinge left -> mirror so the pattern reads as ref 13
    me.transform(Matrix.Diagonal((-1,1,1,1)));me.flip_normals();me.transform(Matrix.Translation((0,yy-.0055,z0)))
    me.materials.clear();me.materials.append(mat('doorcream'));me.polygons.foreach_set('material_index',[0]*len(me.polygons));me.polygons.foreach_set('use_smooth',[False]*len(me.polygons))
    o=link(bpy.data.objects.new('room_door_skin_'+tag,me),'R1');o.parent=RD;o['lm']=3
pr=Z('room_door_proxy','R1')
pr.dec((0,.018,z0),(-w,.018,z0),(-w,.018,z0+h),(0,.018,z0+h),'doorcream',((0,0),(.5,0),(.5,1),(0,1)));pr.dec((-w,-.018,z0),(0,-.018,z0),(0,-.018,z0+h),(-w,-.018,z0+h),'doorcream',((1,0),(.5,0),(.5,1),(1,1)))
o=pr.build(RD)[0];o['lm']=4
# ================= ROOM 1 furniture =================
r=Z('R1_sofa','R1',(0,0,H1));V='velvet'
WX,WY,SD=-1.85,.55,.80
def seat(x0,x1,y0,y1):r.cushion(x0+.003,x1-.003,y0+.003,y1-.003,.17,.445,V,.022)
# window sofa seats
xs=[-1.05,-.45,.13,.62-.02];
for a,b_ in zip(xs[:-1],xs[1:]):
    seat(a,b_,WY+.17,WY+SD);r.cushion(a+.004,b_-.004,WY+.01,WY+.21,.40,.87,V,.03,rot=((0,WY+.01,.42),Matrix.Rotation(-.10,3,'X')))
seat(WX+.17,-1.05,WY+.17,WY+SD);r.cushion(WX+.20,-1.055,WY+.01,WY+.21,.40,.87,V,.03,rot=((0,WY+.01,.42),Matrix.Rotation(-.10,3,'X')))
ys=[WY+SD,2.02,2.72,3.42,4.12,4.42]
for i,(a,b_) in enumerate(zip(ys[:-1],ys[1:])):
    if i<4:seat(WX+.17,WX+SD,a,b_)
    if i<4:r.cushion(WX+.01,WX+.21,a+.004,b_-.004,.40,.87,V,.03,rot=((WX+.01,0,.42),Matrix.Rotation(.10,3,'Y')))
r.cushion(WX+.01,WX+.21,WY+.18,WY+SD-.004,.40,.87,V,.03,rot=((WX+.01,0,.42),Matrix.Rotation(.10,3,'Y')))
r.cushion(WX+.02,WX+SD,4.125,4.69,.17,.53,V,.022)
def bolster(cx,cy,ax,L=.36,wd=.2):
    b=bmesh.new();n=14;pr_=[(-wd/2,0)]+[(-wd/2*math.cos(math.pi*i/n),.10+wd/2*math.sin(math.pi*i/n)) for i in range(n+1)]+[(wd/2,0)]
    A=[];
    for s_ in (-L/2,L/2):A.append([b.verts.new((cx+(s_ if ax=='x' else u),cy+(u if ax=='x' else s_),.44+v)) for u,v in pr_])
    m_=len(pr_);[b.faces.new((A[0][i],A[1][i],A[1][(i+1)%m_],A[0][(i+1)%m_])) for i in range(m_)];b.faces.new(A[0][::-1]);b.faces.new(A[1]);bmesh.ops.recalc_face_normals(b,faces=b.faces);bmesh.ops.bevel(b,geom=[e_ for e_ in b.edges if e_.calc_face_angle(0)>1],offset=.008,segments=2,affect='EDGES');r.bm(b,V)
bolster(-.20,1.02,'y');bolster(-1.42,2.42,'x')
# black base frame + legs
for a,b_,c_,d_ in ((WX+.05,.6,WY+.12,WY+SD-.03),(WX+.12,WX+SD-.03,WY+.3,4.67)):r.box(a,b_,c_,d_,.115,.17,'black')
for x,y in ((.57,WY+SD-.06),(-.45,WY+SD-.06),(-1.0,WY+SD-.10),(WX+SD-.06,2.02),(WX+SD-.06,2.9),(WX+SD-.06,3.7),(WX+SD-.06,4.62),(.57,WY+.2)):r.box(x-.02,x+.02,y-.02,y+.02,0,.12,'black')
r.build()
# ================= TABLE =================
TB=empty('TABLE_LOCAL',(-.17,2.78,H1),'TABLE');t=Z('TABLE_set','TABLE');R_=.30;zt=.50
t.cyl((0,0,zt-.018),R_,.017,'orange',seg=128,r2=R_);t.cyl((0,0,zt-.001),R_-.0012,.001,'slate',seg=128,caps=False)
cent=[(R_-.0012)*Vector((math.cos(i*2*math.pi/128),math.sin(i*2*math.pi/128),0)) for i in range(128)]
t.face([(v.x,v.y,zt) for v in cent],'slate',[(v.x/.45,v.y/.29) for v in cent])
q0=math.radians(20);bt=[Vector((.31*math.cos(q0+i*math.pi/2),.31*math.sin(q0+i*math.pi/2),.012)) for i in range(4)];tp=[Vector((.20*math.cos(q0+math.pi/4+i*math.pi/2),.20*math.sin(q0+math.pi/4+i*math.pi/2),zt-.022)) for i in range(4)]
for i in range(4):
    t.rod(bt[i],bt[(i+1)%4],.0075,'wire');t.rod(bt[i],tp[i],.007,'wire');t.rod(bt[i],tp[i-1],.007,'wire');t.rod(tp[i],tp[(i+1)%4],.006,'wire');t.cyl(bt[i]-Vector((0,0,.012)),.012,.02,'wire',seg=12)
# ashtray
ax_,ay_=-.215,.07;prof=[(.0,.006),(.034,.006),(.0375,.012),(.039,.034),(.0415,.034),(.0415,.004),(.039,.0),(0,.0)];N=48
for (r0,h0),(r1,h1) in zip(prof[:-1],prof[1:]):
    for i in range(N):
        A0,A1=2*math.pi*i/N,2*math.pi*(i+1)/N;P0=lambda r_,h_,a_:(ax_+r_*math.cos(a_),ay_+r_*math.sin(a_),zt+h_)
        f_=[P0(r0,h0,A0),P0(r0,h0,A1),P0(r1,h1,A1),P0(r1,h1,A0)]
        f_=[p for j,p in enumerate(f_) if p!=f_[j-1]]
        if len(f_)>2:t.face(f_,'ash')
# call bell
bx,by_=.245,.022;prof=[(.030,.0,'bellwhite'),(.0345,.002,'bellwhite'),(.0355,.005,'bellred'),(.0360,.009,'bellred'),(.0345,.0135,'bellred'),(.0315,.0165,'bellred'),(.0287,.0178,'bellred'),(.0282,.0178,None)]
for (r0,h0,m0),(r1,h1,m1) in zip(prof[:-1],prof[1:]):
    for i in range(72):
        A0,A1=2*math.pi*i/72,2*math.pi*(i+1)/72;P0=lambda r_,h_,a_:(bx+r_*math.cos(a_),by_+r_*math.sin(a_),zt+h_);t.face([P0(r0,h0,A0),P0(r0,h0,A1),P0(r1,h1,A1),P0(r1,h1,A0)],m0)
ba=math.radians(-4);t.face([(bx+.0282*math.cos(a_),by_+.0282*math.sin(a_),zt+.0178) for a_ in [2*math.pi*i/72 for i in range(72)]],'d_bell',[(.5+.497*math.cos(2*math.pi*i/72-ba),.5+.497*math.sin(2*math.pi*i/72-ba)) for i in range(72)])
t.build(TB)
me=mask_mesh('TABLE_logo','m_table',.6,.6,.0006,eps=.8,min_area=150);me.transform(Matrix.Rotation(-math.pi/2,4,'X'));me.transform(Matrix.Translation((-.3,-.3,0)));zmin=min(v.co.z for v in me.vertices);me.transform(Matrix.Translation((0,0,zt-zmin+.0001)));me.materials.clear();me.materials.append(mat('orange'));me.polygons.foreach_set('material_index',[0]*len(me.polygons))
o=link(bpy.data.objects.new('TABLE_logo',me),'TABLE');o.parent=TB;o['lm']=5
# napkin holder (local: front face on y=0, x 0..W)
HB=empty('HOLDER_LOCAL',(-.082,.213,zt),'TABLE',TB);HB.rotation_euler=(0,0,math.radians(-3.6));k=Z('HOLDER','TABLE');W,D,H=.222,.098,.080;th=.003
def scoop(y0,y1,zc,x0=.0,x1=W,dip=.022,m='hblack'):
    n=24;top=lambda u:zc-dip*max(0,min(1,(1-abs(2*u-1)-.10)/.5))**.8*(1 if abs(2*u-1)<.9 else 0)
    for i in range(n):
        a,b_=i/n,(i+1)/n;xa,xb=x0+(x1-x0)*a,x0+(x1-x0)*b_;ya,yb=y0,y1
        for f_ in ([(xa,y0,0),(xb,y0,0),(xb,y0,top(b_)),(xa,y0,top(a))],[(xb,y1,0),(xa,y1,0),(xa,y1,top(a)),(xb,y1,top(b_))],[(xa,y0,top(a)),(xb,y0,top(b_)),(xb,y1,top(b_)),(xa,y1,top(a))]):k.face(f_,m)
# front box: face plate with decal, rounded lip leaning back with scooped edge
k.dec((0,0,0),(W,0,0),(W,0,H),(0,0,H),'d_holder')
n=28
def lip(u):e_=min(u,1-u);t_=max(0,min(1,(e_-.05)/.22));return .034-.026*(t_*t_*(3-2*t_))
for i in range(n):
    a,b_=i/n,(i+1)/n;k.face([(W*a,0,H),(W*b_,0,H),(W*b_,lip(b_),H+.004),(W*a,lip(a),H+.004)],'hblack');k.face([(W*b_,.0,H-.003),(W*a,.0,H-.003),(W*a,lip(a),H+.001),(W*b_,lip(b_),H+.001)],'hblack');k.face([(W*a,lip(a),H+.004),(W*b_,lip(b_),H+.004),(W*b_,lip(b_),H+.001),(W*a,lip(a),H+.001)],'hblack')
k.box(0,th,0,.052,0,H,'hblack');k.box(W-th,W,0,.052,0,H,'hblack');k.box(0,W,.05,.053,0,H+.012,'hblack');k.box(0,W,0,D,0,.003,'hblack','-z')
k.box(-.004,-.001,.045,D,0,H+.004,'hblack');k.box(W+.001,W+.004,.045,D,0,H+.004,'hblack');k.box(-.004,W+.004,D-.003,D,0,H+.004,'hblack');k.box(0,.03,.032,.05,H+.004,H+.007,'hblack');k.box(W-.062,W-.002,.032,.052,H+.010,H+.013,'hblack')
# straws + clear wrap tips
rng=np.random.default_rng(5);sx=np.linspace(.092,.152,7)
for row,yy in enumerate((.064,.074,.084)):
    for i,x in enumerate(sx):
        x=x+(row%2)*.004;hh=.232+rng.uniform(-.006,.008);lx,ly=rng.uniform(-.004,.004,2);a=Vector((x,yy,.006));b_=Vector((x+lx,yy+ly*.6,hh));k.rod(a,b_,.0039,'straw',14)
        n_=(b_-a).normalized();k.cyl(b_,.0042,.006+rng.uniform(0,.004),'wrap',axis=n_,seg=8,r2=.0052)
        for q_ in range(2):
            v=rng.uniform(-.0035,.0035,3);p=b_+n_*.006;k.face([p+Vector((-.005+v[0],v[1],0)),p+Vector((.005,v[2],0)),p+Vector((.004+v[1],v[0],.010)),p+Vector((-.004,v[2],.012+v[0]))],'wrap')
# paper goods: silhouettes traced on ref 18, un-projected (25 deg view) to their real depth, running down into the box
S18=W/(1093-510)
def zv(v,y):return ((745-v)*S18*1.03-y*.42)/.906-.008
def card(poly,y,bend=.0015):
    q=[((u-510)*S18*(1+y*.9)-.004,y+bend*math.sin(u*.09),zv(v,y)) for u,v in poly];uv=[(u/1536,1-v/864) for u,v in poly]
    A=sum(poly[i][0]*poly[(i+1)%len(poly)][1]-poly[(i+1)%len(poly)][0]*poly[i][1] for i in range(len(poly)))
    if A>0:q=q[::-1];uv=uv[::-1];poly=poly[::-1]
    k.face(q,'d_c18',uv);k.face([(p[0],p[1]+.0012,p[2]) for p in q][::-1],'paper')
    n_=len(poly);j=max(range(n_),key=lambda i:poly[i][1]+poly[(i+1)%n_][1]);i0,i1=j,(j+1)%n_
    if q[i0][0]>q[i1][0]:i0,i1=i1,i0
    P0,P1=q[i0],q[i1];k.face([(P0[0],P0[1],.012),(P1[0],P1[1],.012),P1,P0],'d_c18',[uv[i0],uv[i1],uv[i1],uv[i0]])
card([(462,290),(470,293),(485,313),(492,345),(498,370),(499,400),(491,444),(480,444),(476,370),(475,330)],.066)
card([(557,258),(552,270),(548,300),(548,352),(536,362),(536,439),(492,444),(501,395),(503,350),(511,310),(520,291),(535,272)],.060)
card([(584,298),(582,310),(585,312),(583,325),(590,350),(572,350),(572,330),(575,305)],.086);card([(610,330),(608,347),(597,349),(602,339)],.088)
card([(629,340),(645,344),(657,353),(663,365),(661,382),(640,374),(618,370),(618,353),(629,351)],.080);card([(681,337),(690,338),(696,350),(698,362),(686,391),(669,383),(675,355)],.072)
card([(695,299),(717,313),(717,345),(707,398),(690,391),(699,350),(695,330)],.076);card([(730,290),(735,300),(739,325),(735,360),(735,407),(713,399),(719,360),(728,322),(732,302)],.068)
card([(884,160),(904,147),(905,159),(931,169),(925,220),(932,280),(914,283),(889,286),(888,345),(882,350)],.086);card([(891,286),(1014,277),(1003,400),(883,408)],.066)
def ribbon(top,bot,yt,yb,bulge,ext=None):
    n=len(top)-1;L_=8;G=[];U=[]
    for i in range(n+1):
        g_=[];u_=[]
        for j in range(L_+1):
            f_=j/L_;u=top[i][0]*(1-f_)+bot[i][0]*f_;v=top[i][1]*(1-f_)+bot[i][1]*f_;Y=yt*(1-f_)+yb*f_-bulge*math.sin(math.pi*f_)
            g_.append(((u-510)*S18*(1+Y*.9),Y,zv(v,Y)));u_.append((u/1536,1-v/864))
        if ext:p=g_[-1];g_.append((p[0],p[1]+.002,ext));u_.append(u_[-1])
        G.append(g_);U.append(u_)
    for i in range(n):
        for j in range(len(G[0])-1):k.face([G[i][j+1],G[i+1][j+1],G[i+1][j],G[i][j]],'d_c18',[U[i][j+1],U[i+1][j+1],U[i+1][j],U[i][j]])
ribbon([(539,356),(590,364),(650,387),(700,399),(750,414),(800,419),(870,426),(903,437),(917,440)],[(566,493),(610,479),(660,460),(690,463),(735,462),(800,457),(868,449),(903,455),(917,455)],.047,.026,.004,.075)
ribbon([(530,506),(566,496),(610,480),(665,461),(700,465),(760,462),(820,455),(872,451),(918,455),(950,451),(990,455),(1000,473)],[(543,511),(575,515),(620,516),(670,516),(710,515),(765,511),(822,506),(872,500),(918,493),(950,487),(985,479),(1001,475)],.030,.014,.003,.070)
k.build(HB)
# street ambience for baking
for x in (-14,2,18):lamp(f'L_street_{x}',(x,-13,8.5),1900,(1,.62,.30),'SPOT',.4,130,1)
lamp('L_red',(-5.39,-.10,2.62),5,(1,.05,.02),'AREA',1.3,sy=.5,rot=(math.radians(90),0,0));lamp('L_red2',(fx(740),-.06,2.6),3,(1,.05,.02),'AREA',.8,sy=.5,rot=(math.radians(90),0,0))
lamp('L_gold',(1.9,-.55,4.3),16,(1,.65,.15),'AREA',9,sy=.5,rot=(math.radians(-90),0,0))
lamp('L_neigh',(-13,-7,5),150,(1,.66,.34),'SPOT',.4,120,1,rot=(math.radians(60),0,math.radians(0)))
lamp('L_flood',(-1,-17,7),1100,(1,.90,.76),'AREA',9,sy=3,rot=(math.radians(84),0,0));lamp('L_flood_tower',(-5,-9,2),260,(1,.92,.8),'AREA',2,rot=(math.radians(112),0,0))
w=bpy.data.worlds.new('NIGHT');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.0012,.0014,.002,1)
print({o.name:len(o.data.polygons) for o in sc.objects if o.type=='MESH'})
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[1])
