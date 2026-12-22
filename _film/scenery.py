"""Painted sheets for each shot. Everything is laid out in frame pixels (1920x1080) plus a margin,
at the depth where the camera will meet it. y grows downwards here, as on paper."""
import math
import numpy as np, cv2
from brush import *

W, H, PAD = 1920, 1080, 120
def sheet(seed=0, fill=None): return Sheet(W + 2 * PAD, H + 2 * PAD, seed, fill)
def G(seed, scale, oct_=4, stretch=(1, 1)): return fbm((H + 2 * PAD, W + 2 * PAD), scale, seed, oct_, stretch)
def at(P): return np.asarray(P, float) + PAD
C = {k: hexc(v) for k, v in dict(cream="#F6E7C1", sun="#FFE9AE", haze="#E3CF9C", hazeg="#B9B98C", blue="#8CA7A8", blueD="#66888E", cloud="#F4E4C2", cloudS="#A9ADA2", red="#A63E26", redD="#6B2419", redL="#D0603A", white="#EFE3C6", whiteD="#B3A88C", roof="#8A4630", roofD="#5A2C22", roofL="#BC6E46",
    leafD="#1F2A1C", leafM="#3E4C26", leafL="#7F8A34", leafG="#CDB756", olive="#6B7134", grassD="#26351F", grassM="#5B6A2B", grassL="#A3A03F", grassG="#D9BE62", straw="#C79A45", strawL="#EBCB7C", earth="#5B432C", earthD="#33261A", wood="#8A6E4E", woodL="#C9A777", woodD="#3E2E21",
    poppy="#D8452A", poppyD="#8E2419", corn="#4C6FB1", cornD="#2C4478", daisy="#F7EED8", teal="#2E6E6A", deep="#1F5451", night="#12302F", gold="#E3C567", skin="#D79A6E", skinD="#96583C", navy="#2D4850", navyD="#172A30", shirt="#EADBB8", shirtD="#A8987A").items()}

# ---------------------------------------------------------------- sky and woods
def sky(S, sun, top, mid, low, clouds=(), seed=1, stroke=46):
    """Wide wet strokes, warm round the sun; clouds are built up from lit and shaded puffs."""
    h, w = S.h, S.w; y, x = np.mgrid[0:h, 0:w].astype(np.float32); t = sm(y, 0, PAD + sun[2]); u = mix(np.broadcast_to(top, (h, w, 3)), mid, sm(t, 0, .55)); u = mix(u, low, sm(t, .5, 1.)); d = np.hypot((x - sun[0] - PAD) / 1.5, y - sun[1] - PAD); u = mix(u, C["sun"], .85 * np.exp(-(d / 260) ** 1.3)); u = u * (1 + (.10 * (fbm((h, w), 240, seed, 4, (2.6, 1)) - .5))[..., None]); r = S.rng
    def field(px, py): return -.10 + .22 * np.sin(px * .0021 + py * .004)
    out = repaint(u.astype(np.float32), (stroke * 1.6, stroke), field, seed, .85, .05, .016, .008, .012, 4.2); S.c[..., :3] = out; S.c[..., 3] = 1
    for cx, cy, cw, ch, k in clouds:                                 # shade first, then body, then the lit crest
        n = int(26 * k); S0 = S.c.copy(); a = r.uniform(-1, 1, n); px = cx + PAD + a * cw; py = cy + PAD - (1 - np.abs(a) ** 1.7) * ch * r.uniform(.05, .95, n); q = r.uniform(.28, .62, n) * ch
        for i in np.argsort(py): R = q[i]; lit = unit2(sun[0] + PAD - px[i], sun[1] + PAD - py[i]); [S.dabs(px[i] + r.normal(0, R * .55, m) + lit[0] * o * R + 0, py[i] + r.normal(0, R * .38, m) + lit[1] * o * R, r.normal(-.05, .5, m), R * L_, R * W_, c, al, bend=.12, tv=.045, jit=.014, hue=.008) for m, o, L_, W_, c, al in ((7, -.25, 1.5, .55, mix(C["cloudS"], low, .30), .60), (7, .18, 1.2, .46, mix(C["cloud"], low, .25), .72), (4, .55, .9, .30, C["cream"], .85))]
        S.dabs(cx + PAD + r.uniform(-1.2, 1.2, 26) * cw, cy + PAD + r.normal(6, 7, 26), r.normal(0, .06, 26), r.uniform(120, 300, 26), r.uniform(8, 20, 26), mix(low, C["cloudS"], .25), .55, tv=.04)
    if clouds: S.c[..., :3] = repaint(cv2.GaussianBlur(S.c[..., :3], (0, 0), 7), (34, 19), field, seed + 3, .85, .05, .012, .006, .012, 2.6)
    return S
def unit2(a, b): n = math.hypot(a, b) + 1e-6; return a / n, b / n

def crown(S, blobs, pal, size, sun=(-.6, -.8), dens=1., leaf=1.9, rim=.6, loose=.16, haze=None, hz=0.):
    """Foliage as a painter blocks it in: a dark mass, then middle, light and a few glowing leaves, clump by clump."""
    r = S.rng; pal = [mix(c, haze, hz) if haze is not None else c for c in pal]; sun = np.array(sun) / np.hypot(*sun)
    for bx, by, br, *ry in blobs:
        ry = ry[0] if ry else br * .82; k = dens * br * ry / size ** 2
        def put(n, lo, hi, col, sz, spread=1., a=.96, jit=.05):
            n = int(n); th = r.uniform(0, 2 * math.pi, n * 3); q = np.sqrt(r.uniform(0, 1, n * 3)) * spread; px, py = np.cos(th) * q, np.sin(th) * q; l = px * sun[0] + py * sun[1] + r.normal(0, .16, n * 3); ok = np.where((l > lo) & (l < hi))[0][:n]; px, py, th = px[ok], py[ok], th[ok]
            S.dabs(bx + PAD + px * br, by + PAD + py * ry, th + r.normal(0, .75, len(ok)), size * leaf * sz * r.uniform(.7, 1.3, len(ok)), size * sz * r.uniform(.7, 1.25, len(ok)), col, a, bend=r.normal(0, .35, len(ok)), tv=.05, jit=jit, hue=.014)
        put(6.5 * k, -9, 9, pal[0], 1.25, 1.0); put(1.6 * k, -9, 9, pal[0], .75, 1. + loose); put(3.4 * k, -.25, 9, pal[1], 1.0, .96); put(2.4 * k, .22, 9, pal[2], .8, .96)
        if rim: put(1.5 * k * rim, .52, 9, pal[3], .58, 1.0 + loose * .4)

def trunk(S, P, w, pal, sun=-1, knots=6, ink=2.6):
    """Bark: long strokes, light on the sun side, ink on the shade side."""
    P = spline(at(P), 14); w = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(w)), w); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-6; N = np.column_stack([-T[:, 1], T[:, 0]]); N *= np.sign(N[:, :1] + 1e-9) ; poly = np.vstack([P - N * w[:, None] / 2, (P + N * w[:, None] / 2)[::-1]]); m = S.frisket(poly, .8); S.fill(m, pal[0]); r = S.rng; n = int(len(P) * max(w.mean() / 7, 4)); i = r.integers(0, len(P), n); v = r.uniform(-.5, .5, n); L = -v * 2 * -sun; c = np.where((v * sun > .22 + r.normal(0, .06, n))[:, None], pal[2], np.where((v * sun > -.05 + r.normal(0, .1, n))[:, None], pal[1], pal[0]))
    S.dabs(P[i, 0] + N[i, 0] * v * w[i], P[i, 1] + N[i, 1] * v * w[i], np.arctan2(T[i, 1], T[i, 0]) + r.normal(0, .07, n), np.clip(w[i] * 1.6, 14, 90) * r.uniform(.6, 1.4, n), np.clip(w[i] * .16, 2.2, 16) * r.uniform(.6, 1.4, n), c, .92, tv=.08, jit=.05, mask=m)
    if ink: e = P + N * w[:, None] / 2 * -sun; S.ink(e[::6], ink, a=.8); e = P + N * w[:, None] / 2 * sun; S.ink(e[::6], ink * .7, a=.55)
    return m
def spruce(S, x, base, h, w, cD, cL, sun=-1):
    """Drooping tiers of boughs, widest at the foot, sun on one flank."""
    r = S.rng; x, base = x + PAD, base + PAD; S.dabs([x], [base - h * .47], [math.pi / 2], [h * 1.0], [max(3, w * .06)], cD * .8, 1.); n = max(9, int(h / 9))
    for k in range(n):
        t = (k + .7) / n; yy = base - h * (1 - t); ww = w * .5 * t ** .9 * r.uniform(.86, 1.12); m = 5 + int(ww / 6); s = r.choice([-1, 1], m); u = r.uniform(0, 1., m); S.dabs(x + s * u * ww * .60, yy + u * ww * .30 + r.normal(0, 2, m), np.where(s > 0, .55, math.pi - .55) + r.normal(0, .2, m), np.maximum(ww * .75 * r.uniform(.6, 1.2, m), 8), np.maximum(h * .042, 4) * r.uniform(.7, 1.3, m), cD, .95, bend=.35 * s, tv=.05, jit=.06)
        q = 1 + m // 3; u = r.uniform(.25, .95, q); S.dabs(x + sun * u * ww * .72, yy + u * ww * .30 - 1, math.pi / 2 - sun * 1.0 + r.normal(0, .18, q), np.maximum(ww * .42, 6), np.maximum(h * .022, 2.6), cL, .9, tv=.05, jit=.05)
def wood_edge(S, y0, y1, n, cD, cL, hr, seed=0, xs=(-PAD, W + PAD), size=20):
    """A far line of round trees, soft masses."""
    r = S.rng
    for x in np.sort(r.uniform(*xs, n)): R = r.uniform(*hr); crown(S, [(x + r.normal(0, R * .5), y0 - R * r.uniform(.3, .9), R * r.uniform(.6, .9)) for _ in range(3)], (cD, mix(cD, cL, .45), cL, cL), size, rim=.3, dens=.8)
    S.dabs(r.uniform(0, S.w, 160), r.uniform(y0, y1, 160) + PAD, r.normal(0, .1, 160), 130, 26, cD, .95)

# ---------------------------------------------------------------- ground and plants
def meadow(S, y0, y1, cols, blade=16, n=9000, shade=None, tilt=.0, edge=6):
    """Grass seen from low down: short upward strokes, row by row towards us, in sun and in shade."""
    r = S.rng; y = np.sort(r.uniform(0, 1, n) ** 1.0) * (y1 - y0) + y0; x = r.uniform(-PAD, W + PAD, n); k = np.clip((y - y0) / (y1 - y0), 0, 1); nz = G(int(r.integers(1e6)), 170, 3, (2.6, .6))[np.clip(y + PAD, 0, H + 2 * PAD - 1).astype(int), np.clip(x + PAD, 0, W + 2 * PAD - 1).astype(int)] + r.normal(0, .12, n)
    c = np.where((nz < .38)[:, None], cols[0], np.where((nz < .66)[:, None], cols[1], cols[2])); s = 0 if shade is None else shade(x, y); c = mix(c, cols[3], np.broadcast_to(s, (n,)).astype(np.float32)); hh = blade * (.6 + .9 * k); S.dabs(x + PAD, y + PAD, -math.pi / 2 + tilt + r.normal(0, .30, n), hh * r.uniform(.7, 1.5, n), hh * .22 * r.uniform(.7, 1.4, n), c, .95, bend=r.normal(0, .5, n), tv=.05, jit=.06, hue=.014)
def ground(S, y0, y1, hor, colf, n=9000, blade=.16, seed=0, xs=(-PAD, W + PAD), flowers=0.):
    """Meadow on a level plane seen from above. blade = stroke height as a share of the distance below the horizon. colf(x, y) = colours."""
    r = np.random.default_rng(seed + 77); u = r.uniform(0, 1, n); a, b = 1 / (y0 - hor), 1 / (y1 - hor); y = np.sort(hor + 1 / (a + (b - a) * u ** .62)); x = r.uniform(*xs, n); k = y - hor; h = np.maximum(k * blade, 5) * r.uniform(.7, 1.5, n); S.dabs(x + PAD, y + PAD - h * .4, -math.pi / 2 + r.normal(.06, .30, n), h, np.maximum(h * .26, 2.2) * r.uniform(.7, 1.4, n), colf(x, y), .95, bend=r.normal(0, .5, n), tv=.05, jit=.07, hue=.014)
    if flowers: m = int(flowers); i = r.integers(0, n, m); c = np.array([C[q] for q in ("poppy", "poppy", "daisy", "daisy", "corn", "gold")])[r.integers(0, 6, m)]; S.dabs(x[i] + PAD, y[i] + PAD - h[i] * .8, r.uniform(-.4, .4, m), np.maximum(k[i] * .050, 3.4), np.maximum(k[i] * .034, 2.6), c, .95, tv=.06)
def stems(S, x, y, h, w, lean, root, tip, n=9, bend=.35, a=1., edge=-.6):
    """Tapering blades or reeds, each its own curve. x, y = foot."""
    r = S.rng; m = len(x); t = np.linspace(0, 1, n); an = lean + r.normal(0, .06, m); bd = bend * r.normal(.8, .5, m) * np.sign(lean + r.normal(0, .12, m)); ang = an[:, None] + bd[:, None] * t[None] ** 1.7; dl = (h / (n - 1))[:, None]; dx = np.c_[np.zeros(m), np.cumsum(np.sin(ang[:, :-1]) * dl, 1)]; dy = np.c_[np.zeros(m), np.cumsum(np.cos(ang[:, :-1]) * dl, 1)]; ww = np.asarray(w)[:, None] * (1 - t[None] ** 1.6) ** .75 * (.55 + .45 * np.sin(np.clip(t * 1.6 + .25, 0, math.pi / 2)))[None]
    P = np.stack([x[:, None] + PAD + dx, y[:, None] + PAD - dy, np.maximum(ww, .7)], -1); S.blades(P, root, tip, a, edge); return P
def ink_stems(S, P, every=5, w=1.8, a=.7):
    """The pen follows one side of some of the blades."""
    for p in P[::every]: s = S.rng.choice([-1, 1]); q = p[:, :2] + np.column_stack([p[:, 2] * .5 * s, np.zeros(len(p))]); S.ink(q[::2], w, a=a, wob=.25)
def poppy(S, x, y, R, ang=0., side=True, col="poppy"):
    """Seen from the side and a little above: back petals, a dark heart, two broad front petals like a cup."""
    r = S.rng; c, d = C[col], C[col + "D"]; L = mix(c, hexc("#FFB36B"), .55); tn = [mix(d, c, .35), c, L]; ca, sa = math.cos(ang), math.sin(ang)
    def petal(P, t, k): Q = np.array(P) + r.normal(0, .035, (len(P), 2)); shape(S, [(x + R * (a * ca - b * sa), y + R * (a * sa + b * ca)) for a, b in Q], t, R * .22, k, (-.6, -.7), max(1.1, R * .035), split=-.05)
    petal([(-.1, .1), (-.75, -.1), (-.98, -.55), (-.62, -.86), (-.1, -.78), (.12, -.3)], [mix(d, c, .2), mix(d, c, .75), c], .6); petal([(.1, .1), (.72, -.08), (.95, -.5), (.62, -.84), (.08, -.74), (-.1, -.3)], [mix(d, c, .2), mix(d, c, .75), mix(c, L, .4)], 2.4)
    S.dabs(x + PAD + r.normal(0, R * .16, 9), y + PAD - R * .30 + r.normal(0, R * .08, 9), r.uniform(0, 3, 9), R * .30, R * .16, hexc("#20130F"), .95)
    petal([(-.05, .32), (-.60, .22), (-.92, -.14), (-.72, -.40), (-.28, -.24), (.10, -.12), (.16, .18)], tn, 2.6); petal([(.02, .34), (.52, .26), (.90, -.06), (.76, -.38), (.34, -.26), (-.02, -.06), (-.10, .20)], [mix(d, c, .5), mix(c, L, .25), L], .5)
def cornflower(S, x, y, R):
    r = S.rng; x, y = x + PAD, y + PAD; a = np.linspace(0, 2 * math.pi, 9, endpoint=False) + r.uniform(0, 1); S.dabs(x + np.cos(a) * R * .55, y + np.sin(a) * R * .42, a, R * .95, R * .34, np.where((np.sin(a) < .1)[:, None], mix(C["corn"], hexc("#9DB7E8"), .35), C["corn"]), 1., tv=.1, jit=.06); S.dabs(x + r.normal(0, R * .1, 4), y + r.normal(0, R * .1, 4), r.uniform(0, 3, 4), R * .34, R * .16, C["cornD"], .95)
def daisy(S, x, y, R):
    r = S.rng; x, y = x + PAD, y + PAD; a = np.linspace(0, 2 * math.pi, 12, endpoint=False) + r.uniform(0, 1); S.dabs(x + np.cos(a) * R * .58, y + np.sin(a) * R * .40, np.arctan2(np.sin(a) * .7, np.cos(a)), R * .85, R * .28, np.where((np.sin(a) < .3)[:, None], C["daisy"], mix(C["daisy"], C["blueD"], .35)), 1., tv=.05); S.dabs([x, x + 1], [y, y - R * .06], [0, .5], R * .46, R * .32, [hexc("#C98A22"), hexc("#F0BE48")], 1.)

# ---------------------------------------------------------------- built things
def panel(S, P, cols, size, ang, light=None, ink=2.4, wear=None, asp=5., edges=None, wob=.7, dens=1.5):
    """A painted plane: strokes along ang in shade/mid/light tones, optional chips of old paint, pen round the edge."""
    P = at(P); m = S.frisket(P, wob); S.fill(m, cols[0]); r = S.rng; nz = lambda x, y: r.uniform(0, 1, len(x)) if light is None else light(x - PAD, y - PAD) + r.normal(0, .12, len(x)); S.cover(m, lambda x, y: (lambda v: np.where((v > .66)[:, None], cols[2], np.where((v > .33)[:, None], cols[1], cols[0])))(nz(x, y)), size, ang, .92, dens, asp, .05, tv=.07, jit=.04, hue=.014)
    if wear is not None: S.cover(m, wear[0], size * .8, ang, .9, wear[1], 2.2, .15, tv=.05)
    if ink:
        for i in range(len(P)) if edges is None else edges: S.ink([P[i], P[(i + 1) % len(P)]], ink, wob=.7, taper=.45)
    return m
def quad(A, B, D, u, v):
    """Point at (u, v) in the parallelogram A, A+B, A+D."""
    return np.asarray(A, float) + np.asarray(B, float) * u + np.asarray(D, float) * v
def cottage(S, x, y, k, hz=.0, hcol=None, sun=-1):
    """The red farmhouse, three-quarter view: sunlit gable, planks, white corners, tiles, chimney. (x, y) = foot of the near corner, k = px per m."""
    f = lambda c: mix(C[c] if isinstance(c, str) else c, C["haze"] if hcol is None else hcol, hz); p = lambda u, v, z=0.: (x + k * (u * .98 - v * .52), y - k * (z + u * .010 + v * .030)); L, D, Hh, R = 9.4, 5.6, 2.9, 2.35; r = S.rng   # u along the front, v into the gable, z up
    panel(S, [p(0, 0), p(0, D), p(0, D, Hh), p(0, D / 2, Hh + R), p(0, 0, Hh)], [f("red"), f(mix(C["red"], C["redL"], .6)), f("redL")], k * .16, math.pi / 2, wear=(f(mix(C["redL"], C["strawL"], .4)), .12), ink=2.); panel(S, [p(0, 0), p(L, 0), p(L, 0, Hh), p(0, 0, Hh)], [f("redD"), f(mix(C["redD"], C["red"], .55)), f("red")], k * .16, math.pi / 2, wear=(f(mix(C["red"], C["wood"], .5)), .10), ink=2.)
    for i in np.arange(.35, L, .36): S.ink([at(p(i, 0, .05)), at(p(i, 0, Hh))], 1.2, a=.30 * (1 - hz), wob=.3)
    for i in np.arange(.35, D, .40): S.ink([at(p(0, i, .05)), at(p(0, i, Hh + R * (1 - abs(i / D * 2 - 1))))], 1.2, a=.26 * (1 - hz), wob=.3)
    wh = lambda P, sh=.3, i=1.6: panel(S, P, [f(mix(C["white"], C["whiteD"], sh + .2)), f(mix(C["white"], C["whiteD"], sh)), f("white")], k * .09, math.pi / 2, ink=i)
    for u in (0, L - .24): wh([p(u, 0), p(u + .24, 0), p(u + .24, 0, Hh), p(u, 0, Hh)], .45)
    wh([p(0, 0), p(0, .3), p(0, .3, Hh + .1), p(0, 0, Hh)], 0.); wh([p(0, D - .3), p(0, D), p(0, D, Hh), p(0, D - .3, Hh + .2)], 0.)
    def window(q, w, z0, z1, warm):
        wh([q(-w / 2 - .14, z0 - .14), q(w / 2 + .14, z0 - .14), q(w / 2 + .14, z1 + .14), q(-w / 2 - .14, z1 + .14)], .25); g = [hexc("#26383B"), hexc("#3F5556"), hexc("#C9B277") if warm else hexc("#8FA39B")]; panel(S, [q(-w / 2, z0), q(w / 2, z0), q(w / 2, z1), q(-w / 2, z1)], [f(c) for c in g], k * .16, -.9, ink=1.2, light=lambda a, b: np.full(len(a), .45 if warm else .28)); c = f(mix(C["white"], C["whiteD"], .15)); [S.ink([at(q(a, z0)), at(q(a, z1))], k * .07, c, .95, .1, .2) for a in (0,)]; [S.ink([at(q(-w / 2, z)), at(q(w / 2, z))], k * .055, c, .95, .1, .2) for z in (z0 + (z1 - z0) * .33, z0 + (z1 - z0) * .66)]
    for u in (1.7, 3.35, 6.55, 8.05): window(lambda a, z, u=u: p(u + a, 0, z), .86, 1.0, 2.25, u < 3)
    window(lambda a, z: p(0, D / 2 + a, z), .95, 1.0, 2.3, True); window(lambda a, z: p(0, D / 2 + a, z), .6, 3.35, 4.2, True); wh([p(4.35, 0), p(5.55, 0), p(5.55, 0, 2.35), p(4.35, 0, 2.35)], .3); panel(S, [p(4.52, 0, .1), p(5.38, 0, .1), p(5.38, 0, 2.18), p(4.52, 0, 2.18)], [f("deep"), f("teal"), f(mix(C["teal"], C["white"], .2))], k * .14, math.pi / 2, ink=1.4)
    e = .38; roof = [p(-e, -e, Hh - .30), p(L + e, -e, Hh - .30), p(L + e, D / 2, Hh + R + .08), p(-e, D / 2, Hh + R + .08)]; far = [p(-e, D + e, Hh - .30), p(-e, D / 2, Hh + R + .08), p(-e + .22, D / 2, Hh + R + .08), p(-e + .22, D + e, Hh - .30)]; panel(S, far, [f("white")] * 3, 5, .6, ink=1.6)
    panel(S, roof, [f("roofD"), f("roof"), f("roofL")], k * .20, .03, light=lambda a, b: .75 - (a - x) / (k * 11) * .55 + .0 * b, wear=(f(mix(C["roof"], C["olive"], .65)), .16), ink=2.2, asp=2.); a_, b_, d_ = np.array(roof[0]), np.array(roof[1]), np.array(roof[3])
    for t in np.linspace(.12, .95, 8): S.ink([at(a_ + (d_ - a_) * t), at(b_ + (np.array(roof[2]) - b_) * t)], 1.3, a=.30 * (1 - hz), wob=.9)
    wh([p(-e, -e, Hh - .42), p(-e, D / 2, Hh + R - .06), p(-e, D / 2, Hh + R + .12), p(-e, -e, Hh - .26)], 0.); c0 = lambda du, dv, z: p(3.1 + du, D / 2 + dv, Hh + R + z); panel(S, [c0(0, 0, -.45), c0(.95, 0, -.45), c0(.95, 0, 1.0), c0(0, 0, 1.0)], [f("roofD"), f("roof"), f(mix(C["roof"], C["redL"], .4))], k * .12, 0., ink=1.8); panel(S, [c0(0, 0, -.3), c0(0, .7, -.2), c0(0, .7, 1.0), c0(0, 0, 1.0)], [f("roofL"), f(mix(C["roofL"], C["strawL"], .4))] + [f("strawL")], k * .12, 0., ink=1.6); return c0(.4, .3, 1.0)
def smoke(S, x, y, h, col, a=.30, drift=1.):
    r = S.rng; n = 46; t = np.linspace(0, 1, n); px = x + drift * (t ** 1.5 * h * .55 + 16 * np.sin(t * 7)); py = y - t * h; S.dabs(px + PAD + r.normal(0, 3 + 20 * t), py + PAD, -math.pi / 2 + .6 * t + r.normal(0, .5, n), 26 + 120 * t, 12 + 50 * t, col, a * (1 - t) ** .7, bend=r.normal(0, .5, n), tv=.03, jit=.01)

# ---------------------------------------------------------------- figures in the middle distance
def shape(S, P, cols, size, ang, sun=(-.7, -.7), ink=2., closed=True, k=8, split=.12, wob=.3, dens=2.):
    """A rounded form in two or three hard tones, lit from sun, with a pen outline."""
    P = spline(at(P), k, True) if closed else at(P); m = S.frisket(P, wob); S.fill(m, cols[0]); c = P.mean(0); e = np.ptp(P, 0) / 2 + 1e-3; s = np.array(sun) / np.hypot(*sun); S.cover(m, lambda x, y: (lambda v: np.where((v > split + .42)[:, None], cols[2], np.where((v > split)[:, None], cols[1], cols[0])))(((x - c[0]) / e[0] * s[0] + (y - c[1]) / e[1] * s[1]) + S.rng.normal(0, .07, len(x))), size, ang, .95, dens, 2.4, .25, tv=.05, jit=.03, hue=.010)
    if ink: S.ink(np.vstack([P[::4], P[:1]]), ink, wob=.35, taper=.35, a=.85)
    return m
def inset(S, fn, x, y, k, box, ss=2.5, **kw):
    """Paint a small thing large and shrink it, so that the brush stays finer than the thing. box = left, top, right, bottom in metres round (x, y)."""
    l, t, r, b = (v * k for v in box); w, h = int(r + l), int(t + b); T = Sheet(w * ss, h * ss, int(S.rng.integers(1e6))); fn(T, l * ss - PAD, t * ss - PAD, k * ss, **kw); q = cv2.resize(T.c, (w, h), interpolation=cv2.INTER_AREA); U = Sheet(w, h); U.c = q; x0, y0 = int(round(x + PAD - l)), int(round(y + PAD - t)); return S.over(U, x0, y0)
def farmer_seated(S, x, y, k, bare=False):
    """An older farmer on the edge of the jetty, phone in hand, legs hanging. Looks right. (x, y) = seat, k = px per m."""
    q = lambda P: [(x + a * k, y - b * k) for a, b in P]; z = k * .034; iw = max(1.4, k * .0095); sh = [hexc("#A08A68"), hexc("#E0CDA4"), hexc("#FFF0CC")]; tr = [C["navyD"], C["navy"], hexc("#56757A")]; sk = [hexc("#A8643F"), hexc("#D8966A"), hexc("#F3BE8E")]; bt = [hexc("#2A1C14"), hexc("#5A3A26"), hexc("#94663F")]; cap = [hexc("#123230"), hexc("#23595A"), hexc("#5B8C82")]; bd = [hexc("#6B5138"), hexc("#A58A66"), hexc("#D9C39A")]; far = lambda c: [v * .78 for v in c]
    P = lambda pts, col, ang=1.2, sz=1., split=.12, ink=1., k_=8: shape(S, q(pts), col, z * sz, ang, (-.75, -.62), iw * ink, True, k_, split, .25, 2.4)
    leg = lambda dx, dy, t, f: (P([(.415 + dx, -.16), (.545 + dx, -.16), (.525 + dx, -.30), (.505 + dx, -.44), (.60 + dx, -.50), (.665 + dx, -.535), (.62 + dx, -.555), (.44 + dx, -.55), (.42 + dx, -.46), (.425 + dx, -.32)], f, 1.45, .7), P([(.40 + dx, -.13), (.565 + dx, -.13), (.575 + dx, -.215), (.405 + dx, -.215)], [mix(c, hexc("#8FB0AE"), .35) for c in t], .1, .7)) if bare else P([(.42 + dx, -.36), (.565 + dx, -.36), (.60 + dx, -.42), (.71 + dx, -.46), (.75 + dx, -.515), (.69 + dx, -.545), (.44 + dx, -.54), (.41 + dx, -.46)], [c * (.8 if dx else 1.) for c in bt], .1, .8)
    if bare: leg(-.075, 0, far(tr), far(sk))
    P([(.04, .13), (.24, .15), (.43, .14), (.505, .06), (.50, -.12)] + ([(.49, -.17), (.36, -.17)] if bare else [(.485, -.38), (.365, -.38)]) + [(.362, -.10), (.33, -.02), (.10, -.03)], far(tr), 1.4)
    if not bare: leg(-.075, 0, tr, sk)
    P([(.02, .44), (.12, .36), (.20, .27), (.31, .31), (.33, .36), (.21, .345), (.13, .44), (.06, .50)], far(sh), .6)                       # far arm
    if bare: leg(0, 0, tr, sk)
    P([(-.13, .02), (-.03, .155), (.22, .165), (.46, .165), (.56, .08), (.555, -.10)] + ([(.553, -.155), (.418, -.155)] if bare else [(.565, -.38), (.425, -.39)]) + [(.415, -.10), (.37, -.01), (.10, -.035), (-.10, -.04)], tr, .05, 1., .2)
    if not bare: leg(0, 0, tr, sk)
    P([(-.15, .01), (-.205, .18), (-.20, .38), (-.125, .525), (.0, .575), (.095, .54), (.145, .42), (.155, .25), (.14, .10), (.13, .0)], sh, 1.3, 1., .0); [S.ink(at(q(l)), iw * .8, a=.45) for l in ([(-.17, .10), (-.08, .13), (.01, .10)], [(-.18, .20), (-.10, .24)], [(.11, .20), (.05, .16)])]
    b1 = [(-.105, .02), (-.115, .25), (-.075, .46), (-.02, .57)]; S.ink(at(q(b1)), k * .040, hexc("#4E2917"), 1., .05, .2); S.ink(at(q([(a - .004, b + .004) for a, b in b1])), k * .020, hexc("#A65F36"), .95, .2, .2)
    P([(-.02, .52), (-.035, .66), (.10, .68), (.10, .53)], far(sk), 1.4, .8); P([(-.06, .55), (-.045, .60), (.06, .585), (.115, .535), (.07, .515), (-.03, .52)], sh, .2, .7)      # neck, collar
    P([(-.055, .68), (-.05, .80), (.03, .86), (.14, .85), (.183, .80), (.187, .755), (.225, .705), (.222, .686), (.186, .672), (.178, .62), (.12, .575), (.02, .59), (-.035, .63)], sk, 1.2, .8, -.05); P([(-.075, .74), (-.055, .80), (-.01, .79), (.0, .70), (-.03, .645), (-.065, .67)], bd, 1.3, .6, .0, .6)        # head, hair at the back
    P([(-.005, .69), (.02, .675), (.06, .655), (.115, .672), (.150, .690), (.196, .676), (.205, .650), (.192, .600), (.150, .555), (.085, .545), (.025, .575), (-.005, .63)], bd, 1.35, .55, .0, .8); S.ink(at(q([(.130, .647), (.165, .640), (.194, .646)])), iw * 1.0, hexc("#7A3A26"), .9); P([(.118, .690), (.150, .700), (.196, .688), (.216, .664), (.180, .660), (.140, .664)], bd, .2, .5, -.3, .7)     # beard, mouth, moustache
    P([(-.012, .745), (.018, .765), (.034, .735), (.022, .70), (.0, .69)], sk, 1.4, .5, .0, .9); S.ink(at(q([(.004, .74), (.018, .73), (.012, .71)])), iw * .6, a=.7); S.ink(at(q([(.122, .752), (.142, .742), (.162, .750)])), iw * 1.25, a=1.); S.ink(at(q([(.112, .782), (.140, .790), (.168, .778)])), iw * 1.7, bd[0], .95); S.dabs(*[[v] for v in at(q([(.085, .705)]))[0]], .3, k * .05, k * .032, hexc("#E08B62"), .55)
    P([(-.082, .775), (-.092, .86), (-.03, .925), (.07, .945), (.155, .905), (.198, .835), (.17, .805), (.05, .80), (-.03, .775)], cap, .2, .8, .05); P([(.12, .845), (.215, .825), (.275, .785), (.268, .770), (.19, .782), (.11, .805)], [c * .9 for c in cap], .3, .5, .0, .9); S.ink(at(q([(-.06, .80), (.04, .825), (.15, .83)])), iw * .8, a=.6)
    f = q([(.292, .285), (.352, .445), (.378, .436), (.318, .276)]); m = S.frisket(at(f), 0); S.fill(m, hexc("#151B1C")); S.ink(at(q([(.2905, .288), (.349, .443)])), iw * 2.1, hexc("#FFF2CF"), 1., .05, .05); [S.ink([at(f)[a], at(f)[(a + 1) % 4]], iw * .8, wob=.2) for a in range(1, 4)]
    P([(-.095, .45), (-.115, .33), (-.075, .20), (.0, .145), (.075, .165), (.085, .235), (.035, .30), (.02, .42), (-.03, .51)], sh, 1.2, 1., -.02); P([(.03, .15), (.045, .235), (.15, .285), (.255, .335), (.30, .315), (.285, .27), (.18, .205), (.09, .15)], sk, .4, .9, .02); P([(.055, .15), (.03, .24), (.075, .262), (.11, .17)], [c * .96 for c in sh], 1.3, .6, .0, .9)
    P([(.262, .325), (.292, .365), (.336, .358), (.352, .325), (.335, .285), (.292, .272), (.262, .29)], sk, .5, .6, .0); [S.ink(at(q([(.312, .278 + d), (.35, .295 + d)])), iw * .7, a=.75) for d in (.018, .036, .054)]
def boots(S, x, y, k):
    """A pair of worn boots, stood side by side."""
    for dx, m in ((.07, .75), (0, 1.)): c = [hexc(v) * m for v in ("#2A1C14", "#6A4630", "#A8784C")]; shape(S, [(x + (a + dx) * k, y - b * k) for a, b in [(-.06, .0), (-.065, .10), (-.055, .22), (.045, .225), (.05, .12), (.12, .085), (.185, .045), (.18, .0)]], c, k * .03, 1.2, (-.8, -.5), max(1.4, k * .009)); S.ink(at([(x + (a + dx) * k, y - .012 * k) for a in (-.06, .05, .18)]), k * .016, hexc("#1A110C"), .9, .2)
def dog_sitting(S, x, y, k):
    """A Danish-Swedish farm dog: white, tan patches, one ear up. Looks right."""
    q = lambda P: [(x + a * k, y - b * k) for a, b in P]; z = k * .035; wh = [hexc("#9C937C"), hexc("#E9DDC0"), hexc("#FFF7DF")]; tan = [hexc("#5C3820"), hexc("#A8683A"), hexc("#D99A58")]
    tl = at(q([(-.16, .04), (-.27, .03), (-.33, .10), (-.31, .17)])); S.ink(tl, k * .056, INK, .9, .4, .2); S.ink(tl, k * .040, wh[1], 1., .4, .2); shape(S, q([(-.17, .0), (-.20, .12), (-.13, .27), (-.02, .40), (.08, .43), (.13, .33), (.11, .18), (.12, .0), (.05, -.01), (-.02, .06), (-.05, .0)]), wh, z, 1.2, split=.05); shape(S, q([(-.18, .10), (-.13, .25), (-.03, .37), (.02, .30), (-.04, .20), (-.10, .10)]), tan, z, 1.1, ink=0, split=.1); shape(S, q([(.045, .0), (.06, .20), (.125, .20), (.12, .02), (.16, .015), (.16, -.015), (.05, -.015)]), wh, z * .7, 1.4, ink=1.6)
    shape(S, q([(.0, .47), (.02, .57), (.10, .61), (.17, .57), (.20, .52), (.29, .495), (.30, .45), (.24, .425), (.15, .42), (.07, .40)]), wh, z * .8, .6, split=.0); shape(S, q([(.0, .47), (.01, .57), (.09, .61), (.15, .575), (.13, .50), (.06, .45)]), tan, z * .7, 1., ink=0, split=.1); shape(S, q([(.03, .58), (.0, .50), (-.045, .43), (-.02, .55), (.0, .60)]), [c * .8 for c in tan], z * .6, 1.3, ink=1.6); S.dabs(at(q([(.295, .478)]))[:, 0], at(q([(.295, .478)]))[:, 1], 0, k * .04, k * .034, INK, 1.); S.dabs(at(q([(.165, .53)]))[:, 0], at(q([(.165, .53)]))[:, 1], 0, k * .028, k * .026, INK, 1.); S.ink(at(q([(.06, .42), (.13, .40), (.16, .42)])), k * .030, C["poppy"], 1., .2, .2)
def thermos(S, x, y, k):
    q = lambda P: [(x + a * k, y - b * k) for a, b in P]; g = [C["night"], C["teal"], hexc("#7FB3A0")]; panel(S, q([(-.05, 0), (.05, 0), (.05, .24), (-.05, .24)]), g, k * .03, math.pi / 2, light=lambda a, b: 1 - (a - x + .05 * k) / (.1 * k), ink=1.8); panel(S, q([(-.042, .245), (.042, .245), (.038, .33), (-.038, .33)]), [hexc("#8A7F6A"), hexc("#D7C9A6"), hexc("#FFF3D0")], k * .03, math.pi / 2, light=lambda a, b: 1 - (a - x + .04 * k) / (.08 * k), ink=1.6); panel(S, q([(.10, 0), (.17, 0), (.175, .085), (.095, .085)]), [hexc("#8E2A1C"), C["poppy"], hexc("#F48A5A")], k * .025, math.pi / 2, light=lambda a, b: 1 - (a - x - .1 * k) / (.07 * k), ink=1.5)
def bicycle(S, x, y, k, lean=0.):
    """Leaning old bicycle, drawn mostly with the pen. (x, y) = where the rear wheel meets the ground."""
    q = lambda a, b: at((x + a * k + b * lean * k, y - b * k)); R = .34; dk = hexc("#1E1B18"); fr = hexc("#8C2F20"); fl = hexc("#D66A3E")
    for cx in (0, 1.08):
        a = np.linspace(0, 2 * math.pi, 30); S.ink([q(cx + math.cos(b) * R, R + math.sin(b) * R) for b in a], k * .035, dk, .95, .05, .5); S.ink([q(cx + math.cos(b) * R * .9, R + math.sin(b) * R * .9) for b in a[8:20]], k * .012, C["strawL"], .7, .4, .3); [S.ink([q(cx, R), q(cx + math.cos(b) * R, R + math.sin(b) * R)], 1., a=.4) for b in np.linspace(0, 6.28, 13)[:-1]]
    J = dict(r=(0, R), f=(1.08, R), b=(.42, .29), s=(.30, .80), h=(.90, .86), hd=(.96, .66))
    for a, b in (("r", "b"), ("r", "s"), ("b", "s"), ("b", "hd"), ("s", "h"), ("h", "f")): S.ink([q(*J[a]), q(*J[b])], k * .040, fr, 1., .05, .3); S.ink([q(J[a][0] - .008, J[a][1] + .008), q(J[b][0] - .008, J[b][1] + .008)], k * .013, fl, .9, .2, .3)
    S.ink([q(.30, .80), q(.27, .93)], k * .03, dk); S.ink([q(.14, .955), q(.26, .965), q(.40, .935)], k * .075, hexc("#5C3A24"), 1., .5, .3); S.ink([q(.90, .86), q(.88, 1.0), q(.80, 1.04), q(.70, 1.0)], k * .032, dk, 1., .2, .3); S.ink([q(-.36, .42), q(-.24, .66), q(.0, .74), q(.24, .64)], k * .028, dk, .9, .2); S.dabs([q(-.05, .80)[0]], [q(-.05, .80)[1]], 0, k * .36, k * .05, C["woodD"], 1.)

def birds(S, P, k=1.):
    for x, y, s in P: s *= k; S.ink(at([(x - s, y - s * .30), (x - s * .45, y - s * .52), (x, y)]), s * .20, hexc("#3A342C"), .8); S.ink(at([(x, y), (x + s * .5, y - s * .46), (x + s * 1.05, y - s * .12)]), s * .18, hexc("#3A342C"), .8)
