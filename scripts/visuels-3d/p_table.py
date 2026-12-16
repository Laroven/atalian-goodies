"""Famille table & boisson : mugs, gourdes, lunch-box."""
from lib import *


def mug(color, root):
    ext = {"blanc": C["blanc"], "nuit": C["nuit"]}[color]
    inn = {"blanc": C["orange"], "nuit": C["blanc"]}[color]
    R, H, T = 4.1, 9.4, .36
    glaze = dict(Coat_Weight=1., Coat_Roughness=.035, Coat_IOR=1.5)
    face = empty("face", parent=root)
    mo = Mat("ceramique", ext, .22, **glaze)
    mo.bump(mo.noise(scale=.55, detail=2), .035, .35)
    mo.logo("color" if color == "blanc" else "white", 6.2, "cyl", face, R, at=(0, 5.0), rough=.18, ink=.0015)
    mi = Mat("email interieur", inn, .22, **glaze)
    out = fillet([(0, .28), (2.95, .28), (3.05, 0), (3.5, 0), (R, .75), (R, H), (R - T / 2, H + .02)], [0, .08, .1, .25, 1.2, .17, 0], 10)
    out = [p for p in out if True]
    # subdivision verticale régulière pour un galbe propre
    lathe(out, mo, root, name="corps", angle=60)
    inner = fillet([(R - T / 2, H + .02), (R - T, H), (R - T, .7), (0, .62)], [0, .17, 1.3, 0], 10)
    lathe(inner, mi, root, name="interieur", angle=60)
    ctl = [(R - .28, 0, 7.75), (R + .75, 0, 8.02), (R + 2.35, 0, 7.45), (R + 2.95, 0, 5.6), (R + 2.35, 0, 3.55), (R + .95, 0, 2.2), (R - .22, 0, 1.75)]
    p = smooth_path(ctl, 90)
    s = np.linspace(0, 1, 90); flare = 1 + .42 * np.exp(-s / .05) + .42 * np.exp(-(1 - s) / .05)
    sec = [(.74 * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)), .43 * math.copysign(abs(math.sin(a)) ** .9, math.sin(a))) for a in np.linspace(0, 2 * math.pi, 32, endpoint=False)]
    mh = Mat("ceramique anse", ext, .22, **glaze)
    sweep(p, sec, (0, 1, 0), mh, root, scale=flare, name="anse", angle=70)
    return dict(detail=dict(target=(0, -R, 5.2), width=7.4, az=-16, el=12))


def bottle(color, root):
    """Gourde isotherme : poudrage mat, bouchon inox brossé."""
    R = 3.55; H = 19.2
    base = {"blanc": C["blanc"], "nuit": C["nuit"], "orange": C["orange"]}[color]
    m = Mat("poudrage", base, .46); m.b.inputs["Specular IOR Level"].default_value = .4
    m.bump(m.noise(scale=26, detail=2), .006, .5)
    e = empty("marq", parent=root)
    m.logo("color" if color == "blanc" else "white", 10.5, "cyl", e, R, at=(0, 9.4), rot=90, rough=.35, ink=.0015)
    pf = fillet([(0, .25), (2.9, .25), (3.0, .0), (3.25, 0), (R, .35), (R, 15.6), (2.15, 18.2), (2.02, H), (1.9, H)], [0, .05, .05, .12, .3, 3.2, 1.2, .06, 0], 14)
    lathe(pf, m, root, 192, "corps")
    ss = metal("inox brosse", rough=.24, brushed=(.25, .25, 34)).done()
    pol = metal("inox poli", rough=.12).done()
    lathe(fillet([(1.7, H - .05), (2.0, H - .05), (2.0, H + .28), (1.7, H + .28)], [0, .05, .05, 0], 4), pol, root, 160, "col")
    z = H + .34
    lathe(fillet([(0, z), (2.18, z), (2.24, z + .1), (2.24, z + 3.1), (1.98, z + 3.32), (0, z + 3.32)], [0, .05, .06, .16, .12, 0], 8), ss, root, 192, "bouchon")
    lathe(fillet([(2.2, z + .38), (2.252, z + .38), (2.252, z + .44), (2.2, z + .44)], 0), Mat("rainure", lin("#55585B"), .4, 1.), root, 160, "rainure")
    return dict(detail=dict(target=(.2, -1.5, 12.6), width=17.5, az=2, el=10))


def steel_bottle(color, root):
    """Gourde inox simple paroi, bouchon inox et bambou, anse."""
    R = 3.7; H = 18.4
    m = metal("inox brosse", rough=.27, brushed=(.22, .22, 30))
    e = empty("marq", parent=root)
    m.logo("color", 6.3, "cyl", e, R, at=(0, 8.8), rough=.4, ink=.001)
    pf = fillet([(0, .3), (2.9, .3), (3.1, 0), (3.35, 0), (R, .4), (R, 13.6), (R - .02, 13.7), (2.2, 16.9), (1.95, 17.4), (1.95, H), (1.8, H)], [0, .08, .06, .12, .35, 0, 3.4, 1.2, .3, .05, 0], 14)
    lathe(pf, m, root, 192, "corps")
    pol = metal("inox poli", rough=.12).done()
    lathe(fillet([(1.9, 17.5), (2.12, 17.5), (2.12, 17.8), (1.9, 17.8)], [0, .1, .1, 0], 6), pol, root, 160, "jonc")
    z = H - .1
    lathe(fillet([(0, z), (2.25, z), (2.25, z + 1.5), (0, z + 1.5)], [0, .08, .06, 0], 6), metal("inox bouchon", rough=.22, brushed=(.25, .25, 34)), root, 192, "bouchon")
    lathe(fillet([(0, z + 1.5), (2.25, z + 1.5), (2.25, z + 2.25), (0, z + 2.3)], [0, .02, .22, 0], 8), bamboo("x", strip=1.5), root, 160, "bambou")
    p = smooth_path([(-2.2, 0, z + .75), (-2.75, 0, z + .95), (-2.85, 0, z + 2.2), (-2.1, 0, z + 3.7), (0, 0, z + 4.35), (2.1, 0, z + 3.7), (2.85, 0, z + 2.2), (2.75, 0, z + .95), (2.2, 0, z + .75)], 100)
    g = empty("anse", (0, 0, 0), (0, 0, 22), parent=root)
    sweep(p, rect(.62, .2, .09, 5), (0, 1, 0), pol, g, name="anse")
    for s in (-1, 1):
        lathe(fillet([(0, 0), (.42, 0), (.42, .16), (0, .2)], [0, .04, .07, 0], 5), pol, g, 48, "rivet").matrix_local = Matrix.Translation((s * 2.2, 0, z + .75)) @ Matrix.Rotation(s * math.pi / 2, 4, "Y")
    return dict(detail=dict(target=(0, -2, 10), width=10.5, az=-2, el=14))


def travel_mug(color, root):
    """Mug de voyage : fourreau bambou, cerclages inox, couvercle."""
    r0, r1, z0, z1 = 3.05, 4.0, 1.1, 12.6
    m = bamboo_cyl(3.6, strip=1.9)
    e = empty("marq", parent=root)
    m.logo("color", 5.0, "cyl", e, 3.6, at=(0, 7.0), rough=.4, ink=.001)
    lathe(fillet([(r0 - .3, z0), (r0 + .02, z0), (r1, z1), (r1 - .3, z1)], [0, .06, .06, 0], 5), m, root, 192, "fourreau")
    ss = metal("inox brosse", rough=.22, brushed=(.25, .25, 34)).done()
    lathe(fillet([(0, .15), (2.5, .15), (2.6, 0), (2.85, 0), (3.02, .25), (3.08, 1.08), (2.6, 1.1)], [0, .05, .05, .1, .15, .04, 0], 6), ss, root, 192, "base")
    lathe(fillet([(3.6, z1), (4.02, z1), (4.12, z1 + 1.0), (3.9, z1 + 1.02)], [0, .05, .08, 0], 6), ss, root, 192, "cerclage")
    k = plastic(lin("#1B1E22"), .36); k = k.done()
    z = z1 + 1.0
    lathe(fillet([(3.6, z), (4.2, z), (4.22, z + .75), (3.85, z + 1.0), (3.65, z + .62), (0, z + .55)], [0, .06, .2, .14, .12, 0], 8), k, root, 192, "couvercle")
    g = empty("clapet", (0, 0, z + .56), (0, 0, 35), parent=root)
    slab(rect(1.5, 4.4, .72, 12, 0, .6), .42, k, g, bev=.14, seg=5, name="clapet")
    slab(rect(.6, 1.3, .29, 10, 0, -2.4), .1, Mat("trou", lin("#050506"), .6), g, bev=.03, name="orifice")
    sil = Mat("silicone", C["orange"], .5)
    lathe(fillet([(3.95, z - .1), (4.17, z - .1), (4.17, z + .02), (3.95, z + .02)], [0, .04, .04, 0], 4), sil, root, 192, "joint")
    return dict(detail=dict(target=(0, -2.5, 8.6), width=10.5, az=-4, el=16))


def bamboo_cyl(R, **kw):
    """Bambou déroulé autour d'un cylindre vertical."""
    orig = Mat.obj

    def unrolled(s, o=None):
        v = orig(s, o)
        if o is not None: return v
        a, b, c = s.xyz(v)
        return s.vec(s.math("MULTIPLY", s.math("ARCTAN2", a, s.math("MULTIPLY", b, -1.)), R), 0., c)
    Mat.obj = unrolled
    try: return bamboo("z", **kw)
    finally: Mat.obj = orig


def lunchbox(color, root):
    """Boîte repas sable (fibre végétale), couvercle bambou, élastique."""
    W, D, H = 19, 13, 6.2
    m = Mat("fibre", C["sable"], .55)
    m.mixc(m.remap(m.noise(scale=12, detail=3, rough=.7, stretch=(1, .3, .6)), .64, .74, 0, .5), lin("#B79B6C"))
    m.mixc(m.remap(m.noise(scale=15, detail=3, rough=.7, stretch=(.3, 1, .8)), .66, .75, 0, .4), lin("#8F7750"))
    m.bump(m.noise(scale=30, detail=3), .004, .5)
    face = empty("marq", (0, -D / 2, H * .47), (90, 0, 0), parent=root)
    mm = m.done()
    # cuve légèrement dépouillée
    rings = []; n = None
    for z, ins in [(0, .95), (0, .75), (.12, .52), (.4, .38), (H - .9, .06), (H - .86, 0), (H - .3, 0), (H - .22, .05), (H - .2, .12), (H - .2, .6)]:
        p = inset(rect(W, D, 2.4, 14), ins) if ins else np.array(rect(W, D, 2.4, 14)); n = len(p); rings += [(x, y, z) for x, y in p]
    k = len(rings) // n
    fix_normals(mesh("cuve", rings, grid_faces(k, n, cv=True) + [tuple(range(n))], mm, root, angle=50, wn=True))
    lid = bamboo("x", strip=1.45)
    e = empty("marq2", (0, 0, H + .9), parent=root)
    lid.logo("color", 7.6, "obj", e, depth=.4, at=(-1.6, 0), rough=.42, ink=.001)
    slab(rect(W - .1, D - .1, 2.35, 16), 1.05, lid, root, bev=.16, seg=5, z=H - .16, name="couvercle")
    me = Mat("elastique", C["orange"], .62); u, vv, _ = me.xyz(me.uv())
    me.bump(me.math("SINE", me.math("MULTIPLY", vv, 2 * math.pi / .24)), .03, .7); me.weave(me.uv(), .09, .01, .12, irregular=0)
    xe = W / 2 - 4.0; b = .07; t = H + .89
    L = outline([(-D / 2 + .38 - b, -.0), (D / 2 - .38 + b, -.0), (D / 2 - .38 + b, .4), (D / 2 + b, H - .5), (D / 2 + b, t + b), (-D / 2 - b, t + b), (-D / 2 - b, H - .5), (-D / 2 + .38 - b, .4)], [.4, .4, 0, .3, .22, .22, .3, 0], 6)
    P = []
    for a, c_ in zip(L, L[1:] + L[:1]):
        q = max(1, int(math.dist(a, c_) / .4)); P += [(xe, a[0] + (c_[0] - a[0]) * i / q, a[1] + (c_[1] - a[1]) * i / q) for i in range(q)]
    sweep(P, strap_section(1.5, .13), (1, 0, 0), me, root, closed=True, name="elastique")
    return dict(detail=dict(target=(-1.0, -2.5, H + .6), width=12, az=-26, el=34))


PRODUCTS = {
    "mug-ceramique": dict(colors=["blanc", "nuit"], build=mug, rot=-14, el=17, fill=.74),
    "gourde-isotherme": dict(colors=["blanc", "nuit", "orange"], build=bottle, el=9, fill=.8),
    "gourde-inox": dict(colors=["inox"], build=steel_bottle, el=10, fill=.8, light=dict(gloss=1.6)),
    "mug-voyage": dict(colors=["bambou"], build=travel_mug, el=18, fill=.77),
    "lunch-box": dict(colors=["sable"], build=lunchbox, rot=-28, el=30, fill=.77),
}
