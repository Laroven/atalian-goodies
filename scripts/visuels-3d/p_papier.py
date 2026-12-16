"""Famille papeterie : carnets, bloc-notes."""
from lib import *


def pages(w, h, t, parent, z, mat=None, r=.7, cx=0.):
    """Bloc de pages avec tranche feuilletée."""
    m = Mat("pages", C["papier"], .9)
    x, y, zz = m.xyz(m.obj())
    n = m.noise(m.vec(m.math("MULTIPLY", x, .25), m.math("MULTIPLY", y, .25), m.math("MULTIPLY", zz, 26.)), 1, 3, .7)
    m.mixc(m.remap(n, .42, .62, .0, .42), lin("#B9B2A4"))
    m.bump(n, .02, .6)
    o = slab(rect(w, h, r, 8, cx), t, m, parent, bev=.02, seg=1, z=z, name="pages")
    return o


def notebook(color, root, cover=None, elastic=C["orange"], ribbon=C["orange"], logo=None, W=14.6, H=21.2, T=1.65, marks=True):
    ct = .24
    if cover is None:
        cover = Mat("couverture", C[color], .52)
        cover.grain(13, .005, .14, .5)
        cover.bump(cover.noise(scale=1.1, detail=3), .03, .3)
        cover.ro = cover.remap(cover.noise(scale=3, detail=4), .3, .7, .46, .60)
    # gouttière de charnière
    x, y, z = cover.xyz(cover.obj())
    g = cover.remap(cover.math("ABSOLUTE", cover.math("SUBTRACT", x, -W / 2 + .95)), 0, .22, 0, 1, True)
    cover.bump(g, .07, .8)
    if marks:
        e = empty("marquage", (.15, .3, T), parent=root)
        cover.logo(logo or ("white" if color in DARK else "color"), 7.0, "obj", e, depth=.2, rough=.4, ink=.003)
    cm = cover.done()
    rc = .75
    o2 = outline([(-W / 2 + .3, -H / 2), (W / 2, -H / 2), (W / 2, H / 2), (-W / 2 + .3, H / 2)], [.02, rc, rc, .02], 10)
    slab(o2, ct, cm, root, bev=.09, seg=4, z=0, name="plat inferieur")
    slab(o2, ct, cm, root, bev=.09, seg=4, z=T - ct, name="plat superieur")
    # dos arrondi (section en C extrudée)
    zc = T / 2; n = 18; sec = []
    for k in range(n + 1):
        a = math.pi / 2 + math.pi * k / n
        sec.append((-W / 2 + .34 + .46 * math.cos(a), zc + T / 2 * math.copysign(abs(math.sin(a)) ** .72, math.sin(a))))
    for k in range(n, -1, -1):
        a = math.pi / 2 + math.pi * k / n
        sec.append((-W / 2 + .36 + .26 * math.cos(a), zc + (T / 2 - ct) * math.copysign(abs(math.sin(a)) ** .72, math.sin(a))))
    ys = [-H / 2 + .0, -H / 2 + .05, H / 2 - .05, H / 2]
    v = [(a, yy, b) for yy in ys for a, b in sec]
    f = grid_faces(len(ys), len(sec), cv=True) + [tuple(range(len(sec))), tuple((len(ys) - 1) * len(sec) + j for j in range(len(sec)))[::-1]]
    fix_normals(mesh("dos", v, f, cm, root, angle=50))
    pages(W - .75, H - .7, T - 2 * ct + .01, root, ct - .005, cx=-.05)
    # élastique plat côtelé
    if elastic:
        me = Mat("elastique", elastic, .62)
        u, vv, _ = me.xyz(me.uv())
        me.bump(me.math("SINE", me.math("MULTIPLY", vv, 2 * math.pi / .115)), .02, .7)
        me.weave(me.uv(), .06, .008, .1, irregular=0)
        xe = W / 2 - 1.75; b = .05
        loop = rect(H + 2 * b, T + 2 * b, .14, 5, 0, T / 2)
        P = []
        L = loop + [loop[0]]
        for a, c_ in zip(L[:-1], L[1:]):
            k = max(1, int(math.dist(a, c_) / .5))
            P += [(xe, a[0] + (c_[0] - a[0]) * i / k, a[1] + (c_[1] - a[1]) * i / k) for i in range(k)]
        sweep(P, strap_section(.62, .1), (1, 0, 0), me, root, closed=True, name="elastique")
    if ribbon:
        mr = Mat("signet", ribbon, .45); mr.weave(mr.uv(), .05, .006, .12, irregular=0); mr.b.inputs["Sheen Weight"].default_value = .3
        p = smooth_path([(-W / 2 + 2.6, -H / 2 + 2, T - ct - .08), (-W / 2 + 2.6, -H / 2 + .1, T - ct - .1), (-W / 2 + 2.62, -H / 2 - .5, .5),
                         (-W / 2 + 2.75, -H / 2 - 1.1, .08), (-W / 2 + 3.0, -H / 2 - 2.5, .05)], 40)
        sweep(p, strap_section(.55, .035), (1, 0, 0), mr, root, name="signet")
    return dict(detail=dict(target=(1.8, -1.5, T), width=11.5, az=-24, el=38))


def carnet(color, root):
    return notebook(color, root)


PRODUCTS = {
    "carnet-a5": dict(colors=["nuit", "orange", "gris", "sable"], build=carnet, rot=15, el=52, fill=.78),
}


def carnet_kraft(color, root):
    c = kraft()
    i = notebook("kraft", root, cover=c, elastic=lin("#E9DDC6"), ribbon=C["vert"], logo="color")
    return i


def sticky(color, root):
    """Bloc de notes repositionnables : pile de feuillets, feuille du dessus qui se soulève."""
    W = 7.6; T = 1.5
    m = Mat("papier", lin("#F3F2EE"), .85)
    x, y, z = m.xyz(m.obj())
    n = m.noise(m.vec(m.math("MULTIPLY", x, .4), m.math("MULTIPLY", y, .4), m.math("MULTIPLY", z, 34.)), 1, 3, .7)
    m.mixc(m.remap(n, .45, .6, 0, .35), lin("#C9C5BC")); m.bump(n, .02, .6)
    for k, (dz, dx, r) in enumerate([(0, 0, 0), (.5, .03, .5), (.98, -.02, -.4)]):
        o = slab(rect(W, W, .03, 2), .5, m.done() if k == 0 else bpy.data.materials["papier"], root, bev=.01, seg=1, z=dz, name="pile")
        o.location.x = dx; o.rotation_euler.z = math.radians(r)

    def sheet(z0, lift, rot, mat, tw=.5, name="feuille"):
        n = 60; v, uv = [], []
        for i in range(n):
            for j in range(n):
                u, w = i / (n - 1), j / (n - 1)          # w : 0 = bas libre, 1 = haut collé
                d = max(0, (.72 - w) / .72) * (1 + tw * (u - .5)); a = lift * d
                s = (1 - w) * W; s0 = .28 * W
                q = max(0, s - s0); yy = W / 2 - min(s, s0)
                if q > 0:
                    R = (W - s0) / max(a, 1e-4) if a else 1e6
                    yy -= q * (1 - (a * .55) ** 2 / 2); zz = q * a * .5
                else: zz = 0
                v.append(((u - .5) * W, yy, z0 + zz)); uv.append(((u - .5) * W, (w - .5) * W))
        o = mesh(name, v, grid_faces(n, n, flip=True), mat, root, uvs=uv, angle=None)
        o.rotation_euler.z = math.radians(rot)
        return o
    p = Mat("feuille", lin("#F5F4F1"), .8); p.b.inputs["Subsurface Weight"].default_value = 0
    p.bump(p.noise(scale=18, detail=4), .004, .4); p.vary(.02, scale=.4)
    p2 = Mat("feuille dessus", lin("#F5F4F1"), .8); p2.bump(p2.noise(scale=18, detail=4), .004, .4)
    p2.logo("color", 4.9, "uv", at=(0, .55), rough=.5, ink=0)
    a, b, _ = p2.xyz(p2.uv())
    sheet(T - .01, .16, .2, p.done(), .5)
    sheet(T + .01, .34, -.3, p2.done(), .7)
    # second bloc étroit orange (marque-pages)
    g = empty("index", (5.9, -.6, 0), (0, 0, -9), parent=root)
    for k, c in enumerate((C["orange"], C["nuit"], C["vert"])):
        mi = Mat("index", c, .75); xx, yy, zz = mi.xyz(mi.obj())
        h = mi.noise(mi.vec(0, 0, mi.math("MULTIPLY", zz, 34.)), 1, 3, .7); mi.bump(h, .02, .6); mi.bump(mi.noise(scale=18, detail=3), .004, .3)
        o = slab(rect(1.5, 5.0, .03, 2), .55, mi, g, bev=.01, seg=1, name="index"); o.location = (k * 1.62, -1.1, 0)
    return dict(detail=dict(target=(.3, -.6, T + .3), width=8.2, az=-24, el=34))


PRODUCTS.update({
    "carnet-kraft": dict(colors=["kraft"], build=carnet_kraft, rot=15, el=52, fill=.78),
    "bloc-notes": dict(colors=["blanc"], build=sticky, rot=20, el=40, fill=.76),
})
