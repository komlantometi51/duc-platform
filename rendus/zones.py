"""Les lieux que l'on parcourt sur le site : contenu, portes, points de vue et sol. Mètres ; façade en y = 0, dehors vers y négatif."""
import bpy, math, os
from mathutils import Vector
import base, rendu
from base import *
from base import ACTIFS

AZ = .70                                       # partie de la photo placée face aux vitres : la même partout
art = lambda: [os.path.join(ACTIFS, f"art{i}.png") for i in range(4)]
grille = lambda x0, y0, x1, y1, n, m, hs=(.5, 1.65, 2.6): [(x0 + (x1 - x0) * (i + .5) / n, y0 + (y1 - y0) * (j + .5) / m, h) for i in range(n) for j in range(m) for h in hs]


def monde(Z, nuit):
    """Même photo que derrière les vitres ; sa lumière est renforcée, comme en photo d'architecture."""
    S = bpy.context.scene
    for o in [o for o in S.collection.objects if o.name.startswith("soleil")]: bpy.data.objects.remove(o)
    rendu.ciel(Z.get("ciel", "vue_tour_{}.hdr").format("nuit" if nuit else "jour"), Z.get("force", (5.0, 1.6))[nuit], 90 - 360 * Z.get("az", AZ) + 180)
    if nuit: return
    d = bpy.data.lights.new("soleil", "SUN"); d.energy = Z.get("soleil", 3.2); d.color = Z.get("teinte", (1, .74, .48)); d.angle = math.radians(1.6); o = bpy.data.objects.new("soleil", d); S.collection.objects.link(o)
    a, e = (math.radians(v) for v in Z.get("direction", (-14, 15))); o.rotation_euler = (-Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))).to_track_quat("-Z", "Y").to_euler()


def penthouse():
    import penthouse as p
    m = p.matieres(); p.structure(m); p.salon(m, art()); p.cuisine(m); p.chambre(m, art()); p.bain(m)
    for d, *_ in base.LAMPES:
        if abs(d.color[2] - .46) < .01: d.color = (1, .83, .64)


def palier(m):
    """Couloir privé entre l'ascenseur (x = 18,6) et l'appartement, derrière la cuisine."""
    from penthouse import anneau
    x0, x1, y0, y1, h = 9.4, 18.6, 7.6, 11.9, 2.95; bloc(x0, y0, -.3, x1, y1, 0, m["sol"], 0); bloc(x0, y0 - .02, h, x1, y1 + .02, h + .2, m["plafond"], 0)
    bloc(x0 - .2, y0, 0, x0, y1, h, m["calacatta"], 0); bloc(x0, y1, 0, x1, y1 + .2, h, m["mur"], 0); bloc(x1, y0, 0, x1 + .12, y1, h, m["calacatta"], 0)
    for i in range(62): x = 11.6 + i * .11; bloc(x, y0, 0, x + .07, y0 + .03, h, m["noyer"], .001, 1)
    for a, b in ((11.35, 11.5), (9.85, 10.0)): bloc(a, y0, 0, b, y0 + .04, 2.5, m["laiton"], .003)
    bloc(9.85, y0, 2.4, 11.5, y0 + .04, 2.5, m["laiton"], .003)
    for y in (9.86, 11.04): bloc(x1 - .03, y - .06, 0, x1, y + .0 if y < 10 else y + .06, 2.32, m["bronze"], .003)
    bloc(x1 - .03, 9.8, 2.22, x1, 11.1, 2.32, m["bronze"], .003); bloc(x1 - .012, 10.3, 2.42, x1 - .002, 10.6, 2.50, m["ligne"], 0)
    for y in (y0 + .35, y1 - .35): bloc(x0 + .2, y - .02, h - .012, x1 - .2, y + .02, h - .002, m["ligne"], 0); surface(((x0 + x1) / 2, y, h - .03), 8.6, .05, 34, 26)
    bloc(12.6, y1 - .42, .78, 14.8, y1 - .02, .82, m["marbre"], .004); [bloc(x, y1 - .40, 0, x + .05, y1 - .04, .78, m["laiton"], .003) for x in (12.75, 14.6)]
    actif("ceramic_vase_04", 13.1, y1 - .22, .82, 0, .9, mats={"*": m["ceramique"]}); actif("ceramic_vase_01", 14.3, y1 - .22, .82, 30, .8, mats={"*": m["ardoise"]})
    bloc(12.7, y1 - .05, 1.15, 14.7, y1 - .01, 2.55, m["laiton"], .003); panneau(12.72, y1 - .052, 1.17, 14.68, y1 - .052, 2.53, tableau("art_p", art()[3]))
    from appartement import plante; plante(16.9, y1 - .5, m, "pachira_aquatica_01", "a", 1.15, .23, .5, 120, m["ardoise"]); anneau(14.4, 9.75, 2.45, .42, m, .02)
    for x in (10.6, 12.6, 16.6): spot_encastre(x, 9.75, h, 20, 14)


def penthouse_():
    penthouse(); import penthouse as p; palier(p.matieres())


def leurre(nom, couleur): return uni("leurre_" + nom, couleur, .8)


def hall():
    import communes as c
    c.hall(c.matieres()); bloc(-40, -40, -.3, 50, -.36, -.02, leurre("sol", "#a9a294"), 0); bloc(-14, -5.5, 7.2, 14, -.2, 7.6, leurre("dalle", "#e7e1d6"), 0)


def cabine():
    import communes as c
    c.ascenseur(c.matieres()); bloc(-.6, 1.055, 0, .6, 1.075, 2.25, leurre("porte", "#8a6f45"), 0)


def toit():
    import communes as c
    from appartement import plante
    m = c.matieres(); c.piscine(m); bloc(-10, 17, -.4, 12, 17.35, 3.0, m["travertin"], .01); bloc(-9.8, 16.7, 0, 11.8, 17.0, .55, m["travertin"], .01)
    for i in range(16): actif("shrub_02", -9.2 + i * 1.36, 16.85, .5, 70 * i, .8)
    bloc(-9.8, 16.98, 2.7, 11.8, 17.0, 2.73, m["ligne"], 0)
    # local de l'ascenseur : pierre sur trois côtés, vitre vers la ville
    for a in ((12.0, 8.85, 0, 14.5, 9.0, 2.95), (12.0, 11.5, 0, 14.5, 11.65, 2.95), (11.95, 8.8, 2.72, 14.6, 11.7, 2.98), (11.94, 8.85, 0, 12.0, 9.57, 2.95), (11.94, 10.93, 0, 12.0, 11.65, 2.95), (11.94, 9.57, 2.5, 12.0, 10.93, 2.95)): bloc(*a, m["travertin"], 0)
    for y in (9.62, 10.88): bloc(11.0, y - .05, 0, 12.0, y + .05, 2.5, m["bronze"], .004)
    bloc(11.0, 9.57, 2.5, 12.0, 10.93, 2.62, m["bronze"], .004); bloc(11.1, 10.2, 2.49, 11.9, 10.3, 2.502, m["ligne"], 0); surface((11.5, 10.25, 2.45), .8, .3, 14, 10)


def parvis():
    """Place au pied de la tour, socle vitré et verdure. Repère de la tour ; l'entrée du hall est en x = 8,9."""
    import communes as c
    m = c.matieres(); P, T, B, L = photo("c_pave", "concrete_pavement", 2.4, teinte="#d8d0c2", relief=.6), m["travertin"], m["bronze"], m["laiton"]; X, Y0, Y1, F = 40, -46, 26, -9.5
    bloc(-X, Y0, -.5, X, Y1, 0, P, 0); bloc(-X - .5, Y0 - .5, -3.5, X + .5, Y1 + .5, -.05, T, .02); bloc(6.5, Y0 + 4, .0, 11.3, F - .1, .012, m["sol"], 0)
    for x in (6.42, 11.32): bloc(x, Y0 + 4, .0, x + .06, F - .1, .016, L, 0)
    # socle à gauche du hall : pierre, lames de bronze et vitrines
    bloc(-17, F, 0, 1.0, 12, 9.7, T, .01); bloc(16.95, F, 0, 17.0, -3.4, 9.7, T, 0)
    for i in range(9): x = -16.2 + i * 1.9; bloc(x, F - .06, .5, x + 1.62, F - .02, 4.1, m["verre_noir"], .004); bloc(x, F - .10, 5.2, x + 1.62, F - .02, 9.2, m["verre_noir"], .004); [bloc(x + 1.70 + d, F - .42, 0, x + 1.76 + d, F, 9.7, B, .004) for d in (0, .12)]
    bloc(-17, F - .16, 4.45, 1.0, F, 4.85, B, .006); bloc(-17, F - .17, 4.43, 1.0, F - .10, 4.45, m["ligne"], 0); surface((-8, F - .3, 4.4), 17.5, .12, 26, 60)
    # sous-face de la tour, colonnes, auvent de l'entrée
    import tour as t; pl = t.plan(18.6, 13.6); l = t.Lot(); l.galette(pl, 9.7, 10.0); o = l.fin("bloc", m["plafond"]); l = t.Lot(); l.bande([(a * .985, b * .985) for a, b in pl], 9.66, 9.70); l.fin("bloc", m["ligne"])
    for x in (-16.0, -10.6, -5.2, .2, 16.6): cylindre((x, -12.0, 0), (x, -12.0, 9.7), .34, m["plafond"], 32); cylindre((x, -12.0, 0), (x, -12.0, .35), .37, L, 32)
    bloc(6.2, -14.2, 3.35, 11.6, F, 3.55, B, .01); bloc(6.3, -14.1, 3.335, 11.5, F - .1, 3.35, m["plafond"], 0); [bloc(6.6, y, 3.325, 11.2, y + .05, 3.337, m["ligne"], 0) for y in (-13.4, -12.2, -11.0)]; surface((8.9, -12, 3.3), 4.4, 3.4, 40, 60)
    for x in (6.35, 11.45): bloc(x - .06, -14.0, 0, x + .06, -13.88, 3.35, B, .004)
    for x in (-13, -7.8, -2.5, 3.5, 13.8): spot_encastre(x, -11.0, 9.66, 60, 90)
    # bassins, bancs et plantations de part et d'autre de l'allée
    for x0, x1, y0, y1 in ((-14, 3.2, -30, -24), (14.6, 30, -30, -24)):
        bloc(x0 - .4, y0 - .4, 0, x1 + .4, y0, .42, T, .02); bloc(x0 - .4, y1, 0, x1 + .4, y1 + .4, .42, T, .02); bloc(x0 - .4, y0, 0, x0, y1, .42, T, .02); bloc(x1, y0, 0, x1 + .4, y1, .42, T, .02); bloc(x0, y0, .01, x1, y1, .06, m["bassin"], 0); maille("eau", [(x0, y0, .34), (x1, y0, .34), (x1, y1, .34), (x0, y1, .34)], [(0, 1, 2, 3)], m["eau"]); surface(((x0 + x1) / 2, (y0 + y1) / 2, .3), x1 - x0 - 1, 4, 0, 60, (.62, .86, 1))
    def bac(x, y, lx, ly, n, k): bloc(x, y, 0, x + lx, y + ly, .6, T, .02); bloc(x + .15, y + .15, .5, x + lx - .15, y + ly - .15, .605, uni("c_terre", "#3b2c20", .95), 0); [actif(n[i % len(n)], x + .7 + (lx - 1.4) * ((i + .5) / k), y + ly / 2 + (.25 if i % 2 else -.2) * (ly > 1.6), .55, 67 * i, 1.0 if n[i % len(n)] == "shrub_02" else 2.5) for i in range(k)]
    bac(-14, -20.5, 16, 2.4, ("shrub_02", "shrub_01", "shrub_03"), 12); bac(15.5, -20.5, 14, 2.4, ("shrub_03", "shrub_02", "shrub_01"), 11); bac(-14, -38.5, 16, 2.0, ("shrub_01", "shrub_02"), 11); bac(15.5, -38.5, 14, 2.0, ("shrub_02", "shrub_03"), 10)
    for i, (x, y, k, e) in enumerate(((-10, -19.3, 1, 1.5), (-1.5, -19.3, 2, 1.35), (19.5, -19.3, 2, 1.4), (27, -19.3, 1, 1.5), (-22, -27, 1, 1.7), (-28, -14, 2, 1.7), (34, -27, 2, 1.6), (33, -10, 1, 1.7), (-9, -37.5, 2, 1.3), (22, -37.5, 1, 1.35))):
        if abs(y + 19.3) > .1 and abs(y + 37.5) > .1: tour([(1.3, 0), (1.35, .05), (1.35, .55), (1.15, .55), (1.15, .45), (.001, .45)], T, (x, y, 0), 40)
        actif(f"island_tree_0{k}", x, y, .5, 50 * i, e, recentre=True)
    for x, y in ((4.6, -33), (13.2, -33), (4.6, -17.2), (13.2, -17.2)): bloc(x - 1.1 if x < 9 else x - .9, y - .28, .38, x + .9 if x < 9 else x + 1.1, y + .28, .46, m["teck"], .01); [bloc(x + d - .1, y - .24, 0, x + d + .1, y + .24, .38, T, .01) for d in (-.75, .75)]
    for i in range(9):
        for x in (5.7, 12.1): y = -42 + i * 3.4; bloc(x - .06, y - .06, 0, x + .06, y + .06, .85, B, .004); bloc(x - .062, y - .062, .70, x + .062, y + .062, .80, m["ligne"], 0); point((x, y, .75), 6, 26, .08)
    for x0, y0, x1, y1 in ((-X, Y0, X, Y0 + .3), (-X, Y0, -X + .3, Y1), (X - .3, Y0, X, Y1)): bloc(x0, y0, 0, x1, y1, .9, T, .02)
    l = t.Lot(); l.galette([(a * 1.1, b * 1.1) for a, b in pl], 10.2, 150); l.fin("bloc", leurre("tour", "#b9bcbd"))


def facade():
    import immeuble as i
    i.facade()
def entree():
    import immeuble as i
    i.entree()
def logement():
    import immeuble as i
    i.logement()


GROS = ("bloc", "panneau")
def etendue(m):
    P = [v.co for v in m.vertices]; return [min(p[i] for p in P) for i in range(3)], [max(p[i] for p in P) for i in range(3)]
def atlas_penthouse(n, m):
    a, b = etendue(m); x = (a[0] + b[0]) / 2
    if n in GROS and max(b[0] - a[0], b[1] - a[1]) > 5: return "A"
    return "B" if x > 0 else "C"
def atlas_gros(d):
    def f(n, m): a, b = etendue(m); return "A" if n in GROS and max(b[0] - a[0], b[1] - a[1]) > d else "B"
    return f


def atlas_facade(n, m):
    a, b = etendue(m)
    if n in GROS and max(b[0] - a[0], b[1] - a[1]) > 9: return "A"
    return "B" if (a[1] + b[1]) / 2 > -2.4 and b[0] > -1 and a[0] < 29 else "C"
def atlas_logement(n, m):
    a, b = etendue(m); x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    if n in GROS and max(b[0] - a[0], b[1] - a[1]) > 2.6: return "A"
    return "B" if x < 7.1 and y < 5.4 else "C"


PETITS = {"dining_chair": 5200, "decorative_book_set": 1500, "coussin_carre": 700, "coussin_long": 700, "oreiller": 700, "couette": 2400, "plaid": 1600, "coussin": 460, "tuyau": 700, "pachira": 5200, "island_tree": 11000, "shrub": 1100, "calathea": 2600, "fern": 2600, "rideau": 1400, "dossier": 1500, "dos": 700, "tour": 300, "cyl": 60, "ceramic": 700, "wooden_bowl": 500, "lemon": 200, "bloc": 5000, "panneau": 5000, "maille": 3000, "baignoire": 3000, "sofa": 3000}
ZONES = {
    "penthouse": dict(construire=penthouse_, atlas=atlas_penthouse, budget=PETITS, defaut=1600, marche=(-11.4, -2.6, 18.6, 12.0),
        portes=[(-.3, 6.15, .001, .12, 7.15, 2.35), (-5.7, 5.65, .001, -5.3, 6.6, 2.35), (7.50, -.2, .001, 9.86, .12, 2.72), (7.46, -2.6, -.4, 9.9, -.101, 3.7), (2.52, -.2, .04, 4.92, .10, 3.1), (10.05, 7.3, .001, 11.3, 7.62, 2.40), (18.5, 9.9, .001, 18.8, 11.0, 2.22)],
        vides=[(-11.4, -2.6, 14.6, -2.3), (7.3, -2.6, 10.0, -.12), (14.4, -2.6, 18.6, 7.6), (-11.4, 7.6, 9.4, 12)],
        yeux=grille(0, 0, 12.4, 7.4, 5, 3) + grille(-5.4, 0, -.2, 7.4, 2, 3) + grille(-9.2, 0, -5.6, 7.4, 2, 3) + grille(-11, -2.2, 7.4, -.3, 6, 1) + grille(10, -2.2, 14, -.3, 2, 1) + grille(9.6, 7.8, 18.4, 11.7, 4, 2)),
    "hall": dict(construire=hall, atlas=atlas_gros(5), budget=PETITS, defaut=2200, marche=(-6.4, -1.0, 9.5, 14.0), az=.62, force=(4.5, 1.2),
        portes=[(8.70, 7.2, .001, 9.6, 8.3, 2.6), (.33, -.2, .001, 2.48, .1, 2.6)], yeux=grille(-6.2, .2, 8.8, 13.8, 5, 5, (.6, 1.7, 3.2)) + [(1.4, -8, 1.7), (-3, -10, 1.7), (6, -10, 1.7), (1.4, -20, 5)]),
    "cabine": dict(construire=cabine, atlas=lambda n, m: "A", budget=PETITS, defaut=900, marche=(-1.15, -1.05, 1.15, 1.2), az=.45, force=(5.0, 1.6), portes=[(-.55, .95, .001, .55, 1.2, 2.2)],
        yeux=grille(-1, -.95, 1, .9, 3, 3, (.4, 1.5, 2.3)) + [(0, 3, 1.6), (0, -6, 1.5), (-4, -5, 1), (4, -5, 2)]),
    "toit": dict(construire=toit, atlas=atlas_gros(4.5), budget=dict(PETITS, shrub=700), defaut=1800, marche=(-10, -1.2, 12, 17), force=(2.6, 1.6), portes=[(10.9, 9.72, -.01, 11.2, 10.78, 1.4)],
        vides=[(-2.3, .5, 5.7, 13.7)], yeux=grille(-8.8, -.9, 10.8, 16.4, 7, 6, (.7, 1.8, 3.2)) + [(11.5, 10.2, 1.6), (12.5, 10.2, 1.6)]),
    "parvis": dict(construire=parvis, atlas=atlas_gros(12), budget=dict(PETITS, shrub=900, island_tree=11000), defaut=1500, marche=(-40, -46, 40, -9.4), az=.62, force=(3.2, 1.2), expo=(-.45, .7), soleil=4.0, direction=(38, 34), teinte=(1, .86, .68),
        vides=[(-40, -46, -39.4, -9), (39.4, -46, 40, -9)], yeux=grille(-36, -44, 36, -11, 6, 4, (1.7, 5.0)) + [(8.9, -11, 1.7), (8.9, -13, 1.7), (-40, -70, 6), (40, -70, 6), (0, -80, 20), (60, -40, 12), (-60, -40, 12)]),
    # immeuble de la « Visite 3D »
    "facade": dict(construire=facade, atlas=atlas_facade, budget=dict(PETITS, shrub=620, island_tree=6000, outdoor=1300), defaut=1500, marche=(-19.5, -19.8, 46.5, .4), ciel="quartier_{}.hdr", az=.49, force=(1.15, 1.0), expo=(.05, -.1), soleil=4.2, direction=(40, 47), teinte=(1, .90, .76),
        yeux=grille(-18, -19, 45, -2, 8, 4, (1.7, 5.0)) + [(13.4, -1, 1.7), (13.5, -28, 6), (-8, -26, 9), (36, -26, 9), (-24, -8, 7), (52, -8, 7), (2, -1.2, 5.2), (6, -1.2, 5.2), (9, -1.2, 5.2), (13.6, 1.5, 5.2), (13.4, 1, 1.7), (13.6, -34, 15)]),
    "entree": dict(construire=entree, atlas=atlas_gros(2.6), budget=PETITS, defaut=1200, marche=(11.3, -.6, 15.9, 10.4), ciel="quartier_{}.hdr", az=.49, force=(1.5, 1.0), expo=(.45, -.1), soleil=4.2, direction=(40, 47), teinte=(1, .90, .76),
        yeux=grille(11.6, .4, 15.6, 10.2, 3, 5, (.5, 1.7, 2.9)) + grille(11.6, .8, 13.8, 10.2, 2, 5, (4.1, 5.3, 6.2)) + grille(13.9, 2, 15.6, 10, 2, 5, (3.2, 5.0, 6.2)) + [(13.4, -4, 1.7), (13.4, -14, 2.5), (13.4, -14, 6)]),
    "logement": dict(construire=logement, atlas=atlas_logement, budget=dict(PETITS, coussin_carre=1500, coussin_long=1300, oreiller=1500, sofa=5000), defaut=1700, marche=(0, -2.0, 11.6, 10.4), ciel="quartier_{}.hdr", az=.49, force=(3.4, 1.2), expo=(.6, .6), soleil=4.0, direction=(40, 38), teinte=(1, .88, .72),
        portes=[(2.37, -.2, .03, 3.62, .2, 2.36), (2.3, .3, .001, 3.7, .75, 2.9), (11.0, 5.74, .001, 11.6, 6.66, 2.09)], yeux=grille(.3, .3, 6.9, 5.2, 4, 3) + grille(7.3, .3, 11.1, 4.2, 3, 3) + grille(.3, 5.4, 11.1, 10.2, 7, 4) + [(2, -1, 1.6), (6, -1, 1.6), (9.5, -1, 1.6), (12.4, 6.2, 1.7), (13, 6.2, 1.7)]),
}
