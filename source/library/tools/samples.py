# Original sample pictures for the template previews, rendered with Blender Cycles. Usage: python samples.py OUT [name ...]
import bpy, sys, math, random, os
from mathutils import Vector, Matrix
OUT = sys.argv[1]; WANT = sys.argv[2:]; os.makedirs(OUT, exist_ok=True); random.seed(7)
def reset(w, h, sam=72, alpha=False):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = sam; s.cycles.use_denoising = True; s.cycles.max_bounces = 7
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.film_transparent = alpha; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; return s
def world(c, k=1): b = bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = k
def sky(el, k=.25, rot=0):
    t = bpy.context.scene.world.node_tree; n = t.nodes.new('ShaderNodeTexSky'); n.sun_elevation = math.radians(el); n.sun_rotation = math.radians(rot); n.sun_disc = False; t.links.new(n.outputs[0], t.nodes['Background'].inputs[0]); t.nodes['Background'].inputs[1].default_value = k
def hx(h): v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return tuple(((x + .055) / 1.055) ** 2.4 if x > .04 else x / 12.92 for x in v)
def mat(c, r=.5, m=0, tr=0, bump=0, sc=8, c2=None, wave=False, em=0, coat=0, ior=1.45, stretch=None):
    M = bpy.data.materials.new('m'); M.use_nodes = True; t = M.node_tree; b = t.nodes['Principled BSDF']; c = hx(c) if isinstance(c, str) else c; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m; b.inputs['Transmission Weight'].default_value = tr; b.inputs['IOR'].default_value = ior; b.inputs['Coat Weight'].default_value = coat
    if em: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = em
    if bump or c2:
        g = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch or (1, 1, 1); t.links.new(g.outputs['Object'], mp.inputs[0]); n = t.nodes.new('ShaderNodeTexWave' if wave else 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Distortion'].default_value = 5 if wave else .3; n.inputs['Detail'].default_value = 8; t.links.new(mp.outputs[0], n.inputs['Vector']); f = n.outputs['Fac'] if 'Fac' in n.outputs else n.outputs[0]
        if c2: mx = t.nodes.new('ShaderNodeValToRGB'); mx.color_ramp.elements[0].color = (*c, 1); mx.color_ramp.elements[1].color = (*hx(c2), 1); mx.color_ramp.elements[0].position = .32; mx.color_ramp.elements[1].position = .68; t.links.new(f, mx.inputs[0]); t.links.new(mx.outputs[0], b.inputs['Base Color'])
        if bump: bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02; t.links.new(f, bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return M
def fin(o, m, sm=True, bev=0, sub=0):
    if m: o.data.materials.append(m)
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 4; b.limit_method = 'ANGLE'
    if sub: b = o.modifiers.new('s', 'SUBSURF'); b.levels = b.render_levels = sub
    if sm:
        for p in o.data.polygons: p.use_smooth = True
        if bev and not sub: o.modifiers.new('w', 'WEIGHTED_NORMAL')
    return o
def box(l, s, m, bev=.01, r=(0, 0, 0)): bpy.ops.mesh.primitive_cube_add(size=1, location=l, rotation=r); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False); return fin(o, m, bev > 0, bev)
def cyl(l, r, h, m, bev=.01, rot=(0, 0, 0), v=96): bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=l, rotation=rot, vertices=v); return fin(bpy.context.object, m, True, bev)
def sph(l, r, m, s=(1, 1, 1), sub=0): bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=l, segments=48, ring_count=24); o = bpy.context.object; o.scale = s; return fin(o, m, True, 0, sub)
def tor(l, R, r, m, rot=(0, 0, 0)): bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=l, rotation=rot, major_segments=96, minor_segments=24); return fin(bpy.context.object, m)
def lathe(P, l, m, n=96, sub=1, s=1):
    V = []; F = []
    for i in range(n):
        a = i / n * math.tau
        for r, z in P: V.append((r * math.cos(a) * s, r * math.sin(a) * s, z * s))
    k = len(P)
    for i in range(n):
        for j in range(k - 1): a, b = i * k + j, ((i + 1) % n) * k + j; F.append((a, b, b + 1, a + 1))
    me = bpy.data.meshes.new('l'); me.from_pydata(V, [], F); o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o); o.location = l; return fin(o, m, True, 0, sub)
def ground(m, z=0, s=60): bpy.ops.mesh.primitive_plane_add(size=s, location=(0, 0, z)); return fin(bpy.context.object, m, False)
def area(l, to, e, s=2, c=(1, 1, 1)): d = bpy.data.lights.new('a', 'AREA'); d.energy = e; d.size = s; d.color = c; o = bpy.data.objects.new('a', d); o.location = l; o.rotation_euler = (Vector(to) - Vector(l)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o); return o
def sun(el, az, e, c=(1, .9, .75), an=1.5): d = bpy.data.lights.new('s', 'SUN'); d.energy = e; d.angle = math.radians(an); d.color = c; o = bpy.data.objects.new('s', d); o.rotation_euler = (math.radians(90 - el), 0, math.radians(az)); bpy.context.collection.objects.link(o)
def cam(l, to, f=50, ap=0, foc=None):
    d = bpy.data.cameras.new('c'); d.lens = f; o = bpy.data.objects.new('c', d); o.location = l; o.rotation_euler = (Vector(to) - Vector(l)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o); bpy.context.scene.camera = o
    if ap: d.dof.use_dof = True; d.dof.aperture_fstop = ap; d.dof.focus_distance = (Vector(foc or to) - Vector(l)).length
    return o
def shot(n, png=False): s = bpy.context.scene; s.render.image_settings.file_format = 'PNG' if png else 'JPEG'; s.render.image_settings.color_mode = 'RGBA' if png else 'RGB'; s.render.image_settings.quality = 92; s.render.filepath = f'{OUT}/{n}' + ('.png' if png else '.jpg'); bpy.ops.render.render(write_still=True); print('done', n, flush=True)

WOOD = lambda a='5a3620', b='8a5a36': mat(a, .42, c2='%02x%02x%02x' % tuple((int(a[i:i+2],16)*3+int(b[i:i+2],16)*2)//5 for i in (0,2,4)), sc=7, bump=.12, stretch=(6, .35, 1), coat=.12)
def cup(l, m, s=1, handle=True, liquid='2a1408', foam=None):
    lathe([(.0, .02), (.3, .02), (.32, 0), (.36, .02), (.46, .18), (.54, .42), (.57, .62), (.55, .64), (.53, .62), (.5, .42), (.42, .2), (.3, .1), (0, .09)], l, m, s=s)
    L = mat(liquid, .12, coat=.4) if not foam else mat(foam, .55, c2='7a4522', sc=3, bump=.05); o = cyl((l[0], l[1], l[2] + .53 * s), .525 * s, .01 * s, L, 0)
    if handle: tor((l[0] + .62 * s, l[1], l[2] + .36 * s), .17 * s, .045 * s, m, (math.pi / 2, 0, 0))
    lathe([(0, 0), (.4, 0), (.7, .05), (.86, .11), (.85, .125), (.68, .075), (.4, .03), (0, .03)], (l[0], l[1], l[2] - .028 * s), m, s=s)
def bean(l, s, m): o = sph(l, s, m, (1, .68, .5)); o.rotation_euler = (random.uniform(-.6, .6), random.uniform(-.6, .6), random.uniform(0, 6.3)); return o
def croissant(l, m, s=1):
    for i in range(9): a = (i - 4) * .27; r = .17 - abs(i - 4) * .026; o = sph((l[0] + math.sin(a) * .5 * s, l[1] + (1 - math.cos(a)) * .5 * s, l[2] + r * .8 * s), r * s, m, (.62, 1.15, 1)); o.rotation_euler = (0, 0, a)
def plant(l, h, pot, leaf, n=16):
    lathe([(0, 0), (.2, 0), (.27, .42), (.24, .42), (.2, .36), (0, .36)], l, pot, s=h)
    for i in range(n):
        a = i * 2.4; t = .3 + .55 * random.random(); L = h * (.7 + .7 * random.random()); bpy.ops.mesh.primitive_grid_add(x_subdivisions=2, y_subdivisions=8, size=1, location=(l[0], l[1], l[2] + .36 * h)); o = bpy.context.object
        for v in o.data.vertices: u = v.co.y + .5; w = math.sin(math.pi * min(1, u * .93 + .05)) * .16; v.co = (v.co.x * 2 * w * L, u * L * math.sin(t + u * .8), u * L * math.cos(t + u * .7) + abs(v.co.x) * .06 * L)
        o.rotation_euler = (0, 0, a); fin(o, leaf, True, 0, 2)
def cafe_room(l0=True, chairs=True):
    wall = mat('e9dfd0', .85, bump=.1, sc=30); ground(mat('9a7a5c', .35, c2='7a5a40', sc=1.4, wave=True, stretch=(.15, 1, 1), coat=.2)); box((0, 4.2, 1.8), (9, .2, 3.6), wall, 0); box((-3.6, 0, 1.8), (.2, 9, 3.6), wall, 0); box((0, 0, 3.7), (9, 9, .1), mat('d9cbb6', .9), 0); box((0, 3.9, .55), (4.6, .7, 1.1), mat('2f4a40', .5), .03); box((0, 3.85, 1.13), (4.8, .9, .07), WOOD('6b4226', 'a87448'), .02)
    for z in (1.9, 2.45):
        box((0, 4, z), (4.2, .3, .05), WOOD(), .01)
        for i in range(15): x = -1.95 + i * .28; r = random.choice(['f2ebe0', 'c9764a', '2f4a40', 'd9b26a']); lathe([(0, 0), (.07, 0), (.09, .1), (.05, .2), (.03, .22 + .1 * random.random()), (0, .3)], (x, 3.95, z + .03), mat(r, .3))
    box((-.9, 3.75, 1.42), (.75, .5, .5), mat('b9bcc0', .22, .95), .05); box((-.9, 3.48, 1.5), (.6, .05, .12), mat('1d1d1f', .4), .02)
    for x in (-1.6, 0, 1.6): cyl((x, 3, 3.05), .012, 1.1, mat('1a1a1a', .5), 0); lathe([(.03, .3), (.1, .28), (.27, .02), (.26, 0), (.08, .25), (0, .27)], (x, 3, 2.25), mat('c98a3c', .25, .9)); sph((x, 3, 2.33), .07, mat('ffd9a0', em=30))
    for x, y in ((-1.7, 1.2), (1.5, 1.5), (.1, .1)):
        cyl((x, y, .74), .42, .045, WOOD('8a5a36', 'b98a5c'), .015); cyl((x, y, .37), .035, .72, mat('1c1c1e', .4, .8), .005); cyl((x, y, .02), .24, .03, mat('1c1c1e', .4, .8), .01)
        cup((x + .08, y - .06, .79), mat('f4efe6', .2, coat=.5), .13, foam='d9a877')
        for a in (.6, 3.4): cx, cy = x + math.cos(a) * .66, y + math.sin(a) * .66; cyl((cx, cy, .46), .2, .05, WOOD('7a4c2c', 'a8744a'), .02); [cyl((cx + math.cos(q) * .14, cy + math.sin(q) * .14, .22), .015, .45, mat('1c1c1e', .4, .8), 0) for q in (0, 1.57, 3.14, 4.71)]
    plant((-2.9, 3.1, 0), 1.2, mat('d8cbb8', .7), mat('3d6b3a', .45, bump=.1)); plant((2.7, 3.3, 0), .95, mat('b5613c', .8), mat('4a7a40', .45, bump=.1))
def ball(l, r=.11):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1); I = [v.co.copy() for v in bpy.context.object.data.vertices]; bpy.data.objects.remove(bpy.context.object); R = Matrix.Rotation(.5, 3, 'Y') @ Matrix.Rotation(.35, 3, 'X')
    bpy.ops.mesh.primitive_uv_sphere_add(segments=360, ring_count=180, radius=r, location=l); o = fin(bpy.context.object, mat('f4f4f2', .35, coat=.3)); o.data.materials.append(mat('15171a', .35, coat=.3)); o.data.materials.append(mat('8c9094', .6)); C = [((R @ p).normalized(), (R @ min((x for x in I if x is not p), key=lambda x: (x - p).length)).normalized()) for p in I]
    for f in o.data.polygons:
        d = f.center.normalized(); q, n = max(C, key=lambda c: c[0].dot(d)); u = (n - q * n.dot(q)).normalized(); w = q.cross(u); a = math.atan2(d.dot(w), d.dot(u)); k = (a + math.pi / 5) % (math.pi * 2 / 5) - math.pi / 5; e = math.acos(min(1, d.dot(q))) * math.cos(math.pi / 5 - abs(k)) ; f.material_index = 1 if e < .3 else 2 if abs(k) < .035 / max(.2, math.sin(e)) * .4 else 0
def pitch(lines=True, n=26000, R=5, y0=-2):
    ground(mat('2f6b2a', .9, c2='3f8436', sc=.7)); bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=.006, depth=.07, location=(0, 0, -5)); b = fin(bpy.context.object, mat('4c9a3e', .6)); V = []; F = []; k = 0
    for i in range(n): x, y = random.uniform(-R, R), y0 + random.random() ** 1.6 * 9; a = random.uniform(0, 6.3); t = .025; h = random.uniform(.03, .06); w = .004; dx, dy = math.cos(a) * w, math.sin(a) * w; V += [(x - dx, y - dy, 0), (x + dx, y + dy, 0), (x + random.uniform(-t, t), y + random.uniform(-t, t), h)]; F.append((k, k + 1, k + 2)); k += 3
    me = bpy.data.meshes.new('g'); me.from_pydata(V, [], F); o = bpy.data.objects.new('g', me); bpy.context.collection.objects.link(o); fin(o, mat('4f9a3c', .6), False); bpy.data.objects.remove(b)
def lights_stadium():
    for x in (-9, -3, 3, 9):
        cyl((x, 19, 5), .15, 10, mat('30343a', .5, .5), 0)
        for i in range(8): box((x - .9 + (i % 4) * .6, 18.8, 9.4 + (i // 4) * .7), (.45, .1, .45), mat('fff6e0', em=26), 0)
    for r in range(14): box((0, 14 + r * .55, .5 + r * .42), (40, .5, .4), mat('1b2230' if r % 2 else '232c3d', .8), 0)
    random.seed(3); V = []
    for i in range(900): r = random.randrange(14); sph_c = random.choice(['d94f3d', 'e8e4da', '3d6fd9', 'e0b13c', '2b3040']); V.append((random.uniform(-18, 18), 13.9 + r * .55, .95 + r * .42, sph_c))
    for c in {v[3] for v in V}:
        me = bpy.data.meshes.new('c'); P = []; F = []
        for x, y, z, q in V:
            if q == c: k = len(P); P += [(x - .15, y, z - .2), (x + .15, y, z - .2), (x + .15, y, z + .25), (x - .15, y, z + .25)]; F.append((k, k + 1, k + 2, k + 3))
        me.from_pydata(P, [], F); o = bpy.data.objects.new('c', me); bpy.context.collection.objects.link(o); fin(o, mat(c, .8), False)
def goal(y=6):
    w = mat('f5f5f5', .3); [cyl((x, y, 1.22), .06, 2.44, w, 0) for x in (-3.66, 3.66)]; cyl((0, y, 2.44), .06, 7.32, w, 0, (0, math.pi / 2, 0)); n = mat('e8e8e8', .7)
    for i in range(37): cyl((-3.6 + i * .2, y + .9, 1.2), .008, 2.6, n, 0, (.35, 0, 0), 5)
    for i in range(13): cyl((0, y + .5 + (12 - i) * .07, .1 + i * .2), .008, 7.2, n, 0, (0, math.pi / 2, 0), 5)
def terrain(f, m, s=60, n=220, z=0):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=n, y_subdivisions=n, size=s, location=(0, s * .35, z)); o = bpy.context.object
    for v in o.data.vertices: v.co.z = f(v.co.x, v.co.y)
    return fin(o, m)
from mathutils import noise as N
def bottle(l=(0, 0, 0), glass='f2c9a8', juice='e0934f', cap='c9a04a', s=1):
    g = mat(glass, .02, tr=1, ior=1.45); x, y, z = l; box((x, y, z + .62 * s), (.92 * s, .42 * s, 1.18 * s), g, .1 * s); box((x, y, z + .56 * s), (.78 * s, .29 * s, .9 * s), mat(juice, .02, tr=.92, ior=1.36), .07 * s); G = mat(cap, .22, 1); cyl((x, y, z + 1.27 * s), .13 * s, .14 * s, G, .01); cyl((x, y, z + 1.55 * s), .2 * s, .46 * s, G, .03); box((x, y - .216 * s, z + .6 * s), (.46 * s, .012 * s, .3 * s), G, .004); box((x, y - .224 * s, z + .6 * s), (.4 * s, .01 * s, .24 * s), mat('fbf6ee', .5), .003)
def room(full):
    wall = mat('ece7de', .9); ground(mat('b08a62', .35, c2='94704c', sc=1.5, wave=True, stretch=(1, .14, 1), coat=.15)); box((0, 3, 1.5), (7, .1, 3), wall, 0); box((-3, 0, 1.5), (.1, 7, 3), wall, 0); box((0, 2.94, .06), (7, .03, .12), mat('f7f4ee', .5), 0)
    if full:
        S = mat('6b7f73', .9, bump=.25, sc=60); box((.2, 2.2, .3), (2.5, .95, .34), S, .08); box((.2, 2.62, .66), (2.5, .28, .62), S, .1); [box((x, 2.2, .5), (.24, .95, .5), S, .09) for x in (-1.12, 1.52)]; [box((x, 2.38, .66), (.5, .2, .46), mat(c, .9, bump=.2, sc=70), .09, (-.25, 0, a)) for x, c, a in ((-.62, 'd98e4a', .2), (.95, 'efe6d6', -.15))]
        cyl((.2, .75, .33), .55, .05, WOOD('7a4c2c', 'a8744a'), .015); [cyl((.2 + math.cos(a) * .35, .75 + math.sin(a) * .35, .16), .02, .32, mat('1c1c1e', .4), 0) for a in (0, 2.1, 4.2)]; cup((.3, .7, .38), mat('f4efe6', .2), .11); box((0, .82, .38), (.3, .22, .04), mat('c8553d', .6), .005, (0, 0, .3))
        box((.2, 1.1, .01), (3.4, 2.4, .02), mat('e6dccb', .95, c2='d3c3a8', sc=14, bump=.3), .005); plant((-2.3, 2.3, 0), 1.15, mat('d8cbb8', .7), mat('3d6b3a', .45)); [box((x, 2.93, 1.85), (w, .04, .9), WOOD('2a1c12', '3a281a'), .005) or box((x, 2.905, 1.85), (w - .1, .02, .8), mat(c, .8, c2=d, sc=2), 0) for x, w, c, d in ((-.55, .7, 'e9d9bb', 'c8764a'), (.4, .7, '2f4a50', 'd9b26a'), (1.3, .6, 'efe8dc', '6b7f73'))]
        cyl((2.35, 2.45, .8), .015, 1.6, mat('1c1c1e', .4), 0); lathe([(.12, .3), (.24, 0), (.235, 0), (.11, .29)], (2.35, 2.45, 1.5), mat('f3e3c4', .9, em=1.6)); area((2.35, 2.45, 1.55), (2.35, 2.4, 0), 14, .2, (1, .75, .5))
    area((3.6, -1.5, 2.6), (0, 1.5, .8), 190, 2.2, (1, .93, .84)); area((0, -3.5, 2.8), (0, 2, 1), 70, 3, (.85, .92, 1))
S = {}
def d(f): S[f.__name__] = f; return f
@d
def cup1():
    reset(900, 1600); world((.09, .06, .045), 1); ground(WOOD(), 0); cup((0, 0, .03), mat('f1ebe1', .16, coat=.6), 1, foam='e2b688'); area((-3.5, 1.5, 3.2), (0, 0, .3), 330, 1.6, (1, .8, .58)); area((3, 3.5, 2), (0, 0, .3), 120, 1.4, (1, .6, .35)); area((0, -4, 3), (0, 0, .3), 40, 3, (.8, .9, 1))
    M = mat('3a1f10', .32, coat=.3); [bean((random.uniform(-2.2, 1.7), random.uniform(-1.5, 2.4), .05), .09, M) for _ in range(46)]
    for i in range(14): sph((random.uniform(-4, 4), 7 + random.random() * 3, random.uniform(.4, 5)), random.uniform(.12, .3), mat(random.choice(['ffb45a', 'ffd59a', 'ff8a3c']), em=5))
    cam((-.5, -4.3, 2.25), (0, 0, .62), 50, 1.4, (0, -.45, .55)); shot('cup1')
@d
def cafe1(): reset(900, 1600); world((.5, .46, .42), .35); cafe_room(); area((4.6, -1, 3), (-1, 2, .8), 420, 2.4, (1, .84, .64)); area((0, -3, 3.2), (0, 2, 1), 60, 3); cam((.55, -3.6, 1.55), (-.1, 2, 1.28), 26, 4, (.1, .1, .8)); shot('cafe1')
@d
def beans1():
    reset(900, 1600); world((.12, .09, .07), 1); ground(mat('2a211b', .6, bump=.2, sc=12)); lathe([(0, .02), (.6, .02), (1.02, .3), (1.16, .62), (1.12, .64), (.95, .32), (.5, .1), (0, .1)], (0, 0, 0), mat('c9764a', .45, bump=.06, sc=14)); M = mat('41230f', .28, coat=.4); random.seed(5)
    for _ in range(520): a, r = random.uniform(0, 6.3), 1.0 * math.sqrt(random.random()); bean((math.cos(a) * r, math.sin(a) * r, .52 + .16 * (1 - r * r) + random.uniform(-.05, .05)), .088, M)
    [bean((random.uniform(-2.4, 2.4), random.uniform(-2.4, 2.8), .05), .088, M) for _ in range(60)]; cyl((.35, .1, .98), .035, 1.5, WOOD('8a5a36', 'c08a58'), .01, (.9, .3, .5)); area((-3, 2.4, 3), (0, 0, .4), 330, 1.5, (1, .82, .6)); area((3, -2, 2.6), (0, 0, .4), 60, 2, (.75, .86, 1)); cam((.3, -2.6, 3.3), (0, .05, .4), 46, 2.2, (0, -.2, .7)); shot('beans1')
@d
def table1():
    reset(900, 1600); world((.75, .7, .64), .35); ground(WOOD('a87c54', 'c9a077')); T = mat('2f4a40', .55); cyl((0, 0, .04), 1.75, .07, T, .03); cup((-.55, .35, .11), mat('f4efe6', .16, coat=.6), .72, foam='dfae7c'); cup((.72, -.62, .11), mat('f4efe6', .16, coat=.6), .6); P = mat('efe6d8', .3); lathe([(0, 0), (.5, 0), (.72, .06), (.7, .08), (.48, .03), (0, .03)], (.55, .72, .09), P); cyl((.55, .72, .2), .4, .12, mat('c58a4a', .8, c2='a8692f', sc=9, bump=.4), .05); [sph((.55 + random.uniform(-.27, .27), .72 + random.uniform(-.27, .27), .26), .045, mat('3a1c0e', .4), (1, 1, .6)) for _ in range(16)]; box((-.78, -.75, .12), (.7, .46, .015), mat('d9a24a', .7), .003, (0, 0, .35)); area((-3.4, 2.6, 3.8), (0, 0, 0), 520, .9, (1, .88, .7)); area((3, -2, 4), (0, 0, 0), 60, 3); cam((0, -.55, 6.2), (0, 0, 0), 46); shot('table1')
@d
def perfume():
    reset(1000, 1300, 160, True); world((1, .97, .92), .55); bottle(); area((-2.4, -1.6, 2.6), (0, 0, .7), 160, 1.2, (1, .95, .88)); area((2.6, -.6, 1.8), (0, 0, .7), 110, .8, (1, .9, .8)); area((0, 2.6, 1.6), (0, 0, .7), 160, 2.4, (1, .88, .74)); cam((0, -5.2, 1.12), (0, 0, .87), 70); shot('perfume', True)
@d
def serum():
    reset(1000, 1300, 96, True); world((1, 1, 1), .6); lathe([(0, 0), (.4, 0), (.43, .03), (.43, 1.05), (.4, 1.12), (.2, 1.18), (.17, 1.2), (.17, 1.3), (0, 1.3)], (0, 0, 0), mat('b4632e', .06, tr=.55, coat=.5), sub=2); cyl((0, 0, 1.36), .2, .16, mat('efe9df', .4), .02); lathe([(0, 0), (.12, 0), (.14, .2), (.11, .42), (.04, .5), (0, .5)], (0, 0, 1.43), mat('f4efe7', .5), sub=2)
    bpy.ops.mesh.primitive_cylinder_add(radius=.434, depth=.56, location=(0, 0, .55), vertices=128); fin(bpy.context.object, mat('f6f0e6', .55)); [box((0, -.436, z), (w, .006, .02), mat('3a2a1e', .6), 0) for z, w in ((.7, .3), (.62, .2), (.42, .26), (.37, .18))]; area((-2.4, -2, 2.6), (0, 0, .8), 170, 1, (1, .97, .92)); area((2.6, .4, 2), (0, 0, .8), 120, .7); cam((0, -5.6, 1.25), (0, 0, .95), 70); shot('serum', True)
def dune(x, y): return 3.2 * abs(N.noise(Vector((x * .045 + 3, y * .07, 0)))) ** .7 * (1 if y > -14 else .5) + 1.3 * N.noise(Vector((x * .13, y * .16, 4))) + .035 * math.sin(y * 5 + 3 * N.noise(Vector((x * .3, y * .3, 0))))
@d
def desert(): reset(1600, 900); sky(9, .32, 60); ground(mat('d2a878', 1), -1, 9000); terrain(dune, mat('c98a4e', .95, c2='dba066', sc=40, bump=.25), 80, 420); sun(11, 62, 4.6, (1, .72, .45), .8); cam((0, -17, 5.4), (4, 10, 2.6), 34); shot('desert')
@d
def desertv(): reset(900, 1600); sky(9, .32, 60); ground(mat('d2a878', 1), -1, 9000); terrain(dune, mat('c98a4e', .95, c2='dba066', sc=40, bump=.25), 80, 420); sun(11, 62, 4.6, (1, .72, .45), .8); box((6, 4, 5.6), (1.1, .5, .5), mat('5a3a22', .9), .15); cam((2, -16, 6.5), (5, 10, 3.5), 40); shot('desertv')
@d
def sea():
    reset(1600, 900); sky(16, .34, 200); w = mat('1f5f78', .08, bump=.55, sc=9, stretch=(1, 2.6, 1)); terrain(lambda x, y: .18 * math.sin(x * .5 + y * .9) + .22 * N.noise(Vector((x * .4, y * .7, 0))), w, 90, 260); R = mat('6d5a4c', .95, c2='8b7563', sc=3, bump=.8); random.seed(12)
    for x, y, s in ((-9, 8, 5), (-12, 14, 8), (11, 20, 7), (-4.5, 5, 1.6), (13, 12, 3), (-7, 4, 1.4)):
        o = sph((x, y, s * .1), s, R, (1, .8, .8), 0); 
        for v in o.data.vertices: v.co *= 1 + .5 * N.fractal(v.co * (1.6 / s) + Vector((s, x, 0)), 1, 2, 6)
    sun(18, 205, 4, (1, .86, .68)); cam((0, -9, 2.3), (1, 12, 2), 30); shot('sea')
def tower(x, y, w, dd, h, c, k): box((x, y, h / 2), (w, dd, h), mat(c, .25, .3), 0); L = mat('ffce8a', em=k); [box((x - w / 2 + (i + .5) * w / 6, y - dd / 2 - .01, (j + .5) * .34 + .2), (w / 6 * .62, .02, .2), L if random.random() < .5 else mat('10151f', .15, .4), 0) for i in range(6) for j in range(int(h / .34) - 1) if random.random() < .8]
@d
def city():
    reset(1600, 900, 56); random.seed(9); world((.1, .13, .26), .9); ground(mat('0f1218', .12)); [tower(-9 + i * 1.75 + random.uniform(-.2, .2), 10 + random.uniform(-2, 3), random.uniform(1, 1.5), 1.2, random.uniform(2.4, 7.5), random.choice(['222b3c', '2d364a', '1b2231']), 4) for i in range(11)]; sph((0, 60, 5), 6, mat('ff9a5a', em=2.4)); box((0, 5, .02), (24, .5, .02), mat('ffb868', em=2), 0); area((-10, -2, 9), (0, 10, 3), 900, 5, (1, .5, .35)); cam((0, -7, 2.2), (.3, 10, 3.5), 32); shot('city')
@d
def ballv(): reset(900, 1600); world((.02, .03, .07), 1); pitch(); lights_stadium(); ball((0, 0, .13)); area((-3, -3, 5), (0, 0, 0), 420, .7, (.9, .95, 1)); area((3, 5, 4), (0, 0, 0), 320, .8, (1, .9, .75)); cam((.25, -1.25, .26), (0, 0, .33), 34, 1.6, (0, -.1, .12)); shot('ballv')
@d
def goalv(): reset(900, 1600); world((.02, .03, .07), 1); pitch(n=30000); lights_stadium(); goal(); ball((1.7, 5.4, 1.75)); area((-4, -2, 7), (0, 5, 0), 1500, 1.2, (.92, .96, 1)); area((5, 8, 6), (0, 5, 1), 900, 1.2, (1, .92, .8)); cam((-.7, -1.6, .75), (.75, 6, 1.75), 34); shot('goalv')
@d
def netv(): reset(900, 1600); world((.02, .03, .07), 1); pitch(n=8000); lights_stadium(); goal(); ball((.4, 6.55, 1.5), .13); area((-3, 2, 6), (0, 6, 1), 900, 1, (.92, .96, 1)); area((3, 9, 4), (0, 6, 1.4), 500, .8, (1, .9, .7)); cam((-1.0, 3.9, 1.1), (.4, 6.4, 1.5), 40, 2.2, (.4, 6.5, 1.5)); shot('netv')
@d
def pitchv(): reset(900, 1600); world((.02, .03, .07), 1); pitch(n=9000); lights_stadium(); goal(9); W = mat('f2f2f0', .9); box((0, 3, .005), (.12, 14, .01), W, 0); tor((0, 2, .0), 2, .06, W); ball((.12, 2, .11)); area((-4, -2, 9), (0, 5, 0), 2200, 2); cam((-1.8, -5, 5.2), (.2, 5, 0), 30); shot('pitchv')
@d
def shoev():
    reset(900, 1600); world((.02, .03, .07), 1); pitch(n=20000); lights_stadium(); ball((.24, .15, .12)); W = mat('f2f2f0', .9); box((-.4, .4, .004), (.09, 8, .008), W, 0); C = mat('ff7a3c', .5, bump=.1); [lathe([(0, 0), (.055, 0), (.03, .1), (.012, .22), (0, .23)], (-.32 + i * .02, .8 + i * .55, .01), C) for i in range(5)]; area((-2, -2, 4), (0, 0, 0), 300, .7); area((3, 4, 3), (0, 0, 0), 260, .8, (1, .85, .6)); cam((.02, -.95, .3), (.0, .5, .24), 32, 2, (.24, .1, .12)); shot('shoev')
def arches(n=5, st='d9b48c'):
    w = mat(st, .92, c2='c79c70', sc=9, bump=.35); ground(mat('c9b190', .75, c2='b89c78', sc=4, bump=.15))
    for y in range(n):
        for sx in (-1.7, 1.7): cyl((sx, y * 2.4, 1.1), .24, 2.2, w, .02); box((sx, y * 2.4, 2.26), (.66, .66, .14), w, .03); box((sx, y * 2.4, .1), (.64, .64, .2), w, .03)
        for i in range(17): a = i / 16 * math.pi; box((math.cos(a) * 1.7, y * 2.4, 2.33 + math.sin(a) * 1.75), (.36, .5, .42), w, .015, (0, -a + math.pi / 2, 0))
    box((-2.6, n * 1.1, 2.2), (.4, n * 2.6, 4.4), w, 0)
@d
def arch1(): reset(1500, 1000); sky(34, .22, 120); arches(6); sun(36, 118, 4.2, (1, .86, .66)); cam((.35, -3.6, 1.55), (0, 6, 1.75), 28); shot('arch1')
@d
def arch2():
    reset(1500, 1000); sky(40, .3, 60); w = mat('f0ebe2', .85, bump=.05, sc=20); ground(mat('cfc6b6', .5)); [box((-2 + i * .55, 3 - i * .0, .09 + i * .18), (.56, 2, .18 + i * .36), w, .01) for i in range(9)]; box((0, 5, 2.5), (12, .3, 5), mat('c8704a', .92, bump=.12, sc=16), 0); box((4.6, 3.4, 2.5), (1.8, 3, 5), w, .01); sun(42, 40, 4.6, (1, .92, .8)); plant((-3.6, 3.3, 0), 1.7, mat('f0ebe2', .7), mat('3d6b3a', .45)); cam((-.6, -4.4, 1.6), (.4, 4, 1.7), 30); shot('arch2')
@d
def arch3():
    reset(1500, 1000); sky(20, .35, 210); G = mat('a8c4d0', .05, .1, tr=.85); C = mat('e8e4dc', .7); ground(mat('7d8f6a', .9, c2='92a67c', sc=6)); box((0, 6, .15), (9, 6, .3), C, .02); box((0, 6, 3.1), (9.8, 6.8, .3), C, .02); [box((-4.2 + i * 1.4, 3.1, 1.65), (.08, .1, 2.8), mat('26282c', .4), 0) for i in range(7)]; box((0, 3.12, 1.65), (8.4, .03, 2.8), G, 0); box((1.5, 7, 1.3), (2.6, .5, 2), WOOD(), .02); area((0, 6, 2.9), (0, 6, 0), 240, 3, (1, .74, .45)); w = mat('2f7f96', .04, bump=.1, sc=4); box((0, 0, .03), (7, 3.2, .06), w, 0); box((0, -1.7, .05), (7.6, .3, .1), C, .01); [plant((x, 2.4, 0), 1.3, C, mat('3d6b3a', .5)) for x in (-5.4, 5.4)]; sun(16, 230, 2.4, (1, .7, .45)); cam((-3.4, -6.4, 1.7), (.4, 5, 1.6), 27); shot('arch3')
@d
def roomA(): reset(1080, 1440); world((.8, .85, .9), .25); room(False); cam((.6, -3.7, 1.45), (.05, 2.5, 1.02), 25); shot('roomA')
@d
def roomB(): reset(1080, 1440); world((.8, .85, .9), .25); room(True); cam((.6, -3.7, 1.45), (.05, 2.5, 1.02), 25); shot('roomB')
@d
def micro():
    reset(900, 1600); world((.05, .05, .08), 1); M = mat('24262b', .35, .8); box((0, 2.6, 2), (8, .1, 5), mat('2c3140', .9, bump=.3, sc=7), 0); ground(WOOD('3a2618', '5a3c26'), 0)
    for i in range(8): box((-2.6 + i * .75, 2.5, 2), (.32, .14, 4.4), mat('39405a', .95), .03)
    cyl((0, 0, 1.15), .2, .5, mat('17181b', .5, .3, bump=.6, sc=90), .06); sph((0, 0, 1.4), .205, mat('b9bcc2', .3, .9, bump=1, sc=120)); tor((0, 0, 1.15), .29, .016, M); cyl((0, 0, .5), .025, .95, M, 0); cyl((0, 0, .03), .3, .05, M, .02); area((-2.2, -1, 2.6), (0, 0, 1.1), 90, .8, (1, .8, .6)); area((2.4, .8, 1.8), (0, 0, 1.1), 120, .6, (.55, .7, 1)); area((0, 1.9, 4), (0, 2.5, 1), 90, 2, (.6, .7, 1)); sph((1.5, 2, 2.6), .16, mat('ffcf8a', em=12)); cam((.1, -2.9, 1.3), (0, 0, 1.42), 46, 1.8, (0, -.2, 1.2)); shot('micro')
def petal(l, a, t, L, w, m):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=6, y_subdivisions=8, size=1, location=l); o = bpy.context.object
    for v in o.data.vertices: u = v.co.y + .5; q = v.co.x * 2; W = w * math.sin(math.pi * (.12 + .78 * u)) ** .8; v.co = (q * W, L * u * math.cos(t) - q * q * w * .5, L * u * math.sin(t) + .3 * L * u * u + q * q * w * .55)
    o.rotation_euler = (0, 0, a); fin(o, m, True, 0, 2)
def rose(l, s, m, sd=0):
    random.seed(sd)
    for r, (n, t, L) in enumerate(((3, 1.45, .5), (5, 1.25, .62), (6, 1.0, .74), (8, .7, .84), (9, .4, .88))):
        for i in range(n): petal(l, i / n * 6.283 + r * .7 + random.uniform(-.1, .1), t + random.uniform(-.08, .08), L * s, .34 * s, m)
@d
def flowers():
    reset(900, 900, 28); world((1, .95, .9), .4); ground(mat('e9ddd0', .8)); C = [mat(c, .55, bump=.05) for c in ('f3d9cf', 'e8b4a6', 'faf3ea', 'd98f86')]; random.seed(2); P = [(0, 0), (.85, .2), (-.8, .3), (.35, .85), (-.45, -.7), (.55, -.72), (-.35, 1.0), (1.35, .95), (-1.4, -.3), (1.4, -.55), (-1.3, 1.1), (.1, 1.75), (0, -1.5), (-1.2, -1.3), (1.3, -1.5)]; G = mat('6f8a62', .6)
    for i, (x, y) in enumerate(P): rose((x, y, .1), .72 + .1 * ((i * 7) % 3), C[i % 4], i)
    for i in range(60): a = random.uniform(0, 6.3); r = random.uniform(.6, 2.4); petal((math.cos(a) * r, math.sin(a) * r, .02), a, .15, .6, .16, G)
    area((-3, 2, 4), (0, 0, 0), 380, 1.6, (1, .9, .78)); area((3, -3, 4), (0, 0, 0), 90, 3, (.9, .93, 1)); cam((0, -1.4, 5.8), (0, .1, .2), 52, 4); shot('flowers')
@d
def lantern():
    reset(1080, 1350); world((.03, .035, .08), 1); ground(mat('3a2a24', .4, c2='4a342a', sc=5)); box((0, 3.2, 2), (9, .1, 6), mat('26304f', .9, bump=.2, sc=8), 0); g = mat('c9993c', .25, 1)
    for x, y, s in ((0, 0, 1), (-1.05, .7, .66), (1.0, .85, .75)):
        cyl((x, y, .06 * s), .42 * s, .12 * s, g, .02, v=8); cyl((x, y, 1.28 * s), .42 * s, .08 * s, g, .02, v=8); lathe([(.4, 0), (.3, .18), (.12, .38), (.04, .5), (0, .52)], (x, y, 1.3 * s), g, 8, 0, s); tor((x, y, 1.95 * s), .1 * s, .016 * s, g, (math.pi / 2, 0, 0))
        for i in range(8): a = i / 8 * math.tau + math.pi / 8; cyl((x + math.cos(a) * .39 * s, y + math.sin(a) * .39 * s, .67 * s), .022 * s, 1.18 * s, g, 0); [tor((x + math.cos(a + .39) * .36 * s, y + math.sin(a + .39) * .36 * s, z * s), .11 * s, .012 * s, g, (math.pi / 2, 0, a + .39 + math.pi / 2)) for z in (.38, .67, .96)]
        cyl((x, y, .3 * s), .1 * s, .36 * s, mat('f6ead2', .6), .02); sph((x, y, .56 * s), .05 * s, mat('ffb04a', em=60), (1, 1, 1.9)); area((x, y, .7 * s), (x, y - 1, 0), 26 * s, .1, (1, .6, .25))
    for i in range(26): sph((random.uniform(-4, 4), 3 + random.random(), random.uniform(.6, 4.4)), random.uniform(.02, .06), mat('ffc46a', em=14))
    area((-2.5, -2.5, 3), (0, 0, .8), 50, 1, (.6, .7, 1)); cam((.15, -4.6, 1.35), (0, 0, 1.0), 48, 1.8, (0, -.3, .8)); shot('lantern')
@d
def dish():
    reset(900, 1600); world((.9, .82, .74), .3); ground(mat('33302e', .55, bump=.15, sc=10)); lathe([(0, .02), (.8, .02), (1.3, .12), (1.5, .24), (1.47, .27), (1.25, .16), (.8, .08), (0, .08)], (0, 0, 0), mat('e9e1d3', .35, bump=.03)); R = [mat(c, .6) for c in ('f0d9a0', 'e8c068', 'f5e6c4')]; random.seed(4)
    for _ in range(1500): a, r = random.uniform(0, 6.3), 1.12 * math.sqrt(random.random()); o = bpy.data.objects.new('r', None) if False else None; z = .14 + .34 * (1 - r * r / 1.3); bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=.05, location=(math.cos(a) * r, math.sin(a) * r, z)); q = bpy.context.object; q.scale = (.32, 1, .32); q.rotation_euler = (random.uniform(-.6, .6), random.uniform(-.6, .6), a * 3); fin(q, random.choice(R))
    M = mat('8a4a22', .4, c2='5a2a10', sc=5, bump=.6, coat=.35)
    for i in range(6):
        a = i * 1.05; o = sph((math.cos(a) * .46, math.sin(a) * .46, .56), .25, M, (1.15, .85, .62))
        for v in o.data.vertices: v.co *= 1 + .35 * N.noise(v.co * 6 + Vector((i, 0, 0)))
    G = mat('4a7a34', .6); [petal((random.uniform(-.8, .8), random.uniform(-.8, .8), .66), random.uniform(0, 6), .4, .16, .05, G) for _ in range(34)]; Al = mat('d9a566', .5); [bean((random.uniform(-.9, .9), random.uniform(-.9, .9), .6), .06, Al) for _ in range(30)]; lathe([(0, 0), (.3, 0), (.42, .2), (.4, .21), (.28, .04), (0, .04)], (1.5, 1.6, 0), mat('c9764a', .5)); cyl((1.5, 1.6, .15), .36, .02, mat('b5301c', .25, coat=.5), 0); area((-3, 2.6, 3.4), (0, 0, .2), 430, 1.3, (1, .86, .66)); area((3, -2, 3), (0, 0, .2), 60, 3); cam((0, -3.4, 4.7), (0, .05, .2), 48, 3.2, (0, -.2, .5)); shot('dish')
@d
def shoe_bag(): # leather bag on plinth: fashion
    reset(900, 1600); world((.9, .85, .8), .35); W = mat('d8b9a4', .9); ground(W); box((0, 3, 3), (12, .1, 8), W, 0); box((0, 0, .4), (1.9, 1.3, .8), mat('efe4da', .8), .02); L = mat('7a2f22', .38, bump=.18, sc=80, coat=.25); G = mat('d3a54c', .22, 1); o = box((0, 0, 1.32), (1.35, .46, 1.0), L, .12); [setattr(v, 'co', Vector((v.co.x * (1 - .14 * (v.co.z + .5)), v.co.y * (1 - .35 * (v.co.z + .5)), v.co.z))) for v in o.data.vertices]; box((0, -.2, 1.55), (1.22, .1, .5), L, .05, (-.13, 0, 0)); box((0, -.27, 1.36), (.2, .04, .14), G, .015); tor((0, 0, 1.86), .34, .035, L, (math.pi / 2, 0, 0)); [tor((x, -.03, 1.84), .06, .014, G, (math.pi / 2, 0, 0)) for x in (-.34, .34)]; cyl((1.6, 1.4, 1.5), .5, 3, mat('e8d2c2', .85), .01); area((-3.6, -1.6, 4), (0, 0, 1.2), 420, .8, (1, .9, .78)); area((3, -3, 2.5), (0, 0, 1), 50, 3); cam((.5, -5.4, 1.75), (0, 0, 1.45), 50); shot('shoe_bag')
def anim(n, f, w=540, h=960, sam=14, fr=75):
    s = bpy.context.scene; s.render.resolution_x = w; s.render.resolution_y = h; s.cycles.samples = sam; s.render.use_persistent_data = True; c = s.camera; os.makedirs(f'{OUT}/{n}', exist_ok=True); s.render.image_settings.file_format = 'JPEG'
    for i in range(0, fr, 1): f(i / (fr - 1), c); s.render.filepath = f'{OUT}/{n}/{i:03d}.jpg'; bpy.ops.render.render(write_still=True)
    print('done', n, flush=True)
def look(c, l, to): c.location = l; c.rotation_euler = (Vector(to) - Vector(l)).to_track_quat('-Z', 'Y').to_euler()
@d
def v_table(): # moving clip
    global shot; keep = shot; shot = lambda n, png=False: None; table1(); shot = keep; anim('v_table', lambda k, c: look(c, (1.6 - 1.8 * k, -4.6 + .7 * k, 3.2 - .3 * k), (0, .1, .1)))
for n in (WANT or [k for k in S]):
    try: S[n]()
    except Exception as e: import traceback; traceback.print_exc(); print('FAIL', n, e, flush=True)
