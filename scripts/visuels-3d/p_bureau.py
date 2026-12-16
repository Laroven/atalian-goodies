"""Famille bureau : écriture, tapis de souris, support téléphone, badges, tour de cou."""
from lib import *


def _pen_parts(root, body, tip, clip, button, ring=None, r=.56, L=14.2):
    """Stylo à bouton poussoir, axe X, posé au sol (pointe à gauche)."""
    g = empty("stylo", (0, 0, r + .02), parent=root)

    def part(pf, m, name, angle=35):
        o = lathe(pf, m, g, 96, name, angle, axis="x"); return o
    part(fillet([(0, -7.35), (.045, -7.33), (.06, -7.2), (.1, -7.0), (.115, -6.98)], [0, .02, 0, 0, 0], 3), tip, "bille")
    part(fillet([(.115, -7.0), (.2, -6.95), (.47, -5.35), (.5, -5.3), (.5, -5.12), (.46, -5.1)], [0, .03, .1, .03, .03, 0], 5), tip, "cone")
    part(fillet([(.4, -5.08), (.515, -5.08), (r, -3.4), (r, 4.9), (r - .02, 5.0), (.4, 5.0)], [0, .03, 4, .04, .02, 0], 8), body, "corps")
    if ring: part(fillet([(.4, 4.98), (r + .015, 4.98), (r + .015, 5.25), (.4, 5.25)], [0, .04, .04, 0], 4), ring, "bague")
    part(fillet([(.4, 5.24), (r - .01, 5.24), (r - .05, 6.2), (.36, 6.32), (.3, 6.32)], [0, .03, .12, .05, 0], 6), clip, "tete")
    part(fillet([(.3, 6.2), (.3, 7.05), (.24, 7.18), (0, 7.2)], [0, .1, .08, 0], 6), button, "poussoir")
    # agrafe : lame galbée sur le dessus du corps
    p = smooth_path([(5.75, 0, r - .12), (5.7, 0, r + .18), (5.35, 0, r + .30), (3.6, 0, r + .27), (2.2, 0, r + .16), (1.75, 0, r + .10), (1.5, 0, r + .17)], 60)
    sc = np.interp(np.linspace(0, 1, 60), [0, .3, .9, 1], [1.1, 1.1, .8, .6])
    c = sweep(p, rect(.42, .1, .045, 4), (0, 1, 0), clip, g, scale=sc, name="agrafe")
    return g, c


def pen_recycled(color, root):
    body = Mat("plastique recycle", C[color], .42)
    body.mixc(body.math("MULTIPLY", body.remap(body.noise(scale=9, detail=2, rough=.4), .68, .73), .22), mix(C[color], C["noir"] if color == "blanc" else C["blanc"], .6))
    body.bump(body.noise(scale=45, detail=2), .0015)
    g = empty("axe", parent=root)
    acc = {"orange": C["blanc"], "nuit": C["orange"], "blanc": C["orange"]}[color]
    mc = plastic(acc, .34); mc = mc.done()
    tip = metal("metal", rough=.18).done()
    e = empty("marq", parent=root)
    body.logo("color" if color == "blanc" else "white", 2.35, "cyl", e, .56, at=(0, 0), rot=90, rough=.35, ink=.0006)
    pen, clip = _pen_parts(root, body.done(), tip, mc, mc, tip)
    # l'empty du marquage : son axe z suit l'axe du stylo, face avant = dessus du corps incliné vers la caméra
    e.parent = pen; e.rotation_euler = (math.radians(-58), 0, 0); e.matrix_local = Matrix.Translation((-1.2, 0, 0)) @ Matrix.Rotation(math.radians(-66), 4, "X") @ Matrix.Rotation(math.pi / 2, 4, "Y")
    pen.rotation_euler.x = math.radians(14)
    return dict(detail=dict(target=(-1.0, 0, .9), width=7.2, az=-12, el=44, dof=4))


def pen_bamboo(color, root):
    body = bamboo("z", strip=9)
    tip = metal("metal", rough=.16).done()
    e = empty("marq", parent=root)
    body.logo("color", 2.35, "cyl", e, .56, at=(0, 0), rot=90, rough=.4, ink=.0006)
    pen, clip = _pen_parts(root, body.done(), tip, tip, tip, tip)
    e.parent = pen; e.matrix_local = Matrix.Translation((-1.2, 0, 0)) @ Matrix.Rotation(math.radians(-66), 4, "X") @ Matrix.Rotation(math.pi / 2, 4, "Y")
    pen.rotation_euler.x = math.radians(14)
    return dict(detail=dict(target=(-1.0, 0, .9), width=7.2, az=-12, el=44, dof=4))


def pencil_one(root, marks=True, L=17.6, sharp=True):
    """Crayon hexagonal taillé : intersection analytique prisme x cône."""
    ap_ = .34; n = 264; xs = np.r_[np.linspace(0, 2.6, 130), np.linspace(2.65, L, 60)]
    th = np.linspace(0, 2 * math.pi, n, endpoint=False)
    k = (th + math.pi / 6) % (math.pi / 3) - math.pi / 6
    hexr = np.minimum(ap_ / np.cos(k), ap_ * 1.115)
    v, d = [], []
    for x in xs:
        cone = .035 + x * math.tan(math.radians(10.2)); r = np.minimum(hexr, cone)
        v += [(x, rr * math.sin(t), rr * math.cos(t)) for rr, t in zip(r, th)]; d += list(cone - hexr)
    f = grid_faces(len(xs), n, cv=True) + [tuple(range(n)), tuple((len(xs) - 1) * n + j for j in range(n))[::-1]]
    m = bamboo("x", lin("#DDBB88"), strip=50, rough=.36)
    m.mixc(.45, lin("#E3C79C"))
    s = m.attr("coupe")
    cut = m.remap(s, -.004, .004, 1, 0)
    m.mixc(m.math("MULTIPLY", cut, .75), lin("#EBD6B1")); m.mixr(cut, .7)
    x, _, _ = m.xyz(m.obj())
    mine = m.remap(m.math("ADD", x, m.math("MULTIPLY", m.math("SUBTRACT", m.noise(scale=5), .5), .12)), .52, .54, 1, 0)
    m.mixc(mine, lin("#2A2B2E")); m.mixr(mine, .38)
    coeur = m.math("MULTIPLY", m.remap(x, L - .02, L - .01, 0, 1), 1.)
    if marks:
        e = empty("marq", parent=root)
    g = empty("crayon", (0, 0, ap_), parent=root)
    if marks:
        e.parent = g; e.location = (L * .62, 0, ap_); e.rotation_euler = (0, 0, 0)
        m.logo("color", 1.02, "obj", e, depth=.12, rough=.35, ink=.0004)
    o = mesh("crayon", v, f, m, g, angle=None)
    a = o.data.attributes.new("coupe", "FLOAT", "POINT"); a.data.foreach_set("value", np.array(d, np.float32))
    o.data.set_sharp_from_angle(angle=math.radians(50))
    lathe(fillet([(0, 0), (.13, 0), (.13, .015), (0, .015)], 0), Mat("mine", lin("#2A2B2E"), .5), g, 40, "mine").matrix_local = Matrix.Translation((L, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Y")
    return g


def pencil(color, root):
    a = pencil_one(root); a.location.x = -8.8
    b = pencil_one(root); b.location = (-7.6, -1.5, .34); b.rotation_euler = (0, 0, math.radians(-7))
    c = pencil_one(root); c.location = (-9.2, 1.55, .34); c.rotation_euler = (0, 0, math.radians(5))
    return dict(detail=dict(target=(-4.6, -.5, .5), width=9, az=-20, el=48, dof=3.5))


def mousepad(color, root):
    W, H, T = 24, 20, .32
    m = cotton(mix(C["gris"], C["nuit"], .12), pitch=.07, depth=.008, shade=.16, rough=.85)
    e = empty("marq", (0, .2, T), parent=root)
    m.logo("white", 11.5, "obj", e, depth=.3, rough=.6, ink=0)
    top = m.done()
    slab(rect(W, H, 1.6, 12), T * .45, Mat("caoutchouc", C["noir"], .8), root, bev=.04, name="base")
    slab(rect(W, H, 1.6, 12), T * .55, top, root, bev=.07, z=T * .45, name="tissu")
    # bord surjeté orange : points en spirale le long du contour
    P = np.array(rect(W - .02, H - .02, 1.6, 24)); P = np.c_[P, np.zeros(len(P))]
    p = smooth_path(P, 1400, closed=True)
    mt = Mat("surjet", C["orange"], .7)
    u, v_, _ = mt.xyz(mt.uv())
    h = mt.math("ABSOLUTE", mt.math("SINE", mt.math("MULTIPLY", u, math.pi / .13)))
    mt.bump(h, .05, .9); mt.mixc(mt.remap(h, 0, .5, .45, 0), mix(C["orange"], C["noir"], .5))
    p[:, 2] = T / 2
    sweep(p, rect(.34, T + .1, .15, 5), np.cross(np.gradient(p, axis=0), (0, 0, 1)), mt, root, closed=True, name="surjet")
    return dict(detail=dict(target=(1.6, -1.6, T), width=16.5, az=-28, el=34))


def phone_stand(color, root):
    """Bloc bambou rainuré + téléphone générique."""
    W, D, H = 9.5, 7.2, 3.0
    m = bamboo("x", strip=2.4)
    face = empty("marq", (0, -D / 2, H * .46), (90, 0, 0), parent=root)
    m.logo("color", 4.4, "obj", face, depth=.3, rough=.45, ink=.001)
    b = box(W, D, H, .28, None, root, 5, "bloc")
    # rainure inclinée
    q = math.radians(16)
    cut = box(W + 2, 1.15, 6, 0, None, root, name="rainure", loc=(0, .1, 1.1), rot=(-16, 0, 0)); cut.hide_render = True
    bo = b.modifiers.new("b", "BOOLEAN"); bo.object = cut; bo.operation = "DIFFERENCE"; bo.solver = "EXACT"
    b.modifiers.move(1, 0)
    bpy.context.view_layer.update(); apply_all(b); bpy.data.objects.remove(cut)
    bm = bmesh.new(); bm.from_mesh(b.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.001); bm.to_mesh(b.data); bm.free()
    b.data.materials.clear(); b.data.materials.append(m.done()); b.data.shade_smooth(); b.data.set_sharp_from_angle(angle=math.radians(28))
    # téléphone
    g = empty("tel", (0, .1, 1.1), (-16, 0, 0), parent=root)
    g2 = empty("tel2", (0, .42, .02), (90, 0, 0), parent=g)
    al = metal("chassis", lin("#3A3D42"), .3).done()
    slab(rect(7.3, 14.8, 1.05, 12, 0, 7.4), .74, al, g2, bev=.16, seg=5, name="telephone")
    scr = Mat("ecran", lin("#0C0D10"), .06); scr.b.inputs["Specular IOR Level"].default_value = .5
    x, y, z = scr.xyz(scr.obj())
    scr.mixc(scr.remap(scr.math("ADD", y, scr.math("MULTIPLY", x, .5)), 1, 16, 0, 1), lin("#1D3A54"))
    slab(rect(6.95, 14.45, .9, 12, 0, 7.4), .02, scr, g2, bev=.005, seg=1, z=.735, name="ecran")
    return dict(detail=dict(target=(0, -D / 2, 2.6), width=9.5, az=-26, el=18))


def _hook(root, z=.45, y0=0.):
    """Mousqueton métal à émerillon, dans le plan XY, sous y0 (vers -y)."""
    mt = metal("metal", rough=.17).done()
    g = empty("mousqueton", (0, y0, z), parent=root)
    lathe(fillet([(0, 0), (.36, 0), (.36, -.16), (.26, -.2), (.26, -.75), (.34, -.8), (.34, -1.0), (0, -1.02)], [0, .06, .04, .04, .04, .05, .08, 0], 5), mt, g, 64, "emerillon").rotation_euler = (math.radians(-90), 0, 0)
    p = smooth_path([(.02, -.95, 0), (-.42, -1.25, 0), (-.72, -1.9, 0), (-.62, -2.75, 0), (-.05, -3.3, 0), (.5, -3.0, 0), (.66, -2.5, 0)], 70)
    rr = np.interp(np.linspace(0, 1, 70), [0, .3, .85, 1], [.2, .17, .16, .1])
    tube(p, rr, mt, g, name="crochet")
    p = smooth_path([(.02, -.95, 0), (.42, -1.2, 0), (.66, -1.7, 0), (.68, -2.5, 0)], 30)
    tube(p, .105, mt, g, name="levier")
    o = box(.5, .2, .16, .05, mt, g, 3, "poucier", loc=(.86, -1.75, -.08))
    return g


def strap_mat(color, pitch_logo=7.2, w=4.0, off=0., front=None):
    m = Mat("ruban", C[color], .55)
    m.logo("white", w, "uv", repeat=pitch_logo, at=(off, 0), rough=.45, ink=.001, front=front)
    m.weave(m.uv(), .065, .009, .16, irregular=.05)
    m.b.inputs["Sheen Weight"].default_value = .2
    return m


def lanyard(color, root):
    """À plat : boucle posée sur chant en haut, brins à plat réunis par un sertissage."""
    w = 2.0
    half = [(0.0, -9.6, .35), (.1, -8.2, .34), (.75, -5.0, .4), (2.6, -.4, .75), (4.3, 4.2, 1.05), (4.1, 8.6, 1.08), (2.1, 11.6, 1.08), (0, 12.5, 1.08)]
    left = [(-x * 1.04, y, z + (.2 if y < -3 else .05)) for x, y, z in half]
    P = np.array(smooth_path(half + left[::-1][1:], 420))
    n = len(P); t = np.linspace(0, 1, n)
    e = np.clip((np.minimum(t, 1 - t) - .12) / .22, 0, 1); e = e * e * (3 - 2 * e)      # 0 = à plat, 1 = sur chant
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    up = np.array([0, 0, 1.]); flat = np.cross(up, T)
    ang = np.radians(78 * e)
    S = flat * np.cos(ang)[:, None] + up * np.sin(ang)[:, None]
    P[:, 2] = np.maximum(P[:, 2], w / 2 * np.abs(S[:, 2]) + .06)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    # logos espacés de 7,6 cm ; aucun là où le brin du dessous est recouvert
    last = L[-1] - 4.4; first = last - 7.6 * math.floor((last - 8.8) / 7.6)
    sec = strap_section(w, .09)
    o = sweep(P, sec, S, strap_mat(color, 7.6, 4.2, last, "zone"), root, name="ruban", angle=60)
    set_attr(o, "zone", np.repeat((L > first - 3.8).astype(float), len(sec)) * np.tile([float(b > 0) for a, b in sec], len(L)))   # impression une face
    mt = metal("metal", rough=.2, brushed=(3, 40, 3)).done()
    # couture puis sertissage métal
    box(2.25, 1.15, .62, .12, mt, root, 4, "sertissage", loc=(0, -9.5, .06))
    p = smooth_path([(0, -10.0, .36), (0, -10.6, .36), (0, -11.05, .42)], 12)
    sweep(p, strap_section(1.0, .2), (1, 0, 0), strap_mat(color, 900, .01, 400), root, name="patte")
    ring = tube([(.62 * math.cos(a), -11.35 + .48 * math.sin(a), .42) for a in np.linspace(0, 2 * math.pi, 60, endpoint=False)], .09, mt, root, closed=True, name="anneau")
    _hook(root, .42, -11.7)
    return dict(detail=dict(target=(.9, -6.0, .4), width=11, az=-10, el=52))


def badge_holder(color, root):
    """Porte-badge rigide nuit, carte blanche au logo officiel, enrouleur zip."""
    W, H, T = 6.6, 10.2, .55
    nu = Mat("coque", C["nuit"], .4); nu.bump(nu.noise(scale=70, detail=2), .002); nm = nu.done()
    # cadre = plaque arrière + cadre avant évidé
    slab(rect(W, H, .7, 10), .22, nm, root, bev=.08, name="fond")
    o = np.array(rect(W, H, .7, 12)); i = np.array(rect(W - 1.0, H - 2.0, .35, 12, 0, -.35))
    n = len(o); v = []
    rings = [(o, .2), (o, T - .09), (inset(o, .027), T - .027), (inset(o, .09), T), (inset(i, -.06), T), (inset(i, -.015), T - .02), (i, T - .07), (i, .2)]
    for r, z in rings: v += [(x, y, z) for x, y in r]
    fix_normals(mesh("cadre", v, grid_faces(len(rings), n, cv=True), nm, root, angle=35, wn=True))
    card = Mat("carte", lin("#F4F4F2"), .35)
    e = empty("marq", (0, .95, .3), parent=root)
    card.logo("color", 4.3, "obj", e, depth=.3, rough=.3, ink=0)
    x, y, z = card.xyz(card.obj())
    # aplat orange biseauté (pente reprise des losanges du symbole)
    k = card.math("LESS_THAN", y, card.math("ADD", card.math("MULTIPLY", x, .446), -2.9))
    card.mixc(k, C["orange"])
    k = card.math("LESS_THAN", y, card.math("ADD", card.math("MULTIPLY", x, -.446), -3.55))
    card.mixc(k, C["nuit"])
    slab(rect(W - .9, H - 1.9, .3, 8, 0, -.35), .08, card, root, bev=.02, seg=2, z=.23, name="carte")
    g = glass(.03); g.b.inputs["Alpha"].default_value = .12
    slab(rect(W - .95, H - 1.95, .3, 8, 0, -.35), .03, g, root, bev=.01, seg=1, z=.36, name="fenetre")
    # fente + attache
    dark = Mat("fente", lin("#0A0F14"), .8)
    slab(rect(1.7, .42, .2, 8, 0, H / 2 - .62), .02, dark, root, bev=.005, seg=1, z=T - .005, name="fente")
    mt = metal("metal", rough=.17).done()
    st = Mat("sangle", C["nuit"], .3); st.b.inputs["Specular IOR Level"].default_value = .5
    p = smooth_path([(0, H / 2 - .6, T - .1), (0, H / 2 - .45, T + .16), (0, H / 2 + .1, T + .16), (0, H / 2 + 1.0, .5), (0, H / 2 + 1.9, .42)], 40)
    sweep(p, strap_section(1.15, .07), (1, 0, 0), st, root, name="sangle")
    lathe(fillet([(0, 0), (.3, 0), (.3, .08), (.2, .14), (0, .15)], [0, .03, .04, .04, 0], 5), mt, root, 48, "pression").location = (0, H / 2 + 1.35, .47)
    # enrouleur
    cy = H / 2 + 5.6
    rc = Mat("enrouleur", C["nuit"], .36); e2 = empty("marq2", (0, cy, .9), parent=root)
    rc.logo("white", 2.35, "obj", e2, depth=.4, rough=.35, ink=.001); rcm = rc.done()
    lathe(fillet([(0, 0), (1.75, 0), (1.75, .75), (1.5, .88), (0, .9)], [0, .12, .2, .12, 0], 8), rcm, root, 128, "enrouleur").location = (0, cy, .04)
    lathe(fillet([(1.72, .3), (1.82, .3), (1.82, .5), (1.72, .5)], [0, .05, .05, 0], 4), Mat("jonc", C["orange"], .35), root, 128, "jonc").location = (0, cy, .04)
    tube(smooth_path([(0, cy - 1.7, .45), (0, cy - 2.2, .42), (0, H / 2 + 2.05, .42)], 20), .045, Mat("cordon", lin("#20303F"), .6), root)
    lathe(fillet([(0, 0), (.22, 0), (.22, .5), (0, .5)], [0, .06, .06, 0], 4), mt, root, 48, "embout").matrix_local = Matrix.Translation((0, H / 2 + 1.9, .42)) @ Matrix.Rotation(-math.pi / 2, 4, "X")
    return dict(detail=dict(target=(.2, 1.2, .5), width=7.5, az=-24, el=44))


PRODUCTS = {
    "stylo-recycle": dict(colors=["orange", "nuit", "blanc"], build=pen_recycled, rot=31, el=48, fill=.78),
    "stylo-bambou": dict(colors=["bambou"], build=pen_bamboo, rot=31, el=48, fill=.78),
    "crayon-bois": dict(colors=["naturel"], build=pencil, rot=38, el=52, fill=.78),
    "tapis-souris": dict(colors=["gris"], build=mousepad, rot=14, el=46, fill=.78),
    "tour-de-cou": dict(colors=["orange", "nuit"], build=lanyard, rot=-24, el=62, fill=.8),
    "porte-badge": dict(colors=["nuit"], build=badge_holder, rot=14, el=62, fill=.8),
    "support-telephone": dict(colors=["bambou"], build=phone_stand, rot=-26, el=18, fill=.76),
}
