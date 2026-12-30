"""Outils communs : matières, formes, meubles importés, lampes. Unités en mètres ; x à droite, y vers le fond, z en haut."""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix, noise

ACTIFS = os.environ.get("DUC_ACTIFS", os.path.join(os.path.dirname(__file__), "actifs"))
ARDOISE, OR, IVOIRE, BRUN, NUIT = "#536574", "#D6B36A", "#F2E5C2", "#3D3024", "#0F172A"
_mat, _img, _modeles = {}, {}, {}
COURANTE = [None]


def rgb(h, k=1.0):
    h = h.lstrip("#")
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(k * (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in v) + (1,)


def collection(nom, parent=None):
    c = bpy.data.collections.new(nom)
    if parent: parent.children.link(c)
    COURANTE[0] = c
    return c


def pose(o):
    COURANTE[0].objects.link(o)
    return o


# Matières ---------------------------------------------------------------------------------------------------
def _image(tex, quoi):
    k = f"t_{tex}/{quoi}.jpg"
    if k not in _img:
        p = os.path.join(ACTIFS, k)
        im = bpy.data.images.load(p) if os.path.exists(p) else None
        if im and quoi != "col": im.colorspace_settings.name = "Non-Color"
        _img[k] = im
    return _img[k]


def _moyenne(im):
    import numpy as np
    c = im.copy(); c.scale(32, 32)
    a = np.array(c.pixels[:]).reshape(-1, 4)[:, :3].mean()
    bpy.data.images.remove(c)
    a = float(a)
    return a / 12.92 if a <= 0.04045 else ((a + 0.055) / 1.055) ** 2.4


class N:
    """Petit assistant pour écrire un nœud par ligne."""
    def __init__(s, nom):
        s.m = bpy.data.materials.new(nom); s.m.use_nodes = True
        s.t = s.m.node_tree; s.b = s.t.nodes["Principled BSDF"]; s.sortie = s.t.nodes["Material Output"]

    def n(s, genre, entrees=None, **attr):
        x = s.t.nodes.new("ShaderNode" + genre)
        for k, v in attr.items(): setattr(x, k, v)
        for k, v in (entrees or {}).items():
            e = x.inputs[k]
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, e)
            else: e.default_value = v
        return x

    def math(s, op, a, b=0.0): return s.n("Math", {0: a, 1: b}, operation=op).outputs[0]

    def mix(s, f, a, b, mode="MIX"):
        x = s.t.nodes.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = mode
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[2]

    def met(s, **e):
        for k, v in e.items():
            k = k.replace("_", " ")
            k = {"Metal": "Metallic", "Coat": "Coat Weight", "Coat Rough": "Coat Roughness", "Sheen": "Sheen Weight", "Sub": "Subsurface Weight"}.get(k, k)
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, s.b.inputs[k])
            else: s.b.inputs[k].default_value = v
        return s.m


def uni(nom, couleur, rug=0.5, metal=0.0, k=1.0, **plus):
    """Matière unie, avec un grain très léger pour éviter l'aspect plastique."""
    if nom in _mat: return _mat[nom]
    s = N(nom); co = s.n("TexCoord").outputs["Object"]
    b = s.n("TexNoise", {"Vector": co, "Scale": 3.0, "Detail": 6.0}).outputs[0]
    r = s.math("ADD", s.math("MULTIPLY", b, 0.12), rug - 0.06)
    _mat[nom] = s.met(Base_Color=rgb(couleur, k), Roughness=r, Metal=metal, **plus)
    return _mat[nom]


def peinture(nom, couleur, k=1.0):
    if nom in _mat: return _mat[nom]
    s = N(nom); co = s.n("TexCoord").outputs["Object"]
    g = s.n("TexNoise", {"Vector": co, "Scale": 260.0, "Detail": 3.0}).outputs[0]
    v = s.n("TexNoise", {"Vector": co, "Scale": 1.3, "Detail": 4.0}).outputs[0]
    c = rgb(couleur, k)
    col = s.mix(s.math("MULTIPLY", v, 0.10), c, tuple(x * 0.82 for x in c[:3]) + (1,))
    bump = s.n("Bump", {"Height": g, "Strength": 0.12, "Distance": 0.0008}).outputs[0]
    _mat[nom] = s.met(Base_Color=col, Roughness=0.62, Normal=bump)
    return _mat[nom]


def photo(nom, tex, taille=1.0, teinte=None, relief=1.0, rug=1.0, tourne=(0, 0, 0), contraste=1.0, sat=1.0, val=1.0, uv=False, **plus):
    """Matière photographiée (Poly Haven, CC0), projetée en mètres. `teinte` recolore en gardant le grain."""
    if nom in _mat: return _mat[nom]
    s = N(nom); co = s.n("TexCoord").outputs["UV" if uv else "Object"]
    mp = s.n("Mapping", {"Vector": co, "Scale": (1 / taille,) * 3, "Rotation": tourne}).outputs[0]
    def im(q):
        i = _image(tex, q)
        return s.n("TexImage", {"Vector": mp}, image=i, projection="FLAT" if uv else "BOX", projection_blend=0.0 if uv else 0.15).outputs[0] if i else None
    c = im("col")
    if teinte:
        gris = s.n("RGBToBW", {"Color": c}).outputs[0]
        rel = s.math("POWER", s.math("DIVIDE", gris, _moyenne(_image(tex, "col"))), contraste)
        comb = s.n("CombineColor", {0: rel, 1: rel, 2: rel}).outputs[0]
        c = s.mix(1.0, comb, rgb(teinte), "MULTIPLY")
    elif sat != 1 or val != 1:
        c = s.n("HueSaturation", {"Color": c, "Saturation": sat, "Value": val}).outputs[0]
    e = {"Base_Color": c}
    r = im("rough")
    if r: e["Roughness"] = s.n("Clamp", {0: s.math("MULTIPLY", r, rug)}).outputs[0]
    d = im("disp")
    if d and relief: e["Normal"] = s.n("Bump", {"Height": d, "Strength": min(1.0, relief), "Distance": 0.012 * taille * max(1.0, relief)}).outputs[0]
    e.update(plus)
    _mat[nom] = s.met(**e)
    return _mat[nom]


def marbre(nom, fond, veine, carreau=None, joint="#b9b3a6", rug=0.08, dens=1.0, axes=(0, 1), force=0.55, decale=0.0):
    """Grès cérame aspect marbre ; `carreau` = (largeur, longueur) en mètres, `axes` = plan de pose."""
    if nom in _mat: return _mat[nom]
    s = N(nom); co = s.n("TexCoord").outputs["Object"]; sep = s.n("SeparateXYZ", {0: co}).outputs
    pos, joints = co, None
    if carreau:
        u = s.math("DIVIDE", sep[axes[0]], carreau[0]); v = s.math("DIVIDE", sep[axes[1]], carreau[1])
        iv = s.math("FLOOR", v)
        if decale: u = s.math("ADD", u, s.math("MULTIPLY", iv, decale))
        iu = s.math("FLOOR", u)
        fu, fv = s.math("SUBTRACT", u, iu), s.math("SUBTRACT", v, iv)
        du = s.math("MULTIPLY", s.math("MINIMUM", fu, s.math("SUBTRACT", 1.0, fu)), carreau[0])
        dv = s.math("MULTIPLY", s.math("MINIMUM", fv, s.math("SUBTRACT", 1.0, fv)), carreau[1])
        joints = s.math("MINIMUM", du, dv)
        ident = s.n("CombineXYZ", {0: iu, 1: iv, 2: 0.0}).outputs[0]
        h = s.n("TexWhiteNoise", {"Vector": ident}).outputs[1]
        pos = s.n("VectorMath", {0: co, 1: s.n("VectorMath", {0: h, 1: (17.0, 23.0, 31.0)}, operation="MULTIPLY").outputs[0]}, operation="ADD").outputs[0]
    dis = s.n("TexNoise", {"Vector": pos, "Scale": 1.1 * dens, "Detail": 7.0, "Roughness": 0.6}).outputs[1]
    pd = s.n("VectorMath", {0: pos, 1: s.n("VectorMath", {0: dis, 1: (1.5,) * 3}, operation="MULTIPLY").outputs[0]}, operation="ADD").outputs[0]
    def veines(ech, larg):
        w = s.n("TexNoise", {"Vector": pd, "Scale": ech * dens, "Detail": 5.0, "Roughness": 0.5}).outputs[0]
        a = s.math("ABSOLUTE", s.math("SUBTRACT", w, 0.5))
        return s.math("POWER", s.math("SUBTRACT", 1.0, s.math("MINIMUM", s.math("DIVIDE", a, larg), 1.0)), 2.2)
    grandes, fines = veines(0.9, 0.035), veines(2.6, 0.018)
    nuage = s.n("TexNoise", {"Vector": pos, "Scale": 1.7 * dens, "Detail": 8.0}).outputs[0]
    f = s.math("MULTIPLY", s.math("ADD", s.math("ADD", grandes, s.math("MULTIPLY", fines, 0.45)), s.math("MULTIPLY", s.math("SUBTRACT", nuage, 0.42), 0.9)), force)
    col = s.mix(s.n("Clamp", {0: f}).outputs[0], rgb(fond), rgb(veine))
    r = s.math("ADD", rug, s.math("MULTIPLY", nuage, 0.05)); e = {}
    if joints:
        j = s.n("MapRange", {0: joints, 1: 0.0008, 2: 0.0016, 3: 1.0, 4: 0.0}).outputs[0]
        col = s.mix(j, col, rgb(joint)); r = s.math("MAXIMUM", r, s.math("MULTIPLY", j, 0.8))
        haut = s.n("MapRange", {0: joints, 1: 0.0008, 2: 0.0035, 3: 0.0, 4: 1.0}).outputs[0]
        e["Normal"] = s.n("Bump", {"Height": haut, "Strength": 0.35, "Distance": 0.0012}).outputs[0]
    _mat[nom] = s.met(Base_Color=col, Roughness=r, **e)
    return _mat[nom]


def vitre(nom="vitre", teinte=(0.93, 0.96, 0.95, 1), gain=1.0, base=0.02):
    """Vitrage : reflet selon l'angle, laisse passer la lumière sans bruit de calcul."""
    if nom in _mat: return _mat[nom]
    s = N(nom); t = s.n("BsdfTransparent", {0: teinte}).outputs[0]
    g = s.n("BsdfAnisotropic", {"Color": (1, 1, 1, 1), "Roughness": 0.0}).outputs[0]
    f = s.math("ADD", s.math("MULTIPLY", s.n("Fresnel", {"IOR": 1.5}).outputs[0], gain), base)
    s.t.links.new(s.n("MixShader", {0: f, 1: t, 2: g}).outputs[0], s.sortie.inputs[0])
    _mat[nom] = s.m
    return s.m


def voilage(nom="voilage", couleur="#fbf8f1", opacite=0.45):
    if nom in _mat: return _mat[nom]
    s = N(nom); co = s.n("TexCoord").outputs["Object"]
    tr = s.n("BsdfTranslucent", {0: rgb(couleur)}).outputs[0]; di = s.n("BsdfDiffuse", {0: rgb(couleur)}).outputs[0]
    tissu = s.n("MixShader", {0: 0.5, 1: tr, 2: di}).outputs[0]
    f = s.math("ADD", opacite, s.math("MULTIPLY", s.math("SUBTRACT", s.n("TexNoise", {"Vector": co, "Scale": 400.0}).outputs[0], 0.5), 0.3))
    s.t.links.new(s.n("MixShader", {0: f, 1: s.n("BsdfTransparent").outputs[0], 2: tissu}).outputs[0], s.sortie.inputs[0])
    _mat[nom] = s.m
    return s.m


LUEURS = []  # (nœud d'émission, force de jour, force de nuit)
def lueur(nom, couleur, jour, nuit):
    if nom in _mat: return _mat[nom]
    s = N(nom); e = s.n("Emission", {0: rgb(couleur), 1: nuit})
    s.t.links.new(e.outputs[0], s.sortie.inputs[0]); LUEURS.append((e, jour, nuit)); _mat[nom] = s.m
    return s.m


def tableau(nom, fichier):
    if nom in _mat: return _mat[nom]
    s = N(nom); i = s.n("TexImage", {"Vector": s.n("TexCoord").outputs["UV"]}, image=bpy.data.images.load(fichier)).outputs[0]
    _mat[nom] = s.met(Base_Color=i, Roughness=0.7)
    return _mat[nom]


# Formes -----------------------------------------------------------------------------------------------------
def maille(nom, verts, faces, mat, lisse=False, chanfrein=0.0, seg=2, subdiv=0):
    me = bpy.data.meshes.new(nom); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(nom, me); me.materials.append(mat)
    if chanfrein:
        m = o.modifiers.new("b", "BEVEL"); m.width = chanfrein; m.segments = seg; m.limit_method = "ANGLE"; m.harden_normals = True
        lisse = True
    if subdiv: m = o.modifiers.new("s", "SUBSURF"); m.levels = m.render_levels = subdiv
    if lisse: me.shade_smooth()
    return pose(o)


def bloc(x0, y0, z0, x1, y1, z1, mat, ch=0.002, seg=2):
    x0, x1 = sorted((x0, x1)); y0, y1 = sorted((y0, y1)); z0, z1 = sorted((z0, z1))
    v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    return maille("bloc", v, f, mat, chanfrein=min(ch, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3) if ch else 0, seg=seg)


def panneau(x0, y0, z0, x1, y1, z1, mat):
    """Rectangle avec coordonnées d'image (tableaux, écrans). Plan vertical x ou y."""
    if abs(x0 - x1) < 1e-6: v = [(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)]
    else: v = [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)]
    o = maille("panneau", v, [(0, 1, 2, 3)], mat); u = o.data.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): u.data[i].uv = c
    return o


def tour(profil, mat, centre=(0, 0, 0), n=48, subdiv=0):
    """Solide de révolution : profil = [(rayon, hauteur)]."""
    v, f = [], []
    for r, z in profil:
        for i in range(n):
            a = 2 * math.pi * i / n; v.append((centre[0] + r * math.cos(a), centre[1] + r * math.sin(a), centre[2] + z))
    for j in range(len(profil) - 1):
        for i in range(n): k = (i + 1) % n; f.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i))
    f.append(tuple(range(n))[::-1]); f.append(tuple((len(profil) - 1) * n + i for i in range(n)))
    o = maille("tour", v, f, mat, lisse=True, subdiv=subdiv); o.data.set_sharp_from_angle(angle=math.radians(50))
    return o


def cylindre(p, q, r, mat, n=32):
    p, q = Vector(p), Vector(q); d = q - p; rot = d.to_track_quat("Z", "Y")
    c = min(0.0015, r / 4); h = d.length; v, f = [], []
    for rr, z in ((r - c, 0), (r, c), (r, h - c), (r - c, h)):
        for i in range(n): a = 2 * math.pi * i / n; v.append(tuple(p + rot @ Vector((rr * math.cos(a), rr * math.sin(a), z))))
    for j in range(3):
        for i in range(n): k = (i + 1) % n; f.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i))
    f += [tuple(range(n))[::-1], tuple(3 * n + i for i in range(n))]
    o = maille("cyl", v, f, mat, lisse=True); o.data.set_sharp_from_angle(angle=math.radians(35))
    return o


def tuyau(points, r, mat, ferme=False, res=10):
    c = bpy.data.curves.new("tuyau", "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 5; c.use_fill_caps = True; c.resolution_u = res
    s = c.splines.new("NURBS" if len(points) > 2 else "POLY"); s.points.add(len(points) - 1)
    for a, b in zip(s.points, points): a.co = (*b, 1)
    if len(points) > 2: s.order_u = 3; s.use_endpoint_u = not ferme
    s.use_cyclic_u = ferme; c.materials.append(mat)
    return pose(bpy.data.objects.new("tuyau", c))


def coussin(x0, y0, z0, x1, y1, z1, mat, rayon=0.05, bombe=0.03, pli=0.004, graine=0, passepoil=None):
    """Assise ou dossier : boîte arrondie, bombée, avec de légers plis."""
    c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); h = Vector((abs(x1 - x0) / 2, abs(y1 - y0) / 2, abs(z1 - z0) / 2))
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=18, use_grid_fill=True)
    r = min(rayon, *(x * 0.95 for x in h))
    for v in bm.verts:
        # resserre les points vers les bords, où se trouve l'arrondi
        p = Vector([math.copysign(1 - (1 - abs(t)) ** 1.35, t) * k for t, k in zip(v.co, h)])
        q = Vector([max(-(k - r), min(k - r, t)) for t, k in zip(p, h)]); d = p - q
        if d.length > 1e-9: p = q + d.normalized() * r
        a, b, g = (max(0, 1 - (t / k) ** 2) for t, k in zip(p, h))
        p.z += math.copysign(bombe, p.z) * (a * b) ** 0.6 * abs(p.z / h.z); p.x += math.copysign(bombe * 0.5, p.x) * (g * b) ** 0.7 * abs(p.x / h.x) ** 3; p.y += math.copysign(bombe * 0.5, p.y) * (g * a) ** 0.7 * abs(p.y / h.y) ** 3
        e = (p + c) * 5 + Vector((graine * 7.3,) * 3)
        w = noise.noise(e) + 0.5 * noise.noise(e * 2.7)
        v.co = p + c + d.normalized() * w * pli * 2 if d.length > 1e-9 else p + c + Vector((0, 0, w * pli))
    me = bpy.data.meshes.new("coussin"); bm.to_mesh(me); bm.free(); me.materials.append(mat); me.shade_smooth()
    o = bpy.data.objects.new("coussin", me); m = o.modifiers.new("s", "SUBSURF"); m.levels = m.render_levels = 1
    return pose(o)


def rideau(x0, x1, y, z0, z1, mat, plis=9.0, amp=0.045, graine=0, axe="x"):
    """Rideau en plis réguliers, un peu irréguliers vers le bas."""
    n, k = max(60, int(abs(x1 - x0) * 130)), 14; v, f = [], []; alea = random.Random(graine)
    ph = [alea.uniform(0, 6.28) for _ in range(4)]
    for j in range(k + 1):
        t = j / k; z = z1 + (z0 - z1) * t
        for i in range(n + 1):
            u = x0 + (x1 - x0) * i / n; a = u * plis * 6.283 + 0.7 * math.sin(u * 5 + ph[0]) + ph[1]
            d = amp * (0.75 + 0.35 * t) * (math.sin(a) + 0.18 * math.sin(2 * a + ph[2])) + 0.012 * t * math.sin(u * 3 + ph[3]); w = u + 0.25 * amp * math.cos(a) * t
            v.append((w, y + d, z) if axe == "x" else (y + d, w, z))
    for j in range(k):
        for i in range(n): a = j * (n + 1) + i; f.append((a, a + 1, a + n + 2, a + n + 1))
    return maille("rideau", v, f, mat, lisse=True)


def feuillage(points, taille, mat, n, graine=0):
    pass


# Lampes -----------------------------------------------------------------------------------------------------
LAMPES = []  # (lampe, jour, nuit)
CHAUD, NEUTRE = (1.0, 0.73, 0.46), (1.0, 0.86, 0.68)
def _lampe(genre, p, nuit, jour, coul, **a):
    d = bpy.data.lights.new("lampe", genre); d.color = coul; d.energy = nuit
    for k, v in a.items(): setattr(d, k, v)
    o = pose(bpy.data.objects.new("lampe", d)); o.location = p; LAMPES.append((d, jour, nuit))
    return o


def point(p, nuit, jour=0.0, r=0.04, coul=CHAUD): return _lampe("POINT", p, nuit, jour, coul, shadow_soft_size=r)
def surface(p, tx, ty, nuit, jour=0.0, coul=CHAUD, vers=(0, 0, -1)):
    o = _lampe("AREA", p, nuit, jour, coul, shape="RECTANGLE", size=tx, size_y=ty); o.rotation_euler = Vector(vers).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False
    return o
def faisceau(p, nuit, jour=0.0, angle=75, fondu=0.8, vers=(0, 0, -1), coul=CHAUD, r=0.03):
    o = _lampe("SPOT", p, nuit, jour, coul, spot_size=math.radians(angle), spot_blend=fondu, shadow_soft_size=r); o.rotation_euler = Vector(vers).to_track_quat("-Z", "Y").to_euler()
    return o


def spot_encastre(x, y, z, nuit=14, jour=0.0, angle=95):
    """Petit spot de plafond : collerette, verre lumineux, faisceau."""
    tour([(0.030, 0), (0.044, 0), (0.044, -0.004), (0.030, -0.004)], uni("collerette", "#f4f1ea", 0.35), (x, y, z), 32)
    tour([(0.001, -0.002), (0.030, -0.002)], lueur("led", "#ffd9a8", 3.0, 26.0), (x, y, z), 24)
    faisceau((x, y, z - 0.012), nuit, jour, angle)


# Meubles importés (Poly Haven, CC0) ----------------------------------------------------------------------------
def _charger(nom):
    if nom in _modeles: return _modeles[nom]
    with bpy.data.libraries.load(os.path.join(ACTIFS, nom, nom + ".blend")) as (src, dst): dst.objects = src.objects
    obs = [o for o in dst.objects if o and o.type in ("MESH", "CURVE")]
    lods = [o for o in obs if "LOD" in o.name]
    if lods:
        obs = [o for o in obs if "LOD" not in o.name or o.name.rstrip("0123456789.").endswith("LOD") and "LOD0" in o.name]
    _modeles[nom] = obs
    return obs


def actif(nom, x, y, z=0.0, tour_=0.0, ech=1.0, garde=None, recentre=False, sauf=None, mats=None, incl=(0, 0)):
    """Place un modèle ; `garde` choisit des éléments par leur nom, `recentre` les ramène à l'origine."""
    arbre, touffe = nom.startswith("island_tree"), nom.startswith("shrub")
    if arbre: garde = [f"{nom}_LOD0"]  # le fichier contient aussi des rameaux et une ébauche : on ne garde que l'arbre, pied au centre
    cle = f"{nom}|{garde}|{sauf}|{recentre}|{mats and sorted((k, m.name) for k, m in mats.items())}"
    c = bpy.data.collections.get(cle[:60]) if len(cle) < 60 else _modeles.get(cle)
    if not c:
        obs = [o for o in _charger(nom) if (not garde or any(g in o.name for g in garde)) and not (sauf and any(g in o.name for g in sauf))]
        assert obs, (nom, [o.name for o in _charger(nom)])
        c = bpy.data.collections.new(cle[:60]); dec = Vector()
        for o in obs:
            if o.parent and o.parent not in obs: w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
        if recentre:
            P = [o.matrix_basis @ Vector(b) for o in obs for b in o.bound_box]
            dec = Vector(((min(p.x for p in P) + max(p.x for p in P)) / 2, (min(p.y for p in P) + max(p.y for p in P)) / 2, min(p.z for p in P)))
        for o in obs:
            q = o.copy()
            if mats:
                q.data = o.data.copy()
                for i, m in enumerate(q.data.materials):
                    for k, neuf in mats.items():
                        if m and (k == "*" or k in m.name): q.data.materials[i] = neuf
            if arbre: q.location = (0, 0, 0)
            elif touffe: i = len(c.objects); t = max(o.dimensions); q.location = (math.cos(i * 2.4) * i ** .5 * t * .2, math.sin(i * 2.4) * i ** .5 * t * .2, 0); q.rotation_euler = (0, 0, i * 1.7)
            elif recentre: q.location = q.location - dec
            c.objects.link(q)
        _modeles[cle] = c
    e = bpy.data.objects.new(nom, None); e.instance_type = "COLLECTION"; e.instance_collection = c
    e.location = (x, y, z); e.rotation_euler = (math.radians(incl[0]), math.radians(incl[1]), math.radians(tour_)); e.scale = (ech,) * 3 if not isinstance(ech, tuple) else ech
    return pose(e)
