"""Immeuble de quatre étages (modèle de démonstration) : façade à balcons, jardin, hall, escalier et logement témoin.
Repère : x le long de la rue, y vers le fond, z en haut ; la rue est vers y négatif. Le logement visité est au premier étage, à gauche."""
import math, bpy
from base import *
import base

L, P, RDC, ET, N = 27.2, 10.4, 3.6, 3.2, 4                        # longueur, profondeur, hauteurs, nombre d'étages
C0, C1 = 11.3, 15.9                                                # cage d'escalier, entre les deux logements
HT = RDC + N * ET
TOUFFE = {"shrub_01": 2.4, "shrub_02": 1.0, "shrub_03": 2.4}  # ces modèles n'ont pas la même taille
niveau = lambda k: RDC + (k - 1) * ET
MARCHES = 21; YS0, YS1, XS0, XS1 = 2.5, 8.5, 13.95, 15.65           # escalier droit, du hall au premier


def matieres():
    m = {}
    m["enduit"] = peinture("i_enduit", "#eee7da"); m["ardoise_m"] = peinture("i_ardoise", "#5d6469"); m["mur"] = peinture("i_mur", "#efe9dd"); m["plafond"] = peinture("i_plafond", "#f6f2e9")
    m["pierre"] = marbre("i_trav", "#d3c5ab", "#a98f6b", (1.2, .6), axes=(0, 2), rug=.35, dens=1.6, force=.35, joint="#b3a488"); m["pierre_y"] = marbre("i_trav_y", "#d3c5ab", "#a98f6b", (1.2, .6), axes=(1, 2), rug=.35, dens=1.6, force=.35, joint="#b3a488")
    m["sol"] = marbre("c_sol_i", "#e8e0d2", "#b79f7c", (.8, .8), rug=.06, dens=.5, force=.5, joint="#cbbfa9"); m["pave"] = photo("i_pave", "concrete_pavement", 2.0, teinte="#d6cbb8", relief=.7)
    m["bois"] = photo("i_bois", "wood_floor_deck", 2.2, teinte="#b98352", relief=.6, rug=.9); m["noyer"] = photo("i_noyer", "european_walnut_veneer_04", 1.5, relief=.5, rug=.85); m["bronze"] = uni("i_bronze", "#3a3028", .35, .9); m["laiton"] = uni("i_laiton", "#c79f5c", .25, 1); m["cadre"] = uni("i_alu", "#15181d", .38, .7)
    m["vitrage"] = vitre("vitrage_i", (.95, .975, .97, 1), .6, .03); m["ligne"] = lueur("i_ligne", "#ffcf96", 1.2, 9.0); m["terre"] = uni("i_terre", "#3b2c20", .95); m["voile"] = voilage("voile_i", "#f6efe2", .7); m["noir"] = uni("i_noir", "#15161a", .45)
    m["pelouse"] = pelouse(); m["bitume"] = photo("i_bitume", "concrete_pavement", 3.0, teinte="#55585b", relief=.4); m["dalle"] = peinture("i_dalle", "#f3eee4"); m["parquet"] = photo("i_parquet", "oak_veneer_01", 1.6, rug=.8); m["tissu"] = photo("i_tissu", "rough_linen", .5, teinte="#8f9ba3")
    return m


def pelouse():
    s = N_("i_pelouse"); co = s.n("TexCoord").outputs["Object"]; a = s.n("TexNoise", {"Vector": co, "Scale": 1.1, "Detail": 6.0}).outputs[0]; b = s.n("TexNoise", {"Vector": co, "Scale": 42.0, "Detail": 4.0}).outputs[0]
    k = s.n("Clamp", {0: s.math("ADD", s.math("MULTIPLY", a, .6), s.math("MULTIPLY", s.math("SUBTRACT", b, .35), 1.1))}).outputs[0]; return s.met(Base_Color=s.mix(k, rgb("#55683a"), rgb("#8b9b5e")), Roughness=.95)
N_ = base.N


def paroi(axe, a0, a1, de, vers, z0, z1, trous, mat):
    """Mur percé : trous (de, vers, bas, haut) en mesures réelles."""
    def b(u0, u1, v0, v1):
        if u1 - u0 > 1e-4 and v1 - v0 > 1e-4: bloc(u0, a0, v0, u1, a1, v1, mat, 0) if axe == "x" else bloc(a0, u0, v0, a1, u1, v1, mat, 0)
    p = de
    for u0, u1, v0, v1 in sorted(trous): b(p, u0, z0, z1); b(u0, u1, z0, v0); b(u0, u1, v1, z1); p = u1
    b(p, vers, z0, z1)


def chassis(axe, a, u0, u1, z0, z1, n, m, vit=True):
    """Fenêtre en aluminium noir à n vantaux."""
    B = m["cadre"]; f = .055; q = (lambda p, r, s, t: bloc(p, a, r, s, a + .07, t, B, .002)) if axe == "x" else (lambda p, r, s, t: bloc(a, p, r, a + .07, s, t, B, .002))
    q(u0, z0, u1, z0 + f); q(u0, z1 - f, u1, z1); [q(u0 + (u1 - u0 - f) * i / n, z0, u0 + (u1 - u0 - f) * i / n + f, z1) for i in range(n + 1)]
    if vit: bloc(u0, a + .03, z0 + f, u1, a + .036, z1 - f, m["vitrage"], 0) if axe == "x" else bloc(a + .03, u0, z0 + f, a + .036, u1, z1 - f, m["vitrage"], 0)


BAIES = [(1.0, 6.3, 0, 2.42, 4), (8.2, 10.4, 0, 2.42, 2)]            # façade d'un logement (voir appartement.py)
ARR = [(1.0, 3.1, 1.12, 2.2, 2), (4.75, 6.35, 1.75, 2.32, 2), (8.0, 10.1, .9, 2.25, 2)]
def miroir(l, b): return sorted((L - q[1], L - q[0], *q[2:]) for q in l) if b else l


def facade():
    m = matieres(); E, B, W = m["enduit"], m["bronze"], m["bois"]
    # murs extérieurs, étage par étage
    for k in range(1, N + 1):
        z = niveau(k)
        for g in (0, 1):
            x0, x1 = (0, C0) if not g else (C1, L); f, r = miroir(BAIES, g), miroir(ARR, g); ab = lambda q: (q[0], q[1], z + q[2], z + q[3])
            paroi("x", 0, .12, x0, x1, z, z + ET, [ab(q) for q in f], E); paroi("x", P, P + .12, x0, x1, z, z + ET, [ab(q) for q in r], E); xm = -.0 if not g else L - .12; paroi("y", xm, xm + .12, 0, P + .12, z, z + ET, [(7.35, 9.0, z + 1.12, z + 2.2)], E)
            for q in r: chassis("x", P + .02, q[0], q[1], z + q[2], z + q[3], q[4], m)
            chassis("y", xm + .03, 7.35, 9.0, z + 1.12, z + 2.2, 2, m)
            if (k, g) != (1, 0):  # logements non visités : pièces simples, rideaux et lampes
                chassis("x", .05, f[0][0], f[0][1], z, z + 2.42, f[0][4], m); chassis("x", .05, f[1][0], f[1][1], z, z + 2.42, f[1][4], m); a0, a1 = x0 + .12, x1 - .12
                bloc(a0, .12, z, a1, 5.4, z + .01, m["parquet"], 0); bloc(a0, 5.4, z, a1, 5.5, z + 2.72, m["mur"] if (k + g) % 2 else m["ardoise_m"], 0); bloc(a0, .12, z + 2.72, a1, 5.4, z + 2.75, m["plafond"], 0); xc = 7.1 if not g else L - 7.1; bloc(xc - .06, .12, z, xc + .06, 5.4, z + 2.72, m["mur"], 0); [bloc(a, .12, z, a + .02, 5.4, z + 2.72, m["mur"], 0) for a in (a0, a1 - .02)]
                for j, q in enumerate(f):
                    if (k * 3 + g + j) % 4 != 3: xx = q[0] + (.08 if (k + j) % 2 else (q[1] - q[0]) * .62); rideau(xx, xx + (q[1] - q[0]) * .30, .32, z + .02, z + 2.6, m["voile"], 9, .05, k * 7 + g + j)
                    cx = (q[0] + q[1]) / 2; allume = (k * 5 + g * 3 + j * 2) % 5 != 0
                    if allume: point((cx, 2.6, z + 2.2), 90 if j == 0 else 50, 6, .15); tour([(.001, .10), (.16, 0), (.13, .22), (.001, .24)], m["ligne"], (cx, 2.6, z + 2.1), 20); cylindre((cx, 2.6, z + 2.34), (cx, 2.6, z + 2.72), .005, m["noir"], 6)
                sx = f[0][0] + 1.2; bloc(sx, 3.6, z, sx + 2.4, 4.6, z + .42, m["tissu"], .06, 3); bloc(sx, 4.4, z, sx + 2.4, 4.7, z + .85, m["tissu"], .06, 3); bloc(sx + .5, 5.36, z + 1.2, sx + 1.9, 5.39, z + 2.1, tableau(f"art_i{k % 4}", base.ACTIFS + f"/art{k % 4}.png"), 0); bx = f[1][0] + .2; bloc(bx, 3.0, z, bx + 1.6, 5.2, z + .5, m["mur"], .06, 3)
            # balcon : dalle fine, garde-corps en verre et laiton, jardinière, claustra en bois
            b0, b1 = (.35, 10.95) if not g else (L - 10.95, L - .35); prof = 2.05 if (k + g) % 2 else 1.65
            bloc(b0, -prof, z - .22, b1, 0, z - .02, m["dalle"], .01); bloc(b0 - .002, -prof - .012, z - .21, b1 + .002, -prof, z - .03, m["laiton"], 0); bloc(b0 + .05, -prof + .05, z - .02, b1 - .05, -.02, z + .0, W, 0)
            for i in range(6): u = b0 + .06 + i * (b1 - b0 - .12) / 6; bloc(u + .01, -prof + .06, z + .03, u + (b1 - b0 - .12) / 6 - .01, -prof + .072, z + 1.02, m["vitrage"], 0)
            bloc(b0 + .04, -prof + .04, z + 1.02, b1 - .04, -prof + .09, z + 1.06, m["laiton"], .004); [bloc(u, -prof + .06, z + .0, u + .012, -.02, z + 1.02, m["vitrage"], 0) for u in (b0 + .06, b1 - .07)]
            bloc(b0 + .06, -prof + .05, z - .236, b1 - .06, -prof + .08, z - .222, m["ligne"], 0); surface(((b0 + b1) / 2, -prof / 2, z + ET - .26), 9.5, .5, 26, 0) if k < N else None
            j0 = b0 + .3 if (k + g) % 2 else b1 - 3.3; bloc(j0, -prof + .12, z, j0 + 3.0, -prof + .50, z + .46, m["ardoise_m"], .01); bloc(j0 + .05, -prof + .16, z + .42, j0 + 2.95, -prof + .46, z + .465, m["terre"], 0); [actif(n, j0 + .3 + i * .6, -prof + .31, z + .42, 73 * i + k * 40, .55 * TOUFFE[n]) for i in range(5) for n in [("shrub_02", "shrub_03", "shrub_01")[(i + k) % 3]]]
            c0 = 6.45 if (k % 2) else 6.75; c0 = c0 if not g else L - c0 - 1.5
            for i in range(15): bloc(c0 + i * .10, -prof + .16, z, c0 + i * .10 + .045, -prof + .24, z + ET - .24, W, .002)
            for zz in (z + .06, z + ET - .32): bloc(c0 - .01, -prof + .17, zz, c0 + 1.47, -prof + .23, zz + .06, B, 0)
            if (k, g) != (1, 0): u = (b0 + 2.2 if (k + g) % 2 else b0 + 3.6) if not g else b0 + 6.8; actif("outdoor_table_chair_set_01", u, -prof / 2 + .1, z, 40 * k, .8, recentre=True)
        # bandeau d'étage et angle ardoise
        bloc(-.05, -.05, z - .30, C0, 0, z - .22, m["dalle"], 0); bloc(C1, -.05, z - .30, L + .05, 0, z - .22, m["dalle"], 0)
    # rez-de-chaussée : pierre et vitrines
    for g in (0, 1):
        x0, x1 = (0, C0) if not g else (C1, L); v = miroir([(.9, 5.2, .25, 3.0, 3), (6.3, 10.5, .25, 3.0, 3)], g); paroi("x", -.0, .20, x0, x1, 0, RDC - .22, [q[:4] for q in v], m["pierre"]); paroi("y", 0 if not g else L - .2, .2 if not g else L, 0, P + .12, 0, RDC - .22, [], m["pierre_y"]); bloc(x0, P, 0, x1, P + .2, RDC - .22, m["pierre"], 0)
        for j, q in enumerate(v): chassis("x", .08, *q, m); a, b = q[0] - .2, q[1] + .2; bloc(a, .2, 0, b, 3.6, .02, m["sol"], 0); bloc(a, 3.6, 0, b, 3.7, 3.3, (m["noyer"], m["mur"], m["ardoise_m"], m["noyer"])[j + 2 * g], 0); bloc(a - .05, .2, 0, a, 3.6, 3.3, m["mur"], 0); bloc(b, .2, 0, b + .05, 3.6, 3.3, m["mur"], 0); bloc(a, .2, 3.3, b, 3.6, 3.33, m["plafond"], 0); [bloc(a + .3, y, 3.285, b - .3, y + .06, 3.3, m["ligne"], 0) for y in (1.0, 2.6)]; surface(((a + b) / 2, 1.8, 3.26), 3.4, 1.6, 150, 30); bloc((a + b) / 2 - 1.1, 2.3, 0, (a + b) / 2 + 1.1, 2.9, .95, m["pierre"], .01); actif("ceramic_vase_04", (a + b) / 2 + .6, 2.6, .95, 0, 1.2)
    # cage d'escalier : grande paroi vitrée toute hauteur, porche d'entrée
    for a, b in ((C0, C0 + .45), (C1 - .30, C1)): bloc(a, -.35, 0, b, .15, HT + .9, m["ardoise_m"], .01)
    for k in range(0, N): z = niveau(k + 1) if k else RDC; chassis("x", .06, C0 + .45, C1 - .30, z, z + ET - .02, 4, m)
    chassis("x", .06, C0 + .45, C1 - .30, 2.55, RDC, 4, m); chassis("x", .06, C0 + .45, 12.55, 0, 2.55, 1, m); chassis("x", .06, 14.35, C1 - .30, 0, 2.55, 1, m)
    bloc(C0 - .5, -2.7, 2.72, C1 + .3, 0, 2.94, m["ardoise_m"], .01); bloc(C0 - .4, -2.6, 2.705, C1 + .2, -.02, 2.72, W, 0); [bloc(C0 + .1, y, 2.695, C1 - .3, y + .05, 2.707, m["ligne"], 0) for y in (-2.1, -1.1)]; surface((13.5, -1.5, 2.68), 3.6, 1.6, 70, 4); [bloc(x, -2.62, 0, x + .10, -2.52, 2.72, m["laiton"], .004) for x in (C0 - .35, C1 + .05)]
    for k in range(2, N + 1): z = niveau(k); bloc(C0, .15, z - .22, C1, P, z, m["dalle"], 0); bloc(C0 + .1, 3.4, z, C1 - .1, 3.5, z + ET - .22, m["mur"], 0); point((13.6, 1.8, z + 2.6), 60, 4, .15)
    # toiture : acrotère, pergola en bois
    bloc(0, 0, HT, L, P + .12, HT + .06, m["dalle"], 0); [paroi(a, *q, HT, HT + .75, [], E) for a, *q in (("x", 0, .14, 0, C0), ("x", 0, .14, C1, L), ("x", P - .02, P + .12, 0, L), ("y", 0, .14, 0, P), ("y", L - .14, L, 0, P))]; bloc(-.06, -.06, HT + .75, L + .06, .2, HT + .81, m["laiton"], .003)
    for x in (2.0, 5.2, 8.4): [bloc(x, y, HT, x + .12, y + .12, HT + 2.7, B, .003) for y in (.6, 4.6)]; bloc(x, .3, HT + 2.7, x + .12, 5.0, HT + 2.86, B, .003)
    for i in range(24): bloc(1.7 + i * .3, .2, HT + 2.86, 1.7 + i * .3 + .07, 5.1, HT + 2.98, W, .002)
    # jardin, allée, trottoir et rue
    X0, X1, Y0 = -20, 47, -17; bloc(X0, Y0, -.3, X1, 24, -.02, m["pelouse"], 0); bloc(11.6, Y0, -.1, 15.4, 0, 0, m["pave"], 0); bloc(-1.6, -3.4, -.1, L + 1.6, 0, -.002, m["pave"], 0); [bloc(x, Y0, -.05, x + .08, -3.4, .02, m["laiton"], 0) for x in (11.52, 15.4)]
    bloc(X0, Y0 - 3.2, -.25, X1, Y0, .0, m["pave"], 0); bloc(X0, Y0 - 3.4, -.3, X1, Y0 - 3.2, .0, m["dalle"], .02); bloc(X0, Y0 - 13, -.4, X1, Y0 - 3.4, -.14, m["bitume"], 0); [bloc(x, Y0 - 8.3, -.141, x + 2.2, Y0 - 8.15, -.135, m["dalle"], 0) for x in range(-18, 46, 5)]
    for a, b in ((X0, 11.0), (16.0, X1)): bloc(a, Y0 - .1, 0, b, Y0 + .16, .75, m["pierre"], .01); bloc(a, Y0 - .13, .75, b, Y0 + .19, .81, m["dalle"], .005); [bloc(a + (b - a - .5) * i / 5, Y0 - .16, 0, a + (b - a - .5) * i / 5 + .5, Y0 + .22, 1.25, m["ardoise_m"], .01) for i in range(6)]
    for x in (10.7, 15.8): bloc(x, Y0 - .3, 0, x + .55, Y0 + .3, 2.0, m["ardoise_m"], .01); bloc(x + .05, Y0 - .31, 1.62, x + .5, Y0 - .29, 1.68, m["ligne"], 0); point((x + .27, Y0 - .5, 1.6), 20, 0, .08)
    for x, y, lx in ((1.2, -6.2, 9.4), (16.6, -6.2, 9.4), (1.2, -12.6, 9.4), (16.6, -12.6, 9.4)): bloc(x, y, 0, x + lx, y + 1.5, .42, m["pierre"], .015); bloc(x + .12, y + .12, .36, x + lx - .12, y + 1.38, .43, m["terre"], 0); [actif(n, x + .6 + i * (lx - 1.2) / 11, y + .75 + (.25 if i % 2 else -.25), .38, 61 * i, .9 * TOUFFE[n]) for i in range(12) for n in [("shrub_02", "shrub_03", "shrub_02", "shrub_01")[i % 4]]]
    for i, (x, y, k, e) in enumerate(((-5.5, -8.5, 1, 1.35), (6, -9.4, 2, 1.0), (21.5, -9.4, 3, 1.05), (33, -8, 1, 1.4), (-9, 4, 2, 1.5), (37, 5, 2, 1.5), (-14, -13, 2, 1.3), (42, -13, 1, 1.35), (6, 16, 1, 1.6), (21, 17, 2, 1.6))): actif(f"island_tree_0{k}", x, y, -.05, 47 * i, e, recentre=True)
    for i in range(6): [(bloc(x, -15.4 + i * 2.5, 0, x + .1, -15.3 + i * 2.5, .55, B, .003), bloc(x - .002, -15.402 + i * 2.5, .42, x + .102, -15.298 + i * 2.5, .50, m["ligne"], 0), point((x + .05, -15.35 + i * 2.5, .46), 8, 0, .06)) for x in (11.2, 15.7)]
    for x in (2.8, 23.2): [bloc(x - .9, y - .25, .38, x + .9, y + .25, .45, W, .01) for y in (-4.4,)]; [bloc(x + d - .08, -4.6, 0, x + d + .08, -4.2, .38, m["pierre"], .005) for d in (-.6, .6)]


def entree():
    """Hall du rez-de-chaussée, escalier et palier du premier."""
    m = matieres(); z1 = RDC; x0, x1 = C0 + .02, C1 - .02; S = m["sol"]
    bloc(x0, .1, -.2, x1, P, 0, S, 0); bloc(x0, P - .1, 0, x1, P, z1 + 2.95, m["mur"], 0); bloc(x1 - .06, .2, 0, x1, P, z1 + 2.95, m["pierre_y"], 0); paroi("y", x0, x0 + .02, .2, P, 0, z1 + 2.95, [(5.72, 6.68, z1, z1 + 2.12)], m["mur"])
    # palier du premier, percé au-dessus de l'escalier
    bloc(x0, .6, z1 - .24, XS0 - .06, P - .1, z1, S, 0); bloc(XS0 - .06, YS1, z1 - .24, x1, P - .1, z1, S, 0); bloc(x0, .6, z1 - .26, XS0 - .06, P - .1, z1 - .24, m["plafond"], 0); bloc(x0, .2, z1 + 2.95, x1, P, z1 + 3.05, m["plafond"], 0)
    h, g = z1 / MARCHES, (YS1 - YS0) / (MARCHES - 1)
    for i in range(MARCHES - 1): y = YS0 + i * g; bloc(XS0, y - .02, (i + 1) * h - .06, XS1, y + g + .02, (i + 1) * h, m["bois"], .004); bloc(XS0 + .25, y + .02, (i + 1) * h - .20, XS1 - .25, y + g, (i + 1) * h - .06, m["bronze"], 0); bloc(XS1 + .0, y + .08, (i + 1) * h + .10, XS1 + .02, y + .2, (i + 1) * h + .13, m["ligne"], 0)
    # garde-corps en verre, main courante en laiton
    def rampe(p, q):
        (y0, a), (y1, b) = p, q; v = [(XS0 - .03, y0, a + .02), (XS0 - .03, y1, b + .02), (XS0 - .03, y1, b + .98), (XS0 - .03, y0, a + .98)]; maille("bloc", v, [(0, 1, 2, 3)], m["vitrage"]); tuyau([(XS0 - .03, y0, a + 1.0), (XS0 - .03, y1, b + 1.0)], .022, m["laiton"])
    rampe((YS0, .1), (YS1, z1)); bloc(XS0 - .05, .65, z1, XS0 - .035, YS1, z1 + 1.0, m["vitrage"], 0); bloc(XS0 - .07, .65, z1 + 1.0, XS0 - .015, YS1, z1 + 1.04, m["laiton"], .003); bloc(x0, .60, z1, XS0 - .05, .615, z1 + 1.0, m["vitrage"], 0); bloc(x0, .58, z1 + 1.0, XS0 - .05, .635, z1 + 1.04, m["laiton"], .003)
    # hall : boîtes aux lettres en noyer, banc, tapis, plantes, tableau
    bloc(x0 + .02, 2.0, .55, x0 + .30, 4.2, 1.95, m["noyer"], .004); [bloc(x0 + .30, 2.05 + i * .36, .60 + j * .33, x0 + .306, 2.05 + i * .36 + .33, .60 + j * .33 + .30, m["laiton"], .002) for i in range(6) for j in range(4)]; bloc(x0 + .02, 2.0, 1.95, x0 + .32, 4.2, 1.98, m["ligne"], 0)
    bloc(x0 + .05, 5.2, .36, x0 + .55, 7.4, .44, m["bois"], .01); [bloc(x0 + .1, y, 0, x0 + .5, y + .08, .36, m["bronze"], .003) for y in (5.4, 7.1)]; bloc(x0 + .025, 5.5, 1.15, x0 + .05, 7.1, 2.35, tableau("art_h", base.ACTIFS + "/art3.png"), 0); bloc(12.1, 1.0, 0, 13.6, 3.0, .012, m["tissu"], .004)
    from appartement import plante; pm = {"ceramique": m["ardoise_m"], "terre": m["terre"]}; plante(13.4, P - .6, pm, "pachira_aquatica_01", "a", 1.25, .24, .5, 60); plante(15.3, 1.2, pm, "pachira_aquatica_01", "d", 1.15, .24, .5, 160); plante(x0 + .45, P - .55, pm, "pachira_aquatica_01", "d", 1.1, .22, .45, 20, z=z1); plante(XS0 - .5, 1.05, pm, "pachira_aquatica_01", "a", 1.0, .2, .42, 90, z=z1)
    for y in (1.6, 4.4, 7.2): bloc(11.9, y, z1 - .275, 13.4, y + .05, z1 - .26, m["ligne"], 0); surface((12.6, y, z1 - .29), 1.4, .1, 34, 14)
    for y in (2.0, 5.0, 8.0): bloc(12.0, y, z1 + 2.935, 15.2, y + .05, z1 + 2.95, m["ligne"], 0); surface((13.6, y, z1 + 2.92), 3, .1, 50, 16)
    for i, (x, y) in enumerate(((14.8, 3.4), (14.6, 4.4), (15.0, 5.4), (14.7, 6.4))): zz = z1 + 1.9 - i * .22; cylindre((x, y, zz + .2), (x, y, z1 + 2.95), .004, m["laiton"], 6); tour([(.001, -.12)] + [(.12 * math.sin(math.pi * j / 14), -.12 * math.cos(math.pi * j / 14)) for j in range(1, 14)] + [(.001, .12)], m["ligne"], (x, y, zz), 28); point((x, y, zz - .16), 16, 3, .1)
    bloc(x0 + .015, 5.60, z1, x0 + .03, 5.72, z1 + 2.24, m["noyer"], 0); bloc(x0 + .015, 6.68, z1, x0 + .03, 6.80, z1 + 2.24, m["noyer"], 0); bloc(x0 + .015, 5.60, z1 + 2.12, x0 + .03, 6.80, z1 + 2.24, m["noyer"], 0)


def logement():
    """Le logement réaliste de appartement.py, portes ouvertes."""
    import appartement as ap
    vraie = ap.porte
    def porte(axe, a0, a1, de, vers, m, ouverte=0, gonds=0, **k): return vraie(axe, a0, a1, de, vers, m, {5.44: -88, 6.84: 88 if de > 7 else 80}.get(a0, -88), gonds, **k)
    ap.porte = porte; ap.construire([base.ACTIFS + f"/art{i}.png" for i in range(4)], bpy.data.collections["decor"]); ap.porte = vraie
    # le jour : les baies éclairent franchement, et les lampes restent un peu allumées comme sur une photo d'annonce
    base.LAMPES[:] = [(d, max(j, .35 * n), n) for d, j, n in base.LAMPES]; J = (1.0, .96, .90)
    for x, z, y, tx, ty, w, v in ((3.65, 1.3, .9, 5.0, 2.1, 230, 1), (9.3, 1.3, .9, 2.0, 2.1, 110, 1), (2.05, 1.65, 9.9, 2.0, 1.0, 80, -1), (5.55, 2.0, 9.9, 1.5, .5, 40, -1), (9.05, 1.6, 9.9, 2.0, 1.2, 90, -1)): base.surface((x, y, z), tx, ty, 0, w, J, (0, v, -.12))
    m = matieres(); bloc(.35, -2.05, -.22, 10.95, 0, -.02, m["dalle"], .01); bloc(.4, -1.97, -.02, 10.9, .13, .014, m["bois"], 0); bloc(.35, -2.05, 2.95, 10.95, .0, 3.1, m["dalle"], 0)
    bloc(.9, .0, 2.42, 10.5, .12, 2.75, m["enduit"], 0)
