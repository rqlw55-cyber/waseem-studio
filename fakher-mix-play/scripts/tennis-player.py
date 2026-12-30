"""يبني لاعب التنس public/tennis/player.glb من جسم MPFB2/MakeHuman (رخصة CC0): جسم رياضي، ثم ملابس مصممة هنا بالكامل، وهيكل من 21 عظمة.
التشغيل: python3 scripts/tennis-player.py <مجلد mpfb2/src/mpfb/data>"""
import sys, json, gzip, struct, numpy as np
D = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else 'public/tennis/player.glb'
V, F, G, g = [], [], [], ''
for l in open(f'{D}/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f': F.append([int(x.split('/')[0]) - 1 for x in p[1:]]); G.append(g)
V = np.array(V); G = np.array(G); grp = json.load(open(f'{D}/mesh_metadata/basemesh_vertex_groups.json'))
def target(name, k):
    for l in gzip.open(f'{D}/targets/{name}.target.gz', 'rt'):
        p = l.split()
        if len(p) == 4 and p[0][0] != '#': V[int(p[0])] += k * np.array([float(x) for x in p[1:]])
for r, k in (('caucasian', .45), ('african', .3), ('asian', .25)): target(f'macrodetails/{r}-male-young', k)
target('macrodetails/universal-male-young-maxmuscle-averageweight', .55); target('macrodetails/universal-male-young-averagemuscle-averageweight', .45)
target('macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions', .5); target('macrodetails/height/male-young-averagemuscle-averageweight-maxheight', .35)
cube = lambda n: np.mean([V[i] for a, b in grp[n] for i in range(a, b + 1)], axis=0)
ground = V[:13380, 1].min(); S = 1.85 / (V[:13380, 1].max() - ground); V[:, 1] -= ground; V *= S
RIG = json.load(open(f'{D}/rigs/standard/rig.game_engine.json')); WT = json.load(open(f'{D}/rigs/standard/weights.game_engine.json'))['weights']
J = {k: cube(v['head']['cube_name']) for k, v in RIG.items()}; TAIL = {k: cube(v['tail']['cube_name']) for k, v in RIG.items() if v['tail'].get('cube_name')}
fing = [k for k in RIG if k.split('_')[0] in ('thumb', 'index', 'middle', 'ring', 'pinky')]
W = {k: np.zeros(len(V)) for k in RIG}
for k, L in WT.items():
    for i, x in L: W[k][int(i)] = x
tot = sum(W.values()); tot[tot == 0] = 1
for k in W: W[k] = W[k] / tot
# ───── الأصابع: قبضة على المضرب في اليمين، ونصف قبضة مرتاحة في اليسار، ثم تُدمج في عظمة الكف
def rot(ax, a): ax = ax / np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
for s in 'lr':
    M = {f'hand_{s}': (np.eye(3), np.zeros(3))}; h = J[f'hand_{s}']; mid = J[f'middle_01_{s}']; across = J[f'index_01_{s}'] - J[f'pinky_01_{s}']; along = mid - h; palm = np.cross(across, along) * (1 if s == 'r' else -1)
    ax = across / np.linalg.norm(across); sg = 1
    t = J[f'middle_02_{s}'] - mid; probe = rot(ax, .3) @ t - t; inward = J['spine_02'] - h; inward = np.array([inward[0], 0, 0]); sg = 1 if probe @ inward > 0 else -1
    curl = {'index': (62, 72, 40), 'middle': (70, 76, 44), 'ring': (74, 78, 46), 'pinky': (78, 78, 46)} if s == 'r' else {'index': (16, 24, 14), 'middle': (22, 28, 16), 'ring': (26, 30, 18), 'pinky': (30, 32, 18)}
    for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
        for q in (1, 2, 3):
            k = f'{f}_0{q}_{s}'; pr = f'hand_{s}' if q == 1 else f'{f}_0{q-1}_{s}'
            if f == 'thumb': a = np.radians((24, 26, 30)[q - 1] if s == 'r' else (8, 10, 10)[q - 1]); axis = along / np.linalg.norm(along); d = TAIL[k] - J[k]; pp = palm / np.linalg.norm(palm); test = rot(axis, a) @ d - d; pdir = np.array([inward[0], 0, 0]); axis = axis if test @ pdir > 0 else -axis; R = rot(axis, a)
            else: R = rot(ax * sg, np.radians(curl[f][q - 1]))
            A, b = M[pr]; M[k] = (A @ R, A @ (J[k] - R @ J[k]) + b)
    keep = sum(W[k] for k in M); idx = np.where(keep > 0)[0]; base = V.copy(); rest = 1 - keep[idx]
    V[idx] = rest[:, None] * base[idx] + sum(W[k][idx][:, None] * (base[idx] @ M[k][0].T + M[k][1]) for k in M)
    for k in M:
        if k != f'hand_{s}': W[f'hand_{s}'] += W[k]
ix, pk, md = (V[[int(i) for i, _ in WT[f'{f}_01_r'] ]].mean(0) for f in ('index', 'pinky', 'middle')); hr = J['hand_r']; along = J['middle_01_r'] - hr; along /= np.linalg.norm(along); gy = J['index_01_r'] - J['pinky_01_r']; gy /= np.linalg.norm(gy); gy = gy * np.cos(.42) + along * np.sin(.42); gy /= np.linalg.norm(gy)
fing2 = V[[int(i) for f in ('index', 'middle', 'ring', 'pinky') for i, x in WT[f'{f}_02_r'] if x > .5]].mean(0); base1 = np.mean([J[f'{f}_01_r'] for f in ('index', 'middle', 'ring', 'pinky')], 0); gp = (fing2 + base1 * .7 + hr * .3) / 2; gz = fing2 - base1; gz -= gy * (gz @ gy); gz /= np.linalg.norm(gz); GRIP = (gp - hr, np.stack([np.cross(gy, gz), gy, gz], 1)); print('grip', gp - hr, gy, gz)
BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'] + [f'{b}_{s}' for s in 'lr' for b in ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball')]
PAR = {k: RIG[k]['parent'] for k in BONES}; PAR['pelvis'] = ''; wmat = np.stack([W[k] for k in BONES], 1); wmat[:, 0] += W['Root']
B = lambda n: BONES.index(n)
# ───── أدوات الشبكة
out = dict(p=[], n=[], uv=[], w=[], f=[]); count = 0
def normals(P, T): N = np.zeros_like(P); a = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); [np.add.at(N, T[:, i], a) for i in range(3)]; l = np.linalg.norm(N, axis=1); l[l == 0] = 1; return N / l[:, None]
def tri(faces): return np.array([t for f in faces for t in ([f[0], f[1], f[2]], [f[0], f[2], f[3]] if len(f) == 4 else [])if len(t)])
def smooth(P, T, it, k=.5, fix=None):
    E = np.unique(np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
    for _ in range(it):
        A = np.zeros_like(P); c = np.zeros(len(P)); np.add.at(A, E[:, 0], P[E[:, 1]]); np.add.at(A, E[:, 1], P[E[:, 0]]); np.add.at(c, E[:, 0], 1); np.add.at(c, E[:, 1], 1); c[c == 0] = 1; Q = P + k * (A / c[:, None] - P)
        if fix is not None: Q[fix] = P[fix]
        P = Q
    return P
def sub(faces): ids = np.unique(np.concatenate([np.array(f) for f in faces])); m = {v: i for i, v in enumerate(ids)}; return ids, tri([[m[i] for i in f] for f in faces])
def emit(P, T, uvf, w, N=None):
    """uvf(P, N, tri) يرجع إحداثيات لكل رأس من كل مثلث، والرؤوس المتطابقة تُدمج."""
    global count
    N = normals(P, T) if N is None else N; uv = uvf(P, N, T); flat = T.reshape(-1); key = np.hstack([flat[:, None], np.round(uv.reshape(-1, 2) * 8192).astype(int)]); u, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); v = flat[i]
    out['p'].append(P[v]); out['n'].append(N[v]); out['uv'].append(uv.reshape(-1, 2)[i]); out['w'].append(w[v]); out['f'].append(inv.reshape(-1, 3) + count); count += len(v)
cell = lambda cx, cy: lambda P, N, T: np.tile([(cx + .5) / 16, (cy + .5) / 16], (len(T), 3, 1))
body = [f for f, k in zip(F, G) if k == 'body']; tights = [f for f, k in zip(F, G) if k == 'helper-tights']
cen = lambda f: V[f].mean(0); wt = lambda f, *n: wmat[f][:, [B(x) for x in n]].sum(1).mean()
sh, el = {s: J[f'upperarm_{s}'] for s in 'lr'}, {s: J[f'lowerarm_{s}'] for s in 'lr'}
def armT(f, s): d = el[s] - sh[s]; return (cen(f) - sh[s]) @ d / (d @ d)
waist = J['spine_01'][1] - .015; kneeY = J['calf_r'][1]; hipY = J['thigh_r'][1]; hem = kneeY + .085
def zone(f):
    c = cen(f)
    for s in 'lr':
        if wt(f, f'lowerarm_{s}', f'hand_{s}') > .5: return 'skin'
        if wt(f, f'upperarm_{s}') > .5: return 'shirt' if armT(f, s) < .62 else 'skin'
        if wt(f, f'foot_{s}', f'ball_{s}') > .5: return 'foot'
        if wt(f, f'thigh_{s}', f'calf_{s}') > .5: return 'shorts' if c[1] > hem else 'leg'
    if wt(f, 'head', 'neck_01') > .5: return 'head' if c[1] > J['neck_01'][1] + .005 else 'shirt'
    return 'shirt' if c[1] > waist - .10 else 'shorts'
# ───── القميص: من سطح «tights» الأملس، موسّع ومنعّم
Y0, Y1 = waist - .18, J['neck_01'][1] + .06
def shirtUV(P, N, T):
    q = P[T]; nz = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])[:, 2]; u = np.clip(q[..., 0] / .62 + .5, .004, .996); v = np.clip((Y1 - q[..., 1]) / (Y1 - Y0), .004, .996); back = nz < 0; u = np.where(back[:, None], 1 - u, u); return np.stack([u * .5 + np.where(back, .5, 0)[:, None], v * .5], -1)
def edges(P, T, k=1.0):
    """يسوّي كل فتحة (رقبة، كم، ذيل) على مستوى واحد حتى تطلع الحافة مخيطة لا ممزقة."""
    e = {(a, b) for t in T for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))}; nb = {}
    for a, b in e:
        if (b, a) not in e: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    seen = set(); P = P.copy()
    for a in nb:
        if a in seen: continue
        st, comp = [a], []
        while st:
            x = st.pop()
            if x in seen: continue
            seen.add(x); comp.append(x); st += nb[x]
        if len(comp) < 8: continue
        q = P[comp]; c = q.mean(0); n = np.linalg.svd(q - c)[2][2]; d = (q - c) @ n; P[comp] = q - np.outer(d, n) * k
        ring = {i for t in T if any(x in comp for x in t) for i in t} - set(comp); r = np.array(sorted(ring)); D = np.linalg.norm(P[r][:, None] - P[comp][None], axis=2).argmin(1); P[r] -= np.outer(d[D], n) * .5 * k
        for _ in range(3): P[comp] = np.array([.5 * P[x] + .5 * P[nb[x]].mean(0) for x in comp])
    return P
def cloth(kind, faces, off, it):
    ids, T = sub(faces); P0 = V[ids].copy(); N = normals(P0, T); P = P0 + N * off(P0)[:, None]; P = smooth(P, T, it, .5); d = P - P0; dn = (d * N).sum(1); low = off(P0) * .55; P += N * np.maximum(0, low - dn)[:, None]; return edges(P, T), T, wmat[ids]
zs = [zone(f) for f in tights]
def shirtOff(P): t = np.clip((J['spine_03'][1] - P[:, 1]) / .28, 0, 1); arm = np.clip((np.abs(P[:, 0]) - .19) / .14, 0, 1); y = P[:, 1]; x = P[:, 0]; fold = np.sin(y * 62 + np.sin(x * 21 + P[:, 2] * 17) * 2.1) * np.sin(x * 19 - y * 9 + P[:, 2] * 13); return .012 + .020 * t + .015 * arm + .014 * np.clip((waist - y + .05) / .1, 0, 1) + .0042 * fold * (.4 + t)
sf = [f for f, z in zip(tights, zs) if z == 'shirt' or (z == 'shorts' and cen(f)[1] > waist - .155)]
P, T, w = cloth('shirt', sf, shirtOff, 7); w = w.copy()
for x in 'lr': m = w[:, B(f'thigh_{x}')] * .72; w[:, B(f'thigh_{x}')] -= m; w[:, 0] += m
emit(P, T, shirtUV, w)
# باطن أطراف القماش حتى لا تظهر الفتحات فارغة
def inner(P, T, w, uv, d): N = normals(P, T); emit(P - N * d, T[:, ::-1], uv, w)
def rim(P, T):
    e = {}
    for t in T:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): e[(a, b)] = 1
    return {a for (a, b) in e if (b, a) not in e} | {b for (a, b) in e if (b, a) not in e}
def innerRim(P, T, w, uv, d, rings=3):
    r = rim(P, T)
    for _ in range(rings): r |= {i for t in T if any(x in r for x in t) for i in t}
    k = np.array([all(x in r for x in t) for t in T]); inner(P, T[k], w, uv, d)
innerRim(P, T, w, shirtUV, .003)
def shortsUV(P, N, T): q = P[T]; return np.stack([.25 + .25 * np.clip(np.abs(q[..., 0]) / .3, .01, .99), .5 + .25 * np.clip((waist + .02 - q[..., 1]) / (waist - hem + .04), .01, .99)], -1)
def shortsOff(P): t = np.clip((hipY + .06 - P[:, 1]) / (hipY - hem), 0, 1); return .007 + .036 * t + .004 * np.sin(P[:, 1] * 55 + P[:, 0] * 30) * t
P, T, w = cloth('shorts', [f for f, z in zip(tights, zs) if z == 'shorts' and cen(f)[1] < waist + .02], shortsOff, 9); emit(P, T, shortsUV, w); innerRim(P, T, w, shortsUV, .003)
# ───── الجسم: الظاهر فقط
zb = [zone(f) for f in body]; near = lambda f, s: any(abs(armT(f, x) - .62) < .22 and wt(f, f'upperarm_{x}') > .5 for x in 'lr')
arms = [f for f, z in zip(body, zb) if z == 'skin' or (z == 'shirt' and near(f, 0))]; legs = [f for f, z in zip(body, zb) if z == 'leg' or (z == 'shorts' and cen(f)[1] < hem + .07)]
eyeY = J['head'][1]; eyeY = np.mean([V[i][1] for a, b in grp['joint-l-eye'] for i in range(a, b + 1)]); eyeZ = np.mean([V[i][2] for a, b in grp['joint-l-eye'] for i in range(a, b + 1)]); topY = V[:13380, 1].max(); mouthY = cube('joint-mouth')[1]
heads = [f for f, z in zip(body, zb) if z == 'head' or (z == 'shirt' and cen(f)[1] > J['neck_01'][1] - .05 and wt(f, 'clavicle_l', 'clavicle_r') < .35)]
capY = lambda c: eyeY + .036 + .030 * np.clip((eyeZ - .03 - c[2]) / .14, -1, 1) * -1
ids, T = sub(arms + legs); allN = normals(V[ids], T); emit(V[ids], T, cell(0, 12), wmat[ids], allN)
ids, T = sub(heads); HP = V[ids]; HN = normals(HP, T); c = HP[T].mean(1); fn = np.cross(HP[T[:, 1]] - HP[T[:, 0]], HP[T[:, 2]] - HP[T[:, 0]]); fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-12
face = (c[:, 1] > mouthY - .06) & (fn[:, 2] > .12) & (c[:, 1] < topY - .02) & (np.abs(c[:, 0]) < .075) & (c[:, 2] > J['head'][2])
ear = np.abs(c[:, 0]) > .078
hairline = (c[:, 1] > eyeY - .012 - .05 * np.clip((J['head'][2] + .02 - c[:, 2]) / .08, 0, 1)) & (c[:, 2] < eyeZ - .085) & ~ear | (c[:, 1] > capY(c.T) - .008)
def faceUV(P, N, T): q = P[T]; return np.stack([.25 * np.clip(q[..., 0] / .18 + .5, .01, .99), .5 + .25 * np.clip((topY - q[..., 1]) / (topY - mouthY + .08), .01, .99)], -1)
hw = wmat[ids]; emit(HP, T[face & ~hairline], faceUV, hw, HN); emit(HP, T[~face & ~hairline], cell(0, 12), hw, HN)
HH = HP + HN * .004; emit(HH, T[hairline], cell(1, 12), hw, HN)
# ───── القبعة: قشرة أصلية فوق الجمجمة + حافة أمامية
cap = c[:, 1] > capY(c.T) - .002; ct = T[cap]; k, inv = np.unique(ct, return_inverse=True); CT = inv.reshape(-1, 3); CP = HP[k]; CN = normals(CP, CT); CP = smooth(CP + CN * .017, CT, 10); CP = edges(CP, CT, .85); mid = CP.mean(0); lack = np.maximum(0, .012 - ((CP - HP[k]) * CN).sum(1)); CP += CN * lack[:, None]; headw = np.zeros((1, len(BONES))); headw[0, B('head')] = 1
emit(CP, CT, cell(2, 12), np.repeat(headw, len(CP), 0))
fr = CP[np.argmax(CP[:, 2])]; fy = CP[[i for i in rim(CP, CT)]]; fy = fy[fy[:, 2] > eyeZ - .05]; by = fy[:, 1].min() + .012; zf = fy[:, 2].max(); g2 = []; NX, NZ = 13, 6
for j in range(NZ):
    for i in range(NX): a = (i / (NX - 1) - .5) * 2.5; t = j / (NZ - 1); R0 = .078; x = np.sin(a) * (R0 + .012 * t); z = zf - .086 + np.cos(a) * R0 + t * .078 * np.cos(a * .62) ** .8; g2.append([x, by - .010 * t - .32 * x * x * (4 - 1.5 * t) * .55 - .012 * t * t, z])
g2 = np.array(g2); q = [[j * NX + i, (j + 1) * NX + i, (j + 1) * NX + i + 1, j * NX + i + 1] for j in range(NZ - 1) for i in range(NX - 1)]; BT = tri(q); emit(g2 + [0, .0025, 0], BT, cell(3, 12), np.repeat(headw, len(g2), 0)); emit(g2 - [0, .0025, 0], BT[:, ::-1], cell(4, 12), np.repeat(headw, len(g2), 0))
# ───── العيون
for s in 'lr':
    ef = [f for f, k in zip(F, G) if k == f'helper-{s}-eye']; ids, T = sub(ef); P = V[ids]; ce = P.mean(0); ctr = lambda P, N, T, ce=ce: np.stack([(5 + .5 + np.clip((P[T][..., 0] - ce[0]) / .03, -.45, .45)) / 16, (12 + .5 + np.clip((ce[1] - P[T][..., 1]) / .03, -.45, .45)) / 16], -1); emit(P, T, ctr, np.repeat(headw, len(P), 0))
# ───── الجوارب والأحذية: مقاطع ملفوفة حول القدم الحقيقية
for s in 'lr':
    foot, ball, calf = B(f'foot_{s}'), B(f'ball_{s}'), B(f'calf_{s}'); an, ba = J[f'foot_{s}'], J[f'ball_{s}']; fv = np.unique(np.concatenate([np.array(f) for f, z in zip(body, zb) if z == 'foot' and wt(f, f'foot_{s}', f'ball_{s}') > .5])); FP = V[fv]; ax = ba - an; ax[1] = 0; ax /= np.linalg.norm(ax); lat = np.cross([0, 1, 0], ax); d = (FP - an) @ ax; heel, toe = d.min() - .014, d.max() + .016; NT, NA = 18, 18
    for part in ('up', 'sole'):
        P = []; w = []; uv = []
        for i in range(NT):
            t = i / (NT - 1); pos = heel + (toe - heel) * t; near_ = FP[np.abs(d - np.clip(pos, d.min() + .02, d.max() - .012)) < .02]; l = (near_ - an) @ lat; y1 = near_[near_[:, 1] < an[1] + .045][:, 1].max() + .011; cx = (l.min() + l.max()) / 2; hw_ = (l.max() - l.min()) / 2 + .009; end = min(1, np.sqrt(max(0, 1 - max(0, (abs(t - .5) - .36) / .14) ** 2.4))); hw_ = max(.004, hw_ * (.25 + .75 * end)); y1 = .026 + max(.012, (y1 - .026) * (.35 + .65 * end))
            if t < .42: y1 = max(y1, an[1] + .012 + .012 * (1 - t / .42) ** 2)
            for j in range(NA + 1):
                a = np.pi * j / NA
                if part == 'up': x, y = -np.cos(a) * hw_ * (1 - .12 * np.sin(a) ** 4), .02 + (y1 - .02) * np.sin(a) ** .62
                else: x = -np.cos(a) * (hw_ + .006 * end); y = [0, .026][0 if .12 < j / NA < .88 else 1] if j not in (0, NA) else .030; y = .030 if j in (0, NA) else 0.0
                P.append(an * [1, 0, 1] + ax * (pos + (0 if part == 'up' else (.005 if t > .5 else -.005) * end)) + lat * (cx + x) + [0, y, 0]); m = np.clip((pos - ((ba - an) @ ax) + .012) / .024, 0, 1); r = np.zeros(len(BONES)); r[foot] = 1 - m; r[ball] = m; w.append(r); uv.append([.5 + .25 * (.02 + .96 * t), .5 + .25 * (.02 + .96 * j / NA)])
        P = np.array(P); w = np.array(w); uv = np.array(uv); q = [[i * (NA + 1) + j, i * (NA + 1) + j + 1, (i + 1) * (NA + 1) + j + 1, (i + 1) * (NA + 1) + j] for i in range(NT - 1) for j in range(NA)]; T = tri(q); n = normals(P, T); T = T if (n * (P - P.mean(0) - [0, .0 if part == 'up' else .02, 0])).sum() > 0 else T[:, ::-1]; emit(P, T, (lambda P, N, T, uv=uv: uv[T]) if part == 'up' else cell(6, 12), w)
        if part == 'sole': emit(P + [0, .0, 0], T[:, ::-1], cell(6, 12), w)
    sk = [f for f, z in zip(body, zb) if wt(f, f'calf_{s}', f'foot_{s}') > .5 and an[1] - .03 < cen(f)[1] < an[1] + .115]; ids, T = sub(sk); P = V[ids]; N = normals(P, T); emit(P + N * .0045, T, cell(7, 12), wmat[ids])
P, N, UV, WW, T = (np.vstack(out[k]) for k in ('p', 'n', 'uv', 'w', 'f'))
o = np.argsort(-WW, 1)[:, :4]; ww = np.take_along_axis(WW, o, 1); ww /= ww.sum(1)[:, None]; wq = np.round(ww * 255).astype(int); wq[:, 0] += 255 - wq.sum(1); o[wq == 0] = 0
print('رؤوس', len(P), 'مثلثات', len(T), 'الطول', P[:, 1].max())
# ───── GLB مضغوط الأرقام (KHR_mesh_quantization)
lo, hi = P.min(0), P.max(0); sc = (hi - lo).max() / 2; ct = (hi + lo) / 2; pq = np.round((P - ct) / sc * 32767).astype('<i2'); nq = np.round(N * 127).astype('i1'); uq = np.round(np.clip(UV, 0, 1) * 65535).astype('<u2'); pad = lambda a: np.hstack([a, np.zeros((len(a), 1), a.dtype)])
ibm = np.zeros((len(BONES), 16), '<f4')
for i, b in enumerate(BONES): ibm[i] = np.array([[sc, 0, 0, ct[0] - J[b][0]], [0, sc, 0, ct[1] - J[b][1]], [0, 0, sc, ct[2] - J[b][2]], [0, 0, 0, 1]]).T.reshape(-1)
bufs = [pad(pq), pad(nq), uq, o.astype('u1'), wq.astype('u1'), T.astype('<u2').reshape(-1), ibm]; blob = b''; views = []
for i, a in enumerate(bufs): blob += b'\0' * (-len(blob) % 4); v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes}; (v.update(target=34963) if i == 5 else v.update(target=34962, byteStride=a.shape[1] * a.itemsize) if i < 5 else None); views.append(v); blob += a.tobytes()
blob += b'\0' * (-len(blob) % 4); n = len(P); acc = [dict(bufferView=0, componentType=5122, normalized=True, count=n, type='VEC3', min=[int(x) for x in pq.min(0)], max=[int(x) for x in pq.max(0)]), dict(bufferView=1, componentType=5120, normalized=True, count=n, type='VEC3'), dict(bufferView=2, componentType=5123, normalized=True, count=n, type='VEC2'), dict(bufferView=3, componentType=5121, count=n, type='VEC4'), dict(bufferView=4, componentType=5121, normalized=True, count=n, type='VEC4'), dict(bufferView=5, componentType=5123, count=T.size, type='SCALAR'), dict(bufferView=6, componentType=5126, count=len(BONES), type='MAT4')]
nodes = [{'name': b, 'translation': [float(x) for x in (J[b] - (J[PAR[b]] if PAR[b] else 0))], 'children': [BONES.index(c) for c in BONES if PAR[c] == b]} for b in BONES]; [x.pop('children') for x in nodes if not x['children']]
def quat(R): w = np.sqrt(max(0, 1 + np.trace(R))) / 2; return [float(x) for x in ((R[2, 1] - R[1, 2]) / 4 / w, (R[0, 2] - R[2, 0]) / 4 / w, (R[1, 0] - R[0, 1]) / 4 / w, w)] if w > 1e-3 else qalt(R)
def qalt(R): ev, vec = np.linalg.eigh(np.array([[R[0,0]-R[1,1]-R[2,2], R[0,1]+R[1,0], R[0,2]+R[2,0], R[2,1]-R[1,2]], [R[0,1]+R[1,0], R[1,1]-R[0,0]-R[2,2], R[1,2]+R[2,1], R[0,2]-R[2,0]], [R[0,2]+R[2,0], R[1,2]+R[2,1], R[2,2]-R[0,0]-R[1,1], R[1,0]-R[0,1]], [R[2,1]-R[1,2], R[0,2]-R[2,0], R[1,0]-R[0,1], np.trace(R)]]) / 3); return [float(x) for x in vec[:, -1]]
nodes[BONES.index('hand_r')]['children'] = [len(BONES) + 1]
nodes += [{'name': 'player', 'mesh': 0, 'skin': 0}, {'name': 'grip', 'translation': [float(x) for x in GRIP[0]], 'rotation': quat(GRIP[1])}]; doc = dict(asset=dict(version='2.0', generator='fakher tennis', copyright='CC0 body: MakeHuman/MPFB2'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[{'nodes': [0, len(BONES)]}], nodes=nodes, meshes=[{'primitives': [{'attributes': dict(POSITION=0, NORMAL=1, TEXCOORD_0=2, JOINTS_0=3, WEIGHTS_0=4), 'indices': 5, 'material': 0}]}], materials=[{'name': 'kit'}], skins=[{'joints': list(range(len(BONES))), 'inverseBindMatrices': 6}], accessors=acc, bufferViews=views, buffers=[{'byteLength': len(blob)}])
js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); open(OUT, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print({b: [round(float(x), 3) for x in J[b]] for b in BONES if not b.endswith('_l')})
