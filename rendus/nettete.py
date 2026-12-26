"""Rend la ville nette dans la vue à 360° : le détail de la photo d'origine est ajouté là où l'on voit dehors.
1) Blender :  python nettete.py -- preparer jour|nuit ...   (masque du dehors et photo seule, à 8192 points)
2) python3 :  python3 nettete.py assembler jour|nuit ...    (p-panorama-*-hd.png dans DUC_SORTIE)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
D = os.environ["DUC_SORTIE"]; A = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]

if A[0] == "preparer":
    import bpy, rendu, penthouse as p
    from base import collection
    S = bpy.context.scene
    def cadrer(x):
        pos, c, f, ej, en = p.VUES["panorama"]; nuit = x == "nuit"; p.monde(f"vue_tour_{x}.hdr", 2.0 if nuit else 1.0, nuit, p.AZ["panorama"]); k = rendu.camera(pos, c, f); k.data.type = "PANO"; k.data.panorama_type = "EQUIRECTANGULAR"; return en if nuit else ej
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
    for x in A[1:]: rendu.rendre(os.path.join(D, f"ciel-{x}.png"), 8192, 1, cadrer(x), 2.0) if not setattr(S.cycles, "use_denoising", False) else None
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; collection("p", S.collection); import base; base._mat.clear(); base._img.clear(); base._modeles.clear(); base.LAMPES.clear(); base.LUEURS.clear(); p.ap.base_tx.clear()
    p.OUVERT[0] = True; m = p.matieres(); p.structure(m); p.salon(m, [os.path.join(p.ACTIFS, f"art{i}.png") for i in range(4)]); cadrer("jour"); R = S.render; C = S.cycles
    R.engine = "CYCLES"; C.samples = 12; C.use_denoising = False; C.max_bounces = 0; C.transparent_max_bounces = 24; R.film_transparent = True; R.resolution_x, R.resolution_y = 4096, 2048; R.image_settings.file_format = "PNG"; R.image_settings.color_mode = "RGBA"; R.filepath = os.path.join(D, "masque.png"); bpy.ops.render.render(write_still=True)
else:
    import cv2, numpy as np
    k = cv2.resize(1 - cv2.imread(f"{D}/masque.png", -1)[..., 3].astype("f4") / 255, (8192, 4096), interpolation=cv2.INTER_LINEAR)[..., None]
    for x in A[1:]:
        b = cv2.resize(cv2.imread(f"{D}/p-panorama-{x}.png").astype("f4"), (8192, 4096), interpolation=cv2.INTER_CUBIC); c = cv2.imread(f"{D}/ciel-{x}.png").astype("f4")
        # près des bords, on garde le rendu ; plus loin, la photo elle-même
        s = cv2.erode(k, np.ones((5, 5)))[..., None]; cv2.imwrite(f"{D}/p-panorama-{x}-hd.png", np.clip(b * (1 - s) + s * c, 0, 255).astype("u1"))
