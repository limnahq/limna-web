"""Painted 3D for Blender/Cycles: every surface paints its own light (emission), so tones stay
flat, soft-edged and controllable like gouache. Sun shadows come from the Raycast node (Blender 5.1+).
Needs only bpy, mathutils and numpy, all bundled with Blender."""
import math, os, json
import bpy, numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__)); ASSETS = os.path.join(HERE, "assets")
def lin(h):
    h = h.lstrip("#"); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
DEEP, TEAL, BONE, GOLD = lin("#1F5451"), lin("#2E6E6A"), lin("#F4F1E9"), lin("#E3C567")
def V3(*a): return np.array(a, float)
def lerp(a, b, t): return a + (b - a) * t
def clamp01(x): return np.clip(x, 0, 1)
def ease(t, a, b): x = clamp01((t - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10)
def sstep(x, a, b): x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x)
def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def vnoise(x, y, seed=0):
    """Cheap smooth 2D noise, about -1..1."""
    rng = np.random.default_rng(seed); z = 0.
    for i in range(6): k = rng.normal(0, 1, 2); z = z + np.sin(x * k[0] + y * k[1] + rng.uniform(0, 6.28))
    return z / 3.2

# ---------------------------------------------------------------- meshes
def mesh(name, V, F, mat, col=(1, 1, 1), smooth=True, t=None, rnd=None, sn=None, link=True):
    """F: list of polygons or an (n,k) array. Attributes the painter reads: col, t, rnd, sn (painted normal)."""
    V = np.asarray(V, np.float32); n = len(V); me = bpy.data.meshes.new(name)
    if isinstance(F, np.ndarray): idx = F.ravel(); st = np.arange(len(F)) * F.shape[1]
    else: idx = np.concatenate([np.asarray(f) for f in F]); st = np.cumsum([0] + [len(f) for f in F[:-1]])
    me.vertices.add(n); me.loops.add(len(idx)); me.polygons.add(len(st)); me.vertices.foreach_set("co", V.ravel())
    me.loops.foreach_set("vertex_index", idx.astype(np.int32)); me.polygons.foreach_set("loop_start", np.asarray(st, np.int32)); me.update(calc_edges=True)
    me.polygons.foreach_set("use_smooth", np.full(len(st), smooth))
    col = np.asarray(col, float); col = np.tile(col, (n, 1)) if col.ndim == 1 else col
    me.attributes.new("col", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[col, np.ones(n)].astype(np.float32).ravel())
    for nm, a in (("t", t), ("rnd", rnd)):
        if a is not None: me.attributes.new(nm, "FLOAT", "POINT").data.foreach_set("value", np.asarray(a, np.float32).ravel())
    if sn is not None: me.attributes.new("sn", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.asarray(sn, np.float32).ravel())
    me.materials.append(mat); me.update(); ob = bpy.data.objects.new(name, me)
    if link: bpy.context.scene.collection.objects.link(ob)
    return ob

def inst(me, loc, rz=0., s=1., name="i", tilt=(0, 0)):
    ob = bpy.data.objects.new(name, me.data if hasattr(me, "data") else me); bpy.context.scene.collection.objects.link(ob)
    ob.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(tilt[0], 4, "X") @ Matrix.Rotation(tilt[1], 4, "Y") @ Matrix.Diagonal((*(s if hasattr(s, "__len__") else (s, s, s)), 1)); return ob

def vnormals(V, F):
    N = np.zeros_like(V, float)
    for f in F:
        p = V[list(f)]; n = np.zeros(3)
        for i in range(1, len(f) - 1): n += np.cross(p[i] - p[0], p[i + 1] - p[0])
        N[list(f)] += n
    return unit(N)

def curve(P, k):
    """Catmull-Rom: k steps between each pair of points, so that drawn contours bend instead of breaking."""
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(len(P) - 1):
        a, b, c, d = Q[i:i + 4]
        for t in np.linspace(0, 1, k, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [P[-1]])
def loft(C, R, m=14, up=(0, 1, 0), caps=True, twist=0., fine=1):
    """Tube through centres C with radii R (n,) or (n,2) = (side, up). fine > 1 rounds the bends."""
    C = np.asarray(C, float); R = np.asarray(R, float); R = np.c_[R, R] if R.ndim == 1 else R
    if fine > 1: C = curve(C, fine); lo = R.min(0) * .8; R = np.maximum(curve(R, fine), lo)
    n = len(C)
    T = np.gradient(C, axis=0); T = unit(T); a = np.linspace(0, 2 * math.pi, m, endpoint=False) + twist; V = []
    for i in range(n):
        s = unit(np.cross(T[i], up)); u = np.cross(s, T[i]); V.append(C[i] + np.cos(a)[:, None] * s * R[i, 0] + np.sin(a)[:, None] * u * R[i, 1])
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)]
    if caps: F += [tuple(range(m))[::-1], tuple((n - 1) * m + j for j in range(m))]
    V = np.vstack(V); return V, fix_out(V, F)

def fix_out(V, F):
    c = V.mean(0); N = vnormals(V, F); return F if ((V - c) * N).sum() > 0 else [tuple(f[::-1]) for f in F]

def ball(c, r, m=20, k=12):
    r = np.broadcast_to(np.asarray(r, float), (3,)); a = np.linspace(0, 2 * math.pi, m, endpoint=False); V = [(0, 0, -1)]
    for i in range(1, k): p = -math.pi / 2 + math.pi * i / k; V += [(math.cos(p) * math.cos(b), math.cos(p) * math.sin(b), math.sin(p)) for b in a]
    V.append((0, 0, 1)); F = [(0, 1 + (j + 1) % m, 1 + j) for j in range(m)]
    F += [(1 + i * m + j, 1 + i * m + (j + 1) % m, 1 + (i + 1) * m + (j + 1) % m, 1 + (i + 1) * m + j) for i in range(k - 2) for j in range(m)]
    e = len(V) - 1; F += [(e, 1 + (k - 2) * m + j, 1 + (k - 2) * m + (j + 1) % m) for j in range(m)]; return np.array(V) * r + np.asarray(c, float), F

def lathe(P, m=32):
    """Spin a profile of (r, z) round z."""
    P = np.asarray(P, float); a = np.linspace(0, 2 * math.pi, m, endpoint=False); V = np.vstack([np.c_[np.cos(a) * r, np.sin(a) * r, np.full(m, z)] for r, z in P])
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(len(P) - 1) for j in range(m)]; F += [tuple(range(m))[::-1], tuple((len(P) - 1) * m + j for j in range(m))]; return V, F

def box(x0, y0, z0, x1, y1, z1):
    V = np.array([(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], float)
    return V, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]

def split(V, F):
    """Unshared corners, for flat faces."""
    V = np.asarray(V); idx = np.concatenate([list(f) for f in F]); o = 0; G = []
    for f in F: G.append(tuple(range(o, o + len(f)))); o += len(f)
    return V[idx], G

class Thing:
    """A drawn object: painted pieces, an ink outline (inverted hull) and ink along sharp edges."""
    def __init__(s, name, ink_mat): s.e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(s.e); s.kids = []; s.ink = ink_mat; s.name = name
    def add(s, V, F, mat, col, smooth=True, line=.006, edges=0., seed=0, parent=None):
        V = np.asarray(V, float); ob = mesh(s.name, *((V, F) if smooth else split(V, F)), mat, col, smooth); s._own(ob, parent)
        if line: s._own(mesh(s.name + "_ink", V + vnormals(V, F) * line, F, s.ink, (0, 0, 0)), parent).visible_shadow = False
        if edges: s.edges(V, F, edges, seed, parent)
        return ob
    def _own(s, ob, parent=None): ob.parent = parent or s.e; s.kids.append(ob); return ob
    def edges(s, V, F, w, seed=0, parent=None, angle=.75):
        N = {}; 
        for f in F:
            p = V[list(f)]; n = unit(np.cross(p[1] - p[0], p[2] - p[0]))
            for i in range(len(f)): k = tuple(sorted((f[i], f[(i + 1) % len(f)]))); N.setdefault(k, []).append(n)
        s.strokes([(V[a], V[b]) for (a, b), n in N.items() if len(n) == 2 and n[0] @ n[1] < angle], w, seed, parent)
    def strokes(s, segs, w, seed=0, parent=None):
        """Hand-drawn lines: tapering, a little wobble, a little overshoot."""
        rng = np.random.default_rng(seed); VV, FF, o = [], [], 0
        for a, b in segs:
            a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); n = max(4, min(14, int(L / .12))); u = np.linspace(-.012, 1.012, n); C = a + (b - a) * u[:, None] + rng.normal(0, .12 * w, (n, 3))
            r = w * (.55 + .45 * np.sin(np.linspace(.25, math.pi - .25, n))) * rng.uniform(.8, 1.15, n) * .5; d = unit(b - a); V, F = loft(C, r, 5, (0, 0, 1) if abs(d[2]) < .9 else (0, 1, 0)); VV.append(V); FF += [tuple(i + o for i in f) for f in F]; o += len(V)
        if VV: ob = s._own(mesh(s.name + "_strokes", np.vstack(VV), FF, INK_SOLID(), (0, 0, 0)), parent); ob.visible_shadow = False
    def at(s, loc, rot=(0, 0, 0), scale=1.): s.e.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[0], 4, "X") @ Matrix.Diagonal((scale, scale, scale, 1)); return s
    def show(s, on):
        for k in s.kids: k.hide_render = not bool(on)

# ---------------------------------------------------------------- materials
class Nodes:
    def __init__(s, name, tree=None):
        if tree is None: s.m = bpy.data.materials.new(name); s.t = s.m.node_tree or (setattr(s.m, "use_nodes", True) or s.m.node_tree); s.t.nodes.clear(); s.out = s.t.nodes.new("ShaderNodeOutputMaterial")
        else: s.t = tree
    def n(s, typ, props=None, **inp):
        nd = s.t.nodes.new("ShaderNode" + typ)
        for k, v in (props or {}).items(): setattr(nd, k, v)
        for k, v in inp.items(): s.set(nd.inputs[int(k[1:]) if k[0] == "i" and k[1:].isdigit() else k.replace("_", " ")], v)
        return nd
    def set(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif isinstance(v, bpy.types.Node): s.t.links.new(v.outputs[0], sock)
        elif isinstance(v, (tuple, list, np.ndarray)): v = tuple(float(x) for x in v); sock.default_value = v + (1.,) if len(v) == 3 and sock.type == "RGBA" else v
        else: sock.default_value = v
    def math(s, op, a, b=0., c=0., clamp=False): return s.n("Math", dict(operation=op, use_clamp=clamp), i0=a, i1=b, i2=c).outputs[0]
    def mul(s, *a):
        r = a[0]
        for b in a[1:]: r = s.math("MULTIPLY", r, b)
        return r
    def add(s, *a):
        r = a[0]
        for b in a[1:]: r = s.math("ADD", r, b)
        return r
    def vec(s, op, a, b=(0, 0, 0), sc=None):
        nd = s.n("VectorMath", dict(operation=op), i0=a, i1=b)
        if sc is not None: s.set(nd.inputs["Scale"], sc)
        return nd.outputs["Value"] if op in ("DOT_PRODUCT", "LENGTH", "DISTANCE") else nd.outputs[0]
    def attr(s, name, out="Fac", typ="GEOMETRY"): return s.n("Attribute", dict(attribute_name=name, attribute_type=typ)).outputs[out]
    def mixc(s, f, a, b, mode="MIX"):
        nd = s.n("Mix", dict(data_type="RGBA", blend_type=mode)); s.set(nd.inputs[0], f); s.set(nd.inputs[6], a); s.set(nd.inputs[7], b); return nd.outputs[2]
    def smooth(s, v, a, b, lo=0., hi=1.): return s.n("MapRange", dict(interpolation_type="SMOOTHSTEP"), Value=v, From_Min=a, From_Max=b, To_Min=lo, To_Max=hi).outputs[0]
    def noise(s, vec, scale, detail=2., rough=.5, dist=0.): return s.n("TexNoise", None, Vector=vec, Scale=scale, Detail=detail, Roughness=rough, Distortion=dist).outputs[0]
    def grey(s, v): return s.n("CombineColor", None, Red=v, Green=v, Blue=v).outputs[0]
    def light(s, name): return s.n("Group", dict(node_tree=stage())).outputs[name]

STAGE = dict(SunDir=("VECTOR", (.5, .6, .55)), SunCol=("RGBA", (1.25, 1.02, .72)), Sky=("RGBA", (.42, .50, .52)), Bounce=("RGBA", (.30, .26, .18)), Fog=("RGBA", (.62, .60, .48)), FogSun=("RGBA", (1.0, .82, .50)), GlowDir=("VECTOR", (.3, .9, .2)),
             FogStart=("VALUE", 8.), FogDens=("VALUE", .02), FogTop=("VALUE", .10), Time=("VALUE", 0.), Dry=("VALUE", 1.))
def stage():
    """One node group with the light of the moment. Every material reads it, stage_set() changes them all."""
    g = bpy.data.node_groups.get("Stage")
    if g: return g
    g = bpy.data.node_groups.new("Stage", "ShaderNodeTree"); N = Nodes("", g); out = g.nodes.new("NodeGroupOutput")
    for k, (typ, v) in STAGE.items():
        g.interface.new_socket(k, in_out="OUTPUT", socket_type={"VECTOR": "NodeSocketVector", "RGBA": "NodeSocketColor", "VALUE": "NodeSocketFloat"}[typ])
        nd = N.n({"VECTOR": "CombineXYZ", "RGBA": "RGB", "VALUE": "Value"}[typ]); nd.name = k; g.links.new(nd.outputs[0], out.inputs[k])
    stage_set(**{k: v for k, (_, v) in STAGE.items()}); return g
def stage_set(**kw):
    g = stage()
    for k, v in kw.items():
        nd = g.nodes[k]
        if nd.type == "COMBXYZ": [setattr(nd.inputs[i], "default_value", float(x)) for i, x in enumerate(unit(v))]
        elif nd.type == "RGB": nd.outputs[0].default_value = (*[float(x) for x in v], 1)
        else: nd.outputs[0].default_value = float(v)

def fogged(N, col, amount=1.):
    """Aerial haze, warmer towards the sun."""
    g = N.n("NewGeometry"); d = N.n("CameraData").outputs["View Distance"]; z = N.n("SeparateXYZ", None, Vector=g.outputs["Position"]).outputs[2]
    h = N.math("EXPONENT", N.mul(N.math("MAXIMUM", z, 0.), N.light("FogTop"), -1.)); dens = N.mul(N.light("FogDens"), N.add(.35, N.mul(h, .65)), amount)
    f = N.math("SUBTRACT", 1., N.math("EXPONENT", N.mul(N.math("MAXIMUM", N.math("SUBTRACT", d, N.light("FogStart")), 0.), dens, -1.)))
    look = N.vec("SCALE", g.outputs["Incoming"], sc=-1.); s = N.math("POWER", N.math("MAXIMUM", N.vec("DOT_PRODUCT", look, N.light("GlowDir")), 0.), 7.)
    return N.mixc(f, col, N.mixc(s, N.light("Fog"), N.light("FogSun")))
def emit(N, col):
    N.set(N.out.inputs[0], N.n("Emission", None, Color=col, Strength=1.)); return N.m

def sun_shadow(N, P, start=.02, soft=.035):
    """1 in sun, 0 in shade. The direction is jittered per sample for a soft brushed edge."""
    w = N.n("TexWhiteNoise", dict(noise_dimensions="3D"), Vector=N.vec("SCALE", P, sc=9173.)).outputs[1]; L = N.vec("NORMALIZE", N.vec("ADD", N.light("SunDir"), N.vec("SCALE", N.vec("SUBTRACT", w, (.5, .5, .5)), sc=soft * 2)))
    rc = N.n("Raycast", None, Position=N.vec("ADD", P, N.vec("SCALE", L, sc=start)), Direction=L, Length=140.); return N.math("SUBTRACT", 1., rc.outputs["Is Hit"])

_mats = {}
def paint(name, edge=.10, brush=.22, scale=3.2, vary=.16, sn=False, shadow=True, start=.03, rim=.35, glow=0., wear=None, stripes=None, thru=0., tones=.35, cracks=False):
    """Gouache: a shadow tone, a light tone and a small highlight tone, with brushy borders between them.
    vary = colour variation, wear = (colour, amount) chips of another paint, stripes = plank width."""
    if name in _mats: return _mats[name]
    N = Nodes(name); g = N.n("NewGeometry"); P = g.outputs["Position"]; oc = N.n("TexCoord").outputs["Object"]; base = N.attr("col", "Color")
    nrm = N.n("VectorTransform", dict(vector_type="NORMAL", convert_from="OBJECT", convert_to="WORLD"), Vector=N.attr("sn", "Vector")).outputs[0] if sn else g.outputs["Normal"]; nrm = N.vec("NORMALIZE", nrm)
    st = N.n("Mapping", None, Vector=oc, Rotation=(.4, .5, .3), Scale=(1, 1, .38)); warp = N.vec("ADD", st, N.vec("SCALE", N.n("TexNoise", None, Vector=st, Scale=scale * 1.3, Detail=2.).outputs[1], sc=.22 / scale * 3))
    dab = N.n("SeparateColor", None, Color=N.n("TexVoronoi", None, Vector=warp, Scale=scale * 2.6).outputs["Color"]).outputs[0]; soft = N.noise(st, scale, 3., .6); b = N.add(N.mul(dab, .45), N.mul(soft, .55))
    if wear: base = N.mixc(N.mul(N.smooth(N.noise(st, scale * 1.4, 5., .65), .60 - .1 * wear[1], .62 - .1 * wear[1]), wear[1] > 0), base, wear[0])
    if stripes: sx = N.n("SeparateXYZ", None, Vector=oc); u = N.math("FRACT", N.math("DIVIDE", N.add(sx.outputs[0], sx.outputs[1]), stripes)); base = N.mixc(N.mul(N.smooth(N.math("ABSOLUTE", N.math("SUBTRACT", u, .5)), .40, .47), .42), base, (.02, .015, .015))
    if cracks:                                                       # dried mud: plates, dark gaps, a pale curled rim. Attribute t says where
        w = N.vec("ADD", P, N.vec("SCALE", N.n("TexNoise", None, Vector=P, Scale=1.6, Detail=3.).outputs[1], sc=.42)); w = N.vec("MULTIPLY", w, (1, 1, 0)); where = N.attr("t")
        for sc, wd, st_ in ((1.9, .034, .92), (4.7, .040, .55)):
            v = N.n("TexVoronoi", dict(feature="DISTANCE_TO_EDGE"), Vector=w, Scale=sc).outputs[0]; cell = N.n("SeparateColor", None, Color=N.n("TexVoronoi", None, Vector=w, Scale=sc).outputs["Color"]).outputs[0]
            base = N.mixc(N.mul(where, .5, st_), base, N.mixc(1., base, N.grey(N.add(.72, N.mul(cell, .56))), "MULTIPLY")); base = N.mixc(N.mul(where, N.smooth(v, wd * 3.4, wd * 1.3), .42 * st_), base, lin("#D9BE8C")); base = N.mixc(N.mul(where, N.smooth(v, wd * 1.25, wd * .55), st_), base, lin("#2E1F14"))
    base = N.mixc(1., base, N.grey(N.add(1 - vary, N.mul(b, 2 * vary))), "MULTIPLY")
    k = N.add(N.mul(N.vec("DOT_PRODUCT", nrm, N.light("SunDir")), .5), .5, N.mul(N.math("SUBTRACT", b, .5), brush)); lit = N.smooth(k, .56 - edge, .56 + edge); hi = N.mul(N.smooth(k, .84 - edge * .5, .84 + edge * .5), tones)
    if shadow: sh = sun_shadow(N, P, start); lit, hi = N.mul(lit, sh), N.mul(hi, sh)
    up = N.add(N.mul(N.n("SeparateXYZ", None, Vector=nrm).outputs[2], .5), .5); amb = N.mixc(N.smooth(up, .15, .75), N.light("Bounce"), N.light("Sky"))
    sun = N.mixc(1., N.light("SunCol"), N.grey(N.add(lit, hi)), "MULTIPLY"); col = N.mixc(1., base, N.mixc(1., amb, sun, "ADD"), "MULTIPLY")
    if rim or thru:
        inc = g.outputs["Incoming"]; back = N.math("POWER", N.math("MAXIMUM", N.mul(N.vec("DOT_PRODUCT", inc, N.light("SunDir")), -1.), 0.), 1.5); fr = N.smooth(N.math("SUBTRACT", 1., N.math("ABSOLUTE", N.vec("DOT_PRODUCT", inc, nrm))), .55, .85)
        r = N.add(N.mul(fr, N.smooth(k, .40, .62), rim), N.mul(back, thru)); r = N.mul(r, sh) if shadow else r; col = N.mixc(1., col, N.mixc(1., N.mixc(.5, base, (1, 1, 1)) if rim > thru else base, N.mixc(1., N.light("SunCol"), N.grey(r), "MULTIPLY"), "MULTIPLY"), "ADD")
    if glow: col = N.mixc(1., col, N.mixc(1., base, N.grey(glow), "MULTIPLY"), "ADD")
    _mats[name] = emit(N, fogged(N, col)); return _mats[name]

def flat(name, strength=1., fog=True):
    """Unlit paint, for screens, glows and drawn light."""
    if name in _mats: return _mats[name]
    N = Nodes(name); v = N.n("Value"); v.name = "level"; v.outputs[0].default_value = strength; col = N.mixc(1., N.attr("col", "Color"), N.grey(v.outputs[0]), "MULTIPLY"); _mats[name] = emit(N, fogged(N, col) if fog else col); return _mats[name]

def veil(name, alpha=.5):
    """Unlit and half transparent: spray, drawn light."""
    N = Nodes(name); v = N.n("Value"); v.name = "alpha"; v.outputs[0].default_value = alpha; N.set(N.out.inputs[0], N.n("MixShader", None, Fac=N.mul(v.outputs[0], N.attr("t")), i1=N.n("BsdfTransparent"), i2=N.n("Emission", None, Color=N.attr("col", "Color")))); return N.m

INKCOL = lin("#2B2A22")
def ink(name="ink"):
    """Outline hull: only the far side of the swollen copy is drawn."""
    if name in _mats: return _mats[name]
    N = Nodes(name); e = N.n("Emission", None, Color=fogged(N, INKCOL)); N.set(N.out.inputs[0], N.n("MixShader", None, Fac=N.n("NewGeometry").outputs["Backfacing"], i1=N.n("BsdfTransparent"), i2=e)); _mats[name] = N.m; return N.m
def INK_SOLID():
    if "inks" not in _mats: N = Nodes("inks"); _mats["inks"] = emit(N, fogged(N, INKCOL))
    return _mats["inks"]

def grass_mat(name, dry, green, top=1.0, mask=None, gust=.22):
    """dry/green = (root, tip, second tip). mask(N, P) gives 0..1 green, else the Stage value Dry decides. top = grass height for shadows."""
    N = Nodes(name); g = N.n("NewGeometry"); P = g.outputs["Position"]; t, rnd = N.attr("t"), N.attr("rnd"); L = N.light("SunDir"); s3 = N.n("SeparateXYZ", None, Vector=P); flatp = N.n("CombineXYZ", None, X=s3.outputs[0], Y=s3.outputs[1], Z=0.)
    big = N.noise(flatp, .16, 2., .5); mid = N.noise(flatp, .9, 2., .5); m = N.smooth(N.add(N.mul(big, .7), N.mul(mid, .3), N.mul(N.math("SUBTRACT", rnd, .5), .20)), .40, .60)
    def ramp(c): return N.mixc(N.smooth(t, .0, .85), c[0], N.mixc(m, c[1], c[2]))
    k = mask(N, P) if mask else N.math("SUBTRACT", 1., N.light("Dry")); col = N.mixc(k, ramp(dry), ramp(green)); col = N.mixc(1., col, N.grey(N.add(.80, N.mul(rnd, .40))), "MULTIPLY")
    lift = N.math("DIVIDE", N.math("MAXIMUM", N.math("SUBTRACT", top + .15, N.attr("t")), 0.), N.math("MAXIMUM", N.n("SeparateXYZ", None, Vector=L).outputs[2], .12)); sh = sun_shadow(N, N.vec("ADD", P, N.vec("SCALE", L, sc=N.mul(lift, top))), .02, .05)
    inc = g.outputs["Incoming"]; back = N.math("POWER", N.math("MAXIMUM", N.mul(N.vec("DOT_PRODUCT", inc, L), -1.), 0.), 2.); wv = N.n("CombineXYZ", None, X=N.add(N.mul(s3.outputs[0], .35), N.mul(N.light("Time"), -.55)), Y=N.mul(s3.outputs[1], .16), Z=0.); gu = N.mul(N.smooth(N.noise(wv, 1., 2.), .52, .68), gust, t)
    sun = N.mul(sh, N.add(.30, N.mul(t, .46), N.mul(back, t, .55), gu)); lt = N.mixc(1., N.mixc(N.mul(t, .8), N.mixc(1., N.light("Bounce"), (.6, .6, .6), "MULTIPLY"), N.light("Sky")), N.mixc(1., N.light("SunCol"), N.grey(sun), "MULTIPLY"), "ADD")
    return emit(N, fogged(N, N.mixc(1., col, lt, "MULTIPLY")))

# ---------------------------------------------------------------- plants
def grass_patch(name, mat, n, size, h, w=.014, ears=0., bend=.55, seed=0, seg=4):
    """A tuft of ground: tapering bent blades, some with an ear."""
    r = np.random.default_rng(seed); xy = r.uniform(-size / 2, size / 2, (n, 2)); H = h * r.uniform(.55, 1.12, n) * (1 + .12 * vnoise(xy[:, 0] * 2, xy[:, 1] * 2, seed)); az = r.uniform(0, 6.283, n); lean = np.abs(r.normal(.10, .10, n)); bd = bend * r.uniform(.3, 1.4, n); ww = w * r.uniform(.7, 1.35, n); ear = r.random(n) < ears
    t = np.linspace(0, 1, seg + 1); ang = lean[:, None] + bd[:, None] * t ** 1.4; dt = 1 / seg; rr = np.c_[np.zeros(n), np.cumsum(np.sin(ang[:, :-1]), 1) * dt] * H[:, None]; zz = np.c_[np.zeros(n), np.cumsum(np.cos(ang[:, :-1]), 1) * dt] * H[:, None]
    out = np.c_[np.cos(az), np.sin(az)]; sa = az + math.pi / 2 + r.normal(0, .6, n); side = np.c_[np.cos(sa), np.sin(sa)]; prof = (1 - t) ** .6; prof[-1] = .04; W = ww[:, None] * prof[None]
    W[ear] = ww[ear, None] * np.interp(t, [0, .55, .74, .9, 1], [.45, .40, .5, 1.25, .15])[None]
    V = np.empty((n, seg + 1, 2, 3)); 
    for k, sg in enumerate((-.5, .5)): V[:, :, k, :2] = xy[:, None] + out[:, None] * rr[..., None] + side[:, None] * (W * sg)[..., None]; V[:, :, k, 2] = zz
    q = np.array([(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(seg)]); F = (q[None] + (np.arange(n) * (seg + 1) * 2)[:, None, None]).reshape(-1, 4)
    ob = mesh(name, V.reshape(-1, 3), F, mat, t=np.broadcast_to(t[None, :, None], (n, seg + 1, 2)).ravel(), rnd=np.repeat(r.random(n), (seg + 1) * 2), link=False); ob["rest"] = 0; return ob, dict(V=V, zz=zz, phase=xy @ (.9, .4) + r.uniform(-.5, .5, n), H=H, t=t)
def sway(patch, time, amp=.05):
    ob, d = patch; s = np.sin(time * 2.1 - d["phase"] * 1.7)[:, None] * .6 + np.sin(time * 3.7 + d["phase"] * 2.9)[:, None] * .3; V = d["V"].copy(); k = (d["zz"] / .6) ** 1.6 * amp; V[..., 0] += (s * k)[..., None]; V[..., 1] += (s * k * .4)[..., None]; ob.data.vertices.foreach_set("co", V.astype(np.float32).ravel()); ob.data.update()

LEAF = np.array([(0, 0), (.28, .28), (.22, .68), (0, 1), (-.22, .68), (-.28, .28)])
def leaves(P, N, size, rng, up=.25, flat_=.55):
    """Leaf cards at P facing roughly N. Returns verts, faces, painted normals, random."""
    n = len(P); d = unit(N * flat_ + rng.normal(0, .55, (n, 3)) + V3(0, 0, up)); a = unit(np.cross(d, rng.normal(0, 1, (n, 3)))); b = np.cross(d, a); s = size * rng.uniform(.65, 1.35, n)
    V = P[:, None] + (a[:, None] * LEAF[None, :, :1] + b[:, None] * (LEAF[None, :, 1:] - .5)) * s[:, None, None]; F = np.arange(n * 6).reshape(n, 6); return V.reshape(-1, 3), F, np.repeat(N, 6, 0), np.repeat(rng.random(n), 6)

def crown(name, blobs, mat, dens, size, col, col2, seed=0, centre=None, link=True):
    """Foliage: leaf cards over a cluster of blobs, painted with the round normals of the mass."""
    rng = np.random.default_rng(seed); Ps, Ns = [], []; C = np.array([b[:3] for b in blobs], float); centre = C.mean(0) if centre is None else np.asarray(centre)
    for x, y, z, r in blobs:
        n = int(dens * r * r); d = unit(rng.normal(0, 1, (n, 3))); p = V3(x, y, z) + d * r * rng.uniform(.80, 1.06, (n, 1)) * (1, 1, .86); keep = np.ones(n, bool)
        for x2, y2, z2, r2 in blobs:
            if (x2, y2, z2) != (x, y, z): keep &= np.linalg.norm(p - (x2, y2, z2), axis=1) > r2 * .72
        Ps.append(p[keep]); Ns.append(unit(d[keep] * .75 + unit(p[keep] - centre) * .55))
    P, Nn = np.vstack(Ps), np.vstack(Ns); V, F, sn, rnd = leaves(P, Nn, size, rng); m = clamp01(.5 + .5 * vnoise(P[:, 0] * 1.1, P[:, 2] * 1.4 + P[:, 1], seed) + rng.normal(0, .18, len(P))); c = np.repeat(col[None] * (1 - m[:, None]) + col2[None] * m[:, None], 6, 0) * (.82 + .36 * rnd[:, None]); return mesh(name, V, F, mat, c, True, rnd=rnd, sn=sn, link=link)

def spruce(name, h, r, mat, col, seed=0, link=True):
    rng = np.random.default_rng(seed); n = int(150 * h); u = rng.uniform(.04, 1, n) ** .8; lay = np.floor(u * h * 1.5) / (h * 1.5); fr = (u - lay) * h * 1.5; a = rng.uniform(0, 6.283, n); rad = r * (1 - lay * .97) * (1.0 - .62 * fr) * rng.uniform(.55, 1.05, n); P = np.c_[np.cos(a) * rad, np.sin(a) * rad, h * (.06 + .94 * u) - rad * .30]
    N = unit(np.c_[np.cos(a), np.sin(a), np.full(n, .45)]); d = unit(np.c_[np.cos(a), np.sin(a), np.full(n, -.55)] + rng.normal(0, .25, (n, 3))); s = unit(np.cross(d, N)); sz = (.10 + .16 * r * (1 - lay)) * rng.uniform(.8, 1.7, n) * (h / 7) ** .4
    V = P[:, None] + (s[:, None] * LEAF[None, :, :1] * 1.3 + d[:, None] * (LEAF[None, :, 1:] - .4) * 2.1) * sz[:, None, None]; F = np.arange(n * 6).reshape(n, 6); c = np.repeat(col[None] * rng.uniform(.75, 1.25, (n, 1)), 6, 0)
    core, cf = lathe([(r * .55, h * .08), (r * .25, h * .6), (.01, h * .97)], 9); return mesh(name, np.vstack([V.reshape(-1, 3), core]), [tuple(f) for f in F] + [tuple(i + n * 6 for i in f) for f in cf], mat, np.vstack([c, np.tile(col * .6, (len(core), 1))]), True, sn=np.vstack([np.repeat(N, 6, 0), unit(core * (1, 1, 0) + 1e-6)]), link=link)

def limb(p0, p1, r0, r1, rng, n=8, bow=.08):
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float); u = np.linspace(0, 1, n)[:, None]; L = np.linalg.norm(p1 - p0); k = rng.normal(0, bow * L, 3); C = p0 + (p1 - p0) * u + np.sin(u * math.pi) * k + rng.normal(0, .012 * L, (n, 3)) * (u > 0) * (u < 1); return loft(C, np.linspace(r0, r1, n) * rng.uniform(.93, 1.07, n), 9, (.3, 1, .1))
