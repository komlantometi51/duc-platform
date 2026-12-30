"""Les arbres du parc, vus de loin : trois arbres Poly Haven (CC0) photographiés de jour et de nuit sur fond transparent.
python arbres.py -- sortie.png taille échantillons"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector
import rendu
from base import *
OUT, T, E = sys.argv[-3], int(sys.argv[-2]), int(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; collection("decor", S.collection); R = S.render; R.engine = "CYCLES"; S.cycles.device = "CPU"; S.cycles.samples = E; R.film_transparent = True; R.resolution_x = R.resolution_y = T; R.image_settings.file_format = "PNG"; R.image_settings.color_mode = "RGBA"; S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"
c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); c.data.type = "ORTHO"; S.collection.objects.link(c); S.camera = c; A = np.zeros((2 * T, 3 * T, 4), "f4")
d = bpy.data.lights.new("s", "SUN"); d.angle = .03; s = bpy.data.objects.new("s", d); S.collection.objects.link(s); s.rotation_euler = (-Vector((.52, -.69, .55))).to_track_quat("-Z", "Y").to_euler()
for k in (1, 2, 3):
    avant = set(bpy.data.collections["decor"].objects); actif(f"island_tree_0{k}", 0, 0, 0, 40 * k, 1, recentre=True); bpy.context.view_layer.update(); neufs = [o for o in bpy.data.collections["decor"].objects if o not in avant]
    P = [i.matrix_world @ Vector(b) for i in bpy.context.evaluated_depsgraph_get().object_instances if i.object.type == "MESH" for b in i.object.bound_box]; h = max(p.z for p in P); w = max(max(abs(p.x), abs(p.y)) for p in P) * 2; c.data.ortho_scale = m = max(h, w) * 1.02; print(k, h, w)
    c.location = (0, -40, m / 2 + 40 * math.tan(.10)); c.rotation_euler = (math.pi / 2 - .10, 0, 0)
    for n in (0, 1):
        rendu.ciel("vue_tour_nuit.hdr" if n else "quartier_jour.hdr", .5 if n else .9, 90); d.energy = .05 if n else 4.2; d.color = (.6, .7, 1) if n else (1, .92, .8); S.view_settings.exposure = 2.6 if n else .1; R.filepath = OUT + "_t.png"; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(R.filepath, check_existing=False); a = np.empty(T * T * 4, "f4"); im.pixels.foreach_get(a); A[(1 - n) * T:(2 - n) * T, (k - 1) * T:k * T] = a.reshape(T, T, 4)
    for o in neufs: bpy.data.objects.remove(o)
im = bpy.data.images.new("o", 3 * T, 2 * T, alpha=True); im.pixels.foreach_set(A.ravel()); im.filepath_raw = OUT; im.file_format = "PNG"; im.save()
