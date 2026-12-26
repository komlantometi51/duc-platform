"""Coussins, couette et plaid : simulation de tissu, une seule fois, enregistrée dans textiles.blend."""
import bpy, sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; sortie = sys.argv[sys.argv.index("--") + 1]


def objet(nom, v, f):
    me = bpy.data.meshes.new(nom); me.from_pydata(v, [], f); me.update(); me.shade_smooth()
    o = bpy.data.objects.new(nom, me); S.collection.objects.link(o)
    return o


def fige(o, n):
    for i in range(1, n + 1): S.frame_set(i)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    r = bpy.data.objects.new(o.name + "_ok", me); me.shade_smooth()
    S.frame_set(1)
    return r


def oreiller(nom, l, h, pression, n=44, graine=1):
    a = random.Random(graine); v, f, idx = [], [], {}
    m = max(8, int(n * h / l))
    for c in (0, 1):
        for j in range(m + 1):
            for i in range(n + 1):
                bord = i in (0, n) or j in (0, m)
                if c and bord: idx[c, i, j] = idx[0, i, j]; continue
                idx[c, i, j] = len(v); v.append((l * (i / n - .5), h * (j / m - .5), 0 if bord else (0.004 if c else -0.004) + a.uniform(-.001, .001)))
        for j in range(m):
            for i in range(n):
                q = (idx[c, i, j], idx[c, i + 1, j], idx[c, i + 1, j + 1], idx[c, i, j + 1]); f.append(q if c else q[::-1])
    o = objet(nom, v, f); k = o.modifiers.new("c", "CLOTH"); t = k.settings
    t.quality = 8; t.mass = 0.2; t.use_pressure = True; t.uniform_pressure_force = pression; t.effector_weights.gravity = 0
    t.tension_stiffness = t.compression_stiffness = 12; t.shear_stiffness = 6; t.bending_stiffness = 0.35; t.shrink_min = -0.02; t.air_damping = 4
    k.point_cache.frame_end = 45; k.collision_settings.use_collision = False
    return fige(o, 45)


def corps(x, y, z, zb=0.0):
    v = [(sx * x / 2, sy * y / 2, q) for q in (zb, z) for sy in (-1, 1) for sx in (-1, 1)]
    o = objet("corps", v, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)])
    b = o.modifiers.new("b", "BEVEL"); b.width = 0.05; b.segments = 4; s = o.modifiers.new("c", "COLLISION"); o.collision.thickness_outer = 0.012; o.collision.cloth_friction = 25
    return o


def nappe(nom, x0, x1, y0, y1, z, pas, n, raideur, epais, graine):
    a = random.Random(graine); nx, ny = int((x1 - x0) / pas), int((y1 - y0) / pas); v = []; f = []
    from mathutils import noise, Vector
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny
            v.append((x, y, z + 0.05 * noise.noise(Vector((x * 2.2, y * 2.2, graine)))))
    for j in range(ny):
        for i in range(nx): q = j * (nx + 1) + i; f.append((q, q + 1, q + nx + 2, q + nx + 1))
    o = objet(nom, v, f); k = o.modifiers.new("c", "CLOTH"); t = k.settings; t.quality = 7; t.mass = 0.35; t.air_damping = 1.5
    t.tension_stiffness = t.compression_stiffness = 15; t.shear_stiffness = 5; t.bending_stiffness = raideur; t.shrink_min = -0.045
    c = k.collision_settings; c.distance_min = 0.01; c.collision_quality = 4; c.use_self_collision = True; c.self_distance_min = 0.008; k.point_cache.frame_end = n
    r = fige(o, n); o.hide_viewport = True; S.collection.objects.link(r)
    e = r.modifiers.new("e", "SOLIDIFY"); e.thickness = epais; e.offset = 1; s = r.modifiers.new("s", "SUBSURF"); s.levels = s.render_levels = 1
    return r


garder = [oreiller("oreiller", .72, .50, 6.0, graine=3), oreiller("coussin_carre", .50, .50, 5.0, graine=5), oreiller("coussin_long", .60, .34, 6.0, graine=8)]
for nom, l in (("grand", 1.8), ("moyen", 1.6)):
    m = corps(l, 2.0, 0.56); g = nappe("couette_" + nom, -l / 2 - .36, l / 2 + .36, -1.06, .52, 0.64, 0.028, 55, 0.6, 0.028, 4 if nom == "grand" else 9); g.name = "couette_" + nom; garder.append(g)
    c = bpy.data.objects.new("col", g.data.copy()); S.collection.objects.link(c); c.modifiers.new("c", "COLLISION"); c.collision.thickness_outer = 0.034; c.collision.cloth_friction = 30
    p = nappe("plaid_" + nom, -l / 2 - .30, l / 2 + .30, -.98, -.40, 0.72, 0.024, 50, 0.3, 0.007, 2); p.name = "plaid_" + nom; garder.append(p)
    for q in (m, c): bpy.data.objects.remove(q)
bpy.data.libraries.write(sortie, set(garder)); print("TEXTILES", [(o.name, len(o.data.vertices), [round(x, 2) for x in o.dimensions]) for o in garder])
