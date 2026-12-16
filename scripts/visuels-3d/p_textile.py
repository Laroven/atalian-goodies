"""Famille textile : t-shirt, polo, casquette, parapluie. Vêtements cousus et simulés à plat."""
from lib import *

# Patron (cm), moitié droite ; y = 0 à l'ourlet
HEM = (26, 0); ARM = (26.6, 46); SI = (39.5, 40.5); SO = (45.2, 53.2); SH = (22.6, 67.2); NK = (8.6, 72)


def _neck(depth, n=14):
    """Encolure de NK à -NK en passant par (0, 72 - depth)."""
    return [(NK[0] * math.cos(a), NK[1] - depth * math.sin(a) ** .85) for a in np.linspace(0, math.pi, n)]


def garment(color, root, key, neck_front=9.5, neck_back=2.2, polo=False):
    step = 1.15
    hem = [(26 * (1 - 2 * i / 12), -.55 * math.cos(math.pi * (i / 12 - .5))) for i in range(13)]   # ourlet légèrement arrondi
    L = [SH, SO, SI, ARM]
    out = {}
    for s, d in (("front", neck_front), ("back", neck_back)):
        nk = _neck(d)
        poly = [(a, b) for a, b in nk] + [(-a, b) for a, b in L] + [(a, b) for a, b in hem[::-1]] + [(a, b) for a, b in L[::-1]]
        v, f, nb = panel(poly, step, seed=3 if s == "front" else 5)
        out[s] = (v, f)
    vf, ff = out["front"]; vb, fb = out["back"]
    hs = lambda v: seg_dist(v, HEM, [(-26, 0)])
    # dôme initial puis fusion des coutures (côtés, dessous de manche, épaules)
    seam_r = [(26, -.05), ARM, SI]; sh_r = [NK, SH, SO]

    def on_seam(v):
        d = np.minimum.reduce([seg_dist(v, q[0], q[1:]) for q in (seam_r, sh_r, [(-a, b) for a, b in seam_r], [(-a, b) for a, b in sh_r])])
        return d < .02
    sf, sb = on_seam(vf), on_seam(vb)

    def edge_d(v):
        return np.minimum.reduce([seg_dist(v, q[0], q[1:]) for q in (seam_r, sh_r, [(-a, b) for a, b in seam_r], [(-a, b) for a, b in sh_r])])
    zf = .12 + .5 * np.clip(edge_d(vf) / 6, 0, 1) ** .6; zb = .12 - .1 * np.clip(edge_d(vb) / 6, 0, 1)
    V = [np.r_[a / 10, z] for a, z in zip(vf, zf)]; m = {}
    for i in np.where(sb)[0]:
        d = np.linalg.norm(vf - vb[i], axis=1); d[~sf] = 1e9; j = int(d.argmin())
        if d[j] < .25: m[i] = j
    idx = {}
    for i in range(len(vb)):
        if i in m: idx[i] = m[i]
        else: idx[i] = len(V); V.append(np.r_[vb[i] / 10, zb[i]])
    F = ff + [tuple(idx[k] for k in t)[::-1] for t in fb]
    V = np.array(V); V[:, 2] += .05
    rng = np.random.RandomState(4)
    # faux plis : ondulations de départ dirigées des aisselles vers la taille
    x, y = V[:, 0] * 10, V[:, 1] * 10
    for k in range(14):
        a = rng.uniform(-.9, .9) + (math.pi / 2 if k % 3 else 0); c = np.array([rng.uniform(-24, 24), rng.uniform(0, 62)])
        u = (x - c[0]) * math.cos(a) + (y - c[1]) * math.sin(a); w = -(x - c[0]) * math.sin(a) + (y - c[1]) * math.cos(a)
        V[:, 2] += .16 * np.exp(-(u / 13) ** 2 - (w / 1.9) ** 2) * (V[:, 2] > .2)
    P = simulate(V, F, frames=70, pressure=.18, shrink=-.022, gravity=9.8, bend=.35, stiff=12, key=key, dist=.03, damp=2.) * 10
    uvf = np.r_[vf, np.array([vb[i] for i in range(len(vb)) if i not in m])]
    # lissage du tracé des coutures (silhouette nette) puis propagation aux voisins
    D = np.c_[P[:, :2] - uvf, P[:, 2]]; corr = np.zeros_like(D); best = np.full(len(P), 1e9)
    for q in (seam_r, sh_r, [(-a, b) for a, b in seam_r], [(-a, b) for a, b in sh_r], hem):
        d = seg_dist(uvf, q[0], q[1:]); I = np.where(d < .06)[0]
        pos = np.zeros(len(I)); L0 = 0; bd = np.full(len(I), 1e9)
        for a, b in zip(q[:-1], q[1:]):
            a, b = np.array(a), np.array(b); l = np.linalg.norm(b - a); t = np.clip((uvf[I] - a) @ (b - a) / l ** 2, 0, 1)
            dd = np.linalg.norm(uvf[I] - a - t[:, None] * (b - a), axis=1); k = dd < bd - 1e-6; bd[k] = dd[k]; pos[k] = L0 + t[k] * l; L0 += l
        G = np.exp(-((pos[:, None] - pos[None]) / 5.) ** 2); sm_ = G @ D[I] / G.sum(1, keepdims=True); c = (sm_ - D[I]) * .9
        for lo in range(0, len(P), 2000):
            r = np.linalg.norm(uvf[lo:lo + 2000, None] - uvf[None, I], axis=2); j = r.argmin(1); m_ = r[np.arange(len(j)), j]
            u = m_ < best[lo:lo + 2000]; ix = np.arange(lo, lo + len(j))[u]; best[ix] = m_[u]; corr[ix] = c[j[u]] * np.exp(-(m_[u] / 3.) ** 2)[:, None]
    P += corr
    isfront = np.r_[np.ones(len(vf)), np.zeros(len(V) - len(vf))]
    P[:, 2] = np.maximum((P[:, 2] - P[:, 2].min()) * .8, 0) + .1
    nf = [np.array(_neck(neck_front, 40)), np.array(_neck(neck_back, 40))]
    dn = np.where(isfront > .5, seg_dist(uvf, nf[0][0], nf[0][1:]), seg_dist(uvf, nf[1][0], nf[1][1:]))
    dh = np.abs(uvf[:, 1] + .55 * np.cos(math.pi * (uvf[:, 0] / 52)))
    ds = np.minimum(seg_dist(uvf, SO, [SI]), seg_dist(uvf, (-SO[0], SO[1]), [(-SI[0], SI[1])]))
    arm = [(22.6, 67.2), (21.2, 60), (21.6, 52), ARM]
    da = np.minimum(seg_dist(uvf, arm[0], arm[1:]), seg_dist(uvf, (-arm[0][0], arm[0][1]), [(-a, b) for a, b in arm[1:]]))
    base = {"blanc": lin("#EDEDEB")}.get(color, C[color])

    def fabric(name, logo=True):
        mt = Mat(name, base, .9); uv = mt.uv()
        mt.vary(.04, v=uv, scale=.25)
        mt.b.inputs["Sheen Weight"].default_value = .12; mt.b.inputs["Sheen Roughness"].default_value = .45
        if logo:
            if polo: mt.logo("color" if color == "blanc" else "white", 8.4, "uv", at=(11.2, 53.0), rough=.6, ink=.03, front="avant")
            else: mt.logo("color" if color == "blanc" else "white", 21, "uv", at=(0, 46.5), rough=.6, ink=.004, front="avant")
        # jersey / piqué
        if polo: mt.weave(uv, .2, .02, .10, irregular=.1)
        else: mt.weave(mt.scale(uv, (1, .62, 1)), .13, .012, .075, irregular=.2)
        # coutures : sillon + double piqûre
        def seam(att, at, w=.09, depth=.06, dash=True):
            d = mt.attr(att)
            g = mt.remap(mt.math("ABSOLUTE", mt.math("SUBTRACT", d, at)), 0, w, 0, 1, True)
            mt.bump(g, depth, .9); mt.mixc(mt.remap(g, 0, 1, .28, 0), mix(base, C["noir"], .5))
        for a in (1.9, 2.3): seam("d_ourlet", a); seam("d_manche", a)
        seam("d_emmanchure", 0, .16, .12)
        if not polo:
            seam("d_col", 2.1, .12, .12); seam("d_col", 2.5, .07, .04)
            d = mt.attr("d_col"); inn = mt.remap(d, 2.0, 2.1, 1, 0)
            xx, yy, _ = mt.xyz(uv)
            an = mt.math("ARCTAN2", mt.math("SUBTRACT", yy, 73.), xx)
            rib = mt.math("MULTIPLY", mt.math("SINE", mt.math("MULTIPLY", an, 190.)), inn)
            mt.bump(rib, .035, .8)
        return mt
    o = mesh(key, P, F, fabric("jersey"), root, angle=None, uvs=uvf)
    for n_, a in (("d_col", dn), ("d_ourlet", dh), ("d_manche", ds), ("d_emmanchure", da), ("avant", isfront)): set_attr(o, n_, a)
    sm = o.modifiers.new("lisse", "SMOOTH"); sm.factor = .5; sm.iterations = 4
    solidify(o, .16, 0); subdiv(o, 1)
    return o, P, uvf, isfront, base


def tshirt(color, root):
    garment(color, root, "tshirt")
    return dict(detail=dict(target=(0, 49, 2.5), width=33, az=-14, el=52))


def conform(uv, P, uvf, isfront, side=1, k=6):
    """Place des points du patron sur la surface simulée."""
    sel = np.where(isfront == side)[0]; U = uvf[sel]; Q = P[sel]; out = []
    for p in np.asarray(uv, float):
        d = ((U - p) ** 2).sum(1); i = np.argpartition(d, k)[:k]; w = 1 / (d[i] + .05); w /= w.sum()
        o = ((Q[i, :2] - U[i]) * w[:, None]).sum(0); out.append((p[0] + o[0], p[1] + o[1], (Q[i, 2] * w).sum()))
    return np.array(out)


def polo(color, root):
    o, P, uvf, fr, base = garment(color, root, "polo", neck_front=8.2, neck_back=1.6, polo=True)
    uvz = lambda q: conform(q, P, uvf, fr)
    m = Mat("col", base, .9); uv = m.uv(); m.weave(uv, .16, .02, .12, irregular=.05)
    m.b.inputs["Sheen Weight"].default_value = .12
    edge = m.attr("bord")
    tip = C["orange"]
    for a in (.75, 1.05):   # liseré tricoté orange
        pass
    m.mixc(m.math("MULTIPLY", m.remap(m.math("ABSOLUTE", m.math("SUBTRACT", edge, .95)), .17, .2, 1, 0), 1), tip)
    mc = m.done()
    # patte de boutonnage
    v, f, nb = panel([(-1.7, 49.5), (1.7, 49.5), (1.7, 64.6), (-1.7, 64.6)], .5)
    Q = uvz(v); Q[:, 2] += .22
    mp = Mat("patte", base, .9); mp.weave(mp.uv(), .2, .02, .10, irregular=.1); mp.b.inputs["Sheen Weight"].default_value = .12
    pl = mesh("patte", Q, f, mp, root, uvs=v, angle=None); solidify(pl, .16, 1); subdiv(pl, 1)
    for x in (-1.4, 1.4):
        l = np.array([(x, y) for y in np.linspace(49.8, 63.5, 60)]); q = uvz(l); q[:, 2] += .42
        stitches(q, parent=root, color=mix(base, C["blanc"] if color != "blanc" else C["noir"], .14), length=.26, gap=.12, r=.03, lift=0)
    l = np.array([(x, 49.8) for x in np.linspace(-1.4, 1.4, 12)]); q = uvz(l); q[:, 2] += .42
    stitches(q, parent=root, color=mix(base, C["blanc"] if color != "blanc" else C["noir"], .14), length=.26, gap=.12, r=.03, lift=0)
    b = plastic(C["blanc"] if color == "blanc" else mix(C["nuit"], C["gris"], .45), .25).done()
    for y in (52.2, 57.2, 62.2):
        c = uvz([(0, y)])[0]
        lathe(fillet([(0, 0), (.55, 0), (.55, .2), (.42, .24), (.36, .17), (0, .16)], [0, .05, .07, .05, .05, 0], 5), b, root, 48, "bouton").location = (c[0], c[1], c[2] + .36)
    # rabats du col
    nk = np.array(_neck(8.2, 41))
    for s in (1, -1):
        inner = [(a, b_) for a, b_ in nk[:20]]                       # de l'épaule vers le milieu devant
        poly = inner + [(.35, 63.7), (6.6, 56.6), (13.0, 69.4), (9.3, 72.5)]
        poly = outline(poly, [0] * len(inner) + [.1, .5, .8, 1.2], 5)
        v, f, nb = panel([tuple(p) for p in poly], .55)
        Q = conform(v, P, uvf, fr, k=60)
        df = seg_dist(v, inner[0], inner[1:]); out_ = seg_dist(v, (.35, 63.7), [(6.6, 56.6), (13.0, 69.4)])
        base_z = np.maximum(Q[:, 2], np.percentile(Q[:, 2], 30))
        Q[:, 2] = base_z + .45 + 1.15 * np.clip((73.2 - v[:, 1]) / 5, .12, 1) * np.exp(-df / 1.6) - .35 * np.exp(-df / .25) + .25 * np.sin(v[:, 1] * .35)
        Q[:, 0] *= s; V = v.copy(); V[:, 0] *= s
        o = mesh("col", Q, f if s > 0 else [t[::-1] for t in f], mc, root, uvs=V, angle=None); set_attr(o, "bord", out_)
        sm = o.modifiers.new("l", "SMOOTH"); sm.iterations = 5; solidify(o, .24, 1); subdiv(o, 1)
    # pied de col visible à l'intérieur + pli arrière
    n = 60; V, UV, B = [], [], []
    bk = np.array(_neck(1.6, n)); zt = P[:, 2].max()
    prof = [(-3.6, .55), (-2.4, .8), (-1.2, 1.3), (-.2, 1.9), (.5, 2.25), (.95, 2.1), (1.15, 1.5), (1.2, .6)]
    for i, (a, b_) in enumerate(bk):
        e = math.sin(math.pi * i / (n - 1)) ** .35
        for dy, z in prof:
            V.append((a * (1.09 - .12 * (dy < 0) * e), b_ + dy * e - .6 * (1 - e), .9 + z * (.55 + .45 * e))); UV.append((a, dy)); B.append(9)
    o = mesh("pied de col", V, grid_faces(n, len(prof)), mc, root, uvs=UV, angle=None); set_attr(o, "bord", B); fix_normals(o)
    solidify(o, .2, 0); subdiv(o, 2)
    return dict(detail=dict(target=(5.5, 56.5, 2.5), width=25, az=-16, el=54))


def cap(color, root):
    """Casquette 6 panneaux, visière préformée, logo brodé."""
    A, B, H = 8.8, 10.2, 10.3
    nt, np_ = 240, 70
    col = C[color]

    def dome(t, f):
        """t : azimut (0 = avant -y), f : 0 base -> 1 sommet."""
        fr = max(0, math.cos(t)) ** 1.5
        r = (1 - f ** (2.1 + .75 * fr)) ** (1 / (2.0 + .35 * fr)) * (1 - .03 * f * (1 - f))
        z = H * (f ** .98) * 1.0
        sl = .5 * (1 + math.cos(t))
        return Vector((A * math.sin(t) * r, -B * math.cos(t) * r - .5 * f * sl, z))
    fs = np.r_[np.linspace(0, .9, 46), 1 - np.geomspace(.1, .0005, 24)[1:]]
    V, UV, seam, arc = [], [], [], []
    for f in fs:
        for j in range(nt):
            t = 2 * math.pi * j / nt - math.pi; p = dome(t, f)
            k = (t / (math.pi / 3) + .5) % 1; d = min(k, 1 - k) * math.pi / 3 * 9.3 * (1 - f ** 2.4) ** .45
            V.append(p - Vector((p.x, p.y, 0)) * .018 * math.exp(-(d / .28) ** 2) if f < .97 else p); UV.append((t * 9.3, f * H * 1.25)); seam.append(d); arc.append(f * H)
    # froissé léger
    m = Mat("coton", col, .9); m.vary(.05, scale=.3)
    e = empty("marq", (0, -B, 5.3), (90, 0, 0), parent=root)
    uu = m.uv()
    m.weave(uu, .12, .016, .14, irregular=.15)
    m.logo("white", 8.4, "obj", e, depth=4.5, rough=.5, ink=.07)
    # relief du fil de broderie
    x, y, z = m.xyz(m.obj(e)); st = m.math("SINE", m.math("MULTIPLY", m.math("ADD", y, m.math("MULTIPLY", x, .35)), 2 * math.pi / .075))
    m.bump(m.math("MULTIPLY", st, m.alpha), .014, .8)
    sd = m.attr("couture")
    m.bump(m.remap(sd, 0, .12, 0, 1, True), .05, .8)
    g = m.remap(m.math("ABSOLUTE", m.math("SUBTRACT", sd, .42)), 0, .05, 1, 0, True); m.mixc(m.math("MULTIPLY", g, .5), mix(col, C["noir"], .55)); m.bump(g, -.03, .8)
    hb = m.attr("haut"); g = m.remap(m.math("ABSOLUTE", m.math("SUBTRACT", hb, .55)), 0, .06, 1, 0, True); m.mixc(m.math("MULTIPLY", g, .5), mix(col, C["noir"], .55)); m.bump(g, -.03, .8)
    o = mesh("calotte", V, grid_faces(len(fs), nt, cv=True), m, root, angle=None, uvs=UV); fix_normals(o)
    set_attr(o, "couture", seam); set_attr(o, "haut", arc)
    displace(o, .42, 5.5, 1); solidify(o, .22, 1 if False else 0); subdiv(o, 1)
    # oeillets et bouton
    th = Mat("broderie", mix(col, C["blanc"], .06), .6); th.bump(th.noise(scale=20, stretch=(1, 1, 4)), .02); thm = th.done()
    for k in range(1, 6):
        t = k * math.pi / 3; p = dome(t, .70); q = dome(t, .72); r = dome(t + .02, .70)
        nrm = (r - p).cross(q - p).normalized(); nrm = nrm if nrm.dot(p) > 0 else -nrm
        ring = lathe(fillet([(.17, 0), (.17, .07), (.25, .13), (.34, .07), (.34, -.05)], [0, .05, .06, .05, 0], 4), thm, root, 40, "oeillet")
        ring.matrix_local = Matrix.Translation(p + nrm * .12) @ nrm.to_track_quat("Z", "Y").to_matrix().to_4x4()
        hole = lathe([(0, .02), (.18, .02)], Mat("trou", lin("#05080B"), .9), root, 24, "trou"); hole.matrix_local = ring.matrix_local
    lathe([(0, .42), (.35, .38), (.62, .22), (.72, 0), (.7, -.15)], Mat("bouton", col, .9), root, 48, "bouton").location = (0, -.5, H - .08)
    # visière
    nu, nv = 90, 40; V, UV, dd = [], [], []
    for i in range(nu):
        u = -1 + 2 * i / (nu - 1); t = u * math.radians(74)
        p0 = np.array([A * math.sin(t) * .955, -B * math.cos(t) * .955, .15])
        wd = .3 + 7.4 * max(0, 1 - abs(u) ** 2.9) ** .58
        xo = p0[0] + wd * .13 * u; yo = p0[1] - wd
        p1 = np.array([xo, yo, 0])
        for j in range(nv):
            w = j / (nv - 1); q = p0 * (1 - w) + p1 * w
            g_ = w * min(1, wd / 7.3)      # la visière naît dans la calotte et plonge avec la distance
            z = .62 - 2.3 * (q[0] / 9.1) ** 2 * g_ ** .9 - .9 * g_ ** 1.5
            V.append((q[0], q[1], z)); UV.append((q[0], q[1])); dd.append(w * np.linalg.norm(p1 - p0))
    mv = Mat("visiere", col, .9); mv.vary(.04, scale=.3); mv.weave(mv.uv(), .12, .016, .14, irregular=.1)
    L_ = mv.attr("bande"); fr_ = mv.math("FLOORED_MODULO", L_, .85)
    g = mv.math("MULTIPLY", mv.remap(mv.math("ABSOLUTE", mv.math("SUBTRACT", fr_, .42)), 0, .06, 1, 0, True), mv.math("GREATER_THAN", L_, .5)); mv.bump(g, -.05, .9); mv.mixc(mv.math("MULTIPLY", g, .55), mix(col, C["noir"], .55))
    o = mesh("visiere", V, grid_faces(nu, nv), mv, root, angle=None, uvs=UV); fix_normals(o); set_attr(o, "bande", dd)
    solidify(o, .38, 0); bv = o.modifiers.new("b", "BEVEL"); bv.width = .13; bv.segments = 3; bv.limit_method = "ANGLE"; bv.angle_limit = math.radians(50)
    # passepoil orange sur la tranche
    E = np.array([V[i * nv + nv - 1] for i in range(2, nu - 2)]); tube(smooth_path(E[::3], 160), .13, Mat("passepoil", C["orange"], .7), root, name="passepoil")
    return dict(detail=dict(target=(0, -B + .5, 5.0), width=12.5, az=-14, el=14))


def umbrella(color, root):
    """Parapluie ouvert, posé sur la toile et la poignée."""
    R, N = 54, 8; al = math.radians(58)
    g = empty("axe", parent=root)

    def rib(k, s):
        a = 2 * math.pi * k / N
        r = R * math.sin(al * s) / math.sin(al); z = -R * (1 - math.cos(al * s)) / math.sin(al) * .86
        return np.array([r * math.sin(a), -r * math.cos(a), z])
    ns, nu = 40, 22; V, UV, F, ed, rb = [], [], [], [], []
    for k in range(N):
        i0 = len(V)
        for i in range(ns):
            for j in range(nu):
                u = j / (nu - 1); q = 4 * u * (1 - u); s = (i / (ns - 1)) * (1 - .085 * q)
                a, b = rib(k - .5, s), rib(k + .5, s); p = a * (1 - u) + b * u
                mid = rib(k, s); p = p + (mid - (a + b) / 2) * q * .38
                V.append(p); UV.append(((u - .5) * np.linalg.norm(b - a), s * R * 1.1)); ed.append((1 - i / (ns - 1)) * R); rb.append(min(u, 1 - u) * np.linalg.norm(b - a))
        F += [tuple(i0 + x for x in f) for f in grid_faces(ns, nu)]
    m = Mat("toile", C[color], .5); m.b.inputs["Specular IOR Level"].default_value = .35; m.b.inputs["Sheen Weight"].default_value = .15
    p = rib(0, .66) + (rib(0, .66) - (rib(-.5, .66) + rib(.5, .66)) / 2) * -.62
    nrm = np.cross(rib(.02, .66) - rib(-.02, .66), rib(0, .7) - rib(0, .62)); nrm /= np.linalg.norm(nrm); nrm *= 1 if nrm[2] > 0 else -1
    up = -(rib(0, .7) - rib(0, .62)); up /= np.linalg.norm(up); x = np.cross(up, nrm)
    e = empty("marq", parent=g); e.matrix_local = Matrix.Translation(p) @ Matrix((x, up, nrm)).transposed().to_4x4()
    m.weave(m.uv(), .22, .006, .05, irregular=.1)
    m.logo("white", 24, "obj", e, depth=6, rough=.45, ink=.002)
    r_ = m.attr("baleine"); m.bump(m.remap(r_, 0, .5, 0, 1, True), .12, .8)
    e_ = m.attr("bord"); m.mixc(m.remap(e_, .95, 1.0, 1, 0), C["orange"]); m.bump(m.remap(m.math("ABSOLUTE", m.math("SUBTRACT", e_, 1.1)), 0, .12, 0, 1, True), .05, .8)
    o = mesh("toile", V, F, m, g, angle=None, uvs=UV); set_attr(o, "bord", ed); set_attr(o, "baleine", rb)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.001); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    solidify(o, .12, 0)
    st = metal("acier", lin("#8B9096"), .3).done(); bk = plastic(lin("#15181C"), .4).done()
    zs = -38
    for k in range(N):
        P = np.array([rib(k + .5, s) for s in np.linspace(.02, 1.0, 40)]); P[:, 2] -= .35
        tube(P, .17, st, g, name="baleine", n=8)
        a = rib(k + .5, .52); a[2] -= .5; b = a * 0; an = 2 * math.pi * (k + .5) / N
        b = np.array([1.1 * math.sin(an), -1.1 * math.cos(an), zs + 8]); tube([a * (1 - t) + b * t for t in np.linspace(0, 1, 6)], .15, st, g, name="fourchette", n=8)
        q = rib(k + .5, 1.0); d = rib(k + .5, 1.0) - rib(k + .5, .97); d /= np.linalg.norm(d)
        tube([q - d * .6, q + d * .4, q + d * 1.1], [.34, .34, .2], bk, g, name="embout", n=12)
    L = 84
    tube([(0, 0, z) for z in np.linspace(.4, -L + 4, 12)], .62, st, g, name="mat", n=24)
    lathe(fillet([(0, 4.2), (.34, 4.0), (.5, 1.3), (1.9, .25), (2.1, -.2)], [0, .2, .6, .3, 0], 6), bk, g, 48, "pointe")
    lathe(fillet([(.6, zs + 10), (1.3, zs + 10), (1.3, zs + 6.6), (.95, zs + 6), (.95, zs + 1), (.6, zs + 1)], .15, 4), bk, g, 48, "coulant")
    w = bamboo("z", lin("#B98552"), strip=40, rough=.3); w.mixc(.35, lin("#8D5A30"))
    P = smooth_path([(0, 0, -L + 7), (0, 0, -L), (0, 0, -L - 5), (.9, 0, -L - 9.2), (4.2, 0, -L - 11.2), (7.6, 0, -L - 9.4), (8.6, 0, -L - 5.6)], 80)
    tube(P, np.r_[np.linspace(1.05, 1.25, 10), np.full(64, 1.25), np.linspace(1.22, .9, 6)], w, g, name="poignee", n=28)
    lathe(fillet([(1.0, -L + 6.4), (1.36, -L + 6.4), (1.36, -L + 7.4), (1.0, -L + 7.4)], .1, 4), metal("bague", rough=.18), g, 48, "bague")
    # repose sur le bord de toile et la crosse
    g.rotation_euler = (math.radians(43), 0, 0)
    return dict(detail=dict(target=g.matrix_basis @ Vector(p), width=40, az=-8, el=36))


PRODUCTS = {
    "t-shirt": dict(colors=["blanc", "nuit", "orange"], build=tshirt, rot=-4, el=76, fill=.84, light=dict(key_el=29, key=.78, amb=.46)),
    "polo": dict(colors=["nuit", "blanc"], build=polo, rot=-4, el=76, fill=.84, light=dict(key_el=29, key=.78, amb=.46)),
    "casquette": dict(colors=["nuit"], build=cap, rot=-24, el=17, fill=.74, ground=True),
    "parapluie": dict(colors=["nuit"], build=umbrella, rot=-30, el=10, fill=.8, ground=True),
}
