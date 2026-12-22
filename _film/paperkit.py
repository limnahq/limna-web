"""Paper for Blender: fibre textures, torn sheets with real thickness, paper materials.
Needs only bpy, mathutils and numpy, all bundled with Blender."""
import math, os
import bpy, numpy as np
from mathutils import Vector, Matrix
from mathutils.geometry import delaunay_2d_cdt

HERE = os.path.dirname(os.path.abspath(__file__))
TILE = 8.0                      # one texture tile covers 8 x 8 units (1 unit is about 3 cm of diorama)

# ---------------------------------------------------------------- colour
def lin(h):
    h = h.lstrip("#")
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

DEEP, TEAL, BONE, GOLD = lin("#1F5451"), lin("#2E6E6A"), lin("#F4F1E9"), lin("#E3C567")
STRAW, OCHRE, REDOCHRE = lin("#D8C295"), lin("#B78A50"), lin("#93452F")
def mix(a, b, t):
    t = np.asarray(t, float)
    return a * (1 - t[..., None]) + b * t[..., None] if t.ndim else a * (1 - t) + b * t

# ---------------------------------------------------------------- easing
def clamp01(x): return np.clip(x, 0, 1)
def ease(t, a, b):
    x = clamp01((t - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10)
def settle(t, a, b, over=.06):
    """Eased move with a small paper-like overshoot that settles."""
    x = float(clamp01((t - a) / (b - a)))
    e = 1 - (1 - x) ** 3
    return e + over * math.sin(x * math.pi * 2) * (1 - x) * 1.6
def lerp(a, b, t): return a + (b - a) * t
def sstep(x, a, b):
    x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x)

# ---------------------------------------------------------------- textures (numpy only, tileable)
def _spectral(n, rng, lo, hi, beta):
    f = np.fft.rfft2(rng.standard_normal((n, n)).astype(np.float32))
    fy, fx = np.fft.fftfreq(n)[:, None] * n, np.fft.rfftfreq(n)[None] * n
    r = np.hypot(fy, fx)
    a = np.where(r > 0, 1 / np.maximum(r, 1) ** beta, 0) * np.exp(-(r / hi) ** 2) * (1 - np.exp(-(r / lo) ** 2))
    out = np.fft.irfft2(f * a, s=(n, n)).astype(np.float32)
    return out / out.std()

def _blur(im, s):
    n = im.shape[0]
    fy, fx = np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]
    return np.fft.irfft2(np.fft.rfft2(im) * np.exp(-2 * (math.pi * s) ** 2 * (fx * fx + fy * fy)), s=im.shape).astype(np.float32)

def _fibres(n, rng, count, lo, hi, curl):
    """Thin curved cotton fibres splatted on a torus."""
    im = np.zeros(n * n, np.float32)
    for part in np.array_split(np.arange(count), max(1, count // 4000)):
        m = len(part); L = rng.uniform(lo, hi, m) ** 1.0; k = int(hi)
        th = rng.uniform(0, 2 * math.pi, m)[:, None] + np.cumsum(rng.normal(0, curl, (m, k)), 1) + np.linspace(-1, 1, k)[None] * rng.normal(0, .7, (m, 1))
        x = rng.uniform(0, n, (m, 1)) + np.cumsum(np.cos(th), 1); y = rng.uniform(0, n, (m, 1)) + np.cumsum(np.sin(th), 1)
        s = np.arange(k)[None] / L[:, None]
        w = np.where(s < 1, np.sin(np.clip(s, 0, 1) * math.pi) ** .5, 0) * rng.uniform(.3, 1, (m, 1))
        xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - xi, y - yi
        for dx, dy, ww in ((0, 0, (1-fx)*(1-fy)), (1, 0, fx*(1-fy)), (0, 1, (1-fx)*fy), (1, 1, fx*fy)):
            np.add.at(im, (((yi + dy) % n) * n + (xi + dx) % n).ravel(), (w * ww).ravel().astype(np.float32))
    return im.reshape(n, n)

def textures(n=4096):
    """R = height, G = tone, B = soft mottling."""
    cache = os.path.join(HERE, "cache"); os.makedirs(cache, exist_ok=True)
    path = os.path.join(cache, f"paper_{n}.npy")
    if os.path.exists(path): return np.load(path)
    rng = np.random.default_rng(7); q = n / 4096
    tooth = _spectral(n, rng, 60, 900 * q, .55)
    felt = _spectral(n, rng, 14, 170, .9)
    cloud = _spectral(n, rng, 2, 30, 1.2)
    fine = _blur(np.minimum(_fibres(n, rng, int(52000 * q), 60 * q, 260 * q, .05), 2), 1.1)
    fat = _blur(np.minimum(_fibres(n, rng, int(7000 * q), 120 * q, 520 * q, .035), 1.5), 2.2)
    h = .10 * tooth + .26 * felt + 1.15 * fine / fine.std() * .22 + .30 * fat / fat.std()
    h = (h - h.mean()) / h.std()
    flecks = _blur(np.minimum(_fibres(n, rng, int(1500 * q), 60 * q, 300 * q, .06), 1), 1.0)
    tone = .35 * h + .30 * tooth - 1.6 * flecks / flecks.std() * .5
    tone = (tone - tone.mean()) / tone.std()
    out = np.stack([np.clip(.5 + h * .13, 0, 1), np.clip(.5 + tone * .12, 0, 1), np.clip(.5 + cloud * .16, 0, 1)], -1).astype(np.float32)
    np.save(path, out); return out

def image_from(name, arr):
    if name in bpy.data.images: return bpy.data.images[name]
    h, w = arr.shape[:2]
    im = bpy.data.images.new(name, w, h, float_buffer=False, is_data=True)
    px = np.ones((h, w, 4), np.float32); px[..., :3] = arr[..., :3] if arr.ndim == 3 else arr[..., None]
    im.pixels.foreach_set(px.ravel()); im.pack(); return im

def load_mask(path):
    im = bpy.data.images.load(path, check_existing=True); im.colorspace_settings.name = "Non-Color"
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a)
    return im, a.reshape(im.size[1], im.size[0], 4)[..., 0]          # row 0 is the bottom

# ---------------------------------------------------------------- outlines
def noise1(n, seed, beta=1.0, lo=1, hi=None):
    rng = np.random.default_rng(seed); k = np.arange(n // 2 + 1)
    a = np.where((k >= lo) & (k <= (hi or n)), 1 / np.maximum(k, 1) ** beta, 0)
    y = np.fft.irfft(a * np.exp(2j * math.pi * rng.random(len(k))), n); return y / (y.std() + 1e-9)

def resample(p, step, closed=True):
    p = np.asarray(p, float); q = np.vstack([p, p[:1]]) if closed else p
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    n = max(6, int(round(s[-1] / step))); u = np.linspace(0, s[-1], n, endpoint=not closed)
    return np.c_[np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1])]

def smooth(p, k=14, closed=True):
    """Catmull-Rom through the points."""
    p = np.asarray(p, float); n = len(p); out = []
    for i in range(n if closed else n - 1):
        a, b, c, d = (p[(i + j) % n] if closed else p[min(max(i + j, 0), n - 1)] for j in (-1, 0, 1, 2))
        t = np.linspace(0, 1, k, endpoint=False)[:, None]
        out.append(.5 * (2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3))
    if not closed: out.append(p[-1:])
    return np.vstack(out)

def _normals2(p):
    t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
    return np.c_[t[:, 1], -t[:, 0]]

def tear(p, amp=.035, seed=0, step=.03):
    """Hand-torn: slow drift plus fibrous nibbles."""
    p = resample(p, step); n = len(p); L = n * step
    d = .75 * noise1(n, seed, .9, 2, max(4, int(L * 1.6))) + .26 * noise1(n, seed + 1, .5, int(L * 1.5) + 1, int(L * 10) + 3)
    return p + _normals2(p) * (d * amp)[:, None]

def cut(p, amp=.006, seed=0, step=.05):
    """Cut with scissors by hand: nearly straight."""
    p = resample(p, step); n = len(p)
    return p + _normals2(p) * (noise1(n, seed, 1.0, 2, max(5, int(n * step * 2))) * amp)[:, None]

def rect(x0, y0, x1, y1): return np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float)
def disc(r, n=96, cx=0, cy=0):
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); return np.c_[cx + r * np.cos(a), cy + r * np.sin(a)]

def seg_dist(pts, loops):
    a = np.vstack(loops); b = np.vstack([np.roll(l, -1, 0) for l in loops]); d = b - a; dd = (d * d).sum(1) + 1e-12
    out = np.empty(len(pts))
    for i in range(0, len(pts), 1500):
        q = pts[i:i + 1500, None] - a[None]
        t = np.clip((q * d).sum(2) / dd, 0, 1)
        out[i:i + 1500] = np.sqrt(((q - t[..., None] * d) ** 2).sum(2).min(1))
    return out

def inside(pts, loops):
    a = np.vstack(loops); b = np.vstack([np.roll(l, -1, 0) for l in loops]); out = np.empty(len(pts), bool)
    for i in range(0, len(pts), 1500):
        x, y = pts[i:i + 1500, 0][:, None], pts[i:i + 1500, 1][:, None]
        c = (a[:, 1] > y) != (b[:, 1] > y)
        xs = a[:, 0] + (y - a[:, 1]) * (b[:, 0] - a[:, 0]) / np.where(b[:, 1] == a[:, 1], 1e-12, b[:, 1] - a[:, 1])
        out[i:i + 1500] = ((c & (x < xs)).sum(1) % 2) == 1
    return out

def clip_half(poly, q, n):
    """Keep the side of polygon where (p-q).n <= 0."""
    s = (poly - q) @ n; out = []
    for i in range(len(poly)):
        j = (i + 1) % len(poly)
        if s[i] <= 0: out.append(poly[i])
        if (s[i] <= 0) != (s[j] <= 0): out.append(poly[i] + (poly[j] - poly[i]) * s[i] / (s[i] - s[j]))
    return np.array(out) if len(out) > 2 else None

def shards(poly, n, seed, gap=.0, relax=2):
    """Voronoi pieces of an outline, for dried and cracked sheets."""
    rng = np.random.default_rng(seed); lo, hi = poly.min(0), poly.max(0); P = []
    while len(P) < n:
        q = rng.uniform(lo, hi, (n * 3, 2)); P += list(q[inside(q, [poly])])
    P = np.array(P[:n])
    for it in range(relax + 1):
        cells = []
        for i in range(n):
            c = poly
            for j in np.argsort(((P - P[i]) ** 2).sum(1))[1:16]:
                d = P[j] - P[i]; L = np.linalg.norm(d)
                c = clip_half(c, (P[i] + P[j]) / 2 - d / L * gap, d / L)
                if c is None: break
            cells.append(c)
        if it < relax: P = np.array([P[i] if c is None else P[i] * .4 + c.mean(0) * .6 for i, c in enumerate(cells)])
    return [c for c in cells if c is not None]

# ---------------------------------------------------------------- sheets
class Paper:
    """A sheet (or several) with thickness. rest = flat 2D coordinates; put() bends it in 3D."""
    def __init__(s, name, parts, mat, th=.035, res=.14, col=BONE, torn=.0, seed=0, grid=None, taper=.05, uv=None, collection=None):
        rng = np.random.default_rng(seed + 991)
        V, F, B, part, edge = [], [], [], [], []; base = 0
        parts = [p if isinstance(p, (list, tuple)) else [p] for p in parts]
        for k, loops in enumerate(parts):
            loops = [np.asarray(l, float) for l in loops]
            lo, hi = loops[0].min(0), loops[0].max(0)
            if grid:                                              # rows that follow the pleats
                ang, ds, dt = grid; c, si = math.cos(ang), math.sin(ang); R = np.array([[c, si], [-si, c]])
                r = np.abs(np.vstack([lo, hi])).max() * 1.5
                a, b = np.arange(-round(r / dt), round(r / dt) + 1) * dt, np.arange(-round(r / ds), round(r / ds) + 1) * ds
                G = np.stack(np.meshgrid(a, b), -1).reshape(-1, 2) @ R
                G = G[((G > lo) & (G < hi)).all(1)]; r0 = min(ds, dt)
            else:
                xs, ys = np.arange(lo[0] + res / 2, hi[0], res), np.arange(lo[1] + res / 2, hi[1], res * .866)
                G = np.stack(np.meshgrid(xs, ys), -1); G[1::2, :, 0] += res / 2; G = G.reshape(-1, 2)
                if len(G): G = G + rng.uniform(-.12, .12, G.shape) * res
                r0 = res
            if len(G): G = G[inside(G, loops)]
            if len(G): G = G[seg_dist(G, loops) > r0 * .42]
            P = np.vstack(loops + ([G] if len(G) else [])); E = []; o = 0
            for l in loops: E += [(o + i, o + (i + 1) % len(l)) for i in range(len(l))]; o += len(l)
            v, _, f, *_ = delaunay_2d_cdt([Vector(p) for p in P], E, [], 0, 1e-6, False)
            v = np.array([tuple(p) for p in v]); f = np.array([t for t in f if len(t) == 3], int)
            f = f[inside(v[f].mean(1), loops)]
            a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
            ar = (b[:, 0]-a[:, 0])*(c[:, 1]-a[:, 1]) - (b[:, 1]-a[:, 1])*(c[:, 0]-a[:, 0])
            f[ar < 0] = f[ar < 0][:, ::-1]; f = f[np.abs(ar) > 1e-10]
            used = np.unique(f); m = np.full(len(v), -1); m[used] = np.arange(len(used)); v, f = v[used], m[f]
            e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); key = e[:, 0] * len(v) + e[:, 1]
            B.append(e[~np.isin(key, e[:, 1] * len(v) + e[:, 0])] + base)
            V.append(v); F.append(f + base); part.append(np.full(len(v), k)); edge.append(seg_dist(v, loops)); base += len(v)
        s.rest, s.tri, s.part, s.edge = np.vstack(V), np.vstack(F), np.concatenate(part), np.concatenate(edge)
        s.n = len(s.rest); s.nparts = len(parts)
        s.centre = np.array([s.rest[s.part == k].mean(0) for k in range(s.nparts)])
        B = np.vstack(B); n = s.n
        s.prof = th / 2 * (.35 + .65 * sstep(s.edge, 0, taper)) * (1 + (.18 * rng.standard_normal(n) if torn else 0))
        faces = np.vstack([np.c_[s.tri, s.tri[:, :1]]]) ; m = len(s.tri)
        loops_ = np.concatenate([s.tri.ravel(), (s.tri[:, ::-1] + n).ravel(), np.c_[B[:, 1], B[:, 0], B[:, 0] + n, B[:, 1] + n].ravel()])
        starts = np.concatenate([np.arange(2 * m) * 3, 6 * m + np.arange(len(B)) * 4])
        me = bpy.data.meshes.new(name); me.vertices.add(2 * n); me.loops.add(len(loops_)); me.polygons.add(len(starts))
        me.loops.foreach_set("vertex_index", loops_.astype(np.int32)); me.polygons.foreach_set("loop_start", starts.astype(np.int32))
        me.update(calc_edges=True)
        sh = np.zeros(len(starts), bool); sh[2 * m:] = True
        me.attributes.new("sharp_face", "BOOLEAN", "FACE").data.foreach_set("value", sh)
        rs = np.random.default_rng(seed + 5)
        off = rs.uniform(0, TILE, 2) if uv is None else np.asarray(uv, float); a = 0 if uv is not None else rs.uniform(0, 6.28)
        puv = s.rest @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]]) + off
        s.me = me; s.zero = np.zeros(n)
        s.attr("puv", np.c_[puv, np.zeros(n)], "FLOAT_VECTOR", "vector")
        s.attr("edge", s.edge / torn if torn else np.full(n, 9.))
        s.attr("crease", s.zero); s.ob = bpy.data.objects.new(name, me); (collection or bpy.context.scene.collection).objects.link(s.ob)
        me.materials.append(mat); s.colour(col); s.put(np.c_[s.rest, s.zero])
    def attr(s, name, val, typ="FLOAT", key="value"):
        a = s.me.attributes.get(name) or s.me.attributes.new(name, typ, "POINT")
        v = np.asarray(val, np.float32); a.data.foreach_set(key, np.concatenate([v, v]).ravel())
    def colour(s, c):
        c = np.asarray(c, float); c = np.tile(c, (s.n, 1)) if c.ndim == 1 else c
        s.attr("col", np.c_[c, np.ones(s.n)], "FLOAT_COLOR", "color")
    def crease(s, lines, w=.022):
        """lines: list of ((x,y),(x,y)) folds that show as worn, lighter paper."""
        d = np.min([seg_dist(s.rest, [np.array(l, float)]) for l in lines], 0); s.attr("crease", np.exp(-(d / w) ** 2))
    def put(s, P):
        P = np.asarray(P, float); a, b, c = P[s.tri[:, 0]], P[s.tri[:, 1]], P[s.tri[:, 2]]; fn = np.cross(b - a, c - a)
        N = np.zeros_like(P)
        for i in range(3):
            for k in range(3): N[:, k] += np.bincount(s.tri[:, i], fn[:, k], s.n)
        N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; o = N * s.prof[:, None]
        s.me.vertices.foreach_set("co", np.vstack([P + o, P - o]).astype(np.float32).ravel()); s.me.update(); s.P = P
        return s
    def place(s, origin, u, v, bend=None):
        """Stand the flat sheet in space: origin + x*u + y*v (+ bend along the normal)."""
        u, v = np.asarray(u, float), np.asarray(v, float); w = np.cross(u, v)
        P = np.asarray(origin, float) + s.rest[:, :1] * u + s.rest[:, 1:] * v
        return s.put(P + (bend[:, None] * w if bend is not None else 0))
    def show(s, on=True): s.ob.hide_render = not bool(on); return s

def curl(P, q, n, R, up=1):
    """Roll everything beyond the line through q (outward direction n) onto a cylinder of radius R."""
    n = np.asarray(n, float); n = n / np.linalg.norm(n); e = np.maximum((P[:, :2] - np.asarray(q)) @ n, 0)
    P = P.copy(); P[:, :2] += n[None] * (R * np.sin(np.minimum(e / R, 4.2)) - e)[:, None]; P[:, 2] += up * R * (1 - np.cos(np.minimum(e / R, 4.2)))
    return P

def cockle(xy, seed, amp=.02, scale=2.5):
    """Slow undulation of handmade paper."""
    rng = np.random.default_rng(seed); z = np.zeros(len(xy))
    for i in range(7):
        k = rng.normal(0, 1, 2) / scale * 1.9; z += np.sin(xy @ k * 2 + rng.uniform(0, 6.28)) / 7 ** .5
    return z * amp

def tube(name, pts, r, mat, collection=None):
    """A thread through points."""
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.use_fill_caps = True
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    sp.points.foreach_set("co", np.c_[np.asarray(pts, float), np.ones(len(pts))].astype(np.float32).ravel())
    cu.materials.append(mat); ob = bpy.data.objects.new(name, cu); (collection or bpy.context.scene.collection).objects.link(ob); return ob
def tube_set(ob, pts):
    ob.data.splines[0].points.foreach_set("co", np.c_[np.asarray(pts, float), np.ones(len(pts))].astype(np.float32).ravel()); ob.data.update_tag()

class Blades:
    """Many small folded leaves or straws in one mesh. grow 0..1 per plant, bend in radians."""
    def __init__(s, name, roots, mat, h=.4, w=.09, leaves=2, seed=0, rows=6, col=TEAL, pointed=1.0):
        rng = np.random.default_rng(seed); s.roots = np.repeat(np.asarray(roots, float), leaves, 0); n = len(s.roots); s.leaves = leaves; s.rows = rows
        s.h = h * rng.uniform(.75, 1.2, n); s.w = w * rng.uniform(.8, 1.2, n); s.rnd = rng.uniform(-1, 1, (n, 4))
        s.az = np.tile(np.arange(leaves) * 2 * math.pi / leaves, n // leaves) + np.repeat(rng.uniform(-.5, .5, n // leaves), leaves) + rng.normal(0, .25, n)
        t = np.linspace(0, 1, rows); s.t = t; s.prof = np.maximum(np.sin(np.clip(t * .93 + .07, 0, 1) * math.pi) ** .8 if pointed else np.ones(rows), .03)
        s.nv = rows * 3; q = []
        for r in range(rows - 1):
            for c in range(2): q.append((r * 3 + c, r * 3 + c + 1, r * 3 + c + 4, r * 3 + c + 3))
        faces = (np.array(q)[None] + np.arange(n)[:, None, None] * s.nv).reshape(-1, 4)
        me = bpy.data.meshes.new(name); me.vertices.add(n * s.nv); me.loops.add(faces.size); me.polygons.add(len(faces))
        me.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel()); me.polygons.foreach_set("loop_start", np.arange(len(faces)).astype(np.int32) * 4); me.update(calc_edges=True)
        me.materials.append(mat); s.me = me; s.n = n; s.ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(s.ob)
        for nm, typ in (("puv", "FLOAT_VECTOR"), ("col", "FLOAT_COLOR"), ("edge", "FLOAT"), ("crease", "FLOAT")): me.attributes.new(nm, typ, "POINT")
        me.attributes["edge"].data.foreach_set("value", np.full(n * s.nv, 9, np.float32))
        uv = np.zeros((n, rows, 3, 3), np.float32); uv[..., 0] = rng.uniform(0, 8, n)[:, None, None] + np.array([-.5, 0, .5]) * w; uv[..., 1] = rng.uniform(0, 8, n)[:, None, None] + t[None, :, None] * h
        me.attributes["puv"].data.foreach_set("vector", uv.ravel()); s.colour(col)
    def colour(s, c):
        c = np.asarray(c, float); c = np.tile(c, (s.n, 1)) if c.ndim == 1 else c
        c = c * (1 + .10 * s.rnd[:, 3:4]); a = np.ones((s.n, s.nv, 4), np.float32); a[..., :3] = c[:, None]; s.me.attributes["col"].data.foreach_set("color", a.ravel())
    def put(s, grow, bend=.6, fold=.5, lift=0.):
        """bend: total curvature outward; fold: how closed the leaf is along its rib."""
        g = np.repeat(np.broadcast_to(np.asarray(grow, float), (s.n // s.leaves,)), s.leaves); g = np.maximum(g, 1e-3)
        bend = np.repeat(np.broadcast_to(np.asarray(bend, float), (s.n // s.leaves,)), s.leaves) * (1 + .3 * s.rnd[:, 0]) + .15 * s.rnd[:, 1]
        L = s.h * g; dt = 1 / (s.rows - 1); a0 = .12 + .1 * s.rnd[:, 2]
        ang = a0[:, None] + bend[:, None] * s.t[None] ** 1.2; r = np.cumsum(np.sin(ang), 1) * dt * L[:, None]; z = np.cumsum(np.cos(ang), 1) * dt * L[:, None]
        r -= r[:, :1]; z -= z[:, :1]; out = np.c_[np.cos(s.az), np.sin(s.az)]; side = np.c_[-out[:, 1], out[:, 0]]
        W = (s.w * np.minimum(g * 1.6, 1))[:, None] * s.prof[None] / 2; P = np.empty((s.n, s.rows, 3, 3))
        nr, nz = -np.cos(ang), np.sin(ang)                       # leaf normal in the r-z plane
        for k, sg in enumerate((-1, 0, 1)):
            f = abs(sg) * W * math.sin(fold); rr = r - nr * f * 1; zz = z + nz * f
            P[:, :, k, :2] = s.roots[:, None, :2] + out[:, None] * rr[..., None] + side[:, None] * (sg * W * math.cos(fold))[..., None]
            P[:, :, k, 2] = s.roots[:, None, 2] + zz + lift
        s.me.vertices.foreach_set("co", P.astype(np.float32).ravel()); s.me.update(); return s

# ---------------------------------------------------------------- materials
class Nodes:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.t.nodes.new("ShaderNodeOutputMaterial")
    def n(s, typ, props=None, **inp):
        nd = s.t.nodes.new("ShaderNode" + typ)
        for k, v in (props or {}).items(): setattr(nd, k, v)
        for k, v in inp.items():
            key = int(k[1:]) if k[0] == "i" and k[1:].isdigit() else k.replace("_", " "); s.set(nd.inputs[key], v)
        return nd
    def set(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif isinstance(v, bpy.types.Node): s.t.links.new(v.outputs[0], sock)
        elif isinstance(v, (tuple, list, np.ndarray)): v = tuple(float(x) for x in v); sock.default_value = v + (1.,) if len(v) == 3 and sock.type == "RGBA" else v
        else: sock.default_value = v
    def math(s, op, a, b=0., c=0., clamp=False): return s.n("Math", dict(operation=op, use_clamp=clamp), i0=a, i1=b, i2=c).outputs[0]
    def attr(s, name, out="Fac"): return s.n("Attribute", dict(attribute_name=name)).outputs[out]
    def mixc(s, f, a, b, mode="MIX"):
        nd = s.n("Mix", dict(data_type="RGBA", blend_type=mode)); s.set(nd.inputs[0], f); s.set(nd.inputs[6], a); s.set(nd.inputs[7], b); return nd.outputs[2]
    def smooth(s, v, a, b, lo=0., hi=1.):
        return s.n("MapRange", dict(interpolation_type="SMOOTHSTEP"), Value=v, From_Min=a, From_Max=b, To_Min=lo, To_Max=hi).outputs[0]

def _fibre_tex(N):
    im = image_from("paper_tex", textures()); uv = N.attr("puv", "Vector")
    def tex(scale, rot=0., loc=(0, 0, 0)):
        mp = N.n("Mapping", None, Vector=uv, Location=loc, Rotation=(0, 0, rot), Scale=(scale / TILE,) * 3)
        t = N.n("TexImage", dict(image=im, interpolation="Cubic"), Vector=mp); return N.n("SeparateColor", None, Color=t.outputs[0])
    return tex(1.0), tex(.31, 1.1, (.37, .71, 0))

def paper_mat(name, translucency=.14, bump=.010, tone=.13, ink=None, core=BONE, fuzz=.07):
    """Handmade cotton paper. Colour comes from the sheet's 'col' attribute.
    ink: list of dicts(image, x, y, w, h, value node name) pressed into this sheet."""
    N = Nodes(name); A, Bg = _fibre_tex(N); col = N.attr("col", "Color"); h, tn, mo = A.outputs[0], A.outputs[1], Bg.outputs[2]
    # torn rim: the undyed core shows where fibres pulled apart
    e = N.math("ADD", N.attr("edge"), N.math("MULTIPLY", N.math("SUBTRACT", h, .5), 1.9)); rim = N.smooth(e, .55, .95, 1, 0)
    col = N.mixc(N.math("MULTIPLY", rim, .86), col, core)
    col = N.mixc(N.math("MULTIPLY", N.attr("crease"), N.math("ADD", .06, N.math("MULTIPLY", h, .42))), col, core)
    v = N.math("ADD", 1 - tone, N.math("MULTIPLY", N.math("ADD", N.math("MULTIPLY", tn, .62), N.math("MULTIPLY", mo, .38)), 2 * tone))
    height = N.math("ADD", N.math("MULTIPLY", h, 1.), N.math("MULTIPLY", Bg.outputs[0], .30))
    if ink:
        sep = N.n("SeparateXYZ", None, Vector=N.attr("puv", "Vector")); tot = None
        for k in ink:
            c = N.n("CombineXYZ", None, X=N.math("DIVIDE", N.math("SUBTRACT", sep.outputs[0], k["x"]), k["w"]), Y=N.math("DIVIDE", N.math("SUBTRACT", sep.outputs[1], k["y"]), k["h"]))
            t = N.n("TexImage", dict(image=k["image"], interpolation="Cubic", extension="CLIP"), Vector=c)
            val = N.n("Value"); val.name = "press_" + k["key"]; val.outputs[0].default_value = 0
            q = N.math("MULTIPLY", t.outputs[0], val.outputs[0]); tot = q if tot is None else N.math("MAXIMUM", tot, q)
        worn = N.math("MULTIPLY", tot, N.smooth(N.math("ADD", h, N.math("MULTIPLY", tn, .25)), .22, .46, .72, .97))   # ink misses a few fibres
        col = N.mixc(worn, col, N.n("RGB").outputs[0]); inkrgb = [n for n in N.t.nodes if n.type == "RGB"][0]; inkrgb.outputs[0].default_value = (*lin("#1d4743"), 1)
        height = N.math("MULTIPLY", height, N.math("SUBTRACT", 1, N.math("MULTIPLY", tot, .55)))                      # pressed paper is smoother
    col = N.mixc(1., col, N.n("CombineColor", None, Red=v, Green=v, Blue=N.math("MULTIPLY", v, .995)), "MULTIPLY")
    bp = N.n("Bump", None, Strength=1., Distance=bump, Height=height)
    pr = N.n("BsdfPrincipled", None, Base_Color=col, Roughness=.93, Specular_IOR_Level=.45, Sheen_Weight=fuzz, Sheen_Roughness=.55, Sheen_Tint=(1, .985, .96), Normal=bp)
    tr = N.n("BsdfTranslucent", None, Color=col, Normal=bp)
    N.set(N.out.inputs[0], N.n("MixShader", None, Fac=translucency, i1=pr, i2=tr)); return N.m

def vellum_mat(name, opacity=.5, tint=TEAL, bump=.012, body=.55):
    """Thin translucent paper for water: light passes through, fibres stay visible."""
    N = Nodes(name); A, Bg = _fibre_tex(N); h, tn, mo = A.outputs[0], A.outputs[1], Bg.outputs[2]; col = N.attr("col", "Color")
    e = N.math("ADD", N.attr("edge"), N.math("MULTIPLY", N.math("SUBTRACT", h, .5), 1.5)); rim = N.smooth(e, .5, 1.05, 1, 0)
    col = N.mixc(N.math("MULTIPLY", rim, .5), col, BONE)
    v = N.math("ADD", .8, N.math("MULTIPLY", tn, .4)); col = N.mixc(1., col, N.n("CombineColor", None, Red=v, Green=v, Blue=v), "MULTIPLY")
    bp = N.n("Bump", None, Strength=1., Distance=bump, Height=N.math("ADD", h, N.math("MULTIPLY", Bg.outputs[0], .7)))
    pr = N.n("BsdfPrincipled", None, Base_Color=col, Roughness=.62, Specular_IOR_Level=.5, Sheen_Weight=.05, Normal=bp)
    tr = N.n("BsdfTranslucent", None, Color=col, Normal=bp); body_ = N.n("MixShader", None, Fac=body, i1=pr, i2=tr)
    f = N.math("ADD", N.math("ADD", opacity - .18, N.math("MULTIPLY", h, .36)), N.math("MULTIPLY", rim, .35), clamp=True)
    cl = N.n("BsdfTransparent", None, Color=mix(np.ones(3), tint / tint.max(), .26)); N.set(N.out.inputs[0], N.n("MixShader", None, Fac=f, i1=cl, i2=body_)); return N.m

def thread_mat(name, col, rough=.6, glow=0.):
    N = Nodes(name); p = N.n("BsdfPrincipled", None, Base_Color=col, Roughness=rough, Specular_IOR_Level=.3, Sheen_Weight=.3)
    if glow: N.set(p.inputs["Emission Color"], col); p.inputs["Emission Strength"].default_value = glow
    N.set(N.out.inputs[0], p); return N.m
