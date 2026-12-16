"""Rendu des visuels produits.
blender -b --python render.py -- [--only slug,slug] [--colors c,c] [--views main,detail] [--samples 256] [--size 1200] [--out dossier]
blender -b --python render.py -- --scene hero-accueil,bandeau-rse,bandeau-kits
"""
import sys, os, argparse, importlib, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import *

REG = {}
for m in ("p_table", "p_papier", "p_bureau", "p_textile", "p_bagagerie", "p_plv", "p_kits"):
    if os.path.exists(os.path.join(lib.HERE, m + ".py")):
        REG.update(importlib.import_module(m).PRODUCTS)

ap = argparse.ArgumentParser()
for a, d in (("only", ""), ("colors", ""), ("views", "main,detail"), ("scene", ""), ("out", ""), ("tmp", os.environ.get("TMPDIR", "/tmp"))):
    ap.add_argument("--" + a, default=d)
ap.add_argument("--samples", type=int, default=256); ap.add_argument("--size", type=int, default=1200); ap.add_argument("--save", action="store_true")
A = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])


def product(slug, color, view):
    p = REG[slug]; reset(); setup_render(A.size, A.size, A.samples)
    root = empty(slug)
    info = p["build"](color, root) or {}
    root.rotation_euler = [math.radians(a) for a in (p.get("tilt", 0), 0, p.get("rot", 0))]
    root.location = p.get("loc", (0, 0, 0))
    bpy.context.view_layer.update()
    if p.get("ground"): root.location.z -= rendered_points()[:, 2].min(); bpy.context.view_layer.update()
    studio(**p.get("light", {}))
    if view == "main":
        camera(0, p.get("el", 20), p.get("fill", .75), p.get("lens", 85), roll=p.get("roll", 0))
    else:
        d = dict(info["detail"])
        camera(d.get("az", -20), d.get("el", 25), lens=d.get("lens", 85), target=root.matrix_world @ Vector(d["target"]), width=d["width"], dof=d.get("dof", 2.0), roll=d.get("roll", 0))
    out = os.path.join(A.out or os.path.join(OUT, "products"), "%s--%s--%s.webp" % (slug, color, view))
    if A.save: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(A.tmp, slug + ".blend"))
    render(out, tmp=A.tmp, fade=view == "main")


if A.scene:
    import scenes
    for n in A.scene.split(","):
        scenes.run(n, A)
else:
    for slug in (A.only.split(",") if A.only else REG):
        cols = REG[slug]["colors"]
        for c in cols:
            if A.colors and c not in A.colors.split(","): continue
            for v in A.views.split(","):
                if v == "detail" and c != cols[0] and not (A.colors and A.views == "detail"): continue
                try: product(slug, c, v)
                except Exception: traceback.print_exc(); print("ECHEC", slug, c, v, flush=True)
