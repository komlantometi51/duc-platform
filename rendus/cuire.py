"""Transforme un décor en lieu 3D pour le site : la lumière est calculée ici une fois, puis posée sur les surfaces.
python cuire.py -- zone taille échantillons dossier   ->  zone.glb (formes), zone-A.png… (lumière), zone.json (sol où l'on peut marcher)"""
import sys, os, math, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import base, rendu
from base import *
import zones

VERRES, VOILES = ("vitrage", "vitre", "c_vitrage", "garde", "eau", "c_eau"), ("voile", "voilage")
# éclat et métal de chaque matière : le site y ajoute les reflets
BRILLE = [("miroir", 1, 1), ("laiton", .55, 1), ("inox", .5, 1), ("bronze", .3, 1), ("sol_lux", .5, 0), ("c_sol", .5, 0), ("nero", .4, 0), ("marbre", .3, 0), ("calacatta", .22, 0), ("c_cala", .22, 0), ("verre_noir", .7, 0), ("ceramique", .25, 0), ("c_mir", 1, 1)]


FEUILLES = ("island_tree", "pachira", "shrub", "fern", "calathea", "anthurium", "potted_plant", "palmier")


ARBRES = ("island_tree", "shrub")


def moyenne(mat, memo={}):
    """Matière unie, de la couleur moyenne des feuilles : la lumière est ensuite gardée point par point."""
    if mat.name.startswith("feuille_"): return mat
    if mat.name in memo: return memo[mat.name]
    c, al = None, None
    for n in mat.node_tree.nodes if mat.use_nodes else ():
        if n.type != "TEX_IMAGE" or not n.image: continue
        k = n.image.name.lower(); im = n.image
        if any(x in k for x in ("diff", "albedo", "col")) or "alpha" in k or "opac" in k:
            w, h = im.size; a = np.empty(w * h * 4, "f4"); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::8, ::8]
            if "alpha" in k or "opac" in k: al = a[..., 0]
            elif c is None: c = a
    if c is None: b = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None); r = np.array(b.inputs["Base Color"].default_value[:3]) if b else np.array((.1, .18, .05))
    else:
        g = c[..., :3].reshape(-1, 3); m = (al.ravel() if al is not None and al.shape == c.shape[:2] else c[..., 3].ravel()) > .5; m &= g.max(1) > .06; g = g[m] if m.any() else g; r = (g ** 2.2).mean(0)
    k = (mat.name + " ".join(n.image.name for n in mat.node_tree.nodes if n.type == "TEX_IMAGE" and n.image)).lower()
    if not any(x in k for x in ("bark", "trunk", "branch", "tronc", "wood", "stem")): r = r / max(r.max(), 1e-4) * np.array((.72, 1, .5)) * .12 + np.array((.042, .062, .018))  # feuilles : clarté d'un vrai feuillage
    else: r = np.maximum(r, .05)
    f = base.N("feuille_" + mat.name); r = [float(min(.8, v)) for v in r]; m = f.met(Base_Color=(*r, 1), Roughness=.7); memo[mat.name] = m; return m


def feuillir(me, nb, graine, tronc=900):
    """Arbre allégé : le tronc est gardé, chaque feuille devient un losange, un peu plus grand quand il y en a moins."""
    n = len(me.vertices); e = np.empty(len(me.edges) * 2, "i4"); me.edges.foreach_get("vertices", e); e = e.reshape(-1, 2); r = np.arange(n)
    while True:
        m = np.minimum(r[e[:, 0]], r[e[:, 1]]); q = r.copy(); np.minimum.at(q, e[:, 0], m); np.minimum.at(q, e[:, 1], m); q = q[q]
        if (q == r).all(): break
        r = q
    P = np.empty(n * 3, "f4"); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3).astype("f8"); ids, inv, nbv = np.unique(r, return_inverse=True, return_counts=True); mi = np.full((len(ids), 3), 1e9); ma = -mi; np.minimum.at(mi, inv, P); np.maximum.at(ma, inv, P); t = (ma - mi).max(1); haut = (P[:, 2].max() - P[:, 2].min()); gros = t > max(.16 * haut, .3)
    prem = np.empty(len(me.polygons), "i4"); me.polygons.foreach_get("loop_start", prem); lv = np.empty(len(me.loops), "i4"); me.loops.foreach_get("vertex_index", lv); fc = inv[lv[prem]]; mat = np.empty(len(me.polygons), "i4"); me.polygons.foreach_get("material_index", mat); mc = np.zeros(len(ids), "i4"); mc[fc] = mat
    petits = np.nonzero(~gros & (nbv >= 3) & (t > .004))[0]; rg = np.random.default_rng(graine); pris = rg.choice(petits, min(nb, len(petits)), replace=False); k = min(3.8, (len(petits) / max(1, len(pris))) ** .5) * 1.12; ordre = np.argsort(inv, kind="stable"); deb = np.searchsorted(inv[ordre], np.arange(len(ids)))
    print("  feuilles", me.name, len(petits), "->", len(pris), "tronc", gros.sum(), "k", round(k, 2), flush=True); V, F, M_ = [], [], []
    for c in pris:
        p = P[ordre[deb[c]:deb[c] + nbv[c]]]; o = p.mean(0); u, s_, vt = np.linalg.svd(p - o, full_matrices=False); a = (p - o) @ vt.T; l = (a.max(0) - a.min(0)) / 2 * k; l0 = min(l[0], .055 * haut); l1 = min(max(l[1], l0 * .34), l0 * .62); i = len(V); V += [o - vt[0] * l0, o + vt[1] * l1 + vt[2 % len(vt)] * l1 * .25, o + vt[0] * l0, o - vt[1] * l1 + vt[2 % len(vt)] * l1 * .25]; F.append((i, i + 1, i + 2, i + 3)); M_.append(int(mc[c]))
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(~gros[fc])[0]], context="FACES"); T = bpy.data.meshes.new("tronc"); bm.to_mesh(T); bm.free(); [T.materials.append(x) for x in me.materials]
    if tri(T) > tronc:
        o = bpy.data.objects.new("t", T); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new("d", "DECIMATE"); d.ratio = tronc / tri(T); d.use_collapse_triangulate = True; T2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); T = T2
    bm = bmesh.new(); bm.from_mesh(T); vs = [bm.verts.new(v) for v in V]
    for f, q in zip(F, M_): x = bm.faces.new([vs[i] for i in f]); x.material_index = q; x.smooth = False
    r = bpy.data.meshes.new("plante"); bm.to_mesh(r); bm.free(); [r.materials.append(x) for x in T.materials]
    if haut > 1.2:  # le tronc et les feuilles partagent la même photo : le bois reçoit sa propre teinte
        w = bpy.data.materials.get("feuille_ecorce") or base.N("feuille_ecorce").met(Base_Color=(.125, .088, .060, 1), Roughness=.9); r.materials.append(w); w.name = "feuille_ecorce"; k = len(r.materials) - 1
        for f in r.polygons:
            if len(f.vertices) == 3 or f.index < len(T.polygons): f.material_index = k
    return r


def tri(me): return sum(len(p.vertices) - 2 for p in me.polygons)


def realiser(budget, defaut):
    """Copie chaque objet visible, instances comprises, en formes simples et allégées."""
    dg = bpy.context.evaluated_depsgraph_get(); L = []; cache = {}
    for i in dg.object_instances:
        o = i.object
        if o.type not in ("MESH", "CURVE"): continue
        nom = (i.parent.name if i.parent else o.name).split(".")[0]; L.append((nom, o.name, o.original if i.is_instance else o.original, i.matrix_world.copy(), len([1])))
    ev = {}
    for nom, on, o, M, _ in L: ev.setdefault((nom, on), []).append((o, M))
    par = {}
    for (nom, on), l in ev.items(): par[nom] = par.get(nom, 0) + 1
    sortie = []
    for (nom, on), l in ev.items():
        for k, (o, M) in enumerate(l):
            cle = o.name
            if cle not in cache:
                me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=False, depsgraph=dg); n = tri(me)
                b = next((v for p, v in budget.items() if nom.startswith(p) or on.startswith(p)), defaut); part = max(1, sum(1 for (a, _) in ev if a == nom) if i_modele(nom) else 1); but = b / part
                if nom.startswith(ARBRES): but = b
                if nom.startswith("shrub"): but = b * n / max(1, sum({q[0][0].name: tri(q[0][0].data) for (a, _), q in ev.items() if a == nom}.values()))
                if nom.startswith(ARBRES): me = feuillir(me, max(40, int(but * .42)), len(cache), max(120, int(but * .16))); n = 0
                if n > but * 2 and nom.startswith(FEUILLES): me = clairsemer(me, but, len(cache)); n = tri(me)
                if n > but * (3 if nom.startswith(FEUILLES) else 1.15) and n > 60:
                    t = bpy.data.objects.new("t", me); bpy.context.scene.collection.objects.link(t); d = t.modifiers.new("d", "DECIMATE"); d.ratio = max(.004, but / n); d.use_collapse_triangulate = True
                    dg2 = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(t.evaluated_get(dg2), depsgraph=dg2); bpy.data.objects.remove(t); me = me2
                if nom.startswith(FEUILLES):
                    for i, x in enumerate(me.materials):
                        if x and not any(k in x.name.lower() for k in ("pot", "ceram", "terre", "soil", "ardoise", "travertin")): me.materials[i] = moyenne(x)
                cache[cle] = me
            me = cache[cle].copy(); me.transform(M)
            if M.determinant() < 0: me.flip_normals()
            sortie.append((nom, me))
    return sortie


def clairsemer(me, but, graine=5):
    """Allège un arbre sans le déformer : moins de feuilles, mais plus grandes."""
    n = len(me.vertices); e = np.empty(len(me.edges) * 2, "i4"); me.edges.foreach_get("vertices", e); e = e.reshape(-1, 2); r = np.arange(n)
    while True:  # morceaux séparés
        m = np.minimum(r[e[:, 0]], r[e[:, 1]]); q = r.copy(); np.minimum.at(q, e[:, 0], m); np.minimum.at(q, e[:, 1], m); q = q[q]
        if (q == r).all(): break
        r = q
    P = np.empty(n * 3, "f4"); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3); prem = np.empty(len(me.polygons), "i4"); me.polygons.foreach_get("loop_start", prem); tot = np.empty(len(me.polygons), "i4"); me.polygons.foreach_get("loop_total", tot); lv = np.empty(len(me.loops), "i4"); me.loops.foreach_get("vertex_index", lv)
    fr = r[lv[prem]]; ids, inv, nb = np.unique(fr, return_inverse=True, return_counts=True); mi = np.full((len(ids), 3), 1e9, "f4"); ma = -mi; vr = np.searchsorted(ids, r); vr = np.minimum(vr, len(ids) - 1); np.minimum.at(mi, vr, P); np.maximum.at(ma, vr, P); gros = (ma - mi).max(1) > .45
    petit = nb[~gros].sum(); part = min(1, max(.004, (but - min(but * .3, nb[gros].sum())) / max(1, petit))); rg = np.random.default_rng(graine); g = gros | (rg.random(len(ids)) < part); k = np.where(gros, 1, min(3.4, part ** -.5) * .92)[vr]; c = ((mi + ma) / 2)[vr]; P = c + (P - c) * k[:, None]
    me.vertices.foreach_set("co", P.ravel()); bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(~g[inv])[0]], context="FACES"); bm.to_mesh(me); bm.free(); return me


def i_modele(nom): return os.path.isdir(os.path.join(ACTIFS, nom))


def percer(objs, boites):
    """Ouvre les portes : retire tout ce qui se trouve dans ces volumes."""
    for x0, y0, z0, x1, y1, z1 in boites:
        for i, (nom, me) in enumerate(objs):
            P = np.empty(len(me.vertices) * 3, "f4"); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3)
            if not len(P): continue
            a, b = P.min(0), P.max(0)
            if a[0] >= x1 or b[0] <= x0 or a[1] >= y1 or b[1] <= y0 or a[2] >= z1 or b[2] <= z0: continue
            if nom == "bloc":  # cloison épaisse : vraie découpe, avec les tranches
                c = bpy.data.meshes.new("c"); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.transform(bm, matrix=Matrix.LocRotScale(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), None, (x1 - x0, y1 - y0, z1 - z0)), verts=bm.verts); bm.to_mesh(c); bm.free()
                k, t = bpy.data.objects.new("k", c), bpy.data.objects.new("t", me); bpy.context.scene.collection.objects.link(k); bpy.context.scene.collection.objects.link(t)
                d = t.modifiers.new("b", "BOOLEAN"); d.operation = "DIFFERENCE"; d.object = k; d.solver = "EXACT"; neuf = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t); bpy.data.objects.remove(k); objs[i] = (nom, neuf); continue
            bm = bmesh.new(); bm.from_mesh(me)
            for co, no in (((x0, 0, 0), (1, 0, 0)), ((x1, 0, 0), (1, 0, 0)), ((0, y0, 0), (0, 1, 0)), ((0, y1, 0), (0, 1, 0)), ((0, 0, z0), (0, 0, 1)), ((0, 0, z1), (0, 0, 1))):
                bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
            e = 1e-4; tr = [f for f in bm.faces if x0 - e <= (c := f.calc_center_median()).x <= x1 + e and y0 - e <= c.y <= y1 + e and z0 - e <= c.z <= z1 + e]
            bmesh.ops.delete(bm, geom=tr, context="FACES_ONLY")
            bm.to_mesh(me); bm.free()


def nettoyer(objs, yeux):
    """Retire les faces que personne ne peut voir depuis les endroits où l'on passe."""
    V, F, qui = [], [], []
    for k, (nom, me) in enumerate(objs):
        if verre(me) or leurre(me): continue
        n = len(V); V += [v.co.copy() for v in me.vertices]
        for p in me.polygons: F.append(tuple(n + i for i in p.vertices)); qui.append((k, p.index))
    arbre = BVHTree.FromPolygons(V, F); garder = {}; dos = {}; global i_modele; vrai = i_modele; memo = {}; i_modele = lambda n: memo[n] if n in memo else memo.setdefault(n, vrai(n))
    yeux = [Vector(y) for y in yeux]
    for f, (k, i) in zip(F, qui):
        P = [V[a] for a in f]; c = sum(P, Vector()) / len(P); n = (P[1] - P[0]).cross(P[2] - P[0])
        if n.length < 1e-10: continue
        n.normalize(); plat = [c] + [c.lerp(p, .9) for p in P[:4]] if max((p - c).length for p in P) > .25 else [c]; vu = False
        for y in sorted(yeux, key=lambda y: (y - c).length_squared):
            if vu: break
            for q in plat:
                d = y - q; l = d.length
                if d.dot(n) < 0 and not (nom_double(objs[k][1]) or i_modele(objs[k][0])): continue
                h = arbre.ray_cast(q + d / l * .004 + (n if d.dot(n) > 0 else -n) * .0008, d / l, l - .01)
                if h[0] is None:
                    vu = True
                    if d.dot(n) < 0 and plat_mural(objs[k][1]): dos.setdefault(k, set()).add(i)  # tableau tourné vers le mur
                    break
        if vu: garder.setdefault(k, set()).add(i)
    r = []
    for k, (nom, me) in enumerate(objs):
        if verre(me) or leurre(me): r.append((nom, me)); continue
        g = garder.get(k)
        if not g: continue
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.reverse_faces(bm, faces=[f for f in bm.faces if f.index in dos.get(k, ())]); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in g], context="FACES"); bm.to_mesh(me); bm.free(); r.append((nom, me))
    return r


def mat0(me): return me.materials[0].name if me.materials and me.materials[0] else ""
def leurre(me): return mat0(me).startswith("leurre")            # éclaire ou fait de l'ombre, mais n'est pas livré
def verre(me): return any(mat0(me).startswith(v) for v in VERRES)
def voile(me): return any(mat0(me).startswith(v) for v in VOILES)
def nom_double(me): return voile(me) or any(m and m.name.startswith(("feuille_", "art", "ecran")) for m in me.materials)
def plat_mural(me): return mat0(me).startswith(("art", "ecran"))
def feuille(me): return any(m and m.name.startswith("feuille_") for m in me.materials)


def assembler(nom, liste):
    """Réunit des formes en un seul objet, avec l'éclat de chaque matière dans la couleur des points."""
    obs = []
    for n, me in liste:
        for a in list(me.color_attributes): me.color_attributes.remove(a)
        g = next((u.name for u in me.uv_layers if u.active_render), None)
        for u in [u.name for u in me.uv_layers if u.name != g]: me.uv_layers.remove(me.uv_layers[u])
        if g: me.uv_layers[0].name = "orig"
        else: me.uv_layers.new(name="orig")
        c = me.color_attributes.new("Color", "FLOAT_COLOR", "CORNER"); idx = np.empty(len(me.polygons), "i4"); me.polygons.foreach_get("material_index", idx); T = []
        for m in me.materials: b = next(((r, k) for x, r, k in BRILLE if m and x in m.name), (0, 0)); T.append((b[0], b[1], 0, 1))
        T = np.array(T or [(0, 0, 0, 1)], "f4"); nl = np.empty(len(me.polygons), "i4"); me.polygons.foreach_get("loop_total", nl); c.data.foreach_set("color", np.repeat(T[np.clip(idx, 0, len(T) - 1)], nl, 0).ravel())
        o = bpy.data.objects.new(nom, me); FINAL.objects.link(o); obs.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = nom; return o


def redresser(me):
    """Certaines faces sortent démesurées du dépliage et recouvrent tout le reste : on les repose une à une, à l'échelle de leurs voisines."""
    u = me.uv_layers["cuisson"].uv; uv = np.empty(len(me.loops) * 2, "f4"); u.foreach_get("vector", uv); uv = uv.reshape(-1, 2); r = np.zeros(len(me.polygons)); aire = np.zeros(len(me.polygons))
    for p in me.polygons: q = uv[p.loop_start:p.loop_start + p.loop_total]; x, y = q.T; r[p.index] = abs((x * np.roll(y, -1) - y * np.roll(x, -1)).sum()) / 2; aire[p.index] = p.area
    ok = aire > 1e-9; e = r[ok].sum() / aire[ok].sum(); c = np.sort(r[ok] / aire[ok]); poids = np.cumsum(aire[ok][np.argsort(r[ok] / aire[ok])]); e = c[np.searchsorted(poids, poids[-1] / 2)]; mauvais = [i for i in np.nonzero(ok)[0] if r[i] > 3 * e * aire[i]]; k = e ** .5
    for j, i in enumerate(mauvais):
        p = me.polygons[i]; P = [me.vertices[v].co for v in p.vertices]; n = p.normal; t = (P[1] - P[0]).normalized(); b = n.cross(t)
        for l, v in zip(p.loop_indices, P): uv[l] = ((v - P[0]).dot(t) * k + 3 + (j % 60) * .5, (v - P[0]).dot(b) * k + 3 + (j // 60) * .5)
    if mauvais: u.foreach_set("vector", uv.ravel()); print("faces redressées", len(mauvais))


def deplier(o, marge):
    """Déplie toutes les surfaces à la même échelle, sans chevauchement."""
    me = o.data
    me.uv_layers.new(name="cuisson"); me.uv_layers.active = me.uv_layers["cuisson"]; me.uv_layers["orig"].active_render = True; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(58), island_margin=0, area_weight=.3, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT"); redresser(me); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(rotate=True, rotate_method="AXIS_ALIGNED", margin_method="FRACTION", margin=marge, shape_method="AABB"); bpy.ops.object.mode_set(mode="OBJECT")
    u = me.uv_layers["cuisson"].uv; uv = np.empty(len(me.loops) * 2, "f4"); u.foreach_get("vector", uv); uv = uv.reshape(-1, 2); hors = ((uv > 1) | (uv < 0)).any(1)
    if hors.any(): uv[hors] = .5; u.foreach_set("vector", uv.ravel()); print("points minuscules hors du cadre", int(hors.sum()))


def preparer_matieres(o, im):
    """La lumière calculée ne doit pas dépendre du point de vue : les métaux deviennent mats, le site leur rend leurs reflets."""
    for i, s in enumerate(o.material_slots):
        m = (s.material or uni("vide", "#888888")).copy(); o.data.materials[i] = m; t = m.node_tree
        for n in t.nodes:
            if n.type == "BSDF_PRINCIPLED":
                for k, v in (("Metallic", 0), ("Coat Weight", 0), ("Specular IOR Level", .25), ("Transmission Weight", 0)):
                    for l in list(n.inputs[k].links): t.links.remove(l)
                    n.inputs[k].default_value = v
                if not n.inputs["Roughness"].links: n.inputs["Roughness"].default_value = max(.5, n.inputs["Roughness"].default_value)
        n = t.nodes.new("ShaderNodeTexImage"); n.image = im; t.nodes.active = n


def lire(im): w, h = im.size; a = np.empty(w * h * 4, "f4"); im.pixels.foreach_get(a); return a.reshape(h, w, 4)[..., :3].copy()


def oidn(a, dossier):
    """Débruitage Intel, le même que pour les images fixes."""
    h, w = a.shape[:2]; S = bpy.data.scenes.new("dn"); im = bpy.data.images.new("dn", w, h, float_buffer=True, alpha=False); im.pixels.foreach_set(np.dstack([a, np.ones((h, w), "f4")]).ravel()); im.update()
    g = bpy.data.node_groups.new("dn", "CompositorNodeTree"); S.compositing_node_group = g; g.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor"); i = g.nodes.new("CompositorNodeImage"); i.image = im; d = g.nodes.new("CompositorNodeDenoise"); o = g.nodes.new("NodeGroupOutput"); g.links.new(i.outputs[0], d.inputs[0]); g.links.new(d.outputs[0], o.inputs[0])
    R = S.render; R.engine = "CYCLES"; R.compositor_device = "CPU"; S.cycles.samples = 1; R.resolution_x, R.resolution_y = w, h; R.use_compositing = True; S.camera = bpy.data.objects.new("c", bpy.data.cameras.new("c")); S.collection.objects.link(S.camera); R.image_settings.file_format = "OPEN_EXR"; R.image_settings.color_depth = "32"; R.filepath = dossier + "/_dn.exr"
    bpy.ops.render.render(write_still=True, scene=S.name); r = bpy.data.images.load(R.filepath, check_existing=False); b = lire(r); bpy.data.images.remove(r); bpy.data.images.remove(im); bpy.data.scenes.remove(S); bpy.data.node_groups.remove(g); return b


def cuire(o, im, sortie, expo, dossier):
    S = bpy.context.scene; B = S.render.bake; ech = S.cycles.samples
    def passe(genre, n, **k):
        S.cycles.samples = n
        for q, v in k.items(): setattr(B, q, v)
        bpy.ops.object.bake(type=genre); return lire(im)
    c = passe("COMBINED", ech, use_pass_direct=True, use_pass_indirect=True, use_pass_diffuse=True, use_pass_emit=True, use_pass_transmission=True, use_pass_glossy=False)
    k = passe("DIFFUSE", 4, use_pass_direct=False, use_pass_indirect=False, use_pass_color=True); m = k.max(2, keepdims=True) > .02; k = np.where(m, np.maximum(k, .02), 1); l = oidn(np.clip(c / k, 0, 80), dossier); f = l * k
    S2 = bpy.data.scenes.new("d"); S2.view_settings.view_transform = "AgX"; S2.view_settings.look = "AgX - Medium High Contrast"; S2.view_settings.exposure = expo
    h, w = f.shape[:2]; im.pixels.foreach_set(np.dstack([np.clip(f, 0, None), np.ones((h, w), "f4")]).astype("f4").ravel()); im.update(); S2.render.image_settings.file_format = "PNG"; S2.render.image_settings.color_mode = "RGB"; im.save_render(sortie, scene=S2); bpy.data.scenes.remove(S2)


PLANTES = {}
def cuire_feuilles(o, expo, moment):
    """Lumière des plantes, une couleur par point : pas d'image à charger, et des feuilles jamais noires."""
    S = bpy.context.scene; B = S.render.bake; me = o.data; e = S.cycles.samples; S.cycles.samples = max(24, e)
    if "cuit" not in me.color_attributes: me.color_attributes.new("cuit", "FLOAT_COLOR", "CORNER")
    me.color_attributes.active_color = me.color_attributes["cuit"]; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    for q, v in dict(use_pass_direct=True, use_pass_indirect=True, use_pass_diffuse=True, use_pass_emit=True, use_pass_transmission=True, use_pass_glossy=False).items(): setattr(B, q, v)
    bpy.ops.object.bake(type="COMBINED", target="VERTEX_COLORS"); S.cycles.samples = e; n = len(me.loops); a = np.empty(n * 4, "f4"); me.color_attributes["cuit"].data.foreach_get("color", a); a = a.reshape(-1, 4)[:, :3]
    lt = np.empty(len(me.polygons), "i4"); me.polygons.foreach_get("loop_total", lt); f = np.repeat(np.arange(len(lt)), lt); s = np.zeros((len(lt), 3)); np.add.at(s, f, a); s /= lt[:, None]; rg = np.random.default_rng(3); a = np.where((lt == 4)[f][:, None], s[f] * (.72 + .56 * rg.random(len(lt)))[f][:, None], a * .5 + s[f] * .5)
    w = 1024; h = -(-n // w); b = np.ones((h * w, 4), "f4"); b[:n, :3] = np.clip(a, 0, None); im = bpy.data.images.new("f", w, h, float_buffer=True); im.pixels.foreach_set(b.ravel()); im.update(); S2 = bpy.data.scenes.new("d"); S2.view_settings.view_transform = "AgX"; S2.view_settings.look = "AgX - Medium High Contrast"; S2.view_settings.exposure = expo; S2.render.image_settings.file_format = "PNG"; S2.render.image_settings.color_mode = "RGB"; t = f"{dossier}/_f.png"; im.save_render(t, scene=S2); bpy.data.scenes.remove(S2); bpy.data.images.remove(im)
    import cv2; c = cv2.imread(t)[::-1, :, ::-1].reshape(-1, 3)[:n].astype("f8") / 255; PLANTES.setdefault(me.name, dict(jour=np.zeros(n), nuit=np.zeros(n)))[moment] = np.round(c[:, 0] * 31) * 2048 + np.round(c[:, 1] * 63) * 32 + np.round(c[:, 2] * 31)


def ecrire(obs, chemin):
    """Fichier compact : positions, normales et repères sur peu de bits, compressé."""
    import gzip, struct
    parts, corps = [], b""
    for nom, me, garde in obs:
        me.calc_loop_triangles(); n = len(me.loop_triangles); L = np.empty(n * 3, "i4"); me.loop_triangles.foreach_get("loops", L); M = np.empty(n, "i4"); me.loop_triangles.foreach_get("polygon_index", M); L = L.reshape(-1, 3)[garde[M]].ravel()
        if not len(L): continue
        V = np.empty(len(me.loops), "i4"); me.loops.foreach_get("vertex_index", V); P = np.empty(len(me.vertices) * 3, "f4"); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3)[V[L]]; N_ = np.empty(len(me.loops) * 3, "f4"); me.corner_normals.foreach_get("vector", N_); N_ = N_.reshape(-1, 3)[L]
        P, N_ = (np.ascontiguousarray(q[:, (0, 2, 1)] * (1, 1, -1)) for q in (P, N_)); U = np.zeros((len(L), 2), "f4")
        if me.uv_layers: u = np.empty(len(me.loops) * 2, "f4"); (me.uv_layers.get("cuisson") or me.uv_layers[0]).data.foreach_get("uv", u); U = np.ascontiguousarray(u.reshape(-1, 2)[L])
        if me.name in PLANTES: U = np.stack([PLANTES[me.name][k][L] / 65535 for k in ("jour", "nuit")], 1)
        C = np.zeros((len(L), 2), "f4")
        if me.color_attributes: c = np.empty(len(me.loops) * 4, "f4"); me.color_attributes[0].data.foreach_get("color", c); C = c.reshape(-1, 4)[L][:, :2]
        a, b = P.min(0), P.max(0); e = np.maximum(b - a, 1e-6)
        T = np.concatenate([np.round((P - a) / e * 65535).astype("u2").view("u1").reshape(-1, 6), np.round(C * 255).astype("u1"), np.round(np.clip(U, 0, 1) * 65535).astype("u2").view("u1").reshape(-1, 4), np.round(N_ * 127).astype("i1").view("u1"), np.zeros((len(L), 1), "u1")], 1)
        S_, I = np.unique(T.view("V16").ravel(), return_inverse=True); ordre = np.full(len(S_), -1); k = 0; J = I.ravel(); prem = np.unique(J, return_index=True)[1]; rang = np.empty(len(S_), "i8"); rang[np.argsort(prem)] = np.arange(len(S_)); J = rang[J]; S_ = S_[np.argsort(prem)]
        t = "u4" if len(S_) > 65535 else "u2"; v = np.frombuffer(S_.tobytes(), "u1").reshape(-1, 16); d = J.astype(t).tobytes(); d += b"\0" * (-len(d) % 4)
        parts.append(dict(nom=nom, n=len(S_), i=len(J), o=len(corps), t=t, min=[round(float(x), 4) for x in a], ech=[round(float(x), 6) for x in e])); corps += v.tobytes() + d
    j = json.dumps(parts, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); open(chemin, "wb").write(gzip.compress(struct.pack("<I", len(j)) + j + corps, 9)); return [(p["nom"], p["n"], p["i"] // 3) for p in parts]


def sol(objs, Z):
    """Grille de 10 cm : 1 quand un adulte peut se tenir là."""
    x0, y0, x1, y1 = Z["marche"]; p = .1; nx, ny = round((x1 - x0) / p), round((y1 - y0) / p); G = np.zeros((ny, nx), "u1"); M = G.copy(); import cv2
    for nom, me in objs:
        if mat0(me).startswith(("eau", "c_eau")) or leurre(me): continue
        P = np.empty(len(me.vertices) * 3, "f4"); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3)
        me.calc_loop_triangles(); T = np.empty(len(me.loop_triangles) * 3, "i4"); me.loop_triangles.foreach_get("vertices", T); T = P[T.reshape(-1, 3)]; T = T[T[..., 2].min(1) < .9] if feuille(me) else T; en = lambda q: ((q - (x0, y0)) / p - .5).round().astype("i4"); bas, haut = T[..., 2].min(1), T[..., 2].max(1)
        for t in T[(haut > .12) & (bas < 1.9)]:
            if t[:, 2].min() >= .12 and t[:, 2].max() <= 1.9: cv2.fillPoly(G, [en(t[:, :2])], 1); cv2.polylines(G, [en(t[:, :2])], True, 1); continue
            for z in (.3, .7, 1.1, 1.5, 1.85):
                q = [a[:2] + (b[:2] - a[:2]) * (z - a[2]) / (b[2] - a[2]) for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])) if (a[2] - z) * (b[2] - z) < 0]
                if len(q) == 2: cv2.line(G, *map(tuple, en(np.array(q)).tolist()), 1)
        if verre(me) or voile(me): continue
        for t in T[(haut > 1.90) & (bas < 1.90)]:
            q = [a[:2] + (b[:2] - a[:2]) * (1.90 - a[2]) / (b[2] - a[2]) for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])) if (a[2] - 1.90) * (b[2] - 1.90) < 0]
            if len(q) == 2: cv2.line(M, *map(tuple, en(np.array(q)).tolist()), 1)
    for a, b, c, d in Z.get("vides", ()): G[max(0, round((b - y0) / p)):round((d - y0) / p), max(0, round((a - x0) / p)):round((c - x0) / p)] = 1
    G = cv2.dilate(G, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))); return dict(x=x0, y=y0, pas=p, nx=nx, ny=ny, lignes=["".join("1" if v else "0" for v in l) for l in G], murs=["".join("1" if v else "0" for v in l) for l in cv2.dilate(M, np.ones((3, 3), "u1"))])


if __name__ == "__main__":
    A = sys.argv[sys.argv.index("--") + 1:]; zone, taille, ech, dossier = A[0], int(A[1]), int(A[2]), A[3]; T0 = time.time(); dit = lambda *x: print(f"[{round(time.time() - T0)} s]", *x, flush=True)
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; D = collection("decor", S.collection); Z = zones.ZONES[zone]; Z["construire"]()
    rendu.regler(False); objs = realiser(Z.get("budget", {}), Z.get("defaut", 900)); dit("formes", len(objs), sum(tri(m) for _, m in objs))
    percer(objs, Z.get("portes", ())); objs = [(n, m) for n, m in objs if len(m.polygons)]; g = sol(objs, Z); json.dump(g, open(f"{dossier}/{zone}.json", "w"), separators=(",", ":"))
    if len(A) > 4 and A[4] == "sol": print("\n".join(l[::1].replace("0", ".").replace("1", "#") for l in g["lignes"][::-2])); sys.exit()
    lampes = [o for o in D.all_objects if o.type == "LIGHT"]
    objs = nettoyer(objs, Z["yeux"]); dit("visibles", len(objs), sum(tri(m) for _, m in objs)); FINAL = bpy.data.collections.new("final"); S.collection.children.link(FINAL)
    # l'ancien décor disparaît, ses lampes restent
    for o in lampes: S.collection.objects.link(o) if o.name not in S.collection.objects else None
    bpy.context.view_layer.layer_collection.children["decor"].exclude = True
    for n, m in objs:
        if leurre(m): S.collection.objects.link(bpy.data.objects.new("leurre", m))
    V = [(n, m) for n, m in objs if verre(m)]; W = [(n, m) for n, m in objs if feuille(m)]; R = [(n, m) for n, m in objs if not verre(m) and not leurre(m) and not feuille(m)]; lots = {}
    for n, m in R: lots.setdefault(Z["atlas"](n, m), []).append((n, m))
    C = S.cycles; S.render.engine = "CYCLES"; C.device = "CPU"; C.samples = ech; C.use_adaptive_sampling = True; C.adaptive_threshold = .03; C.max_bounces = 7; C.diffuse_bounces = 5; C.transparent_max_bounces = 16; C.sample_clamp_indirect = 4; C.caustics_reflective = C.caustics_refractive = False; C.use_light_tree = True
    B = S.render.bake; B.margin = max(4, taille // 256); B.use_clear = True
    tout, faits = [], []
    if V: o = assembler("verre", V); tout.append(("verre", o.data, np.ones(len(o.data.polygons), bool)))
    FE = None
    if W:
        FE = assembler("feuille", W); dit("feuilles", tri(FE.data)); PLANTES[FE.data.name] = dict(jour=np.zeros(len(FE.data.loops)), nuit=np.zeros(len(FE.data.loops))); tout.append(("feuille", FE.data, np.ones(len(FE.data.polygons), bool)))
        for i, s in enumerate(FE.material_slots):
            if not s.material.name.startswith("feuille_"): FE.data.materials[i] = moyenne(s.material)
    for k in sorted(lots):
        o = assembler("lot" + k, lots[k]); deplier(o, 1.6 / taille); im = bpy.data.images.new("lumiere" + k, taille, taille, float_buffer=True); preparer_matieres(o, im); faits.append((k, o, im)); dit("déplié", k, tri(o.data))
    # voilages à part : le site les rend un peu transparents
    for k, o, im in faits:
        noms = [s.material.name for s in o.material_slots]; idx = np.empty(len(o.data.polygons), "i4"); o.data.polygons.foreach_get("material_index", idx); est = np.array([any(n.startswith(x) for x in VOILES) for n in noms]); tout += [(k, o.data, ~est[idx]), ("voile" + k, o.data, est[idx])]
    dit("formes écrites", ecrire(tout, f"{dossier}/{zone}.bin"), os.path.getsize(f"{dossier}/{zone}.bin") >> 10, "Ko")
    for moment in Z.get("moments", ("jour", "nuit")):
        nuit = moment == "nuit"; rendu.regler(nuit); zones.monde(Z, nuit)
        if FE: cuire_feuilles(FE, Z.get("expo", (.35, -.4))[nuit], moment); ecrire(tout, f"{dossier}/{zone}.bin"); dit("cuit feuilles", moment)
        for k, o, im in faits:
            bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; cuire(o, im, f"{dossier}/{zone}-{k}-{moment}.png", Z.get("expo", (.35, -.4))[nuit], dossier); dit("cuit", k, moment)
