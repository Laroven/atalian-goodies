"""Famille PLV : kakémonos, oriflamme, comptoir. Visuels sobres : logo officiel + aplats aux pentes des losanges."""
from lib import *
K = .446     # pente des losanges du symbole officiel (16,96 / 38,06)


def visual(W, H, base, bands, logo, lw, ly, rough=.5, name="visuel", curved=False):
    """Impression : fond + bandes obliques. bands = [(y0 en % au centre, pente, couleur)] peintes sous la ligne."""
    m = Mat(name, base, rough)
    x, y, _ = m.xyz(m.uv())
    for y0, k, c in bands:
        m.mixc(m.math("LESS_THAN", y, m.math("ADD", m.math("MULTIPLY", m.math("ABSOLUTE" if k == "v" else "ADD", x, *([] if k == "v" else [0.])), K if k == "v" else k), y0)), c)
    m.logo(logo, lw, "uv", at=(0, ly), rough=rough, ink=0)
    return m


def banner_sheet(W, H, mat, root, z0, y=0., wave=.35, thick=.06, nx=40, nz=90):
    V, UV = [], []
    for i in range(nz):
        for j in range(nx):
            u, t = j / (nx - 1) - .5, i / (nz - 1)
            b = wave * math.sin(math.pi * t) * (math.sin(u * 3.2 + .6) * .9 + .35 * math.sin(t * 5 + u * 2))
            V.append((u * W, y + b, z0 + t * H)); UV.append((u * W, t * H))
    o = mesh("visuel", V, grid_faces(nz, nx), mat, root, angle=None, uvs=UV); solidify(o, thick, 0); return o


def rollup(color, root):
    W, H = 85, 200
    al = metal("alu brosse", C["alu"], .34, brushed=(40, .3, .3)).done(); pol = metal("alu", C["alu"], .25).done()
    m = visual(W, H, lin("#F3F3F1"), [(46, K, C["orange"]), (28, -K, C["nuit"])], "color", 62, 138, .55)
    banner_sheet(W, H, m, root, 9.5, 0, .5)
    # carter à section arrondie
    sec = outline([(-8.5, .6), (8.5, .6), (6.2, 9.2), (-6.2, 9.2)], [1.2, 1.2, 3.4, 3.4], 10)
    sweep([(x, 0, 0) for x in np.linspace(-44, 44, 8)], [(a, b) for a, b in sec], (0, 1, 0), al, root, name="carter")
    for s in (-1, 1):
        sweep([(s * 43.9, 0, 0), (s * 44.4, 0, 0), (s * 45.0, 0, 0)], [(a * 1.03, (b - 4.5) * 1.03 + 4.5) for a, b in sec], (0, 1, 0), plastic(lin("#33383D"), .4), root, name="flasque")
        box(5, 24, 1.0, .4, pol, root, 3, "pied", loc=(s * 27, 0, .0))
    box(W - 1, .5, .4, .05, Mat("fente", lin("#111417"), .8), root, 2, "fente", loc=(0, 0, 9.05))
    sweep([(x, 0, H + 9.6) for x in np.linspace(-W / 2 - .6, W / 2 + .6, 6)], rect(2.2, 3.0, .9, 6), (0, 1, 0), pol, root, name="profil haut")
    tube([(0, 2.6, 8), (0, 2.3, 100), (0, 1.2, H + 9)], .9, pol, root, name="mat")
    return dict(detail=dict(target=(8, 0, 34), width=78, az=-20, el=14, dof=4))


def wall_banner(color, root):
    W, H = 100, 200
    m = visual(W, H, C["nuit"], [(40, K, C["orange"]), (16, -K, mix(C["nuit"], C["noir"], .35))], "white", 70, 126, .7)
    m.weave(m.uv(), .5, .02, .06, irregular=0)
    banner_sheet(W, H, m, root, 10, 0, 1.1, .12)
    al = metal("alu", C["alu"], .26, brushed=(40, .3, .3)).done(); cap_ = plastic(lin("#2B3036"), .4).done()
    for z in (10, H + 10):
        tube([(x, 0, z) for x in np.linspace(-W / 2 - 1.5, W / 2 + 1.5, 8)], 1.35, al, root, name="barre", n=28)
        for s in (-1, 1):
            lathe(fillet([(0, 0), (1.6, 0), (1.6, 1.5), (0, 1.7)], [0, .3, .3, 0], 5), cap_, root, 48, "embout").matrix_local = Matrix.Translation((s * (W / 2 + 1.4), 0, z)) @ Matrix.Rotation(s * math.pi / 2, 4, "Y")
    c = Mat("cordon", lin("#DDDDDB"), .7).done()
    for s in (-1, 1): tube([(s * (W / 2 - 4) * (1 - t), 0, H + 11.2 + 21 * t) for t in np.linspace(0, 1, 10)], .22, c, root, name="cordon", n=10)
    tube([(1.5 * math.cos(a), 0, H + 33.4 + 1.5 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)], .3, al, root, closed=True, name="anneau")
    return dict(detail=dict(target=(2, 0, 150), width=108, az=-20, el=4, dof=4))


def flag(color, root):
    """Oriflamme plume : voile orange tendue sur mât courbé, platine acier lestée."""
    H = 270; z0 = 48
    # bord mât : vertical puis courbe vers la droite
    top = smooth_path([(0, 0, z0), (0, 0, 130), (.6, 0, 200), (4, 0, 250), (12, 0, 284), (27, 0, 303), (46, 0, 306), (62, 0, 296)], 260)
    free = smooth_path([(2, 0, z0), (62, 0, 78), (67, 0, 130), (67.5, 0, 200), (66, 0, 260), (62.3, 0, 295)], 260)
    nu = 40; V, UV = [], []
    for a, b in zip(top, free):
        for j in range(nu):
            u = j / (nu - 1); p = a * (1 - u) + b * u
            y = 2.6 * math.sin(u * 4.2 + p[2] * .02) * u ** .8 * (.6 + .4 * math.sin(p[2] * .017 + 1)) + .8 * u * math.sin(p[2] * .06 + u * 3)
            V.append((p[0], y, p[2])); UV.append((p[0] - 34.5, p[2]))
    m = Mat("voile", C["orange"], .62); m.b.inputs["Sheen Weight"].default_value = .12
    x, z, _ = m.xyz(m.uv())
    m.mixc(m.math("LESS_THAN", z, m.math("ADD", m.math("MULTIPLY", x, K), 112.)), mix(C["orange"], C["nuit"], .0))
    m.mixc(m.math("LESS_THAN", z, m.math("ADD", m.math("MULTIPLY", x, K), 92.)), C["nuit"])
    m.logo("white", 122, "uv", at=(2.5, 196), rot=90, rough=.6, ink=0)
    m.weave(m.uv(), .55, .02, .05, irregular=0)
    o = mesh("voile", V, grid_faces(260, nu), m, root, angle=None, uvs=UV); solidify(o, .12, 0); fix_normals(o)
    al = metal("mat", lin("#B8BCC0"), .28).done(); bk = plastic(lin("#1B1F24"), .45).done()
    pole = np.r_[[(0, 0, 6), (0, 0, 24), (0, 0, 40)], top[::6]] - np.array([.9, 0, 0]); tube(smooth_path(pole, 200), np.linspace(1.35, .55, 200), al, root, name="mat", n=20)
    # fourreau blanc cassé/nuit
    sl = Mat("fourreau", C["nuit"], .75).done(); tube(top[2:-2] - np.array([.7, 0, 0]), np.linspace(1.9, 1.3, 256), sl, root, name="fourreau", n=20)
    # base croix + lest
    for r in (45, -45):
        b = sweep([(x, 0, 1.2) for x in np.linspace(-38, 38, 6)], rect(4.2, 1.6, .5, 4), (0, 1, 0), bk, root, name="croisillon"); b.rotation_euler.z = math.radians(r); b.location.x = -.9
    lathe(fillet([(0, 2), (5.5, 2), (5.5, 4.2), (2.4, 5.2), (2.4, 20), (0, 20)], [0, .4, .8, 1.5, .5, 0], 6), bk, root, 64, "platine").location = (-.9, 0, 0)
    lest = Mat("lest", C["nuit"], .38); lest.bump(lest.noise(scale=.12, detail=2), .8, .5)
    R, r = 23, 5.2
    P = [(R * math.cos(a) - .9, R * math.sin(a), r * .82 + 1.6) for a in np.linspace(0, 2 * math.pi, 120, endpoint=False)]
    sweep(P, [(r * 1.5 * math.cos(a), r * .82 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)], np.cross(np.gradient(np.array(P), axis=0), (0, 0, 1)), lest, root, closed=True, name="lest", angle=80)
    return dict(detail=dict(target=(33, 0, 206), width=165, az=-16, el=4, dof=4))


def counter(color, root):
    """Comptoir d'accueil à face courbe imprimée et tablette bois clair."""
    W, D, H = 92, 42, 96
    m = visual(W, H, lin("#F4F4F2"), [(30, K, C["orange"]), (13, -K, C["nuit"])], "color", 62, 60, .42)
    arc = []
    for a in np.linspace(-1, 1, 80):
        x = a * W / 2; arc.append((W / 2 * math.sin(a * 1.15) / math.sin(1.15), -D * (math.cos(a * 1.15) - math.cos(1.15)) / (1 - math.cos(1.15)) * .62 - D * .38 * max(0, 1 - abs(a) ** 14)))
    A = np.array(arc); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]; L -= L[-1] / 2
    V, UV = [], []
    zs = np.linspace(4, H - 1, 12)
    for z in zs:
        for (x, y), l in zip(A, L): V.append((x, y, z)); UV.append((l, z))
    o = mesh("face", V, grid_faces(len(zs), 80), m, root, angle=40, uvs=UV); fix_normals(o); solidify(o, .5, -1)
    wh = plastic(lin("#EDEDEB"), .45).done(); al = metal("alu", C["alu"], .3).done()
    foot = [tuple(p) for p in A]; big = lambda k, e: [(x * k, y * k - e * .0) for x, y in foot]
    slab([(x * 1.02, y * 1.02 + .3) for x, y in foot], 4.2, plastic(lin("#2A2F35"), .5), root, bev=.4, name="socle")
    top = bamboo("x", lin("#E2C08E"), strip=7, rough=.4)
    slab([(x * 1.07, y * 1.07 + 1.2) for x, y in outline([tuple(p) for p in A[::3]] + [tuple(A[-1])], 0)], 3.0, top, root, bev=.35, seg=4, z=H - 1, name="tablette")
    sweep([(x, 1.0, 0) for x in (-W / 2 + 1, W / 2 - 1)], rect(1, 1), (0, 1, 0), wh, root, name="traverse").location.z = H - 4
    return dict(detail=dict(target=(1, -D * .9, 68), width=84, az=-12, el=14, dof=4))


PRODUCTS = {
    "kakemono-roll-up": dict(colors=["blanc"], build=rollup, rot=-22, el=7, fill=.84),
    "kakemono-grand-format": dict(colors=["nuit"], build=wall_banner, rot=-20, el=4, fill=.84, light=dict(floor=False)),
    "oriflamme": dict(colors=["orange"], build=flag, rot=-18, el=6, fill=.86),
    "comptoir-accueil": dict(colors=["blanc"], build=counter, rot=-16, el=14, fill=.8),
}
