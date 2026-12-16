"""Scènes d'ambiance : hero-accueil (2400x1200), bandeau-rse et bandeau-kits (1600x900)."""
from lib import *
import p_table, p_papier, p_bureau, p_bagagerie, p_kits
from p_kits import add, folded_cloth


def wood_table(y0=-140, y1=48, half=260, tone="#E3C59C"):
    """Plateau chêne clair à lames larges."""
    m = bamboo("x", lin(tone), strip=17, rough=.5, name="chene clair")
    m.mixc(.78, lin(tone)); m.mixc(m.remap(m.noise(scale=.5, detail=6, rough=.65, stretch=(.07, 1, 1), dist=.6), .42, .68, 0, .28), lin("#B98F5E"))
    o = box(half * 2, y1 - y0, 4, .4, m, name="plateau", loc=(0, (y0 + y1) / 2, -4)); return o


def wall(y=150, color="#F3F1EC"):
    m = Mat("mur", lin(color), .95); m.bump(m.noise(scale=.6, detail=5), .06, .25)
    return mesh("mur", [(-900, y, -120), (900, y, -120), (900, y, 500), (-900, y, 500)], [(0, 1, 2, 3)], m, smooth=False)


def daylight(target, window=True, sun=.9, amb=.5, az=-58, el=36, size=70):
    """Lumière de fenêtre : grande source douce à gauche, ambiance claire, reflets studio."""
    world(amb, .8)
    d = lambda a, e: (math.sin(math.radians(a)) * math.cos(math.radians(e)), -math.cos(math.radians(a)) * math.cos(math.radians(e)), math.sin(math.radians(e)))
    softbox("fenetre", target, d(az, el), 460, size * 2.9, size * 2.9, sun, (1, .975, .94))
    softbox("ciel", target, d(50, 30), 320, 260, 200, .14, (.95, .98, 1))
    softbox("contre", target, d(155, 48), 260, 120, 60, .22, (1, .98, .95))


def window_patch(target, az=-62, el=27, strength=1.1, w=52, h=74, bar=5, dist=260):
    """Tache de soleil à travers une fenêtre à petits bois (cache invisible à la caméra)."""
    a, e = math.radians(az), math.radians(el); d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    l = bpy.data.lights.new("soleil", "SUN"); l.energy = strength; l.angle = math.radians(2.6); l.color = (1, .93, .82)
    o = link(bpy.data.objects.new("soleil", l)); o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    xs = [-900, -w - bar / 2, -bar / 2, bar / 2, w + bar / 2, 900]; ys = [-900, -h - bar / 2, -bar / 2, bar / 2, h + bar / 2, 900]; V, F = [], []
    for i in range(5):
        for j in range(5):
            if i in (1, 3) and j in (1, 3): continue
            k = len(V); V += [(xs[i], ys[j], 0), (xs[i + 1], ys[j], 0), (xs[i + 1], ys[j + 1], 0), (xs[i], ys[j + 1], 0)]; F.append((k, k + 1, k + 2, k + 3))
    g = mesh("cache", V, F, Mat("cache", (0, 0, 0, 1), 1), smooth=False); g.location = Vector(target) + d * dist; g.rotation_euler = o.rotation_euler
    c = bpy.data.collections.new("cache"); c.objects.link(g)
    for x in bpy.context.scene.objects:                # le cache n'arrête que le soleil
        if x.type == "LIGHT" and x != o:
            b = bpy.data.collections.get("sans_cache") or bpy.data.collections.new("sans_cache"); x.light_linking.blocker_collection = b
    b = bpy.data.collections.get("sans_cache")
    for x in bpy.context.scene.objects:
        if x.type == "MESH" and x != g: b.objects.link(x)
    g.visible_camera = g.visible_glossy = g.visible_diffuse = g.visible_transmission = False


def leaf_mesh(L, W, curl, name="feuille"):
    n, k = 16, 7; V, UV = [], []
    for i in range(n):
        t = i / (n - 1); w = W * (math.sin(math.pi * t ** .8) ** .9) * (1 - .25 * t) + .01
        for j in range(k):
            u = j / (k - 1) * 2 - 1
            V.append((u * w / 2, t * L, -curl * L * t ** 2 + abs(u) * w * .16 + .03 * L * math.sin(t * 7 + u))); UV.append((u, t))
    return V, grid_faces(n, k), UV


def plant(root, h=44, seed=3, pot=None, n_stems=15):
    """Plante d'intérieur en pot céramique : tiges arquées, feuilles lancéolées."""
    R = np.random.RandomState(seed)
    pm = Mat("pot", pot or lin("#EFEDE8"), .55); pm.bump(pm.noise(scale=2, detail=4), .03, .4)
    lathe(fillet([(0, .2), (5.6, .2), (6.0, 0), (6.4, .5), (8.2, 13.6), (8.2, 14), (7.6, 14), (7.4, 12.6), (0, 12.5)], [0, .1, .2, .4, .2, .2, .2, .1, 0], 6), pm, root, 96, "pot")
    lathe([(0, 12.7), (7.45, 12.7)], Mat("terre", lin("#3A2C20"), .95), root, 48, "terre")
    m = Mat("feuille", lin("#4F7F35"), .42); u, v, _ = m.xyz(m.uv())
    inf = m.node("ShaderNodeObjectInfo").outputs["Random"]
    m.mixc(m.remap(inf, 0, 1, 0, .75), lin("#2F5B2B")); m.mixc(m.remap(m.math("ABSOLUTE", u), 0, .07, .55, 0, True), lin("#A9C77C"))
    rib = m.math("SINE", m.math("MULTIPLY", m.math("SUBTRACT", v, m.math("MULTIPLY", m.math("ABSOLUTE", u), .22)), 75.)); m.bump(rib, .03, .35)
    m.b.inputs["Subsurface Weight"].default_value = .12; m.b.inputs["Subsurface Radius"].default_value = (.3, .6, .1)
    lm = m.done(); st = Mat("tige", lin("#5E7F3C"), .6).done(); meshes = []
    for k in range(5):
        V, F, UV = leaf_mesh(R.uniform(8, 13), R.uniform(3.6, 5.4), R.uniform(.12, .42)); o = mesh("feuille", V, F, lm, root, angle=None, uvs=UV); subdiv(o, 1); meshes.append(o.data); bpy.data.objects.remove(o)
    for s in range(n_stems):
        a = s * 2.399 + R.uniform(-.3, .3); lean = R.uniform(.12, .62); hh = h * R.uniform(.62, 1.0) * (1 - .25 * lean)
        P = smooth_path([(1.5 * math.cos(a) * 1.4, 1.5 * math.sin(a) * 1.4, 12.4), (hh * lean * .3 * math.cos(a), hh * lean * .3 * math.sin(a), 12.4 + hh * .45), (hh * lean * math.cos(a), hh * lean * math.sin(a), 12.4 + hh * .9), (hh * lean * 1.4 * math.cos(a), hh * lean * 1.4 * math.sin(a), 12.4 + hh)], 40)
        tube(P, np.linspace(.22, .09, 40), st, root, name="tige", n=8)
        for i, t in enumerate(np.linspace(.34, 1, 8)):
            p = P[int(t * 39)]; q = a + (i % 2 * 2 - 1) * R.uniform(.7, 1.5) if t < .98 else a
            o = link(bpy.data.objects.new("feuille", meshes[R.randint(5)]), root); o.modifiers.new("s", "SUBSURF").render_levels = 1
            o.location = p; o.rotation_euler = (R.uniform(-.1, .65), R.uniform(-.35, .35), q - math.pi / 2); o.scale = (R.uniform(.7, 1.05) * (1.1 - .35 * t),) * 3


def cam(loc, look, lens, focus, fstop):
    c = bpy.data.cameras.new("cam"); c.lens = lens; c.sensor_width = 36; c.clip_end = 5000; o = link(bpy.data.objects.new("cam", c)); bpy.context.scene.camera = o
    o.location = loc; o.rotation_euler = (Vector(loc) - Vector(look)).to_track_quat("Z", "Y").to_euler()
    # unités en cm : le diaphragme est mis à l'échelle (f/100)
    c.dof.use_dof = True; c.dof.focus_distance = (Vector(loc) - Vector(focus)).length; c.dof.aperture_fstop = fstop / 10
    return o


def lean(g, z=0.):
    """Pose un objet incliné sur le plan de travail."""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); m = 1e9
    for o in g.children_recursive:
        if o.type == "MESH":
            e = o.evaluated_get(dg); a = np.empty(len(e.data.vertices) * 3); e.data.vertices.foreach_get("co", a)
            M = np.array(o.matrix_world); m = min(m, (a.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])[:, 2].min())
    g.location.z += z - m


def standing_book(build, color, r, loc, rz, ribbon=False):
    g = add(build, color, r, loc, (0, 0, 0), "carnet")
    for o in list(g.children):          # signet retiré : il traînerait sous la tranche
        if o.name.startswith("signet"): bpy.data.objects.remove(o)
    g.rotation_euler = (Matrix.Rotation(math.radians(rz), 3, "Z") @ Matrix.Rotation(math.radians(73), 3, "X")).to_euler()
    lean(g); return g


def hero(A):
    wood_table(tone="#DCC9AE"); wall(150)
    r = empty("compo")
    add(p_bagagerie.tote, "naturel", r, (40, 12, 0), (0, 0, -6))
    add(p_table.bottle, "blanc", r, (58.5, -6, 0), (0, 0, 6))
    add(p_table.mug, "blanc", r, (66.5, -20, 0), (0, 0, -6))
    standing_book(p_papier.carnet, "orange", r, (18.5, -3, 0), 9)
    add(p_bureau.pen_recycled, "blanc", r, (42, -24, 0), (0, 0, 10))
    plant(empty("plante", (17.5, 30, 0), parent=r), 33)
    daylight((40, 0, 15), sun=.82, amb=.44); window_patch((30, 150, 62))
    cam((0, -285, 62), (0, 0, 23.5), 62, (45, -4, 12), 4)


def rse(A):
    wood_table(tone="#DECDB3"); wall(140, "#F1EDE3")
    r = empty("compo")
    add(p_bagagerie.tote, "naturel", r, (8, 14, 0), (0, 0, -6))
    add(p_table.travel_mug, "bambou", r, (33, -12, 0), (0, 0, 4))
    add(p_table.lunchbox, "sable", r, (51, -10, 0), (0, 0, -14))
    standing_book(p_papier.carnet_kraft, "kraft", r, (-19, -1, 0), 10)
    add(p_bureau.pen_bamboo, "bambou", r, (12, -25, 0), (0, 0, 10))
    plant(empty("plante", (-28, 28, 0), parent=r), 37, 6, lin("#D9C3A0"))
    daylight((10, 0, 15), sun=.82, amb=.44); window_patch((40, 140, 60))
    cam((8, -225, 58), (8, 0, 21.5), 62, (10, -4, 10), 4)


def kits(A):
    wood_table(tone="#DECDB3"); wall(150, "#F2F0EB")
    r = empty("compo")
    add(p_kits.kit_premium, "nuit", r, (26, 6, 0), (0, 0, -14), "kit premium")
    add(p_kits.kit_essential, "kraft", r, (-30, 0, 0), (0, 0, 13), "kit essentiel")
    daylight((0, 0, 12), sun=.9, amb=.48, az=-35, el=55, size=80); window_patch((20, 150, 55), strength=.8)
    cam((0, -200, 92), (0, 3, 14.5), 62, (0, -6, 9), 6)


S = {"hero-accueil": (hero, 2400, 1200), "bandeau-rse": (rse, 1600, 900), "bandeau-kits": (kits, 1600, 900)}


def run(n, A):
    f, w, h = S[n]; reset(); k = A.size / 1200
    setup_render(int(w * k), int(h * k), A.samples, transparent=False)
    f(A)
    render(os.path.join(A.out or os.path.join(OUT, "scenes"), n + ".webp"), bg=None, quality=88, tmp=A.tmp)
