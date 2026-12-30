"""Le quartier autour de l'immeuble (photo à 360° Poly Haven « suburban garden », CC0), de jour et de nuit.
python quartier.py -- dossier_hdr sortie largeur        (écrit aussi quartier_jour.hdr et quartier_nuit.hdr dans DUC_ACTIFS, pour le calcul de la lumière)"""
import sys, os; os.environ.setdefault("OPENCV_IO_MAX_IMAGE_PIXELS", str(2 ** 40))
import cv2, numpy as np, bpy
SRC, OUT, L = sys.argv[-3], sys.argv[-2], int(sys.argv[-1]); H = L // 2; ACT = os.environ["DUC_ACTIFS"]
lire = lambda p: cv2.resize(cv2.imread(p, -1)[..., :3], (L, H), interpolation=cv2.INTER_AREA).astype("f4")
def ecrire(a, nom, expo):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = expo
    im = bpy.data.images.new("p", L, H, float_buffer=True); im.pixels.foreach_set(np.dstack([np.clip(a[::-1, :, ::-1], 0, None), np.ones((H, L), "f4")]).astype("f4").ravel()); im.update(); S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGB"; im.save_render(f"{OUT}/{nom}.png", scene=S)
d = lire(f"{SRC}/suburban_garden_8k.hdr"); d /= np.median(d[: H // 2].mean(2)) * 2.2; q = lire(f"{SRC}/qwantani_dusk_2_puresky_4k.hdr"); q = q / np.median(q[: H // 2]) * .035
# le ciel : bleu, relié au haut de la photo
b, g, r = d[..., 0], d[..., 1], d[..., 2]; c = ((b > r * 1.12) & (b > .16) | (d.min(2) > 1.2)).astype("u1"); c[int(H * .53):] = 0; _, lab = cv2.connectedComponents(c); m = cv2.GaussianBlur((lab == lab[2, 10]).astype("f4"), (0, 0), L / 4096)[..., None]
j = np.minimum(d, 14); terre = np.minimum(d, 1.2); gris = terre.mean(2, keepdims=True); u = ((np.arange(L) + .5) / L)[None, :, None]; el = (90 - (np.arange(H) + .5) / H * 180)[:, None, None]
n = q * m + (terre * .45 + gris * .55) * np.array((.082, .056, .040), "f4") * (1 - m)
# quelques lumières chaudes dans les maisons et le jardin
y, x = np.mgrid[0:H, 0:L].astype("f4")
for px, py, s, f in ((.045, .515, .010, 1.6), (.955, .515, .012, 1.8), (.545, .512, .012, .9), (.70, .505, .010, 1.0), (.30, .535, .007, .6), (.62, .545, .006, .5), (.17, .505, .008, .8)):
    e = np.exp(-(((x / L - px) / s) ** 2 + ((y / H - py) / (s * 1.5)) ** 2)); n += (e * f)[..., None] * terre * np.array((.10, .34, .75), "f4") * (1 - m)
cv2.imwrite(f"{ACT}/quartier_jour.hdr", cv2.resize(j, (2048, 1024), interpolation=cv2.INTER_AREA)); cv2.imwrite(f"{ACT}/quartier_nuit.hdr", cv2.resize(n, (2048, 1024), interpolation=cv2.INTER_AREA))
ecrire(j, "quartier-jour", .2); ecrire(n, "quartier-nuit", 1.0)
