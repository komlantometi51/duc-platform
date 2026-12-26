"""Appartement haut de gamme : salon et cuisine ouverte (x 0 à 12,4), chambre (x -5,4 à -0,2), salle de bain (x -9,2 à -5,6).
Toutes les pièces donnent sur la façade vitrée (y = 0, dehors vers y négatif), devant un balcon.
python penthouse.py -- largeur échantillons vue:jour|nuit ...   (vue « panorama » : image à 360° de la vue)"""
import sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from base import *
import base, rendu, appartement as ap
from appartement import plante, tissu_sim, lit, suspension, plafond_led, plinthe

H = 3.2; ap.H = H; PROF = 7.4; X0, X1 = -9.2, 12.4; AZ = dict(salon=.612, cuisine=.775, chambre=.665, bain=.70, panorama=.695)  # partie de la photo placée face aux vitres
VUES = {  # position, cible, focale, exposition jour, nuit
    "salon": ((8.75, 6.35, 1.38), (3.0, .75, 1.22), 21, .5, -.4),
    "cuisine": ((5.0, 6.3, 1.42), (11.5, 2.3, 1.12), 21, .5, -.4),
    "chambre": ((-4.75, 6.8, 1.40), (-1.95, .4, 1.12), 21, .5, -.4),
    "bain": ((-6.75, 6.5, 1.40), (-7.45, .4, 1.12), 20, .5, -.4),
    "panorama": ((3.72, .40, 1.62), (3.72, -5, 1.62), 20, .05, -.3),
}


OUVERT = [False]  # baie du salon ouverte sur trois panneaux (vue panoramique)


def matieres():
    m = ap.matieres()
    m["sol"] = marbre("sol_lux", "#ece6da", "#b79f7c", (1.2, 1.2), rug=.045, dens=.55, force=.62, joint="#cfc6b6")
    m["calacatta"] = marbre("calacatta", "#f3efe7", "#a08a6b", (1.55, 3.2), axes=(1, 2), rug=.05, dens=.55, force=.85, joint="#d8cfc0")
    m["calacatta_x"] = marbre("calacatta_x", "#f3efe7", "#a08a6b", (1.55, 3.2), axes=(0, 2), rug=.05, dens=.55, force=.85, joint="#d8cfc0")
    m["marbre"] = marbre("marbre_ilot", "#f3efe7", "#a08a6b", None, rug=.05, dens=.8, force=.8)
    m["nero"] = marbre("nero", "#17181a", "#b9a684", None, rug=.06, dens=.8, force=.55)
    m["bronze"] = uni("bronze_l", "#4a3a2a", .30, .9); m["canape"] = boucle("canape_l", "#ebe3d5")
    m["fauteuil"] = photo("fauteuil_l", "velour_velvet", .6, teinte="#4a5c69", relief=.8, Sheen=.9); m["tapis"] = boucle("tapis_l", "#cfc4b1", 90, .006, .35)
    m["cuir"] = photo("cuir_l", "rough_linen", .4, teinte="#b99a72", relief=.7); m["ligne"] = lueur("ligne", "#ffcf96", 2.2, 9.0); m["pont"] = marbre("pont", "#b9ad9b", "#8f8270", (.6, 1.2), rug=.35, dens=1.2, force=.35, joint="#6f675b")
    m["vitrage"] = vitre("vitrage", (.97, .985, .98, 1), .55, .0)
    return m


def boucle(nom, couleur, grain=150, relief=.004, nuage=.22):
    """Laine bouclée unie : petites boucles en relief, couleur à peine irrégulière."""
    if nom in base._mat: return base._mat[nom]
    s = N(nom); co = s.n("TexCoord").outputs["Object"]; v = s.n("TexVoronoi", {"Vector": co, "Scale": grain, "Randomness": 1.0}).outputs[0]; n = s.n("TexNoise", {"Vector": co, "Scale": 5.0, "Detail": 5.0}).outputs[0]
    c = rgb(couleur); col = s.mix(s.n("Clamp", {0: s.math("ADD", s.math("MULTIPLY", v, .55), s.math("MULTIPLY", n, nuage))}).outputs[0], c, tuple(x * .62 for x in c[:3]) + (1,))
    base._mat[nom] = s.met(Base_Color=col, Roughness=.95, Sheen=.35, Normal=s.n("Bump", {"Height": s.math("SUBTRACT", 1.0, v), "Strength": .7, "Distance": relief}).outputs[0]); return base._mat[nom]


def structure(m):
    P = m["mur"]; bloc(X0 - .3, 0, -.35, X1 + .3, PROF + .3, 0, m["sol"], 0); bloc(X0 - .3, PROF, 0, X1 + .3, PROF + .2, H + .3, P, 0)
    bloc(X0 - .3, -.05, H + .13, X1 + .3, PROF + .3, H + .45, m["plafond"], 0); bloc(X1, 0, 0, X1 + .2, PROF, H + .3, P, 0); bloc(X0 - .2, 0, 0, X0, PROF, H + .3, P, 0)
    bloc(-.2, 0, 0, 0, PROF, H + .3, P, 0); bloc(-5.6, 0, 0, -5.4, PROF, H + .3, P, 0)
    # façade : grands vitrages du sol au plafond, montants fins en bronze
    B = m["bronze"]; bloc(X0, -.10, 0, X1, .03, .035, B, .002); bloc(X0, -.10, H - .05, X1, .03, H + .14, B, .002)
    for a, b, n in ((0, X1, 5), (-5.4, -.2, 2), (X0, -5.6, 2)):
        for i in range(n + 1):
            if OUVERT[0] and a == 0 and i in (1, 2): continue
            x = a + (b - a) * i / n; bloc(x - .028, -.10, 0, x + .028, .03, H, B, .003)
        for i in range(n):
            if OUVERT[0] and a == 0 and i < 3: continue
            p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; bloc(p + .02, -.045, .03, q - .02, -.033, H - .04, m["vitrage"], 0)
    # balcon : dalle, garde-corps en verre, main courante en laiton, sous-face lumineuse
    bloc(X0 - 2, -2.5, -.35, X1 + 2, -.10, -.02, m["pont"], .01); bloc(X0 - 2, -2.5, H + .12, X1 + 2, -.05, H + .45, m["plafond"], .01); bloc(X0 - 2, -2.44, H + .10, X1 + 2, -2.41, H + .121, m["ligne"], 0)
    for i in range(14): p = X0 - 2 + i * 1.83; bloc(p + .01, -2.42, -.02, p + 1.82, -2.40, 1.06, m["vitrage"], .002)
    bloc(X0 - 2, -2.435, 1.06, X1 + 2, -2.385, 1.095, m["laiton"], .006)
    for a, b in ((0, X1), (-5.4, -.2), (X0, -5.6)): plafond_led(a, .30, b, PROF, m, .62, .12, 55); bloc(a, .03, H - .0, b, .30, H + .12, m["noir"], 0)
    # clarté du ciel qui entre par les vitres
    for a, b in ((0, X1), (-5.4, -.2), (X0, -5.6)): o = surface(((a + b) / 2, -.16, 1.7), b - a - .3, 2.8, 0, 24 * (b - a), (.86, .93, 1.0), (0, 1, -.15)); o.visible_glossy = False
    for a, b, g in ((.05, .85, 1), (11.55, 12.35, 2), (-5.35, -4.75, 3), (-.85, -.25, 4), (-9.15, -8.75, 5)): rideau(a, b, .17, .01, H + .05, m["voile"], 9, .045, g); rideau(a, a + (b - a) * .55 if g % 2 else b, .25, .01, H + .05, m["lin"], 10, .05, g + 9)


def anneau(x, y, z, r, m, inc=0):
    n = 96; q = [(x + r * math.cos(6.2832 * i / n), y + r * math.sin(6.2832 * i / n), z + inc * math.cos(6.2832 * i / n)) for i in range(n)]
    tuyau(q, .021, m["laiton"], True, 4); tuyau([(a, b, c - .017) for a, b, c in q], .013, m["ligne"], True, 4)
    for i in (0, 32, 64): cylindre(q[i], (x + (q[i][0] - x) * .15, y + (q[i][1] - y) * .15, H + .12), .0018, m["laiton"], 8)
    for i in range(0, n, 24): point((q[i][0], q[i][1], q[i][2] - .06), 9, 1.5, .05)


def canape(x, y0, y1, m, retour=2.6):
    """Canapé d'angle bas aux formes rondes, dos au mur x ; le retour longe le fond de la pièce."""
    T = m["canape"]; bloc(x + .06, y0 + .05, .03, x + 1.0, y1 - .05, .16, m["bronze"], .02); bloc(x + .06, y1 - 1.02, .03, x + retour - .06, y1 - .05, .16, m["bronze"], .02)
    n = 3; l = (y1 - 1.06 - y0) / n
    for i in range(n): coussin(x + .22, y0 + i * l, .15, x + 1.08, y0 + (i + 1) * l - .012, .43, T, .10, .025, .004, i + 1)
    k = (retour - .22) / 2
    for i in range(2): coussin(x + .22 + i * k, y1 - 1.05, .15, x + .21 + (i + 1) * k, y1 - .16, .43, T, .10, .025, .004, i + 5)
    coussin(x, y0 - .02, .12, x + .30, y1, .72, T, .13, .012, .004, 8); coussin(x, y1 - .26, .12, x + retour, y1 + .04, .72, T, .13, .012, .004, 9); coussin(x, y0 - .10, .12, x + 1.04, y0 + .12, .56, T, .10, .012, .004, 10)
    for i in range(n): coussin(x + .24, y0 + i * l + .14, .41, x + .48, y0 + (i + 1) * l - .03, .82, T, .10, .035, .007, 11 + i)
    for i in range(2): coussin(x + .34 + i * k, y1 - .46, .41, x + .30 + (i + 1) * k, y1 - .22, .82, T, .10, .035, .007, 15 + i)
    for y, mt, e, d, a in ((y0 + .42, "fauteuil", .95, .62, 8), (y0 + .86, "velours_or", .82, .70, -6), (y0 + 2.4, "lin_blanc", .92, .62, 6), (y1 - 1.35, "fauteuil", .9, .62, -5)): tissu_sim("coussin_carre", x + d, y, .66, (66, a, 88), m[mt], e)


def fauteuil(x, y, rot, m):
    """Fauteuil club arrondi."""
    a = math.radians(rot); c, s = math.cos(a), math.sin(a); T = m["fauteuil"]; k0 = len(COURANTE[0].objects)
    tour([(.001, .03), (.30, .03), (.30, .06), (.001, .06)], m["laiton"], (0, 0, 0)); coussin(-.33, -.36, .12, .36, .36, .44, T, .13, .03, .004, 21)
    n, v, f = 40, [], []
    for i in range(n + 1):
        t = math.radians(62 + 236 * i / n); ha = .47 + .27 * math.sin(math.pi * i / n) ** .8
        for r, z in ((.40, .08), (.47, .12), (.48, ha - .06), (.45, ha), (.38, ha), (.35, ha - .06), (.34, .12)): v.append((r * math.cos(t), r * math.sin(t), z))
    for i in range(n): f += [(i * 7 + j, i * 7 + (j + 1) % 7, (i + 1) * 7 + (j + 1) % 7, (i + 1) * 7 + j) for j in range(7)]
    f += [tuple(range(7))[::-1], tuple(n * 7 + j for j in range(7))]; maille("dossier", v, f, T, lisse=True, subdiv=2)
    for o in list(COURANTE[0].objects)[k0:]: o.matrix_world = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, "Z") @ o.matrix_world


def table_basse(x, y, r, h, mt, m):
    tour([(.001, h - .035), (r - .02, h - .035), (r, h - .02), (r, h - .008), (r - .01, h), (.001, h)], mt, (x, y, 0), 96); tour([(.001, 0), (r * .48, 0), (r * .48, .012), (r * .30, h * .5), (r * .44, h - .035), (.001, h - .035)], m["laiton"], (x, y, 0), 64)


def salon(m, art):
    # mur de marbre à veines dorées, filets de laiton, étagère rétroéclairée
    bloc(0, .3, 0, .03, PROF, H, m["calacatta"], 0)
    for y in (1.55, 3.10, 4.65, 6.20): bloc(.0, y - .006, 0, .036, y + .006, H, m["laiton"], 0)
    bloc(.03, 1.0, 1.32, .30, 5.6, 1.36, m["noyer"], .003); bloc(.032, 1.05, 1.305, .06, 5.55, 1.318, m["ligne"], 0); surface((.12, 3.3, 1.30), .05, 4.4, 34, 4, vers=(-.35, 0, -1))
    for y, n, e in ((1.35, "ceramic_vase_01", .9), (1.72, "ceramic_vase_03", 1.0), (4.9, "ceramic_vase_04", .8)): actif(n, .17, y, 1.36, 20, e, mats={"*": m["ceramique" if e < 1 else "ardoise"]})
    actif("decorative_book_set_01", .17, 2.35, 1.36, 90, .9); tour([(.001, 0), (.05, 0), (.012, .03), (.012, .10), (.001, .10)], m["laiton"], (.17, 3.2, 1.36)); anneau_deco(.17, 3.2, 1.58, .12, m)
    canape(.16, 1.0, 5.75, m, 3.0); bloc(.95, 1.1, 0, 5.2, 5.0, .018, m["tapis"], .008)
    table_basse(2.55, 2.75, .62, .34, m["marbre"], m); table_basse(3.15, 3.45, .40, .46, m["nero"], m)
    actif("ceramic_vase_02", 2.35, 2.95, .34, 0, .62, mats={"*": m["ceramique"]}); actif("calathea_orbifolia_01", 2.35, 2.95, .46, 40, .5, garde=["01_c"], recentre=True); actif("wooden_bowl_01", 2.8, 2.5, .34, 0, .9)
    for i, (c, l, w) in enumerate((("#3d4c57", .30, .22), ("#d8cdb6", .26, .19))): bloc(2.42, 2.28, .342 + i * .03, 2.42 + l, 2.28 + w, .37 + i * .03, uni(f"livre_l{i}", c, .5), .002)
    fauteuil(4.55, 1.75, 158, m); fauteuil(4.75, 3.35, 190, m); table_basse(5.15, 2.55, .22, .50, m["nero"], m)
    anneau(2.9, 3.1, 2.62, .78, m, .05); anneau(3.25, 3.35, 2.32, .50, m, -.05); anneau(2.55, 2.8, 2.88, .36, m, .03)
    plante(.62, .62, m, "pachira_aquatica_01", "a", 1.25, .24, .5, 200, m["ardoise"]); plante(5.95, .75, m, "pachira_aquatica_01", "d", 1.05, .22, .45, 60, m["ceramique"])
    # grand tableau et lambris au fond
    for i in range(60): bloc(9.6 - i * .06, PROF - .03, 0, 9.6 - i * .06 + .036, PROF, H, m["noyer"], .001, 1)
    bloc(6.6, PROF - .07, .95, 9.0, PROF - .03, 2.45, m["laiton"], .003); o = panneau(8.98, PROF - .071, .97, 6.62, PROF - .071, 2.43, tableau("art_l", art[0]))
    # salon d'extérieur sur le balcon
    d = 5.2 if OUVERT[0] else 0
    for x in (1.7 + d, 3.0 + d): coussin(x, -1.75, .10, x + .95, -.85, .40, m["lin"], .08, .02, .004, 30); coussin(x, -.98, .30, x + .95, -.72, .74, m["lin"], .08, .02, .004, 31)
    table_basse(2.83 + d, -1.35, .12, .4, m["nero"], m)
    for x in ((-1.4, 9.6) if d else (-.6, 5.6, 9.6)): bloc(x, -2.3, -.02, x + 1.1, -1.95, .42, m["ardoise"], .01); [actif("shrub_02", x + .3 + i * .5, -2.12, .40, 80 * i, .42, recentre=True) for i in range(2)]
    # table à manger entre salon et cuisine
    bloc(6.55, 1.2, .72, 7.65, 3.9, .755, m["marbre"], .012, 4); [tour([(.001, 0), (.26, 0), (.26, .015), (.10, .10), (.08, .40), (.18, .72), (.001, .72)], m["laiton"], (7.1, y, 0)) for y in (1.85, 3.25)]
    for y in (1.65, 2.55, 3.45): chaise(6.35, y, 0, m); chaise(7.85, y, 180, m)
    actif("ceramic_vase_04", 7.1, 2.55, .755, 0, .8, mats={"*": m["ceramique"]}); actif("fern_02", 7.1, 2.55, 1.02, 0, .55, garde=["02_a"], recentre=True)
    for i in range(5): z = 1.75 + (.22, .05, .30, .12, .24)[i]; boule(7.1 + (-.12, .1, -.05, .12, -.1)[i], 1.5 + i * .53, z, m)
    for x, y in ((.55, 1.6), (.55, 3.4), (.55, 5.2), (5.6, 6.95), (8.2, 6.95), (6.6, .55), (9.4, .55)): spot_encastre(x, y, H, 22, 2)


def anneau_deco(x, y, z, r, m): tuyau([(x, y + r * math.cos(6.2832 * i / 48), z + r * math.sin(6.2832 * i / 48)) for i in range(48)], .014, m["laiton"], True)
def boule(x, y, z, m): cylindre((x, y, z + .09), (x, y, H + .12), .0018, m["laiton"], 8); cylindre((x, y, z + .075), (x, y, z + .13), .018, m["laiton"]); tour([(.001, -.09)] + [(.09 * math.sin(math.pi * i / 16), -.09 * math.cos(math.pi * i / 16)) for i in range(1, 16)] + [(.001, .09)], lueur("globe", "#ffdfb4", 1.1, 7.0), (x, y, z), 32); point((x, y, z - .12), 6, 1, .09)


def chaise(x, y, rot, m):
    a = math.radians(rot); k0 = len(COURANTE[0].objects); T = m["canape"]
    coussin(-.24, -.25, .40, .26, .25, .50, T, .05, .015, .003, 40); n, v, f = 24, [], []
    for i in range(n + 1):
        t = math.radians(105 + 150 * i / n); ha = .66 + .16 * math.sin(math.pi * i / n)
        for r, z in ((.27, .42), (.30, .46), (.30, ha), (.265, ha), (.25, .46)): v.append((r * math.cos(t), r * math.sin(t), z))
    for i in range(n): f += [(i * 5 + j, i * 5 + (j + 1) % 5, (i + 1) * 5 + (j + 1) % 5, (i + 1) * 5 + j) for j in range(5)]
    maille("dos", v, f + [tuple(range(5))[::-1], tuple(n * 5 + j for j in range(5))], T, lisse=True, subdiv=2)
    for p, q in ((-.2, -.2), (-.2, .2), (.21, -.2), (.21, .2)): cylindre((p * 1.1, q * 1.1, 0), (p * .85, q * .85, .42), .011, m["laiton"])
    for o in list(COURANTE[0].objects)[k0:]: o.matrix_world = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, "Z") @ o.matrix_world


def cuisine(m):
    N, L = m["noyer"], m["laiton"]; x = X1  # colonnes et plan le long du mur de droite, îlot en marbre
    bloc(x - .62, 4.4, .08, x, PROF, 2.75, N, .002); [bloc(x - .622, y, .1, x - .619, y + .006, 2.73, m["noir"], 0) for y in (5.0, 5.6, 6.2, 6.8)]; bloc(x - .60, .5, .08, x, 4.4, .88, N, .002); [bloc(x - .602, y, .1, x - .599, y + .005, .86, m["noir"], 0) for y in (1.15, 1.8, 2.45, 3.1, 3.75)]
    bloc(x - .63, .48, .88, x, 4.4, .91, m["marbre"], .003); bloc(x - .02, .4, .91, x, 4.4, 2.0, m["calacatta"], 0); bloc(x - .36, .5, 1.98, x, 4.4, 2.75, m["blanc"], .002); bloc(x - .33, .55, 1.968, x - .30, 4.35, 1.98, m["ligne"], 0); surface((x - .3, 2.4, 1.96), .04, 3.8, 30, 4)
    bloc(x - .625, 5.02, 1.05, x - .60, 5.58, 1.65, m["verre_noir"], .004); bloc(x - .625, 5.02, 1.72, x - .60, 5.58, 2.12, m["verre_noir"], .004); [cylindre((x - .66, 5.06, z), (x - .66, 5.54, z), .008, L) for z in (1.60, 2.07)]
    bloc(x - .52, 1.9, .912, x - .10, 2.65, .916, m["verre_noir"], .002); ys = 3.5; bloc(x - .50, ys - .28, .905, x - .12, ys + .28, .913, m["inox"], .004); tuyau([(x - .09, ys, .91), (x - .09, ys, 1.18), (x - .10, ys, 1.28), (x - .19, ys, 1.32), (x - .28, ys, 1.28), (x - .29, ys, 1.18)], .012, L)
    a, b = x - 2.55, x - 1.45; bloc(a, 1.0, .90, b, 4.3, .95, m["marbre"], .004); bloc(a, 1.0, 0, b, 1.05, .90, m["marbre"], .002); bloc(a, 4.25, 0, b, 4.3, .90, m["marbre"], .002); bloc(a + .32, 1.05, .08, b - .01, 4.25, .90, N, .002); bloc(a + .30, 1.05, .86, a + .315, 4.25, .885, m["ligne"], 0)
    for y in (1.65, 2.35, 3.05, 3.75): tour([(.001, 0), (.19, 0), (.19, .012), (.02, .03), (.018, .62), (.001, .62)], L, (a + .02, y, 0)); coussin(a - .20, y - .21, .60, a + .22, y + .21, .70, m["cuir"], .045, .012, .003, 50); coussin(a - .24, y - .20, .66, a - .17, y + .20, .92, m["cuir"], .03, .01, .003, 51)
    actif("wooden_bowl_01", a + .6, 1.7, .95, 0, 1.4); [actif("lemon", a + .6 + dx, 1.7 + dy, 1.0, 40 * i, 1.0, recentre=True) for i, (dx, dy) in enumerate(((0, .05), (.06, -.03), (-.05, -.03)))]; actif("ceramic_vase_01", a + .65, 3.7, .95, 0, 1.0, mats={"*": m["ardoise"]}); actif("wooden_cutting_board", x - .12, 1.4, .91, 0, 1)
    for y in (1.7, 2.65, 3.6): suspension(a + .6, y, 1.85, H + .12, m, .11, .26, 16)
    for y in (1.2, 2.6, 4.0, 5.6): spot_encastre(x - 1.05, y, H, 20, 2)


def chambre(m, art):
    # tête de lit contre le mur x = -0,2 (à droite), face à la vue de biais
    x1 = -.2; bloc(x1 - .05, .4, 0, x1, PROF, H, m["calacatta"], 0); n = 11
    for i in range(n): y = 1.0 + i * .42; coussin(x1 - .14, y, .10, x1 - .04, y + .41, 1.55, m["cuir"], .035, .012, .002, 60 + i)
    bloc(x1 - .15, .95, 1.55, x1 - .04, 1.0 + n * .42, 1.575, m["laiton"], .003); bloc(x1 - .10, 1.0, 1.58, x1 - .06, 5.6, 1.59, m["ligne"], 0); surface((x1 - .12, 3.3, 1.62), .05, 4.4, 36, 3, vers=(.3, 0, 1))
    bloc(-3.75, 1.5, 0, -.5, 5.1, .02, m["tapis"], .008); lit(x1 - .16, 3.3, 1.8, m, m["lin_blanc"], m["velours"], (("coussin_carre", -.42, m["fauteuil"], .10, .95), ("coussin_carre", .42, m["fauteuil"], .10, .95), ("coussin_long", 0, m["velours_or"], .24, 1.0)), dict(base=m["cuir"], taie=m["lin"]))
    coussin(-2.95, 2.5, .10, -2.45, 4.1, .46, m["canape"], .09, .015, .003, 70)
    for y in (1.72, 4.88): bloc(x1 - .62, y - .28, .22, x1 - .15, y + .28, .50, m["noyer"], .006); bloc(x1 - .64, y - .30, .50, x1 - .15, y + .30, .52, m["marbre"], .003); boule(x1 - .40, y, 1.25, m); actif("ceramic_vase_03", x1 - .42, y + .1, .52, 0, .7, mats={"*": m["ceramique"]})
    for i in range(105): bloc(-5.4, .5 + i * .065, 0, -5.37, .5 + i * .065 + .04, H, m["noyer"], .001, 1)
    fauteuil(-4.55, 1.35, -35, m); table_basse(-3.85, .95, .20, .5, m["nero"], m); plante(-.75, .72, m, "pachira_aquatica_01", "a", 1.1, .21, .45, 90, m["ceramique"])
    anneau(-2.75, 3.3, 2.72, .62, m, .04); anneau(-2.75, 3.3, 2.48, .38, m, -.03)
    for x, y in ((-4.6, 2.0), (-4.6, 4.4), (-1.0, .75), (-2.6, 6.6)): spot_encastre(x, y, H, 18, 2)


def bain(m):
    x0, x1 = X0, -5.6; bloc(x0, .4, 0, x0 + .03, PROF, H, m["calacatta"], 0); bloc(x1 - .03, .4, 0, x1, PROF, H, m["calacatta"], 0); bloc(x0, PROF - .03, 0, x1, PROF, H, m["calacatta_x"], 0)
    # baignoire îlot devant la vue
    cx, cy = -7.55, 1.45; n = 72; prof = ((.02, .62, .30), (.10, .68, .33), (.45, .80, .37), (.58, .87, .41), (.595, .87, .41), (.60, .855, .395), (.585, .83, .37), (.40, .72, .30), (.20, .64, .25), (.155, .50, .18)); v = []
    for z, a, b in prof:
        for i in range(n): t = 6.2832 * i / n; c, s = math.cos(t), math.sin(t); v.append((cx + a * math.copysign(abs(c) ** .82, c), cy + b * math.copysign(abs(s) ** .82, s), z + .03 * c * c * (z > .5)))
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)] + [tuple(range(n))[::-1], tuple((len(prof) - 1) * n + i for i in range(n))]; maille("baignoire", v, f, m["ceramique"], lisse=True, subdiv=1)
    C = m["laiton"]; fx, fy = cx + .15, cy + .56; tour([(.001, 0), (.05, 0), (.05, .012), (.001, .012)], C, (fx, fy, 0)); tuyau([(fx, fy, 0), (fx, fy, .85), (fx, fy, 1.0), (fx, fy - .06, 1.05), (fx, fy - .22, 1.05), (fx, fy - .25, 1.0)], .014, C); cylindre((fx - .07, fy, .78), (fx + .07, fy, .78), .012, C)
    actif("side_table_01", cx - 1.1, cy + .15, 0, 0, .7); [coussin(cx - 1.28, cy + .0, .39 + i * .055, cx - .95, cy + .3, .443 + i * .055, m["eponge" if i % 2 else "eponge2"], .025, .005, .004, 80 + i) for i in range(3)]
    # double vasque le long du mur de gauche en regardant la vue (x1)
    a, b = 2.7, 5.1; X = x1 - .03; bloc(X - .52, a, .42, X, b, .80, m["noyer"], .004); [bloc(X - .522, y, .43, X - .519, y + .005, .79, m["noir"], 0) for y in (3.3, 3.9, 4.5)]; bloc(X - .54, a - .02, .80, X, b + .02, .835, m["nero"], .003); bloc(X - .5, a + .05, .405, X - .48, b - .05, .418, m["ligne"], 0)
    for y in (3.3, 4.5):
        tour([(.001, 0), (.13, 0), (.17, .02), (.20, .115), (.202, .125), (.190, .125), (.185, .115), (.155, .03), (.12, .018), (.001, .016)], m["ceramique"], (X - .28, y, .835), 64); tuyau([(X - .001, y, 1.10), (X - .16, y, 1.10), (X - .21, y, 1.095), (X - .215, y, 1.05)], .012, C)
        bloc(X - .03, y - .42, 1.25, X - .012, y + .42, 2.35, m["miroir"], .003); bloc(X - .012, y - .44, 1.23, X - .004, y + .44, 2.37, m["ligne"], 0); surface((X - .05, y, 1.8), .8, 1.0, 14, 2, vers=(-1, 0, 0))
    # douche à l'italienne, à droite
    ys = 3.3; bloc(x0 + .03, ys, 0, x0 + 1.35, ys + .01, 2.3, m["vitrage"], 0); bloc(x0 + 1.345, ys - .004, 0, x0 + 1.36, ys + .014, 2.3, C, .001)
    xx, yy = x0 + .03, 4.6; tuyau([(xx, yy, 1.05), (xx + .06, yy, 1.05), (xx + .06, yy, 2.1), (xx + .06, yy, 2.24), (xx + .12, yy, 2.28), (xx + .5, yy, 2.28)], .011, C); tour([(.001, .012), (.15, .012), (.15, 0), (.001, 0)], C, (xx + .5, yy, 2.25), 48); cylindre((xx + .05, yy - .15, 1.05), (xx + .05, yy + .15, 1.05), .02, C)
    plante(x0 + .55, .85, m, "pachira_aquatica_01", "d", 1.0, .20, .42, 30, m["ardoise"]); anneau(cx, cy + .3, 2.62, .50, m, .03)
    for x, y in ((-6.2, 2.9), (-6.2, 4.6), (-8.5, 4.4), (-7.6, 6.4)): spot_encastre(x, y, H, 18, 2)


def monde(nom, image, nuit, az):
    """La photo est vue telle quelle à travers les vitres ; sa lumière est renforcée pour éclairer la pièce, comme en photo d'architecture."""
    rendu.ciel(nom, 1.0, 90 - 360 * az + 180); w = bpy.context.scene.world; t = w.node_tree; b = t.nodes["Background"]; lp = t.nodes.new("ShaderNodeLightPath")
    f = t.nodes.new("ShaderNodeMath"); f.operation = "MAXIMUM"; t.links.new(lp.outputs["Is Camera Ray"], f.inputs[0]); t.links.new(lp.outputs["Is Glossy Ray"], f.inputs[1])
    g = t.nodes.new("ShaderNodeMapRange"); t.links.new(f.outputs[0], g.inputs[0]); g.inputs[3].default_value = 1.6 if nuit else 5.0; g.inputs[4].default_value = image; t.links.new(g.outputs[0], b.inputs[1])
    d = bpy.data.lights.new("soleil", "SUN"); d.energy = 0 if nuit else 3.2; d.color = (1, .74, .48); d.angle = math.radians(1.2); o = bpy.data.objects.new("soleil", d); bpy.context.scene.collection.objects.link(o)
    a = math.radians(-14); e = math.radians(15); o.rotation_euler = (-Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))).to_track_quat("-Z", "Y").to_euler()


if __name__ == "__main__":
    A = sys.argv[sys.argv.index("--") + 1:]; bpy.ops.wm.read_factory_settings(use_empty=True); collection("penthouse", bpy.context.scene.collection); OUVERT[0] = any(x.startswith("panorama") for x in A[2:]); m = matieres(); art = [os.path.join(ACTIFS, f"art{i}.png") for i in range(4)]
    structure(m); v = [x.split(":")[0] for x in A[2:]]
    if {"salon", "cuisine", "panorama"} & set(v): salon(m, art); cuisine(m)
    if "chambre" in v: chambre(m, art)
    if "bain" in v: bain(m)
    for d, *_ in base.LAMPES:
        if abs(d.color[2] - .46) < .01: d.color = (1, .83, .64)
    larg, ech = int(A[0]), int(A[1]); S = bpy.context.scene
    for x in A[2:]:
        nom, moment = x.split(":"); nuit = moment == "nuit"; p, c, f, ej, en = VUES[nom]; rendu.regler(nuit); pano = nom == "panorama"
        for o in [o for o in S.collection.objects if o.name.startswith("soleil")]: bpy.data.objects.remove(o)
        monde(f"vue_{'tour' if pano else 'salon'}_{moment}.hdr", 2.0 if nuit else 1.0 if pano else .75, nuit, AZ[nom]); cam = rendu.camera(p, c, f)
        if pano: cam.data.type = "PANO"; cam.data.panorama_type = "EQUIRECTANGULAR"
        rendu.rendre(os.path.join(os.environ["DUC_SORTIE"], f"p-{nom}-{moment}.png"), larg, ech, en if nuit else ej, 2.0 if pano else 1.6)
