"""The film. Every shot lays its painted pieces in the picture anew for each frame, moved by wind, water and hands.
    python _film/film.py                      -> out/limna.mp4 at 960x540 with sound (the animatic)
    python _film/film.py --k 1                -> the final film at 1920x1080
    python _film/film.py --at 3.5 12 36.4     -> single frames, out/f-....png"""
import os, sys, time, math, subprocess, argparse
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); CACHE, OUT = os.path.join(HERE, "cache"), os.path.join(HERE, "out")
import numpy as np, cv2
from live import *
import parts as pt
from parts import PARTS, hexc
from loose import path, prepare
from book import Book, Eye, HP
import bookart
FPS = 24; BEAT = .8
START = dict(torkan=0., appen=7.2, pond=12., sensorn=16.8, groda=21.6, veckan=26.4, beslut=33.6, slutet=40.8); END = 50.6; LEAD = 3.2; LIFT, LAND = .85, .80             # seconds; three beats of .8 s to the bar, every shot begins on a bar; the leaf is lifted before it and has landed after it. For LEAD seconds before the first bar the book lies shut and is opened
NAMES = list(START); LEN = {n: (list(START.values()) + [END])[i + 1] - START[n] for i, n in enumerate(NAMES)}
def layer(name, k, blur=0.): return Piece(np.load(os.path.join(CACHE, name + ".npy")), 0, 0, k, blur)
class Bits(dict):
    """The loose pieces of one job."""
    def __init__(s, job, k, blur=0., only=None):
        Z = np.load(path(job)); f = blur if callable(blur) else lambda n: blur
        for n in Z.files:
            if not n.endswith("@") and (only is None or n in only): s[n] = Piece(Z[n], *map(int, Z[n + "@"]), k, f(n))
def lines(job, k): Z = np.load(path(job)); return [Line([Z["%s%d" % (c, i)] if c in "cit" else int(Z["%s%d" % (c, i)]) for c in "citxy"], k) for i in range(sum(n[0] == "n" for n in Z.files))]
def glide(t, T): x = clamp(t / T, -.25, 1.25); return x - .35 * math.sin(2 * math.pi * x) / (2 * math.pi)     # slow in, slow out, never quite still

class Shot:
    def __init__(s, k): s.k = k; s.T = LEN[type(s).__name__.lower()]; s.P = PARTS[s.part]; s.v = s.P.view; s.low = sunlow(k, s.P.sun); s.load()
    def b(s, z, share=1.): return s.v.blur(z) * share
    def lit(s, f, n, warm=1.): f.A = glow(f.A, *s.P.glow); f.light(s.low * np.array([.16, .11, .03], np.float32) * warm); return grade(f.A, n)
    def sunny(s, f, warm=1.): f.light(s.low * np.array([.42, .30, .12], np.float32) * warm); return f
    def birds(s, f, t, P, col="#3A342C"):
        """A few birds far away; the wings beat, then glide."""
        for x, y, r, vx, ph in P:
            X, Y = x + vx * t, y - 5 * t + 4 * math.sin(t * .9 + ph); w = math.sin(t * 13 + ph) * (.35 + .65 * (math.sin(t * 1.3 + ph * 2) > -.2)); L = f.live((X - r * 1.4, Y - r * 1.3, X + r * 1.4, Y + r * 1.1), 1e6, 1); L.draw([(X - r, Y - r * .62 * w), (X - r * .45, Y - r * (.22 + .34 * w)), (X, Y)], r * .20, hexc(col), .8); L.draw([(X, Y), (X + r * .5, Y - r * (.20 + .32 * w)), (X + r * 1.05, Y - r * .5 * w)], r * .18, hexc(col), .8); L.done()

class Torkan(Shot):
    """The last drops from the cup; then he looks up over the field."""
    part = "torkan"; DROPS = (1.05, 1.42, 1.86, 2.42, 3.15)
    def load(s):
        k = s.k; L = lambda n, z, q: layer("torkan-" + n, k, s.b(z, q)); s.sky, s.far, s.land, s.front, s.leaves = L("sky", 1e6, 1.), L("far", 120., .8), L("land", 5.2, .5), L("front", 1.45, .9), L("leaves", 1.3, .7); s.p = Bits("torkan", k); s.p.update(Bits("torkan2", k)); s.sm = Bits("small", k); s.w = lines("text-torkan-0", k) + lines("text-torkan-1", k)
    def draw(s, t, n):
        u = glide(t, s.T); f = Frame(s.k, s.v, (-.022 + .044 * u, .0, .16 * u)); m = twos(t); G = 952.; K = 500.; cx = 1046.
        f.lay(s.sky); f.lay(s.far, 120.); s.sunny(f); f.A = glow(f.A, *s.P.glow)
        s.w[0].write(f, (t - .2) / .75, 1 - ease(t, 3.50, 3.74), 1e6); s.w[1].write(f, (t - 3.72) / .66, 1., 1e6)
        f.lay(s.land, flat=True).lay(s.p["rest"], 3.6); look = ease(m, 3.6, 4.2)
        wag = .30 * math.sin(m * 15) * (bump(m, .5, .7, 1.8, 2.1) + bump(m, 4.5, 4.7, 5.9, 6.3)); f.lay(s.p["dog"], 3.6, warp=lambda X, Y: add(swing(X, Y, 1830, 938, wag, 12, 60, lambda X, Y: sm(X, 1828, 1846)), swing(X, Y, 1716, 758, .13 * look - .05 * math.sin(m * .9), 6, 46, lambda X, Y: sm(763 - Y, 0, 26))))
        i = int(round(3 * ease(m, .30, .95))) if m < 3.7 else 3 + int(round(4 * look)); br = 1.2 * math.sin(m * 1.7); f.lay(s.p["farmer%d" % i], 3.6, warp=lambda X, Y: (np.zeros_like(X), -br * np.exp(-((Y - 560) / 130) ** 2)))
        nod = sum(math.exp(-((t - d - .62) / .16) ** 2) * math.sin((t - d - .62) * 16) for d in s.DROPS); f.lay(s.p["plant"], 3.6, warp=lambda X, Y: swing(X, Y, 1020, 952, .05 * nod - .10 * ease(t, 1.6, 4.5) + .012 * gust(t, 1000.), 10, 90))
        for d in s.DROPS:                                            # hangs, lets go, lands by the flower
            a = t - d; y0 = G - .705 * K
            if -.45 < a < .55:
                q = out(a, -.45, -.05); y = y0 + 14 * q + .5 * 2300 * max(a, 0) ** 2; y < G - .17 * K and f.lay(s.sm["drop"], 3.6, size=.42 * (.35 + .65 * q), move=(cx - 960, y - 540), pivot=(960, 540))
            if .52 < a < .95:
                r = np.random.default_rng(int(d * 100)); e = a - .52; vx, vy = r.uniform(-90, 90, 9), -r.uniform(60, 190, 9); L = f.live((cx - 80, G - 190, cx + 80, G + 20), 3.6); L.spray(cx + vx * e, G - .16 * K + vy * e + 420 * e * e, np.arctan2(vy + 840 * e, vx), 11, 3.4, hexc("#E4F1E4"), a=1 - ease(e, .22, .42)); L.done()
        f.lay(s.front, 1.45, warp=lambda X, Y: sway(X, Y, 1165., 520., 15., t)); f.lay(s.leaves, 1.3, warp=lambda X, Y: hang(X, Y, 9., t))
        a = (t - 2.2) / 4.6                                          # one leaf lets go
        if 0 < a < 1: f.lay(s.sm["leaf"], 1.3, size=.36, turn=1.2 * math.sin(a * 11), move=(1700 - 420 * a + 70 * math.sin(a * 11 + 1) - 960, 60 + 950 * a - 540), pivot=(960, 540))
        return grade(f.A, n)

class Appen(Shot):
    """The phone comes up; the picture on it answers where, how much and when, as the words are written."""
    part = "appen"
    def load(s):
        k = s.k; L = lambda n, z, q: layer("appen-" + n, k, s.b(z, q)); s.sky, s.dry, s.gun, s.front, s.leaves = L("sky", 1e6, 1.), L("dry", 14., .55), L("gun", 26., .3), L("front", 1.45, 1.1), L("leaves", 1.3, 1.); s.p = Bits("app", k, s.b(90., .8)); s.hands(); s.w = lines("text-appen-%d" % (type(s) is Beslut), k)
    def hands(s): s.h = [Bits("hand%d" % i, s.k)["s%d" % i] for i in range(6)]
    def back(s, f, t): f.lay(s.sky); f.lay(s.p["far"], 90.).lay(s.p["smoke"], 90., warp=lambda X, Y: curl(X, Y, 96, 206, 130, 9, t)); return f
    def near(s, f, t): f.lay(s.front, 1.45, warp=lambda X, Y: sway(X, Y, 1165., 420., 13., t, 1.)); f.lay(s.leaves, 1.3, warp=lambda X, Y: hang(X, Y, 10., t, 1.)); return f
    def draw(s, t, n):
        u = glide(t, s.T); f = Frame(s.k, s.v, (.0, .0, 1.1 * u)); s.back(f, t); f.lay(s.dry, flat=True).lay(s.gun, 26.); s.sunny(f); f.cam = (.012 - .024 * u, 0, .05 * u); s.w[0].write(f, (t - .45) / 1.45); s.near(f, t)
        up = out(t, -.1, 1.4); x = sum(ease(t, a, a + .22) for a in (1.0, 1.28, 1.40, 1.52, 1.80)); i = min(int(x), 5); a = x - i; q = dict(move=(8 * math.sin(t * .8), 1000 * (1 - up) + 5 * math.sin(t * 1.15 + .5)), turn=.10 * (1 - up) + .006 * math.sin(t * .9), pivot=(1560., 1080.))
        f.lay(s.h[i], 1e4, **q); a > 0 and i < 5 and f.lay(s.h[i + 1], 1e4, a, **q); return s.lit(f, n)

class Pond(Shot):
    """The buoy rocks, the rings run out, the robin looks round."""
    part = "slutet"
    def load(s):
        import shots as sh; from pond import BX, BZ
        s.sh, s.BX, s.BZ = sh, BX, BZ; s.v = sh.View(sh.HOR, sh.CAM, BZ, 1., sh.F); k = s.k; Z = sh.Z; bl = lambda z: 3.6 * abs(1 / BZ - 1 / z) / abs(1 / BZ - 1 / 13.); L = lambda n, z, q=1.: layer(n, k, bl(z) * q); s.sky, s.far, s.land, s.oak, s.reeds, s.front, s.leaves = layer("sky", k, 4.5), L("far", Z["far"]), L("land", Z["bank"], 1.15), L("oak", Z["bank"]), L("reeds", Z["bank"], .7), L("front", Z["front"], .8), L("leaves", Z["leaves"], .6)
        s.p = Bits("pond", k, lambda n: dict(farm=bl(Z["farm"]) * .75, smoke=bl(Z["farm"]), water=0.).get(n, bl(Z["jetty"]) * .5)); s.w = lines("text-pond-0", k); y, x = np.mgrid[0:H, 0:W].astype(np.float32); s.low = (np.exp(-(np.hypot((x - 600) / 1.7, y - 170) / 210) ** 1.4))[..., None]; s.low = cv2.resize(s.low, (int(W * k), int(H * k)), interpolation=cv2.INTER_AREA)[..., None]
        w0 = s.p["water"].c; w3 = bokeh(w0, 4. * k); yy, xx = np.mgrid[0:w0.shape[0], 0:w0.shape[1]] / k; yy, xx = yy + s.p["water"].y - PAD, xx + s.p["water"].x - PAD; zz = sh.CAM * sh.F / np.maximum(yy - sh.HOR, 1); q = np.clip(3.6 * np.abs(1 / BZ - 1 / zz) / abs(1 / BZ - 1 / 13.) / 4., 0, 1)[..., None]; m = sm(yy, sh.bank_y(xx) - 4, sh.bank_y(xx) + 1)[..., None]; s.p["water"].c = ((w0 * (1 - q) + w3 * q) * m).astype(np.float32)
        s.bu = [Bits("buoy%d" % i, k)["b%d" % i] for i in range(4)]; Q = np.load(path("buoy0")); fig = np.zeros((H + 2 * PAD, W + 2 * PAD, 4), np.float32); a, (X, Y) = Q["b0"], Q["b0@"]; fig[Y:Y + a.shape[0], X:X + a.shape[1]] = a; s.wy = sh.wl(BZ); wy = s.wy + PAD; ys = np.arange(H + 2 * PAD, dtype=np.float32); r = fig[np.clip(2 * wy - ys, 0, H + 2 * PAD - 1).astype(int)]; r[:int(wy) - 2] = 0; r = cv2.GaussianBlur(r, (0, 0), sigmaX=1.2, sigmaY=5); r = r * (.80 * (1 - sm(ys, wy, wy + 330)))[:, None, None]; r[..., :3] *= np.array([.62, .78, .76]); from live import cut; c, X, Y = cut(r); s.refl = Piece(c, X, Y, k)
        s.tex = fbm((H, W), 22, 9, 3, (2.5, .6))
    def shimmer(s, X, Y, t, a=1.):
        d = np.maximum(Y - s.sh.HOR, 150.); return a * (.0105 * d * np.sin(2600 / d * 2.2 + 1.7 * t + .004 * X) + .0065 * d * np.sin(2600 / d * 4.1 - 1.3 * t + .009 * X)), a * .0016 * d * np.sin(.006 * X + 1.2 * t + 900 / d)
    def draw(s, t, n):
        sh, BX, BZ, k = s.sh, s.BX, s.BZ, s.k; Z = sh.Z; u = glide(t, s.T); f = Frame(k, s.v, (-.010 + .020 * u, 0, .05 + .09 * u)); m = twos(t); bob, roll = 3.2 * math.sin(1.45 * t), .014 * math.sin(1.05 * t + .6); bx = W / 2 + sh.F * BX / BZ
        f.lay(s.sky); s.birds(f, t, [(1180, 84, 13, 26, 0.), (1222, 66, 10, 26, 1.7), (1250, 92, 8, 26, 3.1), (1330, 50, 8, 24, 4.)]); f.lay(s.far, Z["far"]).lay(s.p["farm"], Z["farm"]).lay(s.p["smoke"], Z["farm"], warp=lambda X, Y: curl(X, Y, 893, 79, 190, 12, t)); f.light(s.low * np.array([.60, .43, .19], np.float32))
        f.lay(s.p["water"], flat=True, warp=lambda X, Y: s.shimmer(X, Y, t)); f.lay(s.refl, BZ, move=(0, -bob), warp=lambda X, Y: s.shimmer(X, Y, t, 1.0))
        L = f.live((500, 640, 1920, 1080), BZ, 3); L.c[:] = 0; T_ = cv2.resize(s.tex, (L.w, L.h)); th = np.linspace(0, 2 * math.pi, 161)
        for i, R0 in enumerate((.46, .64, .88)):                     # the three rings of the mark, breathing outwards
            R = R0 * (1 + .045 * math.sin(1.45 * t - i * 1.1)); dip = 0 * th
            if i == 1:
                for c0 in (math.radians(222), math.radians(42)): d = (th - c0 + math.pi) % (2 * math.pi) - math.pi; dip = dip + .15 * np.exp(-(d / .17) ** 4)
            q = R * (1 - dip); zz = BZ - np.sin(th) * q; P = np.column_stack([W / 2 + sh.F * (BX + np.cos(th) * q) / zz, sh.HOR + sh.F * sh.CAM / zz]); w = np.maximum(7.5 * (1. - .15 * i) * (.70 + .42 * np.sin(th)) * (.55 + .45 * np.sin(th * 2.5 + i * 2 + 1 - .5 * t) ** 2), .5); L.fill(L.mask([(P, w)]) * (.45 + .55 * sm(T_, .25, .5)) * .8 * (1 - .2 * i), hexc("#F3E6BE"))
        a = (t / 2.17) % 1; q = .40 + .95 * a; zz = BZ - np.sin(th) * q; L.fill(L.mask([(np.column_stack([W / 2 + sh.F * (BX + np.cos(th) * q) / zz, sh.HOR + sh.F * sh.CAM / zz]), 3.2 * (.6 + .4 * np.sin(th)))]) * .45 * math.sin(math.pi * a) * sm(T_, .3, .6), hexc("#F3E6BE")); L.done()
        r = np.random.default_rng(22); N = 520; d = r.uniform(205, 560, N); gx = r.normal(930, 190, N); tw = np.clip(.55 + .75 * np.sin(r.uniform(1.2, 3.4, N) * t + r.uniform(0, 6.3, N)), 0, 1.2); L = f.live((250, 400, 1500, 800), 30., 5); L.paint(gx, sh.HOR + d, 0, d * r.uniform(.03, .10, N), np.maximum(d * .009, 2), hexc("#FFEDB5"), .85 * np.exp(-(d - 205) / 170) * r.uniform(.3, 1, N) * (gx < 1150) * tw, tv=.02); L.done(1.5)
        f.lay(s.land, Z["bank"]).lay(s.oak, Z["bank"]).lay(s.reeds, Z["bank"], warp=lambda X, Y: sway(X, Y, 415., 150., 5., t, 2.)); J = Z["jetty"]; f.lay(s.p["jetty"], J); look = bump(m, 1.5, 2.0, 3.6, 4.2)
        f.lay(s.p["dog"], J, warp=lambda X, Y: add(swing(X, Y, 527, 374, .32 * math.sin(m * 14) * bump(m, .4, .6, 2.2, 2.5), 5, 24, lambda X, Y: sm(530 - X, 0, 8)), swing(X, Y, 556, 312, -.10 * look, 3, 14, lambda X, Y: sm(314 - Y, 0, 8)))); f.lay(s.p["farmer"], J, warp=lambda X, Y: add(swing(X, Y, 672, 290, -.10 * look, 4, 18, lambda X, Y: sm(292 - Y, 0, 8)), swing(X, Y, 740, 372, .07 * math.sin(m * 1.6), 20, 60, lambda X, Y: sm(Y - 375, 0, 30))))
        L = f.live((690, 440, 800, 475), J, 25); [L.draw([(x - 26 * q, y), (x - 18 * q, y + 5 * q), (x, y + 7 * q), (x + 20 * q, y + 5 * q), (x + 28 * q, y)], 2.2, hexc("#F6E6B8"), .8 * (1.6 - q)) for x, y in ((735, 454), (752, 456)) for q in [.6 + .9 * ((t * .5 + j / 2) % 1) for j in (0, 1)]]; L.done()
        i = 0 if m < 1.42 else 1 if m < 1.52 else 2 if m < 2.75 else 1 if m < 2.85 else 0 if m < 3.4 else 3 if m < 3.6 else 0 if m < 3.72 else 3 if m < 3.9 else 0; f.lay(s.bu[i], BZ, move=(0, bob), turn=roll, pivot=(bx, s.wy))
        th = np.linspace(.06, math.pi - .06, 60); qz = BZ - np.sin(th) * .358; L = f.live((bx - 230, s.wy - 20, bx + 230, s.wy + 130), BZ); L.fill(L.mask([(np.column_stack([W / 2 + sh.F * (BX + np.cos(th) * .358) / qz, sh.HOR + sh.F * sh.CAM / qz + bob * .5]), 2.6 + 1.6 * np.sin(th * 9 + t) ** 2)]) * .75, hexc("#E9E2BC")); L.done()
        s.w[0].write(f, (t - .5) / 1.3, 1., 9.); f.lay(s.front, Z["front"], warp=lambda X, Y: sway(X, Y, 1175., 460., 12., t, 3.)); f.lay(s.leaves, Z["leaves"], warp=lambda X, Y: hang(X, Y, 11., t, 3.)); f.A = glow(f.A, .55, .72); f.light(s.low * np.array([.16, .11, .03], np.float32)); return grade(f.A, n)

class Sensorn(Shot):
    """The dog has a sniff; the sensor feels the soil, ring after ring."""
    part = "sensorn"
    def load(s): k = s.k; L = lambda n, z: layer("sensorn-" + n, k, s.b(z)); s.sky, s.field, s.soil, s.stake = L("sky", 1e6), L("field", 3.), L("soil", .857), L("stake", .857); s.p = Bits("sensor", k, lambda n: s.b(60.) if n in ("far", "smoke") else 0.); s.w = lines("text-sensorn-0", k); s.tex = fbm((H, W), 24, 60, 3)
    def draw(s, t, n):
        u = glide(t, s.T); f = Frame(s.k, s.v, (.006 - .010 * u, 0, .004 + .034 * u)); m = twos(t); Z = .857; f.lay(s.sky); f.lay(s.p["far"], 60.).lay(s.p["smoke"], 60., warp=lambda X, Y: curl(X, Y, 609, 68, 120, 9, t)); f.lay(s.field, 3.).lay(s.soil, Z)
        L = f.live((SX_ - 300, 510, SX_ + 280, 1080), Z, 5); T_ = cv2.resize(s.tex, (L.w, L.h)); cx, cy = SX_ - 10, 806; th = np.linspace(0, 2 * math.pi, 140)
        def ring(R, i, a, dip=0): B = L.mask([(np.column_stack([cx + np.cos(th) * R * (1 - dip), cy + np.sin(th) * R * (1 - dip) * .94]), 6.5 * (.6 + .4 * np.sin(th * 2.5 + i * 2 - .6 * t) ** 2))]); L.fill(L.soft(B, 9) * .5 * a, hexc("#E9BE4E")); L.fill(B * (.5 + .5 * sm(T_, .25, .5)) * (.95 - .22 * i) * a, hexc("#F6D67E"))
        for i, R in enumerate((64, 116, 176)): g = out(t, .45 + .28 * i, 1.25 + .28 * i); dip = .10 * np.exp(-((((th - 2.6 + math.pi) % (2 * math.pi)) - math.pi) / .2) ** 4) if i == 1 else 0; g > 0 and ring(R * (.35 + .65 * g) * (1 + .03 * math.sin(2.6 * t - i * 1.2)), i, g * (.80 + .20 * math.sin(2.6 * t - i * 1.2)), dip)
        a = ((t - 1.7) / 2.0) % 1; t > 1.7 and ring(40 + 215 * a, 2, .55 * math.sin(math.pi * a) ** .8); L.done(); f.lay(s.stake, Z); f.lay(s.p["life"], Z, warp=lambda X, Y: sway(X, Y, 474., 200., 4.5, t, 4.))
        sn = 1.8 * math.sin(m * 26) * (bump(m, .7, .8, 1.35, 1.45) + bump(m, 1.75, 1.85, 2.5, 2.6) + bump(m, 3.4, 3.5, 4.1, 4.2)); go = ease(m, .1, .8); lift = bump(m, 2.6, 2.9, 3.2, 3.4)
        f.lay(s.p["dog"], Z, move=(26 * (1 - go), 0), warp=lambda X, Y: (lambda w: (w * (-3 * sn), w * (4 * sn - 16 * lift)))(1 - sm(X, 1450, 1730))); s.sunny(f); s.w[0].write(f, (t - .4) / 1.25, 1., Z * 1.4); return s.lit(f, n)
SX_ = pt.SX

class Groda(Shot):
    """Sun on one side, rain on the other, three soils below; the crop drinks and breathes."""
    part = "groda"
    def load(s): k = s.k; L = lambda n, z, q: layer("groda-" + n, k, s.b(z, q)); s.sky, s.field, s.soil, s.plant = L("sky", 1e6, .7), L("field", 3., .9), L("soil", .857, 1.), L("plant", .857, 1.); s.p = Bits("groda", k, s.b(60., .8)); s.w = lines("text-groda-0", k); s.roots = [p[::-1] for p in np.load(os.path.join(CACHE, "film-roots.npy"))[:4]]
    def draw(s, t, n):
        u = glide(t, s.T); f = Frame(s.k, s.v, (.022 * (1 - u), .0, .058 * (1 - u))); Z = .857; f.lay(s.sky); f.lay(s.p["cloud"], 1e4, move=(16 - 26 * u, 0)); fall(f, t, 1440, 2060, 165, 330, 420, 60., .42, 2.2); f.lay(s.p["far"], 60.).lay(s.p["smoke"], 60., warp=lambda X, Y: curl(X, Y, 684, 155, 120, 8, t)); f.lay(s.field, 3.).lay(s.soil, Z); g = float(pt.gro_y(pt.PX)); f.lay(s.plant, Z, warp=lambda X, Y: sway(X, Y, 500., 400., 9., t, 5., 1.4))
        L = f.live((880, 480, 1640, 1040), Z, 7); r = np.random.default_rng(7)
        for j, P in enumerate(s.roots):                              # drops travel up along the roots
            c = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; N = 5; e = (np.arange(N) / N + r.uniform(-.07, .07, N) + r.uniform(.15, .19) * t + .13 * j) % 1; q = e * c[-1]; x, y = np.interp(q, c, P[:, 0]), np.interp(q, c, P[:, 1]); dx, dy = np.interp(np.minimum(q + 12, c[-1]), c, P[:, 0]) - np.interp(np.maximum(q - 12, 0), c, P[:, 0]), np.interp(np.minimum(q + 12, c[-1]), c, P[:, 1]) - np.interp(np.maximum(q - 12, 0), c, P[:, 1]); l = np.hypot(dx, dy) + 1e-6; o = 7 * np.sin(np.arange(N) * 2.4 + j); R = (3.4 + 3.6 * e) * r.uniform(.65, 1.15, N); L.spray(x - dy / l * o, y + dx / l * o, np.arctan2(dy, dx), R * 3.6, R * 1.25, hexc("#A9DAD8"), "#1D5A62", np.clip(np.minimum(e / .12, (1 - e) / .10), 0, 1) * ease(t, -.1, .8))
        L.done(); L = f.live((800, -40, 1620, 330), Z, 8)
        for j, (a, b) in enumerate(((-236, -226), (-190, -330), (-66, -396), (44, -334), (150, -320), (280, -306))):          # and leave as breath
            v = np.linspace(0, 1, 18); h = 170 + 40 * math.sin(j * 2.1); x0 = pt.PX + a + 9. * float(gust(t, np.float64(pt.PX + a), 5.)); P = np.column_stack([x0 - 70 * v ** 1.4 + 20 * np.sin(v * 6.5 + j * 1.3 - 1.9 * t) * v ** .6, g + b - h * v]); B = L.mask([(P, 10 * (1 - v) ** .6 * (.35 + .65 * v ** .3) + 1.2)]); a_ = .75 + .25 * math.sin(1.3 * t + j); L.fill(L.soft(B, 6) * .55 * a_, hexc("#FFF8E4")); L.fill(L.soft(B, 1.) * .55 * a_, hexc("#FFFBEE")); e = (r.random(7) + .16 * t) % 1; q = np.column_stack([np.interp(e, v, P[:, 0]) + r.normal(0, 12, 7), np.interp(e, v, P[:, 1])]); d = np.zeros((L.h, L.w), np.float32); [cv2.circle(d, tuple(np.round(p * 16).astype(int).tolist()), int(R * L.q * 16), float(min(z / .1, (1 - z) / .3, 1)), -1, cv2.LINE_AA, 4) for p, R, z in zip(L.to(q), r.uniform(1.8, 3.8, 7), e)]; L.fill(L.soft(d, .8) * .85, hexc("#FFFDF2"))
        L.done(); s.sunny(f, 1 + .12 * math.sin(t * 1.1)); c = f.cam; f.cam = (0, 0, 0); s.w[0].write(f, (t - .5) / 1.35, 1., 6., size=.93, pivot=(128, 800)); f.cam = c; return s.lit(f, n)
def fall(f, t, x0, x1, y0, y1, n, z, a, w, speed=1.5, slant=-.22, seed=9):
    """Rain in long thin strokes."""
    if a <= .01: return
    r = np.random.default_rng(seed); e = (r.random(n) + t * speed * r.uniform(.85, 1.15, n)) % 1; h = y1 - y0; y = y0 + h * e; x = r.uniform(x0, x1, n) + slant * (e - .5) * h; k = np.clip(np.minimum((x - x0) / 90, (x1 - x) / 90) + .35, 0, 1) * np.clip(np.minimum(e / .08, (1 - e) / .05), 0, 1); c = np.where((r.random(n) < .35)[:, None], hexc("#F0EAD0"), np.where((r.random(n) < .5)[:, None], hexc("#5F8488"), hexc("#A9C2BE"))); L = f.live((x0 - 60, y0 - 50, min(x1 + 60, W + 100), y1 + 50), z, seed); L.paint(x, y, math.pi / 2 - slant, r.uniform(38, 96, n), w * r.uniform(.7, 1.5, n), c, a * k, tv=.03); L.done()

class Veckan(Shot):
    """The days ahead roll out from left to right: the water in the soil sinks, the gold line follows, the ring says when."""
    part = "veckan"
    def load(s): k = s.k; L = lambda n, z, q: layer("veckan-" + n, k, s.b(z, q)); s.sky, s.field = L("sky", 1e6, .7), L("field", 3., .9); s.p = Bits("veckan", k, s.b(60., .8)); s.wet, d = Bits("wet", k)["wet"], Bits("dry", k); s.dry, s.whole = d["dry"], d["whole"]; s.t = Bits("thirst", k); s.sm = Bits("small", k); s.w = lines("text-veckan-0", k); s.edge = (fbm((H + 2 * PAD, W + 2 * PAD), 15, 31, 2) - .5) * 26
    def draw(s, t, n):
        u = glide(t, s.T); f = Frame(s.k, s.v, (-.013 + .026 * u, 0, .012 + .012 * u)); Z = .857; now = pt.NOWX; front = now + 1800 * (.5 * ease(t, .3, 5.1) + .5 * clamp((t - .3) / 4.8))
        level = lambda x: 536 + (pt.level(x) - 536) * np.where(x < now, 1., sm(front - x, 0, 240)); wetk = ease(front, 1480, 1760)
        f.lay(s.sky); f.lay(s.p["cloud"], 1e4, move=(60 - 70 * ease(t, .2, 5.6), 0)); f.lay(s.p["far"], 60.).lay(s.p["smoke"], 60., warp=lambda X, Y: curl(X, Y, 560, 120, 100, 7, t)); f.lay(s.field, 3.).lay(s.wet, Z)
        def dry(X, Y): e = s.edge[np.clip(Y + PAD, 0, H + 2 * PAD - 1).astype(int), np.clip(X + PAD, 0, W + 2 * PAD - 1).astype(int)]; return 1 - sm(Y + e, level(X) - 6, level(X) + 8)
        f.lay(s.whole, Z, wipe=dry).lay(s.dry, Z, wipe=lambda X, Y: dry(X, Y) * sm(front - X - 1.6 * (Y - 440), 40, 90));          # the cracks open from the top as the day passes
        f.lay(s.t["rest"], Z, warp=lambda X, Y: sway(X, Y, 446., 60., 3., t, 6.))
        for i, p in enumerate((96, 300, 520, 740, 958, 1176, 1384, 1600, 1814)):
            w = lambda X, Y, p=p: sway(X, Y, 436., 190., 4.5, t, 6. + p * .001)
            if i < 4 or i == 8: f.lay(s.t["b%d-5" % i], Z, warp=w); continue
            x = 5 * ease(front, p + 60, p + 470); j = min(int(x), 5); f.lay(s.t["b%d-%d" % (i, int(round(x)))], Z, warp=w)
        fall(f, t, 1530, 2080, 150, 445, 560, Z, .55 * wetk, 2.6, 1.7, seed=11)
        if wetk > .1: r = np.random.default_rng(int(t * 12)); x = r.uniform(1540, 2030, int(46 * wetk)); L = f.live((1500, 400, 2060, 470), Z, 12); L.spray(x, pt.vk_y(x) - r.uniform(4, 18, len(x)), -math.pi / 2 + r.normal(0, .8, len(x)), 6., r.uniform(1.4, 2.6, len(x)), hexc("#D9ECE2")); L.done()
        gold, lt = hexc("#E9BE4E"), hexc("#FBE39A"); L = f.live((-80, 440, 2000, 880), Z, 13); x = np.linspace(-PAD, now, 40); S_ = [(np.column_stack([x, level(x)]), 9.)]
        for a in np.arange(now + 26, W + PAD, 46.):
            g = ease(front, a + 150, a + 250)
            if g > 0: q = np.linspace(a, a + 25 * g, 5); S_.append((np.column_stack([q, pt.level(q)]), np.array([5., 8.5, 9., 8., 5.]) * (.4 + .6 * g)))
        B = L.mask(S_); L.fill(L.soft(B, 11) * .75, gold); L.fill(B, gold); L.fill(L.soft(np.roll(B, -1, 0), 1.) * .35, lt); y = float(pt.level(now)); th = np.linspace(0, 2 * math.pi, 40); D = np.zeros((L.h, L.w), np.float32); c = tuple(np.round(L.to((now, y)) * 16).astype(int).tolist())
        for R, col in ((19, hexc("#5E4214")), (16, hexc("#F4D06A")), (9, lt)): D[:] = 0; cv2.circle(D, c, int(R * L.q * 16), 1., -1, cv2.LINE_AA, 4); L.fill(D, col)
        cx, cy = pt.RINGX, float(pt.level(pt.RINGX)); t0 = 2.75; th = np.linspace(0, 2 * math.pi, 140)
        for i, R in enumerate((30, 54, 82)):
            g = out(t, t0 + .14 * i, t0 + .75 + .14 * i)
            if g > 0: dip = .11 * np.exp(-((((th - 2.6 + math.pi) % (2 * math.pi)) - math.pi) / .2) ** 4) if i == 1 else 0; R = R * (.3 + .7 * g) * (1 + .035 * math.sin(2.6 * t - i * 1.2)); B = L.mask([(np.column_stack([cx + np.cos(th) * R * (1 - dip), cy + np.sin(th) * R * (1 - dip) * .96]), 6. * (.65 + .35 * np.sin(th * 2.5 + i * 2 - .5 * t) ** 2))]); L.fill(L.soft(B, 9) * .6 * g, gold); L.fill(B * (.98 - .20 * i) * g, hexc("#F9DD8C"))
        L.done(); g = out(t, t0, t0 + .5); g > 0 and f.lay(s.sm["drop"], Z, size=.57 * g, move=(cx - 960, cy + 3 - 540), pivot=(960, 540)); s.sunny(f); s.w[0].write(f, (t - 2.9) / 1.1, 1., 6.); return s.lit(f, n)

class Beslut(Appen):
    """The thumb comes down; the gun starts; the field turns green."""
    def hands(s): s.land = layer("appen-land", s.k, s.b(14., .55)); s.h = {n: Bits("tap-" + n, s.k)[n] for n in ("t00", "t15", "t65", "p65", "p99", "p35")}; s.h["t35"] = Bits("hand5", s.k)["s5"]; s.noise = fbm((H + 2 * PAD, W + 2 * PAD), 60, 44, 3, (2., .7))
    def draw(s, t, n):
        TAP, ON, TF = .80, 1.30, 1.10; u = glide(t, s.T); f = Frame(s.k, s.v, (0., 0., 1.1 + 1.0 * u)); s.back(f, t); f.lay(s.dry, flat=True); go = 1.9 * clamp((t - ON - TF * .75) / 3.6)
        def green(X, Y): e = s.noise[np.clip(Y + PAD, 0, H + 2 * PAD - 1).astype(int), np.clip(X + PAD, 0, W + 2 * PAD - 1).astype(int)]; d = np.hypot((X - 1010) / 900, (Y - 560) / 330); return 1 - sm(d + .35 * e, go - .30, go)
        if go > 0: f.lay(s.land, flat=True, wipe=green)
        f.lay(s.gun, 26., move=(0, .8 * math.sin(2 * math.pi * 3.3 * t) * (t > ON))); s.water(f, t - ON, TF); s.sunny(f); f.cam = (.012 - .024 * u, 0, .05 * u); s.w[0].write(f, (t - TAP - .1) / .85); s.near(f, t); m = twos(t)
        h = "t35" if m < .28 else "t15" if m < .36 else "t00" if m < .60 else "t15" if m < .66 else "t65" if m < TAP - .02 else "p99" if m < 1.12 else "p65" if m < 1.2 else "p35"; press = 2 * bump(t, TAP - .08, TAP, TAP + .10, TAP + .5); dn = ease(t, 2.0, 4.0)
        f.lay(s.h[h], 1e4, move=(8 * math.sin(t * .8 + 2) + 90 * dn, 5 * math.sin(t * 1.15 + 1) + 5 * press + 170 * dn), turn=.006 * math.sin(t * .9 + 1) + .05 * dn, pivot=(1560., 1080.)); return s.lit(f, n)
    def water(s, f, t, TF):
        """The throw of the gun, drop by drop; it beats a little more than three times a second."""
        if t <= 0: return
        r = np.random.default_rng(44); gy = lambda x: np.interp(x, [400, 900, 1300], [500, 560, 600]); Z = 26.; beat = lambda e: .5 + .5 * np.sin(2 * math.pi * 3.3 * e)
        L = f.live((380, 60, 1500, 680), Z, 45); N = 1500; p0 = np.minimum(r.beta(3.2, 1.7, N) * 1.02 + .02, 1.02); p, a = pt.arc(p0); e = (r.random(N) + t * 1.15) % 1; on = sm(t - p0 * TF - e * .8, 0, .5); y = p[:, 1] + e * np.maximum(gy(p[:, 0]) - p[:, 1], 0); L.paint(p[:, 0] - 8 + r.normal(0, 14, N) + e * 14, y, math.pi / 2 - .16 + r.normal(0, .05, N), 16 + 34 * e, r.uniform(1.8, 4., N), np.where((r.random(N) < .7)[:, None], hexc("#F3F0DA"), hexc("#9FC0BC")), .30 * (1 - .55 * e) * sm(p0, .15, .5) * on, tv=.03)
        g = ease(t, 1.6, 3.6)                                        # a faint bow in the spray
        if g > 0:
            v = np.linspace(0, 1, 15); q = np.pi * (1.02 + .42 * v); R = Live(f, (720, 180, 1130, 620), Z, 46); yy = np.linspace(180, 620, R.h)[:, None]; bow = (sm(yy, 215, 330) * (1 - sm(yy, 520, 610))).astype(np.float32)
            for i, c in enumerate(("#E58A5E", "#EFC05C", "#E9E08A", "#9CC98A", "#7FB4BE", "#8E93C2")): R.fill(R.soft(R.mask([(np.column_stack([1250 + np.cos(q) * (470 - i * 11), 600 + np.sin(q) * (400 - i * 11)]), 13.)]), 4) * bow * .34 * g, hexc(c))
            R.done()
        j = np.random.default_rng(int(t * 12) + 100)
        for i in range(7):
            v = np.linspace(0, min(j.uniform(.24, .50), t / TF), 18); p, a = pt.arc(v); o = j.normal(0, 1) * 11 * v ** .9 / .4; q = p + np.column_stack([-np.sin(a) * o, np.cos(a) * o]) + j.normal(0, .6, p.shape); w = j.uniform(4., 8.); L.draw(q + (1.5, 2.5), w, hexc("#6FA3A6"), .75, .75, .5); L.draw(q, w * .72, hexc("#FFFBEA"), .95, .8, .6)
        N = 2100; p0 = ((r.random(N) + t / TF) % 1) * 1.03; em = t - p0 * TF - .16 * r.random(N) ** 2 * np.minimum(p0 * 6, 1); p, a = pt.arc(p0); sp = 4 + 78 * p0 ** 1.8; o = r.normal(0, 1, N); d = np.abs(r.normal(0, 1, N)); p = p + np.column_stack([-np.sin(a) * o * sp * .50 + r.normal(0, 7, N) * np.minimum(p0 * 4, 1), np.cos(a) * o * sp * .62 + d * sp * .62]); R = np.clip(r.gamma(2.2, .75, N), .6, 4.4) * sm(em, 0, .12) * (.80 + .70 * p0) * (.72 + .45 * beat(em)) * sm(p0, .0, .16); ok = (em > 0) & (p[:, 1] < gy(p[:, 0]) - 10) & (R > .3); C = np.array([hexc(c) for c in ("#7FB3B4", "#A9CFC8", "#6E9FA6", "#D6EADF", "#F8F1D2", "#EFF6E6")])[r.integers(0, 6, N)]; ln = r.uniform(3.2, 5.2, N); L.spray(p[ok, 0], p[ok, 1], a[ok], (R * ln)[ok], R[ok], C[ok]); N = 380; x = j.uniform(600, 1330, N); y = gy(x) + j.normal(0, 26, N); ok = sm(t - TF * np.interp(x, [450, 1250], [.3, 1.05]) - .3, 0, .6); L.paint(x, y, j.normal(0, .3, N), j.uniform(10, 26, N), j.uniform(3, 7, N), hexc("#F2F3DC"), .20 * ok, tv=.03); L.spray(x + j.normal(0, 9, N), y - j.uniform(4, 22, N), -math.pi / 2 + j.normal(0, .7, N), 3.6, j.uniform(.9, 1.8, N), hexc("#D9ECE2"), a=ok); L.done(s.b(26., .3))

class Slutet(Shot):
    """Evening over the whole farm. The mark, and what it is for."""
    part = "slutet"
    def load(s):
        k = s.k; L = lambda n, z, q: layer("slutet-" + n, k, s.b(z, q)); s.sky, s.far, s.land, s.front, s.leaves = L("sky", 1e6, .5), L("far", 160., .9), L("land", 30., .3), L("front", 2.4, .55), L("leaves", 2., .45); s.p = Bits("slutet", k); s.w = lines("text-slutet-0", k)
        cx, cy, w = s.P.logo; m = cv2.imread(os.path.join(HERE, "assets", "logo.png"), cv2.IMREAD_UNCHANGED); m = m[..., -1] if m.ndim == 3 else m; h = int(round(w * m.shape[0] / m.shape[1])); s.logo = cv2.resize(m, (int(round(w * k)), int(round(h * k))), interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255; s.at = int(round((cx - w // 2) * k)), int(round((cy - h // 2) * k))
    def draw(s, t, n):
        u = glide(t, s.T); f = Frame(s.k, s.v, (.10 - .10 * u, 0, 1.5 * (1 - u))); m = twos(t); Z = 24.; f.lay(s.sky); s.birds(f, t, [(1420, 388, 13, 13, 0.), (1466, 366, 10, 13, 1.7), (1500, 396, 8, 13, 3.1), (1542, 360, 9, 12, 4.), (278, 340, 10, 11, 2.), (316, 326, 8, 11, 5.)]); f.lay(s.far, 160.).lay(s.land, flat=True)
        x0, y0 = pt.PC; r = np.random.default_rng(64); N = 150; a, q = r.uniform(0, 6.283, N), r.uniform(0, 1, N) ** .5; L = f.live((x0 - 380, y0 - 80, x0 + 380, y0 + 90), Z, 64); L.paint(x0 + np.cos(a) * pt.PR[0] * .9 * q, y0 + 6 + np.sin(a) * pt.PR[1] * .82 * q, 0, r.uniform(14, 40, N), r.uniform(2, 4, N), np.where((r.random(N) < .6)[:, None], hexc("#FFE9B0"), hexc("#4F8584")), np.clip(np.sin(r.uniform(1., 2.8, N) * t + r.uniform(0, 6.3, N)), 0, 1) * .75, tv=.02); L.done()
        f.lay(s.p["farm"], Z).lay(s.p["smoke"], Z, warp=lambda X, Y: curl(X, Y, 300, 583, 210, 12, t)); f.lay(s.p["buoy"], Z, move=(0, 1.3 * math.sin(1.4 * t)), turn=.02 * math.sin(1.1 * t), pivot=(x0 + 60., 888.))
        bx, by, K = 668., 872., 96.; hx, hy = bx - .62 * K, by - .50 * K; nod = .10 * bump(m, 1.8, 2.3, 5.4, 6.0); f.lay(s.p["bench"], Z, warp=lambda X, Y: add(swing(X, Y, hx - .15 * K, hy - .03 * K, .34 * math.sin(m * 13) * (bump(m, .8, 1., 2.6, 3.) + bump(m, 4.6, 4.8, 6.2, 6.5)), 3, 14, lambda X, Y: sm(hx - .13 * K - X, 0, 5)), swing(X, Y, bx + .14 * K, by - 1.08 * K, -nod, 2, 9, lambda X, Y: sm(by - 1.10 * K - Y, 0, 5) * sm(X, bx - .16 * K, bx - .08 * K)))); s.sunny(f); f.A = glow(f.A, *s.P.glow)          # the dark ink goes on after the bloom, so that it stays dark
        [w.write(f, (t - a) / d, 1., 1e6) for w, a, d in zip(s.w, (1.35, 2.75, 3.35), (1.15, .5, .6))]; f.cam = (.010 - .010 * u, 0, .10 * (1 - u)); f.lay(s.front, 2.4, warp=lambda X, Y: sway(X, Y, 1165., 300., 9., t, 7.)); f.lay(s.leaves, 2., warp=lambda X, Y: hang(X, Y, 8., t, 7.)); A = grade(f.A, n)
        x, y = s.at; h, w = s.logo.shape[:2]; q = A[y:y + h, x:x + w]; yy, xx = np.mgrid[0:h, 0:w]; d = np.hypot(xx - h / 2, yy - h / 2) / w; M = s.logo * np.clip((ease(t, .2, 1.5) * 1.25 - d) / .2, 0, 1)[..., None].astype(np.float32); q[:] = q * (1 - M) + M * hexc("#1D4743"); return A       # shape and colour exactly as the mark

SHOTS = dict(torkan=Torkan, appen=Appen, pond=Pond, sensorn=Sensorn, groda=Groda, veckan=Veckan, beslut=Beslut, slutet=Slutet); _S = {}
def shot(n, k):
    if (n, k) not in _S:
        for o in [q for q in _S if q[0] not in (NAMES[max(NAMES.index(n) - 1, 0)], NAMES[min(NAMES.index(n) + 1, 7)])]: del _S[o]
        _S[n, k] = SHOTS[n](k)
    return _S[n, k]
_B = {}
M = HP / 2; REST0, REST1 = (.500, M, 1.13, 4., 0.), (.512, M, 1.045, 0., 0.)        # where the eye looks (x, y), how wide it sees, how it leans and turns: when it has come to a page, and when it leaves it
OVER = [((.44, .30, 1.24, 23., 5.), (.30, .29, 1.30, 21., 2.)), ((.42, .29, 1.18, 17., -5.), (.27, .28, 1.27, 23., -6.)), ((.47, .33, 1.16, 27., 4.), (.33, .30, 1.24, 25., 6.)), ((.40, .28, 1.27, 15., -3.), (.24, .27, 1.33, 19., -6.)),
        ((.46, .31, 1.17, 25., 6.), (.31, .30, 1.25, 22., 3.)), ((.42, .29, 1.20, 19., -6.), (.28, .28, 1.26, 24., -4.)), ((.42, .29, 1.30, 20., 3.), (.24, .27, 1.44, 22., 5.))]       # as the leaf is lifted, and as it goes over; no two alike
def way():
    """The way of the eye through the film: in towards the book as it is opened, slowly closer while a page is told, along with every leaf, and at last back to the whole table."""
    from scipy.ndimage import gaussian_filter1d
    K = [(-LEAD - 1, (.56, .29, 1.78, 15., -4.)), (-LEAD + .5, (.55, .29, 1.70, 16., -3.5)), (-1.2, (.49, .28, 1.40, 21., 0.)), (-.2, (.42, .28, 1.30, 19., 4.)), (1.05, REST0)]
    for a, (p, q) in zip(NAMES[1:], OVER): T = START[a]; K += [(T - 1.25, REST1), (T - .25, p), (T + .35, q), (T + 1.50, REST0)]
    K += [(END - 3.7, REST1), (END - .2, (.57, M + .01, 1.60, 14., 3.)), (END + 2, (.575, M + .01, 1.64, 14., 3.2))]; t, P = zip(*K); g = np.arange(int((LEAD + END + 3) * FPS)) / FPS - LEAD - 1; P = np.array(P); return g, np.stack([gaussian_filter1d(np.interp(g, t, P[:, i]), .20 * FPS, mode="nearest") for i in range(5)], 1)
_W = way()
def eye(t): return Eye(*[np.interp(t, _W[0], _W[1][:, i]) for i in range(5)])
def picture(n, k):
    """Frame n of the film, 0..1. From one shot to the next the leaf is turned, with both pictures alive."""
    t = n / FPS - LEAD; B = _B.setdefault(k, None) or _B.__setitem__(k, Book(k)) or _B[k]; i = max(j for j, q in enumerate(NAMES) if START[q] <= max(t, 0) + 1e-6); draw = lambda j: shot(NAMES[j], k).draw(t - START[NAMES[j]], n)
    if t < .3: return B.draw(draw(0), 0, eye(t), lid=(lambda x: x * x * (3 - 2 * x))(clamp((t + 1.65) / 1.95)))
    if i + 1 < len(NAMES) and START[NAMES[i + 1]] - t < LIFT: j = i
    elif i and t - START[NAMES[i]] < LAND: j = i - 1
    else: return B.draw(draw(i), i, eye(t))
    return B.draw(draw(j + 1), j, eye(t), draw(j), (t - START[NAMES[j + 1]] + LIFT) / (LIFT + LAND))
def segment(a):
    i, n0, n1, k, out_ = a; cv2.setNumThreads(1); w, h = int(W * k), int(H * k); t = time.time(); p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-qp", "0", "-pix_fmt", "yuv444p", out_ + ".part.mkv"], stdin=subprocess.PIPE)
    for n in range(n0, n1): p.stdin.write((np.clip(picture(n, k), 0, 1) * 255 + .5).astype(np.uint8).tobytes())
    p.stdin.close(); assert p.wait() == 0; os.replace(out_ + ".part.mkv", out_ + ".mkv"); return "%d: frames %d-%d, %.2f s a frame" % (i, n0, n1 - 1, (time.time() - t) / (n1 - n0))
def main():
    q = argparse.ArgumentParser(); q.add_argument("--k", type=float, default=.5); q.add_argument("--at", type=float, nargs="*"); q.add_argument("--shots", nargs="*"); q.add_argument("--jobs", type=int, default=4); q.add_argument("--name", default="limna"); a = q.parse_args(); os.makedirs(OUT, exist_ok=True); prepare(); bookart.prepare(); from concurrent.futures import ProcessPoolExecutor; from brush import save
    if a.at is not None:
        with ProcessPoolExecutor(min(a.jobs, len(a.at))) as ex: [ex.submit(one, v, a.k) for v in a.at]
        return
    d = os.path.join(OUT, "seg-%g" % a.k); os.makedirs(d, exist_ok=True); J = []
    for s in NAMES:                                                  # two or three pieces a shot, so that a shot can be made again on its own
        n0 = int(round((START[s] + LEAD) * FPS)) if s != NAMES[0] else 0; n1 = int(round((START[s] + LEN[s] + LEAD) * FPS)); m = max(2, round((n1 - n0) / 50)); c = np.linspace(n0, n1, m + 1).round().astype(int); J += [(s, i, c[i], c[i + 1]) for i in range(m)]
    seg = [os.path.join(d, "%02d-%s-%d" % (NAMES.index(s), s, i)) for s, i, _, _ in J]; todo = [(j, int(J[j][2]), int(J[j][3]), a.k, seg[j]) for j in range(len(J)) if (a.shots and J[j][0] in a.shots) or not os.path.exists(seg[j] + ".mkv")]; t = time.time()
    with ProcessPoolExecutor(a.jobs, max_tasks_per_child=1) as ex: [print(r, flush=True) for r in ex.map(segment, todo)]
    print("%d frames in %.0f s" % (sum(q[2] - q[1] for q in todo), time.time() - t)); join(a, seg)
def join(a, seg):
    l = os.path.join(OUT, "seg-%g" % a.k, "list.txt"); open(l, "w").writelines("file '%s.mkv'\n" % s for s in seg); wav = os.path.join(OUT, "sound.wav"); o = os.path.join(OUT, a.name + ("" if a.k == 1 else "-%dp" % int(H * a.k)) + ".mp4"); snd = os.path.exists(wav)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", l] + (["-i", wav] if snd else []) + ["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "16" if a.k == 1 else "19", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"] + (["-c:a", "aac", "-b:a", "256k"] if snd else []) + ["-movflags", "+faststart", o], check=True); print(o)
def one(t, k):
    from brush import save
    cv2.setNumThreads(1); n = int(round(t * FPS)); a = time.time(); A = picture(n, k); b = time.time(); picture(n + 1, k); save(os.path.join(OUT, "f-%05.2f.png" % t), A); print("%.2f: load+draw %.1f s, next %.2f s" % (t, b - a, time.time() - b), flush=True)
if __name__ == "__main__": main()
