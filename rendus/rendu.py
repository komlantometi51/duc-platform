"""Rendu d'une vue : python rendu.py -- vue jour|nuit largeur échantillons sortie.png [profondeur.npy]"""
import bpy, sys, os, math, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import *
import base

VUES = {  # position, cible, focale (mm), exposition jour, exposition nuit, décalage vertical
    "entree": ((10.95, 6.45, 1.45), (4.3, 6.0, 1.3), 19, 1.9, .3, 0),
    "salon": ((6.72, 5.15, 1.42), (1.6, 1.15, 1.0), 19, 1.2, .2, 0),
    "cuisine": ((3.35, 5.35, 1.5), (1.75, 9.6, 1.12), 19, 1.7, .2, 0),
    "chambre1": ((7.32, 5.2, 1.45), (10.75, 1.45, .92), 19, 1.2, .5, 0),
    "chambre2": ((7.12, 7.08, 1.5), (10.75, 9.75, .92), 18, 1.4, .5, 0),
    "douche": ((5.55, 7.0, 1.5), (5.52, 10.2, 1.12), 16, 2.0, .2, 0),
}


def ciel(fichier, force, rot, teinte=(1, 1, 1, 1)):
    w = bpy.data.worlds.new("ciel"); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; b = t.nodes["Background"]
    i = t.nodes.new("ShaderNodeTexEnvironment"); i.image = bpy.data.images.load(os.path.join(ACTIFS, fichier)); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value[2] = math.radians(rot)
    c = t.nodes.new("ShaderNodeTexCoord"); x = t.nodes.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs[0].default_value = 1; x.inputs[7].default_value = teinte
    t.links.new(c.outputs["Generated"], mp.inputs[0]); t.links.new(mp.outputs[0], i.inputs[0]); t.links.new(i.outputs[0], x.inputs[6]); t.links.new(x.outputs[2], b.inputs[0]); b.inputs[1].default_value = force


def regler(nuit):
    for d, j, n in base.LAMPES: d.energy = n if nuit else j
    for e, j, n in base.LUEURS: e.inputs[1].default_value = n if nuit else j


def camera(p, cible, focale, dz=0, droite=True):
    S = bpy.context.scene; c = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(c); S.camera = c
    c.data.lens = focale; c.data.clip_start = .05; c.data.clip_end = 400; p, q = Vector(p), Vector(cible); d = q - p
    if droite:  # verticales droites, comme en photo d'architecture : caméra horizontale et décalage
        h = Vector((d.x, d.y, 0)); c.data.shift_y = (d.z / h.length) * focale / 36; d = h
    c.location = p; c.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return c


def rendre(sortie, larg, ech, expo, ratio=1.6, profondeur=None, seuil=.02, lumiere=None):
    S = bpy.context.scene; R = S.render; C = S.cycles; R.engine = "CYCLES"; C.device = "CPU"; C.samples = ech; C.use_adaptive_sampling = True; C.adaptive_threshold = seuil
    C.use_denoising = True; C.denoiser = "OPENIMAGEDENOISE"; C.denoising_prefilter = "ACCURATE"; C.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    C.max_bounces = 10; C.diffuse_bounces = 5; C.glossy_bounces = 5; C.transparent_max_bounces = 24; C.transmission_bounces = 6; C.sample_clamp_indirect = 6; C.caustics_reflective = C.caustics_refractive = False; C.use_light_tree = True; C.blur_glossy = .5
    R.resolution_x = larg; R.resolution_y = round(larg / ratio); R.resolution_percentage = 100; R.use_persistent_data = True
    V = S.view_settings; V.view_transform = "AgX"; V.look = "AgX - Medium High Contrast"; V.exposure = expo; R.image_settings.file_format = "PNG"; R.filepath = sortie
    t = time.time(); bpy.ops.render.render(write_still=True); print("RENDU", os.path.basename(sortie), round(time.time() - t), "s", flush=True)


def carte_profondeur(sortie, larg=480, ratio=1.6):
    """Distance de chaque point à la caméra, par lancer de rayons (pour l'effet de relief)."""
    import numpy as np
    S = bpy.context.scene; cam = S.camera; dg = bpy.context.evaluated_depsgraph_get(); h = round(larg / ratio); fr = [cam.matrix_world @ v for v in cam.data.view_frame(scene=S)]; hd, bd, bg, hg = fr; o = cam.matrix_world.translation; av = cam.matrix_world.to_quaternion() @ Vector((0, 0, -1)); a = np.full((h, larg), 400., "f4")
    for j in range(h):
        for i in range(larg):
            u, v = (i + .5) / larg, (j + .5) / h; d = (hg.lerp(hd, u).lerp(bg.lerp(bd, u), v) - o).normalized(); p = o; r = 0
            for _ in range(8):
                ok, q, _n, k, ob, _m = S.ray_cast(dg, p, d)
                if not ok: break
                mt = ob.data.materials[0].name if ob.type == "MESH" and ob.data.materials and ob.data.materials[0] else ""
                if mt in ("vitre", "voilage"): p = q + d * .002; continue
                a[j, i] = (q - o).dot(av); break
    np.save(sortie, a)


if __name__ == "__main__":
    A = sys.argv[sys.argv.index("--") + 1:]; bpy.ops.wm.read_factory_settings(use_empty=True); import appartement
    art = [os.path.join(ACTIFS, f"art{i}.png") for i in range(4)]
    appartement.construire(art, bpy.context.scene.collection); S = bpy.context.scene
    H0 = 6.7  # le niveau visité est au-dessus du sol : le garde-corps et l'horizon tombent juste
    larg, ech = int(A[0]), int(A[1])
    for x in A[2:]:
        nom, moment = x.split(":"); nuit = moment == "nuit"; p, c, f, ej, en, dz = VUES[nom]; regler(nuit)
        ciel("h_qwantani_dusk_2_puresky.hdr", .10, 90, (.55, .7, 1, 1)) if nuit else ciel("h_suburban_garden.hdr", 1.0, 150)
        camera(p, c, f); rendre(os.path.join(os.environ["DUC_SORTIE"], f"{nom}-{moment}.png"), larg, ech, en if nuit else ej)
        if moment == "jour" and larg > 1500: carte_profondeur(os.path.join(os.environ["DUC_SORTIE"], f"{nom}.npy"))
