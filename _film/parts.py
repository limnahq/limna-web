"""The other parts of the film, painted the same way as the pond: the drought, the app, the sensor and the end."""
import os, sys, subprocess
from shots import *
HERE = os.path.dirname(os.path.abspath(__file__))

class Part:
    """view, layers = [(name, painter, depth in metres, share of the lens blur)] from the back to the front; 'text' stands among them."""
    def __init__(s, view, layers, sun, words=None, glow=(.42, .76), logo=None, skip=None): s.view, s.layers, s.sun, s.words, s.glow, s.logo, s.skip = view, layers, sun, words, glow, logo, skip or [()] * len(words or [0])

# ---------------------------------------------------------------- 1. the dry summer
DV = View(352, 1.2, 3.6, 15.); DRY = [hexc("#5E4A24"), hexc("#94762F"), hexc("#C9A544"), hexc("#EFD27A")]; HD = hexc("#E9CC8C"); FX, FZ = 1420, 3.6
def dry_sky(): return sky(sheet(31), (330, 250, 260), hexc("#7FA8B0"), hexc("#C3CDB9"), hexc("#F6DFA8"), [(1420, 120, 300, 66, 1.2), (1000, 40, 240, 46, 1.), (260, 30, 260, 40, .8)], 7, 38)
def dry_far():
    S = sheet(32); r = S.rng; x = np.linspace(-PAD, W + PAD, 40); y = 326 + 9 * np.sin(x * .004 + 1); c = mix(hexc("#8C8A5C"), HD, .5); m = S.frisket(at(np.vstack([np.column_stack([x, y]), [(W + PAD, 380), (-PAD, 380)]])), 1.); S.fill(m, c); S.cover(m, c, 9, 0., .9, 1.6, 3.2, .3, tv=.04, jit=.05)
    for a, h in ((1010, 74), (1046, 96), (1640, 100), (1690, 130), (1735, 96), (1880, 120), (1930, 90)): spruce(S, a, 356, h, h * .8, mix(hexc("#4C5A38"), HD, .34), mix(hexc("#A3A552"), HD, .3))
    for a in np.r_[np.arange(-90, 980, 58), np.arange(1080, 1620, 66), np.arange(1780, 2050, 70)]: R = r.uniform(13, 24); crown(S, [(a + r.normal(0, R * .6), 352 - R * r.uniform(.3, 1.2), R * r.uniform(.7, 1.)) for _ in range(3)], [mix(q, HD, .3) for q in (hexc("#5A5A2C"), hexc("#8B8238"), hexc("#BFA648"), hexc("#EBD27A"))], 9, (-.7, -.6), rim=.4)
    inset(S, cottage, 1575, 354, 17, (4.4, 7.4, 10.6, 1.2), 2., hz=.16, hcol=HD); return S
def dry_shade(x, y):
    """The farmer's and the dog's long shadows away from the sun, and the shade of the birch over the near ground."""
    x, y = np.asarray(x, np.float32), np.asarray(y, np.float32); o = np.zeros(np.shape(x), np.float32)
    for a, b, l, w in ((FX - 130, 956, 760, 52), (1700, 968, 420, 26)): u = (x - a) / l; o = np.maximum(o, np.clip(1.3 - np.abs(y - b - u * 46) / (w * (1 - .35 * u)), 0, 1) * ((u > 0) & (u < 1)) * np.clip((1 - u) * 4, 0, 1))
    e = (y - 1000 - 26 * np.sin(x * .009)) / 60 + 1.2 * np.exp(-((x + 40) / 330) ** 2) * (y > 650) * np.clip((y - 640) / 200, 0, 1); return np.clip(np.maximum(o * 1.6, e + .35 * np.sin(x * .05 + y * .03) * np.sin(x * .021 - y * .06)), 0, 1)
def dry_land():
    """A field that has waited too long for rain: rows of thin stubble far off, cracked earth near."""
    S = sheet(33); r = S.rng; m = S.frisket(at([(-PAD, 353), (W + PAD, 353), (W + PAD, H + PAD), (-PAD, H + PAD)]), .8); S.fill(m, hexc("#A87C42")); nz = G(35, 170, 3, (3.4, .5)); far = hexc("#E3C172")
    def col(x, y): n = len(x); q = nz[np.clip(y, 0, S.h - 1).astype(int), np.clip(x, 0, S.w - 1).astype(int)] + r.normal(0, .06, n); Y = y - PAD; c = np.where((q < .40)[:, None], hexc("#8C6A34"), np.where((q < .60)[:, None], hexc("#B58A46"), hexc("#D2A95C"))); c = np.where((q < .30)[:, None], hexc("#94783C"), c); return mix(c, far, np.clip(1 - (Y - 352) / 90, 0, .75))
    for y0, y1, sz in ((353, 400, 5), (385, 480, 9), (460, 700, 17), (680, 1230, 30)): S.cover(S.frisket(at([(-PAD, y0), (W + PAD, y0), (W + PAD, y1), (-PAD, y1)]), .6), col, sz, 0., .9, 1.8, 3.4, .16, tv=.06, jit=.04)
    soil_cracks(S, DV, (-6.2, 6.2), (2.2, 9.6), dry_shade, 4, .36, .95, cols=("#84592F", "#B0834C", "#DDB276"))
    # rows of stubble that run in towards the farm
    n = 15000; z = 1 / r.uniform(1 / 70., 1 / 6.4, n); lane = np.round((r.uniform(-1.15, 1.15, n) * W / 2 / 1800 * z) / .62) * .62; x = W / 2 + 1800 * (lane + r.normal(0, .055, n)) / z; y = DV.y(z) + r.normal(0, .02, n) * 1800 / z; ok = r.random(n) < 1 - sm(1 / z, 1 / 9.5, 1 / 6.6); x, y, z = x[ok], y[ok], z[ok]; o = np.argsort(y); x, y, z = x[o], y[o], z[o]; k = DV.ppm(z); n = len(x); lit = r.random(n) < .42; hz = np.clip(z / 60, 0, .6); stems(S, x, y, k * r.uniform(.12, .26, n), np.maximum(k * .016, 1.5), r.normal(.04, .16, n), mix(np.broadcast_to(hexc("#5C421F"), (n, 3)), far, hz), mix(np.where(lit[:, None], hexc("#EBCB7C"), hexc("#B98C3E")), far, hz), 5)
    # tufts of dead grass in the cracks, in small groups
    cs = np.column_stack([r.uniform(-PAD, W + PAD, 60), 1 / r.uniform(1 / 7.5, 1 / 2.75, 60)]); i = r.integers(0, 60, 900); z = np.clip(cs[i, 1] + r.normal(0, .05, 900), 2.5, 9); x = cs[i, 0] + r.normal(0, .10, 900) * 1800 / z; y = DV.y(z); ok = ~((x > 880) & (x < 1700) & (y > 720)); x, y, z = x[ok], y[ok], z[ok]; o = np.argsort(y); x, y, z = x[o], y[o], z[o]; k = DV.ppm(z); n = len(x); s = dry_shade(x, y); P = stems(S, x, y, k * r.uniform(.06, .22, n), np.maximum(k * .012, 2.), r.normal(.06, .30, n), DRY[0] * .8, mix(np.where((r.random(n) < .4)[:, None], DRY[3], DRY[2]), hexc("#5A5A34"), .75 * s)); ink_stems(S, P, 7, 1.3, .55)
    for x, z in ((1.2, 25.), (-2.6, 21.), (4.9, 32.), (-9.5, 42.)): a, b = DV.px(x, 0, z); inset(S, bale, a, b, DV.ppm(z) * 1.15, (1., 1.7, 2.9, .4), 2.5)
    return S
def dry_people(still=True, **pose):
    S = sheet(34); k = DV.ppm(FZ); y = DV.y(FZ); r = S.rng
    for a, l, w in ((FX + 10, 520, 34), (1748, 190, 26)): S.dabs(a + PAD + r.uniform(-.5, .5, 30) * l, y + PAD + 2 + r.normal(0, w * .16, 30), 0., l * .22, w * .4, hexc("#4C3728"), .62, tv=.05)
    inset(S, dog_sitting, 1752, y + 4, k * .98, (.5, .8, .5, .15), 2., flip=True); inset(S, farmer_kneeling, FX, y, k, (.62, 1.42, .92, .1), 2., flip=True, **pose)
    cx = FX - .748 * k; inset(S, seedling, FX - .80 * k, y + 4, k * 1.05, (.25, .4, .25, .06), 2.5); S.dabs(cx + PAD + r.normal(-10, 30, 26), y + PAD + 7 + r.normal(0, 5, 26), 0., 34, 9, hexc("#5A3B25"), .8, tv=.05)
    if not still: return S
    [drop(S, cx + d, y - h * k, R) for h, R, d in ((.60, 10, 1), (.465, 13, 0), (.32, 11, -2))]
    for a, s in ((-15, -1), (14, 1), (3, -1)): S.ink(at([(cx + a, y - 4), (cx + a + s * 7, y - 20), (cx + a + s * 15, y - 23)]), 3.2, hexc("#F4FAEE"), .95, .6)
    return S
def dry_front():
    """Dry wheat right at the lens."""
    S = sheet(36); r = S.rng; n = 110; x = np.r_[r.uniform(-130, 270, n), r.uniform(1690, 2040, n)]; h = np.r_[r.uniform(170, 520, n) * np.clip(1.25 - (x[:n] + 130) / 420, .3, 1), r.uniform(120, 340, n)]; o = np.argsort(-h); dk = (hexc("#1E180E"), hexc("#5E4620"), hexc("#C79C48")); wheat(S, x[o], np.full(2 * n, 1165.) + r.uniform(-10, 40, 2 * n), h[o], r.uniform(6, 11, 2 * n), .05, 2., dk, 4); poppy(S, 262, 1002, 36, .2); S.ink(at([(250, 1190), (252, 1090), (262, 1008)]), 5, hexc("#5E5A2A"), 1., .1); return S
def dry_leaves():
    """A thirsty birch hangs its yellow leaves into the corner."""
    S = sheet(37); r = S.rng; tw = hexc("#33261A")
    for P, w in (([(2080, -40), (1900, 24), (1700, 34), (1540, 10)], 12), ([(1880, 28), (1846, 90), (1838, 170)], 6), ([(1990, 0), (1960, 90), (1950, 220)], 7), ([(1710, 34), (1690, 80), (1684, 120)], 5)):
        Q = spline(at(P), 12); S.ink(at(P), w, tw, 1., .8, 1.)
        for p in Q[4:]:
            for _ in range(2): a = r.uniform(1.1, 2.1); x, y = p + r.normal(0, 11, 2) + (0, 16); c = [hexc("#5F4A1C"), hexc("#A67F2A"), hexc("#D9AE3F"), hexc("#F3D679")][r.choice(4, p=(.25, .32, .28, .15))]; S.dabs([x], [y], [a], [r.uniform(30, 48)], [r.uniform(17, 26)], c, 1., bend=r.normal(0, .3), tv=.08)
    return S

# ---------------------------------------------------------------- 2. the app decides
AV = View(240, 3.6, .46, 2.0); GUN = (318, 26.); HA = hexc("#E2D198")
def app_sky(): return sky(sheet(41), (420, 120, 240), hexc("#7FA9B4"), hexc("#C3D0BF"), hexc("#F6DFA8"), [(1500, 70, 280, 60, 1.2), (1000, 40, 220, 44, 1.)], 13, 36)
def app_far():
    """A dark wood for the water to shine against, the farm to the left of it."""
    S = sheet(42); r = S.rng
    for a, h in ((-60, 200), (20, 150), (560, 214), (640, 260), (716, 224), (1010, 250), (1090, 210), (1420, 230), (1500, 270), (1580, 220), (1790, 250), (1870, 210)): spruce(S, a, 318, h, h * .84, mix(hexc("#33472F"), HA, .16), mix(hexc("#8E9446"), HA, .16))
    dk = [mix(q, HA, .10) for q in (hexc("#26351F"), hexc("#45552A"), hexc("#7C8236"), hexc("#D8BE58"))]
    for a in np.r_[np.arange(370, 1290, 84), np.arange(1360, 2060, 96), -100.]: R = r.uniform(48, 78); crown(S, [(a + r.normal(0, R * .4), 300 - R * r.uniform(.5, 1.7), R * r.uniform(.7, 1.)) for _ in range(4)], dk, 13, (-.75, -.6), rim=.3)
    m = S.frisket(at([(300, 262), (1300, 256), (1330, 262), (2050, 250), (2050, 322), (290, 322)]), 2.); S.fill(m, dk[0]); S.cover(m, lambda a, b: np.where((r.random(len(a)) < .3)[:, None], dk[1], dk[0]), 13, -.6, .95, 1.6, 2., .8, tv=.05, jit=.05); crown(S, [(300, 250, 44), (268, 274, 36), (330, 284, 34)], dk, 11, (-.75, -.6)); inset(S, cottage, 62, 322, 18.5, (4.4, 7.4, 10.6, 1.2), 2., hz=.08, hcol=HA); smoke(S, 62 + 18.5 * 1.82, 322 - 18.5 * 6.38, 130, hexc("#C9C4B2"), .45, 1.); crown(S, [(a, 322, r.uniform(9, 18)) for a in np.linspace(-110, 2030, 60)], dk, 7, (-.7, -.6)); return S
def app_wet(X, z, on=1.):
    """How far the water has reached: 1 where the crop has drunk."""
    return on * sm(X, -7.5, -3.) * (1 - sm(X, 13., 20.)) * sm(z, 11., 14.) * (1 - sm(z, 34., 39.))
def app_dry(): return app_land(0.)
def app_land(on=1.):
    """Potatoes in long rows, a strip of ripe wheat behind, the watered part deep and green, the rest pale and thirsty."""
    S = sheet(43); r = S.rng; m = S.frisket(at([(-PAD, 318), (W + PAD, 318), (W + PAD, H + PAD), (-PAD, H + PAD)]), .8); S.fill(m, hexc("#6E5535")); n = 9000; y = 318 + 100 * r.uniform(0, 1, n) ** .9; y = np.sort(y); x = r.uniform(-PAD, W + PAD, n); S.dabs(x + PAD, y + PAD, -math.pi / 2 + r.normal(.08, .25, n), 7 + (y - 318) * .11, 3 + (y - 318) * .022, np.where((r.random(n) < .5)[:, None], hexc("#D9B056"), np.where((r.random(n) < .5)[:, None], hexc("#F0D488"), hexc("#A98138"))), .95, tv=.05, jit=.06)
    lane, step = .78, .36; n = 9000; z = 1 / r.uniform(1 / 40., 1 / 5.6, n); z = np.round(z / step) * step + r.normal(0, .05, n); X = np.round((r.uniform(-1.2, 1.2, n) * W / 2 / 1800 * z) / lane) * lane + r.normal(0, .05, n); o = np.argsort(-z); X, z = X[o], z[o]; k = AV.ppm(z); cx, cy = W / 2 + 1800 * X / z + PAD, AV.y(z) + PAD; wet = app_wet(X, z, on); sh = np.clip((cy - PAD - 590) / 170 + .20 * np.sin(cx * .011) + .2 * np.sin(cx * .031 + cy * .02), 0, 1)
    D, M, L, G = [mix(np.broadcast_to(hexc(a), (n, 3)), hexc(b), wet) for a, b in (("#4A4A26", "#1E3720"), ("#858038", "#3F6B2E"), ("#B9A84E", "#7FA03C"), ("#DDC873", "#C9CF5E"))]; cool = hexc("#13282A"); T = lambda c, a=.80: mix(c, cool, a * sh)
    J = 11; q = np.repeat(np.arange(n), J); lay = np.tile(np.array([0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3]), n); u = r.normal(0, 1, len(q)); h = np.array([.10, .20, .30, .35])[lay] + r.normal(0, .04, len(q)); K_ = k[q]; px = cx[q] + (u * np.array([.17, .15, .13, .10])[lay] + np.array([.04, .0, -.05, -.08])[lay]) * K_; py = cy[q] - h * K_; col = np.where((lay == 0)[:, None], T(D)[q], np.where((lay == 1)[:, None], T(M)[q], np.where((lay == 2)[:, None], T(L, .85)[q], T(G, .92)[q]))); ln = np.maximum(K_ * r.uniform(.10, .17, len(q)), 3.); S.dabs(px, py, r.normal(-.5, .8, len(q)) + np.where(u > 0, .7, 0), ln, ln * r.uniform(.5, .7, len(q)), col, .97, bend=r.normal(0, .3, len(q)), tv=.05, jit=.05, hue=.012)
    i = np.where((r.random(n) < .30) & (z < 26) & (np.sin(X * .9 + z * .7) * np.sin(z * .43 - X * .3) > .52) & (sh < .75))[0]; [S.dabs(cx[i] + r.normal(0, .10, len(i)) * k[i], cy[i] - .40 * k[i] + r.normal(0, .04, len(i)) * k[i], r.uniform(0, 3, len(i)), np.maximum(k[i] * .040, 2.), np.maximum(k[i] * .034, 1.8), mix(np.broadcast_to(hexc("#F6EEDC"), (len(i), 3)), hexc("#5E7A7C"), .7 * sh[i]), .95, tv=.03) for _ in range(3)]; return S
def arc(t):
    """The throw of the irrigation gun in the picture, t 0..1, with its direction."""
    x0, y0, vx, vy, g = GUN[0] + 74, 348., 940., -640., 1010.; t = np.asarray(t, float); return np.stack([x0 + vx * t * (1 - .10 * t), y0 + vy * t + .5 * g * t * t * 1.32], -1), np.arctan2(vy + g * 1.32 * t, vx * (1 - .2 * t))
def gun(S, x, y, k):
    """Irrigation gun on its small wheeled frame, hose behind it. Origin on the ground between the wheels, k = px per metre."""
    q = lambda P: [(x + a * k, y - b * k) for a, b in P]; tl = [hexc("#163B39"), hexc("#2B6660"), hexc("#7FAF9E")]; st = [hexc("#5A5340"), hexc("#A99C78"), hexc("#EADDB4")]; iw = max(1.3, k * .010)
    S.ink(at(q([(-4.4, .30), (-3.3, -.12), (-2.3, -.34), (-1.2, -.18), (-.3, .28)])), k * .13, hexc("#1B1F1B"), 1., .05, .1); S.ink(at(q([(-4.4, .34), (-3.3, -.08), (-2.3, -.30), (-1.2, -.14), (-.3, .32)])), k * .04, hexc("#6E7A66"), .9, .1, .3)
    for wx, f in ((.62, .8), (-.55, 1.)):
        c = at(q([(wx, .40)]))[0]; t = np.linspace(0, 2 * math.pi, 26); [S.ink(np.column_stack([c[0] + np.cos(t) * k * R * .62, c[1] - np.sin(t) * k * R]), w * k, hexc(col), a, .02, .1) for R, w, col, a in ((.40, .17, "#1C1A16", 1.), (.40, .05, "#6B5C46", .8), (.14, .10, "#8C7B58", 1.))]; [S.ink([c, (c[0] + math.cos(a) * k * .22, c[1] - math.sin(a) * k * .36)], k * .035, st[1] * f, 1., .1, .1) for a in np.arange(.3, 6.2, 1.05)]
    P = lambda pts, c=tl, a=0., s=.05: shape(S, q(pts), c, k * s, a, (-.7, -.7), iw, k=2, split=.0); P([(-.72, .36), (.80, .36), (.80, .50), (-.72, .50)]); P([(-.10, .48), (.12, .48), (.09, 1.42), (-.07, 1.42)], a=1.5); P([(-.60, .48), (-.46, .48), (.04, 1.18), (-.04, 1.26)], a=-.9); P([(.72, .48), (.58, .48), (.04, 1.10), (.08, 1.22)], a=.9)
    P([(-.16, 1.40), (.20, 1.40), (.24, 1.66), (-.12, 1.72)], [hexc("#7A5A1E"), hexc("#D9A93E"), hexc("#F6DE8C")]); P([(.02, 1.56), (.16, 1.40), (1.02, 2.04), (.95, 2.14)], a=-.62); P([(.93, 2.16), (1.05, 2.00), (1.16, 2.08), (1.05, 2.23)], [hexc("#7A5A1E"), hexc("#D9A93E"), hexc("#F6DE8C")], -.62)
def app_water():
    """The gun and its water: strands that break up, drops with a dark side and a lit side, a veil of rain under them, a breath of rainbow."""
    S = sheet(44); r = S.rng; ground_y = lambda x: np.interp(x, [400, 900, 1300], [500, 560, 600]); n = 1500; t = r.beta(3.2, 1.7, n) * 1.02 + .02; p, a = arc(t); f = r.uniform(0, 1, n) ** .8; gy = ground_y(p[:, 0]); y = p[:, 1] + f * np.maximum(gy - p[:, 1], 0); ln = 16 + 34 * f; al = .30 * (1 - .55 * f) * sm(t, .15, .5); S.dabs(p[:, 0] + PAD - 8 + r.normal(0, 14, n) + f * 14, y + PAD, math.pi / 2 - .16 + r.normal(0, .05, n), ln, r.uniform(1.8, 4., n), np.where((r.random(n) < .7)[:, None], hexc("#F3F0DA"), hexc("#9FC0BC")), al, tv=.03)
    th = np.linspace(0, 1, 90); R0 = np.array([770., 560.])
    for i, c in enumerate(("#E58A5E", "#EFC05C", "#E9E08A", "#9CC98A", "#7FB4BE", "#8E93C2")): u = np.pi * (1.02 + .42 * th); S.ink(at(np.column_stack([R0[0] + 480 + np.cos(u) * (470 - i * 9) , R0[1] + 40 + np.sin(u) * (400 - i * 9)])[::6]), 12, hexc(c), .20, .9, .4)
    for j in range(7):                                               # strands near the nozzle
        o = r.normal(0, 1); t = np.linspace(.0, r.uniform(.24, .50), 22); p, a = arc(t); w = o * 11 * t ** .9 / .4; q = p + np.column_stack([-np.sin(a) * w, np.cos(a) * w]) + r.normal(0, .6, p.shape); wd = r.uniform(4., 8.); S.ink(at(q + (1.5, 2.5)), wd, hexc("#6FA3A6"), .75, .75, .5); S.ink(at(q), wd * .72, hexc("#FFFBEA"), .95, .8, .6)
    n = 1900; t = np.clip(r.beta(2.2, 1.4, n), .06, 1.03); p, a = arc(t); sp = 4 + 78 * t ** 1.8; o = r.normal(0, 1, n); p = p + np.column_stack([-np.sin(a) * o * sp * .50 + r.normal(0, 7, n), np.cos(a) * o * sp * .62 + np.abs(r.normal(0, 1, n)) * sp * .62]); ok = p[:, 1] < ground_y(p[:, 0]) - 10; p, a, t = p[ok], a[ok], t[ok]; n = len(t); R = np.clip(r.gamma(2.2, .75, n), .6, 6.2) * (.80 + .75 * t); o = np.argsort(R); b = r.integers(0, 6, n); [drops(S, *(lambda i: (p[i, 0], p[i, 1], a[i] + r.normal(0, .06, len(i)), R[i] * r.uniform(3.2, 5.2, len(i)), R[i]))(o[b == j]), light=hexc(c)) for j, c in enumerate(("#7FB3B4", "#A9CFC8", "#6E9FA6", "#D6EADF", "#F6E7B4", "#EFF6E6"))]
    n = 420; x = r.uniform(600, 1330, n); y = ground_y(x) + r.normal(0, 30, n); S.dabs(x + PAD, y + PAD, r.normal(0, .3, n), r.uniform(10, 26, n), r.uniform(3, 7, n), hexc("#F2F3DC"), .20, tv=.03); drops(S, x + r.normal(0, 9, n), y - r.uniform(4, 22, n), np.full(n, -math.pi / 2) + r.normal(0, .7, n), np.full(n, 3.), r.uniform(.8, 1.7, n)); return S
def app_gun(): S = sheet(45); inset(S, gun, GUN[0], AV.y(GUN[1]), AV.ppm(GUN[1]), (4.6, 2.6, 1.6, .8), 2.5); return S
def app_front():
    S = sheet(46); r = S.rng; dk, md = hexc("#0F1912"), hexc("#2A3B20")
    for x0, x1, n, h0, h1, le in ((-130, 130, 80, 80, 250, .12), (1640, 2050, 150, 120, 380, -.10), (100, 1700, 110, 40, 120, 0.)): x = r.uniform(x0, x1, n); P = stems(S, x, 1140 + r.uniform(-10, 40, n), r.uniform(h0, h1, n), r.uniform(8, 15, n), r.normal(le, .17, n), dk, np.where((r.random(n) < .25)[:, None], C["grassG"], np.where((r.random(n) < .5)[:, None], C["leafL"], md)), 11, .5); ink_stems(S, P, 4, 2.4)
    for t, x, y, R, bx in (("p", 1828, 850, 52, 1850), ("p", 1712, 962, 42, 1730), ("c", 1888, 968, 32, 1890), ("d", 1770, 1030, 26, 1775), ("p", 44, 1010, 38, 40), ("c", 108, 1046, 26, 104)): S.ink(at([(bx, 1190), ((bx + x) / 2 + 8, (1190 + y) / 2), (x, y)]), 6., mix(C["leafM"], dk, .3), 1., .1, .5); poppy(S, x, y, R, r.normal(0, .25)) if t == "p" else cornflower(S, x, y, R) if t == "c" else daisy(S, x, y, R)
    return S
def app_screen(w=540, h=1180, var=1, much=3, when=1, press=0):
    """What Limna shows: which field first, how much water, and when. Pictures only, no small print."""
    T = Sheet(w + 2 * PAD, h + 2 * PAD, 48, hexc("#F6EFDD")); r = T.rng; S = T; teal, gold = hexc("#1F5451"), hexc("#E9BE4E"); full = np.ones((S.h, S.w), np.float32); S.cover(full, hexc("#F5EDDA"), 46, .1, .7, 1.4, 3., .5, tv=.03, jit=.012)
    ic = cv2.imread(os.path.join(HERE, "..", "img", "limna-ikon.png"), cv2.IMREAD_UNCHANGED); n = 78; ic = cv2.resize(ic, (n, n), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; a = ic[..., 3:] if ic.shape[2] == 4 else np.ones((n, n, 1), np.float32); q = S.c[PAD + 40:PAD + 40 + n, PAD + w // 2 - n // 2:PAD + w // 2 - n // 2 + n]; q[..., :3] = q[..., :3] * (1 - a) + hexc("#1D4743") * a
    fld = [([(34, 156), (232, 148), (250, 300), (150, 372), (34, 352)], ("#8E8A4C", "#B5AC62", "#D3C77E")), ([(246, 148), (506, 160), (506, 316), (330, 352), (264, 298)], ("#4E6B3A", "#7E9650", "#B3BE72")), ([(34, 368), (148, 386), (188, 560), (34, 584)], ("#4E6B3A", "#7E9650", "#A9B767")), ([(164, 380), (258, 312), (330, 366), (506, 332), (506, 560), (330, 612), (204, 566)], ("#D39A2C", "#EDC04C", "#FBE08C")), ([(34, 600), (196, 576), (326, 626), (506, 576), (506, 660), (34, 660)], ("#8E8A4C", "#C0AF66", "#DCCB86"))]
    for i, (P, c) in enumerate(fld):                                 # fields seen from above: flat, with their rows, soft corners
        c = [hexc(v) for v in (c if var or i != 3 else ("#8E8A4C", "#B0A862", "#CFC47E"))]; q = np.array(P, float)
        for _ in range(3): n_ = np.roll(q, -1, 0); q = np.stack([q * .82 + n_ * .18, q * .18 + n_ * .82], 1).reshape(-1, 2)
        m = S.frisket(at(q), .4); S.fill(m, c[1]); a = (.35, -.25, 1.25, -.42, .12)[i]; n_ = 420; u, v = r.uniform(-330, 330, n_), np.round(r.uniform(-24, 24, n_)) * 13.; x0, y0 = q.mean(0) + PAD; S.dabs(x0 + u * math.cos(a) - v * math.sin(a), y0 + u * math.sin(a) + v * math.cos(a), a + r.normal(0, .03, n_), r.uniform(26, 60, n_), r.uniform(4, 7, n_), np.where((r.random(n_) < .55)[:, None], c[0], c[2]), .62, tv=.05, mask=m); S.ink(at(np.vstack([q, q[:1]])), 2.6, mix(c[0], hexc("#3A2617"), .5), .8, .1, .4)
    hold = S.c.copy(); cx, cy = 352, 470; shape(S, tear(cx, cy - 16, 46), [teal * .8, teal, hexc("#5B9C95")], 14, 1.2, (-.6, -.5), 3.4, k=1, split=.2); S.ink(at([(cx - 17, cy - 2), (cx - 11, cy + 12), (cx - 1, cy + 18)]), 6, hexc("#EAF4E6"), .95, .5)
    if not var: S.c = hold
    card = lambda y0, y1: panel(S, [(34, y0), (w - 34, y0), (w - 34, y1), (34, y1)], [hexc("#E3D9BE"), hexc("#FBF6E8"), hexc("#FFFDF4")], 24, .0, light=lambda a, b: np.full(len(a), .62), ink=2.6)
    card(690, 822)                                                   # how much: three drops of five
    for i in range(5): x, y = 100 + i * 85, 764; p = tear(x, y - 2, 30); shape(S, p, [teal * .8, teal, hexc("#5B9C95")] if i < much else [hexc("#D8D3BC"), hexc("#E6E1CB"), hexc("#F2EEDC")], 12, 1.2, (-.6, -.5), 2.8 if i < much else 2.0, k=1, split=.15)
    card(840, 972)                                                   # when: this evening, not under the midday sun; rain later
    x, y = 112, 908; shape(S, [(x + math.cos(a) * 25, y + math.sin(a) * 25) for a in np.linspace(0, 6.28, 10, endpoint=False)], [gold * .85, gold, hexc("#FBE9A8")], 11, .3, (-.6, -.6), 3.2, split=-.1); [S.ink(at([(x + math.cos(a) * 34, y + math.sin(a) * 34), (x + math.cos(a) * 45, y + math.sin(a) * 45)]), 5.5, gold * .9, 1., .2) for a in np.arange(0, 6.2, .785)]
    a = np.linspace(-1.9, 1.35, 9); mx, my = 262, 906; b = a[::-1]; shape(S, [(mx + math.cos(q + .35) * 37, my + math.sin(q + .35) * 37) for q in a] + [(mx - 15 + math.cos(q * .80 + .35) * 31, my - 7 + math.sin(q * .80 + .35) * 33) for q in b], [teal * .8, teal, hexc("#5B9C95")] if when else [hexc("#D8D3BC"), hexc("#E6E1CB"), hexc("#F2EEDC")], 11, 1., (-.6, -.5), 3.2 if when else 2.4, k=3, split=.2); S.ink(at([(206, 956), (262, 960), (318, 955)]), 8, gold, 1. if when else 0., .4)
    x, y = 424, 896; shape(S, [(x - 48, y + 20), (x - 44, y - 6), (x - 20, y - 12), (x - 4, y - 32), (x + 24, y - 22), (x + 32, y - 4), (x + 50, y + 4), (x + 46, y + 20)], [hexc("#8FA39C"), hexc("#B9C6B9"), hexc("#E2E6D4")], 12, .2, (-.6, -.7), 3.2, split=.1); [S.ink(at([(x + d, y + 30), (x + d - 7, y + 48)]), 5.5, teal, .9, .2) for d in (-22, 4, 30)]
    P = [(64, 1000), (w - 64, 1000), (w - 36, 1028), (w - 36, 1082), (w - 64, 1110), (64, 1110), (36, 1082), (36, 1028)]; P = [(cx + 46 * math.cos(b), cy + 46 * math.sin(b)) for cx, cy, b0 in ((w - 82, 1064, 0), (82, 1064, .5), (82, 1046, 1), (w - 82, 1046, 1.5)) for b in np.linspace(b0 * math.pi, (b0 + .5) * math.pi, 9)]; shape(S, P, [teal, hexc("#3E8A80"), hexc("#7FC0AE")] if press else [teal * .8, teal, hexc("#3E7F79")], 26, .0, (-.4, -.8), 2.6, k=1, split=.25); S.ink(at([(218, 1056), (254, 1086), (322, 1024)]), 19 if press else 15, hexc("#FFF6DC"), 1., .15, .2); return S.c[PAD:-PAD, PAD:-PAD, :3]
def blend_pass(which):
    """Light and form from Blender for a 3D figure, kept until --fresh."""
    p = os.path.join(HERE, "cache", which + ".exr")
    if not os.path.exists(p.replace(".exr", ".npz")): subprocess.run([sys.executable, os.path.join(HERE, "blend.py"), which, p], check=True, stdout=subprocess.DEVNULL)
    return p
def app_hand(p=None, **state):
    """The farmer's hand and phone, the app laid on the glass."""
    from figure import paint_figure, Tone
    from blend import HAND as h
    p = p or blend_pass("hand"); u = app_screen(**state); q = np.load(p.replace(".exr", "-quad.npy")).astype(np.float32) * 2; s = np.float32([(0, 0), (u.shape[1], 0), (u.shape[1], u.shape[0]), (0, u.shape[0])]); d = cv2.warpPerspective(u, cv2.getPerspectiveTransform(s, q), (3840, 2160), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE); F_ = paint_figure(p, h["sun"], h["cam"], h["f"] * 2, h["hor"] * 2, (3840, 2160), ink=5., decal=(2, d), tone=Tone(shade=(.46, .44, .48), light=(1.18, 1.08, .92))); return cv2.copyMakeBorder(cv2.resize(F_, (W, H), interpolation=cv2.INTER_AREA), PAD, PAD, PAD, PAD, cv2.BORDER_REPLICATE)
def oak_leaves(P0, seed, pal=("#1D2917", "#3D4F22", "#8D9A35", "#E0CB5C")):
    """A spray of leaves hanging into the picture, right at the lens."""
    S = sheet(seed); r = S.rng; c = [hexc(v) for v in pal]
    for P, w in P0:
        Q = spline(at(P), 12); S.ink(at(P), w, hexc("#2A2119"), 1., .8, 1.)
        for p in Q[4:]:
            for _ in range(3): x, y = p + r.normal(0, 11, 2) + (0, 14); S.dabs([x], [y], [r.uniform(.9, 2.3)], [r.uniform(34, 52)], [r.uniform(20, 30)], c[r.choice(4, p=(.34, .34, .22, .10))], 1., bend=r.normal(0, .3), tv=.08)
    return S
def app_leaves(): return oak_leaves((([(-150, -50), (20, 6), (190, 20), (350, 0)], 13), ([(40, 6), (60, 40), (66, 70)], 6), ([(-80, -20), (-50, 60), (-30, 130)], 8), ([(210, 20), (240, 54), (252, 90)], 5)), 47)
LOGO = ("#1D4743", "#1D4743"); CREAM, DEEP = ("#FFF0C8", "#EFE3C6"), ("#0E2624", "#17332F")
TORKAN = Part(DV, [("sky", dry_sky, 1e6, 1.), ("far", dry_far, 120., .8), ("text",), ("land", dry_land, 5.2, .5), ("people", dry_people, 3.6, 1.), ("front", dry_front, 1.45, .9), ("leaves", dry_leaves, 1.3, .7)], (300, 250, .55), [[("Vattnet räcker inte\ntill allt.", 128, 152, 126, DEEP)], [("Var gör det\nmest nytta?", 128, 152, 126, DEEP)]])
APPEN = Part(AV, [("sky", app_sky, 1e6, 1.), ("far", app_far, 90., .8), ("dry", app_dry, 14., .55), ("land", app_land, 14., .55), ("gun", app_gun, 26., .30), ("water", app_water, 26., .30), ("text",), ("front", app_front, 1.45, 1.1), ("leaves", app_leaves, 1.3, 1.), ("hand", app_hand, .46, 1.)], (300, 170, .5), [[("Limna visar var,\nhur mycket\noch när.", 128, 706, 134, CREAM)], [("Du bestämmer.", 128, 850, 150, CREAM)]], skip=[("land", "water"), ("dry",)])

# ---------------------------------------------------------------- 3. the sensor: a cut through the soil
SV = View(230, .1143, .857, 5.2); SX = 1330
def soil_y(x): x = np.asarray(x, float); return 470 + 7 * np.sin(x * .0063 + .6) + 4 * np.sin(x * .021)
def sens_sky(): return sky(sheet(51), (300, 60, 240), hexc("#86AEB6"), hexc("#CBD3BD"), hexc("#F7E1A9"), [(1300, 60, 280, 60, 1.2), (800, 30, 200, 40, 1.)], 17, 36)
def sens_far():
    S = sheet(52); r = S.rng; dk = [mix(q, HA, .16) for q in (hexc("#2F3F24"), hexc("#55632E"), hexc("#8E9039"), hexc("#E2C864"))]
    for a, h in ((1010, 150), (1070, 190), (1480, 170), (1540, 200), (60, 160), (120, 130)): spruce(S, a, 238, h, h * .84, mix(hexc("#3A4E34"), HA, .2), mix(hexc("#9AA04C"), HA, .2))
    for a in np.r_[np.arange(-100, 440, 70), np.arange(1120, 1460, 74), np.arange(1600, 2060, 80)]: R = r.uniform(34, 56); crown(S, [(a + r.normal(0, R * .4), 236 - R * r.uniform(.3, 1.4), R * r.uniform(.7, 1.)) for _ in range(4)], dk, 12, (-.75, -.6), rim=.4)
    inset(S, cottage, 560, 240, 27, (4.4, 7.4, 10.6, 1.2), 1.8, hz=.06, hcol=HA); smoke(S, 560 + 27 * 1.82, 240 - 27 * 6.38, 120, hexc("#C9C4B2"), .45, 1.); crown(S, [(a, 240, r.uniform(9, 20)) for a in np.linspace(-110, 2030, 54)], dk, 7, (-.7, -.6)); return S
def sens_field():
    """The rows behind, soft: wheat far off, green near."""
    S = sheet(53); r = S.rng; m = S.frisket(at([(-PAD, 236), (W + PAD, 236), (W + PAD, 560), (-PAD, 560)]), .8); S.fill(m, hexc("#8C7A3C")); n = 7000; y = np.sort(236 + 74 * r.uniform(0, 1, n)); x = r.uniform(-PAD, W + PAD, n); S.dabs(x + PAD, y + PAD, -math.pi / 2 + r.normal(.08, .25, n), 8 + (y - 236) * .16, 3 + (y - 236) * .03, np.where((r.random(n) < .5)[:, None], hexc("#D9B056"), np.where((r.random(n) < .5)[:, None], hexc("#F2D88E"), hexc("#A98138"))), .95, tv=.05, jit=.06)
    n = 5200; y = np.sort(292 + 220 * r.uniform(0, 1, n) ** 1.2); x = r.uniform(-PAD, W + PAD, n); k = (y - 270) / 220; q = np.sin((x - 700) / (y - 215) * 2.6) > -.25; c = np.where(q[:, None], np.where((r.random(n) < .45)[:, None], hexc("#6E8A38"), np.where((r.random(n) < .5)[:, None], hexc("#A9B44C"), hexc("#3F5A2A"))), hexc("#6A4F30")); S.dabs(x + PAD, y + PAD, r.normal(-.8, .7, n), 16 + 44 * k, 8 + 22 * k, c, .95, bend=r.normal(0, .3, n), tv=.05, jit=.06); return S
def beet(S, x, y, k, droop=0., seed=0):
    """A young beet: broad wavy leaves with wine-red ribs. droop 0..1 lets them hang. (x, y) = the soil line, k = height in px."""
    r = np.random.default_rng(seed); wine = hexc("#8E2F38"); L = sorted([(a, r.uniform(.8, 1.1)) for a in (-1.05, -.62, -.25, .12, .5, .95)], key=lambda v: -abs(v[0])); L = L[2:4] + L[:2] + L[4:]
    for i, (a, l) in enumerate(L):
        a = a * (1 + .35 * droop) + r.normal(0, .05); t = np.linspace(0, 1, 9); an = -math.pi / 2 + a * (.55 + .75 * t) + np.sign(a) * droop * 1.5 * t ** 2; st = k * l / 8; P = np.vstack([[0, 0], np.cumsum(np.column_stack([np.cos(an), np.sin(an)]), 0)[:-1]]) * st + (x, y); n = np.column_stack([-np.sin(an), np.cos(an)]); w = k * .20 * np.sin(np.clip((t - .30) / .70, 0, 1) ** .8 * math.pi) ** .75; wav = 1 + .13 * np.sin(t * 24 + i); S.ink(at(P[:5]), k * .045, INK, 1., .1, .1); S.ink(at(P[:5]), k * .032, wine, 1., .1, .1)
        A, B = P[2:] - n[2:] * (w * wav)[2:, None], P[2:] + n[2:] * (w * (2 - wav))[2:, None]; d = .80 if i < 2 else 1.; dry = mix(hexc("#6E8A38"), hexc("#A79A45"), .55 * droop); shape(S, np.vstack([A, B[::-1]]), [hexc("#2C4426") * d, dry * d, mix(hexc("#B9C860"), hexc("#D9CB72"), .6 * droop) * d], max(5, k * .06), an[5], (-.7, -.7), max(1.5, k * .010), k=4, split=.0); S.ink(at(P[2:-1]), k * .020, wine, .95, .5); [S.ink([at(P[j]), at(P[j + 1] + s * n[j + 1] * w[j + 1] * .7)], k * .009, mix(wine, dry, .3), .8, .6) for j in (3, 4, 5, 6) for s in (-1, 1)]
def root(S, x, y, ang, L, w, col, depth=0, r=None):
    """A root that feels its way down, with finer ones off it."""
    r = r or S.rng; n = 9; a = ang + np.cumsum(r.normal(0, .16, n)); a = a + (math.pi / 2 - a) * .10 * np.arange(n) / n; P = np.vstack([[x, y], np.column_stack([x + np.cumsum(np.cos(a)) * L / n, y + np.cumsum(np.sin(a)) * L / n])]); S.ink(at(P + (1.2, 1.6)), w * 1.25, hexc("#1D130D"), .7, .8, .3); S.ink(at(P), w, col, .95, .8, .3)
    if depth < 2: [root(S, *P[j], a[min(j, n - 1)] + r.choice([-1, 1]) * r.uniform(.5, 1.1), L * r.uniform(.28, .5), w * .5, col, depth + 1, r) for j in r.choice(np.arange(2, n), 4 - depth, False)]
    return P
def crack(S, a, y0, k=1.):
    """A dry crack: wide at the top, running out downwards."""
    r = S.rng; L = r.uniform(34, 104) * k; t = np.linspace(0, 1, 9); u = np.column_stack([a + np.cumsum(np.r_[0, r.normal(0, 5.5 * k, 8)]) + r.normal(0, 14) * t, y0 - 1 + L * t]); wd = r.uniform(12, 24) * k * (1 - t) ** 1.25 + .8; B = np.zeros((S.h, S.w), np.float32); from_line(B, at(u) + (2.5, 1), wd); S.fill(B * .55, hexc("#C99A66")); B[:] = 0; from_line(B, at(u), wd); S.fill(B * .95, hexc("#1B110B")); j = int(r.integers(2, 6)); S.ink(at([u[j], u[j] + (r.choice([-1, 1]) * r.uniform(12, 26), r.uniform(10, 24))]), 3.6, hexc("#1B110B"), .9, .9)
def stone(S, a, b, R, cool=.3):
    r = S.rng; k = r.integers(6, 9); t = np.linspace(0, 6.28, k, endpoint=False) + r.normal(0, .12, k); g = [hexc("#4B4540"), hexc("#7C746A"), hexc("#B3A896")]; S.dabs([a + PAD + 4], [b + PAD + R * .5], 0., R * 2.4, R * 1.1, hexc("#1A110C"), .55); shape(S, [(a + math.cos(q) * R * 1.25, b + math.sin(q) * R * .85) for q in t], [mix(q, hexc("#2C2A2A"), cool) for q in g], max(6, R * .3), -.5, (-.5, -.85), 2., k=3, split=.05)
def sens_soil():
    """The earth cut open: a pale dry crust with cracks, crumbs and stones, darker and cooler further down where there is still some moisture."""
    S = sheet(54); r = S.rng; x = np.linspace(-PAD, W + PAD, 90); y = soil_y(x); m = S.frisket(at(np.vstack([np.column_stack([x, y]), [(W + PAD, H + PAD), (-PAD, H + PAD)]])), 1.); S.fill(m, hexc("#3A271A")); nz = G(55, 120, 4, (2., .8)); nf = G(56, 26, 3, (1.6, 1.))
    def col(a, b): n = len(a); d = (b - PAD - soil_y(a - PAD)) / 600; q = nz[np.clip(b, 0, S.h - 1).astype(int), np.clip(a, 0, S.w - 1).astype(int)] - .5; d = np.clip(d + q * .28 + r.normal(0, .03, n), 0, 1); c = mix(np.tile(hexc("#A97C4E"), (n, 1)), hexc("#6B4529"), sm(d, .0, .10)); c = mix(c, hexc("#40291B"), sm(d, .10, .36)); return mix(c, hexc("#1F2322"), sm(d, .50, 1.))
    for sz, dn in ((40, 1.7), (20, 1.7), (10, .8)): S.cover(m, col, sz, lambda a, b: r.normal(.05, .5, len(a)), .9, dn, 2.0, .3, tv=.07, jit=.055)
    n = 2600; a = r.uniform(-PAD, W + PAD, n); b = soil_y(a) + 8 + 640 * r.uniform(0, 1, n) ** 1.7; R = r.gamma(2.2, 1.8, n) + 1.5; c = np.clip(col(a + PAD, b + PAD) * np.where(r.random(n) < .5, 1.45, .55)[:, None], 0, 1); S.dabs(a + PAD, b + PAD, r.uniform(0, 3, n), R * 1.9, R * 1.3, c, .85, tv=.05)          # crumbs
    for a in np.r_[r.uniform(-60, 1980, 20), [1170, 1236, 1404, 1470]]:                        # cracks from the dry crust downwards
        crack(S, a, float(soil_y(a)))
    for a, b, R in ((1130, 676, 24), (1620, 640, 40), (1740, 900, 58), (1500, 1010, 36), (60, 600, 30), (980, 560, 18), (1880, 700, 24), (560, 1046, 26), (1210, 1040, 20)):
        stone(S, a, b, R)
    for p, L in ((196, 170), (470, 150), (742, 180), (1010, 190), (1560, 300), (1800, 280)):
        y0 = float(soil_y(p)); shape(S, [(p - 17, y0 - 5), (p + 17, y0 - 5), (p + 22, y0 + 26), (p + 13, y0 + 58), (p + 2, y0 + 92), (p - 12, y0 + 58), (p - 21, y0 + 26)], [hexc("#5A1E26"), hexc("#97404A"), hexc("#D08A84")], 11, 1.4, (-.8, -.5), 2.4, split=.0); [root(S, p + d, y0 + 52 + e, math.pi / 2 + g, L * f, 4.2, hexc("#C9A98A")) for d, e, g, f in ((0, 36, .0, .8), (-14, 0, .8, .7), (14, 0, -.8, .7))]
    P = tube([(1654, 806), (1682, 786), (1712, 794), (1734, 814), (1764, 812), (1784, 790), (1812, 788)], [9, 17, 19, 19, 18, 15, 6]); shape(S, P, [hexc("#7E3F3A"), hexc("#C67E6C"), hexc("#F0B8A0")], 9, .1, (-.4, -.9), 2.2, k=1); [S.ink(at([(a - 1, b - 7), (a + 2, b + 7)]), 1.4, hexc("#8E4A40"), .6, .8) for a, b in ((1684, 787), (1694, 787), (1705, 791), (1716, 798), (1746, 815), (1758, 814))]     # a worm on its way
    n = 500; a = r.uniform(-PAD, W + PAD, n); S.dabs(a + PAD, soil_y(a) + PAD + r.normal(0, 3, n), r.normal(0, .2, n), r.uniform(18, 46, n), r.uniform(6, 13, n), np.where((r.random(n) < .5)[:, None], hexc("#C79A64"), np.where((r.random(n) < .5)[:, None], hexc("#E3BE88"), hexc("#8A6238"))), .95, tv=.07, jit=.05); S.ink(at(np.column_stack([x, y + 2])[::2]), 2.2, a=.45, wob=1.); return S
def sens_rings():
    """What the sensor feels: soft gold rings round its tip, like those of the mark."""
    S = sheet(55); cx, cy = SX - 10, 806
    for i, R in enumerate((64, 116, 176)):
        th = np.linspace(.0, 2 * math.pi, 200); dip = sum(.09 * np.exp(-((((th - c_ + math.pi) % (2 * math.pi)) - math.pi) / .26) ** 2) for c_ in (2.36, 5.50)) if i == 1 else 0; q = R * (1 - dip); P = np.column_stack([cx + np.cos(th) * q + PAD, cy + np.sin(th) * q * .94 + PAD]); B = np.zeros((S.h, S.w), np.float32); from_line(B, P, 6.5 * (.6 + .4 * np.sin(th * 2.5 + i * 2) ** 2)); d = fbm((S.h, S.w), 24, 60 + i, 3); S.fill(cv2.GaussianBlur(B, (0, 0), 9) * .5, hexc("#E9BE4E")); S.fill(B * (.5 + .5 * sm(d, .25, .5)) * (.95 - .22 * i), hexc("#F6D67E"))
    return S
def sens_stake():
    from figure import paint_figure
    from blend import SENS as h
    A = cv2.resize(paint_figure(blend_pass("sensor"), h["sun"], h["cam"], h["f"] * 2, h["hor"] * 2, (3840, 2160), ink=5.), (W, H), interpolation=cv2.INTER_AREA); y, x = np.mgrid[0:H, 0:W]; k = sm(y - soil_y(x), -2, 5)[..., None]; A[..., :3] = A[..., :3] * (1 - k * np.array([.36, .40, .42])); return cv2.copyMakeBorder(A, PAD, PAD, PAD, PAD, cv2.BORDER_REPLICATE)
def dog_sniff(S, x, y, k):
    """The farm dog, nose down to something interesting on its left. (x, y) = the ground under the nose, k = px per metre of dog."""
    q = lambda P: [(x + a * k, y - b * k) for a, b in P]; z = k * .030; iw = max(1.6, k * .0065); wh, br = [hexc("#A79B86"), hexc("#EFE3CB"), hexc("#FFF9E8")], [hexc("#4E2C18"), hexc("#8A5129"), hexc("#C98848")]; P = lambda pts, c, a=.4, s=1., sp=.05, i=1.: shape(S, q(pts), c, z * s, a, (-.7, -.7), iw * i, split=sp)
    P([(.62, .52), (.66, .28), (.65, .06), (.60, .01), (.74, .0), (.80, .06), (.80, .30), (.84, .52)], [c * .80 for c in wh], 1.5); P([(.50, .60), (.62, .80), (.90, .92), (1.4, .96), (1.4, .34), (.98, .30), (.70, .36)], wh, .2, 1.3); P([(.86, .90), (1.05, .96), (1.4, .97), (1.4, .60), (1.12, .58), (.94, .70)], br, .2, 1.2, .1, .8)
    P([(.80, .50), (.86, .28), (.84, .07), (.77, .01), (.93, .0), (1.0, .06), (1.0, .30), (1.04, .50)], wh, 1.5, 1., .0); neck = P([(.26, .44), (.40, .60), (.58, .74), (.78, .80), (.86, .56), (.70, .40), (.50, .30), (.36, .28)], wh, .7, 1.1, .0); shape(S, tube(q([(.440, .655), (.478, .520), (.560, .330)]), k * .050), [hexc("#8E2A1C"), hexc("#C4402B"), hexc("#EE8058")], k * .026, 1.2, (-.7, -.7), iw * .8, k=1, clip=neck); g = q([(.548, .318)])[0]; shape(S, [(g[0] + math.cos(b) * k * .024, g[1] + math.sin(b) * k * .026) for b in np.linspace(0, 6.28, 12, endpoint=False)], [hexc("#9A6E1E"), hexc("#E0B24A"), hexc("#FBE7A6")], k * .02, .4, (-.7, -.7), iw * .6, k=2)
    P([(.02, .115), (.055, .175), (.14, .235), (.20, .335), (.30, .420), (.42, .420), (.475, .320), (.44, .215), (.33, .135), (.20, .085), (.08, .062), (.025, .075)], wh, .5, .9, -.05); P([(.205, .330), (.30, .425), (.42, .425), (.478, .320), (.43, .23), (.34, .235), (.27, .27)], br, .6, .8, .05, .9)
    P([(.355, .385), (.43, .385), (.475, .29), (.455, .16), (.40, .085), (.355, .14), (.335, .27)], [c * .82 for c in br], 1.4, .8, .1); P([(.012, .128), (.045, .135), (.056, .100), (.030, .076), (.004, .092)], [hexc("#17110E"), hexc("#2E2622"), hexc("#8E8078")], .2, .4, .3); S.ink(at(q([(.035, .073), (.10, .092), (.165, .125)])), iw * 1.1, a=.9)
    e = at(q([(.222, .262)]))[0]; shape(S, [(e[0] - PAD + math.cos(b) * k * .017, e[1] - PAD + math.sin(b) * k * .019) for b in np.linspace(0, 6.28, 12, endpoint=False)], [hexc("#1A110C"), hexc("#2E1E14"), hexc("#5A3C28")], k * .01, .4, ink=0, k=2); S.dabs([e[0] - k * .006], [e[1] - k * .007], 0, k * .012, k * .010, hexc("#FFFFFF"), 1., tv=0); S.ink(at(q([(.190, .272), (.215, .292), (.248, .285)])), iw * 1.2, a=.9); [S.dabs(*[[v] for v in at(q([p]))[0]], 0, k * .008, k * .008, hexc("#6A5A4A"), .8) for p in ((.085, .115), (.105, .130), (.115, .108))]
def sens_life():
    """What grows and what sniffs."""
    S = sheet(56); r = S.rng
    for p, k, d in ((196, 190, .30), (470, 160, .45), (742, 200, .35), (1010, 176, .7), (1560, 150, .55)): inset(S, beet, p, float(soil_y(p)) + 3, k, (1.3, 1.4, 1.3, .2), 1.6, droop=d, seed=p)
    x = np.r_[r.uniform(-PAD, 1200, 150), r.uniform(1460, W + PAD, 90)]; n = len(x); P = stems(S, x, soil_y(x) + 4, r.uniform(14, 54, n), r.uniform(2.6, 5, n), r.normal(.06, .30, n), DRY[0], np.where((r.random(n) < .5)[:, None], DRY[3], hexc("#8C9A48"))); ink_stems(S, P, 6, 1.3, .55); inset(S, dog_sniff, 1424, float(soil_y(1700)) + 6, 470, (.1, 1.05, 1.3, .06), 1.4); poppy(S, 884, 344, 32, .1); S.ink(at([(874, 474), (872, 420), (882, 366)]), 4, hexc("#66702F"), 1., .1); cornflower(S, 330, 392, 22); S.ink(at([(338, 474), (340, 430), (332, 402)]), 3.4, hexc("#66702F"), 1., .1); return S
SENSORN = Part(SV, [("sky", sens_sky, 1e6, 1.), ("far", sens_far, 60., 1.), ("field", sens_field, 3., 1.), ("soil", sens_soil, .857, 1.), ("rings", sens_rings, .857, 1.), ("stake", sens_stake, .857, 1.), ("life", sens_life, .857, 1.), ("text",)], (300, 110, .5), [[("Sensorn känner\nnär jorden törstar.", 128, 838, 128, CREAM)]])

# ---------------------------------------------------------------- 3b. what Limna weighs in: weather, soil and crop
GV = View(300, .16, .857, 4.4); PX = 1240
def gro_y(x): x = np.asarray(x, float); return 512 + 8 * np.sin(x * .0055 + 1.) + 4 * np.sin(x * .019)
def bed(i, x): x = np.asarray(x, float); return gro_y(x) + (112 + 14 * sm(x, 600., 1200.), 176 + 146 * sm(x, 560., 1180.))[i] + (9 * np.sin(x * .0062 + 2.4 * i) + 6 * np.sin(x * .017 + i))
@loose
def rain(S, x0, x1, y0, y1, n, slant=-.22, a=.5, w=2.2):
    """A slanting veil of rain, long thin strokes, some catching the sun."""
    r = S.rng; y = r.uniform(0, 1, n); x = r.uniform(x0, x1, n) + slant * (y - .5) * (y1 - y0); k = np.clip(np.minimum((x - x0) / 90, (x1 - x) / 90) + .35, 0, 1); S.dabs(x + PAD, y0 + (y1 - y0) * y + PAD, math.pi / 2 - slant, r.uniform(38, 96, n), w * r.uniform(.7, 1.5, n), np.where((r.random(n) < .35)[:, None], hexc("#F0EAD0"), np.where((r.random(n) < .5)[:, None], hexc("#5F8488"), hexc("#A9C2BE"))), a * k, tv=.03)
@loose
def cloud(S, P, pal, size=34):
    """A heavy cloud: soft round masses laid with a broad brush, dark belly, sunlit shoulders on the left. P = [(x, y, radius)] from the back to the front."""
    r = S.rng; c = [hexc(v) for v in pal]; y0, y1 = min(p[1] - p[2] for p in P), max(p[1] + p[2] * .7 for p in P); order = sorted(P, key=lambda p: p[1])
    for x, y, R in order:
        for sz, dn in ((size, 1.5), (size * .55, 1.3)):
            n = int(dn * 3.2 * (R / sz) ** 2 * 2) + 14; q = r.uniform(0, 1, n) ** .5 * R * (1.02 if sz == size else .94); t = r.uniform(0, 2 * math.pi, n); a, b = np.cos(t) * q, np.sin(t) * q * .80; ok = b < R * .60; a, b, t = a[ok], b[ok], t[ok]; n = len(a); l = (-a * .55 - b * .85) / R + .55 * (.5 - (y + b - y0) / (y1 - y0)) + r.normal(0, .13, n); k = np.where(l > .62, 3, np.where(l > .22, 2, np.where(l > -.22, 1, 0))); S.dabs(x + a + PAD, y + b + PAD, t + math.pi / 2 + r.normal(0, .35, n), sz * r.uniform(1.4, 2.4, n), sz * r.uniform(.6, 1., n), np.array(c)[k], .80, bend=r.normal(0, .35, n), tv=.05, jit=.025, hue=.008)
def sun_disc(S, x, y, R):
    r = S.rng
    for k, a in ((3.4, .10), (2.4, .16), (1.7, .24), (1.28, .4)): m = np.zeros((S.h, S.w), np.float32); cv2.circle(m, (int(x + PAD), int(y + PAD)), int(R * k), 1., -1); S.fill(cv2.GaussianBlur(m, (0, 0), R * .22) * a, hexc("#FFE9AE"))
    n = 46; t = np.linspace(0, 2 * math.pi, n, endpoint=False) + r.normal(0, .03, n); d = R * r.uniform(1.35, 2.0, n); S.dabs(x + np.cos(t) * d + PAD, y + np.sin(t) * d + PAD, t, R * r.uniform(.3, .8, n), R * .07, hexc("#FFF3C8"), .75, tv=.04); shape(S, [(x + math.cos(q) * R, y + math.sin(q) * R) for q in np.linspace(0, 6.28, 14, endpoint=False)], [hexc("#EDA63A"), hexc("#F6BE4C"), hexc("#FAD069")], R * .24, .4, (-.5, -.7), 0, split=-.35); q = np.linspace(.4, 6.5, 30); S.ink(at(np.column_stack([x + np.cos(q) * R * 1.01, y + np.sin(q) * R * 1.01])), 2.6, hexc("#B9731F"), .7, .5, .6)
def gro_sky(): S = sky(sheet(71), (330, 130, 300), hexc("#7FAEBB"), hexc("#C9D5C2"), hexc("#F8E2AA"), [(820, 70, 200, 44, .9)], 27, 38); sun_disc(S, 330, 138, 74); return S
def gro_far():
    S = sheet(72); r = S.rng; cloud(S, [(1500, 70, 96), (1640, 10, 140), (1800, 30, 150), (1950, 60, 130), (1410, 110, 60), (1720, 120, 90), (1880, 130, 84), (1570, 126, 70)], ("#54696F", "#728A8E", "#A3B4AF", "#EADFC2")); rain(S, 1440, 2060, 160, 330, 420, a=.42)
    dk = [mix(q, HA, .16) for q in (hexc("#2F3F24"), hexc("#55632E"), hexc("#8E9039"), hexc("#E2C864"))]
    for a, h in ((40, 130), (96, 170), (150, 140), (1110, 120), (1160, 150)): spruce(S, a, 306, h, h * .84, mix(hexc("#3A4E34"), HA, .2), mix(hexc("#9AA04C"), HA, .2))
    for a in np.r_[np.arange(-100, 560, 66), np.arange(980, 2060, 70)]: R = r.uniform(26, 46); crown(S, [(a + r.normal(0, R * .4), 306 - R * r.uniform(.3, 1.3), R * r.uniform(.7, 1.)) for _ in range(4)], dk, 12, (-.75, -.6), rim=.4)
    inset(S, cottage, 640, 308, 24, (4.4, 7.4, 10.6, 1.2), 1.8, hz=.06, hcol=HA); smoke(S, 640 + 24 * 1.82, 308 - 24 * 6.38, 120, hexc("#C9C4B2"), .45, 1.3); crown(S, [(a, 308, r.uniform(9, 18)) for a in np.linspace(-110, 2030, 54)], dk, 7, (-.7, -.6)); return S
def rows(S, y0, y1, hor, seed_=0):
    """Wheat far off and blurred green rows near, down to y1."""
    r = S.rng; m = S.frisket(at([(-PAD, y0), (W + PAD, y0), (W + PAD, y1 + 60), (-PAD, y1 + 60)]), .8); S.fill(m, hexc("#8C7A3C")); h = y1 - y0; n = 6000; y = np.sort(y0 + .28 * h * r.uniform(0, 1, n)); x = r.uniform(-PAD, W + PAD, n); S.dabs(x + PAD, y + PAD, -math.pi / 2 + r.normal(.08, .25, n), 8 + (y - y0) * .16, 3 + (y - y0) * .03, np.where((r.random(n) < .5)[:, None], hexc("#D9B056"), np.where((r.random(n) < .5)[:, None], hexc("#F2D88E"), hexc("#A98138"))), .95, tv=.05, jit=.06)
    n = 5200; y = np.sort(y0 + h * (.22 + .82 * r.uniform(0, 1, n) ** 1.2)); x = r.uniform(-PAD, W + PAD, n); k = (y - y0) / h; q = np.sin((x - 700) / (y - hor + 16) * 2.6) > -.25; c = np.where(q[:, None], np.where((r.random(n) < .45)[:, None], hexc("#6E8A38"), np.where((r.random(n) < .5)[:, None], hexc("#A9B44C"), hexc("#3F5A2A"))), hexc("#6A4F30")); S.dabs(x + PAD, y + PAD, r.normal(-.8, .7, n), 16 + 44 * k, 8 + 22 * k, c, .95, bend=r.normal(0, .3, n), tv=.05, jit=.06); return S
def gro_field(): return rows(sheet(73), 304, 520, 300)
def cut(S, line, col, sizes=((40, 1.7), (20, 1.7), (10, .8)), crumbs=2200):
    """The face of the cut: everything under the line, painted with col(x, y)."""
    r = S.rng; x = np.linspace(-PAD, W + PAD, 90); y = line(x); m = S.frisket(at(np.vstack([np.column_stack([x, y]), [(W + PAD, H + PAD), (-PAD, H + PAD)]])), 1.); S.fill(m, hexc("#3A271A"))
    for sz, dn in sizes: S.cover(m, col, sz, lambda a, b: r.normal(.05, .5, len(a)), .9, dn, 2.0, .3, tv=.07, jit=.055)
    n = crumbs; a = r.uniform(-PAD, W + PAD, n); b = line(a) + 8 + 600 * r.uniform(0, 1, n) ** 1.3; R = r.gamma(2.2, 1.8, n) + 1.5; c = np.clip(col(a + PAD, b + PAD) * np.where(r.random(n) < .5, 1.4, .58)[:, None], 0, 1); S.dabs(a + PAD, b + PAD, r.uniform(0, 3, n), R * 1.9, R * 1.3, c, .85, tv=.05); return m
def crust(S, line, cols=("#C79A64", "#E3BE88", "#8A6238")):
    r = S.rng; n = 500; a = r.uniform(-PAD, W + PAD, n); S.dabs(a + PAD, line(a) + PAD + r.normal(0, 3, n), r.normal(0, .2, n), r.uniform(18, 46, n), r.uniform(6, 13, n), np.array([hexc(c) for c in cols])[r.integers(0, 3, n)], .95, tv=.07, jit=.05); x = np.linspace(-PAD, W + PAD, 45); S.ink(at(np.column_stack([x, line(x) + 2])), 2.2, a=.45, wob=1.)
def gro_soil():
    """Three soils on top of each other: dark humus, pale sand, blue-grey clay in blocks."""
    S = sheet(74); r = S.rng; nz = G(75, 90, 3, (2.2, .8)); C3 = [[hexc(c) for c in t] for t in (("#33231A", "#523826", "#76543A"), ("#A67C4A", "#CDA36A", "#EBCB94"), ("#242C2E", "#37444A", "#526068"))]
    def col(a, b):
        n = len(a); y = b - PAD; q = nz[np.clip(b, 0, S.h - 1).astype(int), np.clip(a, 0, S.w - 1).astype(int)] + r.normal(0, .11, n); k = (y > bed(0, a - PAD)).astype(int) + (y > bed(1, a - PAD)); t = np.where(q < .42, 0, np.where(q < .62, 1, 2)); c = np.array(C3)[k, t]; return c * (1 - .30 * np.clip((y - 800) / 280, 0, 1))[:, None]
    cut(S, gro_y, col, ((34, 1.8), (17, 1.8), (9, .9)), 1500); n = 3600; a = r.uniform(-PAD, W + PAD, n); u = r.uniform(0, 1, n); b = bed(0, a) + 8 + u * (bed(1, a) - bed(0, a) - 16); R = r.gamma(2., 1.2, n) + 1.6; S.dabs(a + PAD, b + PAD, r.uniform(0, 3, n), R * 1.5, R * 1.3, np.array([hexc(c) for c in ("#F3DCAE", "#8E6A40", "#D9B27A", "#B98A56")])[r.integers(0, 4, n)], .9, tv=.05)          # grains of sand
    for _ in range(64):                                              # clay breaks in blocks
        a, b = r.uniform(-PAD, W + PAD), r.uniform(0, 1); y = float(bed(1, a)) + 14 + b * 260; P = [(a, y)]; q = r.choice([0., math.pi / 2]) + r.normal(0, .3); [P.append((P[-1][0] + math.cos(q + r.normal(0, .35)) * r.uniform(22, 46), P[-1][1] + abs(math.sin(q + r.normal(0, .35))) * r.uniform(14, 34))) for _ in range(3)]; S.ink(at(P), r.uniform(2.5, 5), hexc("#141A1C"), .75, .8, .5); S.ink(at(np.array(P) + (2.5, 2.5)), 1.6, hexc("#71808A"), .45, .8, .5)
    x = np.linspace(-PAD, W + PAD, 70); [S.ink(at(np.column_stack([x, bed(i, x)])), 3., hexc("#1D140E"), .7, .1, .5) for i in (0, 1)]
    for a, b, R in ((1660, 740, 26), (1780, 700, 18), (940, 716, 18), (420, 654, 12), (1560, 780, 15), (1850, 770, 22)): stone(S, a, b, R, .05)
    for a in r.uniform(-60, 1980, 12): abs(a - PX) > 120 and crack(S, a, float(gro_y(a)), .7)
    crust(S, gro_y, ("#A67E50", "#C9A06A", "#6E4C30")); return S
def big_beet(S, x, y, k):
    """The beet of the close-up: shoulders above the soil, a long tap root."""
    c = [hexc("#4E1822"), hexc("#8F3743"), hexc("#CF807C")]; shape(S, [(x - .15 * k, y - .10 * k), (x, y - .14 * k), (x + .15 * k, y - .10 * k), (x + .235 * k, y + .07 * k), (x + .21 * k, y + .27 * k), (x + .10 * k, y + .43 * k), (x + .025 * k, y + .60 * k), (x + .005 * k, y + .74 * k), (x - .03 * k, y + .58 * k), (x - .12 * k, y + .42 * k), (x - .215 * k, y + .26 * k), (x - .23 * k, y + .06 * k)], c, k * .06, 1.35, (-.8, -.45), 3., split=.0)
    for j, h in enumerate((.02, .12, .23, .34)): w = (.225, .225, .18, .11)[j]; S.ink(at([(x - w * k * .8, y + h * k), (x - w * .1 * k, y + (h + .022) * k), (x + w * k * .55, y + (h + .012) * k)]), 2.2, hexc("#4E1822"), .6, .7)
def gro_plant():
    """The crop between weather and soil: water goes in through the roots, up the stalks and out through the leaves."""
    S = sheet(76); r = S.rng; k = 372; y = float(gro_y(PX)); rc = hexc("#D2B090"); rr = np.random.default_rng(5); w0 = S.rng; S.rng = rr
    for a0, L, d in ((2.55, 300, (-60, 110)), (.62, 330, (62, 104)), (2.15, 300, (-44, 165)), (1.0, 300, (44, 170)), (1.75, 190, (-8, 246)), (1.4, 200, (6, 250))): root(S, PX + d[0], y + d[1], a0, L, 8.5, rc, 0, rr)
    S.rng = w0; big_beet(S, PX, y, k); inset(S, beet, PX, y - .10 * k, k * 1.02, (1.35, 1.35, 1.35, .1), 1.25, droop=.06, seed=11)
    for p, q, d in ((90, 168, .18), (372, 150, .28), (690, 176, .2), (1700, 170, .12), (1880, 150, .2)):
        inset(S, beet, p, float(gro_y(p)) + 3, q, (1.3, 1.4, 1.3, .2), 1.6, droop=d, seed=p); y0 = float(gro_y(p)); shape(S, [(p - 17, y0 - 4), (p + 17, y0 - 4), (p + 22, y0 + 26), (p + 12, y0 + 56), (p + 1, y0 + 84), (p - 12, y0 + 56), (p - 21, y0 + 26)], [hexc("#5A1E26"), hexc("#97404A"), hexc("#D08A84")], 11, 1.4, (-.8, -.5), 2.4, split=.0); [root(S, p + e, y0 + 44 + f, math.pi / 2 + g, 110 * h, 3.6, rc) for e, f, g, h in ((0, 34, .0, .9), (-12, 0, .8, .7), (12, 0, -.8, .7))]
    x = np.r_[r.uniform(-PAD, 1010, 110), r.uniform(1470, W + PAD, 60)]; n = len(x); P = stems(S, x, gro_y(x) + 4, r.uniform(12, 44, n), r.uniform(2.6, 5, n), r.normal(.06, .30, n), DRY[0], np.where((r.random(n) < .4)[:, None], DRY[3], hexc("#7F9A46"))); ink_stems(S, P, 6, 1.3, .55); return S
def gro_flow():
    """The water on its way: drops in along the roots, a fine warm mist from the leaves."""
    S = sheet(77); r = S.rng; y = float(gro_y(PX)); X, Y, A, R = [], [], [], []
    for a0, L, d in ((2.55, 300, (-60, 110)), (.62, 330, (62, 104)), (2.15, 300, (-44, 165)), (1.0, 300, (44, 170))):
        for t in np.linspace(.28, 1.12, 8): X.append(PX + d[0] + math.cos(a0 + .25 * t * (1 if a0 < 1.57 else -1)) * L * t); Y.append(y + d[1] + math.sin(a0) * L * t + r.normal(0, 9)); A.append(a0 + math.pi); R.append(3.2 + 2.6 * (1.15 - t))
    X, Y, A, R = map(np.array, (X, Y, A, R)); X = X + r.normal(0, 8, len(X)); drops(S, X, Y, A, R * 3.6, R * 1.25, light=hexc("#A9DAD8"), dark=hexc("#1D5A62"))
    for j, (a, b, d) in enumerate(((-236, -226, -1), (-190, -330, -1), (-66, -396, -1), (44, -334, 1), (150, -320, 1), (280, -306, 1))):   # breath from the leaves: curling threads that thin out upwards
        t = np.linspace(0, 1, 16); h = 170 + 40 * math.sin(j * 2.1); P = np.column_stack([PX + a - 70 * t ** 1.4 + 20 * np.sin(t * 6.5 + j * 1.3) * t ** .6, np.maximum(y + b - h * t, -60)]); B = np.zeros((S.h, S.w), np.float32); from_line(B, at(P), 10 * (1 - t) ** .6 * (.35 + .65 * t ** .3) + 1.2); S.fill(cv2.GaussianBlur(B, (0, 0), 6) * .55, hexc("#FFF8E4")); S.fill(cv2.GaussianBlur(B, (0, 0), 1.) * .62, hexc("#FFFBEE")); B[:] = 0; [cv2.circle(B, (int((P[q, 0] + PAD + r.normal(0, 13)) * 16), int((P[q, 1] + PAD + r.normal(0, 10)) * 16)), int(r.uniform(1.8, 3.6) * 16), 1., -1, cv2.LINE_AA, 4) for q in r.integers(1, 15, 9)]; S.fill(cv2.GaussianBlur(B, (0, 0), .8) * .85, hexc("#FFFDF2"))
    return S
GRODA = Part(GV, [("sky", gro_sky, 1e6, .7), ("far", gro_far, 60., .8), ("field", gro_field, 3., .9), ("soil", gro_soil, .857, 1.), ("plant", gro_plant, .857, 1.), ("flow", gro_flow, .857, 1.), ("text",)], (330, 138, .75), [[("Limna väger in\nväder, jordart\noch gröda.", 128, 812, 114, CREAM)]])

# ---------------------------------------------------------------- 3c. the days ahead, painted as a landscape
VV = View(250, .15, .857, 4.4); NOWX, RINGX = 300, 958
def vk_y(x): x = np.asarray(x, float); return 446 + 7 * np.sin(x * .005 + 2.) + 4 * np.sin(x * .018)
LEVEL = np.array([(-130, 520), (150, 528), (400, 552), (650, 594), (900, 660), (1100, 728), (1300, 800), (1420, 826), (1500, 800), (1600, 706), (1720, 620), (1860, 570), (2050, 548)], float)
_LV = spline(LEVEL, 12)
def level(x): return np.interp(np.asarray(x, float), _LV[:, 0], _LV[:, 1])
def vk_sky():
    S = sky(sheet(81), (260, 120, 260), hexc("#7DB0BE"), hexc("#CBD8C4"), hexc("#F8E2AA"), [(980, 70, 150, 34, .7)], 31, 38); x = (np.arange(S.w) - PAD)[None, :]; k = (sm(x, 1150., 1750.) * .55)[..., None]; S.c[..., :3] = S.c[..., :3] * (1 - k) + k * hexc("#7C9296"); sun_disc(S, 236, 118, 62); return S
def vk_far():
    S = sheet(82); r = S.rng; cloud(S, [(1090, 74, 40), (1140, 60, 50), (1196, 80, 38)], ("#A3B3AE", "#C3CDC0", "#E0E2CE", "#FBF0D2"), 20); cloud(S, [(1480, 60, 90), (1620, 0, 140), (1780, 20, 150), (1940, 40, 140), (1400, 100, 56), (1700, 120, 86), (1860, 120, 84), (1550, 116, 66)], ("#485D64", "#677F84", "#98ABA8", "#E4DABD"))
    dk = [mix(q, HA, .16) for q in (hexc("#2F3F24"), hexc("#55632E"), hexc("#8E9039"), hexc("#E2C864"))]
    for a, h in ((30, 120), (84, 160), (980, 130), (1034, 164), (1250, 120)): spruce(S, a, 258, h, h * .84, mix(hexc("#3A4E34"), HA, .2), mix(hexc("#9AA04C"), HA, .2))
    for a in np.r_[np.arange(-100, 430, 66), np.arange(870, 2060, 70)]: R = r.uniform(24, 42); crown(S, [(a + r.normal(0, R * .4), 258 - R * r.uniform(.3, 1.3), R * r.uniform(.7, 1.)) for _ in range(4)], dk, 12, (-.75, -.6), rim=.4)
    inset(S, cottage, 520, 260, 22, (4.4, 7.4, 10.6, 1.2), 1.8, hz=.06, hcol=HA); smoke(S, 520 + 22 * 1.82, 260 - 22 * 6.38, 100, hexc("#C9C4B2"), .45, 1.3); crown(S, [(a, 260, r.uniform(9, 18)) for a in np.linspace(-110, 2030, 54)], dk, 7, (-.7, -.6)); return S
def vk_field(): return rows(sheet(83), 256, 456, 250)
def vk_soil(level=level, wet_=None, cracks=1.):
    """Below the line the soil still holds water, above it is dry. The line sinks day by day until the rain comes."""
    S = sheet(84); r = S.rng; nz = G(85, 120, 4, (2., .8)); dry = [hexc(c) for c in ("#6B4529", "#94683F", "#BE8F5C")]; wet = [hexc(c) for c in ("#14292D", "#1F3D42", "#32595C")]
    def col(a, b): n = len(a); x, y = a - PAD, b - PAD; q = nz[np.clip(b, 0, S.h - 1).astype(int), np.clip(a, 0, S.w - 1).astype(int)] + r.normal(0, .09, n); t = np.where(q < .43, 0, np.where(q < .60, 1, 2)); k = sm(y + r.normal(0, 5, n), level(x) - 6, level(x) + 10); d = np.array(dry)[t] * (1.08 - .25 * np.clip((y - vk_y(x)) / 300, 0, 1))[:, None]; return mix(d, np.array(wet)[t] * (1 - .30 * np.clip((y - 760) / 320, 0, 1))[:, None], k)
    cut(S, vk_y, col, crumbs=2400); n = 420 if wet_ is None else 800 * wet_; a = r.uniform(-PAD, W + PAD, n); u = r.uniform(0, 1, n) ** 1.5; b = level(a) + 16 + u * (300 if wet_ is None else 460); ok = (b < 1080) & ~((a < 1120) & (b > 720)); a, b, u = a[ok], b[ok], u[ok]; n = len(a); R = r.uniform(1.5, 4.2, n); drops(S, a, b, np.full(n, math.pi / 2), R * 2.6, R, light=hexc("#8FC4C4"), dark=hexc("#0E2226"), a=.75)
    for a, k in () if wet_ or not cracks else ((760, .5), (900, .55), (1040, .8), (1110, .9), (1190, 1.1), (1262, 1.2), (1330, 1.35), (1400, 1.3), (1462, 1.2), (1530, .8)): crack(S, a + r.normal(0, 12), float(vk_y(a)), k)
    for a, b, R in ((1240, 640, 24), (1020, 590, 16), (1700, 820, 40), (1480, 930, 34), (1860, 940, 46), (1300, 1000, 30), (1120, 900, 20)): stone(S, a, b, R, .35)
    crust(S, vk_y); return S
def vk_line():
    """The gold line is what Limna works out: drawn up to today, then dabbed ahead, day by day."""
    S = sheet(86); r = S.rng; gold, lt = hexc("#E9BE4E"), hexc("#FBE39A"); x = np.linspace(-PAD, NOWX, 40); P = np.column_stack([x, level(x)]); B = np.zeros((S.h, S.w), np.float32); from_line(B, at(P), np.full(40, 9.)); x = np.arange(NOWX + 26, W + PAD, 46.)
    for a in x: q = np.linspace(a, a + 25, 5); from_line(B, at(np.column_stack([q, level(q)])), np.array([5., 8.5, 9., 8., 5.]))
    S.fill(cv2.GaussianBlur(B, (0, 0), 11) * .75, gold); d = fbm((S.h, S.w), 20, 87, 3); S.fill(B * (.75 + .25 * sm(d, .3, .5)), gold); S.fill(cv2.GaussianBlur(np.roll(B, -2, 0), (0, 0), 1.) * .5 * (d > .5), lt)
    c = at((NOWX, float(level(NOWX)))); shape(S, [(c[0] - PAD + math.cos(q) * 17, c[1] - PAD + math.sin(q) * 17) for q in np.linspace(0, 6.28, 12, endpoint=False)], [gold, hexc("#F4D06A"), lt], 9, .4, ink=3.2, split=-.2); cx, cy = RINGX, float(level(RINGX))
    for i, R in enumerate((30, 54, 82)): th = np.linspace(0, 2 * math.pi, 160); dip = sum(.09 * np.exp(-((((th - c_ + math.pi) % (2 * math.pi)) - math.pi) / .26) ** 2) for c_ in (2.36, 5.50)) if i == 1 else 0; B[:] = 0; from_line(B, np.column_stack([cx + np.cos(th) * R * (1 - dip) + PAD, cy + np.sin(th) * R * (1 - dip) * .96 + PAD]), 6. * (.65 + .35 * np.sin(th * 2.5 + i * 2) ** 2)); S.fill(cv2.GaussianBlur(B, (0, 0), 9) * .6, gold); S.fill(B * (.98 - .20 * i), hexc("#F9DD8C"))
    drop(S, cx, cy + 3, 17); return S
def vk_life(q=1.):
    """The same crop day after day: fresh, still fresh where the ring is, hanging when nobody watered, fresh again after the rain."""
    S = sheet(88); r = S.rng; rc = hexc("#D2B090")
    for p, k, d in ((96, 172, .0), (300, 168, .04), (520, 174, .08), (740, 170, .12), (958, 172, .20), (1176, 156, 1.35), (1384, 142, 1.75), (1600, 158, .7), (1814, 172, .06)):
        y0 = float(vk_y(p)); inset(S, beet, p, y0 + 3, k, (1.4, 1.4, 1.4, .25), 1.6, droop=d * q, seed=p); shape(S, [(p - 15, y0 - 4), (p + 15, y0 - 4), (p + 19, y0 + 22), (p + 11, y0 + 48), (p + 1, y0 + 74), (p - 11, y0 + 48), (p - 18, y0 + 22)], [hexc("#5A1E26"), hexc("#97404A"), hexc("#D08A84")], 10, 1.4, (-.8, -.5), 2.2, split=.0); [root(S, p + e, y0 + 38 + f, math.pi / 2 + g, 118 * h, 3.6, rc) for e, f, g, h in ((0, 30, .0, .95), (-11, 0, .8, .7), (11, 0, -.8, .7))]
    x = np.r_[r.uniform(-PAD, 1040, 120), r.uniform(1040, W + PAD, 80)]; n = len(x); P = stems(S, x, vk_y(x) + 4, r.uniform(12, 40, n), r.uniform(2.6, 5, n), r.normal(.06, .30, n), DRY[0], np.where((r.random(n) < np.where(x > 1040, .7, .25))[:, None], DRY[3], hexc("#7F9A46"))); ink_stems(S, P, 6, 1.3, .55); rain(S, 1530, 2080, 150, 440, 560, a=.55, w=2.6); a = r.uniform(1540, 2030, 46); y = vk_y(a); drops(S, a, y - r.uniform(4, 18, 46), np.full(46, -math.pi / 2) + r.normal(0, .8, 46), np.full(46, 6.), r.uniform(1.4, 2.6, 46)); return S
VECKAN = Part(VV, [("sky", vk_sky, 1e6, .7), ("far", vk_far, 60., .8), ("field", vk_field, 3., .9), ("soil", vk_soil, .857, 1.), ("life", vk_life, .857, 1.), ("line", vk_line, .857, 1.), ("text",)], (236, 118, .7), [[("Och ser törsten\ninnan den syns.", 128, 868, 128, CREAM)]])

# ---------------------------------------------------------------- 4. the end: evening on the farm
EV = View(662, 5.2, 24., 40.); HE = hexc("#EBCB8E"); PC, PR = (1478, 868), (340, 64)
def end_sky(): return sky(sheet(61), (960, 560, 420), hexc("#93B4B4"), hexc("#DCD7B4"), hexc("#FBE3AC"), [(250, 200, 300, 70, 1.2), (1700, 150, 300, 76, 1.2), (1300, 60, 220, 40, .8)], 23, 42)
def end_far():
    S = sheet(62); r = S.rng; x = np.linspace(-PAD, W + PAD, 40)
    for y0, k, sd in ((622, .60, 3), (642, .40, 4)): rr = np.random.default_rng(sd); y = y0 + 15 * np.interp(x, np.linspace(-PAD, W + PAD, 8), rr.normal(0, .8, 8)); c = mix(hexc("#6E7E58"), HE, k); m = S.frisket(at(np.vstack([np.column_stack([x, y]), [(W + PAD, 700), (-PAD, 700)]])), 1.); S.fill(m, c); S.cover(m, c, 10, 0., .9, 1.6, 3.2, .3, tv=.04, jit=.05)
    for a, h in ((-20, 110), (40, 150), (92, 120), (560, 84), (598, 104), (1240, 70), (1660, 130), (1712, 168), (1768, 140), (1830, 180), (1890, 150)): spruce(S, a, 668, h, h * .84, mix(hexc("#3A4E34"), HE, .20), mix(hexc("#9AA04C"), HE, .2))
    for a in np.r_[np.arange(-100, 640, 56), np.arange(700, 1200, 52), np.arange(1240, 2060, 62)]: R = r.uniform(16, 32); crown(S, [(a + r.normal(0, R * .5), 666 - R * r.uniform(.3, 1.3), R * r.uniform(.7, 1.)) for _ in range(4)], [mix(q, HE, .20) for q in (hexc("#34432A"), hexc("#5E6B34"), hexc("#979640"), hexc("#E6CB6C"))], 9, (.0, -.9), rim=.45)
    return S
def end_wet(x, y): return ((x > 640 + (y - 680) * -1.1) & (x < 1130 + (y - 680) * .55)) * 1.
def end_land():
    """The whole farm at once: the field that got its water green in the middle, wheat on either side, the pond to the right."""
    S = sheet(63); r = S.rng; m = S.frisket(at([(-PAD, 664), (W + PAD, 664), (W + PAD, H + PAD), (-PAD, H + PAD)]), .8); S.fill(m, hexc("#7C7A38")); nz = G(65, 170, 3, (3.2, .5))
    def col(x, y):
        n = len(x); q = nz[np.clip(y + PAD, 0, S.h - 1).astype(int), np.clip(x + PAD, 0, S.w - 1).astype(int)] + r.normal(0, .07, n); u = (x - 890) / np.maximum(y - 640, 6); g = np.sin(u * 15) > -.2; gr = np.where(g[:, None], np.where((q < .5)[:, None], hexc("#5D8A3C"), hexc("#A3BC50")), hexc("#40552C")); wh = np.where((np.sin(u * 9) > .75)[:, None], hexc("#A98138"), np.where((q < .5)[:, None], hexc("#D6AE56"), hexc("#EFD084"))); me = np.where((q < .42)[:, None], C["grassM"], np.where((q < .62)[:, None], C["grassL"], hexc("#C9B25A"))); c = np.where((end_wet(x, y) > 0)[:, None], gr, wh); c = np.where(((y > 806 + 14 * np.sin(x * .006)) | (x > 1190 + (y - 680) * .55))[:, None], me, c); s = np.clip((y - 900) / 120, 0, 1); s = np.maximum(s, .8 * ((x > 300) & (x < 720) & (np.abs(y - 832 - (x - 300) * .02) < 17))); return mix(c, mix(C["grassD"], hexc("#16272A"), .5), s.astype(np.float32) * .90)
    ground(S, 667, 1200, 600., col, 26000, .085, 3); n = 150; y = 700 + 230 * r.uniform(0, 1, n) ** 1.3; x = r.uniform(-PAD, W + PAD, n); ok = (end_wet(x, y) < 1) & ~((np.abs(x - PC[0]) < 380) & (np.abs(y - PC[1]) < 84)); [S.dabs([a + PAD], [b + PAD], r.uniform(-.4, .4), 3 + (b - 690) * .028, 2.6 + (b - 690) * .024, C[q], .95, tv=.04) for a, b, q in zip(x[ok], y[ok], r.choice(["poppy", "poppy", "daisy", "corn", "gold"], ok.sum()))]
    for a, b, q in sorted(zip(r.uniform(300, 1640, 26), r.uniform(905, 1010, 26), r.integers(0, 4, 26)), key=lambda v: v[1]): R = 5 + (b - 880) * .075; ((np.abs(a - PC[0]) > 370) or b > 955) and (S.ink(at([(a - 2, b + R * 3.2), (a, b)]), 2.4, C["leafM"], .9, .2), (poppy(S, a, b, R * 1.15) if q < 2 else daisy(S, a, b, R * .8) if q == 2 else cornflower(S, a, b, R * .85)))
    for i, a in enumerate(np.arange(1230, 2060, 58)): y = 742 + (a - 1230) * .01; S.ink(at([(a, y + 3), (a + 1, y - 26)]), 5.5, hexc("#6B4F35"), 1., .1, .4); [S.ink(at([(a - 58, y - q - .6), (a, y - q)]), 3.4, hexc("#8A6A48"), .95, .1, .5) for q in (9, 20)] if i else None
    # the pond, painted in level strokes: warm sky, the dark of the bank along its edge
    t = np.linspace(0, 2 * math.pi, 40, endpoint=False); sh = lambda k, d=0: [(PC[0] + math.cos(a) * PR[0] * k * (1 + .05 * math.sin(3 * a)), PC[1] + d + math.sin(a) * PR[1] * k * (1 + .06 * math.sin(2 * a + 1))) for a in t]; mb = S.frisket(at(sh(1.05, -2)), .8); S.fill(mb, C["earthD"]); mw = S.frisket(at(sh(1., 3)), .8); S.fill(mw, hexc("#8FB0A4")); S.cover(mw, lambda a, b: np.where((b - PAD < PC[1] - 34 + r.normal(0, 7, len(a)))[:, None], hexc("#4E6A44"), np.where((r.random(len(a)) < np.clip((b - PAD - PC[1] + 44) / 110, .1, .9))[:, None], hexc("#4F8584"), np.where((r.random(len(a)) < .45)[:, None], hexc("#F3DDA2"), hexc("#B9C7A8")))), 7, 0., .9, 2.4, 6., .03, tv=.05, jit=.03)
    n = 260; a = r.uniform(0, 2 * math.pi, n); a = a[np.argsort(np.sin(a))]; bx, by = PC[0] + np.cos(a) * PR[0] * 1.02, PC[1] + np.sin(a) * PR[1] * 1.04; far = np.sin(a) < .15; P = stems(S, bx[far], by[far] + 3, r.uniform(12, 40, far.sum()) * (.6 + .5 * np.sin(a[far] * 5) ** 2), r.uniform(2, 4, far.sum()), r.normal(.05, .12, far.sum()), C["grassD"], np.where((r.random(far.sum()) < .5)[:, None], C["grassL"], C["leafM"])); ink_stems(S, P, 7, 1.1, .5); nr = np.sin(a) > .25; m_ = int(nr.sum()); P = stems(S, bx[nr], by[nr] + 13, r.uniform(12, 30, m_), r.uniform(2.4, 4.6, m_), r.normal(.05, .2, m_), C["grassD"], np.where((r.random(m_) < .4)[:, None], C["grassL"], C["grassM"])); return S
def end_buoy(S, x, y, k):
    """The buoy small and far away, the robin still on it. k = px per metre."""
    q = lambda P: [(x + a * k, y - b * k) for a, b in P]; tl = [hexc("#12302F"), hexc("#25554F"), hexc("#7FA894")]; t = np.linspace(0, math.pi, 9); iw = k * .02; shape(S, q([(math.cos(a) * .36, math.sin(a) * .29 + .0) for a in t]), tl, k * .06, .2, (-.7, -.6), iw, split=-.1); shape(S, q([(-.07, .28), (.07, .28), (.07, .33), (-.07, .33)]), [hexc("#8A6420"), hexc("#E9BE4E"), hexc("#FBE39A")], k * .03, 0, ink=iw * .7, k=3); S.ink(at(q([(0, .33), (0, .80)])), k * .022, hexc("#4A443A"), 1., .1); panel(S, q([(-.23, .62), (.14, .69), (.21, .43), (-.14, .35)]), [hexc("#D8CDAE")] * 3, k * .05, .1, ink=iw); panel(S, q([(-.20, .595), (.125, .66), (.18, .45), (-.125, .385)]), [hexc("#182C36"), hexc("#2B4C5A"), hexc("#6F949C")], k * .05, .1, ink=0); [S.ink(at(q(l)), iw * .7, hexc("#0F1C22"), .9, .1) for l in ([(-.095, .617), (-.025, .405)], [(.02, .64), (.078, .43)], [(-.165, .49), (.155, .555)])]
    shape(S, q([(-.09, .90), (-.05, .97), (.03, .95), (.08, .88), (.17, .82), (.05, .80), (-.04, .81)]), [hexc("#5A4228"), hexc("#7D6040"), hexc("#A98A60")], k * .03, .3, ink=iw * .8); shape(S, q([(-.09, .90), (-.06, .95), (-.02, .90), (-.01, .84), (-.05, .82)]), [hexc("#B4501C"), hexc("#DE6A26"), hexc("#F39A55")], k * .03, 1., ink=0); p = at(q([(-.055, .93)]))[0]; S.dabs([p[0]], [p[1]], 0, k * .025, k * .025, INK, 1.)
def end_farm():
    S = sheet(64); r = S.rng; crown(S, [(66, 590, 74), (8, 640, 66), (120, 650, 52)], [mix(q, HE, .06) for q in OAK], 14, (.8, -.5), rim=.4); trunk(S, [(62, 806), (64, 660)], [18, 12], [C["woodD"], C["wood"], C["woodL"]], 1); inset(S, cottage, 236, 806, 35, (4.4, 8.6, 10.6, 1.2), 1.7, hz=.0, hcol=HE); smoke(S, 236 + 35 * 1.82, 806 - 35 * 6.38, 210, hexc("#D9CFB6"), .5, 1.1)
    crown(S, [(a, 806, r.uniform(9, 17)) for a in np.r_[np.linspace(140, 226, 5), np.linspace(262, 380, 6), np.linspace(452, 570, 7)]], [C[c] for c in LEAF], 7, (.4, -.8)); [S.dabs(r.uniform(150, 570) + PAD, r.uniform(792, 812) + PAD, r.uniform(0, 3), 7, 5, C[r.choice(["poppy", "daisy", "gold", "corn"])], .95) for _ in range(44)]
    S.dabs([690 + PAD], [872 + PAD], 0., 190, 20, hexc("#2E3A22"), .7, tv=.03); inset(S, farmer_bench, 668, 872, 96, (1.3, 1.7, 1.2, .15), 2.2); S.dabs([PC[0] + 60 + PAD, PC[0] + 64 + PAD], [891 + PAD, 902 + PAD], 0., [116, 84], [16, 10], hexc("#23504E"), .7); inset(S, end_buoy, PC[0] + 60, 888, 138, (.5, 1.1, .5, .1), 2.5)
    for R in (64, 96, 134): t = np.linspace(.0, 2 * math.pi, 60); B = np.zeros((S.h, S.w), np.float32); from_line(B, np.column_stack([PC[0] + 60 + np.cos(t) * R + PAD, 890 + np.sin(t) * R * .20 + PAD]), 2.4 * (.6 + .4 * np.sin(t * 2.5 + R) ** 2)); B[:int(888 + PAD), int(PC[0] + 8 + PAD):int(PC[0] + 114 + PAD)] = 0; S.fill(B * .7, hexc("#FFF1CC"))
    birds(S, [(1500, 372, 13), (1546, 350, 10), (1580, 380, 8), (1622, 344, 9), (318, 330, 10), (356, 316, 8)]); return S
def end_front():
    S = sheet(66); r = S.rng; dk, md = hexc("#0F1912"), hexc("#2A3B20")
    for x0, x1, n, h0, h1, le in ((-130, 240, 130, 90, 300, .12), (1660, 2050, 150, 90, 310, -.12), (200, 1720, 210, 40, 120, 0.)): x = r.uniform(x0, x1, n); P = stems(S, x, 1140 + r.uniform(-10, 40, n), r.uniform(h0, h1, n), r.uniform(8, 14, n), r.normal(le, .17, n), dk, np.where((r.random(n) < .28)[:, None], C["grassG"], np.where((r.random(n) < .5)[:, None], C["leafL"], md)), 11, .5); ink_stems(S, P, 4, 2.4)
    for t, x, y, R, bx in (("p", 70, 896, 46, 60), ("p", 166, 974, 38, 172), ("c", 20, 980, 30, 26), ("d", 236, 1024, 24, 236), ("p", 1846, 890, 46, 1860), ("p", 1742, 978, 36, 1750), ("c", 1900, 996, 30, 1896), ("c", 1690, 1030, 24, 1694), ("d", 1806, 1026, 25, 1808), ("d", 330, 1052, 18, 330)): S.ink(at([(bx, 1190), ((bx + x) / 2 + 8, (1190 + y) / 2), (x, y)]), 6., mix(C["leafM"], dk, .3), 1., .1, .5); poppy(S, x, y, R, r.normal(0, .25)) if t == "p" else cornflower(S, x, y, R) if t == "c" else daisy(S, x, y, R)
    return S
def end_leaves(): return oak_leaves((([(2070, -50), (1910, 6), (1760, 20), (1620, 4)], 13), ([(1890, 6), (1850, 50), (1840, 104)], 7), ([(2000, -20), (1974, 70), (1960, 160)], 8), ([(-150, -40), (0, 4), (140, 14), (270, 0)], 12), ([(20, 6), (44, 50), (54, 104)], 7), ([(-70, -10), (-40, 70), (-24, 150)], 8)), 67)
SLUTET = Part(EV, [("sky", end_sky, 1e6, .5), ("far", end_far, 160., .9), ("land", end_land, 30., .3), ("farm", end_farm, 24., 1.), ("text",), ("front", end_front, 2.4, .55), ("leaves", end_leaves, 2., .45)], (960, 640, .35), [[("Vatten där det gör nytta.", "mid", 430, 92, LOGO), ("limna.se", "mid", 512, 52, LOGO), ("Under utveckling vid LTH", "mid", 566, 32, LOGO)]], logo=(960, 216, 660))
PARTS = dict(torkan=TORKAN, appen=APPEN, sensorn=SENSORN, groda=GRODA, veckan=VECKAN, slutet=SLUTET)
