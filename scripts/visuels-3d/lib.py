"""Studio, matériaux et géométrie communs. Unité : 1 unité Blender = 1 cm."""
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "storage", "demo")
LOGO_RATIO = 298.08 / 796.97
BG = (0xF3, 0xF4, 0xF6)


def lin(h):
    """#hex sRGB -> RGBA linéaire."""
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


C = {k: lin(v) for k, v in dict(
    orange="#EC732C", nuit="#14283A", gris="#4C575F", blanc="#EFEFEE", sable="#E4D5BF", naturel="#E6D9C2",
    kraft="#C49A6C", vert="#77AD1C", papier="#F1EEE7", noir="#17181A", inox="#C9CBCD", alu="#D3D5D8",
    bambou="#D6AE78", ambre="#FDC400", cyan="#00B5E2").items()}
DARK = {"orange", "nuit", "gris"}


def mix(a, b, t):
    return tuple(x * (1 - t) + y * t for x, y in zip(a[:3], b[:3])) + (1,)


# ------------------------------------------------------------------ matériaux
class Mat:
    """Petit constructeur Principled : couleur, relief cumulé et marquages."""

    def __init__(s, name, color, rough=.5, metal=0., **kw):
        s.m = bpy.data.materials.new(name)
        s.m.use_nodes = True
        s.t = s.m.node_tree
        s.b = next(n for n in s.t.nodes if n.type == "BSDF_PRINCIPLED")
        s.out = next(n for n in s.t.nodes if n.type == "OUTPUT_MATERIAL")
        s.b.inputs["Metallic"].default_value = metal
        if not metal: s.b.inputs["Specular IOR Level"].default_value = .28
        s.col = s.node("ShaderNodeRGB").outputs[0]
        s.col.default_value = color
        s.ro = s.val(rough)
        s.normal = None
        for k, v in kw.items():
            s.b.inputs[k.replace("_", " ")].default_value = v

    def node(s, t, **kw):
        n = s.t.nodes.new(t)
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    def val(s, v):
        n = s.node("ShaderNodeValue")
        n.outputs[0].default_value = v
        return n.outputs[0]

    def link(s, a, b):
        if hasattr(a, "node"):
            s.t.links.new(a, b)
        else:
            b.default_value = a

    def math(s, op, *a, clamp=False):
        n = s.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, x in enumerate(a):
            s.link(x, n.inputs[i])
        return n.outputs[0]

    def xyz(s, v):
        n = s.node("ShaderNodeSeparateXYZ")
        s.link(v, n.inputs[0])
        return n.outputs[0], n.outputs[1], n.outputs[2]

    def vec(s, x, y, z=0.):
        n = s.node("ShaderNodeCombineXYZ")
        for i, v in enumerate((x, y, z)):
            s.link(v, n.inputs[i])
        return n.outputs[0]

    def obj(s, o=None):
        n = s.node("ShaderNodeTexCoord")
        if o:
            n.object = o
        return n.outputs["Object"]

    def uv(s, name="UVMap"):
        return s.node("ShaderNodeUVMap", uv_map=name).outputs[0]

    def attr(s, name):
        return s.node("ShaderNodeAttribute", attribute_name=name).outputs["Fac"]

    def scale(s, v, k):
        n = s.node("ShaderNodeVectorMath", operation="MULTIPLY")
        s.link(v, n.inputs[0])
        n.inputs[1].default_value = k if hasattr(k, "__len__") else (k, k, k)
        return n.outputs[0]

    def noise(s, v=None, scale=1., detail=3., rough=.5, stretch=(1, 1, 1), dist=0.):
        n = s.node("ShaderNodeTexNoise")
        s.link(s.scale(v if v is not None else s.obj(), tuple(scale * k for k in stretch)), n.inputs["Vector"])
        n.inputs["Scale"].default_value = 1
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough
        n.inputs["Distortion"].default_value = dist
        return n.outputs[0]

    def remap(s, v, a, b, c=0., d=1., smooth=False):
        n = s.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP" if smooth else "LINEAR")
        for i, x in enumerate((v, a, b, c, d)):
            s.link(x, n.inputs[i])
        return n.outputs[0]

    def mixc(s, fac, b, a=None, mode="MIX"):
        """Superpose la couleur b sur la couleur courante."""
        n = s.node("ShaderNodeMix", data_type="RGBA", blend_type=mode)
        s.link(fac, n.inputs[0])
        s.link(a if a is not None else s.col, n.inputs[6])
        s.link(b, n.inputs[7])
        s.col = n.outputs[2]
        return s

    def mixr(s, fac, r):
        n = s.node("ShaderNodeMix", data_type="FLOAT")
        s.link(fac, n.inputs[0]); s.link(s.ro, n.inputs[2]); s.link(r, n.inputs[3])
        s.ro = n.outputs[0]
        return s

    def vary(s, amount=.06, **kw):
        """Variation de valeur douce (évite l'aplat synthétique)."""
        f = s.remap(s.noise(**kw), .3, .7, 1 - amount, 1 + amount * .6)
        n = s.node("ShaderNodeVectorMath", operation="SCALE")
        s.link(s.col, n.inputs[0]); s.link(f, n.inputs["Scale"])
        s.col = n.outputs[0]
        return s

    def bump(s, h, dist, strength=1.):
        n = s.node("ShaderNodeBump")
        n.inputs["Strength"].default_value = strength
        n.inputs["Distance"].default_value = dist
        s.link(h, n.inputs["Height"])
        if s.normal is not None:
            s.link(s.normal, n.inputs["Normal"])
        s.normal = n.outputs[0]
        return s

    def weave(s, v, pitch=.1, depth=.02, shade=.18, strength=.6, irregular=.25):
        """Armure toile : v en cm, pitch = entraxe des fils."""
        x, y, z = s.xyz(v)
        if irregular:
            j = s.math("MULTIPLY", s.math("SUBTRACT", s.noise(v, .9, 2), .5), irregular * pitch * 4)
            x = s.math("ADD", x, j); y = s.math("ADD", y, j)
        x = s.math("DIVIDE", x, pitch); y = s.math("DIVIDE", y, pitch)
        fx, fy = s.math("FLOOR", x), s.math("FLOOR", y)
        pi = math.pi

        def thread(a, b, fa, off):
            r = s.math("ABSOLUTE", s.math("SINE", s.math("MULTIPLY", a, pi)))
            w = s.math("COSINE", s.math("MULTIPLY", s.math("ADD", s.math("ADD", b, fa), off), pi))
            return s.math("MULTIPLY", r, s.math("MULTIPLY_ADD", w, .4, .6))
        h = s.math("MAXIMUM", thread(x, s.math("SUBTRACT", y, .5), fx, 0.), thread(y, s.math("SUBTRACT", x, .5), fy, 1.))
        s.h_weave = h
        s.bump(h, depth * 2.2, min(1., strength * 1.5))
        f = s.remap(h, .3, 1., 1 - shade * 1.7, 1 + shade * .75)
        n = s.node("ShaderNodeVectorMath", operation="SCALE")
        s.link(s.col, n.inputs[0]); s.link(f, n.inputs["Scale"])
        s.col = n.outputs[0]
        return s

    def grain(s, scale=14, dist=.02, shade=.3, strength=.8):
        """Grain simili-cuir : cellules bombées, creux légèrement plus sombres."""
        v = s.node("ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE")
        w = s.noise(scale=scale * .5, detail=2)
        o = s.node("ShaderNodeVectorMath", operation="ADD")
        s.link(s.scale(s.obj(), scale), o.inputs[0]); s.link(s.vec(w, w, w), o.inputs[1])
        s.link(o.outputs[0], v.inputs["Vector"])
        h = s.remap(v.outputs["Distance"], 0, .13, 0, 1, True)
        s.bump(h, dist, strength)
        f = s.remap(h, 0, 1, 1 - shade, 1 + shade * .4)
        n = s.node("ShaderNodeVectorMath", operation="SCALE")
        s.link(s.col, n.inputs[0]); s.link(f, n.inputs["Scale"]); s.col = n.outputs[0]
        return s

    # -- marquage officiel -------------------------------------------------
    def logo(s, kind, w, src="obj", empty=None, R=None, at=(0, 0), rot=0, depth=1.5, rough=.45, opacity=1.,
             ink=.002, repeat=None, uvmap="UVMap", front=None):
        """Plaque le PNG officiel. src : obj (projection plane de l'empty), cyl (enroulé, rayon R), uv (cm).
        w : largeur du logo en cm ; rot en degrés ; repeat : pas en x (cm)."""
        f = os.path.join(HERE, "logos", "atalian-%s.png" % ("cmjn" if kind == "color" else "blanc"))
        img = bpy.data.images.load(f, check_existing=True)
        gate = None
        if src == "uv":
            a, b, _ = s.xyz(s.uv(uvmap))
        else:
            a, b, c = s.xyz(s.obj(empty))
            if src == "cyl":
                ang = s.math("ARCTAN2", a, s.math("MULTIPLY", b, -1.))
                a, b = s.math("MULTIPLY", ang, R), c
            else:
                gate = s.math("LESS_THAN", s.math("ABSOLUTE", c), depth)
        a = s.math("SUBTRACT", a, at[0]); b = s.math("SUBTRACT", b, at[1])
        if rot:
            q = math.radians(rot); co, si = math.cos(q), math.sin(q)
            a2 = s.math("ADD", s.math("MULTIPLY", a, co), s.math("MULTIPLY", b, si))
            b2 = s.math("SUBTRACT", s.math("MULTIPLY", b, co), s.math("MULTIPLY", a, si))
            a, b = a2, b2
        if repeat:
            a = s.math("SUBTRACT", s.math("FLOORED_MODULO", s.math("ADD", a, repeat / 2), repeat), repeat / 2)
        u = s.math("ADD", s.math("DIVIDE", a, w), .5)
        v = s.math("ADD", s.math("DIVIDE", b, w * LOGO_RATIO), .5)
        n = s.node("ShaderNodeTexImage", image=img, extension="CLIP", interpolation="Cubic")
        s.link(s.vec(u, v), n.inputs[0])
        al = n.outputs["Alpha"]
        if gate is not None:
            al = s.math("MULTIPLY", al, gate)
        if front:
            al = s.math("MULTIPLY", al, s.attr(front))
        s.alpha = al
        s.mixc(s.math("MULTIPLY", al, opacity), n.outputs["Color"])
        s.mixr(al, rough)
        if ink:
            s.bump(al, ink)
        if s.b.inputs["Metallic"].default_value > 0:
            s.link(s.math("MULTIPLY", s.math("SUBTRACT", 1., al), s.b.inputs["Metallic"].default_value), s.b.inputs["Metallic"])
        return s

    def done(s):
        s.link(s.col, s.b.inputs["Base Color"])
        s.link(s.ro, s.b.inputs["Roughness"])
        if s.normal is not None:
            s.link(s.normal, s.b.inputs["Normal"])
        return s.m


def plastic(color, rough=.38, name="plastique", grain=.0012):
    m = Mat(name, color, rough)
    if grain:
        m.bump(m.noise(scale=60, detail=2), grain)
    return m


def metal(name="inox", color=None, rough=.22, brushed=None, aniso=0.):
    """brushed : étirement du brossage en coordonnées objet, ex (.3,.3,60)."""
    m = Mat(name, color or C["inox"], rough, 1.)
    if brushed:
        n = m.noise(scale=1, detail=4, rough=.7, stretch=brushed)
        m.bump(n, .006, .35)
        m.ro = m.remap(n, .25, .75, rough - .06, rough + .12)
        m.vary(.08, scale=1, detail=4, rough=.7, stretch=brushed)
    if aniso:
        m.b.inputs["Anisotropic"].default_value = aniso
    return m


def bamboo(axis="x", color=None, strip=1.9, rough=.42, name="bambou", v=None):
    """Bambou lamellé : lames, fibres longitudinales, noeuds légers. axis = sens du fil."""
    m = Mat(name, color or C["bambou"], rough)
    v = v if v is not None else m.obj()
    x, y, z = m.xyz(v)
    L, W, D = {"x": (x, y, z), "y": (y, x, z), "z": (z, x, y)}[axis]
    W2 = m.math("ADD", W, m.math("MULTIPLY", D, .999))
    idx = m.math("FLOOR", m.math("DIVIDE", W2, strip))
    wn = m.node("ShaderNodeTexWhiteNoise", noise_dimensions="1D")
    m.link(idx, wn.inputs["W"])
    r = wn.outputs["Value"]
    p = m.vec(m.math("ADD", m.math("MULTIPLY", L, .10), m.math("MULTIPLY", r, 40.)), m.math("MULTIPLY", W2, 1.), m.math("MULTIPLY", D, 1.))
    fib = m.noise(p, 9, 5, .65)
    fine = m.noise(p, 34, 3, .6)
    m.mixc(m.remap(r, 0, 1, 0, .38), mix(C["bambou"], lin("#B98B52"), .8))
    m.mixc(m.remap(fib, .42, .72, 0, .5), lin("#B07F45"))
    m.mixc(m.remap(fine, .55, .75, 0, .42), lin("#8F6431"))
    m.mixc(m.remap(fine, .45, .25, 0, .35), lin("#EBCB9B"))
    k = m.math("FRACT", m.math("ADD", m.math("DIVIDE", L, 11.), m.math("MULTIPLY", r, 7.)))
    m.mixc(m.math("MULTIPLY", m.remap(m.math("ABSOLUTE", m.math("SUBTRACT", k, .5)), .0, .014, 1, 0, True), .17), lin("#8A5F30"))
    e = m.math("FRACT", m.math("DIVIDE", W2, strip))
    m.mixc(m.remap(m.math("ABSOLUTE", m.math("SUBTRACT", e, .5)), .485, .5, 0, .45), lin("#7C5528"))
    m.bump(fine, .004, .5)
    return m


def kraft(color=None, rough=.82, name="kraft", k=1.):
    m = Mat(name, color or C["kraft"], rough)
    m.mixc(m.remap(m.noise(scale=1.2 * k, detail=5, rough=.7), .35, .7, 0, .22), lin("#A87C4E"))
    m.mixc(m.remap(m.noise(scale=14 * k, detail=3, rough=.7, stretch=(1, .25, 1)), .6, .78, 0, .5), lin("#8C6238"))
    m.mixc(m.remap(m.noise(scale=17 * k, detail=3, rough=.7, stretch=(.3, 1, 1)), .62, .78, 0, .45), lin("#E2C49B"))
    m.bump(m.noise(scale=22 * k, detail=4), .006, .5)
    return m


def cotton(color, v=None, pitch=.09, name="coton", rough=.9, depth=.02, shade=.2, flecks=0., irregular=.25):
    m = Mat(name, color, rough)
    v = v if v is not None else m.uv()
    if flecks:
        m.mixc(m.remap(m.noise(v, 7, 3, .6, (1, .12, 1)), .6, .75, 0, flecks), lin("#A98F66"))
        m.mixc(m.remap(m.noise(v, 7, 3, .6, (.12, 1, 1)), .62, .75, 0, flecks), lin("#B59C74"))
    m.vary(.035, v=v, scale=.3, detail=3)
    m.weave(v, pitch, depth, shade, irregular=irregular)
    m.b.inputs["Sheen Weight"].default_value = .25
    m.b.inputs["Sheen Roughness"].default_value = .5
    return m


def felt(color, v=None, name="feutrine"):
    """Feutre chiné : fibres claires et foncées emmêlées."""
    m = Mat(name, color, .95)
    v = v if v is not None else m.obj()
    for k, (st, c, f) in enumerate([((1, .13, 1), "#8E979D", .75), ((.13, 1, 1), "#79838A", .7), ((.6, .25, 1), "#2B3339", .75), ((.25, .6, .4), "#A9B0B4", .5)]):
        m.mixc(m.remap(m.noise(v, 11 + 2.3 * k, 4, .65, st, 1.2), .52, .7, 0, f), lin(c))
    m.bump(m.noise(v, 14, 5, .7, dist=1.5), .05, .6)
    m.bump(m.noise(v, 1.2, 3), .05, .5)
    m.b.inputs["Sheen Weight"].default_value = .5
    m.b.inputs["Sheen Roughness"].default_value = .6
    return m


def glass(rough=.02, tint=(1, 1, 1, 1)):
    m = Mat("transparent", tint, rough)
    m.b.inputs["Transmission Weight"].default_value = 1
    m.b.inputs["IOR"].default_value = 1.2
    return m


# ------------------------------------------------------------------ géométrie
def link(o, parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def empty(name="racine", loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    o = link(bpy.data.objects.new(name, None), parent)
    o.location = loc
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def place(o, loc=None, rot=None, scale=None):
    if loc is not None: o.location = loc
    if rot is not None: o.rotation_euler = [math.radians(a) for a in rot]
    if scale is not None: o.scale = (scale,) * 3 if not hasattr(scale, "__len__") else scale
    return o


def mesh(name, verts, faces, mat=None, parent=None, smooth=True, angle=40, uvs=None, wn=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    o = link(bpy.data.objects.new(name, me), parent)
    if uvs is not None:
        l = me.uv_layers.new(name="UVMap")
        idx = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", idx)
        l.data.foreach_set("uv", np.asarray(uvs, float)[idx].ravel())
    if mat:
        me.materials.append(mat.done() if isinstance(mat, Mat) else mat)
    if smooth:
        me.shade_smooth()
        if angle:
            me.set_sharp_from_angle(angle=math.radians(angle))
    if wn:
        w = o.modifiers.new("wn", "WEIGHTED_NORMAL"); w.keep_sharp = True; w.weight = 100
    return o


def fix_normals(o):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free()
    return o


def grid_faces(nu, nv, cu=False, cv=False, flip=False):
    """Faces d'une grille nu x nv (u lignes, v colonnes)."""
    f = []
    for i in range(nu if cu else nu - 1):
        for j in range(nv if cv else nv - 1):
            a, b = i * nv + j, i * nv + (j + 1) % nv
            c, d = ((i + 1) % nu) * nv + (j + 1) % nv, ((i + 1) % nu) * nv + j
            f.append((a, d, c, b) if flip else (a, b, c, d))
    return f


def fillet(pts, rad, seg=6):
    """Arrondit une polyligne 2D. rad : rayon unique ou liste par point."""
    n = len(pts); rad = rad if hasattr(rad, "__len__") else [rad] * n
    out = [tuple(pts[0])]
    for i in range(1, n - 1):
        out += _corner(pts[i - 1], pts[i], pts[i + 1], rad[i], seg)
    return out + [tuple(pts[-1])]


def _corner(a, b, c, r, seg):
    a, b, c = Vector(a), Vector(b), Vector(c)
    if r <= 0: return [tuple(b)]
    u, v = (a - b), (c - b)
    lu, lv = u.length, v.length
    u.normalize(); v.normalize()
    ang = u.angle(v)
    if ang > math.pi - .02: return [tuple(b)]
    t = min(r / math.tan(ang / 2), lu * .499, lv * .499)
    r = t * math.tan(ang / 2)
    ce = b + (u + v).normalized() * (r / math.sin(ang / 2))
    p0, p1 = b + u * t - ce, b + v * t - ce
    a0 = math.atan2(p0.y, p0.x); d = math.atan2(p1.y, p1.x) - a0
    d = (d + math.pi) % (2 * math.pi) - math.pi
    return [(ce.x + r * math.cos(a0 + d * k / seg), ce.y + r * math.sin(a0 + d * k / seg)) for k in range(seg + 1)]


def outline(pts, rad, seg=8):
    """Polygone fermé aux coins arrondis."""
    n = len(pts); rad = rad if hasattr(rad, "__len__") else [rad] * n
    out = []
    for i in range(n):
        out += _corner(pts[i - 1], pts[i], pts[(i + 1) % n], rad[i], seg)
    return out


def rect(w, h, r=0., seg=8, cx=0, cy=0):
    return outline([(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)], r, seg)


def lathe(profile, mat=None, parent=None, seg=160, name="tour", angle=40, axis="z"):
    v, uv = [], []
    for r, z in profile:
        for j in range(seg):
            a = 2 * math.pi * j / seg
            v.append((r * math.sin(a), -r * math.cos(a), z))
    f = grid_faces(len(profile), seg, cv=True)
    o = mesh(name, v, f, mat, parent, angle=angle)
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free()
    if axis == "x": o.rotation_euler = (0, math.pi / 2, 0)
    return o


def inset(pts, d):
    """Décale un contour fermé (antihoraire) vers l'intérieur de d."""
    P = np.asarray(pts, float); n = len(P)
    e = np.roll(P, -1, 0) - P
    e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
    nrm = np.stack([-e[:, 1], e[:, 0]], 1)
    m = nrm + np.roll(nrm, 1, 0)
    m /= np.maximum((m * nrm).sum(1, keepdims=True), .25)
    return P + m * d


def slab(pts, t, mat=None, parent=None, bev=.05, seg=3, z=0., name="plaque", both=True, angle=40):
    """Extrusion d'un contour 2D (xy) d'épaisseur t, arêtes arrondies ; base à z."""
    q = np.array(pts, float)
    area = ((q[:, 0] * np.roll(q[:, 1], -1)) - (np.roll(q[:, 0], -1) * q[:, 1])).sum()
    if area < 0: q = q[::-1]
    keep = np.linalg.norm(q - np.roll(q, 1, 0), axis=1) > 1e-5
    q = q[keep]; n = len(q)
    rings = []
    A = [math.pi / 2 * k / seg for k in range(seg + 1)]
    for a in A:
        rings.append((bev * (1 - math.sin(a)) if both else 0, z + bev * (1 - math.cos(a)) if both else z))
        if not both: break
    for a in A[::-1]:
        rings.append((bev * (1 - math.sin(a)), z + t - bev * (1 - math.cos(a))))
    v = []
    for d, zz in rings:
        p = inset(q, d) if d > 1e-6 else q
        v += [(x, y, zz) for x, y in p]
    f = grid_faces(len(rings), n, cv=True)
    f.append(tuple(range(n))[::-1]); f.append(tuple((len(rings) - 1) * n + j for j in range(n)))
    uv = [(a[0], a[1]) for a in v]
    return mesh(name, v, f, mat, parent, angle=angle, uvs=uv, wn=True)


def box(w, d, h, r=.2, mat=None, parent=None, seg=4, name="boite", loc=(0, 0, 0), rot=(0, 0, 0)):
    """Boîte aux arêtes arrondies, posée à z=0."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, profile=.5, affect="EDGES")
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me), parent)
    if mat: me.materials.append(mat.done() if isinstance(mat, Mat) else mat)
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(40))
    w_ = o.modifiers.new("wn", "WEIGHTED_NORMAL"); w_.keep_sharp = True
    return place(o, loc, rot)


def smooth_path(pts, n=120, closed=False):
    """Catmull-Rom centripète échantillonnée régulièrement."""
    P = [np.array(p, float) for p in pts]
    P = [P[-1]] + P + P[:2] if closed else [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1:i + 3]
        t = [0]
        for a, b in ((p0, p1), (p1, p2), (p2, p3)):
            t.append(t[-1] + max(np.linalg.norm(b - a), 1e-6) ** .5)
        for s in np.linspace(t[1], t[2], 40, endpoint=False):
            A1 = (t[1] - s) / (t[1] - t[0]) * p0 + (s - t[0]) / (t[1] - t[0]) * p1
            A2 = (t[2] - s) / (t[2] - t[1]) * p1 + (s - t[1]) / (t[2] - t[1]) * p2
            A3 = (t[3] - s) / (t[3] - t[2]) * p2 + (s - t[2]) / (t[3] - t[2]) * p3
            B1 = (t[2] - s) / (t[2] - t[0]) * A1 + (s - t[0]) / (t[2] - t[0]) * A2
            B2 = (t[3] - s) / (t[3] - t[1]) * A2 + (s - t[1]) / (t[3] - t[1]) * A3
            out.append((t[2] - s) / (t[2] - t[1]) * B1 + (s - t[1]) / (t[2] - t[1]) * B2)
    out.append(P[-2])
    out = np.array(out)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]
    s = np.linspace(0, L[-1], n, endpoint=not closed)
    return np.stack([np.interp(s, L, out[:, k]) for k in range(out.shape[1])], 1)


def sweep(path, section, side, mat=None, parent=None, closed=False, scale=None, name="balayage", angle=50, cap=True):
    """Balaye une section 2D fermée (a le long de side, b le long de la normale). side : vecteur ou liste."""
    P = np.asarray(path, float); n = len(P)
    T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    S = np.broadcast_to(np.asarray(side, float), (n, 3)).copy()
    S -= (S * T).sum(1, keepdims=True) * T
    S /= np.linalg.norm(S, axis=1, keepdims=True)
    N = np.cross(T, S)
    sec = np.asarray(section, float); k = len(sec)
    sc = np.ones(n) if scale is None else np.asarray(scale, float)
    v = (P[:, None] + sec[None, :, 0:1] * S[:, None] * sc[:, None, None] + sec[None, :, 1:2] * N[:, None] * sc[:, None, None]).reshape(-1, 3)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    uv = np.stack([np.repeat(L, k), np.tile(sec[:, 0], n)], 1)
    f = grid_faces(n, k, cu=closed, cv=True)
    if cap and not closed:
        f += [tuple(range(k)), tuple((n - 1) * k + j for j in range(k))[::-1]]
    o = mesh(name, v, f, mat, parent, angle=None, uvs=uv)
    fix_normals(o); o.data.set_sharp_from_angle(angle=math.radians(angle))
    return o


def circle(r, n=20):
    return [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def strap_section(w, t, n=3):
    return rect(w, t, t * .48, n)


def tube(path, r, mat=None, parent=None, closed=False, name="tube", n=16):
    P = np.asarray(path, float)
    side = np.array([0.31, .17, .93])
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    # transport parallèle pour éviter les torsions
    S = []; s = np.cross(T[0], side); s /= np.linalg.norm(s)
    for t in T:
        s = s - (s @ t) * t; s /= np.linalg.norm(s); S.append(s.copy())
    return sweep(P, circle(1, n), np.array(S), mat, parent, closed, scale=np.full(len(P), r) if np.isscalar(r) else r, name=name)


def subdiv(o, lv=2):
    m = o.modifiers.new("sub", "SUBSURF"); m.levels = m.render_levels = lv
    return o


def solidify(o, t, offset=0):
    m = o.modifiers.new("sol", "SOLIDIFY"); m.thickness = t; m.offset = offset
    return o


def displace(o, strength, size, detail=2, name="bruit"):
    tex = bpy.data.textures.new(name, "CLOUDS"); tex.noise_scale = size; tex.noise_depth = detail
    m = o.modifiers.new("disp", "DISPLACE"); m.texture = tex; m.strength = strength; m.mid_level = .5
    return o


def apply_all(o):
    """Fige les modificateurs dans le maillage."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o.modifiers.clear(); o.data = me
    return o


def stitches(path, normal=(0, 0, 1), parent=None, color=None, length=.32, gap=.16, r=.035, lift=.01, name="couture"):
    """Points de couture : petites capsules posées le long d'un chemin dense."""
    P = np.asarray(path, float); n = len(P)
    N = np.broadcast_to(np.asarray(normal, float), P.shape)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    at = lambda s: np.array([np.interp(s, L, P[:, k]) for k in range(3)])
    an = lambda s: np.array([np.interp(s, L, N[:, k]) for k in range(3)])
    V, F = [], []; k = 8
    for s0 in np.arange(gap / 2, L[-1] - length, length + gap):
        a, b = at(s0), at(s0 + length); d = b - a; l = np.linalg.norm(d)
        if l < 1e-4: continue
        d /= l; nn = an(s0 + length / 2); nn = nn - (nn @ d) * d; nn /= np.linalg.norm(nn); sd = np.cross(d, nn)
        i0 = len(V)
        for t, q in ((0, .25), (.12, .85), (.5, 1), (.88, .85), (1, .25)):
            c = a + d * l * t + nn * (lift + (q - .6) * r)
            for j in range(k):
                w = 2 * math.pi * j / k; V.append(c + r * q * (math.cos(w) * sd + math.sin(w) * nn))
        F += [tuple(i0 + x for x in f) for f in grid_faces(5, k, cv=True)]
        F += [tuple(i0 + j for j in range(k)), tuple(i0 + 4 * k + j for j in range(k))[::-1]]
    m = Mat("fil", color or C["blanc"], .6)
    o = mesh(name, V, F, m, parent, angle=None); fix_normals(o)
    return o


def project(path, direction, objs, lift=0., smooth=0):
    """Projette un chemin sur la surface (modificateurs compris) d'objets, le long de direction."""
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    T = [(BVHTree.FromObject(o, dg), o.matrix_world.copy()) for o in objs]
    d = Vector(direction).normalized(); out, nn = [], []
    for p in path:
        best = None
        for t, M in T:
            I = M.inverted(); h, n, _, dist = t.ray_cast(I @ (Vector(p) - d * 60), (I.to_3x3() @ d).normalized())
            if h is not None and (best is None or (M @ h - Vector(p)).dot(d) < best[0]): best = ((M @ h - Vector(p)).dot(d), M @ h, (M.to_3x3() @ n).normalized())
        if best: out.append(best[1] - d * lift); nn.append(best[2] if best[2].dot(d) < 0 else -best[2])
        else: out.append(Vector(p)); nn.append(-d)
    P, N = np.array(out), np.array(nn)
    for _ in range(smooth):
        P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; N[1:-1] = (N[:-2] + 2 * N[1:-1] + N[2:]) / 4
    return P, N / np.linalg.norm(N, axis=1, keepdims=True)


# ------------------------------------------------------------------ tissu simulé
def panel(poly, step, name="panneau", seed=1):
    """Maillage 2D quasi uniforme d'un polygone (Delaunay contraint). Retourne verts(x,y), faces, masque bord."""
    from mathutils.geometry import delaunay_2d_cdt
    P = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        k = max(1, round(math.dist(a, b) / step)); P += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k)]
    nb = len(P); B = np.array(P); rng = np.random.RandomState(seed)
    x0, y0 = B.min(0); x1, y1 = B.max(0); Q = []
    h = step * .866
    for r_, y in enumerate(np.arange(y0 + h / 2, y1, h)):
        for x in np.arange(x0 + (r_ % 2) * step / 2, x1, step):
            q = np.array([x, y]) + rng.uniform(-.12, .12, 2) * step
            if np.min(((B - q) ** 2).sum(1)) > (step * .55) ** 2: Q.append(q)
    V = [Vector(p) for p in P] + [Vector(q) for q in Q]
    v, e, f, *_ = delaunay_2d_cdt(V, [(i, (i + 1) % nb) for i in range(nb)], [list(range(nb))], 1, 1e-6)
    used = sorted({i for t in f for i in t}); new = {a: b for b, a in enumerate(used)}   # écarte les points hors contour
    return np.array([(v[i].x, v[i].y) for i in used]), [tuple(new[i] for i in t) for t in f], nb


def simulate(verts, faces, frames=60, pins=None, pressure=0., shrink=0., gravity=9.8, floor=True, bend=.5, stiff=15., mass=.3, key=None, colliders=(), self_col=True, dist=.02, wind=None, damp=1., rest=None):
    """Simulation cloth (coordonnées en dm). Retourne les positions finales ; cache disque selon key."""
    cache = os.path.join(HERE, "cache"); f = os.path.join(cache, "%s.npy" % key) if key else None
    if f and os.path.exists(f): return np.load(f)
    sc = bpy.context.scene
    me = bpy.data.meshes.new("sim"); me.from_pydata([tuple(v) for v in verts], [], faces); o = link(bpy.data.objects.new("sim", me))
    if pins is not None:
        g = o.vertex_groups.new(name="pin"); g.add([int(i) for i in pins], 1., "REPLACE")
    m = o.modifiers.new("cloth", "CLOTH"); c = m.settings
    c.quality = 10; c.mass = mass; c.tension_stiffness = c.compression_stiffness = stiff; c.shear_stiffness = stiff / 3; c.bending_stiffness = bend
    c.tension_damping = c.compression_damping = 5; c.air_damping = damp
    if pins is not None: c.vertex_group_mass = "pin"; c.pin_stiffness = 5
    if pressure: c.use_pressure = True; c.uniform_pressure_force = pressure
    c.shrink_min = shrink; c.shrink_max = shrink
    q = m.collision_settings; q.use_self_collision = self_col; q.self_distance_min = dist; q.distance_min = dist; q.collision_quality = 4; q.self_friction = 8
    extra = []
    if floor:
        b = bpy.data.meshes.new("solsim"); b.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
        fo = link(bpy.data.objects.new("solsim", b)); extra.append(fo)
        cm = fo.modifiers.new("c", "COLLISION"); fo.collision.thickness_outer = .01; fo.collision.cloth_friction = 25
    for co in colliders: co.modifiers.new("c", "COLLISION")
    if wind:
        e = bpy.data.objects.new("turb", None); link(e); e.field.type = "TURBULENCE"; e.field.strength = wind[0]; e.field.size = wind[1]; e.field.flow = 0; extra.append(e)
        e.field.keyframe_insert("strength", frame=int(frames * .45)); e.field.strength = 0; e.field.keyframe_insert("strength", frame=int(frames * .6))
    sc.gravity = (0, 0, -gravity); sc.frame_start = 1; sc.frame_end = frames; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    for i in range(1, frames + 1): sc.frame_set(i)
    dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg)
    P = np.empty(len(me.vertices) * 3); ev.data.vertices.foreach_get("co", P); P = P.reshape(-1, 3)
    sc.frame_set(1)
    for x in [o] + extra: bpy.data.objects.remove(x)
    if f: os.makedirs(cache, exist_ok=True); np.save(f, P)
    return P


def seg_dist(p, a, b):
    """Distance de points p (n,2) à une polyligne [a0,a1,...]."""
    p = np.asarray(p, float); d = np.full(len(p), 1e9)
    L = [np.array(a, float)] + [np.array(x, float) for x in b]
    for u, v in zip(L[:-1], L[1:]):
        w = v - u; t = np.clip(((p - u) @ w) / max(w @ w, 1e-9), 0, 1); d = np.minimum(d, np.linalg.norm(p - (u + t[:, None] * w), axis=1))
    return d


def set_attr(o, name, values):
    a = o.data.attributes.new(name, "FLOAT", "POINT"); a.data.foreach_set("value", np.asarray(values, np.float32))


# ------------------------------------------------------------------ studio
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(7); np.random.seed(7)


def setup_render(w, h, samples=256, transparent=True):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = "METAL"; p.get_devices()
    for d in p.devices: d.use = d.type == "METAL"
    c = s.cycles
    c.device = "GPU"; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .008
    c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    c.max_bounces = 10; c.diffuse_bounces = 5; c.glossy_bounces = 6; c.transmission_bounces = 10; c.transparent_max_bounces = 16
    c.sample_clamp_indirect = 6; c.caustics_reflective = c.caustics_refractive = False
    s.render.film_transparent = transparent
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.view_settings.view_transform = "Standard"; s.view_settings.look = "None"
    s.view_settings.exposure = 0; s.view_settings.gamma = 1
    s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"; s.render.image_settings.color_depth = "16"


def world(fill=.42, gloss=1.):
    """Ambiance neutre ; les reflets voient un cyclo contrasté (bandes claires/sombres)."""
    w = bpy.data.worlds.new("studio"); bpy.context.scene.world = w; w.use_nodes = True
    t = w.node_tree; t.nodes.clear()
    N = lambda k, **a: (lambda n: ([setattr(n, x, y) for x, y in a.items()], n)[1])(t.nodes.new(k))
    out = N("ShaderNodeOutputWorld"); mixn = N("ShaderNodeMixShader"); lp = N("ShaderNodeLightPath")
    b1 = N("ShaderNodeBackground"); b1.inputs[0].default_value = (1, 1, 1.01, 1); b1.inputs[1].default_value = fill
    b2 = N("ShaderNodeBackground"); b2.inputs[1].default_value = gloss
    tc = N("ShaderNodeTexCoord"); sp = N("ShaderNodeSeparateXYZ"); ramp = N("ShaderNodeValToRGB")
    t.links.new(tc.outputs["Generated"], sp.inputs[0]); t.links.new(sp.outputs[0], ramp.inputs[0])
    mr = N("ShaderNodeMapRange"); mr.inputs[1].default_value = -1; mr.inputs[2].default_value = 1
    t.links.new(sp.outputs[0], mr.inputs[0]); t.links.new(mr.outputs[0], ramp.inputs[0])
    r = ramp.color_ramp; r.interpolation = "EASE"
    for p, v in ((0., .75), (.16, .9), (.3, .30), (.44, .16), (.56, .40), (.72, .14), (.86, .55), (1., .62)):
        e = r.elements.new(p); e.color = (v, v, v * 1.02, 1)
    r.elements.remove(r.elements[0]); r.elements.remove(r.elements[-1])
    t.links.new(ramp.outputs[0], b2.inputs[0])
    t.links.new(lp.outputs["Is Glossy Ray"], mixn.inputs[0])
    t.links.new(b1.outputs[0], mixn.inputs[1]); t.links.new(b2.outputs[0], mixn.inputs[2]); t.links.new(mixn.outputs[0], out.inputs[0])


def softbox(name, target, direction, dist, w, h, level, color=(1, 1, 1), spread=180):
    """level : apport lumineux relatif sur une surface face à la source."""
    l = bpy.data.lights.new(name, "AREA"); l.shape = "RECTANGLE"; l.size = w; l.size_y = h
    l.energy = level * math.pi ** 2 * dist ** 2; l.color = color; l.spread = math.radians(spread)
    o = link(bpy.data.objects.new(name, l))
    d = Vector(direction).normalized()
    o.location = Vector(target) + d * dist
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return o


def rendered_points(limit=60000):
    dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for o in bpy.context.scene.objects:
        if o.type not in {"MESH", "CURVE"} or o.hide_render or o.get("no_fit"): continue
        e = o.evaluated_get(dg); me = e.to_mesh()
        if not me or not len(me.vertices): continue
        a = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", a); a = a.reshape(-1, 3)
        M = np.array(o.matrix_world); a = a @ M[:3, :3].T + M[:3, 3]
        pts.append(a[::max(1, len(a) // 8000)]); e.to_mesh_clear()
    return np.concatenate(pts)


def camera(az=-25, el=20, fill=.75, lens=85, target=None, width=None, dof=None, roll=0, pts=None, shift=(0, 0)):
    """Cadre automatiquement le produit (fill = part du cadre) ou vise target sur `width` cm."""
    s = bpy.context.scene
    cam = bpy.data.cameras.new("cam"); cam.lens = lens; cam.sensor_width = 36; cam.clip_end = 20000; cam.clip_start = 1
    o = link(bpy.data.objects.new("cam", cam)); s.camera = o
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    R = d.to_track_quat("Z", "Y").to_matrix() @ Matrix.Rotation(math.radians(roll), 3, "Z")
    o.rotation_euler = R.to_euler()
    tan = 18 / lens
    asp = s.render.resolution_y / s.render.resolution_x
    if target is not None:
        o.location = Vector(target) + d * (width / 2 / tan)
        if dof:
            cam.dof.use_dof = True; cam.dof.focus_distance = width / 2 / tan; cam.dof.aperture_fstop = dof
        return o
    P = pts if pts is not None else rendered_points()
    R_ = np.array(R); Q = P @ R_
    c = (Q.max(0) + Q.min(0)) / 2; D = np.ptp(Q, axis=0).max() * 3
    for _ in range(30):
        rel = Q - np.array([c[0], c[1], c[2] + D]); z = -rel[:, 2]
        x, y = rel[:, 0] / z / tan, rel[:, 1] / z / tan / asp
        hx, hy = np.ptp(x) / 2, np.ptp(y) / 2
        c[0] += (x.max() + x.min()) / 2 * D * tan; c[1] += (y.max() + y.min()) / 2 * D * tan * asp
        D *= (max(hx, hy) / fill) ** .9
    c[0] -= shift[0] * D * tan; c[1] -= shift[1] * D * tan
    o.location = R @ Vector((c[0], c[1], c[2] + D))
    return o


def studio(cam_az=0, key=.62, fill_l=.16, rim=.3, amb=.42, floor=True, key_el=42, gloss=.75):
    """Éclairage catalogue identique pour tous les produits, proportionnel à leur taille."""
    P = rendered_points(); lo, hi = P.min(0), P.max(0)
    c = (lo + hi) / 2; R = float(np.linalg.norm(hi - lo)) / 2
    world(amb, gloss)
    a = math.radians(cam_az)

    def dr(az, el):
        az, el = math.radians(az) + a, math.radians(el)
        return (math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))
    softbox("key", c, dr(-52, key_el), R * 4.2, R * 3.4, R * 3.4, key, (1, .985, .96))
    no_floor = bpy.data.collections.new("sans_sol")  # seules key + ambiance portent une ombre au sol
    for o in bpy.context.scene.objects:
        if o.type in {"MESH", "CURVE"}: no_floor.objects.link(o)
    for l in (softbox("fill", c, dr(62, 22), R * 5, R * 4, R * 4, fill_l, (.96, .98, 1)),
              softbox("rim", c, dr(150, 55), R * 4.5, R * 3, R * 1.6, rim)):
        l.light_linking.receiver_collection = no_floor
    if floor:
        m = Mat("sol", (.8, .8, .8, 1), .9).done()
        S = R * 60
        o = mesh("sol", [(-S, -S, 0), (S, -S, 0), (S, S, 0), (-S, S, 0)], [(0, 1, 2, 3)], m)
        o.location = (c[0], c[1], min(0, lo[2]) - .002 * R); o.is_shadow_catcher = True; o["no_fit"] = 1
    return c, R


def render(path, bg=BG, quality=86, tmp="/tmp", fade=False):
    """Rend, compose sur le fond uni et enregistre en WebP."""
    s = bpy.context.scene
    png = os.path.join(tmp, "r_%d.png" % os.getpid())
    s.render.filepath = png
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(png, check_existing=False); im.colorspace_settings.name = "Non-Color"
    im.alpha_mode = "STRAIGHT"
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(-1, 4)
    if bg is not None:
        al = a[:, 3:4]
        if fade:  # fond strictement uni sur les bords du cadre
            yy, xx = np.mgrid[0:h, 0:w]
            rr = (np.abs(xx / w * 2 - 1) ** 2.6 + np.abs(yy / h * 2 - 1) ** 2.6) ** (1 / 2.6)
            e = np.clip((1.0 - rr) / .42, 0, 1); e = (e * e * (3 - 2 * e)).reshape(-1, 1).astype(np.float32)
            sh = a[:, :3].max(1, keepdims=True) < .02
            al = np.where(sh, al * e * (al / (al + .05)), al)
        a[:, :3] = a[:, :3] * al + np.array(bg, np.float32) / 255 * (1 - al)
    a[:, 3] = 1
    a[:, :3] += (np.random.rand(len(a), 1).astype(np.float32) - .5) / 255 * .9
    out = bpy.data.images.new("o", w, h, alpha=False); out.colorspace_settings.name = "sRGB"
    out.pixels.foreach_set(np.clip(a, 0, 1).ravel()); out.update()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.filepath_raw = path; out.file_format = "WEBP"; out.save(filepath=path, quality=quality)
    bpy.data.images.remove(im); bpy.data.images.remove(out); os.remove(png)
    print("LIVRE", path, flush=True)
