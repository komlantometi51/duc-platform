"""Parties communes de la tour : hall, ascenseur panoramique, piscine sur le toit, salle de sport, salon et parking.
Chaque scène est construite seule, puis photographiée de jour et de nuit.
python communes.py -- largeur échantillons hall:jour piscine:nuit ...
Mêmes repères que l'appartement : x à droite, y vers le fond, z en haut ; la façade vitrée est en y = 0, le dehors vers y négatif."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from base import *
import base, rendu

VUES = {  # position, cible, focale (mm), exposition jour, exposition nuit, partie de la photo placée face aux vitres
    "hall": ((-4.10, 12.90, 1.62), (7.20, 1.10, 1.30), 19, .15, -.35, .620),
    "ascenseur": ((.80, .86, 1.56), (-.34, -2.0, 1.38), 18, .25, -.30, .650),
    "piscine": ((7.35, 13.60, 1.62), (1.30, -2.0, 1.15), 20, -.05, -.30, .680),
    "sport": ((-4.60, 8.00, 1.56), (6.40, 2.40, 1.15), 19, .85, .15, .712),
    "salon": ((8.40, 1.20, 1.56), (-3.00, 9.60, 1.24), 19, .30, -.25, .730),
    "parking": ((9.60, 15.60, 1.62), (-1.20, 1.60, 1.20), 20, -.10, -.10, .500),
}


def matieres():
    """Les mêmes matières partout : le hall, le salon et la piscine doivent sembler du même immeuble."""
    m = {}
    m["sol"] = marbre("c_sol", "#ece6da", "#b79f7c", (1.2, 1.2), rug=.045, dens=.55, force=.62, joint="#cfc6b6")
    m["calacatta"] = marbre("c_cala", "#f3efe7", "#a08a6b", (1.55, 3.2), axes=(0, 2), rug=.05, dens=.55, force=.85, joint="#d8cfc0")
    m["calacatta_y"] = marbre("c_cala_y", "#f3efe7", "#a08a6b", (1.55, 3.2), axes=(1, 2), rug=.05, dens=.55, force=.85, joint="#d8cfc0")
    m["marbre"] = marbre("c_marbre", "#f3efe7", "#a08a6b", None, rug=.05, dens=.8, force=.8)
    m["nero"] = marbre("c_nero", "#17181a", "#b9a684", None, rug=.06, dens=.8, force=.55)
    m["travertin"] = marbre("c_trav", "#d9cdb8", "#b29a79", (.9, .9), rug=.28, dens=1.6, force=.35, joint="#c3b59c")
    m["mur"] = peinture("c_mur", "#efe9dd")
    m["plafond"] = peinture("c_plafond", "#f6f2e9")
    m["beton"] = photo("c_beton", "grey_plaster", 3.2, teinte="#b9b5ad", relief=.5)
    m["bronze"] = uni("c_bronze", "#4a3a2a", .30, .9)
    m["laiton"] = uni("c_laiton", "#6b5330", .22, 1.0)
    m["noir"] = uni("c_noir", "#15161a", .45, .2)
    m["inox"] = uni("c_inox", "#3b3d42", .22, 1.0)
    m["noyer"] = photo("c_noyer", "european_walnut_veneer_04", 1.5, relief=.5, rug=.85, Coat=.25, Coat_Rough=.22)
    m["chene"] = photo("c_chene", "white_oak_veneer", 1.2, relief=.5, rug=.9)
    m["pont"] = marbre("c_pont", "#b9ad9b", "#8f8270", (.6, 1.2), rug=.35, dens=1.2, force=.35, joint="#6f675b")
    m["teck"] = photo("c_teck", "wood_floor_deck", 2.0, relief=.8, rug=.95, uv=False)
    m["vitrage"] = vitre("c_vitrage", (.97, .985, .98, 1), .55, .0)
    m["miroir"] = uni("c_miroir", "#f2f4f5", .015, 1.0)
    m["ligne"] = lueur("c_ligne", "#ffcf96", 2.2, 9.0)
    m["ligne_f"] = lueur("c_ligne_f", "#cfe4ff", 2.0, 7.0)
    m["bleu"] = lueur("c_bleu", "#9fd8e8", 1.0, 6.0)
    m["canape"] = boucle("c_canape", "#ebe3d5")
    m["velours"] = photo("c_velours", "velour_velvet", .6, teinte="#4a5c69", relief=.8, Sheen=.9)
    m["tapis"] = boucle("c_tapis", "#cfc4b1", 90, .006, .35)
    m["cuir"] = photo("c_cuir", "rough_linen", .4, teinte="#b99a72", relief=.7)
    m["ceramique"] = uni("c_ceramique", "#efe9dd", .22, 0, Coat=.4)
    m["ardoise"] = uni("c_ardoise", "#536574", .45)
    m["caoutchouc"] = photo("c_caout", "anti_skid_tiles", 1.2, teinte="#2f3238", relief=.6, rug=1.0)
    m["faience"] = photo("c_faience", "long_white_tiles", .9, teinte="#dfe7e4", relief=.4, rug=.6)
    m["bassin"] = photo("c_bassin", "long_white_tiles", .55, teinte="#bcd8d6", relief=.4, rug=.5)
    m["eau"] = eau("c_eau")
    m["verre_noir"] = uni("c_verre_noir", "#0f1114", .08, .3, Coat=.6)
    return m


def boucle(nom, couleur, grain=150, relief=.004, nuage=.22):
    """Laine bouclée unie : petites boucles en relief, couleur à peine irrégulière."""
    if nom in base._mat: return base._mat[nom]
    s = N(nom); co = s.n("TexCoord").outputs["Object"]; v = s.n("TexVoronoi", {"Vector": co, "Scale": grain, "Randomness": 1.0}).outputs[0]; n = s.n("TexNoise", {"Vector": co, "Scale": 5.0, "Detail": 5.0}).outputs[0]
    c = rgb(couleur); col = s.mix(s.n("Clamp", {0: s.math("ADD", s.math("MULTIPLY", v, .55), s.math("MULTIPLY", n, nuage))}).outputs[0], c, tuple(x * .62 for x in c[:3]) + (1,))
    base._mat[nom] = s.met(Base_Color=col, Roughness=.95, Sheen=.35, Normal=s.n("Bump", {"Height": s.math("SUBTRACT", 1.0, v), "Strength": .7, "Distance": relief}).outputs[0]); return base._mat[nom]


def eau(nom):
    """Surface de l'eau : elle reflète le ciel de biais, laisse voir le fond à l'aplomb, et ride un peu."""
    if nom in base._mat: return base._mat[nom]
    s = N(nom); co = s.n("TexCoord").outputs["Object"]
    r1 = s.n("TexNoise", {"Vector": co, "Scale": 7.0, "Detail": 4.0, "Roughness": .6}).outputs[0]
    r2 = s.n("TexNoise", {"Vector": co, "Scale": 40.0, "Detail": 3.0}).outputs[0]
    bump = s.n("Bump", {"Height": s.math("ADD", r1, s.math("MULTIPLY", r2, .3)), "Strength": .22, "Distance": .010}).outputs[0]
    tr = s.n("BsdfTransparent", {0: (.62, .86, .88, 1)}).outputs[0]
    gl = s.n("BsdfGlossy", {"Color": (1, 1, 1, 1), "Roughness": .02, "Normal": bump}).outputs[0]
    f = s.math("ADD", s.math("MULTIPLY", s.n("Fresnel", {"IOR": 1.333, "Normal": bump}).outputs[0], .95), .03)
    s.t.links.new(s.n("MixShader", {0: f, 1: tr, 2: gl}).outputs[0], s.sortie.inputs[0])
    base._mat[nom] = s.m
    return s.m


def facade(m, x0, x1, H, n=6, y=0.0, pleine=True):
    """Façade vitrée du sol au plafond, montants fins en bronze : la même sur toutes les parties communes."""
    B = m["bronze"]
    bloc(x0, y - .10, 0, x1, y + .03, .035, B, .002); bloc(x0, y - .10, H - .05, x1, y + .03, H + .14, B, .002)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n; bloc(x - .028, y - .10, 0, x + .028, y + .03, H, B, .003)
    if pleine:
        for i in range(n):
            p, q = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
            bloc(p + .02, y - .045, .03, q - .02, y - .033, H - .04, m["vitrage"], 0)


def ligne_plafond(x0, y0, x1, y1, m, H, force=(26, 4)):
    """Ligne lumineuse encastrée au plafond, avec la lampe qui va avec."""
    bloc(x0, y0, H - .012, x1, y1, H - .002, m["ligne"], 0)
    surface(((x0 + x1) / 2, (y0 + y1) / 2, H - .03), max(.05, abs(x1 - x0)), max(.05, abs(y1 - y0)), *force)


def plante(x, y, m, nom="pachira_aquatica_01", ech=1.0, rpot=.22, hpot=.45, tour_=0, pot=None):
    """Plante en pot : cache-pot cylindrique et terre sombre."""
    tour([(rpot * .82, 0), (rpot, .04), (rpot, hpot), (rpot - .03, hpot), (rpot - .035, .05), (rpot * .78, .03)], pot or m["ceramique"], (x, y, 0), 48)
    tour([(.001, hpot - .03), (rpot - .04, hpot - .03)], m["noir"], (x, y, 0), 24)
    # ce modèle contient quatre plantes : on n'en garde qu'une, au milieu du pot
    actif(nom, x, y, hpot - .05, tour_, ech, garde=["leaves_a", "bark_a"] if nom.startswith("pachira") else None, recentre=True)


# Hall ---------------------------------------------------------------------------------------------------------
def hall(m):
    """Hall double hauteur : façade vitrée au sud, banque d'accueil en marbre, deux salons, grands arbres."""
    H, X0, X1, PROF = 7.0, -6.4, 9.2, 14.0
    bloc(X0 - .3, -.2, -.35, X1 + .3, PROF + .3, 0, m["sol"], 0)                      # sol
    bloc(X0 - .3, PROF, 0, X1 + .3, PROF + .25, H, m["calacatta"], 0)                  # mur du fond, marbre
    bloc(X0 - .25, -.1, 0, X0, PROF, H, m["mur"], 0); bloc(X1, -.1, 0, X1 + .25, PROF, H, m["mur"], 0)
    bloc(X0 - .3, -.2, H, X1 + .3, PROF + .3, H + .4, m["plafond"], 0)
    facade(m, X0, X1, H, 7)
    # auvent et dalle du premier étage, en retrait : la double hauteur se lit
    bloc(X0, 9.4, 4.3, X1, PROF, 4.45, m["plafond"], .01); bloc(X0, 9.4, 4.45, X1, 9.55, 4.95, m["calacatta"], .004)
    bloc(X0 + .1, 9.3, 4.30, X1 - .1, 9.42, 4.315, m["ligne"], 0); surface((1.4, 9.3, 4.2), 14.0, .12, 30, 5)
    # banque d'accueil : bloc de marbre, socle en retrait éclairé, dosseret en noyer
    ax, bx, ay = -1.2, 4.6, 11.2
    bloc(ax, ay, 0, bx, ay + 1.0, 1.08, m["marbre"], .012, 3); bloc(ax + .06, ay + .04, 0, bx - .06, ay + .96, .10, m["noir"], 0)
    bloc(ax + .08, ay + .02, .10, bx - .08, ay + .06, .115, m["ligne"], 0); surface(((ax + bx) / 2, ay - .1, .12), 5.6, .1, 14, 2, vers=(0, -1, .2))
    bloc(ax, ay - .78, .70, bx, ay, .76, m["marbre"], .01)                              # tablette basse côté visiteur
    bloc(ax - .4, ay + 1.3, 0, bx + .4, ay + 1.46, 3.2, m["noyer"], .006)               # dosseret
    for x in (ax - .1, 1.0, 2.2, bx + .1): bloc(x - .012, ay + 1.28, .05, x + .012, ay + 1.3, 3.15, m["bronze"], 0)
    bloc(ax - .35, ay + 1.26, 2.86, bx + .35, ay + 1.29, 2.88, m["ligne"], 0); surface((1.7, ay + 1.1, 2.9), 6.0, .1, 20, 3, vers=(0, -1, 0))
    # claustra de lames en bronze devant les ascenseurs, à droite
    for i in range(16): y = 2.6 + i * .42; bloc(X1 - .32, y, 0, X1 - .28, y + .20, 4.2, m["bronze"], .004)
    for i in range(3):  # portes d'ascenseur en bronze brossé
        y = 3.4 + i * 1.9; bloc(X1 - .36, y, 0, X1 - .34, y + 1.1, 2.6, m["laiton"], .004); bloc(X1 - .37, y - .06, 0, X1 - .345, y, 2.72, m["bronze"], .004); bloc(X1 - .37, y + 1.1, 0, X1 - .345, y + 1.16, 2.72, m["bronze"], .004)
        bloc(X1 - .372, y - .06, 2.70, X1 - .35, y + 1.16, 2.72, m["ligne"], 0)
    # premier salon, face à la vue
    bloc(-4.4, 1.5, .002, 2.6, 6.2, .018, m["tapis"], .006)
    actif("sofa_03", -1.0, 5.4, 0, 180, 1.0); actif("sofa_03", -1.0, 2.3, 0, 0, 1.0)
    actif("modern_arm_chair_01", -3.5, 3.1, 0, 55, 1.0); actif("modern_arm_chair_01", -3.5, 4.7, 0, 125, 1.0)
    actif("modern_coffee_table_01", -1.1, 3.85, 0, 0, 1.1); actif("side_table_01", 1.5, 5.3, 0, 0, .8)
    actif("ceramic_vase_02", -1.1, 3.85, .42, 0, 1.0, mats={"*": m["ardoise"]})
    # deuxième salon, près de la banque
    bloc(4.6, 2.0, .002, 8.6, 5.6, .018, m["tapis"], .006)
    actif("ArmChair_01", 5.6, 2.9, 0, -20, 1.0); actif("ArmChair_01", 5.6, 4.7, 0, 20, 1.0); actif("Ottoman_01", 7.6, 3.8, 0, 0, 1.0)
    actif("modern_coffee_table_02", 6.9, 3.8, 0, 0, 1.0)
    # verdure : deux grands arbres et des pots bas
    plante(6.6, 9.6, m, "island_tree_01", .85, .58, 1.0, 20, m["travertin"]); plante(-4.9, 4.4, m, "island_tree_02", .70, .50, .90, -40, m["travertin"])
    for x, y, t in ((-5.4, 1.2, 10), (5.0, 6.4, -30)): plante(x, y, m, "pachira_aquatica_01", 1.0, .26, .46, t, m["ardoise"])
    # lumière : lignes au plafond haut, lustre de tiges, spots
    for x in (-4.6, -1.6, 1.4, 4.4, 7.4): ligne_plafond(x - .05, .6, x + .05, 9.2, m, H, (40, 6))
    for i, (x, y) in enumerate(((-2.4, 6.6), (-.2, 7.4), (1.6, 6.3), (-1.2, 5.3), (.9, 8.1))):
        h = 4.6 + (i % 3) * .55; cylindre((x, y, h), (x, y, H - .02), .008, m["bronze"]); tour([(.035, 0), (.055, .10), (.035, .22), (.02, .26)], m["ligne"], (x, y, h - .26), 24); point((x, y, h - .14), 12, 2, .05)
    for x, y in ((-4.0, 10.6), (0.0, 10.6), (4.0, 10.6), (7.6, 11.4), (7.6, 5.2), (7.6, 1.8), (-5.6, 5.4)): spot_encastre(x, y, 4.3 if y < 9.4 else H, 26, 4)
    surface((1.4, 7.0, H - .1), 10.0, 6.0, 12, 2)


# Ascenseur panoramique -----------------------------------------------------------------------------------------
def ascenseur(m):
    """Cabine vitrée sur la façade : parois en noyer et bronze, sol en marbre, plafond lumineux."""
    L, P, H = 2.30, 2.10, 2.55; x0, x1, y0, y1 = -L / 2, L / 2, -P / 2, P / 2
    bloc(x0, y0, -.12, x1, y1, 0, m["marbre"], .004)                                    # sol
    bloc(x0 - .06, y0, H, x1 + .06, y1 + .06, H + .12, m["noyer"], .004)                # plafond
    bloc(x0 + .10, y0 + .10, H - .035, x1 - .10, y1 - .10, H - .005, m["ligne"], 0); surface((0, 0, H - .08), L - .3, P - .3, 26, 5)
    # paroi du fond (y1) et parois latérales en noyer, avec une bande de bronze
    for a, b, c, d, mat in ((x0 - .06, y1, x1 + .06, y1 + .06, m["noyer"]), (x0 - .06, y0, x0, y1, m["noyer"]), (x1, y0, x1 + .06, y1, m["noyer"])):
        bloc(a, b, 0, c, d, H, mat, .004)
    for y in (y0 + .4, y0 + 1.1, y0 + 1.8):
        bloc(x0 - .002, y, .02, x0 + .004, y + .012, H - .02, m["bronze"], 0); bloc(x1 - .004, y, .02, x1 + .002, y + .012, H - .02, m["bronze"], 0)
    bloc(x0 - .07, y1 - .002, 1.02, x1 + .07, y1 + .002, 1.07, m["laiton"], .004)       # main courante du fond
    for x in (x0 + .12, x1 - .12): cylindre((x, y1 - .002, 1.045), (x, y1 - .09, 1.045), .012, m["laiton"])
    bloc(x0 - .06, y0, 0, x1 + .06, y1 + .06, .09, m["bronze"], .004)                   # plinthe
    # paroi vitrée côté ville (y0), encadrée de bronze
    B = m["bronze"]; bloc(x0, y0 - .05, 0, x1, y0 + .02, .10, B, .003); bloc(x0, y0 - .05, H - .08, x1, y0 + .02, H, B, .003)
    for x in (x0, 0.0, x1): bloc(x - .035, y0 - .05, 0, x + .035, y0 + .02, H, B, .004)
    for a, b in ((x0 + .035, -.035), (.035, x1 - .035)): bloc(a, y0 - .028, .10, b, y0 - .016, H - .08, m["vitrage"], 0)
    cylindre((x0 + .05, y0 - .01, 1.045), (x1 - .05, y0 - .01, 1.045), .022, m["laiton"], 24)  # main courante devant la vue
    for x in (x0 + .25, 0, x1 - .25): cylindre((x, y0 - .01, 1.045), (x, y0 + .02, 1.045), .012, m["laiton"])
    # tableau de commande : plaque de bronze, boutons lumineux, écran d'étage
    px = x1 - .02; bloc(px - .005, y0 + .35, .95, px + .002, y0 + .62, 1.95, m["laiton"], .003)
    panneau(px + .003, y0 + .40, 1.74, px + .003, y0 + .57, 1.86, m["verre_noir"])
    for i in range(10):
        bx, by = y0 + .43 + (i % 2) * .13, 1.62 - (i // 2) * .13
        tour([(.016, 0), (.016, .004), (.013, .006)], m["ligne"] if i in (3, 6) else m["inox"], (px + .002, bx, by), 20)
    # montants extérieurs de la cage panoramique, devant la vitre
    for x in (x0 - .22, x1 + .22):
        bloc(x - .05, y0 - .32, -3.0, x + .05, y0 - .20, 3.0, m["inox"], .006)
    bloc(x0 - .3, y0 - .34, -.30, x1 + .3, y0 - .18, -.14, m["inox"], .006)
    point((0, 0, H - .25), 10, 2, .12)


# Piscine sur le toit -------------------------------------------------------------------------------------------
def piscine(m):
    """Bassin à débordement face à la ville, plage en pierre, bains de soleil et pergola."""
    DX0, DX1, DY0, DY1 = -9.0, 11.0, -1.2, 17.0
    px0, px1, py0, py1, prof = -2.2, 5.6, .6, 13.6, 1.45                                 # bassin
    bx0, bx1, by0, by1 = px0 - .25, px1 + .25, py0 - .25, py1 + .25                       # margelle
    for a, b, c, d in ((DX0 - 1, DY0, bx0, DY1), (bx1, DY0, DX1 + 1, DY1), (bx0, DY0, bx1, by0), (bx0, by1, bx1, DY1)):
        bloc(a, b, -.45, c, d, -.02, m["pont"], .01)                                      # plage, percée pour le bassin
    for a, b, c, d in ((bx0, by0, px0, by1), (px1, by0, bx1, by1), (px0, by0, px1, py0), (px0, py1, px1, by1)):
        bloc(a, b, -.14, c, d, -.02, m["pont"], .006)                                     # margelle
    for a, b, c, d in ((px0 - .03, py0, px0, py1), (px1, py0, px1 + .03, py1), (px0 - .03, py0 - .03, px1 + .03, py0), (px0 - .03, py1, px1 + .03, py1 + .03)):
        bloc(a, b, -prof, c, d, -.02, m["bassin"], .004)                                  # parois du bassin
    bloc(px0 - .03, py0 - .03, -prof - .03, px1 + .03, py1 + .03, -prof, m["bassin"], .004)  # fond
    maille("eau", [(px0, py0, -.09), (px1, py0, -.09), (px1, py1, -.09), (px0, py1, -.09)], [(0, 1, 2, 3)], m["eau"])  # surface de l'eau
    for y in (py0 + 1.2, (py0 + py1) / 2, py1 - 1.2):                                    # projecteurs immergés
        bloc(px1 - .015, y - .30, -.75, px1, y + .30, -.62, m["bleu"], 0); bloc(px0, y - .30, -.75, px0 + .015, y + .30, -.62, m["bleu"], 0)
        surface((px1 - .2, y, -.68), .5, .5, 6, 0, vers=(-1, 0, .3)); surface((px0 + .2, y, -.68), .5, .5, 6, 0, vers=(1, 0, .3))
    bloc(px0, py0 - .12, -.12, px1, py0 - .04, -.02, m["noir"], 0)                        # goulotte de débordement
    # garde-corps en verre tout autour du toit, main courante en laiton
    for a, b, c, d, ax in ((DX0, DY0, DX1, DY0 + .04, "x"), (DX0, DY0, DX0 + .04, DY1, "y"), (DX1 - .04, DY0, DX1, DY1, "y")):
        bloc(a, b, -.02, c, d, 1.12, m["vitrage"], 0)
        if ax == "x": cylindre((a, (b + d) / 2, 1.14), (c, (b + d) / 2, 1.14), .022, m["laiton"], 20)
        else: cylindre(((a + c) / 2, b, 1.14), ((a + c) / 2, d, 1.14), .022, m["laiton"], 20)
    for x in (DX0 + .02, DX1 - .02):
        for y in range(2, 17, 2): bloc(x - .03, y - .03, -.02, x + .03, y + .03, 1.14, m["inox"], .004)
    for x in range(-8, 11, 2): bloc(x - .03, DY0 + .005, -.02, x + .03, DY0 + .035, 1.14, m["inox"], .004)
    # bains de soleil le long du bassin
    for i in range(4):
        y = 2.2 + i * 2.6; x = px1 + 1.9
        bloc(x - .95, y - .36, .30, x + .95, y + .36, .36, m["teck"], .006)
        for dx in (-.85, .85): bloc(x + dx - .04, y - .34, 0, x + dx + .04, y + .34, .30, m["bronze"], .004)
        coussin(x - .90, y - .32, .36, x + .55, y + .32, .48, m["canape"], .05, .02, .004, 10 + i)
        coussin(x + .50, y - .32, .36, x + .92, y + .32, .70, m["canape"], .05, .02, .004, 20 + i)
        if i % 2 == 0: bloc(x - 1.5, y + .9, 0, x - 1.1, y + 1.3, .52, m["travertin"], .01)
    # pergola et salon d'ombre au fond
    for x in (-7.2, -2.8):
        for y in (12.2, 15.8): bloc(x - .06, y - .06, 0, x + .06, y + .06, 2.95, m["bronze"], .006)
    for i in range(13): bloc(-7.3, 12.1 + i * .3, 2.95, -2.7, 12.1 + i * .3 + .08, 3.03, m["bronze"], .004)
    bloc(-7.3, 12.1, 2.86, -2.7, 12.14, 2.90, m["ligne"], 0); surface((-5.0, 14.0, 2.84), 4.4, 3.6, 18, 0)
    actif("sofa_03", -5.0, 15.4, 0, 180, 1.0); actif("modern_coffee_table_01", -5.0, 13.9, 0, 0, 1.0)
    actif("mid_century_lounge_chair", -3.4, 12.9, 0, -140, 1.0); actif("mid_century_lounge_chair", -6.7, 12.9, 0, 140, 1.0)
    actif("outdoor_table_chair_set_01", 8.4, 12.6, 0, -20, 1.0)
    # verdure et douche de plage
    for x, y, n, t in ((-8.0, 2.6, "island_tree_03", 10), (9.6, 4.2, "island_tree_01", -30), (-8.0, 7.8, "shrub_01", 0), (9.7, 8.6, "shrub_02", 40), (-7.6, 10.4, "shrub_03", 20)):
        plante(x, y, m, n, .9, .40, .70, t, m["travertin"])
    cylindre((7.3, 1.4, 0), (7.3, 1.4, 2.35), .035, m["laiton"]); tuyau([(7.3, 1.4, 2.30), (7.3, 1.4, 2.42), (7.3, 1.58, 2.46), (7.3, 1.92, 2.43)], .016, m["laiton"])
    # balises basses le long de la plage
    for y in range(2, 17, 3):
        for x in (px0 - 1.0, px1 + 3.4): tour([(.05, 0), (.05, .30), (.045, .34)], m["bronze"], (x, y, 0), 20); tour([(.001, .30), (.044, .30)], m["ligne"], (x, y, 0), 16); point((x, y, .33), 3, 0, .05)


# Salle de sport ------------------------------------------------------------------------------------------------
def sport(m):
    """Plateau vitré : tapis de marche face à la ville, rack d'haltères, banc et miroir mural."""
    H, X0, X1, PROF = 3.1, -5.6, 9.4, 11.0
    bloc(X0 - .3, -.2, -.35, X1 + .3, PROF + .3, 0, m["caoutchouc"], 0)
    bloc(X0 - .3, PROF, 0, X1 + .3, PROF + .25, H, m["mur"], 0)
    bloc(X0 - .25, -.1, 0, X0, PROF, H, m["mur"], 0); bloc(X1, -.1, 0, X1 + .25, PROF, H, m["mur"], 0)
    bloc(X0 - .3, -.2, H, X1 + .3, PROF + .3, H + .4, m["plafond"], 0)
    facade(m, X0, X1, H, 6)
    bloc(X0 + .2, PROF - .02, .25, 3.2, PROF, H - .35, m["miroir"], .004)                # grand miroir
    bloc(X0 + .18, PROF - .03, H - .35, 3.22, PROF - .005, H - .33, m["ligne"], 0); surface((-1.2, PROF - .3, H - .4), 8.0, .2, 16, 3, vers=(0, -1, -.2))
    bloc(3.4, PROF - .03, 0, X1 - .2, PROF, H - .2, m["chene"], .006)                     # mur en bois côté étirements
    for i in range(3):                                                                    # tapis de marche face à la vue
        x = -3.6 + i * 2.5
        bloc(x - .48, 1.1, .05, x + .48, 2.9, .22, m["noir"], .01); bloc(x - .40, 1.2, .22, x + .40, 2.6, .26, m["inox"], .006)
        for dx in (-.46, .46): bloc(x + dx - .05, 1.15, .22, x + dx + .05, 2.35, .30, m["noir"], .008)
        bloc(x - .50, 1.10, .22, x + .50, 1.27, 1.12, m["noir"], .012); panneau(x - .28, 1.28, .78, x + .28, 1.28, 1.06, m["verre_noir"])
        cylindre((x - .52, 1.20, 1.00), (x + .52, 1.20, 1.00), .018, m["inox"], 20)
        for dx in (-.52, .52): cylindre((x + dx, 1.20, 1.00), (x + dx, 1.62, .95), .018, m["inox"], 20)
    # rack d'haltères, le long du mur de droite
    rx = X1 - 1.0
    bloc(rx - .35, 4.0, 0, rx + .35, 7.4, .08, m["noir"], .006)
    for z, d in ((.52, .34), (.86, .22)):
        bloc(rx - d, 4.0, z - .06, rx + d, 7.4, z, m["chene"], .006)
        for dz in (0,): bloc(rx - d - .02, 4.0, z, rx - d + .01, 7.4, z + .03, m["bronze"], .004)
        for i in range(7):
            y = 4.25 + i * .48; r = .085 - i * .004
            cylindre((rx - .16, y, z + r), (rx + .16, y, z + r), .018, m["inox"])
            for dx in (-.20, -.16, .16, .20): cylindre((rx + dx - .015, y, z + r), (rx + dx + .015, y, z + r), r, m["noir"])
    for z in (.52, .86): bloc(rx - .36, 4.0, z - .07, rx - .33, 7.4, z - .055, m["ligne"], 0)
    surface((rx - .6, 5.7, 1.4), .3, 3.4, 10, 2, vers=(-1, 0, -.4))
    # banc de musculation et support
    bx, by = 5.4, 2.2
    bloc(bx - .22, by - .62, .40, bx + .22, by + .62, .50, m["noir"], .02); bloc(bx - .18, by - .66, .50, bx + .18, by + .30, .56, m["cuir"], .03)
    bloc(bx - .18, by + .26, .50, bx + .18, by + .64, .62, m["cuir"], .03)
    for dy in (-.5, .5): bloc(bx - .06, by + dy - .05, 0, bx + .06, by + dy + .05, .40, m["inox"], .006)
    for dx in (-.52, .52):
        bloc(bx + dx - .05, by + .70, 0, bx + dx + .05, by + .80, 1.35, m["noir"], .008)
        for i in range(4): cylindre((bx + dx - .06, by + .75, .55 + i * .14), (bx + dx + .06, by + .75, .55 + i * .14), .02, m["inox"])
    cylindre((bx - .70, by + .75, 1.22), (bx + .70, by + .75, 1.22), .016, m["inox"], 20)
    for dx in (-.60, .60): cylindre((bx + dx, by + .75, 1.22), (bx + dx, by + .75, 1.22), .09, m["noir"])
    # coin tapis de sol et plante
    for i in range(3): bloc(-3.0 + i * .95, 5.2, .004, -2.4 + i * .95, 7.2, .024, m["ardoise"], .008)
    plante(-5.0, 10.2, m, "pachira_aquatica_01", 1.0, .26, .48, 20, m["ceramique"]); plante(8.6, 9.8, m, "potted_plant_02", 1.0, .24, .44, -20, m["ardoise"])
    bloc(3.8, 9.9, 0, 5.4, 10.9, .9, m["chene"], .01)                                     # desserte à serviettes
    for i in range(3): bloc(4.0, 10.1 + i * .02, .9 + i * .09, 5.2, 10.7 - i * .02, .98 + i * .09, m["ceramique"], .02)
    for x in (-4.0, -.6, 2.8, 6.2): ligne_plafond(x - .05, .8, x + .05, 10.2, m, H, (44, 8))
    for x, y in ((-3.0, 5.4), (1.0, 8.4), (6.8, 6.0)): spot_encastre(x, y, H, 22, 4)


# Salon des résidents --------------------------------------------------------------------------------------------
def salon(m):
    """Salon-club : bar en marbre noir, cheminée linéaire, bibliothèque et fauteuils."""
    H, X0, X1, PROF = 3.2, -6.2, 9.6, 11.2
    bloc(X0 - .3, -.2, -.35, X1 + .3, PROF + .3, 0, m["sol"], 0)
    bloc(X0 - .3, PROF, 0, X1 + .3, PROF + .25, H, m["mur"], 0)
    bloc(X0 - .25, -.1, 0, X0, PROF, H, m["calacatta_y"], 0); bloc(X1, -.1, 0, X1 + .25, PROF, H, m["mur"], 0)
    bloc(X0 - .3, -.2, H, X1 + .3, PROF + .3, H + .4, m["plafond"], 0)
    facade(m, X0, X1, H, 6)
    # cheminée linéaire dans le mur de marbre, à gauche
    bloc(X0 - .01, 3.2, .55, X0 + .06, 6.6, .95, m["noir"], .004); bloc(X0 + .01, 3.3, .57, X0 + .05, 6.5, .62, m["ligne"], 0)
    surface((X0 + .35, 4.9, .80), .1, 3.2, 16, 2, vers=(1, 0, .2))
    # bar au fond à droite
    bx0, bx1, by = 3.2, 8.8, PROF - 1.1
    bloc(bx0, by, 0, bx1, by + .70, 1.10, m["nero"], .012, 3); bloc(bx0 + .06, by + .04, 0, bx1 - .06, by + .66, .10, m["noir"], 0)
    bloc(bx0 + .08, by - .02, .10, bx1 - .08, by + .02, .115, m["ligne"], 0); surface(((bx0 + bx1) / 2, by - .2, .14), 5.4, .1, 12, 2, vers=(0, -1, .2))
    bloc(bx0 - .1, PROF - .3, 0, bx1 + .1, PROF - .02, 2.9, m["noyer"], .006)              # arrière-bar
    for i in range(3):
        z = 1.25 + i * .46; bloc(bx0, PROF - .32, z, bx1, PROF - .04, z + .05, m["chene"], .004); bloc(bx0 + .02, PROF - .34, z + .05, bx1 - .02, PROF - .31, z + .062, m["ligne"], 0)
        for j in range(11):
            x = bx0 + .25 + j * .50; r = .035 + (j % 3) * .006
            tour([(r, 0), (r, .17), (r * .45, .22), (r * .3, .30), (r * .3, .33)], m["verre_noir"] if j % 2 else m["ceramique"], (x, PROF - .18, z + .05), 24)
    surface(((bx0 + bx1) / 2, PROF - .5, 2.6), 5.4, .3, 18, 3, vers=(0, -1, -.6))
    for i in range(4):                                                                     # tabourets
        x = bx0 + .85 + i * 1.3; tour([(.22, 0), (.20, .03), (.05, .06), (.05, .60), (.21, .64), (.22, .70)], m["bronze"], (x, by - .55, 0), 32)
        coussin(x - .20, by - .75, .70, x + .20, by - .35, .78, m["cuir"], .04, .015, .003, 30 + i)
    # salon face à la vue
    bloc(-1.6, 2.6, .002, 5.4, 7.8, .018, m["tapis"], .006)
    actif("sofa_03", 1.9, 7.0, 0, 180, 1.0); actif("modern_arm_chair_01", -.4, 3.9, 0, 40, 1.0); actif("modern_arm_chair_01", 4.2, 3.9, 0, -40, 1.0)
    actif("modern_coffee_table_01", 1.9, 5.3, 0, 0, 1.1); actif("ceramic_vase_04", 1.9, 5.3, .42, 0, 1.0, mats={"*": m["ceramique"]})
    actif("mid_century_lounge_chair", -4.6, 8.2, 0, 70, 1.0); actif("side_table_01", -3.2, 8.6, 0, 0, .8)
    # bibliothèque basse et liseuse
    bloc(-5.9, 8.0, 0, -5.5, 10.9, 1.25, m["noyer"], .006)
    for i in range(3): bloc(-5.88, 8.05, .30 + i * .32, -5.52, 10.85, .34 + i * .32, m["chene"], .004)
    actif("decorative_book_set_01", -5.7, 8.9, .34, 0, 1.0); actif("decorative_book_set_01", -5.7, 10.1, .66, 12, 1.0)
    plante(7.3, 8.6, m, "pachira_aquatica_01", 1.1, .26, .48, -20, m["ardoise"]); plante(-5.4, 6.9, m, "potted_plant_04", 1.0, .22, .42, 30, m["ceramique"])
    # lumière douce : lignes courtes, suspensions au-dessus du bar, spots
    for x in (-3.4, .2, 3.8): ligne_plafond(x - .05, 1.0, x + .05, 7.0, m, H, (26, 5))
    for i in range(4):
        x = bx0 + .85 + i * 1.3; cylindre((x, by - .55, 1.95), (x, by - .55, H - .02), .006, m["bronze"]); tour([(.09, 0), (.11, .06), (.05, .16)], m["laiton"], (x, by - .55, 1.80), 24); tour([(.001, .02), (.085, .02)], m["ligne"], (x, by - .55, 1.80), 20); point((x, by - .55, 1.84), 8, 1, .04)
    for x, y in ((-4.4, 9.4), (-1.0, 9.4), (2.0, 9.0), (7.2, 4.0), (7.2, 7.6), (-5.0, 3.0)): spot_encastre(x, y, H, 20, 3)


# Parking ---------------------------------------------------------------------------------------------------------
def parking(m):
    """Niveau de stationnement : poteaux ronds, places tracées, hall d'ascenseur vitré et rampe qui remonte au jour."""
    H, X0, X1, Y0, Y1 = 2.85, -12.0, 12.0, -1.0, 21.0
    sol = photo("c_epoxy", "concrete_pavement", 6.0, teinte="#7d7a74", relief=.25, rug=.75)
    bloc(X0, Y0, -.4, X1, Y1, 0, sol, 0)
    bloc(X0, Y0, H, X1, Y1, H + .5, m["beton"], 0)
    bloc(X0 - .4, Y0, 0, X0, Y1, H, m["beton"], 0); bloc(X1, Y0, 0, X1 + .4, Y1, H, m["beton"], 0); bloc(X0 - .4, Y1, 0, X1 + .4, Y1 + .4, H, m["beton"], 0)
    for x in (-7.5, -1.0, 5.5):                                                            # poteaux ronds
        for y in (2.5, 8.5, 14.5, 19.5):
            cylindre((x, y, 0), (x, y, H), .32, m["beton"], 28); tour([(.345, 0), (.345, .55), (.33, .58)], m["noir"], (x, y, 0), 28)
            bloc(x - .35, y - .35, .58, x + .35, y + .35, .60, m["ligne_f"], 0)
    # places de stationnement : lignes peintes au sol
    blanc = uni("c_peinture", "#dcd9d2", .55)
    for i in range(7):
        y = 1.2 + i * 2.6
        for x0, x1 in ((X0 + .4, X0 + 5.4), (X1 - 5.4, X1 - .4)):
            bloc(x0, y, .002, x1, y + .10, .012, blanc, 0)
    for x in (X0 + 5.4, X1 - 5.4): bloc(x - .05, 1.2, .002, x + .05, 1.2 + 6 * 2.6 + .10, .012, blanc, 0)
    # hall d'ascenseur vitré, au centre du fond
    hx0, hx1, hy0, hy1 = -2.4, 3.2, 16.4, 20.4
    bloc(hx0, hy0, 0, hx1, hy0 + .06, H, m["vitrage"], 0)
    for x in (hx0, (hx0 + hx1) / 2 - .5, (hx0 + hx1) / 2 + .5, hx1): bloc(x - .05, hy0 - .04, 0, x + .05, hy0 + .10, H, m["bronze"], .004)
    bloc(hx0 - .05, hy0 - .04, H - .12, hx1 + .05, hy0 + .10, H, m["bronze"], .004)
    bloc(hx0, hy0 + .06, -.08, hx1, hy1, 0, m["sol"], 0)                                   # sol clair dans le sas
    bloc(hx0 + .3, hy1 - .06, 0, hx1 - .3, hy1, 2.4, m["laiton"], .004)                    # portes d'ascenseur
    bloc(hx0 + .3, hy1 - .08, 2.40, hx1 - .3, hy1 - .055, 2.42, m["ligne"], 0)
    bloc(hx0 + .2, hy0 + .4, H - .04, hx1 - .2, hy1 - .2, H - .015, m["ligne"], 0); surface((.4, 18.4, H - .1), 4.8, 3.2, 40, 24)
    plante(hx1 - .7, hy0 + .9, m, "potted_plant_01", 1.0, .24, .44, 20, m["ardoise"])
    # rampe de sortie, à gauche au fond : la lumière du jour tombe dedans
    rx0, rx1 = X0 + .4, X0 + 6.4
    bloc(rx0, Y1 - .02, 0, rx1, Y1 + 6.0, .02, sol, 0)
    bloc(rx0 - .4, Y1, 0, rx0, Y1 + 6.0, H, m["beton"], 0); bloc(rx1, Y1, 0, rx1 + .4, Y1 + 6.0, H, m["beton"], 0)
    for i in range(7):                                                                      # plafond de la rampe qui monte
        y = Y1 + i * .9; bloc(rx0 - .4, y, H + i * .42, rx1 + .4, y + .9, H + .5 + i * .42, m["beton"], 0)
    jour = bpy.data.lights.new("rampe", "AREA"); jour.shape = "RECTANGLE"; jour.size = 6.0; jour.size_y = 4.0; jour.color = (.75, .85, 1.0); jour.energy = 900
    o = pose(bpy.data.objects.new("rampe", jour)); o.location = (( rx0 + rx1) / 2, Y1 + 4.4, H + 2.2); o.rotation_euler = Vector((0, .35, -1)).to_track_quat("-Z", "Y").to_euler()
    base.LAMPES.append((jour, 900, 12))                                                     # de nuit, la rampe est sombre
    # bandeaux lumineux du plafond et signalétique au sol
    for x in (-9.0, -3.5, 2.0, 8.5):
        for i in range(5):
            y = 1.5 + i * 4.2; bloc(x - .12, y, H - .05, x + .12, y + 3.0, H - .02, m["ligne_f"], 0); surface((x, y + 1.5, H - .08), .3, 3.0, 26, 26, coul=(1, .95, .9))
    for y in (6.0, 13.0): bloc(-.07, y, .002, .07, y + 2.2, .012, blanc, 0)


SCENES = {"hall": hall, "ascenseur": ascenseur, "piscine": piscine, "sport": sport, "salon": salon, "parking": parking}
# force du ciel vu par la caméra, de jour puis de nuit ; le parking ne voit pas le ciel
CIEL = {"hall": (1.0, 2.0), "ascenseur": (1.0, 2.2), "piscine": (1.0, 1.6), "sport": (1.0, 2.0), "salon": (1.0, 2.0), "parking": (.15, .05)}


def monde(nuit, az, image, dehors=True):
    """La photo à 360° prise depuis la tour est vue telle quelle par la caméra ; sa lumière est renforcée pour éclairer la pièce."""
    rendu.ciel(f"vue_tour_{'nuit' if nuit else 'jour'}.hdr", 1.0, 90 - 360 * az + 180)
    w = bpy.context.scene.world; t = w.node_tree; b = t.nodes["Background"]
    lp = t.nodes.new("ShaderNodeLightPath"); f = t.nodes.new("ShaderNodeMath"); f.operation = "MAXIMUM"
    t.links.new(lp.outputs["Is Camera Ray"], f.inputs[0]); t.links.new(lp.outputs["Is Glossy Ray"], f.inputs[1])
    g = t.nodes.new("ShaderNodeMapRange"); t.links.new(f.outputs[0], g.inputs[0])
    g.inputs[3].default_value = (1.6 if nuit else 5.0) if dehors else (.05 if nuit else .5); g.inputs[4].default_value = image
    t.links.new(g.outputs[0], b.inputs[1])
    if not nuit and dehors:
        d = bpy.data.lights.new("soleil", "SUN"); d.energy = 3.2; d.color = (1, .74, .48); d.angle = math.radians(1.2)
        o = bpy.data.objects.new("soleil", d); bpy.context.scene.collection.objects.link(o)
        a, e = math.radians(-14), math.radians(15)
        o.rotation_euler = (-Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))).to_track_quat("-Z", "Y").to_euler()


if __name__ == "__main__":
    A = sys.argv[sys.argv.index("--") + 1:]; larg, ech = int(A[0]), int(A[1])
    for x in A[2:]:
        nom, moment = x.split(":"); nuit = moment == "nuit"
        bpy.ops.wm.read_factory_settings(use_empty=True)
        base._mat.clear(); base._img.clear(); base._modeles.clear(); base.LAMPES.clear(); base.LUEURS.clear()
        collection("communes", bpy.context.scene.collection)
        m = matieres(); SCENES[nom](m)
        p, c, foc, ej, en, az = VUES[nom]; rendu.regler(nuit)
        monde(nuit, az, CIEL[nom][1 if nuit else 0], nom != "parking")
        rendu.camera(p, c, foc)
        rendu.rendre(os.path.join(os.environ["DUC_SORTIE"], f"c-{nom}-{moment}.png"), larg, ech, en if nuit else ej, 1.6)
