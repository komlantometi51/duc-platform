"""Le lointain des visites 3D (photos à 360° Poly Haven, CC0), en quatre images : au pied de la tour et en hauteur, de jour et de nuit.
python lointain.py -- dossier_hdr sortie largeur        (DUC_ACTIFS doit contenir les vues préparées par vue.py)"""
import sys, os; os.environ.setdefault("OPENCV_IO_MAX_IMAGE_PIXELS", str(2 ** 40)); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2, numpy as np, bpy
SRC, OUT, L = sys.argv[-3], sys.argv[-2], int(sys.argv[-1]); H = L // 2; ACT = os.environ["DUC_ACTIFS"]
lire = lambda p: cv2.resize(cv2.imread(p, -1), (L, H), interpolation=cv2.INTER_AREA)
def ecrire(a, nom, expo):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = expo
    im = bpy.data.images.new("p", L, H, float_buffer=True); im.pixels.foreach_set(np.dstack([np.clip(a[::-1, :, ::-1], 0, None), np.ones((H, L), "f4")]).astype("f4").ravel()); im.update(); S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGB"; im.save_render(f"{OUT}/{nom}.png", scene=S)
G = lambda x, s: cv2.GaussianBlur(x, (0, 0), s * L / 4096)
el = (90 - (np.arange(H) + .5) / H * 180)[:, None].astype("f4"); u = ((np.arange(L) + .5) / L)[None].astype("f4")
# ville de Durban : bande au-dessus de l'horizon, sans le ponton ni ses lampadaires
d = lire(f"{SRC}/durban_pier_dawn_8k.hdr")
for a, b, dec in ((.580, .606, .028), (.262, .286, .03)): i0, i1, k = int(a * L), int(b * L), int(dec * L); d[:int(H * .5), i0:i1] = d[:int(H * .5), i0 + k:i1 + k] if a > .5 else d[:int(H * .5), i0 - k:i1 - k]
lum = d @ np.array([.11, .59, .3], "f4"); fond = lum[int(H * .455):int(H * .465)]
i0, i1, j0, j1 = int(.375 * L), int(.945 * L), int(H * (.5 - 6.5 / 180)), int(H * (.5 + 1.2 / 180)); z = np.clip(d[j0:j1, i0:i1] / np.percentile(d[j0:j1, i0:i1], 99) * 255, 0, 255).astype("u1"); e_ = el[j0:j1]; mm = np.full(z.shape[:2], cv2.GC_PR_BGD, "u1"); mm[(e_ > 4.6)[:, 0]] = cv2.GC_BGD; mm[(e_ < .25)[:, 0]] = cv2.GC_FGD
flou = cv2.GaussianBlur(z, (0, 0), 14).astype("f4"); mm[((np.abs(z.astype("f4") - flou).max(2) > 26) & (e_ < 4.6) & (mm != cv2.GC_FGD))] = cv2.GC_PR_FGD; cv2.grabCut(z, mm, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
c = np.isin(mm, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype("u1"); _, lab = cv2.connectedComponents(c); c = (lab == lab[-1, 10]).astype("f4"); c = np.maximum.accumulate(c, 0); m = np.zeros((H, L), "f4"); m[j0:j1, i0:i1] = c; x = np.clip(np.minimum(u - .376, .944 - u) / .02, 0, 1); m = np.clip(G(m, .6), 0, 1)[..., None] * (np.maximum(x, 0))[..., None]
def composer(ciel, ville, brume, mer, eclat):
    hor = np.median(ciel[int(H * .487):int(H * .497)], 0).astype("f4"); hor = np.stack([G(np.tile(hor[None, :, i], (8, 1)), 40)[0] for i in range(3)], 1)[None]
    a = ciel * (1 - m) + (ville * (1 - brume) + hor * brume) * m; bas = el < 0; t = np.clip(-el / 60, 0, 1)[..., None] ** .45                              # la mer reflète le ciel, plus sombre en regardant vers le bas
    r = np.random.default_rng(3); v = sum(G(r.standard_normal((H, L)).astype("f4"), s) * s * .9 for s in (1.2, 3)); v = v / v.std(); refl = ciel[::-1]; refl = np.stack([cv2.GaussianBlur(refl[..., i], (0, 0), sigmaX=70, sigmaY=38) for i in range(3)], 2)
    s = (refl * (1 - t) ** 1.6 * .62 + np.array(mer, "f4") * (.25 + .75 * t)) * (1 + .035 * v[..., None] * np.clip(-el / 3, 0, 1)[..., None]); s += eclat * hor * np.exp(el / 1.2)[..., None] * .25; f = np.clip(-el / .35, 0, 1)[..., None]; return np.where(bas[..., None], a * (1 - f) + s * f, a)
k = lire(f"{SRC}/kloofendal_48d_partly_cloudy_puresky_4k.hdr"); q = lire(f"{SRC}/qwantani_dusk_2_puresky_4k.hdr"); print("jour", np.median(k[:H // 2]), "nuit", np.median(q[:H // 2]), "ville", np.median(d[:H // 2]))
k = np.minimum(k, 40); j = composer(k, d * np.array([.86, .98, 1.12], "f4") * (np.median(k[int(H * .45):H // 2]) / np.median(fond)) * 1.1, .24, (.16, .11, .05), 1)
import importlib.util as iu; sp = iu.spec_from_file_location("fond", os.path.join(os.path.dirname(os.path.abspath(__file__)), "fond.py")); F = open(sp.origin).read(); ns = {"np": np}; exec(F[F.index("def nuit(p):"):F.index("def masque_ciel")], ns)  # même nuit que l'image de façade
qn = q / np.median(q[:H // 2]) * .035; vn = ns["nuit"](d * .75); chaud = np.maximum(vn - .2, 0); vn = vn + G(chaud, 2) * .8; n = composer(qn, vn, .06, (.012, .008, .004), 1)
ecrire(j, "sol-jour", .15); ecrire(n, "sol-nuit", .9); ecrire(lire(f"{ACT}/vue_tour_jour.hdr"), "haut-jour", .15); ecrire(lire(f"{ACT}/vue_tour_nuit.hdr") * 2, "haut-nuit", .1)
