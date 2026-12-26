"""Un étage meublé : entrée, salon, cuisine, deux chambres, douche. Sol fini à z = 0, façade sur rue à y = 0."""
from base import *

H = 2.72           # hauteur sous plafond
X1, Y1 = 11.3, 10.5


def matieres():
    m = {}
    m["mur"] = peinture("mur", "#efe9dc"); m["plafond"] = peinture("plafond", "#f7f5f0")
    m["mur_ch1"] = peinture("mur_ch1", "#d9d2c3"); m["mur_ch2"] = peinture("mur_ch2", "#e9dcc0")
    m["sol"] = marbre("sol", "#e6dfd2", "#b5a68f", (0.8, 0.8), rug=0.07, dens=0.9, force=0.42)
    m["sol_v"] = marbre("sol_v", "#e6dfd2", "#b5a68f", None, rug=0.10, dens=0.9, force=0.42)
    m["marbre"] = marbre("marbre", "#f1eee8", "#8b8a88", None, rug=0.05, dens=1.0, force=0.55)
    m["bain_x"] = marbre("bain_x", "#ece7dd", "#a4978a", (0.6, 1.2), axes=(0, 2), rug=0.06, dens=0.9, force=0.5)
    m["bain_y"] = marbre("bain_y", "#ece7dd", "#a4978a", (0.6, 1.2), axes=(1, 2), rug=0.06, dens=0.9, force=0.5)
    m["bain_sol"] = marbre("bain_sol", "#7b8288", "#4e565d", (0.3, 0.6), rug=0.32, dens=1.6, force=0.5, joint="#5c6267", decale=0.5)
    m["zellige"] = marbre("zellige", "#eee6d3", "#cbbf a5".replace(" ", ""), (0.2, 0.065), axes=(0, 2), rug=0.12, dens=3.0, force=0.5, joint="#cfc7b5", decale=0.5)
    m["zellige_y"] = marbre("zellige_y", "#eee6d3", "#cbbfa5", (0.2, 0.065), axes=(1, 2), rug=0.12, dens=3.0, force=0.5, joint="#cfc7b5", decale=0.5)
    r = math.radians(90)
    m["chene"] = photo("chene", "oak_veneer_01", 1.6, relief=0.25, sat=0.8, val=0.95, rug=0.9)
    m["chene_v"] = photo("chene_v", "oak_veneer_01", 1.6, relief=0.25, sat=0.8, val=0.95, rug=0.9, tourne=(0, r, 0))
    m["noyer"] = photo("noyer", "european_walnut_veneer_04", 1.4, teinte="#5d4330", relief=0.25, contraste=2.4, rug=0.8)
    m["ardoise"] = uni("laque_ardoise", ARDOISE, 0.38, k=0.75); m["blanc"] = uni("laque_blanche", "#f3f0e9", 0.32)
    m["porte"] = m["chene_v"]; m["cadre"] = uni("alu", "#15181d", 0.38, 0.7); m["noir"] = uni("noir_mat", "#111214", 0.45)
    m["laiton"] = uni("laiton", "#c79a55", 0.24, 1.0); m["chrome"] = uni("chrome", "#e6e8ea", 0.06, 1.0); m["inox"] = uni("inox", "#b9bbbd", 0.28, 1.0)
    m["miroir"] = uni("miroir", "#f3f5f5", 0.03, 1.0); m["verre"] = vitre(); m["ceramique"] = uni("ceramique", "#f6f5f2", 0.07, Coat=0.6)
    m["ecran"] = uni("ecran", "#050608", 0.09); m["verre_noir"] = uni("verre_noir", "#08090b", 0.05)
    m["lin"] = photo("lin", "rough_linen", 0.5, teinte="#d9d0bf", relief=0.8, Sheen=0.3); m["lin_blanc"] = photo("lin_blanc", "cotton_jersey", 0.4, teinte="#f2eee6", relief=0.6, Sheen=0.25)
    m["canape"] = photo("canape", "poly_wool_herringbone", 0.5, teinte="#c9beab", relief=0.9, contraste=0.8, Sheen=0.35)
    m["velours"] = photo("velours", "velour_velvet", 0.6, teinte="#42535f", relief=0.8, Sheen=0.9); m["velours_or"] = photo("velours_or", "velour_velvet", 0.6, teinte="#b98f45", relief=0.8, Sheen=0.8)
    m["lin_ardoise"] = photo("lin_ardoise", "rough_linen", 0.5, teinte="#5a6b78", relief=0.9, Sheen=0.3); m["plaid"] = photo("plaid", "waffle_pique_cotton", 0.35, teinte="#b9935a", relief=1.2, Sheen=0.3)
    m["eponge"] = photo("eponge", "waffle_pique_cotton", 0.25, teinte="#efe9dd", relief=1.5, Sheen=0.4); m["eponge2"] = photo("eponge2", "waffle_pique_cotton", 0.25, teinte="#5d6e7a", relief=1.5, Sheen=0.4)
    m["tapis"] = photo("tapis", "poly_wool_herringbone", 0.9, teinte="#ddd3c0", relief=2.0, contraste=1.5, Sheen=0.4); m["tapis2"] = photo("tapis2", "poly_wool_herringbone", 0.9, teinte="#8d8371", relief=2.0, contraste=1.4, Sheen=0.4)
    m["voile"] = voilage(); m["led_chaud"] = lueur("led_chaud", "#ffca8c", 0.0, 9.0); m["abat"] = lueur("abat", "#ffd9a6", 0.35, 7.0)
    m["terre"] = uni("terre", "#241b14", 0.95); m["osier"] = photo("osier", "rough_linen", 0.12, teinte="#a88455", relief=2.0)
    return m


def mur(axe, a0, a1, de, vers, trous, mat_bas, mat_haut=None, h=H + 0.13):
    """Mur plein percé d'ouvertures (de, a, bas, haut). mat_bas : face a0 ; mat_haut : face a1."""
    ep = [(a0, a1, mat_bas)] if mat_haut in (None, mat_bas) else [(a0, (a0 + a1) / 2, mat_bas), ((a0 + a1) / 2, a1, mat_haut)]
    for b0, b1, mt in ep:
        def b(u0, u1, z0, z1):
            if u1 - u0 < 1e-4 or z1 - z0 < 1e-4: return
            bloc(u0, b0, z0, u1, b1, z1, mt, 0) if axe == "x" else bloc(b0, u0, z0, b1, u1, z1, mt, 0)
        p = de
        for u0, u1, z0, z1 in sorted(trous): b(p, u0, 0, h); b(u0, u1, 0, z0); b(u0, u1, z1, h); p = u1
        b(p, vers, 0, h)


def plinthe(axe, a, sens, de, vers, mat, trous=()):
    p = de
    for u0, u1 in [*sorted(trous), (vers, vers)]:
        if u0 - p > 0.02: bloc(p, a, 0, u0, a + sens * 0.012, 0.085, mat, 0.0015) if axe == "x" else bloc(a, p, 0, a + sens * 0.012, u0, 0.085, mat, 0.0015)
        p = u1


def baie(x0, x1, z0, z1, y, n, m, ouvrant=None, fixe=0.055):
    """Menuiserie en aluminium dans un mur parallèle à la rue."""
    c, v = m["cadre"], m["verre"]; f = 0.05
    for a in ((x0, z0, x1, z0 + f), (x0, z1 - f, x1, z1), (x0, z0, x0 + f, z1), (x1 - f, z0, x1, z1)): bloc(a[0], y, a[1], a[2], y + 0.09, a[3], c)
    l = (x1 - x0 - 2 * f) / n
    for i in range(n):
        a, d = x0 + f + i * l, y + (0.012 if i % 2 else 0.045); b = a + l
        for q in ((a, z0 + f, b, z0 + f + fixe), (a, z1 - f - fixe, b, z1 - f), (a, z0 + f, a + fixe, z1 - f), (b - fixe, z0 + f, b, z1 - f)): bloc(q[0], d, q[1], q[2], d + 0.032, q[3], c)
        bloc(a + fixe - .005, d + 0.013, z0 + f + fixe - .005, b - fixe + .005, d + 0.019, z1 - f - fixe + .005, v, 0)


def fenetre_y(x, y0, y1, z0, z1, n, m):
    c, v = m["cadre"], m["verre"]; f = 0.05
    for a in ((y0, z0, y1, z0 + f), (y0, z1 - f, y1, z1), (y0, z0, y0 + f, z1), (y1 - f, z0, y1, z1)): bloc(x, a[0], a[1], x + 0.07, a[2], a[3], c)
    for i in range(1, n): k = y0 + (y1 - y0) * i / n; bloc(x + .01, k - .03, z0 + f, x + .06, k + .03, z1 - f, c)
    bloc(x + .03, y0 + f - .005, z0 + f - .005, x + .036, y1 - f + .005, z1 - f + .005, v, 0)


def porte(axe, a0, a1, de, vers, m, ouverte=0, gonds=0, h=2.12, mat=None):
    """Bloc-porte en chêne avec poignée ; `ouverte` en degrés."""
    mat = mat or m["porte"]; e = 0.055; am, b0, b1 = (a0 + a1) / 2, min(a0, a1) - 0.012, max(a0, a1) + 0.012
    def q(u0, v0, z0, u1, v1, z1, mt, ch=0.002): return bloc(u0, v0, z0, u1, v1, z1, mt, ch) if axe == "x" else bloc(v0, u0, z0, v1, u1, z1, mt, ch)
    q(de, b0, 0, de + 0.03, b1, h, mat); q(vers - 0.03, b0, 0, vers, b1, h, mat); q(de, b0, h - 0.03, vers, b1, h, mat)
    for s, bb in ((-1, b0), (1, b1)): q(de - e, bb, 0, de + .004, bb + s * .012, h + e, mat); q(vers - .004, bb, 0, vers + e, bb + s * .012, h + e, mat); q(de - e, bb, h - .004, vers + e, bb + s * .012, h + e, mat)
    avant = len(COURANTE[0].objects); u0, u1 = de + .033, vers - .033
    q(u0, am - .02, .006, u1, am + .02, h - .033, mat, .003)
    for z in (0.55, 1.05, 1.55): q(u0 + .001, am - .0212, z, u1 - .001, am + .0212, z + .006, m["laiton"], 0)
    k = u1 - .07 if gonds == 0 else u0 + .07; s = -1 if gonds == 0 else 1
    for d in (-1, 1):
        A = lambda u, v, z: (u, v, z) if axe == "x" else (v, u, z)
        cylindre(A(k, am + d * .02, 1.02), A(k, am + d * .028, 1.02), .026, m["laiton"]); cylindre(A(k, am + d * .028, 1.02), A(k, am + d * .062, 1.02), .009, m["laiton"]); tuyau([A(k, am + d * .062, 1.02), A(k + s * .13, am + d * .062, 1.02)], .009, m["laiton"])
    if ouverte:
        g = u0 if gonds == 0 else u1; piv = Vector((g, am, 0) if axe == "x" else (am, g, 0)); M = Matrix.Translation(piv) @ Matrix.Rotation(math.radians(ouverte), 4, "Z") @ Matrix.Translation(-piv)
        for o in list(COURANTE[0].objects)[avant:]: o.matrix_world = M @ o.matrix_world


def plafond_led(x0, y0, x1, y1, m, bord=0.45, creux=0.11, force=30):
    """Faux plafond avec gorge lumineuse."""
    P = m["plafond"]
    for a in ((x0, y0, x1, y0 + bord), (x0, y1 - bord, x1, y1), (x0, y0 + bord, x0 + bord, y1 - bord), (x1 - bord, y0 + bord, x1, y1 - bord)): bloc(a[0], a[1], H, a[2], a[3], H + 0.035, P, 0)
    bloc(x0, y0, H + creux, x1, y1, H + creux + .02, P, 0); L = m["led_chaud"]; r = 0.07; z = H + 0.045
    a0, b0, a1, b1 = x0 + bord - r, y0 + bord - r, x1 - bord + r, y1 - bord + r
    for q in ((a0, b0, a1, b0 + .012), (a0, b1 - .012, a1, b1), (a0, b0, a0 + .012, b1), (a1 - .012, b0, a1, b1)): bloc(q[0], q[1], z, q[2], q[3], z + .006, L, 0)
    lx, ly = a1 - a0, b1 - b0
    for p, tx, ty in (((x0 + x1) / 2, b0, 0), lx, .02), (((x0 + x1) / 2, b1, 0), lx, .02), ((a0, (y0 + y1) / 2, 0), .02, ly), ((a1, (y0 + y1) / 2, 0), .02, ly): surface((p[0], p[1], z + .012), tx, ty, force * max(tx, ty) / 10, 0, vers=(0, 0, 1))


def plante(x, y, m, mod="pachira_aquatica_01", lettre="a", ech=1.0, pot=0.21, hp=0.42, tourne=0, mat=None, z=0):
    r = pot; mat = mat or m["ceramique"]
    tour([(r * .72, 0), (r * .78, .01), (r, hp * .55), (r * 1.0, hp - .01), (r * .985, hp), (r * .93, hp), (r * .92, hp - .05), (.001, hp - .05)], mat, (x, y, z)); tour([(.001, hp - .055), (r * .93, hp - .055), (r * .93, hp - .045), (.001, hp - .035)], m["terre"], (x, y, z))
    actif(mod, x, y, z + hp - .05, tourne, ech, garde=[f"leaves_{lettre}", f"bark_{lettre}"] if lettre else None, recentre=True)


def tissu_sim(nom, x, y, z, rot, mat, ech=1.0):
    k = "tx_" + nom
    if k not in base_tx:
        with bpy.data.libraries.load(os.path.join(ACTIFS, "textiles.blend")) as (s, d): d.objects = s.objects
        for o in d.objects: base_tx["tx_" + o.name.split(".")[0].replace("_ok", "")] = o
    o = base_tx[k].copy(); o.data = o.data.copy(); o.data.materials.clear(); o.data.materials.append(mat)
    if not any(q.type == "SUBSURF" for q in o.modifiers): q = o.modifiers.new("s", "SUBSURF"); q.levels = q.render_levels = 1
    o.location = (x, y, z); o.rotation_euler = [math.radians(a) for a in rot]; o.scale = (ech,) * 3; o.hide_viewport = o.hide_render = False
    return pose(o)
base_tx = {}


def lit(xt, yc, larg, m, linge, plaid, coussins, genre):
    """Lit deux places, tête contre un mur à droite (x = xt), pied vers la gauche."""
    L = 2.0; g = "grand" if larg > 1.7 else "moyen"; x0 = xt - L
    bloc(x0 - .03, yc - larg / 2 - .03, .12, xt, yc + larg / 2 + .03, .34, genre["base"], .02, 4)
    for a in (x0 + .12, xt - .2):
        for b in (-1, 1): cylindre((a, yc + b * (larg / 2 - .12), 0), (a, yc + b * (larg / 2 - .12), .12), .022, m["noyer"])
    coussin(x0, yc - larg / 2, .33, xt, yc + larg / 2, .555, m["lin_blanc"], .06, .008, .001)
    # la simulation regarde +y vers la tête ; on la tourne pour regarder +x
    tissu_sim("couette_" + g, x0 + 1.0, yc, .0, (0, 0, -90), linge); tissu_sim("plaid_" + g, x0 + 1.0, yc, .0, (0, 0, -90), plaid)
    for i, s in enumerate((-1, 1)):
        y = yc + s * larg * .245
        tissu_sim("oreiller", xt - .21, y, .74, (0, -62, 90 * 0), genre["taie"], 1.0).rotation_euler = (math.radians(90), math.radians(4 * s), math.radians(-90)); COURANTE[0].objects[-1].rotation_euler.x = math.radians(68)
        tissu_sim("oreiller", xt - .36, y + .02 * s, .71, (58, 3 * s, -90), m["lin_blanc"], .97)
    for i, (n, y, mt, dx, e) in enumerate(coussins): tissu_sim(n, xt - .54 - dx, yc + y, .69 + (.02 if "carre" in n else -.03), (62, 4 - 6 * i, -90 + 5 * i), mt, e)


def suspension(x, y, z0, z1, m, r=.075, h=.17, nuit=9):
    cylindre((x, y, z1 - .02), (x, y, z1), .045, m["laiton"]); cylindre((x, y, z0 + h), (x, y, z1), .0025, m["noir"], 8)
    tour([(r * .35, h), (r * .4, h - .004), (r * .95, h * .25), (r, 0), (r * .96, 0), (r * .9, h * .25), (r * .33, h - .012)], m["laiton"], (x, y, z0)); tour([(.001, .02), (.028, .03), (.032, .055), (.02, .085), (.001, .092)], m["abat"], (x, y, z0), 24)
    point((x, y, z0 + .0), nuit, 0, .025)


def structure(m):
    M, S = m["mur"], m["sol"]
    bloc(.12, .12, -.02, X1, Y1 - .12, 0, S, 0)
    # murs extérieurs : enduit dehors (posé avec la façade), peinture dedans
    mur("x", .12, .25, .12, X1, [(1.0, 6.3, 0, 2.42)], M) if False else None
    mur("x", .12, .25, .12, 7.1, [(1.0, 6.3, 0, 2.42)], M); mur("x", .12, .25, 7.1, X1, [(8.2, 10.4, 0, 2.42)], m["mur_ch1"])
    mur("y", .12, .25, .25, Y1 - .25, [(7.35, 9.0, 1.12, 2.2)], M)
    mur("x", Y1 - .25, Y1 - .12, .12, 6.9, [(1.0, 3.1, 1.12, 2.2), (4.75, 6.35, 1.75, 2.32)], M); mur("x", Y1 - .25, Y1 - .12, 6.9, X1, [(8.0, 10.1, .9, 2.25)], m["mur_ch2"])
    # cloisons
    mur("x", 5.44, 5.56, .25, 7.1, [(.95, 3.75, 0, 2.42), (4.6, 6.3, 0, 2.42)], M); mur("x", 5.44, 5.56, 7.1, X1 - .1, [(8.0, 8.9, 0, 2.12)], m["mur_ch1"], M)
    mur("y", 7.04, 7.16, .25, 5.5, [], M, m["mur_ch1"]); mur("y", 4.14, 4.26, 5.5, Y1 - .25, [], M)
    mur("x", 6.84, 6.96, 4.2, 6.9, [(5.1, 5.95, 0, 2.12)], M); mur("x", 6.84, 6.96, 6.9, X1 - .1, [(8.0, 8.9, 0, 2.12)], M, m["mur_ch2"])
    mur("y", 6.84, 6.96, 6.9, Y1 - .25, [], M, m["mur_ch2"]); mur("y", X1 - .13, X1, .25, 5.5, [], m["mur_ch1"]); mur("y", X1 - .13, X1, 5.5, 6.9, [(5.72, 6.68, 0, 2.12)], M); mur("y", X1 - .13, X1, 6.9, Y1 - .25, [], m["mur_ch2"])
    v = m["sol_v"]
    for a in (("x", .25, 1, .25, 7.04, [(1.0, 6.3)]), ("x", 5.44, -1, .25, 7.04, [(.95, 3.75), (4.6, 6.3)]), ("y", .25, 1, .25, 5.44, []), ("y", 7.04, -1, .25, 5.44, []), ("x", 5.56, 1, 4.26, 11.17, [(4.6, 6.3), (7.94, 8.96)]), ("x", 6.84, -1, 4.26, 11.17, [(5.04, 6.01), (7.94, 8.96)]),
              ("y", 4.26, 1, 5.56, 6.84, []), ("x", .25, 1, 7.16, 11.17, [(8.2, 10.4)]), ("y", 7.16, 1, .25, 5.44, []), ("x", 5.44, -1, 7.16, 11.17, [(7.94, 8.96)]), ("y", 11.17, -1, .25, 5.44, []), ("y", 11.17, -1, 6.96, 10.25, []), ("x", 10.25, -1, 6.96, 11.17, []), ("y", 6.96, 1, 6.96, 10.25, []), ("x", 6.96, 1, 6.96, 11.17, [(7.94, 8.96)])):
        plinthe(a[0], a[1], a[2], a[3], a[4], v, a[5])
    # plafonds
    plafond_led(.25, .25, 7.04, 5.44, m, .5, force=60); plafond_led(7.16, .25, 11.17, 5.44, m, .42, force=36); plafond_led(6.96, 6.96, 11.17, 10.25, m, .4, force=26)
    for a in ((.12, 5.44, 4.26, 10.4), (4.14, 5.44, 11.3, 6.96), (4.14, 6.84, 6.96, 10.4)): bloc(a[0], a[1], H, a[2], a[3], H + .02, m["plafond"], 0)
    # menuiseries
    baie(1.0, 6.3, 0, 2.42, .13, 4, m); baie(8.2, 10.4, 0, 2.42, .13, 2, m); baie(1.0, 3.1, 1.12, 2.2, Y1 - .23, 2, m); baie(4.75, 6.35, 1.75, 2.32, Y1 - .23, 2, m); baie(8.0, 10.1, .9, 2.25, Y1 - .23, 2, m); fenetre_y(.13, 7.35, 9.0, 1.12, 2.2, 2, m)
    porte("x", 5.44, 5.56, 8.0, 8.9, m, 0); porte("x", 6.84, 6.96, 5.1, 5.95, m, 62, 0); porte("x", 6.84, 6.96, 8.0, 8.9, m, 0); porte("y", X1 - .13, X1, 5.72, 6.68, m, 0, 1, mat=m["noyer"])


def salon(m, art):
    # canapé d'angle, dos au mur de gauche
    T = m["canape"]; x0, y0, y1 = .36, .95, 4.25
    bloc(x0, y0 + .03, .10, x0 + .92, y1 - .03, .27, T, .02, 4); bloc(x0 + .5, y1 - 1.02, .10, x0 + 1.72, y1 - .03, .27, T, .02, 4)
    for p in ((x0 + .08, y0 + .1), (x0 + .84, y0 + .1), (x0 + .08, y1 - .1), (x0 + 1.62, y1 - .1), (x0 + 1.62, y1 - .92)): cylindre((*p, 0), (*p, .1), .02, m["noyer"])
    coussin(x0, y0 - .02, .14, x0 + .92, y0 + .2, .60, T, .07, .012, .004, 1); coussin(x0, y0 + .2, .14, x0 + .2, y1, .80, T, .07, .01, .004, 2)
    l = (y1 - 1.02 - y0 - .2) / 2
    for i in range(2):
        a = y0 + .205 + i * l; coussin(x0 + .2, a, .26, x0 + .95, a + l - .01, .455, T, .055, .028, .005, 3 + i); coussin(x0 + .17, a + .02, .43, x0 + .38, a + l - .03, .84, T, .08, .035, .008, 5 + i)
    coussin(x0 + .2, y1 - 1.015, .26, x0 + 1.75, y1, .455, T, .055, .022, .005, 7); coussin(x0 + .17, y1 - .99, .43, x0 + .38, y1 - .03, .84, T, .08, .035, .008, 8)
    tissu_sim("coussin_carre", x0 + .50, y0 + .48, .68, (68, 8, 82), m["velours"], .98); tissu_sim("coussin_carre", x0 + .57, y0 + .92, .66, (62, -6, 96), m["velours_or"], .86)
    tissu_sim("coussin_carre", x0 + .50, y1 - .62, .68, (66, 10, 84), m["lin_blanc"], .98); tissu_sim("coussin_long", x0 + .62, y1 - .5, .61, (60, -4, 92), m["velours"], .95)
    actif("throw_pillows_01", x0 + .60, y0 + 1.98, .44, 86, .84, garde=["pillow01"], recentre=True, incl=(-6, 0))
    # tapis, tables, fauteuils
    bloc(1.05, .95, 0, 4.45, 3.75, .014, m["tapis"], .006); actif("coffee_table_round_01", 2.45, 2.15, .014, 20, .92); tour([(.001, .43), (.19, .43), (.20, .435), (.20, .445), (.19, .45), (.001, .45)], m["noyer"], (3.1, 2.75, .0)); cylindre((3.1, 2.75, .014), (3.1, 2.75, .43), .016, m["laiton"]); cylindre((3.1, 2.75, .014), (3.1, 2.75, .03), .13, m["laiton"])
    actif("ceramic_vase_04", 3.05, 2.72, .45, 30, .6, mats={"*": m["ceramique"]})
    actif("modern_arm_chair_01", 4.35, 1.2, .0, -118, .92, mats=None); actif("modern_arm_chair_01", 4.55, 2.85, .0, -72, .92)
    actif("ceramic_vase_02", 2.35, 2.3, .465, 0, .62, mats={"*": m["ceramique"]}); actif("calathea_orbifolia_01", 2.35, 2.3, .59, 40, .5, garde=["01_c"], recentre=True); actif("wooden_bowl_01", 2.72, 1.98, .465, 0, .85)
    # deux livres posés
    for i, (c, l_, w_) in enumerate((("#3d4c57", .27, .20), ("#d8cdb6", .24, .17))): bloc(2.15, 1.83, .466 + i * .027, 2.15 + l_, 1.83 + w_, .49 + i * .027, uni(f"livre{i}", c, .5), .002)
    # mur de télévision, sur la cloison
    for k in range(66): bloc(7.0, 1.0 + k * .045, .0, 7.04, 1.0 + k * .045 + .028, H, m["noyer"], .001, 1)
    actif("modern_wooden_cabinet", 6.76, 2.5, .0, -90, 1.0); bloc(6.955, 1.72, .98, 6.985, 3.28, 1.88, m["noir"], .004); panneau(6.954, 1.728, .988, 6.954, 3.272, 1.872, m["ecran"])
    actif("ceramic_vase_01", 6.74, 1.5, .68, 0, .8, mats={"*": m["ardoise"]}); actif("potted_plant_04", 6.74, 3.5, .68, 0, .9)
    # lampadaire, plantes, tableau, rideaux
    cylindre((.62, .62, 0), (.62, .62, .02), .14, m["laiton"]); cylindre((.62, .62, .02), (.62, .62, 1.5), .011, m["laiton"]); tour([(.19, 0), (.15, .30), (.147, .30), (.187, 0)], lueur("abatjour", "#ffe2b8", .15, 2.6), (.62, .62, 1.42)); point((.62, .62, 1.55), 28, 0, .06)
    plante(6.55, .72, m, lettre="d", ech=.98, tourne=60, mat=m["ceramique"]); plante(.72, 4.95, m, "pachira_aquatica_01", "a", 1.0, .19, .4, 200, m["ardoise"])
    for i, (a, b, c) in enumerate(((1.35, 2.35, art[0]), (2.6, 3.6, art[1]))):
        z0, z1 = 1.22, 2.22; bloc(.25, a, z0, .275, b, z1, m["chene"], .003); o = panneau(.276, b - .03, z0 + .03, .276, a + .03, z1 - .03, tableau(f"art{i}", c))
    bloc(.6, .33, 2.62, 6.75, .43, H, m["plafond"], 0)
    rideau(1.75, 5.35, .40, .02, 2.66, m["voile"], 8.5, .035, 1); rideau(.62, 1.5, .47, .015, 2.66, m["lin"], 9, .05, 2); rideau(5.75, 6.7, .47, .015, 2.66, m["lin"], 9, .05, 3)
    actif("ceiling_fan", 3.6, 2.6, H + .11, 25, .92); clim(6.98, 4.55, 2.28, m, "y")
    for x, y in ((.5, 1.2), (.5, 3.2), (.5, 4.9), (2.6, 5.19), (4.9, 5.19), (6.78, 1.4), (6.78, 3.6)): spot_encastre(x, y, H, 16)
    # console et chaise longue côté passage : bout de mur entre cuisine et entrée
    actif("side_table_01", 4.17, 5.18, 0, 0, .75); actif("ceramic_vase_03", 4.17, 5.2, .415, 20, .9, mats={"*": m["ceramique"]}); panneau(3.93, 5.436, 1.15, 4.42, 5.436, 1.85, tableau("art2", art[2]))


def clim(x, y, z, m, axe="y"):
    c = m["blanc"]
    bloc(x - .2, y - .42, z, x + .05, y + .42, z + .29, c, .035, 5) if axe == "y" else bloc(x - .42, y - .2, z, x + .42, y + .05, z + .29, c, .035, 5)
    bloc(x - .195, y - .38, z - .003, x - .09, y + .38, z + .004, m["noir"], 0) if axe == "y" else bloc(x - .38, y - .195, z - .003, x + .38, y - .09, z + .004, m["noir"], 0)


def cuisine(m):
    A, B, P = m["ardoise"], m["chene_v"], m["marbre"]; zt = .90
    def facades_x(x0, x1, y, z0, z1, n, mt, d=-1):  # portes face à la rue
        l = (x1 - x0) / n
        for i in range(n): bloc(x0 + i * l + .0018, y, z0 + .0018, x0 + (i + 1) * l - .0018, y + d * .02, z1 - .0018, mt, .0015)
    def facades_y(y0, y1, x, z0, z1, n, mt, d=1):
        l = (y1 - y0) / n
        for i in range(n): bloc(x, y0 + i * l + .0018, z0 + .0018, x + d * .02, y0 + (i + 1) * l - .0018, z1 - .0018, mt, .0015)
    yb, xg = 10.25, .25
    # meubles bas du fond et de gauche
    bloc(xg, yb - .58, .1, 3.5, yb, .84, m["noir"], 0); bloc(xg, yb - .53, 0, 3.5, yb, .1, m["noir"], 0); facades_x(.85, 3.45, yb - .58, .1, .81, 5, A)
    bloc(xg, 6.3, .1, xg + .58, yb, .84, m["noir"], 0); bloc(xg, 6.3, 0, xg + .53, yb, .1, m["noir"], 0); facades_y(6.3, 9.65, xg + .58, .1, .46, 5, A); facades_y(6.3, 9.65, xg + .58, .463, .81, 5, A)
    # plan de travail en marbre, percé pour l'évier
    e0, e1, f0, f1 = 1.62, 2.42, yb - .50, yb - .10
    for a in ((xg, yb - .62, e0, yb), (e1, yb - .62, 3.5, yb), (e0, yb - .62, e1, f0), (e0, f1, e1, yb), (xg, 6.28, xg + .62, yb - .62)): bloc(a[0], a[1], .86, a[2], a[3], zt, P, .0008, 1)
    I = m["inox"]; bloc(e0 - .01, f0 - .01, .68, e1 + .01, f1 + .01, .685, I, 0)
    for a in ((e0 - .01, f0 - .01, e0, f1 + .01), (e1, f0 - .01, e1 + .01, f1 + .01), (e0, f0 - .01, e1, f0), (e0, f1, e1, f1 + .01)): bloc(a[0], a[1], .68, a[2], a[3], .885, I, 0)
    cylindre((2.02, f1 - .2, .685), (2.02, f1 - .2, .69), .045, m["chrome"]); x = 2.02; y = yb - .055
    tuyau([(x, y, zt), (x, y, zt + .24), (x, y, zt + .34), (x, y - .06, zt + .41), (x, y - .15, zt + .41), (x, y - .21, zt + .34), (x, y - .215, zt + .27)], .012, m["laiton"]); cylindre((x, y, zt), (x, y, zt + .06), .022, m["laiton"]); tuyau([(x + .02, y, zt + .045), (x + .085, y - .01, zt + .075)], .006, m["laiton"])
    # crédence, étagère, meubles hauts de part et d'autre de la fenêtre de gauche
    bloc(xg, yb - .008, zt, 3.5, yb, 1.12, m["zellige"], 0); bloc(xg, 6.3, zt, xg + .008, yb, 1.12, m["zellige_y"], 0)
    for a, b in ((zt + .2, 7.35), (zt + .2, 0)): pass
    bloc(xg, 6.3, 1.12, xg + .008, 7.33, 1.5, m["zellige_y"], 0); bloc(xg, 9.02, 1.12, xg + .008, yb, 1.5, m["zellige_y"], 0); bloc(3.12, yb - .008, 1.12, 3.5, yb, 2.3, m["zellige"], 0); bloc(xg, yb - .008, 1.12, .98, yb, 2.3, m["zellige"], 0)
    bloc(xg, 6.3, 1.5, xg + .34, 7.30, H, B, .001); facades_y(6.3, 7.30, xg + .34, 1.5, H, 2, B); bloc(xg + .03, 6.34, 1.494, xg + .3, 7.26, 1.5, m["led_chaud"], 0); surface((xg + .17, 6.8, 1.49), .05, .9, 7)
    # plaque de cuisson à gauche sous la fenêtre, avec ses foyers
    bloc(xg + .07, 7.75, zt, xg + .57, 8.55, zt + .006, m["verre_noir"], .002)
    for a, b, r in ((.2, 7.95, .075), (.2, 8.32, .095), (.44, 7.95, .095), (.44, 8.32, .075)):
        tuyau([(xg + a + r * math.cos(t * math.pi / 8), b + r * math.sin(t * math.pi / 8), zt + .0062) for t in range(16)], .0007, uni("trait", "#8b8f94", .4), True)
    # colonnes four, réfrigérateur et rangement contre la cloison de droite
    xd = 4.14; bloc(xd - .62, 6.3, .1, xd, yb, 2.42, m["noir"], 0); bloc(xd - .57, 6.3, 0, xd, yb, .1, m["noir"], 0); bloc(xd - .62, 6.3, 2.42, xd, yb, H, B, .001); bloc(xd - .64, 6.28, 0, xd, 6.3, H, B, .001)
    def col(y0, y1, z0, z1, mt, ch=.0015): bloc(xd - .64, y0 + .0018, z0 + .0018, xd - .62, y1 - .0018, z1 - .0018, mt, ch)
    col(6.3, 6.9, .1, 1.3, B); col(6.3, 6.9, 1.3, 2.42, B); col(7.5, 8.1, .1, .62, B); col(7.5, 8.1, 1.82, 2.42, B); col(8.1, 8.7, .1, 2.42, B); col(8.7, 9.3, .1, 2.42, B); col(9.3, 9.65, .1, 2.42, B)
    col(6.9, 7.5, .1, .78, I, .003); col(6.9, 7.5, .78, 2.42, I, .003)
    for a, b in ((.40, .72), (.86, 1.5)): cylindre((xd - .685, 7.45, a), (xd - .685, 7.45, b), .008, m["inox"]); [cylindre((xd - .685, 7.45, q), (xd - .64, 7.45, q), .005, m["inox"], 12) for q in (a + .03, b - .03)]
    for z0, z1 in ((.62, 1.22), (1.22, 1.82)):
        col(7.5, 8.1, z0, z1, m["verre_noir"], .003); cylindre((xd - .69, 7.56, z1 - .14), (xd - .69, 8.04, z1 - .14), .009, m["inox"]); [cylindre((xd - .69, q, z1 - .14), (xd - .64, q, z1 - .14), .006, m["inox"], 12) for q in (7.6, 8.0)]
        bloc(xd - .6405, 7.70, z1 - .085, xd - .6395, 7.90, z1 - .045, lueur("heure", "#cfe4ff", .6, .9), 0)
    for y0 in (6.86, 8.66, 8.74): bloc(xd - .652, y0 - .012, 1.0, xd - .64, y0, 1.4, m["laiton"], .001)
    # îlot
    i0, i1, j0, j1 = 1.72, 2.62, 6.75, 8.75; bloc(i0 + .28, j0 + .04, .08, i1 - .02, j1 - .04, .86, A, .001); bloc(i0 + .3, j0 + .06, 0, i1 - .05, j1 - .06, .08, m["noir"], 0)
    for k in range(int((j1 - j0 - .08) / .04)): bloc(i0 + .262, j0 + .042 + k * .04, .08, i0 + .28, j0 + .042 + k * .04 + .024, .86, m["chene_v"], .001, 1)
    facades_y(j0 + .04, j1 - .04, i1 - .02, .1, .84, 4, A); bloc(i0, j0, .86, i1, j1, zt, P, .0015); bloc(i0, j0, 0, i1, j0 + .04, .86, P, .0008, 1); bloc(i0, j1 - .04, 0, i1, j1, .86, P, .0008, 1)
    for y, t in ((7.2, 84), (7.75, 96), (8.3, 88)): actif("bar_chair_round_01", i0 - .12, y, 0, t + 90, .9)
    for y in (7.2, 7.75, 8.3): suspension((i0 + i1) / 2, y, 1.72, H, m, .095, .2, 13)
    actif("wooden_bowl_01", 2.25, 7.35, zt, 30, 1.0); [actif(n, 2.25 + a, 7.35 + b, zt + c, t, 1, recentre=True) for n, a, b, c, t in (("lemon", -.05, .02, .03, 20), ("food_lime_01", .05, .03, .025, 90), ("lemon", .01, -.05, .035, 140), ("food_lime_01", -.01, .06, .03, 200), ("lemon", .02, .01, .075, 260))]
    actif("wooden_cutting_board", xg + .3, 9.15, zt, 90, .95); actif("bananas", 2.3, 8.2, zt, 25, .85, garde=["bunch"], recentre=True); actif("ceramic_vase_02", 3.2, yb - .25, zt, 0, .8, mats={"*": m["ceramique"]}); actif("anthurium_botany_01", 3.2, yb - .25, zt + .2, 0, .9, garde=["01_a"], recentre=True)
    actif("jug_01", xg + .25, 7.0, zt, 200, 1.0, mats={"*": m["ceramique"]}); actif("tea_set_01", xg + .3, 6.55, zt, 60, 1.0, garde=["teapot"], recentre=True); actif("potted_plant_04", .55, yb - .25, zt, 0, .85)
    for i in range(3): tour([(.001, 0), (.07, .002), (.10, .02), (.103, .028), (.098, .026), (.068, .008), (.001, .007)], m["ceramique"], (1.25, yb - .3, zt + i * .012))
    for x, y in ((1.2, 6.0), (3.0, 6.0), (1.2, 7.7), (3.15, 7.7), (1.2, 9.4), (3.15, 9.4)): spot_encastre(x, y, H, 15)


def chambre1(m, art):
    xt, yc = 11.09, 2.72
    for k in range(5): coussin(11.09, .78 + k * .776, .12, 11.17, .78 + (k + 1) * .776 - .006, 1.32, m["velours"], .03, .012, .002, k)
    bloc(11.1, .72, 1.32, 11.17, 4.72, 1.345, m["laiton"], .002)
    lit(xt, yc, 1.8, m, m["lin_blanc"], m["plaid"], [("coussin_carre", -.42, m["velours"], 0, .95), ("coussin_carre", .42, m["velours"], 0, .95), ("coussin_long", 0, m["velours_or"], .13, .95)], {"base": m["lin"], "taie": m["lin_ardoise"]})
    for s in (-1, 1):
        y = yc + s * 1.24; bloc(xt - .40, y - .25, .30, xt, y + .25, .50, m["noyer"], .004); bloc(xt - .402, y - .245, .398, xt - .399, y + .245, .402, m["noir"], 0); suspension(xt - .22, y, 1.05, H, m, .07, .16, 7)
    tour([(.001, 0), (.05, 0), (.055, .1), (.05, .13), (.045, .13), (.045, .01), (.001, .01)], m["ceramique"], (xt - .2, yc - 1.32, .5)); actif("fern_02", xt - .2, yc - 1.32, .6, 0, .34, garde=["02_d"], recentre=True)
    for i, c in enumerate(("#52616d", "#cbb88f")): bloc(xt - .33, yc + 1.12, .5 + i * .022, xt - .13, yc + 1.38, .52 + i * .022, uni(f"livre_c{i}", c, .5), .002)
    bloc(8.35, .95, 0, 10.6, 4.5, .014, m["tapis"], .006)
    # banc au pied, fauteuil, tableau, rideaux
    coussin(8.42, yc - .65, .34, 8.84, yc + .65, .46, m["velours_or"], .045, .012, .003, 4); [cylindre((a, yc + b, 0), (a, yc + b, .35), .013, m["laiton"]) for a in (8.48, 8.78) for b in (-.58, .58)]
    actif("modern_arm_chair_01", 7.72, .95, 0, 145, .92); plante(10.78, .62, m, "pachira_aquatica_01", "a", .95, .17, .36, 30, m["ceramique"])
    for i, a in enumerate((1.98, 2.9)): bloc(11.145, a - .02, 1.6, 11.17, a + .56, 2.3, m["chene"], .003); panneau(11.144, a, 1.62, 11.144, a + .54, 2.28, tableau(f"art{i + 1}b", art[i + 1]))
    bloc(7.4, .33, 2.62, 11.17, .43, H, m["plafond"], 0); rideau(8.5, 10.15, .40, .02, 2.66, m["voile"], 8.5, .035, 11); rideau(7.7, 8.4, .47, .015, 2.66, m["lin_ardoise"], 9, .05, 12); rideau(10.2, 10.95, .47, .015, 2.66, m["lin_ardoise"], 9, .05, 13)
    # armoire toute hauteur
    bloc(9.25, 4.86, 0, 11.17, 5.44, H, m["blanc"], 0); [bloc(9.25 + i * .48 + .002, 4.838, .06, 9.25 + (i + 1) * .48 - .002, 4.86, 2.6, m["chene_v"], .002) for i in range(4)]; [bloc(9.25 + a, 4.826, .95, 9.25 + a + .012, 4.838, 1.55, m["laiton"], .001) for a in (.45, .498, 1.41, 1.458)]
    clim(9.2, 5.41 - .001, 2.36, m, "x") if False else clim(7.19, 2.4, 2.3, m, "g")
    for x, y in ((7.37, 1.2), (7.37, 3.2), (7.37, 5.2), (10.96, .9), (10.96, 4.5)): spot_encastre(x, y, H, 12)


def chambre2(m, art):
    xt, yc = 11.10, 8.62
    bloc(11.12, 7.25, .1, 11.17, 9.98, 1.15, m["chene"], .003); [bloc(11.119, 7.25 + i * .6825, .1, 11.121, 7.253 + i * .6825, 1.15, m["noir"], 0) for i in range(1, 4)]
    lit(xt, yc, 1.6, m, m["lin_blanc"], m["lin_ardoise"], [("coussin_carre", -.35, m["velours_or"], 0, .9), ("coussin_carre", .36, m["lin"], 0, .9), ("coussin_long", 0, m["velours"], .13, .92)], {"base": m["chene"], "taie": m["lin"]})
    for s in (-1, 1):
        y = yc + s * 1.12; bloc(xt - .38, y - .22, .28, xt + .02, y + .22, .46, m["chene"], .004); bloc(xt - .382, y - .215, .368, xt - .379, y + .215, .372, m["noir"], 0)
        tour([(.001, 0), (.06, 0), (.075, .05), (.06, .16), (.02, .2), (.012, .24), (.001, .24)], m["ceramique"], (xt - .19, y, .46)); tour([(.13, .22), (.10, .42), (.098, .42), (.127, .22)], lueur("abatjour2", "#ffe2b8", .12, 3.2), (xt - .19, y, .46)); point((xt - .19, y, .78), 9, 0, .04)
    bloc(8.2, 7.4, 0, 10.6, 9.85, .014, m["tapis2"], .006)
    bloc(11.145, 8.05, 1.45, 11.17, 9.2, 2.2, m["chene"], .003); panneau(11.144, 8.08, 1.48, 11.144, 9.17, 2.17, tableau("art3", art[3]))
    # bureau contre la cloison de gauche, sous des étagères
    bloc(6.96, 8.35, .73, 7.5, 9.85, .755, m["chene"], .003); [bloc(a, b, 0, a + .03, b + .03, .73, m["noir"], .002) for a in (6.99, 7.45) for b in (8.38, 9.79)]
    actif("dining_chair_02", 7.72, 9.05, 0, -90 + 12, .88, mats=None); actif("ceramic_vase_03", 7.15, 9.65, .755, 10, .8, mats={"*": m["ceramique"]}); [bloc(7.05 + i * .036, 8.47, .755, 7.08 + i * .036, 8.65, .755 + h, uni(f"dos{i}", c, .55), .002) for i, (c, h) in enumerate((("#52616d", .24), ("#d9ccb0", .22), ("#a07c42", .25), ("#efe9dc", .21), ("#2b333b", .23)))]
    for z in (1.45, 1.85): bloc(6.96, 8.45, z, 7.18, 9.75, z + .03, m["chene"], .002)
    actif("potted_plant_04", 7.07, 8.7, 1.48, 0, .9); actif("ceramic_vase_01", 7.07, 9.5, 1.48, 0, .7, mats={"*": m["ardoise"]}); actif("ceramic_vase_02", 7.07, 8.75, 1.88, 0, .7, mats={"*": m["laiton"]}); [bloc(6.98, 9.1 + i * .034, 1.88, 7.14, 9.13 + i * .034, 1.88 + h, uni(f"dos{i}", "#fff", .55), .002) for i, h in enumerate((.22, .24, .2, .23))]
    bloc(7.5, 10.07, 2.62, 10.6, 10.17, H, m["plafond"], 0); rideau(8.25, 9.85, 10.10, .02, 2.66, m["voile"], 8.5, .035, 21); rideau(7.55, 8.2, 10.03, .015, 2.66, m["lin"], 9, .05, 22); rideau(9.95, 10.6, 10.03, .015, 2.66, m["lin"], 9, .05, 23)
    for x, y in ((7.2, 7.3), (9.0, 7.16), (10.9, 7.3), (10.97, 9.9), (7.2, 9.9)): spot_encastre(x, y, H, 11)


def douche(m):
    x0, x1, y0, y1 = 4.26, 6.84, 6.96, 10.25; ys = 9.2; e = .012; T = H
    bloc(x0, y0, 0, x1, y1, .006, m["bain_sol"], 0)
    bloc(x0, y0, 0, x0 + e, y1, T, m["bain_y"], 0); bloc(x1 - e, y0, 0, x1, y1, T, m["bain_y"], 0)
    for a in ((x0, 0, 4.75, T), (6.35, 0, x1, T), (4.75, 0, 6.35, 1.75), (4.75, 2.32, 6.35, T)): bloc(a[0], y1 - e, a[1], a[2], y1, a[3], m["bain_x"], 0)
    for a in ((x0, 0, 5.05, T), (6.0, 0, x1, T), (5.05, 2.17, 6.0, T)): bloc(a[0], y0, a[1], a[2], y0 + e, a[3], m["bain_x"], 0)
    # douche à l'italienne : paroi, caniveau, colonne de pluie
    bloc(x0 + e, ys, .006, 5.75, ys + .008, 2.05, m["verre"], 0); bloc(x0 + e, ys - .006, .006, x0 + e + .02, ys + .014, 2.05, m["noir"], .001); bloc(x0 + e, ys - .002, 2.05, 5.75, ys + .01, 2.062, m["noir"], .001); bloc(5.75, ys - .002, .006, 5.762, ys + .01, 2.062, m["noir"], .001); bloc(x0 + e, ys - .006, .006, 5.76, ys + .014, .018, m["noir"], .001)
    bloc(4.6, y1 - .16, .006, 6.5, y1 - .09, .009, m["inox"], .001); xx, C = x0 + e, m["laiton"]; yy = 9.75
    tuyau([(xx, yy, 1.05), (xx + .05, yy, 1.05)], .012, C); cylindre((xx + .05, yy - .15, 1.05), (xx + .05, yy + .15, 1.05), .02, C); tuyau([(xx + .05, yy, 1.05), (xx + .05, yy, 1.9), (xx + .05, yy, 2.14), (xx + .10, yy, 2.18), (xx + .44, yy, 2.18)], .010, C); cylindre((xx + .44, yy, 2.18), (xx + .44, yy, 2.135), .016, C); tour([(.001, .012), (.125, .012), (.128, .006), (.125, 0), (.001, 0)], C, (xx + .44, yy, 2.123))
    cylindre((xx + .065, yy + .2, 1.55), (xx + .10, yy + .2, 1.60), .02, C); cylindre((xx + .06, yy + .2, 1.38), (xx + .085, yy + .2, 1.57), .011, C); tuyau([(xx + .06, yy + .2, 1.38), (xx + .08, yy + .22, 1.0), (xx + .1, yy + .15, .72), (xx + .07, yy + .06, .8), (xx + .05, yy + .03, 1.03)], .006, m["inox"])
    # niche avec flacons
    n0, n1 = 9.42, 9.98; bloc(x1 - e - .001, n0, 1.05, x1 - e + .001, n1, 1.40, m["bain_sol"], 0); bloc(x1 - e - .09, n0, 1.05, x1 - e, n1, 1.062, m["marbre"], .001)
    for i, (r, h, mt) in enumerate(((.03, .17, m["noir"]), (.028, .15, m["ceramique"]), (.032, .12, m["laiton"]))): tour([(.001, 0), (r, 0), (r, h * .8), (r * .4, h * .88), (r * .4, h), (.001, h)], mt, (x1 - e - .045, 9.55 + i * .12, 1.062), 24)
    # vasque sur meuble suspendu, à droite
    xd = x1 - e; a, b = 7.42, 8.72; bloc(xd - .48, a, .48, xd, b, .80, m["noyer"], .003); bloc(xd - .4815, a, .638, xd - .479, b, .642, m["noir"], 0); bloc(xd - .50, a - .01, .80, xd, b + .01, .83, m["marbre"], .0015)
    yc = (a + b) / 2; tour([(.001, 0), (.13, 0), (.17, .02), (.195, .115), (.197, .125), (.188, .125), (.183, .115), (.155, .03), (.12, .018), (.001, .016)], m["ceramique"], (xd - .26, yc, .83), 64); cylindre((xd - .26, yc, .846), (xd - .26, yc, .85), .025, C)
    tuyau([(xd - .001, yc, 1.10), (xd - .15, yc, 1.10), (xd - .20, yc, 1.095), (xd - .205, yc, 1.05)], .011, C); cylindre((xd, yc, 1.10), (xd - .008, yc, 1.10), .03, C); cylindre((xd, yc + .13, 1.10), (xd - .045, yc + .13, 1.10), .02, C); cylindre((xd, yc + .13, 1.10), (xd - .008, yc + .13, 1.10), .03, C)
    n = 64; R = .42; z = 1.62  # miroir rond rétroéclairé
    v = [(xd - .035, yc + R * math.cos(6.2832 * i / n), z + R * math.sin(6.2832 * i / n)) for i in range(n)]; maille("miroir", v, [tuple(range(n))], m["miroir"]); tuyau(v, .007, C, True); tuyau([(xd - .015, yc + (R - .03) * math.cos(6.2832 * i / n), z + (R - .03) * math.sin(6.2832 * i / n)) for i in range(n)], .006, lueur("halo", "#ffdcb0", .8, 30.0), True)
    tour([(.001, 0), (.04, 0), (.04, .11), (.015, .125), (.012, .15), (.001, .15)], m["noir"], (xd - .13, a + .16, .83), 24); actif("potted_plant_04", xd - .2, b - .18, .83, 0, .8); [coussin(xd - .42, a + .14, .50 - .50 + .04 + i * .07, xd - .08, a + .62, .105 + i * .07, m["eponge" if i % 2 else "eponge2"], .03, .006, .003, i) for i in range(0)]
    bloc(xd - .46, a + .05, .2, xd, b - .05, .225, m["noyer"], .002); [coussin(xd - .42, a + .15 + q * .55, .226 + i * .062, xd - .08, a + .58 + q * .55, .286 + i * .062, m[("eponge", "eponge2")[(i + q) % 2]], .028, .005, .004, i + 3 * q) for q in (0, 1) for i in range(3)]
    # cuvette suspendue, à gauche
    X, yq = x0 + e, 8.12; bloc(X, yq - .55, 0, X + .16, yq + .55, 1.12, m["bain_y"], .001); bloc(X - .0, yq - .55, 1.12, X + .165, yq + .55, 1.135, m["marbre"], .001); X += .16
    def contour(L, W, r0=.0, n=40):
        p = []
        for i in range(n):
            t = 6.2832 * i / n; c, s = math.cos(t), math.sin(t); k = 2.0 if c > 0 else 4.5
            u = math.copysign(abs(c) ** (2 / k), c); w = math.copysign(abs(s) ** (2 / k), s); p.append(((u * .62 + .38) * L if c > 0 else .38 * L * (1 + u), w * W / 2))
        return p
    def empile(sec, mt, sub=1):
        v = [(X + a_ + d, yq + b_, z_) for z_, L, W, d in sec for a_, b_ in contour(L, W)]; n = 40; f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(sec) - 1) for i in range(n)] + [tuple(range(n))[::-1], tuple((len(sec) - 1) * n + i for i in range(n))]
        o = maille("cuvette", v, f, mt, lisse=True); o.data.set_sharp_from_angle(angle=math.radians(55))
    empile([(.12, .30, .20, 0), (.125, .34, .23, 0), (.20, .42, .29, 0), (.30, .50, .345, 0), (.36, .53, .36, 0), (.385, .535, .362, 0), (.39, .53, .358, 0)], m["ceramique"]); empile([(.393, .50, .355, .02), (.396, .515, .365, .015), (.408, .515, .365, .015), (.411, .505, .355, .018)], m["ceramique"]); empile([(.414, .505, .36, .018), (.417, .515, .368, .013), (.432, .515, .368, .013), (.438, .50, .355, .018)], m["ceramique"])
    bloc(X - .001, yq - .12, .92, X + .006, yq + .12, 1.06, m["laiton"], .003); bloc(X + .004, yq - .10, .94, X + .008, yq - .005, 1.04, m["laiton"], .002); bloc(X + .004, yq + .005, .94, X + .008, yq + .10, 1.04, m["laiton"], .002); actif("ceramic_vase_01", X - .08, yq - .35, 1.135, 0, .6, mats={"*": m["ardoise"]}); actif("fern_02", X - .08, yq + .3, 1.20, 0, .34, garde=["02_a"], recentre=True); tour([(.001, 0), (.05, 0), (.06, .08), (.055, .08), (.045, .01), (.001, .01)], m["ceramique"], (X - .08, yq + .3, 1.135))
    # serviette suspendue
    cylindre((x0 + e + .05, 7.1, 1.35), (x0 + e + .05, 7.5, 1.35), .008, C); rideau(7.13, 7.47, x0 + e + .062, .75, 1.352, m["eponge"], 2.2, .008, 5, axe="y"); rideau(7.13, 7.47, x0 + e + .035, .85, 1.352, m["eponge"], 2.2, .006, 6, axe="y")
    for x, y in ((4.75, 7.6), (6.2, 7.6), (5.5, 8.5), (5.1, 9.75), (6.1, 9.75)): spot_encastre(x, y, H, 15)


def entree(m, art):
    # console au bout du couloir, miroir, tableau, plante
    bloc(9.35, 5.56, .78, 10.75, 5.86, .81, m["noyer"], .003); [bloc(a, 5.58, 0, a + .025, 5.84, .78, m["laiton"], .001) for a in (9.45, 10.62)]; n = 64; v = [(10.05 + .36 * math.cos(6.2832 * i / n), 5.575, 1.55 + .46 * math.sin(6.2832 * i / n)) for i in range(n)]; maille("miroir", v, [tuple(range(n))], m["miroir"]); tuyau(v, .010, m["laiton"], True)
    actif("ceramic_vase_02", 10.5, 5.72, .81, 0, .85, mats={"*": m["ceramique"]}); actif("anthurium_botany_01", 10.5, 5.72, 1.03, 0, .9, garde=["01_a"], recentre=True); actif("wooden_bowl_01", 9.65, 5.71, .81, 40, .8)
    bloc(4.26, 5.75, 1.0, 4.285, 6.65, 2.1, m["chene"], .003); panneau(4.286, 6.62, 1.03, 4.286, 5.78, 2.07, tableau("art3b", art[3])); plante(4.62, 6.52, m, "pachira_aquatica_01", "a", .95, .17, .38, 120, m["ardoise"])
    bloc(6.6, 5.85, 0, 10.9, 6.55, .012, m["tapis2"], .005)
    for x in (5.4, 7.2, 8.45, 9.7, 10.8): spot_encastre(x, 6.2, H, 15)


def construire(art, parent=None):
    c = collection("appartement", parent); m = matieres()
    structure(m); salon(m, art); cuisine(m); chambre1(m, art); chambre2(m, art); douche(m); entree(m, art)
    return c, m
