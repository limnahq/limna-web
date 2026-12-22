"""A small gouache studio: bristle strokes, friskets (masks), drawn ink. Everything the camera sees that is
not a 3D figure is painted with this, stroke by stroke, on see-through sheets (premultiplied float RGBA, display values)."""
import math
import numpy as np, cv2
from numba import njit

def hexc(h): h = h.lstrip("#"); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)
def mix(a, b, t): return a + (b - a) * (t[..., None] if isinstance(t, np.ndarray) and t.ndim and np.ndim(a) >= 1 else t)
def sm(x, a, b): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def fbm(shape, scale, seed=0, octaves=4, stretch=(1, 1)):
    """Smooth noise 0..1."""
    rng = np.random.default_rng(seed); H, W = shape; z = np.zeros(shape, np.float32); amp = 1.; tot = 0.
    for o in range(octaves):
        s = max(scale / 2 ** o, 2.); g = rng.random((int(H / (s * stretch[1])) + 4, int(W / (s * stretch[0])) + 4)).astype(np.float32)
        M = np.float32([[1 / (s * stretch[0]), 0, 1 + rng.random()], [0, 1 / (s * stretch[1]), 1 + rng.random()]]); z += amp * cv2.warpAffine(g, M, (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT); tot += amp; amp *= .5
    z /= tot; lo, hi = np.percentile(z[::7, ::7], [2, 98]); return np.clip((z - lo) / (hi - lo + 1e-6), 0, 1)

# ---------------------------------------------------------------- bristle stamps
def _stamps(n=36, h=48, w=192, seed=4):
    """Each stamp is one loaded brush pulled across paper: bristle streaks, ragged ends, running dry."""
    rng = np.random.default_rng(seed); A = np.zeros((n, h, w), np.float32); T = np.zeros((n, h, w), np.float32); v = np.linspace(-1, 1, h)[:, None]; u = np.linspace(0, 1, w)[None]
    for i in range(n):
        dry = rng.uniform(0, 1) ** 1.6; prof = np.convolve(rng.normal(0, 1, h + 8), np.ones(3) / 3, "same")[4:-4]; prof2 = np.convolve(rng.normal(0, 1, h + 20), np.ones(9) / 9, "same")[10:-10] * 2.2
        flow = cv2.GaussianBlur(rng.normal(0, 1, (h, w)).astype(np.float32), (0, 0), sigmaX=26, sigmaY=1.0); flow /= flow.std(); tone = .55 * prof[:, None] + .5 * prof2[:, None] + .55 * flow
        s = rng.uniform(.02, .10) + .035 * np.convolve(rng.normal(0, 1, h + 4), np.ones(5) / 5, "same")[2:-2]; e = 1 - rng.uniform(.03, .16) - .07 * np.abs(np.convolve(rng.normal(0, 1, h + 4), np.ones(3) / 3, "same")[2:-2])
        body = np.clip((u - s[:, None]) / .025, 0, 1) * np.clip((e[:, None] - u) / .03, 0, 1); wid = np.clip((np.sin(np.clip(u * 1.02, 0, 1) * math.pi) ** .22) * 1.02 - np.abs(v) - .03 * flow, 0, .12) / .12
        gaps = np.clip((tone + 2.6 - 2.3 * dry * u ** 1.4 - .5 * dry) / .7, 0, 1); A[i] = body * wid * gaps; T[i] = np.clip(tone * .45, -1, 1)
    return A, T
SA, ST = _stamps()

@njit(fastmath=True, cache=True)
def _dabs(C, P, SA, ST, M):
    H, W, _ = C.shape; n, sh, sw = SA.shape
    for i in range(P.shape[0]):
        x, y, ang, L, w, bend, r, g, b, a, tv, k, r2, g2, b2 = P[i]; k = int(k) % n; ca, sa = math.cos(ang), math.sin(ang); R = .5 * math.sqrt(L * L + w * w) + abs(bend) * L * .3 + 1
        for yy in range(max(0, int(y - R)), min(H, int(y + R) + 2)):
            for xx in range(max(0, int(x - R)), min(W, int(x + R) + 2)):
                dx, dy = xx - x, yy - y; u = (dx * ca + dy * sa) / L + .5
                if u < 0 or u >= 1: continue
                q = 2 * u - 1; v = (-dx * sa + dy * ca - bend * L * (q * q - .33) * .5) / w + .5
                if v < 0 or v >= 1: continue
                fu, fv = u * (sw - 1), v * (sh - 1); iu, iv = int(fu), int(fv); fu -= iu; fv -= iv; iu2, iv2 = min(iu + 1, sw - 1), min(iv + 1, sh - 1)
                al = ((SA[k, iv, iu] * (1 - fu) + SA[k, iv, iu2] * fu) * (1 - fv) + (SA[k, iv2, iu] * (1 - fu) + SA[k, iv2, iu2] * fu) * fv) * a
                if M.shape[0] > 1: al *= M[yy, xx]
                if al < .004: continue
                t = ((ST[k, iv, iu] * (1 - fu) + ST[k, iv, iu2] * fu) * (1 - fv) + (ST[k, iv2, iu] * (1 - fu) + ST[k, iv2, iu2] * fu) * fv) * tv; f = 1 - al
                C[yy, xx, 0] = C[yy, xx, 0] * f + min(max(r + (r2 - r) * u + t, 0.), 1.) * al; C[yy, xx, 1] = C[yy, xx, 1] * f + min(max(g + (g2 - g) * u + t * .97, 0.), 1.) * al; C[yy, xx, 2] = C[yy, xx, 2] * f + min(max(b + (b2 - b) * u + t * .85, 0.), 1.) * al; C[yy, xx, 3] = C[yy, xx, 3] * f + al

@njit(fastmath=True, cache=True)
def _line(B, P, w):
    """Greatest coverage of a tapering polyline into B."""
    H, W = B.shape
    for i in range(P.shape[0] - 1):
        x0, y0, x1, y1 = P[i, 0], P[i, 1], P[i + 1, 0], P[i + 1, 1]; w0, w1 = w[i] * .5, w[i + 1] * .5; m = max(w0, w1) + 1.5; dx, dy = x1 - x0, y1 - y0; l2 = dx * dx + dy * dy + 1e-9
        for yy in range(max(0, int(min(y0, y1) - m)), min(H, int(max(y0, y1) + m) + 2)):
            for xx in range(max(0, int(min(x0, x1) - m)), min(W, int(max(x0, x1) + m) + 2)):
                t = ((xx - x0) * dx + (yy - y0) * dy) / l2; t = min(max(t, 0.), 1.); d = math.sqrt((xx - x0 - t * dx) ** 2 + (yy - y0 - t * dy) ** 2); r = w0 + (w1 - w0) * t; c = r + .5 - d
                if r < .5: c = min(c, 1.) * (r * 2)
                if c > B[yy, xx]: B[yy, xx] = min(c, 1.)

@njit(fastmath=True, cache=True)
def _blades(C, P, col, n):
    """Many tapering blades at once. P rows: n points (x, y, width); col rows: root rgb, tip rgb, alpha, edge light (signed side)."""
    H, W, _ = C.shape
    for i in range(P.shape[0]):
        for j in range(n - 1):
            x0, y0, w0, x1, y1, w1 = P[i, j, 0], P[i, j, 1], P[i, j, 2] * .5, P[i, j + 1, 0], P[i, j + 1, 1], P[i, j + 1, 2] * .5; m = max(w0, w1) + 1.5; dx, dy = x1 - x0, y1 - y0; l2 = dx * dx + dy * dy + 1e-9; l = math.sqrt(l2)
            for yy in range(max(0, int(min(y0, y1) - m)), min(H, int(max(y0, y1) + m) + 2)):
                for xx in range(max(0, int(min(x0, x1) - m)), min(W, int(max(x0, x1) + m) + 2)):
                    t = ((xx - x0) * dx + (yy - y0) * dy) / l2
                    if t < 0 or t > 1.0: continue
                    s = ((xx - x0) * dy - (yy - y0) * dx) / l; r = w0 + (w1 - w0) * t; c = r + .5 - abs(s)
                    if c <= 0: continue
                    c = min(c, 1.) * min(r * 2, 1.) * col[i, 6]; k = (j + t) / (n - 1); e = col[i, 7]; q = s / (r + .5); e = max(0., q * e) ** 2 * abs(e); f = 1 - c
                    for ch in range(3): v = col[i, ch] + (col[i, ch + 3] - col[i, ch]) * k; v = min(max(v + e * (.42 if ch == 0 else .34 if ch == 1 else .16), 0.), 1.); C[yy, xx, ch] = C[yy, xx, ch] * f + v * c
                    C[yy, xx, 3] = C[yy, xx, 3] * f + c

NOMASK = np.ones((1, 1), np.float32)
class Tape:
    """Remembers where the dice stood before every stroke, so that a figure can be painted again in another pose with the same brushwork."""
    def __init__(s): s.s, s.i, s.play = [], 0, False
    def again(s): s.i, s.play = 0, True; return s
    def tick(s, rng):
        if not s.play: s.s.append(rng.bit_generator.state)
        elif s.i < len(s.s): rng.bit_generator.state = s.s[s.i]; s.i += 1
class Sheet:
    """A see-through sheet to paint on."""
    tape = None
    def _tick(s):
        if Sheet.tape is not None: Sheet.tape.tick(s.rng)
    def __init__(s, w, h, seed=0, fill=None):
        s.w, s.h = int(w), int(h); s.c = np.zeros((s.h, s.w, 4), np.float32); s.rng = np.random.default_rng(seed)
        if fill is not None: s.c[..., :3] = fill; s.c[..., 3] = 1
    def dabs(s, x, y, ang, L, w, col, a=.95, bend=0., tv=.07, jit=.03, hue=.02, col2=None, mask=None):
        """Strokes at x, y. col: (3,) or (n,3). jit = light/dark variation, hue = colour variation, tv = bristle contrast."""
        s._tick(); x = np.atleast_1d(np.asarray(x, np.float32)); n = len(x); r = s.rng; B = lambda v: np.broadcast_to(np.asarray(v, np.float32), (n,)); col = np.broadcast_to(np.asarray(col, np.float32), (n, 3)); c = np.clip(col * (1 + r.normal(0, jit * 1.6, (n, 1))) + r.normal(0, jit * .35, (n, 1)) + r.normal(0, hue, (n, 3)) * (1, .7, 1), 0, 1); c2 = c * (1 + r.normal(0, .05, (n, 1))) if col2 is None else np.broadcast_to(np.asarray(col2, np.float32), (n, 3))
        P = np.column_stack([x, B(y), B(ang), np.maximum(B(L), 1.5), np.maximum(B(w), 1.2), B(bend), c, B(a), B(tv), r.integers(0, len(SA), n), np.clip(c2, 0, 1)]).astype(np.float64); _dabs(s.c, P, SA, ST, NOMASK if mask is None else mask.astype(np.float32)); return s
    def blades(s, P, root, tip, a=1., edge=0.):
        n = len(P); B = lambda v, k: np.broadcast_to(np.asarray(v, np.float64), (n, k)); _blades(s.c, np.ascontiguousarray(P, np.float64), np.column_stack([B(root, 3), B(tip, 3), np.broadcast_to(np.asarray(a, float), (n,)), np.broadcast_to(np.asarray(edge, float), (n,))]).astype(np.float64), P.shape[1]); return s
    def ink(s, pts, w=2.4, col=None, a=.85, taper=.7, wob=.5, mask=None, dry=.25):
        """One drawn line: swells in the middle, trembles a little, skips where the pen runs dry."""
        s._tick(); P = spline(pts, 10) if len(pts) > 2 else np.linspace(pts[0], pts[1], 14); n = len(P); r = s.rng; t = np.linspace(0, 1, n); nz = lambda k, amp: np.interp(t, np.linspace(0, 1, k), r.normal(0, amp, k)); L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum()
        P = P + np.column_stack([nz(max(4, int(L / 45)), wob), nz(max(4, int(L / 45)), wob)]); wd = w * (1 - taper + taper * np.sin(np.clip(t * .94 + .03, 0, 1) * math.pi) ** .6) * (1 + nz(max(4, int(L / 30)), dry)); x0, y0 = np.floor(P.min(0) - w - 3).astype(int); x1, y1 = np.ceil(P.max(0) + w + 3).astype(int); x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, s.w), min(y1, s.h)
        if x1 <= x0 or y1 <= y0: return s
        B = np.zeros((y1 - y0, x1 - x0), np.float32); _line(B, (P - (x0, y0)).astype(np.float64), np.maximum(wd, .3).astype(np.float64)); B *= a
        if mask is not None: B *= mask[y0:y1, x0:x1]
        c = INK if col is None else col; q = s.c[y0:y1, x0:x1]; q *= (1 - B)[..., None]; q[..., :3] += B[..., None] * c; q[..., 3] += B; return s
    def frisket(s, poly, wob=0., soft=0.):
        P = np.asarray(poly, float)
        if wob: P = wobble(P, wob, s.rng)
        m = np.zeros((s.h, s.w), np.uint8); cv2.fillPoly(m, [np.round(P * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m = m.astype(np.float32) / 255; return cv2.GaussianBlur(m, (0, 0), soft) if soft else m
    def fill(s, mask, col, a=1.):
        k = mask * a; s.c *= (1 - k)[..., None]; s.c[..., :3] += k[..., None] * col; s.c[..., 3] += k; return s
    def cover(s, mask, colf, size, ang, a=.95, dens=1.6, asp=3., spread=.25, **kw):
        """Cover a masked area with strokes. colf(x, y) gives the colour, ang a number or f(x, y)."""
        s._tick(); ys, xs = np.where(mask > .3)
        if not len(xs): return s
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); n = max(8, int(dens * len(xs) / (size * size * asp) * 2.2)); i = s.rng.integers(0, len(xs), n); x, y = xs[i] + s.rng.uniform(-.5, .5, n), ys[i] + s.rng.uniform(-.5, .5, n); o = ang(x, y) if callable(ang) else np.full(n, ang)
        return s.dabs(x, y, o + s.rng.normal(0, spread, n), size * asp * s.rng.uniform(.6, 1.35, n), size * s.rng.uniform(.7, 1.3, n), colf(x, y) if callable(colf) else colf, a, mask=mask, **kw)
    def over(s, top, x=0, y=0, k=1.):
        u, v = max(-x, 0), max(-y, 0); q = s.c[max(y, 0):max(y + top.h, 0), max(x, 0):max(x + top.w, 0)]; t = top.c[v:v + q.shape[0], u:u + q.shape[1]] * k; q *= 1 - t[..., 3:]; q += t; return s
    def rgb(s, bg=(1, 1, 1)): return np.clip(s.c[..., :3] + (1 - s.c[..., 3:]) * np.asarray(bg, np.float32), 0, 1)

INK = hexc("#3B2819")
def spline(P, k=8, closed=False):
    P = np.asarray(P, float); Q = np.vstack([P[-1], P, P[0], P[1]]) if closed else np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); t = np.linspace(0, 1, k, endpoint=False)[:, None]; out = []
    for i in range(len(P) if closed else len(P) - 1): a, b, c, d = Q[i:i + 4]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + ([] if closed else [P[-1:]]))
def wobble(P, amp, rng, step=14):
    P = np.asarray(P, float); Q = np.vstack([P, P[:1]]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; n = max(len(P), int(d[-1] / step)); t = np.linspace(0, d[-1], n, endpoint=False); R = np.column_stack([np.interp(t, d, Q[:, 0]), np.interp(t, d, Q[:, 1])]); return R + rng.normal(0, amp, R.shape)

def repaint(img, sizes=(56, 28, 14, 7), ang=None, seed=0, a=.92, tv=.06, jit=.018, hue=.010, keep=.030, asp=3.2, mask=None):
    """Paint a picture over again with brushes, broad first, then finer only where the broad ones missed something."""
    H, W = img.shape[:2]; S = Sheet(W, H, seed); S.c[..., :3] = cv2.GaussianBlur(img, (0, 0), sizes[0] * .4); S.c[..., 3] = 1; g = cv2.GaussianBlur(cv2.cvtColor(img, cv2.COLOR_RGB2GRAY), (0, 0), 2.5); gx, gy = cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)
    b = lambda v: cv2.GaussianBlur(v, (0, 0), 7); jxx, jyy, jxy = b(gx * gx), b(gy * gy), b(gx * gy); edge = .5 * np.arctan2(2 * jxy, jxx - jyy) + math.pi / 2; coh = np.clip(np.sqrt((jxx - jyy) ** 2 + 4 * jxy ** 2) / (jxx + jyy + 1e-6), 0, 1) * sm(jxx + jyy, 1e-5, 4e-4)
    for z in sizes:
        ref = cv2.GaussianBlur(img, (0, 0), max(z * .30, .6)); st = max(z * .85, 2.); y, x = np.mgrid[0:H:st, 0:W:st]; x = x.ravel() + S.rng.uniform(-.5, .5, x.size) * st; y = y.ravel() + S.rng.uniform(-.5, .5, y.size) * st; ix, iy = np.clip(x, 0, W - 1).astype(int), np.clip(y, 0, H - 1).astype(int)
        if z != sizes[0]: e = cv2.blur(np.abs(ref - S.c[..., :3]).max(-1), (int(z) | 1, int(z) | 1))[iy, ix]; ok = e > keep; x, y, ix, iy = x[ok], y[ok], ix[ok], iy[ok]
        if mask is not None: ok = mask[iy, ix] > .02; x, y, ix, iy = x[ok], y[ok], ix[ok], iy[ok]
        base = np.zeros(len(x)) if ang is None else ang(x, y) if callable(ang) else np.full(len(x), ang); e, c = edge[iy, ix], coh[iy, ix]; o = np.where(c > .35, e, base) + S.rng.normal(0, .22, len(x)); p = S.rng.permutation(len(x)); S.dabs(x[p], y[p], o[p], z * asp * S.rng.uniform(.6, 1.2, len(x)), z * S.rng.uniform(.8, 1.3, len(x)), ref[iy, ix][p], a, tv=tv, jit=jit, hue=hue)
    return S.c[..., :3]
def save(path, a): a = np.clip(a, 0, 1); cv2.imwrite(path, (cv2.cvtColor(a.astype(np.float32), cv2.COLOR_RGBA2BGRA if a.shape[-1] == 4 else cv2.COLOR_RGB2BGR) * 255 + .5).astype(np.uint8))
