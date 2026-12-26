"""Tableaux abstraits originaux, aux couleurs de DUC."""
import sys, math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops
C = ["#536574", "#D6B36A", "#F2E5C2", "#3D3024", "#0F172A", "#b8795a", "#8d9a94"]
def grain(im, a, f=14):
    n = Image.effect_noise(im.size, f).convert("RGB"); return Image.blend(im, ImageChops.overlay(im, n), a)
def forme(d, r, cx, cy, ray, coul, k=9):
    p = [(cx + ray * (1 + r.uniform(-.28, .28)) * math.cos(6.283 * i / k), cy + ray * (1 + r.uniform(-.28, .28)) * math.sin(6.283 * i / k)) for i in range(k)]; q = []
    for i in range(k):  # courbe lisse fermée
        a, b, c, e = p[i - 1], p[i], p[(i + 1) % k], p[(i + 2) % k]
        for t in (j / 20 for j in range(20)): q.append(tuple(.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - e[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + e[m]) * t ** 3) for m in (0, 1)))
    d.polygon(q, fill=coul)
def oeuvre(g, w, h, plan):
    r = random.Random(g); im = Image.new("RGB", (w * 2, h * 2), "#ece3d0"); d = ImageDraw.Draw(im)
    for x, y, ray, c in plan: forme(d, r, x * w * 2, y * h * 2, ray * w * 2, C[c])
    for _ in range(3):
        x, y, a = r.uniform(.2, .7) * w * 2, r.uniform(.2, .8) * h * 2, r.uniform(-.6, .6); d.line([(x + t * 9, y + 60 * math.sin(t / 14 + a) + t * a * 3) for t in range(100)], fill=C[4], width=7, joint="curve")
    return grain(im.resize((w, h), Image.LANCZOS), .18)
o = sys.argv[1]
oeuvre(3, 1000, 1000, [(.35, .35, .27, 0), (.68, .5, .24, 1), (.42, .74, .2, 5)]).save(o + "/art0.png"); oeuvre(8, 1000, 1000, [(.62, .3, .25, 3), (.35, .58, .26, 6), (.7, .72, .17, 1)]).save(o + "/art1.png")
oeuvre(5, 800, 1140, [(.5, .3, .3, 1), (.45, .62, .28, 0), (.6, .82, .15, 5)]).save(o + "/art2.png"); oeuvre(13, 1200, 900, [(.3, .5, .22, 0), (.55, .4, .19, 1), (.75, .6, .17, 3)]).save(o + "/art3.png")
