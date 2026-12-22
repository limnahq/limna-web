"""What makes the paintings move: the camera over the loose sheets, wind and small gestures as soft warps, water painted
anew for every frame, and words that are written on. All places are given in frame pixels (1920x1080); k is the size of the
picture that comes out (1 = full size, .5 = the low-resolution animatic)."""
import math, os
import numpy as np, cv2
from numba import njit
from brush import _dabs, _line, SA, ST, NOMASK, INK, hexc, mix, sm, fbm, spline, Sheet
from scenery import W, H, PAD
from plane import bokeh
from letters import FONT

def clamp(v, a=0., b=1.): return min(max(v, a), b)
def ease(t, a, b):
    """Unhurried start and stop between the times a and b."""
    x = clamp((t - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10)
def out(t, a, b): x = clamp((t - a) / (b - a)); return 1 - (1 - x) ** 3
def bump(t, a, b, c, d): return ease(t, a, b) * (1 - ease(t, c, d))
def twos(t, fps=24.): return math.floor(t * fps / 2 + 1e-6) * 2 / fps
def gust(t, x=0., seed=0.):
    """Wind, -1..1, that travels to the right."""
    p = x * .0022; return .55 * np.sin(1.15 * t - p + seed) + .30 * np.sin(1.9 * t - 1.7 * p + 2.1 * seed + 1) + .15 * np.sin(3.3 * t - 3.1 * p + seed * 3)

@njit(fastmath=True, cache=True)
def _over(A, B, a):
    for y in range(A.shape[0]):
        for x in range(A.shape[1]):
            f = B[y, x, 3] * a
            if f > .0005: A[y, x, 0] = A[y, x, 0] * (1 - f) + B[y, x, 0] * a; A[y, x, 1] = A[y, x, 1] * (1 - f) + B[y, x, 1] * a; A[y, x, 2] = A[y, x, 2] * (1 - f) + B[y, x, 2] * a
@njit(fastmath=True, cache=True)
def _drops(C, X, Y, A, L, R, col, dark, al):
    """Flying drops: a tapering body with a dark underside, a lit belly, one bright touch."""
    H, W, _ = C.shape; U = (1., .72, .40, .0); V = (.12, .55, .95, .85)
    for i in range(X.shape[0]):
        c, s = math.cos(A[i]), math.sin(A[i]); r, l = R[i], L[i]; m = r * 1.6 + 2; x0, x1 = min(X[i], X[i] - c * l) - m, max(X[i], X[i] - c * l) + m; y0, y1 = min(Y[i], Y[i] - s * l) - m, max(Y[i], Y[i] - s * l) + m
        for yy in range(max(0, int(y0)), min(H, int(y1) + 1)):
            for xx in range(max(0, int(x0)), min(W, int(x1) + 1)):
                b = [0., 0.]
                for q in range(2):
                    px, py = (xx - X[i] - r * .24, yy - Y[i] - r * .34) if q == 0 else (xx - X[i], yy - Y[i]); u = -(px * c + py * s) / l; u = min(max(u, 0.), 1.); d = math.hypot(px + c * l * u, py + s * l * u); w = .85
                    for j in range(3):
                        if U[j + 1] <= u <= U[j]: w = V[j + 1] + (V[j] - V[j + 1]) * (u - U[j + 1]) / (U[j] - U[j + 1])
                    h = r * w * (1.1 if q == 0 else 1.) + (.25 if q == 0 else 0.); e = h + .5 - d; e = min(max(e, 0.), 1.) * min(h * 2, 1.); b[q] = e
                if b[0] + b[1] < .01: continue
                a0, a1 = b[0] * .8 * al[i], b[1] * .95 * al[i]; t = 0.
                if r > 1.3: d = math.hypot(xx - X[i] + r * .22 + c * l * .15, yy - Y[i] + r * .28 + s * l * .15); t = min(max(r * .30 + .5 - d, 0.), 1.) * al[i]
                for ch in range(3): v = C[yy, xx, ch] * (1 - a0) + dark[ch] * a0; v = v * (1 - a1) + col[i, ch] * a1; C[yy, xx, ch] = v * (1 - t) + t
                v = C[yy, xx, 3]; C[yy, xx, 3] = 1 - (1 - v) * (1 - a0) * (1 - a1) * (1 - t)

# ---------------------------------------------------------------- loose sheets
class Piece:
    """A painted sheet, or a cut-out of one: c = pixels at the size k, (x, y) = its corner on the whole sheet (frame pixels, margin included)."""
    def __init__(s, c, x=0, y=0, k=1., blur=0.):
        c = np.asarray(c, np.float32)
        if k != 1: h, w = c.shape[:2]; c = cv2.resize(c, (int(round(w * k)), int(round(h * k))), interpolation=cv2.INTER_AREA)
        s.c, s.x, s.y, s.k = bokeh(c, blur * k), x, y, k
def cut(c, pad=24):
    """Only the part of a sheet that has paint on it, on even corners: (pixels, x, y)."""
    m = c[..., 3] > .003; ys, xs = np.where(m.any(1))[0], np.where(m.any(0))[0]
    if not len(ys): return np.zeros((8, 8, 4), np.float16), 0, 0
    y0, y1, x0, x1 = max(ys[0] - pad, 0) // 8 * 8, min(ys[-1] + pad, c.shape[0]), max(xs[0] - pad, 0) // 8 * 8, min(xs[-1] + pad, c.shape[1]); return c[y0:y0 + (y1 - y0) // 8 * 8 + 8, x0:x0 + (x1 - x0) // 8 * 8 + 8].astype(np.float16), x0, y0

class Frame:
    """One picture being put together, from the back to the front."""
    def __init__(s, k, view, cam=(0., 0., 0.)): s.k, s.v, s.cam = k, view, cam; s.w, s.h = int(round(W * k)), int(round(H * k)); s.A = np.zeros((s.h, s.w, 3), np.float32)
    def tf(s, z):
        """Where a point (x, y) painted at depth z ends up: x' = q x + ox, y' = q y + oy."""
        if z > 1e5: return 1., 0., 0.
        c = s.cam; d = z - c[2]; q = z / d; return q, W / 2 * (1 - q) - s.v.F * c[0] / d, s.v.hor * (1 - q) + s.v.F * c[1] / d
    def ground(s):
        """The same for paint that lies on the ground: 3x3."""
        F, h, (dx, dy, dz) = s.v.F, s.v.h, s.cam; T = np.array([[1 / F, 0, -W / 2 / F], [0, 1 / F, -s.v.hor / F], [0, 0, 1]]); return np.linalg.inv(T) @ np.array([[h, -dx, 0], [0, h + dy, 0], [0, -dz, h]]) @ T
    def lay(s, p, z=1e6, a=1., warp=None, flat=False, move=(0., 0.), turn=0., pivot=(0., 0.), size=1., wipe=None):
        """Lay a piece in the picture. warp(X, Y) -> (dx, dy) bends it, turn/size about pivot, wipe(X, Y) -> 0..1 shows part of it (both in painted frame pixels)."""
        if a <= 0: return s
        if flat: M = s.ground()
        else: q, ox, oy = s.tf(z); M = np.array([[q, 0, ox], [0, q, oy], [0, 0, 1.]])
        if turn or size != 1 or move != (0., 0.): c, n = math.cos(turn) * size, math.sin(turn) * size; X, Y = pivot; M = M @ np.array([[c, -n, X - c * X + n * Y + move[0]], [n, c, Y - n * X - c * Y + move[1]], [0, 0, 1.]])
        k = s.k; h, w = p.c.shape[:2]; ax, ay = p.x - PAD, p.y - PAD; P2 = np.diag([k, k, 1.]) @ M @ np.array([[1 / k, 0, ax], [0, 1 / k, ay], [0, 0, 1.]]); C = P2 @ np.array([[0, w, w, 0], [0, 0, h, h], [1, 1, 1, 1.]]); C = C[:2] / C[2]; e = 0 if warp is None else 30 * k; far = z > 1e5 and h > s.h
        x0, x1, y0, y1 = (0, s.w, 0, s.h) if far else (max(int(C[0].min() - e), 0), min(int(C[0].max() + e) + 2, s.w), max(int(C[1].min() - e), 0), min(int(C[1].max() + e) + 2, s.h))
        if x1 <= x0 or y1 <= y0: return s
        T = np.array([[1, 0, -x0], [0, 1, -y0], [0, 0, 1.]]) @ P2; sz = (x1 - x0, y1 - y0); bd = dict(borderMode=cv2.BORDER_REPLICATE if far else cv2.BORDER_CONSTANT)
        if warp is None and wipe is None: L = cv2.warpAffine(p.c, T[:2], sz, flags=cv2.INTER_LINEAR, **bd) if not flat else cv2.warpPerspective(p.c, T, sz, flags=cv2.INTER_LINEAR, **bd)
        else:
            g = 8; gy, gx = np.mgrid[0:sz[1] // g + 3, 0:sz[0] // g + 3].astype(np.float64) * g; I = np.linalg.inv(T); d = I[2, 0] * gx + I[2, 1] * gy + I[2, 2]; u, v = (I[0, 0] * gx + I[0, 1] * gy + I[0, 2]) / d, (I[1, 0] * gx + I[1, 1] * gy + I[1, 2]) / d; X, Y = u / k + ax, v / k + ay; up = lambda m: cv2.warpAffine(np.asarray(m, np.float32), np.float32([[g, 0, 0], [0, g, 0]]), sz, flags=cv2.INTER_LINEAR)
            if warp is not None: dx, dy = warp(X, Y); u, v = u - dx * k, v - dy * k; L = cv2.remap(p.c, up(u), up(v), cv2.INTER_LINEAR, **bd)
            else: L = cv2.warpAffine(p.c, T[:2], sz, flags=cv2.INTER_LINEAR, **bd) if not flat else cv2.warpPerspective(p.c, T, sz, flags=cv2.INTER_LINEAR, **bd)
            if wipe is not None: L = L * wipe(up(X), up(Y))[..., None].astype(np.float32)
        _over(s.A[y0:y1, x0:x1], L, float(a)); return s
    def live(s, box, z=1e6, seed=0): return Live(s, box, z, seed)
    def light(s, L): s.A = (1 - (1 - s.A) * (1 - L)).astype(np.float32); return s

class Live(Sheet):
    """A small sheet that is painted for this very frame. Give places as painted at depth z; done() lays it in the picture."""
    def __init__(s, f, box, z, seed=0):
        s.f = f; q, ox, oy = f.tf(z); s.q, s.o = q * f.k, np.array([ox, oy]) * f.k; x0, y0, x1, y1 = box; a, b = np.floor(np.array([x0, y0]) * s.q + s.o).astype(int), np.ceil(np.array([x1, y1]) * s.q + s.o).astype(int); s.a = np.clip(a, 0, (f.w - 2, f.h - 2)); b = np.clip(b, s.a + 2, (f.w, f.h)); Sheet.__init__(s, b[0] - s.a[0], b[1] - s.a[1], seed)
    def to(s, P): return np.asarray(P, float) * s.q + s.o - s.a
    def paint(s, x, y, ang, L, w, col, a=.95, **kw): p = s.to(np.column_stack(np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)))); return Sheet.dabs(s, p[:, 0], p[:, 1], ang, np.asarray(L) * s.q, np.asarray(w) * s.q, col, a, **kw)
    def draw(s, P, w=2.4, col=None, a=.85, taper=.7, wob=.5, dry=.25): return Sheet.ink(s, s.to(P), w * s.q, col, a, taper, wob * s.q, None, dry)
    def mask(s, lines):
        """Coverage of tapering lines: [(points, widths)]."""
        B = np.zeros((s.h, s.w), np.float32); [_line(B, s.to(P).astype(np.float64), (np.broadcast_to(np.asarray(w, float), (len(P),)) * s.q).astype(np.float64)) for P, w in lines]; return B
    def soft(s, B, r): return cv2.GaussianBlur(B, (0, 0), max(r * s.q, .3))
    def spray(s, x, y, ang, L, R, col, dark="#35666C", a=1.):
        x = np.atleast_1d(np.asarray(x, float)); n = len(x)
        if not n: return s
        p = s.to(np.column_stack([x, np.broadcast_to(y, n)])); f = lambda v: np.broadcast_to(np.asarray(v, float), (n,)).astype(np.float64); _drops(s.c, p[:, 0].copy(), p[:, 1].copy(), f(ang).copy(), f(L) * s.q, np.maximum(f(R) * s.q, .45), np.broadcast_to(np.asarray(col, np.float64), (n, 3)).copy(), hexc(dark).astype(np.float64), f(a).copy()); return s
    def done(s, blur=0., a=1.): c = bokeh(s.c, blur * s.f.k); _over(s.f.A[s.a[1]:s.a[1] + s.h, s.a[0]:s.a[0] + s.w], c, float(a)); return s.f

# ---------------------------------------------------------------- small gestures as warps
def swing(X, Y, px, py, ang, r0, r1, side=None):
    """Turn what lies further than r0..r1 from the joint (px, py); side(X, Y) -> 0..1 says which part belongs to it."""
    dx, dy = X - px, Y - py; w = sm(np.hypot(dx, dy), r0, r1); w = w * side(X, Y) if side else w; a = ang * w; c, n = np.cos(a), np.sin(a); return dx - (dx * c + dy * n), dy - (-dx * n + dy * c)
def sway(X, Y, base, tall, amp, t, seed=0., p=1.6):
    """Grass and stems: rooted at base, freest at the top."""
    k = np.clip((base - Y) / tall, 0, 1.3) ** p; return amp * k * gust(t, X, seed), np.zeros_like(X)
def hang(X, Y, amp, t, seed=0., tall=200.): k = np.clip((Y + 60) / tall, 0, 1.4) ** 1.3; return amp * k * gust(t * 1.1, X, seed), amp * .25 * k * gust(t * 1.4, X, seed + 2)
def curl(X, Y, x, y, h, amp, t):
    """Smoke that winds its way up from (x, y)."""
    k = np.clip((y - Y) / h, 0, 1); return amp * k * np.sin(6.5 * k - 1.5 * t) + amp * .4 * k * np.sin(13 * k - 2.3 * t + 1), np.zeros_like(X)
def add(*w): return sum(a for a, _ in w), sum(b for _, b in w)

# ---------------------------------------------------------------- the finish
@njit(fastmath=True, cache=True)
def _grade(A, V, G, O):
    for y in range(A.shape[0]):
        for x in range(A.shape[1]):
            r, g, b = A[y, x, 0], A[y, x, 1], A[y, x, 2]; l = .3 * r + .59 * g + .11 * b; u = min(max(l / .4, 0.), 1.); u = 1 - u * u * (3 - 2 * u); w = min(max((l - .45) / .5, 0.), 1.); w = w * w * (3 - 2 * w); v = (r - .010 * u + .022 * w, g + .004 * u + .010 * w, b + .016 * u - .012 * w)
            for c in range(3): q = l + (v[c] - l) * 1.08; q = q if q <= .82 else .82 + (1 - math.exp(-(q - .82) / .16)) * .16; q = q * V[y, x] + G[y, x]; O[y, x, c] = min(max(q, 0.), 1.)
_G = {}
def grade(A, n, vig=.10):
    """Same finish as plane.grade, quick enough for a film."""
    h, w = A.shape[:2]
    if (h, w) not in _G: y, x = np.mgrid[0:h, 0:w]; r = np.hypot((x / w - .5) * 1.10, (y / h - .47) * .95); k = w / W; _G[h, w] = ((1 - vig * sm(r, .30, .80)).astype(np.float32), [(cv2.GaussianBlur(np.random.default_rng(i).standard_normal((h, w)).astype(np.float32), (0, 0), .7) * .009).astype(np.float32) for i in range(6)])
    V, G = _G[h, w]; O = np.empty_like(A); g = G[n // 2 % 6]; _grade(A, V, np.roll(g, (n * 37 % h, n * 91 % w), (0, 1)), O); return O
def glow(A, amount, thr, col=(1, .86, .58)):
    f = .25 * W / A.shape[1]; l = np.clip((cv2.resize(A, None, fx=f, fy=f, interpolation=cv2.INTER_AREA) - thr) / (1 - thr), 0, 1) ** 1.5; b = sum(cv2.GaussianBlur(l, (0, 0), r) * w for r, w in ((4, .45), (14, .35), (44, .30))); b = cv2.resize(b, (A.shape[1], A.shape[0])); return (1 - (1 - A) * (1 - np.clip(b * amount * np.array(col, np.float32), 0, 1))).astype(np.float32)
def sunlow(k, sun):
    x, y = np.meshgrid(np.arange(int(W * k)) / k, np.arange(int(H * k)) / k); sx, sy, a = sun; return (a * np.exp(-(np.hypot((x - sx) / 1.7, y - sy) / 230) ** 1.4))[..., None].astype(np.float32)

# ---------------------------------------------------------------- words that are written
@njit(cache=True)
def _flow(m, sy, sx):
    """How far the ink has to run inside the letter from where the pen is put down."""
    h, w = m.shape; D = np.full((h, w), 1e9); q = np.empty((h * w * 4, 2), np.int32); a = 0; b = 1; q[0, 0] = sy; q[0, 1] = sx; D[sy, sx] = 0
    while a < b and b < len(q) - 9:
        y, x = q[a]; a += 1; d = D[y, x]
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                v, u = y + dy, x + dx
                if 0 <= v < h and 0 <= u < w and m[v, u]:
                    e = d + (1.4142 if dy and dx else 1.)
                    if e < D[v, u] - 1e-6: D[v, u] = e; q[b, 0] = v; q[b, 1] = u; b += 1
    return D
def pen(txt, x, y, em, lead=1.02):
    """For every pixel of the sheet (half size): when the pen gets there, 0..1."""
    from PIL import Image, ImageDraw, ImageFont
    z = .5; f = ImageFont.truetype(FONT, int(em * 2)); fx = ImageFont.truetype(FONT, max(int(round(em * z)), 6)); h, w = int((H + 2 * PAD) * z), int((W + 2 * PAD) * z); T = np.full((h, w), np.inf, np.float32); now = 0.
    for i, l in enumerate(txt.split("\n")):
        for j, ch in enumerate(l):
            if ch == " ": now += .25; continue
            gx = (x + PAD + f.getlength(l[:j + 1]) / 2 * em / int(em) - f.getlength(ch) / 2) * z; gy = (y + PAD + i * em * lead) * z; X0, Y0, n = int(gx - em * z * .5), int(gy - em * z * 1.1), int(em * z * 2.1); im = Image.new("L", (n, n)); ImageDraw.Draw(im).text((gx - X0, gy - Y0), ch, font=fx, fill=255, anchor="ls"); m = (np.asarray(im) > 60).astype(np.uint8); c, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8); end = now
            for q in sorted(range(1, c), key=lambda q: -st[q, 4]):
                if st[q, 4] < 4: continue
                g = lab == q; ys, xs = np.where(g); s = np.argmin(xs + .45 * ys); D = _flow(g, ys[s], xs[s]); L = D[g].max(); big = q == max(range(1, c), key=lambda v: st[v, 4]); d = .30 + .55 * min(L / (em * z), 2.4) if big else .22; a = now if big else end; V = T[max(Y0, 0):Y0 + n, max(X0, 0):X0 + n]; o = g[max(-Y0, 0):max(-Y0, 0) + V.shape[0], max(-X0, 0):max(-X0, 0) + V.shape[1]]; e = D[max(-Y0, 0):max(-Y0, 0) + V.shape[0], max(-X0, 0):max(-X0, 0) + V.shape[1]]; V[o] = np.minimum(V[o], a + e[o] / max(L, 1) * d); end = max(end, a + d) if big else end + .12
            now += .55 * (end - now) + .08
        now += .5
    ok = np.isfinite(T); T[ok] /= max(T[ok].max(), 1e-6); _, lab = cv2.distanceTransformWithLabels((~ok).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); v = np.zeros(lab.max() + 1, np.float32); v[lab[ok]] = T[ok]; return v[lab]
def words(txt, x, y, em, cols, seed=23, lead=1.02):
    """As in still.py, but shade and ink on a sheet each, and the pen's timing: (shade, ink, time), each cut out."""
    from shots import sheet; from letters import lines
    if x == "mid": b = lines(txt, 0, y, em, lead, ss=2)[1]; x = 960 - (b[:, 0].min() + b[:, 2].max()) / 2
    m, box = lines(txt, x + PAD, y + PAD, em, lead); U, S = sheet(0), sheet(seed); a, b = hexc(cols[0]), hexc(cols[1]); light = a.mean() > .5; r = max(2., em * .05)
    if light: U.fill(cv2.GaussianBlur(np.roll(m, (int(r), int(r * .7)), (0, 1)), (0, 0), r) * .55, hexc("#0C2323")); U.fill(cv2.GaussianBlur(m, (0, 0), em * .25) * .42, hexc("#0F2C2B"))
    else: U.fill(cv2.GaussianBlur(m, (0, 0), em * .22) * .45, hexc("#FFE9B4"))
    q = np.clip((np.arange(S.w) - PAD - x) / 900, 0, 1).astype(np.float32); col = mix(np.broadcast_to(a, (S.w, 3)), b, q); S.fill(m, col[None]); S.cover(m, lambda u, v: col[np.clip(u, 0, S.w - 1).astype(int)], max(6., em * .11), -.5, .85, 1.6, 4., .2, tv=.035, jit=.010 if light else .05, hue=.006)
    c, X, Y = cut(U.c, 8); h, w = c.shape[:2]; T = pen(txt, x, y, em, lead); T = cv2.warpAffine(T, np.float32([[2, 0, .5 - X], [0, 2, .5 - Y]]), (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return c, S.c[Y:Y + h, X:X + w].astype(np.float16), T.astype(np.float16), X, Y
class Line:
    """One line of text in the film: write(f, t) with t = 0..1 how far the pen has come."""
    def __init__(s, w, k): c, i, T, x, y = w; s.u, s.i = Piece(c, x, y, k), Piece(i, x, y, k); h, wd = s.u.c.shape[:2]; s.T = cv2.resize(T.astype(np.float32), (wd, h), interpolation=cv2.INTER_AREA); s.Ts = cv2.GaussianBlur(s.T, (0, 0), 22 * k)
    def write(s, f, t, a=1., z=9., **q_):
        if t <= 0 or a <= 0: return f
        for p, T, e in ((s.u, s.Ts, .16), (s.i, s.T, .022)): R = 1. if t >= 1.2 else np.clip((t * (1 + e) - T) / e, 0, 1)[..., None]; q = Piece.__new__(Piece); q.c, q.x, q.y, q.k = (p.c * R).astype(np.float32), p.x, p.y, p.k; f.lay(q, z, a, **q_)
        return f
