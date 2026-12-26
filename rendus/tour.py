"""Tour conceptuelle de 40 étages, rendue seule sur fond transparent : python tour.py -- moment largeur échantillons sortie.exr
La ville, la mer et le ciel sont de vraies photos (Poly Haven, CC0), ajoutées ensuite par fond.py avec le même point de vue."""
import sys, os, math, time, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
import base
from base import *

ETAGES, HAUT, SOCLE = 40, 3.6, 10.0
NB = 76                                     # travées de vitrage par étage
VUE = dict(oeil=6.0, dist=425.0, champ=48.0, u0=.4765, tour_u=.4555, horizon=.80, ratio=1.6)


def plan(a, b, n=2.7, pas=NB, dephase=0.0):
    """Rectangle aux angles très arrondis, découpé en parts égales."""
    P = [(a * math.copysign(abs(math.cos(t)) ** (2 / n), math.cos(t)), b * math.copysign(abs(math.sin(t)) ** (2 / n), math.sin(t))) for t in (2 * math.pi * i / 4000 for i in range(4000))]
    L = [0.0]
    for i in range(4000): p, q = P[i], P[(i + 1) % 4000]; L.append(L[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
    out, k = [], 0
    for i in range(pas):
        c = L[-1] * ((i + dephase) / pas % 1)
        while L[k + 1] < c: k += 1
        if L[k] > c: k = 0
        while L[k + 1] < c: k += 1
        f = (c - L[k]) / max(1e-9, L[k + 1] - L[k]); p, q = P[k % 4000], P[(k + 1) % 4000]; out.append((p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f))
    return out


def normales(c):
    n = len(c); r = []
    for i in range(n): p, q = c[i - 1], c[(i + 1) % n]; d = math.hypot(q[0] - p[0], q[1] - p[1]); r.append(((q[1] - p[1]) / d, -(q[0] - p[0]) / d))
    return r


class Lot:
    """Réunit beaucoup de petites formes de même matière en un seul objet."""
    def __init__(s): s.v, s.f = [], []
    def face(s, *p): k = len(s.v); s.v += p; s.f.append(tuple(range(k, k + len(p))))
    def boite(s, p, u, w, h):  # base p, demi-vecteurs horizontaux u et w, hauteur h
        c = [(p[0] + a * u[0] + b * w[0], p[1] + a * u[1] + b * w[1]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; k = len(s.v)
        s.v += [(x, y, p[2]) for x, y in c] + [(x, y, p[2] + h) for x, y in c]
        s.f += [(k + 3, k + 2, k + 1, k), (k + 4, k + 5, k + 6, k + 7)] + [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for i in range(4)]
    def galette(s, c, z0, z1):
        n, k = len(c), len(s.v); s.v += [(x, y, z0) for x, y in c] + [(x, y, z1) for x, y in c]
        s.f += [tuple(range(k + n - 1, k - 1, -1)), tuple(range(k + n, k + 2 * n))] + [(k + i, k + (i + 1) % n, k + n + (i + 1) % n, k + n + i) for i in range(n)]
    def bande(s, c, z0, z1):
        n, k = len(c), len(s.v); s.v += [(x, y, z0) for x, y in c] + [(x, y, z1) for x, y in c]; s.f += [(k + i, k + (i + 1) % n, k + n + (i + 1) % n, k + n + i) for i in range(n)]
    def fin(s, nom, mat, lisse=False): return maille(nom, s.v, s.f, mat, lisse=lisse) if s.f else None


def emission(nom, couleur, force):
    s = N(nom); e = s.n("Emission", {0: rgb(couleur), 1: force}); s.t.links.new(e.outputs[0], s.sortie.inputs[0]); return s.m


def verre_tour():
    s = N("verre_tour"); co = s.n("TexCoord").outputs["Object"]
    b = s.n("Bump", {"Height": s.n("TexNoise", {"Vector": co, "Scale": .55, "Detail": 2.0}).outputs[0], "Strength": .10, "Distance": .02}).outputs[0]
    t = s.n("BsdfTransparent", {0: (.60, .68, .70, 1)}).outputs[0]; g = s.n("BsdfAnisotropic", {"Color": (.93, .97, 1, 1), "Roughness": .012, "Normal": b}).outputs[0]
    f = s.math("ADD", s.math("MULTIPLY", s.n("Fresnel", {"IOR": 1.55}).outputs[0], .95), .17)
    s.t.links.new(s.n("MixShader", {0: f, 1: t, 2: g}).outputs[0], s.sortie.inputs[0]); return s.m


def construire(moment):
    r = random.Random(12); soir = moment == "soir"
    verre = verre_tour(); garde = vitre("garde", (.86, .92, .91, 1), .9, .05)
    dalle = uni("dalle", "#ece7dc", .42); laiton = uni("laiton", "#c79f5c", .24, 1.0); bronze = uni("bronze", "#3a3027", .38, .85)
    mur = uni("mur_int", "#d8cdbb", .7); sol = uni("sol_int", "#8f7a62", .35); noyau = uni("noyau", "#a38c70", .5); voile = voilage("rideau_t", "#f6efe2", .8)
    k = .55 if soir else 1.0
    lum = [emission(f"piece{i}", c, f * k) for i, (c, f) in enumerate((("#ffd2a0", 7.5), ("#ffc284", 4.6), ("#ffdcb4", 11.0), ("#ffe9d0", 2.2)))]
    trait = emission("trait", "#ffc98c", (2.2 if soir else 5.5))
    c0 = plan(18.6, 13.6); nm = normales(c0); L = {x: Lot() for x in ("verre", "dalle", "laiton", "bronze", "mur", "sol", "noyau", "voile", "garde", "trait", "p0", "p1", "p2", "p3")}
    # angle de chaque travée, pour faire onduler les balcons d'un étage à l'autre
    ang = [math.atan2(y / 13.6, x / 18.6) for x, y in c0]
    def debord(i, j): t = j / ETAGES; return 1.10 + 1.45 * (.5 + .5 * math.sin(2 * ang[i] + 3.3 * t * math.pi * .62 + .6)) ** 1.6
    noy = plan(7.5, 5.2, 4)
    for j in range(ETAGES + 1):
        z = SOCLE + j * HAUT; ext = [(x + nx * debord(i, j), y + ny * debord(i, j)) for i, ((x, y), (nx, ny)) in enumerate(zip(c0, nm))]
        L["dalle"].galette(ext, z - .30, z)
        L["laiton"].bande([(x + nx * .012, y + ny * .012) for (x, y), (nx, ny) in zip(ext, nm)], z - .30, z - .245)
        if j < ETAGES:
            ret = [(x - nx * .16, y - ny * .16) for (x, y), (nx, ny) in zip(ext, nm)]; L["garde"].bande(ret, z + .02, z + 1.08); L["bronze"].bande(ret, z + 1.08, z + 1.13)
            L["sol"].galette([(x * .995, y * .995) for x, y in c0], z + .005, z + .03)
        # filet de lumière sous le nez de dalle
        if j: n2 = [(x - nx * .30, y - ny * .30) for (x, y), (nx, ny) in zip(ext, nm)]; n3 = [(x - nx * .335, y - ny * .335) for (x, y), (nx, ny) in zip(ext, nm)]
        if j:
            for i in range(NB): q = (i + 1) % NB; L["trait"].face((*n3[i], z - .304), (*n3[q], z - .304), (*n2[q], z - .304), (*n2[i], z - .304))
        if j == ETAGES: break
        h = HAUT - .30
        L["noyau"].bande(noy, z, z + h)
        coupes, i = [], r.randrange(3)
        while i < NB: coupes.append(i); i += r.choice((4, 5, 5, 6, 7))
        for a, i in enumerate(coupes):
            q = coupes[(a + 1) % len(coupes)]; fin = q if q > i else q + NB; (x, y), (u, w) = c0[i], (noy[round(i)][0], noy[round(i)][1])
            L["mur"].face((x * .985, y * .985, z), (u, w, z), (u, w, z + h), (x * .985, y * .985, z + h))
            etat = r.random(); allume = etat < (.50 if soir else .68)
            if allume:
                g = "p" + str(r.choices((0, 1, 2, 3), (4, 4, 1.4, 2))[0])
                for b in range(i, fin):
                    p, s2 = c0[b % NB], c0[(b + 1) % NB]
                    if (b - i) % 2 == 0: L[g].face(*[(px * f, py * f, z + h - .03) for (px, py), f in ((p, .80), (s2, .80), (s2, .72), (p, .72))])
                if r.random() < .5:  # lampadaire ou suspension près de la vitre
                    b = r.randrange(i, fin) % NB; px, py = c0[b]; L["p2"].boite((px * .88, py * .88, z + r.choice((1.3, 1.9))), (.16, 0), (0, .16), .30)
            for b in range(i, fin):
                if r.random() < (.16 if allume else .42):
                    p, s2 = c0[b % NB], c0[(b + 1) % NB]; L["voile"].face((p[0] * .985, p[1] * .985, z + .03), (s2[0] * .985, s2[1] * .985, z + .03), (s2[0] * .985, s2[1] * .985, z + h - .02), (p[0] * .985, p[1] * .985, z + h - .02))
            # quelques meubles : masses sombres qui donnent la profondeur
            for _ in range(2): b = r.randrange(i, fin) % NB; f = r.uniform(.70, .90); L["sol" if r.random() < .5 else "bronze"].boite((c0[b][0] * f, c0[b][1] * f, z + .03), (r.uniform(.4, 1.1), 0), (0, r.uniform(.3, .6)), r.uniform(.45, .9))
        for i in range(NB):
            q = (i + 1) % NB; (x, y), (u, w), (nx, ny) = c0[i], c0[q], nm[i]; e = [r.gauss(0, .0035) for _ in range(3)]
            L["verre"].face((x + nx * e[0], y + ny * e[0], z), (u + nx * e[1], w + ny * e[1], z), (u + nx * (e[1] + e[2]), w + ny * (e[1] + e[2]), z + h), (x + nx * (e[0] + e[2]), y + ny * (e[0] + e[2]), z + h))
            L["bronze"].boite((x, y, z), (nx * .07, ny * .07), (-ny * .028, nx * .028), h)
    # deux nervures dorées qui montent sur toute la hauteur
    for i in (57 - 7, 57 + 7, 19):
        for d in (-.55, 0, .55):
            (x, y), (nx, ny) = c0[i], nm[i]; e = 2.72; L["laiton"].boite((x + nx * e - ny * d, y + ny * e + nx * d, SOCLE), (nx * .28, ny * .28), (-ny * .06, nx * .06), ETAGES * HAUT + 5.2)
    z = SOCLE + ETAGES * HAUT  # couronnement : salon vitré, bassin, ombrière dorée
    c1 = plan(12.5, 8.6); L["verre"].bande(c1, z, z + 4.4); L["noyau"].bande(noy, z, z + 6.6); L["noyau"].galette(noy, z + 6.6, z + 6.9); L["p0"].galette([(x * .8, y * .8) for x, y in c1], z + 4.25, z + 4.30)
    c2 = plan(17.6, 12.6); L["dalle"].galette(c2, z + 4.45, z + 4.85); L["laiton"].bande([(x * 1.002, y * 1.002) for x, y in c2], z + 4.45, z + 4.62); L["trait"].bande([(x * .97, y * .97) for x, y in c2], z + 4.40, z + 4.44)
    for i in range(0, NB, 4): x, y = c2[i]; L["laiton"].boite((x * .96, y * .96, z), (.09, 0), (0, .09), 4.5)
    L["garde"].bande([(x * 1.06, y * 1.06) for x, y in c0], z, z + 1.25)
    # socle : hall de double hauteur, auvent, terrasse
    c3 = plan(17.2, 12.4); L["verre"].bande(c3, .4, SOCLE - .3)
    for i in range(0, NB, 2): (x, y) = c3[i]; L["laiton"].boite((x * 1.01, y * 1.01, .4), (.10, 0), (0, .10), SOCLE - .7)
    L["noyau"].bande(noy, 0, SOCLE); L["p2"].galette([(x * .85, y * .85) for x, y in c3], SOCLE - .42, SOCLE - .38); L["sol"].galette([(x * 1.0, y * 1.0) for x, y in c3], .3, .4)
    L["dalle"].galette(plan(34, 22, 5), 0, .35); L["dalle"].galette(plan(24.5, 17.5, 3), 5.0, 5.35); L["trait"].bande(plan(24.2, 17.2, 3), 4.94, 5.0)
    M = dict(verre=verre, dalle=dalle, laiton=laiton, bronze=bronze, mur=mur, sol=sol, noyau=noyau, voile=voile, garde=garde, trait=trait, p0=lum[0], p1=lum[1], p2=lum[2], p3=lum[3])
    for x, l in L.items(): l.fin(x, M[x])


def monde(fichier, force, teinte=(1, 1, 1, 1)):
    import rendu; rendu.ciel(fichier, force, 90 - 360 * VUE["u0"], teinte)


def viser(larg):
    """Caméra horizontale (verticales droites) ; l'horizon est placé par décalage de l'objectif."""
    import rendu; v = VUE; f = 18 / math.tan(math.radians(v["champ"] / 2)); c = rendu.camera((0, 0, v["oeil"]), (0, 1, v["oeil"]), f, droite=False)
    c.data.shift_y = (v["horizon"] - .5) / v["ratio"]; c.data.clip_end = 20000; S = bpy.context.scene; S.render.resolution_x = larg; S.render.resolution_y = round(larg / v["ratio"])


if __name__ == "__main__":
    A = sys.argv[sys.argv.index("--") + 1:]; moment, larg, ech, sortie = A[0], int(A[1]), int(A[2]), A[3]
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; collection("tour", S.collection); construire(moment)
    az = -2 * math.pi * (VUE["tour_u"] - VUE["u0"]); X, Y = -math.sin(az) * VUE["dist"], math.cos(az) * VUE["dist"]
    e = bpy.data.objects.new("axe", None); S.collection.objects.link(e); e.location = (X, Y, 0); e.rotation_euler[2] = az + math.radians(28)
    for o in list(COURANTE[0].objects):
        if o is not e: o.parent = e
    # mer invisible à l'image, mais présente dans les reflets des vitres
    m = bloc(-4000, -4000, -.6, 4000, Y - 25, -.1, uni("eau_r", "#16262f" if moment == "nuit" else "#3a3b40", .12), 0); m.visible_camera = False; m.visible_diffuse = False
    monde(*{"nuit": ("tour_nuit.hdr", 1.0), "soir": ("tour_soir.hdr", 1.0)}[moment]); viser(larg)
    R = S.render; C = S.cycles; R.engine = "CYCLES"; C.device = "CPU"; C.samples = ech; C.use_adaptive_sampling = True; C.adaptive_threshold = .02; C.use_denoising = True; C.denoiser = "OPENIMAGEDENOISE"; C.denoising_prefilter = "ACCURATE"
    C.max_bounces = 8; C.diffuse_bounces = 3; C.glossy_bounces = 4; C.transparent_max_bounces = 20; C.sample_clamp_indirect = 8; C.caustics_reflective = C.caustics_refractive = False; C.use_light_tree = True
    R.film_transparent = True; R.image_settings.file_format = "OPEN_EXR"; R.image_settings.color_mode = "RGBA"; R.image_settings.color_depth = "16"; R.filepath = sortie
    fpx = .5 / math.tan(math.radians(VUE["champ"] / 2)); cx = .5 + math.tan(-az) * fpx; R.use_border = True; R.border_min_x, R.border_max_x = cx - 29 / 425 * fpx, cx + 29 / 425 * fpx
    base_y = 1 - VUE["horizon"]; R.border_min_y = base_y - .02; R.border_max_y = min(1, base_y + 174 / 415 * fpx * VUE["ratio"])
    t = time.time(); bpy.ops.render.render(write_still=True); print("RENDU", moment, round(time.time() - t), "s", flush=True)
    import numpy as np  # copie lisible par fond.py
    im = bpy.data.images.load(sortie); w, h = im.size; a = np.empty(w * h * 4, "f4"); im.pixels.foreach_get(a); np.save(sortie[:-4] + ".npy", a.reshape(h, w, 4)[::-1])
