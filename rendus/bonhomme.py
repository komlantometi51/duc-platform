"""Le personnage qui marche dans les visites 3D : corps MakeHuman (CC0), vêtements et casque faits ici.
DUC_HUMAIN=…/makehuman/data python bonhomme.py -- sortie.bin.gz [apercu.png]
Fichier : sommets (position, normale, couleur, 2 os + poids) et articulations. Repère du site : y en haut, regard vers +z."""
import sys, os, json, math, gzip, struct
import numpy as np, bpy, bmesh
from mathutils import Vector
D = os.environ["DUC_HUMAIN"]; A = sys.argv[sys.argv.index("--") + 1:]
lin = lambda h: np.array([((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 255 / 12.92 for i in (1, 3, 5)])
V, F, g = [], {}, None
for l in open(D + "/3dobjs/base.obj"):
    if l[0:2] == "v ": V.append([float(x) for x in l.split()[1:4]])
    elif l[0:2] == "g ": g = l.split()[1]
    elif l[0:2] == "f ": F.setdefault(g, []).append([int(p.split("/")[0]) - 1 for p in l.split()[1:]])
V = np.array(V)
def cible(nom, k):
    for l in open(f"{D}/targets/{nom}.target"):
        p = l.split()
        if len(p) == 4 and p[0].isdigit(): V[int(p[0])] += k * np.array([float(x) for x in p[1:]])
for n, k in (("macrodetails/african-male-young", 1), ("macrodetails/universal-male-young-averagemuscle-averageweight", 1), ("macrodetails/height/male-young-averagemuscle-averageweight-maxheight", .10), ("macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions", .8)): cible(n, k)
corps = sorted({i for f in F["body"] for i in f}); V /= 10; V[:, 1] -= V[corps, 1].min(); print("taille", round(V[corps, 1].max(), 3))
# squelette réduit
S = json.load(open(D + "/rigs/default.mhskel")); W = json.load(open(D + "/rigs/default_weights.mhw"))["weights"]
j = lambda b, q="head": V[S["joints"][S["bones"][b][q]]].mean(0)
OS = [("bassin", None, "root"), ("ventre", "bassin", "spine05"), ("dos", "ventre", "spine03"), ("torse", "dos", "spine01"), ("cou", "torse", "neck01"), ("tete", "cou", "head")]
for c, m in (("G", "L"), ("D", "R")): OS += [("clav" + c, "torse", "clavicle." + m), ("bras" + c, "clav" + c, "upperarm01." + m), ("avant" + c, "bras" + c, "lowerarm01." + m), ("main" + c, "avant" + c, "wrist." + m), ("cuisse" + c, "bassin", "upperleg01." + m), ("jambe" + c, "cuisse" + c, "lowerleg01." + m), ("pied" + c, "jambe" + c, "foot." + m), ("orteil" + c, "pied" + c, "toe2-1." + m)]
noms = [o[0] for o in OS]; P0 = np.array([j(o[2]) for o in OS]); source = {o[2]: i for i, o in enumerate(OS)}
for c in "LR": source["toe1-1." + c] = source["toe3-1." + c] = source["toe4-1." + c] = source["toe5-1." + c] = source["toe2-1." + c]
def garde(b):
    while b not in source: b = S["bones"][b]["parent"]
    return source[b]
PO = np.zeros((len(V), len(OS)))
for b, l in W.items():
    k = garde(b)
    for i, w in l: PO[int(i), k] += w
PO /= np.maximum(PO.sum(1, keepdims=True), 1e-9)
nu = np.where(PO.sum(1) < .5)[0]
if len(nu):  # sommets sans poids : ceux du corps le plus proche
    c = np.array(corps)
    for i in nu: PO[i] = PO[c[((V[c] - V[i]) ** 2).sum(1).argmin()]]
i_ = {n: k for k, n in enumerate(noms)}; zone = PO.argmax(1); y = V[:, 1]; taille_y, cou_y, chev = j("spine05")[1] + .035, j("neck01")[1], j("foot.L")[1]
SORTIE = []  # (sommets, faces, couleurs, poids)
def morceau(faces, couleur, gonfle=0.0, lisse=0, cible_tri=None, coupes=(), traits=(), nuance=None, enveloppe=None, sol=False):
    """Vêtement : partie du corps coupée net par des plans, lissée, puis écartée de la peau."""
    from mathutils.kdtree import KDTree
    ids = sorted({i for f in faces for i in f}); r = {a: b for b, a in enumerate(ids)}; bm = bmesh.new(); vs = [bm.verts.new(V[i]) for i in ids]
    if enveloppe: bmesh.ops.convex_hull(bm, input=vs); bmesh.ops.delete(bm, geom=[q for q in bm.verts if not q.link_faces], context="VERTS"); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .02], cuts=2, use_grid_fill=True); bmesh.ops.triangulate(bm, faces=bm.faces)
    else:
        for f in faces: bm.faces.new([vs[r[i]] for i in f])
    for co, no in coupes: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
    for co, no in traits: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
    kd = KDTree(len(ids)); [kd.insert(V[i], i) for i in ids]; kd.balance(); bm.verts.ensure_lookup_table(); avant = np.array([q.co for q in bm.verts]); og = [kd.find(q.co)[1] for q in bm.verts]
    for _ in range(lisse): bmesh.ops.smooth_vert(bm, verts=[q for q in bm.verts if not q.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    for q, i in zip(bm.verts, og): q.co += q.normal * (gonfle(q.co, zone[i]) if callable(gonfle) else gonfle); q.co.y = max(q.co.y, 0) if sol else q.co.y
    me = bpy.data.meshes.new("m"); bm.to_mesh(me); o = bpy.data.objects.new("m", me); bpy.context.scene.collection.objects.link(o)
    for k in range(len(OS)):
        l = [(n, PO[i, k]) for n, i in enumerate(og) if PO[i, k] > .01]
        if l:
            vg = o.vertex_groups.new(name=str(k))
            for n, w in l: vg.add([n], w, "REPLACE")
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    if cible_tri and n > cible_tri: d = o.modifiers.new("d", "DECIMATE"); d.ratio = cible_tri / n; d.use_symmetry = True; d.symmetry_axis = "X"
    e = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); e.calc_loop_triangles(); p = np.array([v.co for v in e.vertices]); po = np.zeros((len(p), len(OS)))
    for v in e.vertices:
        for gr in v.groups: po[v.index, int(o.vertex_groups[gr.group].name)] = gr.weight
    c = np.tile(lin(couleur), (len(p), 1)); c = nuance(avant if len(avant) == len(p) and not cible_tri else p, c) if nuance else c
    SORTIE.append((p, np.array([t.vertices for t in e.loop_triangles]), c, po)); bpy.data.objects.remove(o)
bpy.ops.wm.read_factory_settings(use_empty=True)
fz = lambda f: np.bincount([zone[i] for i in f]).argmax(); ym = lambda f: y[f].mean(); T = F["helper-tights"]; B = F["body"]
bras = {i_[x + c] for x in ("clav", "bras", "avant") for c in "GD"}; haut = {i_[x] for x in ("ventre", "dos", "torse", "cou")}; jambes = {i_[x + c] for x in ("cuisse", "jambe") for c in "GD"}; poignet = {c: (j("wrist." + m), j("lowerarm01." + m)) for c, m in (("G", "L"), ("D", "R"))}
def long_bras(f):  # part de l'avant-bras déjà parcourue (0 coude, 1 poignet)
    q = V[f].mean(0); c = "G" if q[0] > 0 else "D"; a, b = poignet[c][1], poignet[c][0]; return (q - a) @ (b - a) / ((b - a) @ (b - a))
# peau : tête, cou, avant-bras nus, mains
peau = [f for f in B if (fz(f) in (i_["tete"], i_["cou"]) or (fz(f) == i_["torse"] and ym(f) > cou_y - .02) or fz(f) in (i_["mainG"], i_["mainD"]) or (fz(f) in (i_["avantG"], i_["avantD"]) and long_bras(f) > .02))]
tete = j("head"); haut_tete = V[corps, 1].max()
yeux = [V[[i for f in F[f"helper-{c}-eye"] for i in f]].mean(0) for c in "lr"]
def visage(p, c):
    for e in yeux:
        d = p - e; s = np.exp(-((d[:, 0] / .022) ** 2 + ((d[:, 1] - .021) / .0055) ** 2)) * (p[:, 2] > e[2] - .02); c = c * (1 - .82 * np.clip(s, 0, 1)[:, None])
    b = np.array([0, yeux[0][1] - .068, 0]); s = np.exp(-((p[:, 0] / .022) ** 2 + ((p[:, 1] - b[1]) / .008) ** 2)) * (p[:, 2] > yeux[0][2] - .01); c = c * (1 - s[:, None] * np.array([.12, .35, .32]))
    h = (p[:, 1] > yeux[0][1] + .045) | ((p[:, 1] > yeux[0][1] - .012) & (p[:, 2] < yeux[0][2] - .075)); return np.where(h[:, None], lin("#17120f"), c)
morceau(peau, "#8a5a3c", 0, 0, 4200, nuance=visage)
for c in "lr": morceau(F[f"helper-{c}-eye"], "#efe9e2", 0, 0, 160, nuance=lambda p, c: np.where((((p - p.mean(0))[:, :2] ** 2).sum(1) < .0065 ** 2)[:, None] & (p[:, 2:3] > p[:, 2].mean()), lin("#1c120c"), c))
# chemise ivoire, manches roulées sous le coude, col
H_, ex = (0, 1, 0), lambda c: (poignet[c][0] - poignet[c][1])
troncs = haut | {i_["bassin"]} | {i_[x + c] for x in ("clav", "bras", "avant", "cuisse") for c in "GD"}
manches = [(poignet[c][1] + ex(c) * .22, ex(c)) for c in "GD"]
morceau([f for f in T if fz(f) in troncs and ym(f) > taille_y - .2], "#efe6d2", lambda q, z: .012 + .004 * math.sin(q[1] * 46 + q[0] * 23) * (z in bras) + .007 * (z in bras) + .008 * max(0, 1 - abs(q[1] - taille_y) / .16), 4, 3400, coupes=[((0, cou_y + .004, 0), H_), ((0, taille_y - .09, 0), (0, -1, 0))] + manches)
for c in "GD":  # revers des manches
    a_ = poignet[c][1] + ex(c) * .10; morceau([f for f in T if fz(f) in bras and (V[f].mean(0)[0] > 0) == (c == "G")], "#e2d7be", .0245, 3, coupes=[manches["GD".index(c)], (a_, -ex(c))])
morceau([f for f in T if fz(f) in haut | {i_["tete"], i_["clavG"], i_["clavD"]} and abs(ym(f) - cou_y) < .09], "#e2d7be", .017, 2, coupes=[((0, cou_y + .010, 0), (0, 1, .25)), ((0, cou_y - .030, 0), (0, -1, -.25))])
# gilet de chantier bleu ardoise, bandes dorées
yb = taille_y + .075; tr = [((0, yb + d, 0), H_) for d in (-.027, -.025, .025, .027)] + [((x * k, 0, 0), (1, 0, 0)) for k in (-1, 1) for x in (.071, .073, .107, .109)]
def bandes(p, c): m = (np.abs(p[:, 1] - yb) < .026) | ((np.abs(np.abs(p[:, 0]) - .09) < .018) & (p[:, 1] > yb)); f = (np.abs(p[:, 0]) < .003) & (p[:, 2] > 0); return np.where(m[:, None], lin("#DDB968"), np.where(f[:, None], lin("#26343f"), c))
morceau([f for f in T if fz(f) in haut | {i_["bassin"], i_["clavG"], i_["clavD"], i_["brasG"], i_["brasD"]} and abs(V[f].mean(0)[0]) < .26], "#3f5262", lambda q, z: .023 + .010 * max(0, 1 - abs(q[1] - taille_y) / .16), 5, None,
    coupes=[((k * .172, cou_y - .10, 0), (k, .12, 0)) for k in (-1, 1)] + [((0, cou_y - .022, 0), (0, 1, .55)), ((0, taille_y - .092, 0), (0, -1, 0))], traits=tr + [((x, 0, 0), (1, 0, 0)) for x in (-.004, -.002, .002, .004)], nuance=bandes)
# pantalon et ceinture
bas_c = jambes | {i_["bassin"], i_["ventre"], i_["dos"], i_["piedG"], i_["piedD"]}
morceau([f for f in T if fz(f) in bas_c and ym(f) < taille_y + .1], "#1d2738", lambda q, z: .014 + .022 * float(np.clip(1 - (q[1] - chev) / .55, 0, 1)) + .005 * math.sin(q[1] * 55 + q[2] * 30) * (q[1] < .5), 5, 3000, coupes=[((0, taille_y - .055, 0), H_), ((0, chev + .012, 0), (0, -1, 0))])
morceau([f for f in T if fz(f) in bas_c and ym(f) > taille_y - .2], "#3D3024", .0285, 5, coupes=[((0, taille_y - .045, 0), H_), ((0, taille_y - .085, 0), (0, -1, 0))])
# chaussures montantes
for c in "GD":
    P_ = [f for f in B if fz(f) in {i_["pied" + c], i_["orteil" + c], i_["jambe" + c]}]
    morceau([f for f in P_ if ym(f) < .085], "#5a3d28", .009, 3, 900, enveloppe=True, sol=True, traits=[((0, .022, 0), H_), ((0, .024, 0), H_)], nuance=lambda p, c: np.where(p[:, 1:2] < .023, lin("#121316"), c))
    morceau([f for f in P_ if .05 < ym(f) < chev + .10], "#533824", .010, 2, 500, enveloppe=True)
# casque : calotte, nervure, visière
def casque():
    c = np.array([0, haut_tete - .094, tete[2] + .026]); rx, ry, rz = .108, .132, .136; v, f = [], []; n, m = 56, 14
    for a in range(m + 1):
        t = math.pi / 2 * a / m
        for b in range(n):
            u = 2 * math.pi * b / n; x, z = math.cos(t) * math.cos(u), math.cos(t) * math.sin(u); k = 1 + .045 * math.exp(-(x / .13) ** 4) * min(1, 3 * math.sin(t))
            v.append(c + np.array([rx * x, ry * math.sin(t), rz * z]) * k)
    f += [(a * n + b, (a + 1) * n + b, (a + 1) * n + (b + 1) % n) for a in range(m) for b in range(n)] + [(a * n + b, (a + 1) * n + (b + 1) % n, a * n + (b + 1) % n) for a in range(m) for b in range(n)]
    k = len(v)
    for e in (1.0, 0):  # bord, plus long devant
        for b in range(n): u = 2 * math.pi * b / n; s = max(0, math.sin(u)); r = e * (.010 + .042 * s ** 2.0); v.append(c + [(rx + r * .8) * math.cos(u), .004 - r * .25, (rz + r) * math.sin(u) + .0])
    for b in range(n): q = (b + 1) % n; f += [(k + b, k + n + b, k + n + q), (k + b, k + n + q, k + q)]
    kk = len(v); v += [q - [0, .005, 0] for q in v[k:k + 2 * n]]; f += [(kk + b, kk + n + (b + 1) % n, kk + n + b) for b in range(n)] + [(kk + b, kk + (b + 1) % n, kk + n + (b + 1) % n) for b in range(n)] + [t for b in range(n) for t in ((k + b, k + (b + 1) % n, kk + (b + 1) % n), (k + b, kk + (b + 1) % n, kk + b))]
    p = np.array(v); po = np.zeros((len(p), len(OS))); po[:, i_["tete"]] = 1; SORTIE.append((p, np.array(f), np.tile(lin("#D9AE57"), (len(p), 1)), po))
casque()
# réunion, normales et écriture
P = np.concatenate([s[0] for s in SORTIE]); C = np.concatenate([s[2] for s in SORTIE]); Q = np.concatenate([s[3] for s in SORTIE]); d = np.cumsum([0] + [len(s[0]) for s in SORTIE]); T_ = np.concatenate([s[1] + k for s, k in zip(SORTIE, d)]); N = np.zeros_like(P); fn = np.cross(P[T_[:, 1]] - P[T_[:, 0]], P[T_[:, 2]] - P[T_[:, 0]])
for k in range(3): np.add.at(N, T_[:, k], fn)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); o2 = np.argsort(-Q, 1)[:, :2]; w1 = np.take_along_axis(Q, o2[:, :1], 1)[:, 0]; w2 = np.take_along_axis(Q, o2[:, 1:], 1)[:, 0]; w = w1 / np.maximum(w1 + w2, 1e-9)
a, b = P.min(0), P.max(0); srgb = np.where(C < .0031, C * 12.92, 1.055 * np.maximum(C, 1e-9) ** (1 / 2.4) - .055)
v = np.concatenate([np.round((P - a) / (b - a) * 65535).astype("u2").view("u1").reshape(-1, 6), o2.astype("u1"), np.round(N * 127).astype("i1").view("u1"), np.round(w * 255).astype("u1")[:, None], np.round(np.clip(srgb, 0, 1) * 255).astype("u1"), np.zeros((len(P), 1), "u1")], 1)
e = json.dumps(dict(n=len(P), i=int(T_.size), min=[round(float(x), 5) for x in a], ech=[round(float(x), 6) for x in b - a], os=[dict(nom=o[0], parent=noms.index(o[1]) if o[1] else -1, p=[round(float(x), 4) for x in P0[k]]) for k, o in enumerate(OS)]), separators=(",", ":")).encode(); e += b" " * (-len(e) % 4)
open(A[0], "wb").write(gzip.compress(struct.pack("<I", len(e)) + e + v.tobytes() + T_.astype("u2").tobytes(), 9)); print("triangles", len(T_), "sommets", len(P), os.path.getsize(A[0]) >> 10, "Ko")
if len(A) > 1:  # aperçu : face, trois quarts, dos
    S_ = bpy.context.scene; me = bpy.data.meshes.new("h"); me.from_pydata([(x, -z, y) for x, y, z in P], [], T_.tolist()); ca = me.color_attributes.new("c", "FLOAT_COLOR", "POINT"); ca.data.foreach_set("color", np.c_[C, np.ones(len(C))].astype("f4").ravel()); me.shade_smooth()
    m = bpy.data.materials.new("m"); m.use_nodes = True; t = m.node_tree; n = t.nodes.new("ShaderNodeVertexColor"); n.layer_name = "c"; t.links.new(n.outputs[0], t.nodes["Principled BSDF"].inputs[0]); t.nodes["Principled BSDF"].inputs["Roughness"].default_value = .7; me.materials.append(m)
    for k, r in enumerate((0, 145, 180)): o = bpy.data.objects.new("h", me); S_.collection.objects.link(o); o.location.x = k * 1.3; o.rotation_euler[2] = math.radians(r)
    wd = bpy.data.worlds.new("w"); S_.world = wd; wd.use_nodes = True; wd.node_tree.nodes["Background"].inputs[0].default_value = (.7, .75, .8, 1); l = bpy.data.objects.new("s", bpy.data.lights.new("s", "SUN")); l.data.energy = 3; l.rotation_euler = (.8, .3, .4); S_.collection.objects.link(l)
    c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); S_.collection.objects.link(c); S_.camera = c; c.location = (1.3, -6.4, 1.0); c.rotation_euler = (math.radians(89), 0, 0); c.data.lens = 50; R = S_.render; R.engine = "CYCLES"; S_.cycles.samples = 16; R.resolution_x, R.resolution_y = 1100, 620; R.filepath = A[1]; S_.view_settings.view_transform = "Standard"; bpy.ops.render.render(write_still=True)
