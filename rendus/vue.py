"""Vue réelle derrière les vitres (photos à 360° Poly Haven, CC0) : python3 vue.py dossier_sources dossier_actifs largeur
La hauteur de l'étage agrandit la pente vers le sol (facteur k) ; de nuit, la ville s'allume."""
import cv2, numpy as np, sys, os
os.environ.setdefault("OPENCV_IO_MAX_IMAGE_PIXELS", str(2 ** 40))
RIVAGE = [(3400, 2270), (3700, 2270), (4300, 2262), (4900, 2250), (5120, 2230), (5400, 2262), (5700, 2215), (6000, 2185), (6100, 2120), (6400, 2095), (6800, 2090), (7300, 2110)]
PENTE = [(3400, 2285), (3700, 2370), (4000, 2420), (4300, 2470), (4620, 2480), (4900, 2370), (5150, 2325), (5420, 2370), (5800, 2370), (6100, 2378), (6500, 2400), (6750, 2340), (7100, 2280), (7300, 2230)]


def hauteur(a, k, leve):
    """k = hauteur du point de vue par rapport à la photo ; leve = degrés gagnés au-dessus du nez de dalle."""
    h, w = a.shape[:2]; y = (np.arange(h) + .5) / h * np.pi; el = np.pi / 2 - y; e2 = el - np.radians(leve) * np.exp(-(el / np.radians(28)) ** 2); d = np.tan(np.clip(e2, -1.45, 0)) / k; src = np.where(e2 < 0, np.arctan(d), e2)
    m = ((np.pi / 2 - src) / np.pi * h - .5).astype("f4"); X = np.tile(np.arange(w, dtype="f4"), (h, 1)); return cv2.remap(a, X, np.tile(m[:, None], (1, w)), cv2.INTER_LINEAR)


def nuit(a, e, graine=4):
    """Nuit bleue : photo assombrie, puis fenêtres et rues éclairées, seulement là où il y a des bâtiments."""
    r = np.random.default_rng(graine); h, w = a.shape[:2]; G = lambda x, s: cv2.GaussianBlur(x, (0, 0), s * e); Y = np.arange(h)[:, None] / e
    g = a @ np.array([.11, .59, .3], "f4"); ls = np.interp(np.arange(w) / e, *zip(*RIVAGE)); lp = np.interp(np.arange(w) / e, *zip(*PENTE))
    b = (g[..., None] * .55 + a * .45); b = b / (1 + .35 * b); b = b ** 1.3 * np.array([.150, .080, .052], "f4")
    ciel = np.clip((2048 - Y) / 420, 0, 1); deg = np.array([.150, .075, .042]) * (1 - ciel[..., None]) ** 2.2 + np.array([.078, .030, .014]) * (1 - (1 - ciel[..., None]) ** 2.2); lueur = np.array([.03, .055, .085]) * .45 * np.exp(-((2048 - Y) / 70) ** 2)[..., None]
    k = np.clip((2042 - Y) / 25, 0, 1)[..., None] * np.clip((g[..., None] - .75) / .5, 0, 1); b = b * (1 - k * .85) + (deg + lueur) * k * .85
    moy = G(g, 5); rug = np.sqrt(np.maximum(G(g * g, 5) - moy ** 2, 0)) / (moy + 1e-4); eau = G(((moy > .62) & (rug < .16) & (Y > 2062) & (Y < 2275)).astype("f4"), 2) > .5
    vert = a[..., 1] > 1.06 * np.maximum(a[..., 0], a[..., 2]); zone = (Y > ls[None] - np.where(np.arange(w) / e > 5000, 95, 0)[None]) & (Y < lp[None]) & ~eau & (Y > 2072); bati = zone & ~(G(vert.astype("f4"), 3) > .45); loc = g / (G(g, 7) + 1e-4)
    bord = G(((moy > .62) & (rug < .3) & (Y < 2290)).astype("f4"), 5) > .10; bati &= ~bord
    L = np.zeros((h, w, 3), "f4"); coul = np.array([(.34, .64, 1.), (.48, .80, 1.), (.85, .96, 1.), (.20, .52, 1.)], "f4"); t = int(e > 1.5)
    ys, xs = np.nonzero(bati & (loc > 1.05)); X = xs / e; prof = np.clip((ys / e - 2072) / 300, 0, 1); p = (.20 + .8 * np.exp(-((X - 6250) / 560) ** 2) + .35 * np.exp(-((X - 5250) / 300) ** 2)) * (1.25 - .5 * prof) * .026 / e ** 2
    o = r.random(len(xs)) < p
    for y, x in zip(ys[o], xs[o]): L[y:y + 1 + t, x:x + 1 + t] += coul[r.integers(4)] * r.lognormal(-.75, .9)
    # rues : les lampes allumées sur la vraie photo, renforcées
    ch = np.clip(a[..., 2] / (a[..., 0] + 1e-4) - 1.12, 0, 1) * np.clip(loc - 1.12, 0, 1.5) * (zone & ~bord); vrai = np.minimum(ch, .6)[..., None] * np.array([.22, .55, 1.], "f4") * 2.2
    lum = L * 1.0 + vrai; f = lum * .9 + G(lum, .7) * 1.6 + G(lum, 3) * .8 + G(lum, 22) * 1.1; b[(Y > lp[None])] *= .35
    b = b + G(np.where(bati, .5, 0).astype("f4"), 18)[..., None] * np.array([.006, .012, .021], "f4")
    tr = cv2.GaussianBlur(np.roll(L + vrai, int(-20 * e), 0), (0, 0), 1.2 * e, sigmaY=16 * e) * 1.1
    return b + f + tr * G((eau & (Y > 2130)).astype("f4"), 1)[..., None]


if __name__ == "__main__":
    src, act, larg = sys.argv[1], sys.argv[2], int(sys.argv[3]); e = larg / 8192; q = "16k" if larg > 8192 else "8k"
    def lire(n):
        a = cv2.imread(f"{src}/{n}_{q}.hdr", cv2.IMREAD_UNCHANGED); return np.maximum(a if a.shape[1] == larg else cv2.resize(a, (larg, larg // 2), interpolation=cv2.INTER_AREA), 1e-4)
    j, n = lire("signal_hill_sunrise"), lire("signal_hill_dawn"); g = j @ np.array([.11, .59, .3], "f4"); s = np.clip((cv2.GaussianBlur(np.minimum(g, 6), (0, 0), 6 * e) - 1.0) / 2.2, 0, 1)[..., None]; lisse = cv2.GaussianBlur(np.minimum(j, 5), (0, 0), 7 * e); l2 = lisse.max(2, keepdims=True); j = j * (1 - s) + s * np.minimum(l2, 3.2) * np.array([.62, .86, 1.], "f4"); n = nuit(n, e)
    for nom, k, leve in (("salon", 1.05, 4.8), ("tour", 2.1, 0)):
        for m, a in (("jour", j), ("nuit", n)): cv2.imwrite(f"{act}/vue_{nom}_{m}.hdr", hauteur(a, k, leve).astype("f4"))
