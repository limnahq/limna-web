"""What the book itself is painted with: the table it lies on, the cover, the inside of the cover and the small pictures on the left pages.
    python _film/bookart.py [name ...]      -> cache/book-<name>.npy"""
import os, sys, math, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); CACHE = os.path.join(HERE, "cache")
from brush import Sheet, hexc, mix, sm, fbm
from scenery import W, H, PAD, sheet, shape, at, cornflower, poppy, daisy, seedling, boots, thermos, bicycle, dog_sitting, wheat, drop, INK
HP = 9 / 16; EDGE = .030; TEAL, TEALD, TEALL = hexc("#1F5451"), hexc("#143B3A"), hexc("#3A7873"); PAPER = hexc("#F1E6CC")
TX, TY, TK = -1.30, -.50, 1000                                      # the table: left, top and points per page width
CW, CH = 1920, int(round(1920 * (HP + 2 * .022) / (1 + EDGE)))       # the cover in points
def path(n): return os.path.join(CACHE, "book-%s.npy" % n)
def disc(x, y, R, k=1., n=40): a = np.linspace(0, 2 * math.pi, n, endpoint=False); return [(x + math.cos(q) * R, y + math.sin(q) * R * k) for q in a]
def mask(S, P, soft=0.): m = np.zeros((S.h, S.w), np.float32); cv2.fillPoly(m, [np.round(at(P) * 16).astype(np.int32)], 1., cv2.LINE_AA, 4); return cv2.GaussianBlur(m, (0, 0), soft) if soft else m
def sprig(S, x0, y0, x1, y1, w, side=1):
    """A stalk with a few narrow leaves, picked and laid down."""
    t = np.linspace(0, 1, 9); L = math.hypot(x1 - x0, y1 - y0); nx, ny = -(y1 - y0) / L, (x1 - x0) / L; P = np.column_stack([x0 + (x1 - x0) * t + nx * L * .09 * np.sin(np.pi * t) * side, y0 + (y1 - y0) * t + ny * L * .09 * np.sin(np.pi * t) * side]); S.ink(at(P), w * 1.6, INK, .9, .15, .3); S.ink(at(P), w, hexc("#7E9A48"), 1., .15, .3); a0 = math.atan2(y1 - y0, x1 - x0)
    for i, s in ((1, 1), (2, -1), (4, 1), (5, -1)): a = a0 + s * .55; q = P[i]; l = L * (.24 - .02 * i); shape(S, [tuple(q), (q[0] + math.cos(a - .16 * s) * l * .5, q[1] + math.sin(a - .16 * s) * l * .5), (q[0] + math.cos(a) * l, q[1] + math.sin(a) * l), (q[0] + math.cos(a + .2 * s) * l * .5, q[1] + math.sin(a + .2 * s) * l * .5)], [hexc("#33472A"), hexc("#6E8A3C"), hexc("#B6C25A")], w * 2.4, a, (-.6, -.8), 1.5, split=-.1)
def table():
    """Old planks in evening light, with the red cup and some picked flowers."""
    w, h = int(3.1 * TK), int(1.6 * TK); S = Sheet(w, h, 201, hexc("#6E4A2C")); r = S.rng; pw = 196; tone = [hexc(c) for c in ("#6F4A2B", "#86603A", "#98703F", "#AC8350")]; g = fbm((h, w), 150, 202, 4, (6., .8))
    for j, y in enumerate(np.arange(-60, h + pw, pw)):
        n = 1500; x, b = r.uniform(0, w, n), r.uniform(y, y + pw, n); q = g[np.clip(b, 0, h - 1).astype(int), x.astype(int)] + r.normal(0, .05, n) + .09 * math.sin(j * 2.3); t = np.clip((q - .22) / .58, 0, .999) * 3; i = t.astype(int); S.dabs(x, b, r.normal(0, .012, n), r.uniform(110, 330, n), r.uniform(7, 20, n), np.array(tone)[i] * (1 - (t - i))[:, None] + np.array(tone)[i + 1] * (t - i)[:, None], .93, tv=.12)
        for _ in range(3):                                           # knots and long grain
            a, c = r.uniform(80, w - 80), r.uniform(y + 40, y + pw - 40); [S.ink(np.column_stack([a + np.linspace(-1, 1, 20) * (60 + 34 * k), c + s * (6 + 7 * k) * np.cos(np.linspace(-1, 1, 20) * 1.5)]), 2.2, hexc("#4A2E1A"), .45, .8, .8) for k in range(3) for s in (-1, 1)]; S.dabs([a], [c], 0., 26, 13, hexc("#3E2616"), .9)
        for _ in range(6): a, c = r.uniform(0, w - 600), r.uniform(y + 14, y + pw - 14); S.ink(np.column_stack([a + np.linspace(0, r.uniform(300, 700), 24), c + np.cumsum(r.normal(0, .9, 24))]), 2., hexc("#4A2E1A"), .4, .8, .8)
        x = np.linspace(0, w, 60); y1 = y + pw + r.normal(0, 1.6, 60); S.ink(np.column_stack([x, y1]), 9, hexc("#3A2415"), .9, 0., .6); S.ink(np.column_stack([x, y1 + 7]), 3.5, hexc("#C39A62"), .45, 0., 1.)
        c = r.uniform(300, w - 300); S.ink([(c, y + 3), (c + 2, y + pw)], 7, hexc("#26160C"), .9, 0., .8); [S.dabs([c + s * 26], [y + pw * v], 0., 11, 10, hexc("#2A1A10"), .95) for s in (-1, 1) for v in (.25, .75)]
    P = lambda x, y: ((x - TX) * TK - PAD, (y - TY) * TK - PAD)        # page widths -> the painters' points
    x, y = P(1.225, .085); m = lambda R, dx=0, dy=0, soft=0.: mask(S, disc(x + dx, y + dy, R), soft)            # the enamel cup, from above
    S.fill(m(96, 34, 32, 16) * .62, hexc("#1E1109")); hx = [(x + 66, y + 34), (x + 118, y + 62), (x + 132, y + 98), (x + 92, y + 104), (x + 44, y + 74)]; S.ink(at(hx), 26, INK, 1., 0., .3, dry=0.); S.ink(at(hx), 19, hexc("#B5382A"), 1., 0., .3, dry=0.); S.ink(at([(a - 3, b - 4) for a, b in hx[:4]]), 5, hexc("#E9806A"), .8, .5, .3)
    S.fill(m(93), INK); S.fill(m(90), hexc("#A93226")); a = np.linspace(0, 2 * math.pi, 46); S.dabs(x + PAD + np.cos(a) * 85, y + PAD + np.sin(a) * 85, a + math.pi / 2, 30, 13, np.where((np.cos(a + 2.3) < 0)[:, None], hexc("#D9553F"), hexc("#8E2A20")), .95); S.fill(m(79), hexc("#F3EAD6")); S.fill(m(72, 2, 2), hexc("#CDBFA3")); S.fill(m(70, 3, 3), hexc("#3A2114")); n = 60; a, q = r.uniform(0, 6.28, n), 64 * r.uniform(0, 1, n) ** .5; S.dabs(x + PAD + 3 + np.cos(a) * q, y + PAD + 3 + np.sin(a) * q, a + 1.57, 26, 8, np.where((r.random(n) < .4)[:, None], hexc("#5A3620"), hexc("#2C180E")), .8); S.ink(at([(x - 40 + 8 * math.cos(v), y - 22 + 26 * math.sin(v)) for v in np.linspace(2.4, 4.4, 9)]), 6, hexc("#E9D9B4"), .75, .7, .3)
    def laid(x0, y0, x1, y1, k, head):
        a, b = P(x0, y0), P(x1, y1); [S.ink(at([(a[0] + 14, a[1] + 12), (b[0] + 14, b[1] + 12)]), 9, hexc("#1E1109"), .4, .2, .5)]; S.fill(mask(S, disc(b[0] + 14, b[1] + 14, k * 1.0), 8) * .5, hexc("#1E1109")); sprig(S, *a, *b, 7, 1); head(S, b[0], b[1], k)
    laid(1.20, .60, 1.13, .335, 44, cornflower); laid(1.29, .62, 1.27, .385, 52, lambda S, x, y, R: poppy(S, x, y, R, .1)); laid(1.33, .56, 1.36, .30, 34, daisy); laid(.30, .665, .55, .645, 34, cornflower); laid(-.02, -.085, -.30, -.075, 44, lambda S, x, y, R: poppy(S, x, y, R, -1.2)); laid(.66, -.06, .84, -.072, 28, daisy)
    for x0, y0, a0 in ((.10, .660, .5), (.80, .672, 2.3), (-.14, .36, -.4), (1.08, -.09, 1.1)):                     # fallen birch leaves
        cx, cy = P(x0, y0); t = np.linspace(0, 1, 16); wd = 24 * np.sin(np.pi * t ** .72) ** .9; Q = np.r_[np.column_stack([-40 + 80 * t, -wd]), np.column_stack([-40 + 80 * t, wd])[::-1]] @ np.array([[math.cos(a0), math.sin(a0)], [-math.sin(a0), math.cos(a0)]]) + (cx, cy); S.fill(mask(S, Q + 9, 5) * .5, hexc("#1E1109")); shape(S, [tuple(q) for q in Q], [hexc("#8E6420"), hexc("#D2A33C"), hexc("#F0CF72")], 9, a0, (-.6, -.8), 1.8, k=2); S.ink(at([(cx - 56 * math.cos(a0), cy - 56 * math.sin(a0)), (cx + 38 * math.cos(a0), cy + 38 * math.sin(a0))]), 2.6, hexc("#5F4A1C"), .85, .4)
    x = np.arange(w)[None] / w; y = np.arange(h)[:, None] / h; return S.c[..., :3] * (1.10 - .34 * x - .16 * y)[..., None]
def cloth(S, c0, c1, c2, seed):
    r = S.rng; n = 5200; x, y = r.uniform(0, S.w, n), r.uniform(0, S.h, n); g = fbm((S.h, S.w), 90, seed, 4); q = g[y.astype(int), x.astype(int)] + r.normal(0, .06, n); c = np.where((q < .44)[:, None], c0, np.where((q < .60)[:, None], c1, c2)); S.dabs(x, y, r.choice([0., math.pi / 2], n) + r.normal(0, .10, n), r.uniform(40, 90, n), r.uniform(10, 22, n), c, .9, tv=.10)
def cropped(S): o = (CH - H) // 2; return S.c[PAD - o:PAD - o + CH, PAD:PAD + CW, :3]
def cover():
    """Cream cloth with a teal back, a border of meadow flowers and the mark, exactly as it is drawn."""
    S = sheet(210, hexc("#EFE6CF")); cloth(S, hexc("#E4D8BB"), hexc("#EFE6CF"), hexc("#F8F1DF"), 211); r = S.rng; o = (CH - H) // 2
    fr = [(150, 24), (W - 62, 24), (W - 62, H - 24), (150, H - 24), (150, 24)]; [S.ink(at(np.column_stack([np.linspace(a[0], b[0], 40), np.linspace(a[1], b[1], 40)])), 3.4, TEAL, .75, .05, .8) for a, b in zip(fr[:-1], fr[1:])]
    x = np.sort(r.uniform(158, W - 70, 640)); hump = 60 + 150 * np.exp(-((x - 150) / 330) ** 2) + 170 * np.exp(-((x - W + 60) / 420) ** 2)
    for i, a in enumerate(x): h = hump[i] * r.uniform(.45, 1.); l = r.normal(0, .16); t = np.linspace(0, 1, 7); S.ink(at(np.column_stack([a + l * h * t ** 1.6, H - 26 - h * t])), r.uniform(3.4, 7), [hexc("#2F4A2C"), hexc("#557238"), hexc("#86993F")][r.integers(0, 3)], .95, .85, .4)
    for a, f, k in ((232, poppy, 46), (330, cornflower, 34), (408, daisy, 26), (520, poppy, 32), (640, cornflower, 24), (770, daisy, 18), (1110, daisy, 18), (1240, cornflower, 24), (1370, poppy, 34), (1490, daisy, 26), (1580, cornflower, 36), (1690, poppy, 50), (1800, cornflower, 32)):
        h = 70 + 150 * math.exp(-((a - 150) / 330) ** 2) + 170 * math.exp(-((a - W + 60) / 420) ** 2) + r.uniform(0, 34); S.ink(at([(a - 8, H - 28), (a - 5, H - 28 - h * .5), (a, H - 28 - h)]), 6, hexc("#3E5A30"), 1., .2, .3); f(S, a, H - 28 - h, k)
    b = np.zeros((S.h, S.w), np.float32); b[:, :PAD + 92] = 1; T = sheet(212, TEAL); cloth(T, TEALD, TEAL, TEALL, 213); S.c[:] = S.c * (1 - b[..., None]) + T.c * b[..., None]; S.ink(at([(93, -40), (94, H / 2), (93, H + 40)]), 4, INK, .8, 0., .5); S.ink(at([(99, -40), (100, H / 2), (99, H + 40)]), 3, hexc("#FFFBEA"), .5, 0., .5)
    m = cv2.imread(os.path.join(HERE, "assets", "logo.png"), cv2.IMREAD_UNCHANGED); w = 900; h = int(round(w * m.shape[0] / m.shape[1])); m = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255; x0, y0 = PAD + 100 + (W - 100 - 60 - w) // 2 + 20, PAD + 400 - h // 2; q = S.c[y0:y0 + h, x0:x0 + w, :3]; q[:] = q * (1 - m) + m * hexc("#1D4743"); return cropped(S)
def inside():
    """The inside of the cover: cloth folded in at the edges and a teal paper with small rings."""
    S = sheet(220, TEAL); cloth(S, TEALD, TEAL, TEALL, 221); T = sheet(222, hexc("#2E6E6A")); cloth(T, hexc("#28625F"), hexc("#2E6E6A"), hexc("#377974"), 223); r = S.rng
    for j, y in enumerate(np.arange(-20, H + 100, 118)):
        for x in np.arange(-40 + (j % 2) * 70, W + 100, 140): [T.ink(at(disc(x, y, R, 1., 30) + disc(x, y, R, 1., 30)[:1]), 2.6, hexc("#8DB7A6"), .55, .05, .4) for R in (9, 19, 30)]
    k = 1920 / (1 + EDGE); m = np.zeros((S.h, S.w), np.float32); o = (CH - H) // 2; y0 = PAD - o + int(.022 * k); m[y0:y0 + int(HP * k), :PAD + int(k)] = 1; S.c[:] = S.c * (1 - m[..., None]) + T.c * m[..., None]; return cropped(S)
def leaf(i):
    """The back of a leaf: warm paper with one small picture from the farm. Seen the right way round when it has been turned."""
    S = sheet(230 + i, PAPER); r = S.rng; n = 2600; x, y = r.uniform(0, S.w, n), r.uniform(0, S.h, n); g = fbm((S.h, S.w), 200, 240 + i, 4); q = g[y.astype(int), x.astype(int)] + r.normal(0, .05, n); S.dabs(x, y, r.normal(0, .25, n), r.uniform(70, 170, n), r.uniform(18, 44, n), np.where((q < .45)[:, None], hexc("#E9DCBD"), np.where((q < .6)[:, None], PAPER, hexc("#F7EEDA"))), .55, tv=.06, jit=.012, hue=.006)
    x, y = 1240, 770; S.fill(mask(S, disc(x, y - 6, 330, .15), 20) * .55, hexc("#C9B98A")); a = r.uniform(-330, 330, 150); [S.ink(at([(x + b, y + r.normal(0, 9)), (x + b + r.normal(0, 9), y - r.uniform(22, 62))]), 4.6, [hexc("#557238"), hexc("#86993F"), hexc("#A9A24E")][r.integers(0, 3)], .9, .8, .3) for b in a]
    if i == 0: boots(S, x, y, 1000)
    elif i == 1: thermos(S, x, y, 980)
    elif i == 2: bicycle(S, x - 14, y, 390)
    elif i == 3: dog_sitting(S, x + 20, y, 660)
    elif i == 4: wheat(S, x + r.uniform(-150, 150, 30), np.full(30, y), r.uniform(300, 450, 30), np.full(30, 12.), .05, 2.1)
    elif i == 5: drop(S, x, y - 200, 112); drop(S, x - 196, y - 106, 52); drop(S, x + 186, y - 126, 64)
    else: [(S.ink(at([(x + a * .3, y), (x + a * .8, y - h * .5), (x + a, y - h)]), 9, hexc("#4D6A36"), 1., .2, .3), f(S, x + a, y - h, k)) for a, h, f, k in ((-126, 300, cornflower, 62), (14, 390, poppy, 88), (146, 262, daisy, 52))]
    return S.c[PAD:PAD + H, PAD:PAD + W, :3]
ART = {"table": (table,), "cover": (cover,), "inside": (inside,), **{"leaf%d" % i: (leaf, i) for i in range(7)}}
def run(n): cv2.setNumThreads(1); t = time.time(); f, *a = ART[n]; np.save(path(n), np.clip(f(*a), 0, 1.2).astype(np.float16)); return "%s %.0f s" % (n, time.time() - t)
def prepare(sel=()):
    todo = [n for n in ART if n in sel or not os.path.exists(path(n))]
    with ProcessPoolExecutor(4) as ex: [print(q, flush=True) for q in ex.map(run, todo)]
if __name__ == "__main__": prepare(sys.argv[1:])
