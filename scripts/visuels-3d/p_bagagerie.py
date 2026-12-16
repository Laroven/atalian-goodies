"""Famille bagagerie : tote bag, cabas feutrine, sac à dos, housse."""
from lib import *


def tote_panels(key="tote", W=38., H=41., pressure=.35):
    """Sac suspendu par ses anses : panneaux cousus, pincés aux attaches, gonflés doucement."""
    nx, nz = 46, 50; V, F = [], []; id_ = {}
    for s in (0, 1):
        for i in range(nz):
            for j in range(nx):
                edge = j in (0, nx - 1) or i == 0
                if s and edge: id_[s, i, j] = id_[0, i, j]; continue
                id_[s, i, j] = len(V)
                x = (j / (nx - 1) - .5) * W; z = i / (nz - 1) * H
                b = min(1, min(j, nx - 1 - j) / 6) * min(1, i / 6)
                V.append((x / 10, (-.22 if s == 0 else .22) * b, z / 10 + .03))
        for i in range(nz - 1):
            for j in range(nx - 1):
                q = (id_[s, i, j], id_[s, i, j + 1], id_[s, i + 1, j + 1], id_[s, i + 1, j]); F.append(q if s == 0 else q[::-1])
    pins = []
    for s in (0, 1):
        for i in range(nz - 4, nz):
            for j in range(nx):
                x = (j / (nx - 1) - .5) * W
                if 7.4 < abs(x) < 10.2: pins.append(id_[s, i, j])
    P = simulate(V, F, 70, pins, pressure, shrink=-.018, bend=1.2, stiff=20, key=key, floor=True, dist=.02, damp=2.) * 10
    uv = np.zeros((len(V), 2)); side = np.zeros(len(V))
    for (s, i, j), k in id_.items():
        uv[k] = ((j / (nx - 1) - .5) * W, i / (nz - 1) * H); side[k] = max(side[k], 1 - s) if s == 0 else side[k]
    return P, F, uv, side, id_, (nx, nz, W, H)


def tote(color, root, handles=True, key="tote"):
    P, F, uv, side, id_, (nx, nz, W, H) = tote_panels(key)
    nat = color == "naturel"; col = lin("#F6E7CC") if nat else C[color]

    def canvas(name, logo=False):
        m = cotton(col, pitch=.125, depth=.02, shade=.2 if nat else .24, flecks=.5 if nat else 0., name=name, irregular=.35)
        if logo: m.logo("color" if nat else "white", 22, "uv", at=(0, 19.5), rough=.75, ink=.0, front="avant", opacity=.97)
        return m
    m = canvas("toile", True); _, v, _ = m.xyz(m.uv())
    for z in (H - 2.7, H - .35):
        g = m.remap(m.math("ABSOLUTE", m.math("SUBTRACT", v, z)), 0, .1, 1, 0, True); m.bump(g, -.07, .9); m.mixc(m.math("MULTIPLY", g, .32), mix(col, C["noir"], .5))
    o = mesh("sac", P, F, m, root, angle=None, uvs=uv); set_attr(o, "avant", side)
    solidify(o, .16, 0); subdiv(o, 1)
    if not handles: return {}
    mh = canvas("sangle"); u, v, _ = mh.xyz(mh.uv())
    for q in (-.95, .95):
        g = mh.remap(mh.math("ABSOLUTE", mh.math("SUBTRACT", v, q)), 0, .07, 1, 0, True); mh.bump(g, -.05, .9); mh.mixc(mh.math("MULTIPLY", g, .3), mix(col, C["noir"], .5))
    mhm = mh.done()
    for s, sg in ((0, -1), (1, 1)):
        ends = []
        for x0 in (-8.8, 8.8):
            j = round((x0 / W + .5) * (nx - 1)); ends.append([P[id_[s, i, j]] for i in (nz - 5, nz - 3, nz - 1)])
        a, b = ends; off = np.array([0, sg * .28, 0])
        lean = sg * .9
        top = H + 20
        pts = [p + off for p in a] + [(-8.7, a[2][1] + lean * .5 + sg * .28, H + 6), (-7.7, a[2][1] + lean * 1.6, H + 13), (-4.8, a[2][1] + lean * 2.4, top - 1.9), (0, a[2][1] + lean * 2.7, top)]
        pts += [(-p[0], p[1], p[2]) for p in pts[3:6][::-1]] + [p + off for p in b[::-1]]
        path = smooth_path(pts, 200)
        sd = np.cross(np.gradient(path, axis=0), (0, 1, 0))
        o = sweep(path, rect(2.5, .2, .09, 3), sd, mhm, root, name="anse")
        if s == 0:      # surpiqûre en croix
            for e, x0 in ((a, -8.8), (b, 8.8)):
                y = min(p[1] for p in e) - .42; z0 = H - 3.2; z1 = H - .6
                Q = lambda x, z: (x0 + x, float(np.interp(z, [e[0][2], e[1][2], e[2][2]], [p[1] for p in e])) - .41, z)
                for l in ([(-.95, z0), (.95, z0)], [(-.95, z1), (.95, z1)], [(-.95, z0), (.95, z1)], [(-.95, z1), (.95, z0)]):
                    stitches([Q(l[0][0] * (1 - t) + l[1][0] * t, l[0][1] * (1 - t) + l[1][1] * t) for t in np.linspace(0, 1, 12)], (0, -1, 0), root, mix(col, C["noir"] if nat else C["blanc"], .18), .28, .12, .035, 0)
    return dict(detail=dict(target=(-.5, -3, 25.5), width=33, az=-12, el=12))


def felt_bag(color, root):
    W, D, H = 38, 15, 29
    m = felt(C["gris"]); col = m
    e = empty("marq", (0, -D / 2, H * .46), (90, 0, 0), parent=root)
    m.logo("white", 18, "obj", e, depth=2.5, rough=.8, ink=.004)
    mt = m.done()
    # corps : anneaux rectangulaires, soufflets rentrants vers le haut
    base = np.array(rect(W, D, 1.6, 8)); seg = []
    for a, b in zip(base, np.roll(base, -1, 0)):
        k = max(1, int(np.linalg.norm(b - a) / .8)); seg += [a + (b - a) * i / k for i in range(k)]
    B = np.array(seg); n = len(B); V = []
    zs = np.linspace(0, H, 40)
    for z in zs:
        t = z / H; w = np.clip(1 - np.abs(B[:, 1]) / (D / 2), 0, 1); sidef = (np.abs(B[:, 0]) > W / 2 - 1.7)
        x = B[:, 0] * (1 - .0 * t) - np.sign(B[:, 0]) * sidef * 3.4 * t ** 1.3 * w ** .8
        bow = (1 - (B[:, 0] / (W / 2)) ** 2); y = B[:, 1] * (1 - .10 * t) + np.sign(B[:, 1]) * (np.abs(B[:, 1]) > D / 2 - .1) * .9 * bow * math.sin(math.pi * min(1, t * .9 + .05))
        V += list(np.c_[x, y, np.full(n, z + .2)])
    F = grid_faces(len(zs), n, cv=True) + [tuple(range(n))]
    o = mesh("corps", V, F, mt, root, angle=60); fix_normals(o)
    displace(o, .5, 9, 1); solidify(o, .42, 0); bv = o.modifiers.new("b", "BEVEL"); bv.width = .12; bv.segments = 2; bv.limit_method = "ANGLE"; bv.angle_limit = math.radians(60)
    displace(o, .10, .5, 3)
    fy = lambda x, z: -(D / 2 * (1 - .10 * z / H) + .9 * (1 - (x / (W / 2)) ** 2) * math.sin(math.pi * min(1, z / H * .9 + .05))) - .26
    cr = Mat("cuir", mix(C["nuit"], C["noir"], .25), .5); cr.grain(9, .02, .3); crm = cr.done(); mtl = metal("rivet", rough=.2).done()
    th = mix(C["orange"], C["blanc"], .05)
    stitches([(x, fy(x, H - 1.2) - .02, H - 1.0) for x in np.linspace(-W / 2 + 1.5, W / 2 - 1.5, 80)], (0, -1, 0), root, th, .5, .28, .055, .03)
    for s in (-1, 1):
        y = lambda x, z: -s * fy(x, z) * 1.0 if s > 0 else fy(x, z)
        pts = [(-8.5, y(8.5, H - 7) + s * .25, H - 7.5), (-8.5, y(8.5, H - 4) + s * .25, H - 4), (-8.5, y(8.5, H) + s * .3, H + .5), (-8.2, y(8, H) + s * .3, H + 6), (-5.8, y(6, H) - s * .4, H + 11.8), (0, y(0, H) - s * 1.6, H + 14)]
        pts += [(-a, b, c) for a, b, c in pts[:-1][::-1]]; P = smooth_path(pts, 160)
        sweep(P, rect(2.3, .34, .12, 4), np.cross(np.gradient(P, axis=0), (0, 1, 0)), crm, root, name="anse")
        if s < 0:
            for x in (-8.5, 8.5):
                for z in (H - 6.6, H - 2.3):
                    lathe(fillet([(0, .22), (.42, .18), (.5, .05), (.5, -.1)], [0, .12, .08, 0], 5), mtl, root, 40, "rivet").matrix_local = Matrix.Translation((x, fy(x, z) - .42, z)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    return dict(detail=dict(target=(.5, -D / 2, 18), width=27, az=-16, el=16))


def zipper(path, normal, root, tape=None, w=1.5, name="zip", puller=.5, pull_color=None, pull_dir=(0, 0, -1)):
    """Fermeture : ruban, spirale et curseur avec tirette."""
    path = np.asarray(path, float); N = np.broadcast_to(np.asarray(normal, float), path.shape)
    T = np.gradient(path, axis=0); S = np.cross(N, T)
    m = Mat("ruban zip", tape or lin("#11161B"), .7); m.weave(m.uv(), .12, .012, .2, irregular=0)
    sweep(path + N * .02, rect(w, .12, .05, 2), S, m, root, name=name)
    k = Mat("spirale", lin("#1B2026"), .35); u, v, _ = k.xyz(k.uv()); k.bump(k.math("SINE", k.math("MULTIPLY", u, 2 * math.pi / .2)), .06, .9)
    sweep(path + N * .1, rect(.42, .16, .07, 3), S, k, root, name="spirale")
    i = int(len(path) * puller); p, t, nn = Vector(path[i]), Vector(T[i]).normalized(), Vector(N[i]).normalized()
    mt = metal("zip metal", lin("#A9ADB2"), .25).done()
    M = Matrix((t, nn.cross(t), nn)).transposed().to_4x4()
    b = box(1.0, .72, .26, .1, mt, root, 3, "curseur"); b.matrix_local = Matrix.Translation(p + nn * .14) @ M
    d = Vector(pull_dir).normalized()
    c = [p + nn * .48, p + nn * .5 + d * .5, p + nn * .42 + d * 1.5, p + nn * .36 + d * 3.4]
    pm = Mat("tirette", pull_color or C["orange"], .55); pm.weave(pm.uv(), .1, .01, .2, irregular=0)
    P = smooth_path(c, 40); sd = np.cross(np.gradient(P, axis=0), np.array(nn))
    sweep(P, rect(.62, .16, .07, 3), sd, pm, root, name="tirette")


def bag_fabric(col, name="toile technique"):
    m = Mat(name, col, .78); v = m.uv()
    m.mixc(m.remap(m.noise(v, 6, 4, .7, (1, .08, 1)), .5, .72, 0, .34), mix(col, C["blanc"], .16))
    m.mixc(m.remap(m.noise(v, 6, 4, .7, (.08, 1, 1)), .5, .72, 0, .34), mix(col, C["noir"], .4))
    m.weave(v, .13, .016, .16, irregular=.1)
    m.b.inputs["Sheen Weight"].default_value = .15
    return m


def pillow(pts, t, mat, parent, bulge=.55, edge=.9, n=26, name="coussin", y0=0., power=2.4):
    """Volume souple : contour 2D (x,z) épaissi vers -y avec galbe continu ; dos plat à y0."""
    q = np.array(pts, float); area = (q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1]).sum()
    if area < 0: q = q[::-1]
    c = q.mean(0); m_ = len(q); V, UV = [], []
    V += [(x, y0, z) for x, z in q]; UV += [(x, z) for x, z in q]
    ks = np.r_[np.linspace(0, 1, n)]
    R = np.linalg.norm(q - c, axis=1).mean()
    for k in ks:                         # flanc puis face
        a = k * math.pi / 2
        ins = edge * (1 - math.cos(a)); d = (t - edge * .9) + edge * .9 * math.sin(a) if k > 0 else t - edge * .9
        p = inset(q, ins); V += [(x, y0 - d, z) for x, z in p]; UV += [(x, z) for x, z in p]
    last = inset(q, edge)
    for k in np.linspace(0, 1, n)[1:]:
        f = 1 - k * .985; p = c + (last - c) * f
        h = bulge * (1 - f ** power); V += [(x, y0 - t - h, z) for x, z in p]; UV += [(x, z) for x, z in p]
    rows = len(V) // m_
    F = grid_faces(rows, m_, cv=True) + [tuple(range(m_))[::-1], tuple((rows - 1) * m_ + j for j in range(m_))]
    o = mesh(name, V, F, mat, parent, angle=None, uvs=UV); fix_normals(o)
    return o


def densify(pts, step=.6):
    out = []
    for a, b in zip(pts, pts[1:] + pts[:1]):
        k = max(1, int(math.dist(a, b) / step)); out += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k)]
    return out


def backpack(color, root):
    """Sac à dos urbain : coque souple, poche frontale zippée, bretelles."""
    col = C[color] if color == "nuit" else mix(C["gris"], C["blanc"], .07)
    W, H, D = 30, 44, 13.5
    fab = bag_fabric(col)
    shell = densify(outline([(-W / 2 + .6, .4), (W / 2 - .6, .4), (W / 2, 24), (W / 2 - 1.2, H), (-W / 2 + 1.2, H), (-W / 2, 24)], [3.2, 3.2, 30, 9.5, 9.5, 30], 16))
    logo_e = empty("marq", (0, -D, 31.2), (90, 0, 0), parent=root)
    fab.logo("white", 12.5, "obj", logo_e, depth=4, rough=.5, ink=.004)
    fm = fab.done()
    b = pillow(shell, D, fm, root, bulge=1.1, edge=3.2, name="corps"); displace(b, .95, 8, 2)
    dk = bag_fabric(mix(col, C["noir"], .42), "toile fond"); dkm = dk.done()
    # fond renforcé
    low = [(x, z) for x, z in shell if z < 7.2]
    foot = densify(outline([(-W / 2 + .45, .2), (W / 2 - .45, .2), (W / 2 - .1, 7), (-W / 2 + .1, 7)], [3.3, 3.3, .3, .3], 12))
    pillow(foot, D + .12, dkm, root, bulge=.7, edge=3.1, name="fond")
    # poche frontale
    pw, ph = 24.5, 19.5; z0 = 3.4
    pk = densify(outline([(-pw / 2, z0), (pw / 2, z0), (pw / 2, z0 + ph), (-pw / 2, z0 + ph)], [3, 3, 2.6, 2.6], 14))
    p = pillow(pk, 3.6, fm, root, bulge=1.0, edge=2.0, y0=-D + .6, name="poche"); displace(p, .35, 6, 2)
    # passepoil
    pip = plastic(mix(col, C["noir"], .35), .5).done()
    P = np.array([(x, -D + .28, z) for x, z in pk]); tube(smooth_path(P[::4], 260, True), .2, pip, root, closed=True, name="passepoil poche", n=10)
    q = np.array(inset(np.array(shell), .55)); P = np.array([(x, -D + 2.05, z) for x, z in q]); tube(smooth_path(P[::4], 320, True), .23, pip, root, closed=True, name="passepoil corps", n=10)
    # zips
    zp = ph + z0 - 3.1; xs = np.linspace(-pw / 2 + 1.7, pw / 2 - 1.7, 90)
    zP, zN = project([(x, -20, zp) for x in xs], (0, 1, 0), [p], .04, 12)
    zipper(zP, zN, root, puller=.13, pull_dir=(.12, 0, -1))
    top = np.array([(x, z) for x, z in shell if z > 25]); i = np.argmax(np.linalg.norm(np.diff(top, axis=0), axis=1)) + 1 if np.linalg.norm(np.diff(top, axis=0), axis=1).max() > 5 else 0
    top = np.roll(top, -i, axis=0); P = smooth_path([(x, -D + 5.6, z) for x, z in top[::4]], 260)
    c = np.array([0, -D + 5.6, 30.]); N = P - c; N[:, 1] = 0; T = np.gradient(P, axis=0); N -= (N * T).sum(1, keepdims=True) / (T * T).sum(1, keepdims=True) * T; N /= np.linalg.norm(N, axis=1, keepdims=True)
    Z = np.array([project([a], -n, [b], .04)[0][0] for a, n in zip(P, N)])
    for _ in range(14): Z[1:-1] = (Z[:-2] + 2 * Z[1:-1] + Z[2:]) / 4
    zipper(Z + N * .03, N, root, w=1.7, puller=.36, pull_dir=(0, -1, -.25))
    # poignée
    P = smooth_path([(-3.6, -3.2, H - .3), (-3.5, -3.2, H + 1.2), (-2.2, -3.2, H + 3.1), (0, -3.2, H + 3.6), (2.2, -3.2, H + 3.1), (3.5, -3.2, H + 1.2), (3.6, -3.2, H - .3)], 80)
    sweep(P, rect(2.2, .5, .2, 4), (0, 1, 0), dkm, root, name="poignee")
    # bretelles
    for s in (-1, 1):
        P = smooth_path([(s * 5.5, .2, H - 2.5), (s * 6.6, 3.2, H - .5), (s * 9.4, 6.4, H - 6), (s * 12.6, 7.4, H - 17), (s * 14.6, 5.2, H - 28), (s * 15, 1.6, H - 37), (s * 14.4, -1.2, 4.5)], 140)
        w = np.interp(np.linspace(0, 1, 140), [0, .5, .66, 1], [1, 1, .42, .42]); w = np.convolve(np.pad(w, 12, 'edge'), np.ones(25) / 25, 'valid')
        o = sweep(P, rect(5.6, 1.1, .45, 5), (1, .15, .1), dkm, root, scale=w, name="bretelle")
    # étiquette orange cousue
    t = Mat("etiquette", C["orange"], .6); t.weave(t.uv(), .1, .01, .15, irregular=0)
    box(1.5, .5, 2.4, .12, t, root, 3, "etiquette", loc=(W / 2 - .1, -D + 4.2, 9.5))
    return dict(detail=dict(target=(2.5, -D - 2, 26.5), width=21, az=-22, el=14))


def sleeve(color, root):
    """Housse ordinateur feutrine : vue à plat, zip et tirette orange."""
    W, H = 35.5, 25.5
    m = felt(C["gris"]); m.logo("white", 14.5, "uv", at=(0, 10.2), rough=.8, ink=.004, front="avant")
    g = empty("plat", (0, -H / 2, 0), (-90, 0, 0), parent=root)
    pts = densify(outline([(-W / 2, 0), (W / 2, 0), (W / 2, H), (-W / 2, H)], [1.8, 1.8, 2.6, 2.6], 14))
    o = pillow(pts, 1.7, m, g, bulge=.75, edge=.85, name="housse", y0=-.35); set_attr(o, "avant", np.ones(len(o.data.vertices)))
    displace(o, .35, 11, 1); displace(o, .07, .5, 3)
    b = pillow(pts, 1.0, bpy.data.materials["feutrine"], g, bulge=.1, edge=.5, name="dos", y0=-.02); set_attr(b, "avant", np.zeros(len(b.data.vertices)))
    sh = mix(C["gris"], C["noir"], .45)
    q = inset(np.array(pts), .75)
    th = C["orange"]
    # zip sur la tranche supérieure
    xs = np.linspace(-W / 2 + 2.6, W / 2 - 2.6, 140)
    zP, zN = project([g.matrix_basis @ Vector((x, 0, H - 3.4)) for x in xs], (0, 0, -1), [o], .03, 12)
    zipper(zP, zN, root, w=1.3, puller=.93, pull_dir=(-.1, -1, 0))
    cr = Mat("cuir", mix(C["nuit"], C["noir"], .2), .5); cr.grain(9, .02, .3)
    P = smooth_path([(-W / 2 + .6, -.9, H - 4.5), (-W / 2 - 1.4, -.9, H - 4.5), (-W / 2 - 2.0, -.95, H - 5.6), (-W / 2 - 1.4, -1.0, H - 6.7), (-W / 2 + .6, -1.0, H - 6.7)], 50)
    sweep(P, rect(1.4, .2, .08, 3), (0, 1, 0), cr, g, name="boucle")
    return dict(detail=dict(target=(3.6, 3.0, 2.4), width=27, az=-20, el=42))


PRODUCTS = {
    "tote-bag": dict(colors=["naturel", "nuit"], build=tote, rot=-14, el=8, fill=.82),
    "cabas-feutrine": dict(colors=["gris"], build=felt_bag, rot=-27, el=14, fill=.8),
    "sac-a-dos": dict(colors=["nuit", "gris"], build=backpack, rot=-26, el=10, fill=.82),
    "housse-ordinateur": dict(colors=["gris"], build=sleeve, rot=12, el=54, fill=.8),
}
