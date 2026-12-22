"""The book the film is told in. It lies open on a table; every shot is the picture on the right-hand page. A leaf is held by the back of the
book: the lower outer corner is lifted, the paper bends, lets the light through as it stands, and settles on the left with its own small picture.
Lengths are in page widths: x from the back of the book to the right, y down the page, z up from the table. The eye moves, the book is really there."""
import math
import numpy as np, cv2, numba as nb
from live import hexc, clamp, ease
from bookart import path as art, HP, EDGE, TX, TY, TK
SS = 2; RIM, BOARD = .022, .014; LFALL = .040; N = 7                # drawn at twice the size; cover outside the pages, its thickness; how fast the pages rise from the back; leaves turned
SUN = np.array([-.50, -.40, .77]); SUN = SUN / np.linalg.norm(SUN); TABLE, INSIDE, SIDE, EDGES, RIGHT, LEFT, FRONT, BACK, COVER = range(1, 10)
INKC = hexc("#4A3520"); WARM = np.array([1.05, 1.0, .91], np.float32)

@nb.njit(cache=True, fastmath=True)
def _raster(Zb, Id, At, V, T, fid, bid):
    """Triangles into the picture. V: x, y, 1/depth and four values already divided by the depth. The nearest wins; seen from behind it gets the other number."""
    h, w = Zb.shape
    for i in range(T.shape[0]):
        a, b, c = V[T[i, 0]], V[T[i, 1]], V[T[i, 2]]; ar = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(ar) < 1e-9: continue
        id_ = fid if ar > 0 else bid
        y0 = max(0, int(math.ceil(min(a[1], b[1], c[1]) - .5))); y1 = min(h - 1, int(math.floor(max(a[1], b[1], c[1]) - .5))); g = 1. / ar
        for y in range(y0, y1 + 1):
            py = y + .5; lo, hi = 1e9, -1e9
            for p, q in ((a, b), (b, c), (c, a)):
                if (p[1] <= py) != (q[1] <= py) or p[1] == py:
                    dy = q[1] - p[1]
                    if dy != 0.: x = p[0] + (q[0] - p[0]) * (py - p[1]) / dy; lo = min(lo, x); hi = max(hi, x)
            x0 = max(0, int(math.ceil(lo - .5 - 1e-6))); x1 = min(w - 1, int(math.floor(hi - .5 + 1e-6)))
            for x in range(x0, x1 + 1):
                px = x + .5; wb = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) * g; wc = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) * g; wa = 1 - wb - wc; z = wa * a[2] + wb * b[2] + wc * c[2]
                if z > Zb[y, x]:
                    Zb[y, x] = z; Id[y, x] = id_; r = 1 / z
                    for j in range(4): At[y, x, j] = (wa * a[3 + j] + wb * b[3 + j] + wc * c[3 + j]) * r
@nb.njit(cache=True)
def _pick(I, A, n):
    """The points that show thing n, gathered in rows of 1024 so that only they are painted."""
    f = I.ravel(); c = 0
    for i in range(f.size): c += f[i] == n
    idx = np.empty(c, np.int64); O = np.zeros((4, (c + 1023) // 1024, 1024), np.float32); B = A.reshape(-1, 4); j = 0
    for i in range(f.size):
        if f[i] == n:
            idx[j] = i
            for q in range(4): O[q, j // 1024, j % 1024] = B[i, q]
            j += 1
    return idx, O
@nb.njit(cache=True)
def _drop(O, idx, C):
    o = O.reshape(-1, 3)
    for j in range(idx.size):
        for q in range(3): o[idx[j], q] = C[j // 1024, j % 1024, q]
@nb.njit(cache=True, fastmath=True)
def _cast(P, T, L, zp, x0, y0, res, w, h):
    """How much of the light, 0..1, is taken from each place of the plane z = zp, as seen from many points of a wide, low sun."""
    S = np.zeros((h, w), np.float32); m = np.zeros((h, w), np.int32); one = 1. / L.shape[0]
    for k in range(L.shape[0]):
        lx, ly = L[k, 0] / L[k, 2], L[k, 1] / L[k, 2]
        for i in range(T.shape[0]):
            X = np.empty((3, 2))
            for j in range(3): p = P[T[i, j]]; d = max(p[2] - zp, 0.); X[j, 0] = (p[0] - lx * d - x0) * res; X[j, 1] = (p[1] - ly * d - y0) * res
            for y in range(max(0, int(math.ceil(X[:, 1].min() - .5))), min(h - 1, int(math.floor(X[:, 1].max() - .5))) + 1):
                py = y + .5; lo, hi = 1e9, -1e9
                for a, b in ((0, 1), (1, 2), (2, 0)):
                    if (X[a, 1] <= py) != (X[b, 1] <= py): x = X[a, 0] + (X[b, 0] - X[a, 0]) * (py - X[a, 1]) / (X[b, 1] - X[a, 1]); lo = min(lo, x); hi = max(hi, x)
                for x in range(max(0, int(math.ceil(lo - .5))), min(w - 1, int(math.floor(hi - .5))) + 1):
                    if m[y, x] != k + 1: m[y, x] = k + 1; S[y, x] += one
    return S
_r = np.random.default_rng(3); _a = np.arange(18) * 2.39996; _q = np.sqrt((np.arange(18) + .5) / 18) * .26; SUNS = np.column_stack([SUN[0] + np.cos(_a) * _q, SUN[1] + np.sin(_a) * _q, np.full(18, SUN[2])])
SX, SY, SR, SW, SH = -1.5, -.7, 150., 540, 310                      # the plane on which shadows are gathered
def cast(meshes, zp):
    S = np.zeros((SH, SW), np.float32)
    for m in meshes: S = 1 - (1 - S) * (1 - _cast(m.P, m.T, SUNS, zp, SX, SY, SR, SW, SH))
    return cv2.GaussianBlur(S, (0, 0), 1.3)

class Mesh:
    """A bent sheet of m x n points. idf is its number seen from the front (the side that is up when it lies on the right), idb from behind."""
    def __init__(s, X, Y, Z, U, V, idf, idb=None):
        P = np.stack(np.broadcast_arrays(X, Y, Z), -1).astype(np.float64); m, n = P.shape[:2]; G = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)); G /= np.linalg.norm(G, axis=-1, keepdims=True) + 1e-12
        s.P, s.id = P.reshape(-1, 3), (idf, idb or idf); s.A = np.stack(np.broadcast_arrays(U, V, G @ SUN / SUN[2], G[..., 2]), -1).astype(np.float64).reshape(-1, 4); i = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)).ravel(); s.T = np.r_[np.column_stack([i, i + n, i + 1]), np.column_stack([i + n, i + n + 1, i + 1])]
class Eye:
    """Looks at (x, y), sees `wide` page widths across, leans back by `lean` degrees."""
    def __init__(s, x=.5, y=HP / 2, wide=1.1, lean=0., turn=0.): s.k = (round(x, 5), round(y, 5), round(wide, 5), round(lean, 4), round(turn, 4))
    def see(s, P, w, h):
        x, y, wide, lean, turn = s.k; a, b = math.radians(lean), math.radians(turn); D = 1.75 * wide; r = np.array([math.cos(b), math.sin(b), 0.]); q = np.array([-math.sin(b), math.cos(b), 0.]); d = q * math.cos(a) - np.array([0, 0, math.sin(a)]); f = -q * math.sin(a) - np.array([0, 0, math.cos(a)]); p = P - (np.array([x, y, .03]) - f * D); z = p @ f; F = 1.75 * w; return p @ r / z * F + w / 2, p @ d / z * F + h / 2, 1 / z

# ---------------------------------------------------------------- the shape of the book
SG = np.r_[np.linspace(0, .16, 17), np.linspace(.16, 1, 40)[1:]]; VG = np.linspace(0, 1, 13)      # where the paper is measured: along and down the page
def rise(h):
    """The angle at the back for pages that rise to h."""
    a = h / LFALL
    for _ in range(12): x = np.linspace(1e-6, a, 60); a *= h / (LFALL * np.trapezoid(np.sin(x) / x, x))
    return a
def walk(F):
    """Follow the paper out from the back: the angle at each place -> x and z."""
    d = np.diff(SG)[:, None]; m = (F[1:] + F[:-1]) / 2; o = np.zeros((1, F.shape[1])); return np.r_[o, np.cumsum(np.cos(m) * d, 0)], np.r_[o, np.cumsum(np.sin(m) * d, 0)]
def thick(i): return .040 - .0026 * i, .0045 + .0026 * i               # the pages that are left, and those that have been turned
def soft(x, w=.10): return w * np.logaddexp(0, x / w)
def leaf(i, e, up=.0012):
    """The leaf after picture i at e = 0..1 of its way over."""
    r, _ = thick(i); _, l = thick(i + 1); g = np.exp(-SG / LFALL)[:, None]; a, b = rise(r), rise(l); v = VG[None] - .5; s = SG[:, None]; e1 = np.clip(e + .07 * v * math.sin(math.pi * e), 0, 1); E = e1 * e1 * (3 - 2 * e1)
    lift = 2.3 * np.sin(np.pi * np.clip(e1 / .62, 0, 1)) ** 1.15 * (e1 < .62); lag = 1.75 * np.sin(np.pi * np.clip((e1 - .50) / .50, 0, 1)) ** 1.2 * (e1 > .50)          # the corner is lifted first; at the end the outer edge comes down last
    F = E * math.pi + lift * soft(s - .52 + .55 * v * (1 - e), .07) - lag * soft(s - .30, .12); lo, hi = a * g, math.pi - b * g; F = np.clip(F, 0, math.pi); F = lo + F / math.pi * (hi - lo); X, Z = walk(F); return Mesh(X, HP * VG[None], Z + up * (1 + SG[:, None]), s, VG[None], FRONT, BACK)
def block(h, side, idp):
    """The pages that lie still on one side: the uppermost page and the cut edges, a little askew as in any book."""
    X, Z = walk(np.repeat(rise(h) * np.exp(-SG / LFALL)[:, None], len(VG), 1)); X = X * side; u = SG[:, None] if side > 0 else 1 - SG[:, None]; q = np.array([0., .5, 1.])[None]; k = min(h / .04, 1); y = np.linspace(0, 1, 9)[None]; x1, z1 = X[-1, 0], Z[-1, 0]; f = np.array([0., .5, 1.])[:, None]
    o = slice(None, None, side); return [Mesh(X[o], HP * VG[None], Z[o], u[o], VG[None], idp), Mesh(x1 + side * .017 * k * f, y * HP, z1 * (1 - f), f * h, y, EDGES), Mesh(X[:, :1] * (1 + .012 * k * q), HP + .011 * k * q, Z[:, :1] * (1 - q), q * h, SG[:, None], EDGES), Mesh(X[:, :1] * (1 + .012 * k * q), -.011 * k * q, Z[:, :1] * (1 - q), q * h, SG[:, None], EDGES)]
def slab(P, id_):
    """A flat piece from four corners, in order round it."""
    a, b, c, d = [np.array(p, float) for p in P]; g = np.linspace(0, 1, 5); Q = np.array([[a * (1 - u) * (1 - v) + b * u * (1 - v) + c * u * v + d * (1 - u) * v for v in g] for u in g]); return Mesh(Q[..., 0], Q[..., 1], Q[..., 2], g[:, None], g[None], id_)
Y0, Y1, X1 = -RIM, HP + RIM, 1 + EDGE
def cover(h, e, inside=INSIDE, outside=COVER):
    """The front of the book, a stiff board on a hinge: e = 0 shut on pages of height h, 1 laid open."""
    th = math.pi * e; z = (h + .004) * (1 - e) ** 1.0; c, s = math.cos(th), math.sin(th); g = np.linspace(0, X1, 12)[:, None]; y = np.linspace(Y0, Y1, 5)[None]; v = (y - Y0) / (Y1 - Y0); n = np.array([-s, c]) * BOARD; x, zz = g * c, z + g * s
    M = [Mesh(x, y, zz, g / X1, v, inside), Mesh(x + n[0], y, zz + n[1], g / X1, v, outside)]; e0, e1 = np.array([X1 * c, z + X1 * s]), np.array([X1 * c, z + X1 * s]) + n
    M += [slab([(e0[0], Y0, e0[1]), (e1[0], Y0, e1[1]), (e1[0], Y1, e1[1]), (e0[0], Y1, e0[1])], SIDE)] + [slab([(0, Y, z), (e0[0], Y, e0[1]), (e1[0], Y, e1[1]), (n[0], Y, z + n[1])], SIDE) for Y in (Y0, Y1)]
    if e < 1: a = np.linspace(-math.pi / 2, math.pi / 2, 9)[:, None]; H = z + 2 * BOARD; M.append(Mesh(-.026 * math.cos(th / 2) ** 2 * np.cos(a), y, H / 2 * (1 + np.sin(a)) - BOARD, .012, v, outside))
    return M
def base(): y = np.linspace(Y0, Y1, 5)[None]; x = np.linspace(0, X1, 9)[:, None]; return [Mesh(x, y, 0., x / X1, (y - Y0) / (Y1 - Y0), INSIDE), slab([(X1, Y0, 0), (X1, Y1, 0), (X1, Y1, -BOARD), (X1, Y0, -BOARD)], SIDE)] + [slab([(0, Y, 0), (X1, Y, 0), (X1, Y, -BOARD), (0, Y, -BOARD)], SIDE) for Y in (Y0, Y1)]
_gx, _gy = np.meshgrid(np.linspace(TX, TX + 3.1, 9), np.linspace(TY, TY + 1.6, 7), indexing="ij"); BOARDS = Mesh(_gx, _gy, -BOARD, _gx, _gy, TABLE)

class Book:
    def __init__(s, k, w=None, h=None):
        s.k, s.w, s.h = k, w or int(1920 * k), h or int(1080 * k); s.tex, s.still, s._ed = {}, {}, None
    def art(s, n):
        if n not in s.tex: a = np.load(art(n)).astype(np.float32); q = min(1., s.k * 1.2); s.tex[n] = cv2.resize(a, None, fx=q, fy=q, interpolation=cv2.INTER_AREA) if q < 1 else a
        return s.tex[n]
    def edges(s):
        """The cut edges of the pages: many thin sheets, not quite even."""
        if s._ed is None: r = np.random.default_rng(8); a = np.repeat(r.uniform(.62, 1.02, 90)[:, None], 400, 1); a[r.integers(0, 90, 16)] *= .62; a = cv2.GaussianBlur(a + r.normal(0, .05, a.shape), (0, 0), sigmaX=9, sigmaY=.5); s._ed = (a[..., None] * hexc("#E9D8B2")).astype(np.float32)
        return s._ed
    def draw(s, R, i, eye, F=None, e=0., lid=1.):
        """R on the right-hand page, i leaves turned; F on the leaf that is on its way over (e), or the cover (lid 0 shut .. 1 open)."""
        turning = F is not None and 0 < e < 1; key = (i, eye.k)
        if not turning and lid >= 1:
            if key not in s.still: s.still.clear(); s.still[key] = s.rest(R, i, eye)
            L, B, U, V = s.still[key]; h, w = R.shape[:2]; return B + L * cv2.remap(R.astype(np.float32), U * w - .5, V * h - .5, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        return cv2.resize(s.paint(R, i, eye, F if turning else None, e, lid)[0], (s.w, s.h), interpolation=cv2.INTER_AREA)
    def rest(s, R, i, eye):
        """Nothing moves but the picture: how much of it, and from where, each point of the frame takes; and everything round it."""
        one = np.ones_like(R, np.float32); O, I, A = s.paint(one, i, eye); d = lambda a: cv2.resize(a, (s.w, s.h), interpolation=cv2.INTER_AREA); m = (I == RIGHT).astype(np.float32); c = np.maximum(d(m), 1e-6); return d(O * m[..., None]), d(O * (1 - m[..., None])), d(A[..., 0] * m) / c, d(A[..., 1] * m) / c
    def paint(s, R, i, eye, F=None, e=0., lid=1.):
        w, h = s.w * SS, s.h * SS; Zb, I, A = np.zeros((h, w), np.float32), np.zeros((h, w), np.uint8), np.zeros((h, w, 4), np.float32); r, l = thick(i + (F is not None))[0], thick(i)[1]; lf = i > 0
        still = base() + block(r, 1, RIGHT) + (block(l, -1, LEFT) if lf else []) + (cover(r, 1.) if lid >= 1 else []); move = [leaf(i, e)] if F is not None else cover(r, lid) if lid < 1 else []
        for m in [BOARDS] + still + move: x, y, z = eye.see(m.P, w, h); _raster(Zb, I, A, np.column_stack([x, y, z, m.A * z[:, None]]), m.T, *m.id)
        on = cast(move, r * .7) if move else None; tb = cast(still[:1] + still[4:6] + (still[8:] if lf else still[-6:]) + move, -BOARD); O = np.zeros((h, w, 3), np.float32)
        def box(n): idx, a = _pick(I, A, n); return (idx, None, *a) if len(idx) else None
        def look(T, U, V, q=cv2.INTER_LINEAR): H, W = T.shape[:2]; return cv2.remap(T, U * W - .5, V * H - .5, q, borderMode=cv2.BORDER_REPLICATE)
        def shade(S, X, Y): return cv2.remap(S, ((X - SX) * SR - .5).astype(np.float32), ((Y - SY) * SR - .5).astype(np.float32), cv2.INTER_LINEAR)
        def lit(C, v): v = np.maximum(v, .02).astype(np.float32); l = cv2.log(v); return C * np.stack([v * (1 - .05 * l), v, v * (1 + .09 * l)], -1)                            # shade falls warm
        def day(nl, nz): return .45 * (.62 + .38 * np.clip(nz, -1, 1)) + .55 * np.clip(nl, 0, 1.22)       # 1 on a page that lies flat
        def pen(C, d, a=.7): q = (cv2.exp(-(np.asarray(d, np.float32) / .0011) ** 2) * a)[..., None]; return C * (1 - q) + INKC * q
        def put(b, M, C): _drop(O, b, np.asarray(C, np.float32))
        if (q := box(TABLE)): b, M, U, V, nl, nz = q; T = s.art("table"); C = look(T, (U - TX) * TK / 3100., (V - TY) * TK / 1600.); put(b, M, lit(C, 1 - .70 * shade(tb, U, V)))
        if (q := box(INSIDE)):
            b, M, U, V, nl, nz = q; C = look(s.art("inside"), U, V); nl, nz = np.abs(nl), np.abs(nz); v = day(nl, nz) if lid < 1 else 1.
            if on is not None and lid >= 1: v = v * (1 - .45 * np.maximum(shade(on, U * X1, V * (Y1 - Y0) + Y0) * (U > 2), shade(on, -U * X1, V * (Y1 - Y0) + Y0)))
            put(b, M, pen(lit(C, v * (1 - .5 * np.exp(-U / .02))), np.minimum(np.minimum(1 - U, V * .6), (1 - V) * .6)))
        if (q := box(SIDE)): b, M, U, V, nl, nz = q; put(b, M, lit(np.broadcast_to(hexc("#1B4A48"), U.shape + (3,)).copy(), .55 + .4 * np.clip(nl, 0, 1)))
        if (q := box(EDGES)): b, M, U, V, nl, nz = q; put(b, M, lit(look(s.edges(), V, U / .045), .92 + .1 * np.clip(np.abs(nl), 0, 1) - .22 * np.clip(U / .04, 0, 1)))
        if (q := box(COVER)): b, M, U, V, nl, nz = q; put(b, M, pen(lit(look(s.art("cover"), U, V), day(nl, nz)), np.minimum(np.minimum(1 - U, V * .6), (1 - V) * .6)))
        rim = lambda U, V: np.minimum(np.minimum(1 - U, V * HP), (1 - V) * HP)
        if (q := box(RIGHT)):
            b, M, U, V, nl, nz = q; v = day(nl, nz) * (1 - .55 * np.exp(-U / .010) - .16 * np.exp(-U / .045)); v = v * (1 - .50 * shade(on, U, V * HP)) if on is not None else v; put(b, M, pen(lit(look(R.astype(np.float32), U, V, cv2.INTER_CUBIC), v), rim(U, V)))
        if (q := box(LEFT)): b, M, U, V, nl, nz = q; v = day(nl, nz) * (1 - .55 * np.exp(-(1 - U) / .010) - .20 * np.exp(-(1 - U) / .05)); v = v * (1 - .50 * shade(on, U - 1, V * HP)) if on is not None else v; put(b, M, pen(lit(look(s.art("leaf%d" % (i - 1)), U, V), v), rim(1 - U, V)))
        if F is not None:
            Fb = cv2.GaussianBlur(F.astype(np.float32), (0, 0), 3.2 * s.k); near = lambda U: 1 - .45 * np.exp(-U / .012) - .16 * np.exp(-U / .05)
            if (q := box(FRONT)): b, M, U, V, nl, nz = q; C = look(F.astype(np.float32), U, V, cv2.INTER_CUBIC); put(b, M, pen(lit(C, day(nl, nz) * near(U)) + C * (np.clip(-nl, 0, 1.2) * .30)[..., None] * WARM ** 3, rim(U, V)))
            if (q := box(BACK)):
                b, M, U, V, nl, nz = q; P = look(s.art("leaf%d" % i), 1 - U, V); T = look(Fb, U, V); C = lit(P * (.93 + .07 * T), (.72 * (.88 + .12 * np.clip(-nz, -1, 1)) + .28 * np.clip(-nl, 0, 1.2)) * near(U)) * (1 + (np.array([.05, .0, -.09], np.float32) * np.clip(1 + nl, 0, 1)[..., None])); g = np.clip(nl, 0, 1.25)[..., None]                       # light from behind: the picture on the other side glows through the paper
                put(b, M, pen(C + P * (.42 + .58 * T) * g * .66 * np.array([1.16, 1., .66], np.float32), rim(U, V)))
        x = (np.arange(w, dtype=np.float32) + .5) / w * 2 - 1; y = (np.arange(h, dtype=np.float32) + .5) / h * 2 - 1; far = clamp((eye.k[2] - 1.12) / .5); O *= (1 - .20 * far * (x[None] ** 2 * .6 + y[:, None] ** 2 * .4))[..., None]; return O, I, A
