"""Limna, 30 s, 24 fps. A painted 3D film: Torkan, Beslutet, Bojen.
    blender -b -P _film/film.py -- --t 6.5 --out still.png                     one moment
    blender -b -P _film/film.py -- --frames 1-720 --out _film/out/frames/      a range (continues where it stopped)
(or plain python with the bpy package installed). Options: --res 1920x1080 --samples 96 --device GPU|CPU
Metres. x right, y away, z up."""
import sys, os, math, json, time, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector, Matrix
import paint as pt
from paint import *
FPS = 24
pt.STAGE.update(Zenith=("RGBA", (.42, .55, .60)), Cloud=("RGBA", (.95, .90, .78)), CloudAmt=("VALUE", .5), Disc=("VALUE", 0.), Glow=("VALUE", .6))

# text: (x, y from the bottom, em) as fractions of the frame height, time in, time out. Fades: .35 s in, .3 s out, at least 2.5 s at full strength
TEXT = {"a1": (.13, .150, .105, 3.3, 6.5), "a2": (.13, .105, .066, 6.8, 10.5), "c1": (.13, .150, .105, 10.9, 14.1), "c2": (.13, .105, .066, 15.2, 20.2),
        "b1": (.13, .150, .105, 20.6, 23.8), "b2": (.13, .105, .066, 24.0, 27.3)}

# The field, seen from above, is the same plan the phone shows. Paths of trodden grass divide it.
FIELD = np.array([(-13, 5.5), (12.5, 4.2), (15, 34), (-14.5, 36)], float)
SEEDS = np.array([(-7.2, 11.5), (4.6, 10.0), (-1.4, 20.5), (-9.5, 27.5), (8.2, 25.5)]); TARGET = 1
def zone(x, y):
    """Index of the plot at x, y and distance to its edge."""
    x, y = np.asarray(x, float), np.asarray(y, float); wx = x + .5 * np.sin(y * .31); d = np.stack([np.hypot(wx - a, (y - b) * .95) for a, b in SEEDS], -1); o = np.sort(d, -1); return d.argmin(-1), (o[..., 1] - o[..., 0]) * .5
def in_field(x, y):
    a = FIELD; b = np.roll(a, -1, 0); return np.min([(b[i, 0] - a[i, 0]) * (y - a[i, 1]) - (b[i, 1] - a[i, 1]) * (x - a[i, 0]) for i in range(4)], 0) / 26
POND = V3(36, 13); PR = (11.0, 7.0); WATER = -.62
def pond_r(x, y): dx, dy = (x - POND[0]) / PR[0], (y - POND[1]) / PR[1]; a = np.arctan2(dy, dx); return np.hypot(dx, dy) / (1 + .07 * np.sin(2 * a + .8) + .05 * np.sin(3 * a + 2) + .02 * np.sin(7 * a))
def ground(x, y): return .10 * vnoise(x * .22, y * .22, 3) + .9 * sstep(y, 38, 90) * (1 + .6 * np.sin(x * .05)) - 1.5 * (1 - sstep(pond_r(x, y), .78, 1.16))

def world_shader():
    W = bpy.data.worlds.new("sky"); bpy.context.scene.world = W; N = Nodes("", W.node_tree or (setattr(W, "use_nodes", True) or W.node_tree)); N.t.nodes.clear(); out = N.t.nodes.new("ShaderNodeOutputWorld")
    d = N.vec("NORMALIZE", N.n("TexCoord").outputs["Generated"]); s = N.n("SeparateXYZ", None, Vector=d); z = N.math("MAXIMUM", s.outputs[2], 0.)
    c = N.mixc(N.smooth(z, .0, .34), N.light("Fog"), N.light("Zenith")); g = N.math("MAXIMUM", N.vec("DOT_PRODUCT", d, N.light("GlowDir")), 0.)
    pr = N.n("CombineXYZ", None, X=N.add(N.math("DIVIDE", s.outputs[0], N.add(z, .16)), N.mul(N.light("Time"), .012)), Y=N.math("DIVIDE", s.outputs[1], N.add(z, .16)), Z=0.); big = N.noise(pr, .62, 6., .56, .5); m = N.mul(N.smooth(big, .50, .60), N.light("CloudAmt"), N.smooth(z, .03, .16))
    c = N.mixc(m, c, N.mixc(N.smooth(N.noise(pr, 1.7, 4.), .40, .62), N.light("Cloud"), N.mixc(.35, N.light("Cloud"), N.light("Zenith"))))
    c = N.mixc(N.mul(N.math("POWER", g, 9.), N.light("Glow")), c, N.light("FogSun")); c = N.mixc(N.mul(N.smooth(g, .99885, .99905), N.light("Disc")), c, (1.35, 1.12, .70)); N.set(out.inputs[0], N.n("Background", None, Color=c, Strength=1.))

# ---------------------------------------------------------------- people and things
class Farmer:
    """Long and quiet: cap, checked shirt sleeves rolled up, braces. Seen from behind. Faces +y."""
    def __init__(s, M, app=False):
        T = s.t = Thing("farmer", M["ink"]); cl = M["cloth"]; sk = M["skin"]; navy = lin("#2C4A4C"); shirt = lin("#D9CDB0"); skin = lin("#C98F68"); L = .006
        def tube(C, R, mat, col, m=14, up=(0, 1, 0), line=L, parent=None): V, F = loft(C, R, m, up, fine=4); return T.add(V, F, mat, col, line=line, parent=parent)
        for sx in (-1, 1):
            k = .02 if sx > 0 else -.015
            tube([(sx * .105, .0, .96), (sx * .118, .01, .78), (sx * .122, .03 + k, .52), (sx * .128, .0 + k, .28), (sx * .135, -.02 + k, .10)], [(.098, .110), (.088, .098), (.068, .074), (.064, .070), (.078, .084)], cl, navy)
            tube([(sx * .135, -.075 + k, .045), (sx * .137, -.02 + k, .065), (sx * .142, .08 + k, .055), (sx * .148, .19 + k, .035), (sx * .150, .225 + k, .03)], [(.040, .042), (.056, .062), (.056, .050), (.052, .036), (.028, .022)], cl, lin("#4A3527"), up=(0, 0, 1))
        tube([(0, .0, .97), (0, .0, 1.00), (0, -.01, 1.08), (0, -.015, 1.22), (0, -.02, 1.36), (0, -.01, 1.44), (0, .0, 1.49)], [(.150, .105), (.172, .118), (.168, .115), (.182, .118), (.198, .112), (.150, .090), (.062, .060)], cl, shirt, 20)
        tube([(0, .0, .835), (0, .0, .850), (0, .0, .885), (0, .0, .935), (0, -.004, 1.0), (0, -.008, 1.035)], [(.050, .050), (.115, .098), (.168, .126), (.187, .136), (.183, .130), (.180, .127)], cl, navy, 20)
        br = lin("#7A4A2E")
        for sx in (-1, 1): tube([(sx * .035, -.128, 1.03), (sx * .045, -.136, 1.12), (sx * .080, -.146, 1.28), (sx * .112, -.130, 1.40), (sx * .118, -.060, 1.468), (sx * .115, .02, 1.46)], [(.016, .006)] * 6, cl, br, 8, (0, 1, .2), .004)
        tube([(0, .0, 1.44), (0, .012, 1.50), (0, .02, 1.57)], [.060, .054, .056], sk, skin)
        s.head = bpy.data.objects.new("head", None); bpy.context.scene.collection.objects.link(s.head); s.head.parent = T.e; h = s.head
        V, F = ball((0, .025, .105), (.098, .118, .132), 22, 14); T.add(V, F, sk, skin, line=L, parent=h)
        for sx in (-1, 1): V, F = ball((sx * .100, .015, .095), (.018, .026, .036), 10, 8); T.add(V, F, sk, skin * .9, line=.004, parent=h)
        V, F = ball((0, .004, .118), (.104, .116, .120), 22, 14); keep = V[:, 1] < .045; V[~keep, 1] = .045; T.add(V, F, cl, lin("#8A7458"), line=L, parent=h)
        V, F = lathe([(.112, .135), (.122, .170), (.120, .210), (.095, .243), (.045, .258), (.004, .261)], 26); V[:, 1] = V[:, 1] * 1.12 + .018; T.add(V, F, cl, lin("#1F5451") * 1.05, line=L, parent=h)
        V, F = loft([(0, .10, .150), (0, .16, .148), (0, .215, .135), (0, .235, .126)], [(.112, .010), (.108, .009), (.080, .008), (.040, .006)], 14, (0, 0, 1)); T.add(V, F, cl, lin("#173F3D"), line=L, parent=h)
        s.M, s.sk, s.shirt, s.skin = M, sk, shirt, skin
        if app:
            s.arm((-.205, -.01, 1.395), (-.285, .02, 1.12), (-.07, .27, 1.19), -1); s.arm((.205, -.01, 1.395), (.290, .02, 1.12), (.05, .30, 1.22), 1); V, F = box(-.042, .335, 1.20, .042, .347, 1.37); c, si = math.cos(.5), math.sin(.5); V = np.c_[V[:, 0], .34 + (V[:, 1] - .34) * c + (V[:, 2] - 1.28) * si, 1.28 - (V[:, 1] - .34) * si + (V[:, 2] - 1.28) * c]; T.add(V, F, cl, lin("#26302F"), False, .003); T.add(V * (.9, 1, 1) + (0, -.008, 0), F, flat("lit2", 1.1), BONE, False, 0); return
        s.arm((-.205, -.01, 1.395), (-.300, -.075, 1.125), (-.175, .035, .985), -1); s.arm((.205, -.01, 1.395), (.345, .03, 1.52), (.150, .115, 1.735), 1)
    def arm(s, S, E, H, side):
        T, cl, S, E, H = s.t, s.M["cloth"], *(V3(*a) for a in (S, E, H)); up = (.2, .3, 1) if side < 0 else (.1, 1, .1)
        V, F = loft([S + (E - S) * a for a in (-.12, 0, .3, .65, .95)] + [E + (H - E) * .10], [.052, .066, .058, .052, .050, .054], 16, up, fine=3); T.add(V, F, cl, s.shirt)
        V, F = loft([E + (H - E) * a for a in (.04, .3, .65, .95)], [.041, .040, .033, .027], 14, up, fine=3); T.add(V, F, s.sk, s.skin)
        d = unit(H - E); f = unit(np.cross(d, (0, 1, .2))); V, F = loft([H - d * .02, H + d * .04, H + d * .10], [(.026, .020), (.042, .020), (.030, .014)], 12, f); T.add(V, F, s.sk, s.skin)
        for i in range(4): p = H + d * .085 + np.cross(d, f) * (i - 1.5) * .017; V, F = loft([p, p + d * .04, p + d * (.070 - .008 * abs(i - 1.4)) + f * .008], [.0095, .009, .006], 8, f); T.add(V, F, s.sk, s.skin, line=.003)
    def pose(s, loc, yaw, look_up=.30, turn=0.): s.t.at(loc, (0, 0, yaw)); s.head.matrix_local = Matrix.Translation((0, .012, 1.535)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(look_up, 4, "X")

def house(M):
    T = Thing("house", M["ink"]); L, W, H, R = 9.5, 6., 2.75, 2.5; red = lin("#9A3B26"); wh = lin("#E9E0CC"); w = M["wall"]; p = M["plain"]
    V = np.array([(x, y, z) for x in (-L/2, L/2) for y, z in ((-W/2, 0), (W/2, 0), (W/2, H), (0, H + R), (-W/2, H))], float); T.add(V, [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9), (0, 5, 9, 4), (6, 1, 2, 7)], w, red, False, .02, .035)
    for sg in (-1, 1):
        a = np.array([0, H + R + .10]); b = np.array([sg * (W/2 + .45), H - .28]); n = unit(np.array([(b - a)[1], -(b - a)[0]])) * -sg * .14; q = [a, b, b + n, a + n]; V = np.array([(x, y, z) for x in (-L/2 - .4, L/2 + .4) for y, z in q]); F = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]; T.add(V, fix_out(V, F), M["roof"], lin("#8E4A32"), False, .02, .035)
    bx = lambda x0, z0, x1, z1, d, c, m=p, e=.018: T.add(*box(x0, -W/2 - d, z0, x1, -W/2 + .02, z1), m, c, False, 0, e)
    for x in (-L/2, L/2): bx(x - .13, 0, x + .13, H - .1, .06, wh)
    for x in (-3.2, -1.55, 1.75, 3.35): bx(x - .52, .85, x + .52, 2.15, .07, wh); [bx(x + a - .20, 1.52 * 0 + z, x + a + .20, z + .50, .09, lin("#33484A")) for a in (-.23, .23) for z in (.95, 1.53)]
    bx(-.62, 0, .72, 2.35, .07, wh); bx(-.46, .08, .56, 2.18, .10, lin("#2E6E6A") * .8); bx(-1.0, -.1, 1.1, .16, .9, lin("#8D8674"))
    T.add(*box(1.5, -.35, H + R - .9, 2.2, .35, H + R + .95), w, lin("#9C5640"), False, .02, .03); return T

def birch(name, M, h, seed, tone=0.):
    """White trunk, thin branches, airy crown."""
    rng = np.random.default_rng(seed); T = Thing(name, M["ink"]); tr = M["birch"]; top = V3(rng.normal(0, .35), rng.normal(0, .3), h * .86); V, F = limb((0, 0, -.2), top, .030 * h, .010 * h, rng, 14, .035); T.add(V, F, tr, lin("#DDD6C4"), line=.012); bl = []
    for i in range(9):
        u = rng.uniform(.32, .92); a = rng.uniform(0, 6.283); r = h * .23 * (1.15 - .55 * abs(u - .55) * 2) * rng.uniform(.75, 1.15); p0 = top * u; p1 = p0 + V3(math.cos(a) * r, math.sin(a) * r, h * .10); V, F = limb(p0, p1, .012 * h * (1.2 - u), .003 * h, rng, 7, .1); T.add(V, F, tr, lin("#8C7F6C"), line=.007); bl.append((*p1, h * rng.uniform(.105, .15)))
    bl += [(*(top * u + rng.normal(0, .04 * h, 3)), h * r) for u, r in ((1.02, .115), (.84, .15), (.68, .14))]; c = lin("#7F8E3A"), lin("#C7BD5A"); return T, T._own(crown(name + "_leaf", bl, M["leaf"], 330, .19 * (h / 8) ** .5, lerp(c[0], lin("#B08A34"), tone), lerp(c[1], lin("#DDB458"), tone), seed))

def oak_crown(M, r, seed, c1, c2, dens=300, size=.25):
    rng = np.random.default_rng(seed); bl = [(0, 0, 0, r * .62)] + [(math.cos(a) * r * .62 * k, math.sin(a) * r * .62 * k, rng.uniform(-.25, .42) * r, r * rng.uniform(.30, .46)) for a, k in zip(np.linspace(0, 6.283, 10)[:-1] + rng.normal(0, .2, 9), rng.uniform(.75, 1.15, 9))]; return crown(f"oak{seed}", bl, M["leaf"], dens, size, c1, c2, seed, link=False)

class Phone:
    """The app: tonight's advice. A map of the plots with one of them lit, the plan for the night, one button."""
    W, H = .0745, .158
    def __init__(s, M, zones):
        T = s.t = Thing("phone", M["ink"]); W, H = s.W, s.H
        def rr(w, h, r, cx=0., cy=0., n=6): return np.vstack([np.c_[cx + sx * (w/2 - r) + r * np.cos(a), cy + sy * (h/2 - r) + r * np.sin(a)] for sx, sy, a0 in ((1, 1, 0), (-1, 1, .5), (-1, -1, 1), (1, -1, 1.5)) for a in [np.linspace(a0, a0 + .5, n) * math.pi]])
        def slab(o, z0, z1, mat, col, line=0., edges=0., name=None): n = len(o); V = np.r_[np.c_[o, np.full(n, z0)], np.c_[o, np.full(n, z1)]]; F = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; return T.add(V, F, mat, col, False, line, edges)
        slab(rr(W, H, .0125), -.0082, 0, M["cloth"], lin("#26302F"), .0007); scr = M["screen"]; u = iter(np.arange(1, 99) * .00005 + .0001); f = lambda o, c, m=scr: slab(o, 0, next(u), m, c)
        f(rr(W - .0062, H - .0062, .0098), lin("#F1ECE0")); f(rr(.0615, .073, .005, 0, .0215), lin("#FCFAF5")); f(rr(.020, .0032, .0016, -.0185, .0665), DEEP); f(rr(.009, .009, .0045, .0255, .0665), DEEP)
        allp = np.vstack(zones); c = (allp.min(0) + allp.max(0)) / 2; k = min(.054 / np.ptp(allp[:, 0]), .064 / np.ptp(allp[:, 1])); s.zone = None; tones = [lin("#C9CDB2"), None, lin("#B4C2AE"), lin("#D8D3B6"), lin("#BCCBBE")]
        for i, z in enumerate(zones):
            q = (z - c) * k; q = q + (q.mean(0) - q) * .035 + (0, .0215)
            if i == TARGET: f(q + (q - q.mean(0)) * .05, lin("#B98E2E")); f(q, GOLD, M["lit"])
            else: f(q, tones[i])
        for i, (w, y) in enumerate(((.030, -.0265), (.023, -.0365))): f(rr(.0615, .0088, .003, 0, y), lin("#FCFAF5")); f(rr(.0036, .0036, .0018, -.0255, y), GOLD if i == 0 else TEAL); f(rr(w, .0024, .0012, -.0195 + w/2, y), DEEP * 1.2); f(rr(.008, .0024, .0012, .0235, y), TEAL)
        f(rr(.0615, .0125, .004, 0, -.0525), DEEP); f(np.array([(-.0052, -.0525), (-.0018, -.0560), (.0052, -.0490), (.0042, -.0478), (-.0018, -.0540), (-.0042, -.0514)]), BONE); f(rr(.022, .0016, .0008, 0, -.0695), DEEP)
        # a hand round it: palm behind, thumb over the edge, four fingers round the other side
        sk, skin = M["skin"], lin("#DDA982"); add = lambda C, R, up, col=skin, mat=sk, m=14, line=.0010: T.add(*loft(C, R, m + 6, up, fine=6), mat, col, line=line)
        add([(.050, -.150, -.055), (.040, -.105, -.040), (.028, -.062, -.026), (.018, -.020, -.024), (.010, .010, -.022)], [(.026, .021), (.030, .021), (.040, .020), (.036, .015), (.022, .010)], (0, 0, 1))
        add([(.030, -.112, -.040), (.037, -.096, -.034), (.045, -.074, -.024), (.050, -.050, -.010), (.0465, -.026, .006), (.036, -.006, .0105), (.0285, .006, .0098)], [(.003, .003), (.013, .011), (.0165, .0155), (.0138, .013), (.0105, .0100), (.0095, .0080), (.0060, .0050)], (0, 0, 1))
        V, F = ball((.0300, .0035, .0158), (.0050, .0075, .0016), 12, 8); T.add(V, F, sk, lin("#F0CBAE"), line=.0004)
        for i, (y, l) in enumerate(((.022, 1.), (.0015, 1.06), (-.019, 1.0), (-.0385, .85))): add([(-.012, y - .010, -.020), (-.034, y - .003, -.0185), (-.0445, y + .001, -.008), (-.0425, y + .0025, .0035), (-.0335 - .004 * (1 - l), y + .003, .0068)], [.0100, .0098, .0092, .0085, .0058], (0, 1, 0), m=12)
        add([(.052, -.158, -.058), (.066, -.215, -.082), (.090, -.310, -.120)], [(.036, .033), (.043, .040), (.055, .050)], (0, 0, 1), lin("#D9CDB0"), M["cloth"], 18, .0014)

class Buoy:
    """As in the identity brief: plain round matte dark teal shell, no seams, short mast, small panel, thin antenna, gold ring."""
    def __init__(s, M):
        T = s.t = Thing("buoy", M["ink"]); p = np.linspace(-math.pi / 2, math.pi / 2 * .84, 22); prof = [(max(.002, .36 * math.cos(a) ** .93), .285 * math.sin(a)) for a in p]; V, F = lathe(prof, 44); T.add(V, F, M["shell"], lin("#1F5451") * 1.05, line=.006); z = prof[-1][1]
        V, F = lathe([(.075, z - .01), (.075, z + .022), (.052, z + .034)], 28); T.add(V, F, M["shell"], lin("#1A4644"), line=.004); a = np.linspace(0, 2 * math.pi, 41); V, F = loft(np.c_[np.cos(a) * .040, np.sin(a) * .040, np.full(41, z + .044)], np.full(41, .0125), 10, (0, 0, 1), False); T.add(V, F, M["ring"], GOLD, line=.003)
        V, F = lathe([(.021, z + .03), (.021, z + .43), (.016, z + .435)], 18); T.add(V, F, M["shell"], lin("#C9C6B4"), line=.004); T.strokes([((0, 0, z + .43), (0, 0, z + .86))], .013, 1); u, v = V3(1, 0, 0), V3(0, .60, .80); w = np.cross(u, v); o = V3(0, -.055, z + .315)
        def plate(a, b, c, d, h0, h1, mat, col, e=.004): Q = [(a, c), (b, c), (b, d), (a, d)]; V = np.array([o + u * x + v * y + w * h for h in (h0, h1) for x, y in Q]); T.add(V, box(0, 0, 0, 1, 1, 1)[1], mat, col, False, .004 if e else 0, e)
        plate(-.17, .17, -.11, .11, -.012, 0, M["shell"], lin("#C9C6B4")); [plate(-.157 + i * .106, -.157 + i * .106 + .101, -.098 + j * .099, -.098 + j * .099 + .096, 0, .003, M["glass"], lin("#1E3438"), 0) for i in range(3) for j in range(2)]

class World:
    def __init__(s):
        S = bpy.context.scene; [bpy.data.objects.remove(o) for o in list(S.collection.all_objects)]; world_shader(); ls = lambda *h: [lin(c) for c in h]
        M = s.M = dict(ink=pt.ink(), cloth=paint("cloth", .08, .20, 9., .14, wear=None), skin=paint("skin", .10, .12, 12., .07, rim=.45), wall=paint("wall", .10, .25, 1.1, .20, stripes=.30), plain=paint("plain", .10, .2, 2., .10), roof=paint("roof", .1, .3, 1.6, .26), birch=paint("birch", .10, .3, 2.2, .20, wear=(lin("#3A332B"), .35)),
            leaf=paint("leaf", .16, .22, .9, .12, sn=True, start=.35, rim=0, thru=.55), far=paint("far", .20, .25, .35, .14, sn=True, shadow=False, rim=0, thru=.2), wood=paint("wood", .10, .3, 3., .22), shell=paint("shell", .09, .16, 5., .12, rim=.5), glass=paint("glass", .2, .2, 5., .25, rim=.8), ring=paint("ring", .1, .1, 9., .05, glow=.55), screen=flat("screen", .92, False), lit=flat("lit", 1.15, False), soil=paint("soil", .12, .3, 1.2, .22, cracks=True), path=paint("path", .15, .2, .8, .18))
        D, G = ls("#5E4522", "#C79C45", "#E2C27C"), ls("#26402C", "#7E9A45", "#B4B85C")
        def zone_mask(N, P):
            """Green spreads through one plot first, from the water rill outwards."""
            a = N.attr("lush", "Fac", "INSTANCER"); return a
        s.green = zone_mask; M["corn"] = grass_mat("corn", D, G, .85, zone_mask); M["verge"] = grass_mat("verge", ls("#4A3D22", "#A98B45", "#C9AE68"), G, .5, lambda N, P: N.attr("lush", "Fac", "INSTANCER")); M["reed"] = grass_mat("reed", ls("#3E3A22", "#A08A48", "#CDB673"), ls("#1F3B33", "#5F8650", "#A9B260"), 1.6, lambda N, P: N.attr("lush", "Fac", "INSTANCER"))
        s.land(); s.plants(); s.house = house(M); s.house.at((-12.5, 47, ground(-12.5, 47)), (0, 0, .22)); s.farmer = Farmer(M); s.reader = Farmer(M, True); s.cannon(); cells = s.plan(); s.phone = Phone(M, cells); s.buoy = Buoy(M); s.rings_(); s.threads()
        s.cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(s.cam); S.camera = s.cam; d = s.cam.data; d.sensor_width = 36; d.dof.use_dof = True; d.clip_start = .02; d.clip_end = 900

    def cannon(s):
        """A travelling irrigation gun on the plot the app chose, and its jet."""
        M = s.M; T = s.gun = Thing("gun", M["ink"]); st = lin("#2E6E6A") * .8
        for sx in (-.55, .55): V, F = lathe([(.30, -.05), (.36, -.05), (.36, .05), (.30, .05)], 26); T.add(np.c_[V[:, 2] + sx, V[:, 0], V[:, 1] + .36], F, M["wood"], lin("#3B3A34"), line=.010); T.strokes([((sx, -.3, .36), (sx, .3, .36)), ((sx, 0, .06), (sx, 0, .66))], .03, 3)
        for C, r in (([(-.6, 0, .36), (.6, 0, .36)], .035), ([(0, -.9, .12), (0, 0, .40), (0, .1, 1.0)], .045), ([(0, .1, .95), (.10, .1, 1.15), (1.05, .1, 1.75)], .050)): V, F = loft(C, np.full(len(C), r), 10, (0, 1, .2)); T.add(V, F, M["wood"], st, line=.010)
        rng = np.random.default_rng(9); n = 5200; s.jet = dict(u=rng.random(n), sp=rng.normal(0, 1, (n, 3)), k=rng.uniform(.4, 1, n), n=n); s.jet_ob = mesh("jet", np.zeros((n * 4, 3)), np.arange(n * 4).reshape(n, 4), veil("spray", .5), (1.05, 1.0, .88), t=np.repeat(rng.uniform(.25, 1, n), 4))
    def jet_pose(s, base, yaw, t, power=1., reach=9.5):
        j = s.jet; u = (j["u"] + t * .55 * j["k"]) % 1; T_ = 1.55 * u; c, si = math.cos(yaw), math.sin(yaw); v0 = np.array([reach / 1.55, 0, 6.6]) * (1 + j["sp"][:, :1] * (.05, 0, .05)); drag = 1 - .22 * u[:, None]; fall = np.array([0, 0, -4.9]) * T_[:, None] ** 2; q = v0 * T_[:, None] * drag + fall + j["sp"] * (.05 + .55 * u[:, None] ** 1.5) * (.6, 1, .55) + (1.0, .1, 1.72)
        vel = v0 + np.array([0, 0, -9.8]) * T_[:, None]; R = np.array([[c, -si, 0], [si, c, 0], [0, 0, 1]]); q = q @ R.T + base; vel = unit(vel @ R.T); view = unit(q - np.array(s.cam.matrix_world.translation)); w = unit(np.cross(vel, view)) * (.006 + .020 * u * j["k"])[:, None]; l = vel * (.05 + .16 * j["k"] * (1 - .5 * u))[:, None]; w[(q[:, 2] < base[2] + .1) | (u > power)] = 0
        s.jet_ob.data.vertices.foreach_set("co", np.stack([q - w, q + w, q + w + l, q - w + l], 1).astype(np.float32).ravel()); s.jet_ob.data.update()
    def plan(s):
        """Outlines of the plots, traced from the same function that plants them."""
        out = []
        for i, c in enumerate(SEEDS):
            P = []
            for a in np.linspace(0, 2 * math.pi, 72, endpoint=False):
                r = np.arange(.2, 24, .1); x, y = c[0] + np.cos(a) * r, c[1] + np.sin(a) * r; z, _ = zone(x, y); ok = (z == i) & (in_field(x, y) > 0); P.append((x[ok.argmin() - 1], y[ok.argmin() - 1]))
            out.append(np.array(P))
        return out
    def bare(s, x, y): return 1 - sstep(np.hypot((x + 1.2) / 7.6, (y + .9) / 4.9) + .10 * vnoise(x * .9, y * .9, 8), .72, 1.0)
    def land(s):
        M = s.M; r = np.r_[np.arange(-70, -20, 1.6), np.arange(-20, 56, .22), np.arange(56, 110, 1.6)]; q = np.r_[np.arange(-14, 40, .22), np.arange(40, 130, 1.5)]; X, Y = np.meshgrid(r, q); Z = ground(X, Y); ny, nx = X.shape; zi, e = zone(X, Y); fin = in_field(X, Y)
        soil, pth, turf = lin("#7A5B36"), lin("#A88B58"), lin("#8A7440"); k = sstep(fin, -.2, .3) * sstep(e, .25, .55); col = turf * (1 - k[..., None]) + soil * k[..., None]; p = sstep(fin, -.3, .2) * (1 - sstep(e, .25, .5)); col = col * (1 - p[..., None]) + pth * p[..., None]; mud = 1 - sstep(pond_r(X, Y), .92, 1.10); col = col * (1 - mud[..., None]) + lin("#6E5C43") * mud[..., None]; far = sstep(Y, 40, 60)[..., None]; col = col * (1 - far) + lin("#A79A55") * far
        bare = s.bare(X, Y); col = col * (1 - bare[..., None]) + lin("#A8824F") * bare[..., None]; crk = np.maximum(bare, mud * .9)
        i = np.arange(nx * ny).reshape(ny, nx); F = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); s.land_ob = mesh("land", np.stack([X, Y, Z], -1).reshape(-1, 3), F, M["soil"], col.reshape(-1, 3), t=crk.ravel())
        n = 90; a = np.linspace(0, 2 * math.pi, n, endpoint=False); V = np.r_[np.c_[POND[0] + np.cos(a) * PR[0] * 1.2, POND[1] + np.sin(a) * PR[1] * 1.2, np.full(n, WATER)]]; s.water = mesh("water", V, [tuple(range(n))], s.water_mat(), DEEP)
    def water_mat(s):
        """Opaque, calm water: a painted teal with real reflections of the painted world, and drawn rings."""
        N = Nodes("water"); g = N.n("NewGeometry"); P = g.outputs["Position"]; mp = N.n("Mapping", None, Vector=P, Scale=(.55, 2.3, 1)); T = N.light("Time"); drift = N.vec("ADD", mp, N.n("CombineXYZ", None, X=N.mul(T, .10), Y=N.mul(T, .16), Z=0.)); h = N.add(N.mul(N.noise(drift, 1.1, 3.), .7), N.mul(N.noise(drift, 4.2, 2.), .12))
        bp = N.n("Bump", None, Strength=1., Distance=.032, Height=h); fr = N.n("Fresnel", None, IOR=1.30, Normal=bp); k = N.smooth(fr, .02, .55); dab = N.smooth(N.noise(drift, 2.0, 3., .6), .46, .56); deep = N.mixc(dab, lin("#123B3A"), lin("#1F5A56")); N.set(N.out.inputs[0], N.n("MixShader", None, Fac=N.math("MINIMUM", N.add(k, .06), .80), i1=N.n("Emission", None, Color=fogged(N, deep, .6)), i2=N.n("BsdfGlossy", None, Roughness=.05, Normal=bp, Color=(.86, .95, .92)))); return N.m
    def rings_(s):
        """Three drawn rings round the buoy, with the two notches of the Limna icon."""
        s.ring = []
        for k in range(3): n = 200; me = mesh(f"ring{k}", np.zeros((n * 2, 3)), np.array([(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]), flat("ringlight", .85), lin("#CFE0D2")); s.ring.append(me)
    def threads(s):
        s.thr = []
        for i, n in enumerate((30, 20)): F = np.arange(n * 6).reshape(n, 6); k = (np.arange(n) + .5) / n; s.thr.append(mesh(f"thread{i}", np.zeros((n * 6, 3)), F, veil(f"threadlight{i}", .95), GOLD * 1.45, t=np.ones(n * 6)))
        T = s.sensor = Thing("sensor", s.M["ink"]); V, F = loft([(0, 0, -.2), (0, 0, .34)], [.018, .018], 10, (0, 1, 0)); T.add(V, F, s.M["shell"], lin("#C9C6B4"), line=.004); V, F = lathe([(.040, .32), (.046, .34), (.046, .44), (.036, .465)], 20); T.add(V, F, s.M["shell"], lin("#1F5451"), line=.005); T.strokes([((0, 0, .46), (0, 0, .66))], .012, 2); a = np.linspace(0, 2 * math.pi, 31); V, F = loft(np.c_[np.cos(a) * .047, np.sin(a) * .047, np.full(31, .36)], np.full(31, .013), 8, (0, 0, 1), False); T.add(V, F, s.M["ring"], GOLD, line=0); V, F = ball((0, 0, 0), .05, 12, 8); s.spark = mesh("spark", V, F, flat("sparklight", 1.5, False), GOLD)
    def thread_pose(s, i, a, b, up, t, w=.021, grow=1.):
        """Readings on their way to the app: short dabs of light along an arc from a to b."""
        me = s.thr[i].data; n = len(me.polygons); c = (np.arange(n) + (t * 1.1) % 1) / n; h = .27 / n; f = lambda u: V3(*a) + (V3(*b) - V3(*a)) * u[:, None] + np.c_[u * 0, u * 0, up * np.sin(u * math.pi)]
        P = [f(np.clip(c + h * k, 0, 1)) for k in (-1, -.35, .55, 1)]; d = unit(P[3] - P[0]); v = P[1] - np.array(s.cam.matrix_world.translation); side = unit(np.cross(d, v)) * (w * np.linalg.norm(v, axis=1) / 9 * np.sin(np.clip(c, .08, .92) * math.pi) ** .35 * (c < min(grow, .93)))[:, None]
        if grow < 1: P = [np.where((c < grow)[:, None], p, P[0]) for p in P]
        me.vertices.foreach_set("co", np.stack([P[0], P[1] - side * .8, P[2] - side, P[3], P[2] + side, P[1] + side * .8], 1).astype(np.float32).ravel()); me.update()
    def ring_pose(s, c, rad, wid):
        n = 200; a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        for k, ob in enumerate(s.ring):
            R = rad[k]; ob.hide_render = R <= .3; dip = 0
            if k == 1:
                for c0 in (math.radians(137), math.radians(-43)): d = (a - c0 + math.pi) % (2 * math.pi) - math.pi; dip = dip + .16 * np.exp(-(d / .17) ** 4)
            w = wid[k] * (.62 + .38 * np.sin(a * 2 + k) * np.sin(a * 5 + 2 * k)); V = [np.c_[c[0] + np.cos(a) * r, c[1] + np.sin(a) * r, np.full(n, WATER + .006)] for r in (R * (1 - dip) + w, R * (1 - dip) - w)]; ob.data.vertices.foreach_set("co", np.vstack(V).astype(np.float32).ravel()); ob.data.update()

    def plants(s):
        M = s.M; rng = np.random.default_rng(2); s.corn = [grass_patch(f"corn{i}", M["corn"], 1500, 2.0, .74, .0125, .55, .50, 10 + i) for i in range(4)]; s.verge = [grass_patch(f"verge{i}", M["verge"], 1300, 2.0, .34, .013, .05, .9, 20 + i) for i in range(3)]; s.reed = [grass_patch(f"reed{i}", M["reed"], 60, .8, 1.5, .024, .25, .35, 30 + i, 6) for i in range(3)]; s.plots = [[] for _ in range(5)]; s.edge = []
        for y in np.arange(4.5, 36.5, 1.02):
            for x in np.arange(-15, 15.5, 1.02):
                px, py = x + rng.uniform(-.18, .18), y + rng.uniform(-.18, .18); z, e = zone(px, py)
                if in_field(px, py) > .35 and e > .92: o = inst(s.corn[rng.integers(4)][0], (px, py, ground(px, py) - .02), rng.integers(4) * math.pi / 2, (.72, .72, rng.uniform(.9, 1.08))); o["lush"] = 0.; o["d"] = float(np.hypot(px - 4.0, py - 4.6)); s.plots[int(z)].append(o)
        def verge(x, y, sc=1., zs=1.): o = inst(s.verge[rng.integers(3)][0], (x, y, ground(x, y) - .02), rng.uniform(0, 6.28), (sc, sc, sc * zs)); o["lush"] = .12; s.edge.append(o)
        for _ in range(620):
            x, y = rng.uniform(-22, 48), rng.uniform(-9, 40) if rng.random() < .55 else rng.uniform(-9, 5)
            if in_field(x, y) < -.6 and pond_r(x, y) > 1.12 and s.bare(x, y) < rng.random() * .5 and not (27 < x < 43 and 0 < y < 9): verge(x, y, rng.uniform(.8, 1.25), rng.uniform(.7, 1.35))
        for x in np.arange(-9, 9, 1.3): [verge(x + rng.uniform(-.4, .4), y + rng.uniform(-.4, .4), 1.05, rng.uniform(.8, 1.3)) for y in (-6.0, -4.8, -3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.4) if s.bare(x, y) < .4]
        for _ in range(420):
            x, y = rng.uniform(-60, 80), rng.uniform(37, 75); o = inst(s.verge[rng.integers(3)][0], (x, y, ground(x, y) - .05), rng.uniform(0, 6.28), (2.4, 2.4, 1.6)); o["lush"] = .2
        for a in np.r_[rng.uniform(.15, 3.0, 58), rng.uniform(3.6, 4.2, 5), rng.uniform(5.6, 6.2, 8)]:
            k = rng.uniform(1.0, 1.12); x, y = POND[0] + math.cos(a) * PR[0] * k, POND[1] + math.sin(a) * PR[1] * k
            if abs(x - 35.4) < .9 and y > 15 or abs(x - 31.3) < .7 and y > 15: continue
            o = inst(s.reed[rng.integers(3)][0], (x, y, max(ground(x, y), WATER - .1) - .05), rng.uniform(0, 6.28), rng.uniform(.75, 1.25)); o["lush"] = .45
        for a in np.linspace(.12, 3.02, 84):                         # turf along the far bank
            k = rng.uniform(1.02, 1.17); verge(POND[0] + math.cos(a) * PR[0] * k, POND[1] + math.sin(a) * PR[1] * k, rng.uniform(.55, .95), rng.uniform(.9, 1.5)); s.edge[-1]["lush"] = float(rng.uniform(.15, .5))
        M["tuft"] = grass_mat("tuft", [lin(c) for c in ("#8C6A3A", "#B98F4A", "#D6B06A")], [lin(c) for c in ("#26402C", "#7E9A45", "#B4B85C")], .3, lambda N, P: N.attr("lush", "Fac", "INSTANCER")); s.tufts = [grass_patch(f"tuft{i}", M["tuft"], 34, .26, .27, .011, .1, 1.5, 26 + i) for i in range(3)]
        for _ in range(46):
            x, y = rng.uniform(-7, 5.5), rng.uniform(-5.0, 3.6); o = inst(s.tufts[rng.integers(3)][0], (x, y, ground(x, y) - .01), rng.uniform(0, 6.28), rng.uniform(.6, 1.3)); o["lush"] = 0.
        # shade of a tree above the frame, over the bare ground (rays skip objects hidden from camera, so it is kept out of view instead)
        s.shade = [oak_crown(M, 3.4, 70, lin("#5F7442"), lin("#A3A757"), 240, .36)]; s.shade = [inst(s.shade[0], tuple(V3(x, y, 0) + V3(.62, .50, .52) * 27), r, k) for x, y, r, k in ((-4.6, 1.0, 0., 1.0), (-8.2, 2.6, 2., .95), (-3.2, -3.0, 4., .95))]
        # wood edge, in haze
        c = [lin("#4E6146"), lin("#5F6E45"), lin("#46584A")]; sp = [spruce(f"spruce{i}", 9 + 1.6 * i, 2.1 + .2 * i, M["far"], c[i], 40 + i, False) for i in range(3)]; oak = [oak_crown(M, 3.6, 60 + i, *k) for i, k in enumerate(((lin("#71803A"), lin("#B9AE55")), (lin("#8A8438"), lin("#CDB45C")), (lin("#5F7442"), lin("#A3A757"))))]
        for x in np.arange(-75, 95, 2.6): y = 76 + rng.uniform(-6, 10) + 5 * math.sin(x * .09); k = rng.integers(3); inst(sp[k], (x + rng.uniform(-1, 1), y, ground(x, y) - .3), rng.uniform(0, 6.28), rng.uniform(.8, 1.35))
        for x, y, k, sc in ((-27, 52, 0, 1.25), (4, 60, 1, 1.0), (9.5, 57, 2, 1.2), (24, 55, 0, 1.15), (31, 60, 1, 1.35), (47, 50, 2, 1.2), (58, 47, 0, 1.4), (-36, 47, 1, 1.3), (-4.5, 58, 2, 1.1)):
            z = ground(x, y); inst(oak[k], (x, y, z + 5.0 * sc), rng.uniform(0, 6.28), sc); T = Thing("trunk", M["ink"]); V, F = limb((x, y, z - .3), (x + rng.uniform(-.4, .4), y, z + 4.2 * sc), .34 * sc, .20 * sc, rng); T.add(V, F, M["wood"], lin("#5B4A38"), line=.02)
        s.birch, s.bleaf = birch("birch1", M, 8.6, 5, .35); s.birch.at((-6.4, 42.5, ground(-6.4, 42.5))); b2, _ = birch("birch2", M, 7.4, 8, .25); b2.at((19.0, 38.5, ground(19, 38.5))); b3, _ = birch("birch3", M, 9.0, 11, .1); b3.at((27.5, 23.5, ground(27.5, 23.5)))
        # simple field fence
        T = Thing("fence", M["ink"]); xs = np.arange(-30, 22, 2.9)
        for i, x in enumerate(xs):
            y = 38.2 + .3 * math.sin(x); z = ground(x, y); V, F = loft([(x, y, z - .1), (x + rng.normal(0, .03), y, z + 1.12)], [.065, .055], 8); T.add(V, F, M["wood"], lin("#8F7F64"), line=.010)
            if i: [T.add(*loft([(xs[i-1] - .1, 38.2 + .3 * math.sin(xs[i-1]) - .07, ground(xs[i-1], 38.2) + h), (x + .1, y - .07, z + h + rng.normal(0, .03))], [(.02, .055)] * 2, 6, (0, 0, 1)), M["wood"], lin("#9C8B6E"), line=.008) for h in (.50, .92)]

    # ------------------------------------------------------------ light of each part (colours scene-linear)
    LIGHT = {"torkan": dict(SunDir=(.62, .50, .52), GlowDir=(.30, .93, .17), SunCol=(1.62, 1.22, .72), Sky=(.40, .42, .40), Bounce=(.26, .19, .11), Fog=(.77, .66, .46), FogSun=(1.0, .84, .55), Zenith=(.50, .60, .60), Cloud=(.88, .82, .68), CloudAmt=.25, FogStart=6., FogDens=.0135, FogTop=.05, Disc=1., Glow=.75),
             "beslutet": dict(SunDir=(-.66, .42, .50), GlowDir=(-.55, .80, .26), SunCol=(1.50, 1.22, .74), Sky=(.42, .49, .47), Bounce=(.22, .22, .13), Fog=(.70, .70, .54), FogSun=(1.0, .88, .60), Zenith=(.36, .56, .62), Cloud=(1.0, .95, .82), CloudAmt=.9, FogStart=9., FogDens=.014, FogTop=.05, Disc=0., Glow=.7),
             "bojen": dict(SunDir=(-.50, .66, .34), GlowDir=(-.38, .90, .16), SunCol=(1.30, 1.02, .66), Sky=(.36, .47, .48), Bounce=(.14, .20, .19), Fog=(.62, .68, .60), FogSun=(1.0, .86, .60), Zenith=(.33, .49, .53), Cloud=(.86, .84, .74), CloudAmt=.55, FogStart=7., FogDens=.020, FogTop=.07, Disc=0., Glow=.8)}
    #       position, target, lens, focus distance, aperture diameter
    SHOT = {"torkan": ((-1.35, -6.3, 1.28), (-.15, 4, 1.62), 38, 6.5, .070), "beslutet": ((3.5, -1.6, 3.1), (2.9, 9, 1.25), 30, .62, .0062), "bojen": ((33.9, 4.9, .52), (33.9, 14, .74), 34, 8.2, .050)}
    def pose(s, frame, shot=None):
        t = ((frame - 1) // 2) * 2 / FPS; shot = shot or ("torkan" if t < 10.7 else "beslutet" if t < 20.5 else "bojen"); s.shot = shot; stage_set(Time=t, Dry=1., **s.LIGHT[shot]); [sway(p, t, a) for ps, a in ((s.corn, .05), (s.verge, .03), (s.reed, .07)) for p in ps]
        p, q, lens, foc, ap = s.SHOT[shot]; s.look(p, q, lens, foc, ap)
        s.farmer.pose((.55, .25, ground(.55, .25)), -.20, .34, -.22); s.farmer.t.show(shot == "torkan"); [setattr(o, "hide_render", shot != "torkan") for o in s.shade]
        lush = shot != "torkan"
        for i, pl in enumerate(s.plots):
            for o in pl: o["lush"] = float(clamp01(1.25 - .035 * o["d"])) if lush and i == TARGET else (.0 if not lush else .04); o.update_tag()
        s.phone.t.show(shot == "beslutet")
        if shot == "beslutet":
            cm = s.cam.matrix_world; s.phone.t.e.matrix_world = cm @ Matrix.Translation((.166, -.040, -.60)) @ Matrix.Rotation(-.22, 4, "Y") @ Matrix.Rotation(-.10, 4, "X") @ Matrix.Rotation(-.07, 4, "Z") @ Matrix.Scale(1.42, 4)
        g = (-1.2, 10.4); s.gun.at((*g, ground(*g)), (0, 0, -.16)); on = shot == "beslutet"; s.gun.show(on); s.jet_ob.hide_render = not on
        if on: s.jet_pose(np.array([*g, ground(*g)]), -.16, t, reach=8.6)
        b = (36.15, 11.3); bob = .012 * math.sin(t * 1.9); s.buoy.t.at((b[0], b[1], WATER + .035 + bob), (.03 * math.sin(t * 1.3), -.03, .45)); s.ring_pose(b, (.78, 1.30, 1.90), (.016, .019, .022)); s.reader.pose((31.2, 21.6, ground(31.2, 21.6)), math.pi - .35, -.34, 0.); s.reader.t.show(shot == "bojen")
        sx, sy = 35.3, 21.5; s.sensor.at((sx, sy, ground(sx, sy)), (0, .05, 0), 1.9); end = np.array(s.reader.t.e.matrix_world @ Vector((0, .34, 1.36)))
        for o in (*s.thr, s.spark): o.hide_render = shot != "bojen"
        s.spark.location = end
        s.thread_pose(0, (b[0], b[1], WATER + 1.16), end, 1.9, t); s.thread_pose(1, (sx, sy, ground(sx, sy) + 1.25), end, .8, t)
    def look(s, p, q, lens, foc, ap):
        c = s.cam; d = Vector(q) - Vector(p); c.location = p; c.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); c.data.lens = lens; c.data.dof.focus_distance = foc; c.data.dof.aperture_fstop = lens / 1000 / ap; bpy.context.view_layer.update()

# ---------------------------------------------------------------- render and finish
def setup(res, samples, device):
    S = bpy.context.scene; S.render.engine = "CYCLES"; c = S.cycles; S.render.resolution_x, S.render.resolution_y = res; S.render.resolution_percentage = 100; S.render.fps = FPS; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.max_bounces = 3; c.diffuse_bounces = 0; c.glossy_bounces = 2; c.transparent_max_bounces = 12; c.caustics_reflective = c.caustics_refractive = False
    S.view_settings.view_transform = "Standard"; S.view_settings.look = "None"; S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_depth = "16"; S.render.image_settings.compression = 15; c.device = "CPU"
    if device == "GPU":
        P = bpy.context.preferences.addons["cycles"].preferences
        for k in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
            try: P.compute_device_type = k; P.get_devices()
            except Exception: continue
            if any(d.type == k for d in P.devices): [setattr(d, "use", d.type == k) for d in P.devices]; c.device = "GPU"; print("GPU:", k); break
    S.render.compositor_device = "CPU"
    g = bpy.data.node_groups.new("finish", "CompositorNodeTree"); S.compositing_node_group = g; g.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor"); rl, gl, ku, out = (g.nodes.new(n) for n in ("CompositorNodeRLayers", "CompositorNodeGlare", "CompositorNodeKuwahara", "NodeGroupOutput")); rl.scene = S
    def put(nd, **kw):
        for k, v in kw.items():
            try: nd.inputs[k.replace("_", " ")].default_value = v
            except Exception as e: print("finish:", nd.name, k, e)
    put(gl, Type="Bloom", Threshold=.92, Strength=.32, Size=.55, Smoothness=.3); put(ku, Type="Anisotropic", Size=res[1] / 1080 * 4.2, Uniformity=4, Sharpness=.75, Eccentricity=1.2); g.links.new(rl.outputs["Image"], gl.inputs["Image"]); g.links.new(gl.outputs[0], ku.inputs["Image"]); g.links.new(ku.outputs[0], out.inputs[0])

def pixels(path):
    im = bpy.data.images.load(path, check_existing=False); im.colorspace_settings.name = "Non-Color"; a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4)[..., :3].copy(); bpy.data.images.remove(im); return a
def shrink(a, w, h):
    """Area-average resize."""
    for ax, n in ((0, h), (1, w)): c = np.concatenate([np.zeros_like(np.take(a, [0], ax)), np.cumsum(a, ax, dtype=np.float64)], ax); e = np.linspace(0, a.shape[ax], n + 1); i = np.minimum(e.astype(int), a.shape[ax] - 1); f = (e - i).reshape((-1, 1) if ax == 0 else (1, -1)); v = np.take(c, i, ax) * (1 - f) + np.take(c, i + 1, ax) * f; a = np.diff(v, axis=ax) / (a.shape[ax] / n)
    return a
def soften(a, r):
    for ax in (0, 1):
        for _ in range(3): k = int(r) | 1; c = np.cumsum(np.pad(a, [(k // 2 + 1, k // 2) if i == ax else (0, 0) for i in range(2)], "edge"), ax); a = (np.take(c, range(k, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - k), ax)) / k
    return a
_txt = {}
def finish(path, frame, texts):
    """Vignette, type in warm bone, light film grain. Works on display values."""
    a = pixels(path); H, W = a.shape[:2]; y, x = np.mgrid[0:H, 0:W]; r = np.hypot((x / W - .5) * 1.05, (y / H - .5) * .95); a *= (1 - .26 * sstep(r, .40, .80))[..., None]
    for k, o in texts:
        if o <= 0: continue
        px, py, em, *_ = TEXT[k]; m = META[k]; w, h = int(m["w"] * em * H), int(m["h"] * em * H)
        if (k, w) not in _txt: q = shrink(pixels(os.path.join(ASSETS, f"text_{k}.png"))[..., 0], w, h); _txt[k, w] = q, soften(np.pad(q, H // 12), H // 60)
        q, sh = _txt[k, w]; x0, y0 = int(px * H - m["pad"] * em * H), int(py * H - m["pad"] * em * H); p = H // 12
        def lay(b, x0, y0, col, k_):
            ya, yb, xa, xb = max(0, y0), min(H, y0 + b.shape[0]), max(0, x0), min(W, x0 + b.shape[1]); c = (b[ya - y0:yb - y0, xa - x0:xb - x0] * k_)[..., None]; a[ya:yb, xa:xb] = a[ya:yb, xa:xb] * (1 - c) + col * c
        lay(np.minimum(sh * 1.3, 1), x0 - p, y0 - p, np.array([.10, .11, .09]), .55 * o); lay(q, x0, y0, np.array([.957, .945, .914]), o)
    rng = np.random.default_rng(frame); g = rng.standard_normal((H, W)); g = .6 * g + .4 * (np.roll(g, 1, 0) + np.roll(g, 1, 1)); a += (g * .011 * (1 - .5 * np.abs(a.mean(-1) * 2 - 1)))[..., None]
    im = bpy.data.images.new("out", W, H, float_buffer=False, is_data=True); im.pixels.foreach_set(np.dstack([np.clip(a, 0, 1), np.ones((H, W))]).astype(np.float32).ravel()); im.filepath_raw = path; im.file_format = "PNG"; im.save(); bpy.data.images.remove(im)

def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]; p = argparse.ArgumentParser(); p.add_argument("--t", type=float); p.add_argument("--shot"); p.add_argument("--frames"); p.add_argument("--out", default=os.path.join(HERE, "out", "")); p.add_argument("--res", default="1920x1080"); p.add_argument("--samples", type=int, default=96); p.add_argument("--device", default="GPU"); p.add_argument("--cam"); p.add_argument("--raw", action="store_true")
    a = p.parse_args(argv); t0 = time.time(); w = World(); print("built in %.1f s" % (time.time() - t0), flush=True); setup([int(v) for v in a.res.split("x")], a.samples, a.device); S = bpy.context.scene
    if a.t is not None: fr = [int(round(a.t * FPS)) + 1]
    else: b, *e = (a.frames or "1-720").split("-"); fr = range(int(b), int(e[0] if e else b) + 1)
    os.makedirs(os.path.dirname(os.path.abspath(a.out + "x")), exist_ok=True)
    for f in fr:
        path = a.out if a.out.endswith(".png") else os.path.join(a.out, f"f{f:04d}.png")
        if a.frames and os.path.exists(path): continue
        t1 = time.time(); w.pose(f, a.shot)
        if a.cam: v = [float(x) for x in a.cam.split(",")]; w.look(v[:3], v[3:6], *v[6:9])
        S.render.filepath = path; t2 = time.time(); bpy.ops.render.render(write_still=True); t = (f - 1) / FPS; t3 = time.time()
        if not a.raw: finish(path, f, [(k, float(ease(t, v[3], v[3] + .35) * (1 - ease(t, v[4] - .3, v[4])))) for k, v in TEXT.items()])
        print("frame %d  pose %.1f s  render %.1f s  finish %.1f s" % (f, t2 - t1, t3 - t2, time.time() - t3), flush=True)
META = json.load(open(os.path.join(ASSETS, "meta.json")))
if __name__ == "__main__": main()
