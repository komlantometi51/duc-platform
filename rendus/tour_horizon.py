"""Retire la route et le talus de la vue en hauteur : la baie et la ville font tout le tour. python tour_horizon.py entrée.png sortie.png
Repère : 0 à 1 sur la largeur ; la partie utile de la photo va de 0,47 à 0,90, le soleil est en 0,66."""
import sys, cv2, numpy as np
a = cv2.imread(sys.argv[1]).astype("f4") / 255; H, L = a.shape[:2]; u = (np.arange(L) + .5) / L; el = 90 - (np.arange(H) + .5) / H * 180; A, B, C = .47, .90, .725
def prendre(x): return a[:, np.clip((x * L).astype(int), 0, L - 1)]
def pingpong(s): l = B - C; k = np.mod(s, 2 * l); return B - np.where(k < l, k, 2 * l - k)
t = np.mod(A - u, 1); mauvais = t < 1 - (B - A); s = np.mod(u - B, 1); k = np.clip((t - .10) / .05, 0, 1)[None, :, None]; k = k * k * (3 - 2 * k)
f = prendre(np.where(mauvais, np.minimum(A + t, .63), u)) * (1 - k) + prendre(np.where(mauvais, pingpong(s), u)) * k
# le ciel d'origine revient au-dessus de l'horizon ; une correction douce accorde les teintes
haut = np.clip((el - 25) / 12, 0, 1)[:, None, None]; haut = haut * haut * (3 - 2 * haut); i0, i1 = int(H * .30), int(H * .355); flou = lambda q: cv2.GaussianBlur(np.concatenate([q[i0:i1].mean(0)] * 3)[None], (0, 0), L / 60)[0][L:2 * L] + .02; g, gf = flou(a), flou(f)
r = np.clip(g / gf, .6, 1.6)[None] ** np.clip((el + 2) / 11, 0, 1)[:, None, None]
v = f * r * (1 - haut) + a * haut; m = mauvais[None, :, None]; o = np.where(m, v, a)
# sous la ville : brume sombre, cachée par le parc en 3D
bas = np.clip((-el - 27) / 5, 0, 1)[:, None, None]; ton = np.median(o[int(H * .61):int(H * .65)], (0, 1)); o = o * (1 - bas) + ton * .6 * bas; cv2.imwrite(sys.argv[2], (np.clip(o, 0, 1) * 255 + .5).astype('u1'))
