"""Coffrets de bienvenue : réutilisent les produits des autres familles."""
from lib import *
import p_table, p_papier, p_bureau, p_bagagerie


def add(build, color, root, loc=(0, 0, 0), rot=(0, 0, 0), name="article"):
    g = empty(name, loc, rot, parent=root); build(color, g); return g


def crinkle(root, W, D, z0, z1, n=700, color=None, seed=2, holes=()):
    """Frisure de papier : languettes pliées en accordéon, orientations aléatoires."""
    R = np.random.RandomState(seed); V, F = [], []
    for k in range(n):
        for _ in range(20):
            x, y = R.uniform(-W / 2, W / 2), R.uniform(-D / 2, D / 2)
            if not any(abs(x - a) < w and abs(y - b) < h for a, b, w, h in holes): break
        z = R.uniform(z0, z1); L = R.uniform(4, 9); m = int(L / .55); a = R.uniform(0, 2 * math.pi); tilt = R.normal(0, .28); cv = R.normal(0, .12)
        w = R.uniform(.28, .42); i0 = len(V); p = np.array([x, y, z]); amp = R.uniform(.10, .2)
        roll = R.uniform(-.9, .9)
        for i in range(m):
            t = (i - m / 2) * .42; q = a + cv * t; d = np.array([math.cos(q), math.sin(q), tilt]); s = np.array([-math.sin(q) * math.cos(roll), math.cos(q) * math.cos(roll), math.sin(roll)]); nn = np.cross(d, s)
            c = p + d * t + nn * amp * (1 if i % 2 else -1)
            c[0] = np.clip(c[0], -W / 2 + .2, W / 2 - .2); c[1] = np.clip(c[1], -D / 2 + .2, D / 2 - .2); c[2] = max(c[2], z0 * .5 + .1)
            V += [c - s * w / 2, c + s * w / 2]
            if i: b = i0 + 2 * i; F.append((b - 2, b - 1, b + 1, b))
    m = Mat("frisure", color or lin("#D9B88A"), .85); m.vary(.22, scale=.35, detail=2)
    o = mesh("frisure", V, F, m, root, smooth=False); solidify(o, .025, 0); return o


def open_box(root, W, D, H, mat, inner, t=.4, lid_angle=104, lid_h=2.6, r=.12, logo_mat=None):
    """Coffret à couvercle rabattable ouvert vers l'arrière."""
    mo, mi = mat, inner
    box(W, D, t, r, mo, root, 2, "fond")
    for nme, w, d, loc in (("avant", W, t, (0, -D / 2 + t / 2, 0)), ("arriere", W, t, (0, D / 2 - t / 2, 0)), ("gauche", t, D - 2 * t + .02, (-W / 2 + t / 2, 0, 0)), ("droite", t, D - 2 * t + .02, (W / 2 - t / 2, 0, 0))):
        box(w, d, H, r, mo, root, 2, nme, loc=loc)
    g = empty("couvercle", (0, D / 2 - .12, H - .1), (lid_angle, 0, 0), parent=root)     # charnière arrière
    lm = logo_mat or mi
    box(W + .5, D + .4, t, r, lm, g, 2, "panneau", loc=(0, (D + .4) / 2, -t))
    for nme, w, d, loc in (("rabat haut", W + .5, t, (0, D + .4 - t / 2, -t)), ("rabat g", t, D, (-(W + .5) / 2 + t / 2, D / 2, -t)), ("rabat d", t, D, ((W + .5) / 2 - t / 2, D / 2, -t))):
        box(w, d, lid_h, r, mo, g, 2, nme, loc=loc)
    return g


def folded_cloth(root, w, d, h, color, layers=4, logo=None, lw=8, flecks=.5):
    """Textile plié : section en serpentin extrudée, bords ronds."""
    t = h / layers; pts = []
    for k in range(layers):
        z = t * (k + .5); a, b = (-d / 2 + t / 2, d / 2 - t / 2) if k % 2 == 0 else (d / 2 - t / 2, -d / 2 + t / 2)
        pts += [(y, z + .05 * math.sin(y * .8 + k * 2)) for y in np.linspace(a, b, 24)]
        if k < layers - 1:
            s = 1 if k % 2 == 0 else -1
            pts += [(b + s * t * .5 * math.sin(q), z + t * .5 * (1 - math.cos(q))) for q in np.linspace(0, math.pi, 10)[1:-1]]
    R = np.random.RandomState(5); nx = 60; V, UV = [], []; L = 0; ls = [0]
    for a, b in zip(pts[:-1], pts[1:]): L += math.dist(a, b); ls.append(L)
    for (y, z), l in zip(pts, ls):
        for i in range(nx):
            u = i / (nx - 1) - .5; x = u * w * (1 + .012 * math.sin(l * .45 + 1))
            V.append((x, y, z * (1 + .05 * math.sin(x * .35 + y * .3)) - .12 * (abs(u) * 2) ** 8)); UV.append((x, l))
    m = cotton(color, pitch=.12, shade=.2, flecks=flecks)
    if logo:
        e = empty("marq", (0, 0, h), parent=root); m.logo(logo, lw, "obj", e, depth=t * .8, rough=.75, ink=0)
    o = mesh("textile plie", V, grid_faces(len(pts), nx), m, root, angle=None, uvs=UV); solidify(o, t * .86, 0); bv = o.modifiers.new("b", "BEVEL"); bv.width = t * .3; bv.segments = 3; bv.limit_method = "ANGLE"; subdiv(o, 1)
    return o


def kit_essential(color, root):
    W, D, H = 37, 28, 9
    mk = kraft(); e = empty("marq", (0, -D / 2, H * .48), (90, 0, 0), parent=root); mk.logo("color", 9.5, "obj", e, depth=.6, rough=.7, ink=0); mk = mk.done()
    ml = kraft(name="kraft couvercle"); g = open_box(root, W, D, H, mk, mk, .42, 106, 2.8, .1, None)
    e2 = empty("marq2", (0, D * .55, 0), parent=g); ml.logo("color", 19, "obj", e2, depth=1, rough=.7, ink=0); pm = ml.done()
    for o in g.children:
        if o.name.startswith("panneau"): o.data.materials.clear(); o.data.materials.append(pm)
    crinkle(root, W - 1, D - 1, .6, 5.4, 1500)
    add(p_papier.PRODUCTS["carnet-a5"]["build"], "orange", root, (-8.6, -.4, 5.6), (2.5, -2, 4))
    add(p_table.mug, "blanc", root, (9.2, 3.6, 3.2), (0, 0, -8))
    add(p_bureau.pen_bamboo, "bambou", root, (8.6, -8.6, 6.0), (0, 0, 10))
    return dict(detail=dict(target=(2.5, -1, 7.5), width=30, az=-14, el=46, dof=4))


def kit_premium(color, root):
    W, D, H = 44, 31, 10
    def shell(n):
        m = Mat(n, C["nuit"], .5); m.bump(m.noise(scale=20, detail=3), .004, .5); return m
    mk = shell("coffret"); e = empty("marq", (0, -D / 2, H * .48), (90, 0, 0), parent=root); mk.logo("white", 10.5, "obj", e, depth=.6, rough=.35, ink=.001); mk = mk.done()
    g = open_box(root, W, D, H, mk, mk, .45, 106, 2.6, .12)
    ml = shell("coffret couvercle"); e2 = empty("marq2", (0, D * .55, 0), parent=g); ml.logo("white", 22, "obj", e2, depth=1, rough=.35, ink=.001); pm = ml.done()
    for o in g.children:
        if o.name.startswith("panneau"): o.data.materials.clear(); o.data.materials.append(pm)
    # liseré orange sur la tranche de la cuve
    P = np.array(rect(W - .45, D - .45, .2, 4)); tube(smooth_path(np.c_[P, np.full(len(P), H)], 400, True), .1, Mat("lisere", C["orange"], .5), root, closed=True, name="lisere", n=8)
    crinkle(root, W - 1.2, D - 1.2, .8, 5.6, 1900, lin("#EDE6DA"), seed=8)
    add(p_table.bottle, "blanc", root, (15.4, -11.4, 7.4), (-90, 0, 0))
    add(p_papier.PRODUCTS["carnet-a5"]["build"], "orange", root, (-12.2, .2, 6.2), (0, 0, 2))
    add(p_bureau.pen_recycled, "nuit", root, (2.9, -9.8, 6.6), (0, 0, 8))
    t = empty("tote plie", (3.1, 4.4, 5.6), (0, 0, -2), parent=root); folded_cloth(t, 13.5, 16.5, 2.9, lin("#F6E7CC"), 4, "color", 8.5)
    return dict(detail=dict(target=(3, 0, 8), width=36, az=-14, el=46, dof=4))


PRODUCTS = {
    "kit-essentiel": dict(colors=["kraft"], build=kit_essential, rot=-20, el=34, fill=.82, light=dict(key_el=58, key=.7, fill_l=.24)),
    "kit-premium": dict(colors=["nuit"], build=kit_premium, rot=-20, el=34, fill=.82, light=dict(key_el=58, key=.7, fill_l=.24)),
}
