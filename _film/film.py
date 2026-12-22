"""Limna, a paper film. 30 s, 24 fps.
    blender -b -P _film/film.py -- --t 8.6 --out still.png       one moment
    blender -b -P _film/film.py -- --frames 1-720 --out _film/out/frames/      a range
(or plain python with the bpy package installed)
Options: --res 1920x1080 --samples 256 --device GPU|CPU
The world is one sheet with a crease as horizon. x is right, y is away, z is up."""
import sys, os, math, json, time, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector, Matrix
import paperkit as pk
from paperkit import *

FPS, DUR = 24, 30
HINGE = 5.2                                  # where the sheet folds up and becomes sky
ASSETS = os.path.join(HERE, "assets"); META = json.load(open(os.path.join(ASSETS, "meta.json")))
V3 = lambda *a: np.array(a, float)

# text key: (left x, baseline-box bottom height on the sky, em size, time in, time out)
SKY_TEXT = {
    "a1": (-9.3, 3.35, .92, 3.9, 6.6), "a2": (-9.3, 3.15, .56, 7.0, 11.0),
    "b1": (-1.75, 2.75, .84, 11.7, 14.5), "b2": (-1.75, 2.55, .47, 14.9, 19.0),
    "c1": (2.75, 3.25, .86, 19.7, 22.4), "c2": (2.75, 3.05, .52, 22.8, 27.0),
}

class Rig:
    """Rigid group: pieces keep their own mesh, the group is moved as one."""
    def __init__(s, name): s.e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(s.e); s.kids = []
    def add(s, *obs):
        for o in obs: ob = getattr(o, "ob", o); ob.parent = s.e; s.kids.append(ob)
        return obs[0]
    def at(s, loc, rot=(0, 0, 0), scale=1.):
        s.e.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[0], 4, "X") @ Matrix.Diagonal((scale, scale, scale, 1))
    def show(s, on):
        for k in s.kids: k.hide_render = not bool(on)

def solid(name, V, F, mat, col, puv, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F]); n = len(V)
    for nm, typ, key, val in (("puv", "FLOAT_VECTOR", "vector", np.c_[puv, np.zeros(n)]), ("col", "FLOAT_COLOR", "color", np.c_[np.tile(col, (n, 1)), np.ones(n)]), ("edge", "FLOAT", "value", np.full(n, 9.)), ("crease", "FLOAT", "value", np.zeros(n))):
        me.attributes.new(nm, typ, "POINT").data.foreach_set(key, val.astype(np.float32).ravel())
    me.polygons.foreach_set("use_smooth", np.full(len(F), smooth)); me.materials.append(mat); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def cyl(name, r, h, mat, col, n=20, r2=None, seam=True):
    a = np.linspace(0, 2 * math.pi, n + 1); r2 = r if r2 is None else r2; k = np.linspace(1, 1.12, n + 1) if seam else np.ones(n + 1)  # rolled paper with a lap
    V = np.vstack([np.c_[np.cos(a) * r * k, np.sin(a) * r * k, np.zeros(n + 1)], np.c_[np.cos(a) * r2 * k, np.sin(a) * r2 * k, np.full(n + 1, h)]])
    F = [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)] + [tuple(range(n + 1, 2 * n + 2))]
    return solid(name, V, F, mat, col, np.r_[np.c_[a * r, a * 0], np.c_[a * r, a * 0 + h]] + 1.3)

# ================================================================ pieces
class Field:
    """Pleated furrows that can crack into shards, curl and change colour."""
    def __init__(s, name, outline, ang, mat, seed, n, col, under, per=.42, amp=.060, gap=.010, zones=None, torn=.040, corners=()):
        s.per, s.amp, s.ang, s.seed, s.corners = per, amp, ang, seed, corners; o = resample(outline, .05); s.outline = o
        cells = zones if zones is not None else shards(o, n, seed, gap)
        cells = [tear(c, .028, seed * 31 + i, .035) for i, c in enumerate(cells)]
        s.p = Paper(name, [[c] for c in cells], mat, th=.035, col=col, torn=torn, seed=seed, grid=(ang, per / 4, .10), taper=.04)
        s.under = Paper(name + "_under", [tear(o + (o.mean(0) - o) * .012, .04, seed + 3)], mat, th=.03, res=.4, col=under, torn=.10, seed=seed + 1); s.under.put(np.c_[s.under.rest, .022 + cockle(s.under.rest, seed, .006)])
        rng = np.random.default_rng(seed); k = s.p.nparts; s.tilt = rng.normal(0, 1, (k, 2)); s.kc = rng.uniform(.4, 1.25, k); s.tint = rng.uniform(-1, 1, k); s.lift = rng.uniform(0, 1, k)
        p = s.p; s.v = p.rest - p.centre[p.part]; r = np.linalg.norm(s.v, axis=1); s.R = np.array([r[p.part == i].max() for i in range(k)]); s.r = r / s.R[p.part]
        s.outer = seg_dist(p.rest, [o]); s.edge0 = p.edge / torn
        across = np.array([-math.sin(ang), math.cos(ang)]); s.phase = p.rest @ across / per
    def pleat(s, phase): return np.arcsin(np.sin(phase * 2 * math.pi) * .97) / (math.pi / 2)
    def pose(s, crack=0., curl_=0., colours=None, amp=None, z=.06):
        p = s.p; k = p.part; sh = 1 - .075 * crack
        q = p.centre[k] + s.v * sh; h = z + (amp or s.amp) * (1 + s.pleat(s.phase)) * .8
        h = h + crack * (.13 * s.kc[k] * s.r ** 2.2 * s.R[k] + .045 * (s.tilt[k] * s.v).sum(1) + .03 * s.lift[k]) + cockle(p.rest, s.seed, .030)
        P = np.c_[q, h]
        for (cx, cy), (nx, ny), R, amt in s.corners: P = curl(P, (cx, cy), (nx, ny), R / max(curl_ * amt, .02))
        p.put(P); p.attr("edge", s.edge0 + 9 * (1 - min(1, crack * 3)) * sstep(s.outer, .05, .2))
        if colours is not None: p.colour(colours(p, s))
    def ridges(s, step, seed, region=None):
        rng = np.random.default_rng(seed); al = np.array([math.cos(s.ang), math.sin(s.ang)]); ac = np.array([-al[1], al[0]]); o = region if region is not None else s.outline; c = o.mean(0)
        L = np.abs(o - c).max() * 1.6; out = []
        for k in range(int((c @ ac - L) / s.per), int((c @ ac + L) / s.per) + 1):
            t = np.arange(-L, L, step) + rng.uniform(-.3, .3, len(np.arange(-L, L, step))) * step; out.append((k + .25) * s.per * ac + (c @ al + t)[:, None] * al)
        P = np.vstack(out); P = P[inside(P, [o])]; P = P[seg_dist(P, [o]) > .13]; return P

def oval(w, h, n=40, point=1.):
    t = np.linspace(0, 2 * math.pi, n, endpoint=False); y = (1 - np.cos(t)) / 2; x = np.sin(t) * (1 - .35 * (y - .5) * point); return np.c_[x * w / 2, y * h]

class Tree:
    """Pop-up tree: cut-outs folded along the trunk, opened towards the camera."""
    def __init__(s, x, y, h, kind, mat, seed, col):
        s.rig = Rig(f"tree{seed}"); s.loc = (x, y, 0); s.pieces = []; rng = np.random.default_rng(seed); s.yaw = rng.uniform(-.35, .35)
        def leafpiece(o, col, z0, y0, op):
            p = Paper(f"tree{seed}_{len(s.pieces)}", [cut(o, .012, seed + len(s.pieces))], mat, th=.03, res=.11, col=col, seed=seed * 5 + len(s.pieces), taper=.03)
            x_ = p.rest[:, 0]; p.crease([((0, -9), (0, 9))], .016); p.put(np.c_[x_ * math.cos(op), y0 + np.abs(x_) * math.sin(op) + .03 * p.rest[:, 1] ** 2 * .3, z0 + p.rest[:, 1]]); s.rig.add(p); s.pieces.append(p)
        trunk = Paper(f"trunk{seed}", [cut(rect(-.045, 0, .045, h * .5), .006, seed)], mat, th=.03, res=.1, col=mix(BONE, OCHRE * .6, .25), seed=seed); trunk.put(np.c_[trunk.rest[:, 0], np.full(trunk.n, .02), trunk.rest[:, 1]]); s.rig.add(trunk)
        if kind == "gran":
            n = 3
            for i in range(n):
                w = h * (.52 - .12 * i); hh = h * (.50 - .05 * i); z = h * (.14 + .25 * i); j = np.linspace(-1, 1, 9)
                saw = np.c_[j * w / 2, np.where(np.arange(9) % 2, .045, 0) * h * .6]; leafpiece(np.vstack([saw, [(.02, hh)], [(-.02, hh)]]), mix(col, BONE, .05 * i), z, -.05 * i, .55)
        else:
            leafpiece(oval(h * .50, h * .84), col, h * .16, 0, .5); leafpiece(oval(h * .34, h * .60), mix(col, BONE, .16), h * .24, -.10, .62)
    def pose(s, up=1.): s.rig.at(s.loc, (-(1 - up) * math.pi / 2, 0, s.yaw)); s.rig.show(up > .001)

def panel(rig, name, outline, mat, col, o, u, v, seed, th=.04, bend=0., creases=None, torn=0., amp=.006, res=.16):
    p = Paper(name, [cut(outline, amp, seed)], mat, th=th, res=res, col=col, seed=seed, torn=torn, taper=.025)
    if creases: p.crease(creases, .018)
    p.place(o, u, v, cockle(p.rest, seed, .010, 1.3) + bend * (p.rest[:, 0] - p.rest[:, 0].mean()) ** 2); rig.add(p); return p

class House:
    def __init__(s, loc, L, W, H, R, mat, col, roof, yaw, seed, windows=2, chimney=True, door=.0):
        s.rig = Rig("house%d" % seed); s.loc, s.yaw = loc, yaw; r = s.rig; X, Y, Z = V3(1, 0, 0), V3(0, 1, 0), V3(0, 0, 1); trim = BONE * .97; e = .03
        panel(r, "wf", rect(-L/2, 0, L/2, H), mat, col, (0, -W/2, 0), X, Z, seed); panel(r, "wb", rect(-L/2, 0, L/2, H), mat, col, (0, W/2, 0), X, Z, seed + 1)
        gable = np.array([(-W/2, 0), (W/2, 0), (W/2, H), (0, H + R), (-W/2, H)])
        for i, x in enumerate((-L/2, L/2)): panel(r, "wg%d" % i, gable, mat, col * (.96 + .05 * i), (x, 0, 0), Y, Z, seed + 2 + i, creases=[((-W/2, H), (W/2, H))])
        # roof: one sheet bent over the ridge
        ov, ln = .16, math.hypot(W / 2, R) + .17; p = Paper("roof", [cut(rect(-L/2 - ov, -ln, L/2 + ov, ln), .012, seed + 5)], mat, th=.05, res=.13, col=roof, seed=seed + 6, taper=.03)
        a = math.atan2(R, W / 2); d = np.abs(p.rest[:, 1]); sg = np.sign(p.rest[:, 1]); rr = .035; f = np.maximum(d - rr, 0); lift = .05 * sstep(d, ln - .3, ln) + .02 * np.sin(p.rest[:, 0] * 2.1 + sg)
        p.crease([((-9, 0), (9, 0))], .02); p.put(np.c_[p.rest[:, 0], sg * (np.minimum(d, rr) + f * math.cos(a)), H + R + .045 - f * math.sin(a) + lift]); r.add(p)
        y = -W/2 - e
        for i, x in enumerate((-L/2 + .035, L/2 - .035)): panel(r, "kn%d" % i, rect(-.045, 0, .045, H - .02), mat, trim, (x, y, 0), X, Z, seed + 10 + i, th=.025)
        n = windows; xs = [(-L/2 + L * (i + 1) / (n + 1)) for i in range(n)] if not door else [-L * .30, L * .30, L * .0][:n]
        for i, x in enumerate(xs):
            panel(r, "win%d" % i, rect(-.13, 0, .13, .32), mat, trim, (x, y, H * .36), X, Z, seed + 20 + i, th=.025)
            for a_, b_ in ((-.095, -.012), (.012, .095)): panel(r, "gl%d" % i, rect(a_, .035, b_, .285), mat, DEEP * .8, (x, y - .018, H * .36), X, Z, seed + 30 + i, th=.012)
        if door: panel(r, "door", rect(-.15, 0, .15, .56), mat, trim, (door - .001, y, 0), X, Z, seed + 40, th=.03); panel(r, "door2", rect(-.10, 0, .10, .50), mat, DEEP, (door, y - .02, 0), X, Z, seed + 41, th=.02)
        if chimney:
            for k, (o, u) in enumerate((((L * .2, -.10, H + R * .72), X), ((L * .2 + .12, 0, H + R * .72), Y), ((L * .2 - .12, 0, H + R * .72), Y))): panel(r, "ch%d" % k, rect(-.12 if k == 0 else -.10, 0, .12 if k == 0 else .10, .42), mat, mix(BONE, OCHRE, .12), o, u, Z, seed + 50 + k, th=.03)
    def pose(s, up=1.): s.rig.at(s.loc, (0, 0, s.yaw), max(up, .001)); s.rig.show(up > .001)

class Farmer:
    """A few cut-outs, seen from behind at three quarters, head tipped back at the sky."""
    def __init__(s, mat, h=1.0):
        s.rig = r = Rig("farmer"); X, Z = V3(1, 0, 0), V3(0, 0, 1); k = h; S = lambda pts, n=10: smooth(np.array(pts) * k, n)
        panel(r, "legL", S([(-.125, 0), (-.03, 0), (-.012, .22), (-.006, .42), (-.15, .42), (-.14, .2)]), mat, DEEP * .75, (0, .02, 0), X, Z, 301, th=.03, res=.05)
        panel(r, "legR", S([(.035, 0), (.135, 0), (.135, .2), (.145, .42), (-.004, .42), (.02, .22)]), mat, DEEP * .75, (0, 0, 0), X, Z, 302, th=.03, res=.05)
        panel(r, "coat", S([(-.165, .34), (0, .32), (.165, .34), (.165, .52), (.150, .68), (.075, .745), (-.075, .745), (-.150, .68), (-.160, .52)]), mat, mix(TEAL, BONE, .12), (0, -.035, 0), X, Z, 303, th=.035, res=.05, creases=[((0, 0), (0, 9))])
        panel(r, "armL", S([(-.150, .70), (-.215, .60), (-.225, .47), (-.205, .36), (-.155, .37), (-.165, .48), (-.12, .62)]), mat, mix(TEAL, BONE, .05), (0, -.07, 0), X, Z, 304, th=.03, res=.05)
        panel(r, "armR", S([(.150, .70), (.255, .60), (.285, .535), (.235, .47), (.135, .425), (.120, .465), (.205, .535), (.12, .62)]), mat, mix(TEAL, BONE, .05), (0, -.07, 0), X, Z, 305, th=.03, res=.05)
        panel(r, "head", oval(.155, .185, 26, .2) * k + (.012, .745 * k), mat, mix(BONE, OCHRE, .30), (0, -.03, 0), X, Z, 306, th=.03, res=.05)
        c, si = math.cos(-.30), math.sin(-.30); hat = S([(-.185, .0), (0, -.022), (.185, .0), (.10, .035), (.082, .115), (0, .135), (-.082, .115), (-.10, .035)]) @ np.array([[c, si], [-si, c]])
        panel(r, "hat", hat + (.035 * k, .872 * k), mat, mix(STRAW, OCHRE, .25), (0, -.062, 0), X, Z, 307, th=.03, res=.05)
        base = Paper("fbase", [tear(disc(.25, 40), .02, 9)], mat, th=.03, res=.1, col=BONE * .97, torn=.05, seed=308); base.put(np.c_[base.rest * (1, .6), np.full(base.n, .02)]); r.add(base)
    def pose(s, loc, yaw=0., up=1., rock=0.): s.rig.at(loc, (-(1 - up) * math.pi / 2, rock, yaw)); s.rig.show(up > .001)

class Buoy:
    """Shell, ring, mast, panel, antenna. Each part has its own rig so it can fold on piece by piece."""
    def __init__(s, mat, gold, dark):
        R, Zr, n, k = .56, .43, 18, 5; ph = np.linspace(-math.pi / 2 * .96, math.pi / 2 * .80, 17); V, F, uv, tone, wear = [], [], [], [], []; rng = np.random.default_rng(4)
        for g in range(n):                                              # flat gores, folded outward where they meet
            o = g * len(ph) * k; lo = np.linspace(-1, 1, k); r = R * (1 + .005 * (g % 2)) * math.cos(math.pi / n) / np.cos(lo * math.pi / n); a = (g + .5 + lo * .5 * 1.03) * 2 * math.pi / n
            for p in ph: V.append(np.c_[np.cos(a) * r * math.cos(p), np.sin(a) * r * math.cos(p), np.full(k, Zr * math.sin(p))]); uv.append(np.c_[lo * .1 + g * .9, np.full(k, p * R)]); tone.append(np.full(k, rng.uniform(.0, 1.) if p == ph[0] else tone[-1][0])); wear.append(np.abs(lo) ** 14 * .55)
            F += [(o + i * k + j, o + i * k + j + 1, o + (i + 1) * k + j + 1, o + (i + 1) * k + j) for i in range(len(ph) - 1) for j in range(k - 1)]
        s.shell = solid("shell", np.vstack(V), F, mat, DEEP, np.vstack(uv) + 3, True); tn = (.80 + .22 * np.concatenate(tone))[:, None]; at = s.shell.data.attributes
        at["col"].data.foreach_set("color", np.c_[mix(DEEP, BONE, .015) * tn, np.ones(len(tn))].astype(np.float32).ravel()); at["crease"].data.foreach_set("value", np.concatenate(wear).astype(np.float32))
        top = Zr * math.sin(ph[-1])
        s.collar = cyl("collar", .185, .055, mat, DEEP * .75, 40); s.collar.location.z = top - .005
        a = np.linspace(0, 2 * math.pi, 65); s.ring = tube("goldring", np.c_[np.cos(a) * .088, np.sin(a) * .088, np.zeros(65)], .017, gold); s.ring.location.z = top + .066
        s.mast = cyl("mast", .046, .60, mat, mix(BONE, DEEP, .10), 22); s.mast.location.z = top + .03
        s.panel = Rig("solar"); t = V3(math.cos(.0), 0, 0); u, v = V3(1, 0, 0), V3(0, .62, .785)
        panel(s.panel, "sp", rect(-.27, -.17, .27, .17), mat, BONE * .95, (0, 0, 0), u, v, 401, th=.03, res=.09); w = np.cross(u, v)
        panel(s.panel, "cells", rect(-.243, -.143, .243, .143), mat, mix(DEEP, BONE, .0) * .5, w * .024, u, v, 402, th=.014, res=.08, amp=.002)
        for i in (-1, 1): panel(s.panel, "bar", rect(-.004, -.143, .004, .143), mat, BONE * .8, w * .036 + u * i * .081, u, v, 404 + i, th=.006, res=.05, amp=0)
        panel(s.panel, "bar", rect(-.243, -.004, .243, .004), mat, BONE * .8, w * .036, u, v, 408, th=.006, res=.05, amp=0)
        s.arm = cyl("arm", .018, .16, mat, DEEP, 10); s.arm.rotation_euler = (1.25, 0, 0); s.ant = tube("antenna", [(0, 0, 0), (.003, 0, .25), (0, 0, .5)], .0085, dark); s.tip = cyl("tip", .02, .05, mat, DEEP, 12)
        s.mz = top + .03; s.root = Rig("buoy"); s.root.add(s.shell, s.collar, s.ring, s.mast, s.arm, s.ant, s.tip); s.panel.e.parent = s.root.e; s.root.kids += s.panel.kids
    def pose(s, loc, tilt=(0, 0, 0), up=1.):
        s.panel.e.matrix_local = Matrix.Translation((0, -.135, s.mz + .38)); s.arm.location = (0, -.03, s.mz + .36); s.ant.location = (0, 0, s.mz + .60); s.tip.location = (0, 0, s.mz + 1.07)
        s.root.at(loc, tilt, 1.28); s.root.show(up > .001)

def blob(discs, n=150):
    """Outline of overlapping discs, seen from the first one's centre."""
    c0 = np.array(discs[0][:2], float); a = np.linspace(0, 2 * math.pi, n, endpoint=False); D = np.c_[np.cos(a), np.sin(a)]; r = np.zeros(n)
    for x, y, R in discs:
        c = np.array([x, y]) - c0; b = D @ c; q = b * b - (c @ c - R * R); r = np.maximum(r, np.where(q > 0, b + np.sqrt(np.maximum(q, 0)), 0))
    return c0 + D * r[:, None]

class Cloud:
    def __init__(s, mat, thread, rainmat):
        s.rig = Rig("cloud"); X, Z = V3(1, 0, 0), V3(0, 0, 1)
        sets = [[(0, 0, .62), (-.75, -.12, .46), (.72, -.10, .50), (-1.22, -.25, .28), (1.22, -.24, .30), (.30, .28, .46)], [(.10, -.06, .50), (-.52, -.12, .40), (.68, -.16, .38), (-.98, -.27, .24), (1.10, -.30, .22)], [(-.22, -.14, .40), (.34, -.18, .36), (-.70, -.27, .25), (.80, -.30, .22)]]
        for i, d in enumerate(sets):
            o = blob(d); o = clip_half(o, np.array([0, -.42]), np.array([0, -1.])); p = Paper(f"cloud{i}", [tear(o, .016, 500 + i, .03)], mat, th=.045, res=.11, col=mix(BONE, DEEP, (.10, .045, .0)[i]), torn=.05, seed=510 + i)
            p.put(np.c_[p.rest[:, 0], -.20 * i + .05 * np.sin(p.rest[:, 0] * 1.7 + i), p.rest[:, 1] - .05 * i]); s.rig.add(p)
        for x in (-.72, .78): s.rig.add(tube("cth", [(x, 0, .25), (x, 0, 12)], .006, thread))
        rng = np.random.default_rng(12); s.rain = []
        for i in range(11):
            x = -1.05 + i * .21 + rng.uniform(-.04, .04); y = -.10 - .3 * rng.random(); L = rng.uniform(.75, 1.55); s.rig.add(tube("rth", [(x, y, -.40), (x, y, -.40 - L)], .0035, thread))
            for k in range(rng.integers(2, 4)):
                z = -.58 - (L - .25) * (k + rng.uniform(.1, .8)) / 3; q = np.array([(-.017, 0), (.012, -.01), (.022, .17), (-.006, .18)]); p = Paper("drop", [q], rainmat, th=.012, res=.1, col=mix(TEAL, BONE, .15 + .2 * rng.random()), seed=600 + i * 4 + k, taper=.01)
                a = rng.uniform(-.7, .7); p.place((x, y, z), (math.cos(a), math.sin(a), 0), (0, 0, 1)); s.rig.add(p); s.rain.append(p)
    def pose(s, loc, sway=0., on=True): s.rig.at(loc, (0, sway, 0)); s.rig.show(on)

class Phone:
    """A folded paper phone: frame, screen, the field as zones. The lit zone is gold paper with light behind it."""
    def __init__(s, mat, goldmat, zones, target):
        s.rig = Rig("phone"); X, Z = V3(1, 0, 0), V3(0, 0, 1); W, H = 1.95, 3.75
        def rr(w, h, r, n=8): return np.vstack([np.c_[cx + r * np.cos(a), cy + r * np.sin(a)] for cx, cy, a0 in ((w/2 - r, h - r, 0), (-w/2 + r, h - r, math.pi/2), (-w/2 + r, r, math.pi), (w/2 - r, r, 1.5 * math.pi)) for a in [np.linspace(a0, a0 + math.pi/2, n)]])
        folds = [((-9, H * .345), (9, H * .345)), ((-9, H * .675), (9, H * .675))]
        def wave(y): return .075 * np.abs(np.interp(y, [0, H * .345, H * .675, H], [0, 1, -.6, .3]))
        def lay(name, o, col, off, seed, th=.03, m=mat, cr=True, torn=0.):
            p = Paper(name, [o], m, th=th, res=.11, col=col, seed=seed, taper=.025, torn=torn)
            if cr: p.crease(folds, .022)
            p.put(np.c_[p.rest[:, 0], -off - wave(p.rest[:, 1]) + cockle(p.rest, seed, .004), p.rest[:, 1]]); s.rig.add(p); return p
        lay("ph_back", cut(rr(W, H, .24), .006, 700), DEEP * .8, 0, 701, .09); lay("ph_scr", cut(rr(W - .24, H - .30, .15) + (0, .15), .005, 702), BONE, .062, 703)
        allp = np.vstack(zones); c = (allp.min(0) + allp.max(0)) / 2; k = 1.46 / np.ptp(allp[:, 0]); s.lit = None
        for i, z in enumerate(zones):
            q = (z - c) * k; q = q + (q.mean(0) - q) * .035 + (0, H * .505)
            p = lay(f"ph_z{i}", cut(q, .004, 710 + i, .03), GOLD if i == target else mix(TEAL, BONE, [.0, .62, .42, .52, .74][i % 5]), .098 if i != target else .125, 720 + i, .028, goldmat if i == target else mat, False)
            if i == target: s.lit = p
        for i, r in enumerate((.075, .145, .215)): 
            o = disc(r, 60); lay(f"ph_r{i}", o + (0, H * .845), TEAL, .092, 730 + i, .014, mat, False) if i == 0 else None
            if i: p = Paper(f"ph_r{i}", [[disc(r, 60) + (0, H * .845), disc(r - .022, 60) + (0, H * .845)]], mat, th=.014, res=.1, col=TEAL, seed=733 + i, taper=.01); p.put(np.c_[p.rest[:, 0], np.full(p.n, -.098 - .02), p.rest[:, 1]]); s.rig.add(p)
        lay("ph_btn", cut(rr(1.0, .20, .10) + (0, H * .155), .003, 740), TEAL, .095, 741, .02, mat, False)
    def pose(s, loc, yaw, up=1.): s.rig.at(loc, (-.16 * up - (1 - up) * math.pi / 2, 0, yaw)); s.rig.show(up > .001)

class Ribbon:
    def __init__(s, name, path, w, mat, seed, col, th=.022):
        s.c = resample(smooth(np.array(path, float)[:, :2], 14, False), .05, False); zc = np.array(path, float)[:, 2]; n = len(s.c); s.L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(s.c, axis=0), axis=1))]
        s.z = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(zc)), zc); s.z = np.convolve(np.pad(s.z, 6, "edge"), np.ones(13) / 13, "valid"); s.w = w
        o = tear(rect(0, -.5 * w, s.L[-1], .5 * w), .018, seed, .04); s.p = Paper(name, [o], mat, th=th, res=.07, col=col, torn=.035, seed=seed); s.seed = seed
    def pose(s, flow=1., phase=0., wave=.03, lift=0.):
        p = s.p; u = np.clip(p.rest[:, 0], 0, s.L[-1]) * max(flow, .02); x, y, z = (np.interp(u, s.L, a) for a in (s.c[:, 0], s.c[:, 1], s.z)); e = .03
        tx, ty = np.interp(u + e, s.L, s.c[:, 0]) - np.interp(u - e, s.L, s.c[:, 0]), np.interp(u + e, s.L, s.c[:, 1]) - np.interp(u - e, s.L, s.c[:, 1]); l = np.hypot(tx, ty) + 1e-9; v = p.rest[:, 1]
        p.put(np.c_[x - ty / l * v, y + tx / l * v, z + lift + wave * np.sin(u * 5.2 - phase + s.seed + v * 2) + .10 * v * np.sin(u * 2.1 + s.seed)]); p.show(flow > .02)

# ================================================================ world
POND = np.array([2.3, -.25]); STEP, SHR = .165, .115
def pond_shape(scale, n=150, seed=3):
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); r = 1 + .055 * np.sin(2 * a + .6) + .045 * np.sin(3 * a + 2.1) + .02 * np.sin(5 * a + seed * scale * 3); return POND + np.c_[np.cos(a) * r * 3.95, np.sin(a) * r * 2.75] * scale
BUOY = V3(3.05, .10, 0)
F3 = np.array([(6.75, -2.5), (10.6, -2.8), (10.9, 1.0), (9.3, 2.2), (6.9, 1.7)]); ZSEED = np.array([(7.65, -1.45), (9.7, -1.75), (8.85, .15), (7.45, .85), (10.0, 1.0)]); TARGET = 0

FOLDS = [-14.6, -8.35, .62, 9.6, 15.5]
def folds(x):
    """Shallow facets between old creases, a degree or so each."""
    return np.interp(x, [-20, *FOLDS, 20], [.0, .075, -.03, .07, -.035, .06, 0])

class World:
    def __init__(s):
        S = bpy.context.scene; [bpy.data.objects.remove(o) for o in list(S.collection.all_objects)]
        inks = []
        for k, (x, y, em, *_) in SKY_TEXT.items():
            im, arr = load_mask(os.path.join(ASSETS, f"text_{k}.png")); inks.append(dict(key=k, image=im, arr=arr, x=x - META[k]["pad"] * em, y=HINGE + y, w=META[k]["w"] * em, h=META[k]["h"] * em))
        s.inks = inks; s.mat = paper_mat("paper"); s.thick = paper_mat("sheet", .05, .0085, .11, ink=inks); s.leaf = paper_mat("leaf", .32, .008, .16)
        s.water = vellum_mat("water", .30, bump=.007); s.wtop = vellum_mat("water_top", .30, bump=.007); s.rib = paper_mat("ribbon", .30, .010, .16); s.goldp = paper_mat("goldpaper", .1, .012, .14)
        s.gold = thread_mat("goldthread", GOLD * .95, .42); s.thread = thread_mat("thread", mix(BONE, DEEP, .45), .8); s.dark = thread_mat("antenna", DEEP * .6, .7)
        s.goldlit = paper_mat("goldlit", .1, .010, .14); nt = s.goldlit.node_tree; pr = [n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"][0]; pr.inputs["Emission Color"].default_value = (*GOLD, 1); s.glow = pr.inputs["Emission Strength"]
        s.sheet(); s.pond(); s.farm(); s.lights()
        s.cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(s.cam); S.camera = s.cam; s.cam.data.dof.use_dof = True; s.cam.data.sensor_width = 36; s.cam.data.dof.aperture_blades = 9; s.cam.data.dof.aperture_rotation = .3

    def sheet(s):
        X0, X1, Y0 = -17, 17, -13
        o = tear(rect(X0, Y0, X1, HINGE), .07, 1, .05); o[o[:, 1] > HINGE - .25, 1] = np.where(np.abs(o[o[:, 1] > HINGE - .25, 0]) < 16.8, HINGE, o[o[:, 1] > HINGE - .25, 1])
        s.ground = Paper("ground", [[o, tear(pond_shape(1.0), .03, 21, .04)]], s.thick, th=.07, res=.20, col=BONE, torn=.10, seed=11, uv=(0, 0), taper=.05)
        g = s.ground; z = cockle(g.rest, 4, .045, 4.) * sstep(HINGE - g.rest[:, 1], 0, 1.5) + folds(g.rest[:, 0]) * .6
        s.ground_z = z; g.crease([((-20, HINGE - .02), (20, HINGE - .02)), ((-20, -5.4), (20, -5.4))] + [((x, -20), (x, 20)) for x in FOLDS], .03); g.put(np.c_[g.rest, z])
        # the sky half: fine grid where type is pressed
        def lines(lo, hi, zones, fine, coarse):
            z_ = [(a, b) for a, b in zones]; v = [lo]
            while v[-1] < hi: v.append(v[-1] + (fine if any(a <= v[-1] <= b for a, b in z_) else min(coarse, min([a - v[-1] for a, b in z_ if a > v[-1]] + [9]) + 1e-4)))
            return np.array(v)
        xs = lines(X0, X1, [(i["x"], i["x"] + i["w"]) for i in s.inks], s.fine, .16); hs = lines(0, 13.5, [(min(i["y"] for i in s.inks) - HINGE, max(i["y"] + i["h"] for i in s.inks) - HINGE)], s.fine, .16)
        X, H = np.meshgrid(xs, hs); s.sx, s.sh = X, H; ny, nx = X.shape; ed = np.minimum(np.minimum(X - X0, X1 - X), 13.5 - H)
        s.bev = []
        for i in s.inks:
            a = i["arr"]; px = a.shape[1] / i["w"]; b = _sepblur(a, .011 * px); u, v = (X - i["x"]) / i["w"] * a.shape[1] - .5, (H + HINGE - i["y"]) / i["h"] * a.shape[0] - .5
            ok = (u > 0) & (v > 0) & (u < a.shape[1] - 2) & (v < a.shape[0] - 2); ui, vi = np.where(ok, u, 0).astype(int), np.where(ok, v, 0).astype(int); fu, fv = u - ui, v - vi
            s.bev.append(np.where(ok, (b[vi, ui] * (1 - fu) + b[vi, ui + 1] * fu) * (1 - fv) + (b[vi + 1, ui] * (1 - fu) + b[vi + 1, ui + 1] * fu) * fv, 0))
        n = nx * ny; idx = np.arange(n).reshape(ny, nx); F = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4); me = bpy.data.meshes.new("sky")
        me.vertices.add(n); me.loops.add(F.size); me.polygons.add(len(F)); me.loops.foreach_set("vertex_index", F.astype(np.int32).ravel()); me.polygons.foreach_set("loop_start", np.arange(len(F), dtype=np.int32) * 4); me.update(calc_edges=True)
        cr = np.maximum(np.exp(-((H - 7.4) / .025) ** 2), np.exp(-(np.min([np.abs(X - x) for x in FOLDS], 0) / .025) ** 2))
        for nm, typ, key, val in (("puv", "FLOAT_VECTOR", "vector", np.stack([X, H + HINGE, 0 * X], -1)), ("col", "FLOAT_COLOR", "color", np.tile((*BONE, 1), (n, 1))), ("edge", "FLOAT", "value", ed / .1), ("crease", "FLOAT", "value", cr)): me.attributes.new(nm, typ, "POINT").data.foreach_set(key, np.asarray(val, np.float32).ravel())
        me.materials.append(s.thick); s.sky = me; bpy.context.scene.collection.objects.link(bpy.data.objects.new("sky", me))
        s.skyz = cockle(np.c_[X.ravel(), H.ravel()], 6, .06, 5.).reshape(ny, nx) * sstep(H, .4, 2.5) + folds(X)
        t = Paper("table", [rect(-60, -40, 60, 50)], s.mat, th=.02, res=6, col=mix(BONE, DEEP, .10) * .8, seed=2); t.put(np.c_[t.rest, np.full(t.n, -1.35)])

    def pose_sky(s, fold, press):
        """fold 0 = flat on the table, 1 = standing sky; press = {text key: 0..1}"""
        a = fold * math.radians(97); d = -s.skyz.copy()
        for i, b in zip(s.inks, s.bev):
            p = press.get(i["key"], 0)
            if p: d = d + .034 * p * b
        r = .10; h = s.sh; arc = np.minimum(h / max(r * a, 1e-6), 1) * a if a > 1e-4 else h * 0; ra = r if a > 1e-4 else 0; rest_ = np.maximum(h - r * a, 0) if a > 1e-4 else h
        y = HINGE + ra * np.sin(arc) + rest_ * math.cos(a); z = ra * (1 - np.cos(arc)) + rest_ * math.sin(a); ny, nz = np.sin(arc), -np.cos(arc)         # the way type is pressed
        s.sky.vertices.foreach_set("co", np.stack([s.sx, y + ny * d, z + nz * d], -1).astype(np.float32).ravel()); s.sky.update()
        for i in s.inks: s.thick.node_tree.nodes["press_" + i["key"]].outputs[0].default_value = float(press.get(i["key"], 0))

    def pond(s):
        s.steps = []
        for j in range(1, 6):
            o = pond_shape(1 - SHR * j + SHR + .10); i = tear(pond_shape(1 - SHR * j), .035, 40 + j, .04); parts = [[tear(o, .01, 50 + j), i]] if j < 5 else [[o]]
            p = Paper(f"step{j}", parts, s.mat, th=.055, res=.22, col=mix(BONE, STRAW * .85, .05 + .06 * j), torn=.09, seed=60 + j); p.put(np.c_[p.rest, -STEP * j - .035 + cockle(p.rest, 60 + j, .012, 1.8)]); s.steps.append(p)
        s.layers = []
        for i in range(5):
            o = tear(pond_shape(1.0, seed=5 + i), .03, 80 + i, .04); s.layers.append(Paper(f"water{i}", [o], s.wtop if i == 4 else s.water, th=.016, res=.10, col=mix(TEAL, BONE, .30 - .06 * i), torn=.085, seed=90 + i))
        s.rings = []
        for k in range(3):
            n = 220; a = np.linspace(0, 2 * math.pi, n, endpoint=False); w = .5
            s.rings.append(Paper(f"ring{k}", [[np.c_[np.cos(a), np.sin(a)] * (1 + w / 2), np.c_[np.cos(a), np.sin(a)] * (1 - w / 2)]], s.mat, th=.014, res=.22, col=mix(TEAL, BONE, .80), torn=.0, seed=110 + k, taper=.03))
    def pose_pond(s, level, t, rings):
        """level 0..5 sheets of water; rings = list of (radius, strength)"""
        s.wz = 0
        for i, p in enumerate(s.layers):
            q = min(i + 1, level); depth = 5 - q; sc = (1 - SHR * depth - .012) * (1 - .115 * max(0, i + 1 - level)); P = POND + (p.rest - POND) * sc
            z = -STEP * depth - .075 + .030 * max(0, i + 1 - level); top = i == 4
            r = np.hypot(*(P - BUOY[:2]).T); w = .010 * np.sin(P @ (2.1, 3.3) + t * 1.3 + i) + .008 * np.sin(P @ (-3.9, 1.7) - t * 1.1 + 2 * i)
            if i >= 2:
                for R, A in rings: w = w + A * .040 * np.exp(-((r - R) / .13) ** 2) - A * .020 * np.exp(-((r - R - .24) / .14) ** 2)
            p.put(np.c_[P, z + w * (1 if top else .7)])
            if top: s.wz = z
        for k, p in enumerate(s.rings):
            if k >= len(rings) or rings[k][1] < .02: p.show(False); continue
            R, A = rings[k]; a = np.arctan2(p.rest[:, 1], p.rest[:, 0]); side = (np.hypot(*p.rest.T) - 1) / .25; dip = 0
            if k == 1:                                                        # the two notches in the icon's middle ring
                for c0 in (math.radians(137), math.radians(-43)): dd = (a - c0 + math.pi) % (2 * math.pi) - math.pi; dip = dip + .16 * np.exp(-(dd / .17) ** 4)
            r = R * (1 - dip) + side * .021; p.show().put(np.c_[BUOY[0] + r * np.cos(a), BUOY[1] + r * np.sin(a), s.wz + .058 * A + .012 + .006 * np.sin(a * 5 + k)])

    def farm(s):
        m = s.mat
        s.house = House((-3.55, 3.55, 0), 2.25, 1.15, .92, .62, m, REDOCHRE, DEEP * .9, .20, 200, 2, True, .001)
        s.trees = [Tree(x, y, h, k, m, 130 + i, c) for i, (x, y, h, k, c) in enumerate([(-5.55, 4.25, 1.75, "gran", DEEP), (-6.15, 4.5, 1.30, "lov", TEAL), (-1.80, 4.35, 1.55, "lov", TEAL), (-1.28, 4.6, 1.15, "gran", DEEP), (7.35, 4.45, 1.55, "gran", DEEP), (7.95, 4.6, 1.15, "lov", mix(TEAL, BONE, .1)), (14.0, 4.5, 1.35, "lov", TEAL), (14.8, 4.2, 2.0, "gran", TEAL), (-12.6, 4.3, 1.9, "gran", DEEP), (-13.3, 4.5, 1.4, "lov", TEAL)])]
        f1 = smooth([(-10.6, -2.6), (-6.6, -3.35), (-3.2, -2.9), (-2.75, -1.0), (-3.6, .75), (-7.0, 1.25), (-10.6, .95)], 12)
        s.f1 = Field("f1", f1, 1.32, m, 5, 26, STRAW, OCHRE * .40, corners=[((-4.3, -1.9), (.80, -.60), .75, 1.), ((-4.1, .0), (.62, .78), .70, 1.), ((-8.6, .55), (-.3, .95), .8, .8)])
        s.f2 = Field("f2", smooth([(-13.8, -1.8), (-11.3, -2.2), (-11.2, 1.2), (-13.6, 1.8)], 12), .1, m, 8, 9, STRAW, OCHRE * .55)
        s.f1s = Blades("stub1", np.c_[s.f1.ridges(.62, 3), np.full(len(s.f1.ridges(.62, 3)), .13)], s.leaf, h=.50, w=.05, leaves=3, seed=5, col=STRAW)
        cells = []
        for i in range(5):
            c = resample(F3, .05)
            for j in range(5):
                if j != i: d = ZSEED[j] - ZSEED[i]; L = np.linalg.norm(d); c = clip_half(c, (ZSEED[i] + ZSEED[j]) / 2 - d / L * .045, d / L)
            cells.append(resample(c, .05))
        s.zones = cells; s.f3 = Field("f3", F3, 1.25, m, 21, 0, BONE, mix(BONE, STRAW * .6, .5), per=.36, amp=.07, zones=cells, corners=[((10.2, -2.2), (.7, -.7), .6, .7)])
        g = [s.f3.ridges(.21, 40 + i, cells[i]) for i in range(5)]; s.crop = [Blades(f"crop{i}", np.c_[p, np.full(len(p), .15)], s.leaf, h=.44 if i == TARGET else .34, w=.15, leaves=4, seed=50 + i, col=mix(TEAL, BONE, .24)) for i, p in enumerate(g)]; s.croproots = g
        s.sun = Rig("sun"); 
        for i, (r, c, y, tr) in enumerate(((.60, mix(GOLD, BONE, .5), 0, .06), (.50, np.minimum(GOLD * 1.12, 1), -.05, .04))):
            p = Paper(f"sun{i}", [tear(disc(r, 120), .010 + .008 * (1 - i), 140 + i)], s.goldp, th=.04, res=.08, col=c, torn=tr, seed=141 + i); p.put(np.c_[p.rest[:, 0], y + .05 * (p.rest ** 2).sum(1), p.rest[:, 1]]); s.sun.add(p)
        s.sun.add(tube("sunthread", [(0, .01, .55), (0, .01, 14)], .011, s.thread))
        s.farmer = Farmer(m, .88); s.buoy = Buoy(m, s.gold, s.dark); s.cloud = Cloud(m, s.thread, m); s.phone = Phone(m, s.goldlit, cells, TARGET)
        s.reeds = [Blades(f"reed{i}", np.array(q, float), s.leaf, h=h, w=.10, leaves=3, seed=70 + i, rows=9, col=c) for i, (q, h, c) in enumerate([([(5.05, -4.3, 0), (5.35, -4.55, 0), (5.5, -4.1, 0), (4.85, -4.7, 0)], 1.75, mix(TEAL, BONE, .10)), ([(1.25, -4.6, 0), (1.45, -4.9, 0)], 1.35, mix(TEAL, BONE, .22))])]
        s.sensors = []
        for i, (x, y) in enumerate(((7.25, .95), (9.1, .45), (7.5, -1.0))):
            r = Rig(f"sensor{i}"); X, Z = V3(1, 0, 0), V3(0, 0, 1); panel(r, "stake", np.array([(-.032, -.25), (0, -.36), (.032, -.25), (.036, .42), (-.036, .42)]), m, mix(TEAL, BONE, .30), (0, 0, 0), X, Z, 800 + i, th=.03, res=.08); panel(r, "cap", rect(-.095, .36, .095, .60), m, DEEP, (0, -.03, 0), X, Z, 810 + i, th=.045, res=.08, creases=[((-9, .50), (9, .50))])
            r.add(tube("sant", [(.055, -.03, .58), (.058, -.03, .85)], .006, s.dark)); s.sensors.append((r, (x, y, .16), .25 * (i - 1)))
        top = V3(0, 0, 0); s.gt = [tube(f"gold{i}", np.zeros((60, 3)), .0125, s.gold) for i in range(3)]
        tz = s.zones[TARGET]; al = np.array([math.cos(s.f3.ang), math.sin(s.f3.ang)]); ac = np.array([-al[1], al[0]])
        s.rib_main = [Ribbon("rib0", [(4.4, -1.2, -.42), (5.1, -1.75, -.05), (5.75, -2.05, .16), (6.45, -1.75, .20), (7.0, -1.45, .26), (7.55, -1.45, .27)], .52, s.rib, 900, TEAL), Ribbon("rib1", [(4.5, -1.05, -.40), (5.2, -1.6, .00), (5.85, -1.88, .22), (6.5, -1.6, .27), (7.05, -1.32, .33), (7.45, -1.30, .33)], .30, s.rib, 901, mix(TEAL, BONE, .28))]
        s.rib_arm = []; c = tz.mean(0)
        for i, k in enumerate((-2, -1, 0, 1)):
            base = (round(c @ ac / s.f3.per) + k + .75) * s.f3.per * ac
            for sg in (1, -1):
                p0 = base + (c @ al) * al; pts = [p0 + al * sg * d for d in np.linspace(0, 1.6, 40)]; pts = [q for q in pts if inside(q[None], [tz])[0]]
                if len(pts) > 6: pts = np.array(pts)[::5]; s.rib_arm.append(Ribbon(f"arm{i}{sg}", np.c_[pts, np.full(len(pts), .115)], .13, s.rib, 910 + i * 2 + sg, mix(TEAL, BONE, .15)))

    def lights(s):
        S = bpy.context.scene; W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; bg = W.node_tree.nodes.get("Background") or W.node_tree.nodes.new("ShaderNodeBackground"); s.bg = bg
        bg.inputs[0].default_value = (.86, .93, 1.0, 1); bg.inputs[1].default_value = .20
        L = bpy.data.lights.new("window", "SUN"); s.key = bpy.data.objects.new("window", L); S.collection.objects.link(s.key); L.angle = math.radians(5.0); L.color = (1., .955, .885); L.energy = 6.0
        F = bpy.data.lights.new("bounce", "AREA"); s.fill = bpy.data.objects.new("bounce", F); S.collection.objects.link(s.fill); F.shape = "RECTANGLE"; F.size = 16; F.size_y = 9; F.energy = 120; F.color = (.90, .96, 1.); s.fill.location = (13, -17, 13); s.fill.rotation_euler = (Vector((2, 2, 1)) - s.fill.location).to_track_quat("-Z", "Y").to_euler()
        # the window: panes and glazing bars far off, so they only breathe across the paper
        bars = [rect(-26, 9.6, 26, 28), rect(-26, -.35, 26, .30)] + [rect(x - .38, -26, x + .38, 26) for x in (-20.5, -13.6, -6.7, .2, 7.1, 14.0, 20.9)]
        s.win = Rig("windowframe")
        for i, b in enumerate(bars): q = Paper("bar", [b], s.dark, th=.02, res=9, seed=i); q.ob.visible_camera = False; q.ob.visible_diffuse = False; s.win.add(q)
    def light_dir(s, az, el):
        """az: degrees from +x towards +y that the light travels; el: height above the table"""
        a, e = math.radians(az), math.radians(el); d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), -math.sin(e))); q = d.to_track_quat("-Z", "Y"); s.key.rotation_euler = q.to_euler(); s.win.e.matrix_world = Matrix.Translation(Vector((0, 3.2, 1.6)) - d * 24) @ q.to_matrix().to_4x4()

    # ------------------------------------------------------------ time
    CAM = [  # t, position, target, lens, focus point, aperture diameter
        (0.0, (-2.0, -9.5, 15.0), (-1.0, .6, 0), 42, (-1, .6, 0), .16),
        (3.0, (-2.2, -15.5, 7.6), (-1.6, 1.0, .9), 42, (-2, 1, 0), .16),
        (5.6, (-5.0, -12.4, 5.0), (-4.7, 1.6, 1.85), 40, (-4, 2.4, 1), .26),
        (8.6, (-4.35, -11.6, 4.45), (-4.2, 1.6, 2.05), 40, (-3, 3.1, 1), .20),
        (10.8, (-3.2, -11.0, 3.9), (-2.7, 1.6, 1.9), 40, (-1, 2.6, 1), .26),
        (13.4, (2.6, -8.7, 2.3), (2.9, 1.0, 1.25), 37, (2.7, .9, .5), .20),
        (16.6, (3.35, -8.3, 2.2), (3.45, 1.0, 1.28), 37, (2.75, 2.1, .5), .095),
        (18.8, (4.2, -9.0, 2.8), (4.6, 1.0, 1.4), 37, (3.5, 1.2, .5), .20),
        (21.4, (8.0, -11.4, 4.9), (8.2, 1.0, 1.75), 38, (8.5, 1.6, .5), .24),
        (24.4, (8.25, -11.4, 5.0), (8.3, 1.0, 1.75), 38, (8.6, 2.2, .8), .15),
        (27.0, (0.5, -21.0, 11.5), (0, 1.0, .8), 40, (0, 0, 0), .14),
        (30.0, (0, 1.0, 19.0), (0, 1.6, 0), 40, (0, 1.6, 0), .10)]
    def camera(s, t):
        K = s.CAM; T = np.array([k[0] for k in K], float); A = np.array([np.r_[k[1], k[2], k[3], k[4], k[5]] for k in K], float); i = int(np.clip(np.searchsorted(T, t, "right") - 1, 0, len(T) - 2)); h = T[i + 1] - T[i]; u = np.clip((t - T[i]) / h, 0, 1)
        def slope(j):
            if j in (0, len(T) - 1): return A[j] * 0
            a, b = (A[j] - A[j - 1]) / (T[j] - T[j - 1]), (A[j + 1] - A[j]) / (T[j + 1] - T[j]); return np.where(a * b > 0, 2 * a * b / np.where(a + b == 0, 1, a + b), 0)       # monotone: never overshoots
        m0, m1 = slope(i) * h, slope(i + 1) * h; v = (2*u**3-3*u*u+1)*A[i] + (u**3-2*u*u+u)*m0 + (-2*u**3+3*u*u)*A[i+1] + (u**3-u*u)*m1
        c = s.cam; d = Vector(v[3:6]) - Vector(v[:3]); c.location = v[:3]; c.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); c.data.lens = v[6]; fwd = d.normalized(); c.data.dof.focus_distance = (Vector(v[7:10]) - Vector(v[:3])).dot(fwd); c.data.dof.aperture_fstop = v[6] / 1000 / v[10]

    def pose(s, frame):
        """Paper moves on twos, the camera on ones."""
        tc = (frame - 1) / FPS; t = ((frame - 1) // 2) * 2 / FPS; s.camera(tc)
        press = {k: ease(t, i, i + .55) * (1 - ease(t, o - .35, o)) for k, (_, _, _, i, o) in SKY_TEXT.items()}
        s.pose_sky(ease(t, .8, 2.4) * (1 - ease(t, 27, 28.6)), press)
        s.light_dir(lerp(24, 30, ease(t, 0, 12)), lerp(24, 33, ease(t, 0, 9)))
        dry = ease(t, 4.2, 8.2); crack = ease(t, 5.0, 8.4); level = 5 - 2.75 * ease(t, 4.5, 10.2)
        rng = np.random.default_rng(1)
        def c1(p, f): 
            k = p.part; base = mix(STRAW, OCHRE, clamp01(.26 + .34 * f.tint[k] + .16 * f.r ** 3))
            return mix(np.tile(mix(TEAL, BONE, .38), (p.n, 1)), base, np.full(p.n, dry))
        s.f1.pose(crack, dry, c1); s.f2.pose(crack * .8, dry, c1); s.f1s.put(1., .4 + .9 * dry); s.f1s.colour(mix(TEAL, mix(STRAW, OCHRE, .2), dry))
        age = t - 14.4; rings = [(min(1.02 + .40 * k + .05 * math.sin(age + k), .80 + .5 * age - .28 * (2 - k)), ease(age, .15 * (2 - k), .8 + .3 * k)) for k in range(3)] if age > 0 else []; s.pose_pond(level, t, rings)
        s.house.pose(ease(t, 1.4, 2.6)); [tr.pose(ease(t, 1.6 + .08 * i, 2.5 + .08 * i)) for i, tr in enumerate(s.trees)]
        s.farmer.pose((-1.85, 1.45, .0), -.12, ease(t, 3.2, 4.2), .02 * math.sin(t * 1.4)); s.sun.at((.55, 3.1, lerp(1.2, 4.75, ease(t, 3, 9.5))), (0, 0, -.42 + .06 * math.sin(t * .9))); s.sun.show(t < 13)
        s.buoy.pose((BUOY[0], BUOY[1], s.wz + .27), (.03 * math.sin(t * 1.7), .035 * math.sin(t * 1.3 + 1), .35), 1. if t > 12.8 else 0.)
        cx = lerp(lerp(13.5, 7.75, ease(t, 14.5, 17)), 11.7, ease(t, 19, 21.5)); s.cloud.pose((cx, 3.0, lerp(3.30, 4.75, ease(t, 19, 21.5))), .015 * math.sin(t), t > 14)
        for i, (r, loc, yaw) in enumerate(s.sensors): d = settle(t, 15 + .3 * i, 15.7 + .3 * i, .03); r.at((loc[0], loc[1], loc[2] + 2.5 * (1 - d)), (0, .04 * (i - 1), yaw)); r.show(t > 15 + .3 * i)
        [r.put(ease(t, 11.5, 12.8) * (1 - ease(t, 18.6, 19.8)), .55 + .05 * math.sin(t * 1.5), .4) for r in s.reeds]
        flow = ease(t, 22.2, 23.8); green = [ease(t, 23.2 + (0 if i == TARGET else 1.6 + .25 * i), 24.6 + (0 if i == TARGET else 1.6 + .25 * i)) for i in range(5)]
        def c3(p, f): 
            g = np.array(green)[p.part]; return mix(mix(BONE, STRAW * .8, .20 + .05 * f.tint[p.part]), np.tile(mix(TEAL, BONE, .30), (p.n, 1)), g * .85)
        s.f3.pose(.35, .8, c3)
        for i, b in enumerate(s.crop): d = np.linalg.norm(s.croproots[i] - V3(6.8, -1.5), axis=1); b.put(clamp01(green[i] * 1.6 - .16 * d) if i == TARGET else green[i], .95 - .25 * green[i], .55); b.ob.hide_render = bool(green[i] < .02)
        [r.pose(flow, t * 5) for r in s.rib_main]; [r.pose(ease(t, 23.2, 24.3), t * 4, .008) for r in s.rib_arm]
        yawp = -.26; pl = V3(12.35, .35, .0); s.phone.pose(pl, yawp, settle(t, 20.2, 21.6)); s.glow.default_value = .55 * ease(t, 21.8, 22.4)
        hub = np.array(s.phone.rig.e.matrix_world @ Vector((0, -.02, 3.76))); src = [BUOY + V3(0, 0, 1.55), V3(9.1, .42, 1.0), V3(cx - .4, 2.9, 4.6)]
        for i, (o, a) in enumerate(zip(s.gt, src)):
            g = ease(t, 19.2 + .2 * i, 21.6); u = np.linspace(0, 1, 60)[:, None] * max(g, .01); P = a + (hub - a) * u; P[:, 2] += [1.0, .55, -.25][i] * np.sin(u[:, 0] * math.pi); tube_set(o, P); o.hide_render = bool(g < .01)

def _sepblur(a, s):
    r = int(3 * s) + 1; k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    for ax in (0, 1):
        m = a.shape[ax]; n = 1 << int(math.ceil(math.log2(m + 2 * r))); K = np.fft.rfft(k, n).reshape((-1, 1) if ax == 0 else (1, -1))
        a = np.take(np.fft.irfft(np.fft.rfft(a, n, ax) * K, n, ax), np.arange(r, r + m), ax)
    return a

def setup(res, samples, device, scale=1.):
    S = bpy.context.scene; S.render.engine = "CYCLES"; c = S.cycles; S.render.resolution_x, S.render.resolution_y = res; S.render.resolution_percentage = 100; S.render.fps = FPS
    c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .015; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_prefilter = "ACCURATE"; c.max_bounces = 7; c.diffuse_bounces = 4; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 14; c.sample_clamp_indirect = 6; c.caustics_reflective = c.caustics_refractive = False; c.seed = 0
    S.view_settings.view_transform = "Khronos PBR Neutral"; S.view_settings.look = "None"; S.view_settings.exposure = 0; S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_depth = "16"; S.render.image_settings.compression = 15; S.render.use_persistent_data = False
    if device == "GPU":
        P = bpy.context.preferences.addons["cycles"].preferences
        for k in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
            try: P.compute_device_type = k; P.get_devices()
            except Exception: continue
            if any(d.type == k for d in P.devices): [setattr(d, "use", d.type == k) for d in P.devices]; c.device = "GPU"; print("GPU:", k); return
        print("No GPU found, using CPU")
    c.device = "CPU"

def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser(); p.add_argument("--t", type=float, nargs="*"); p.add_argument("--frames"); p.add_argument("--out", default=os.path.join(HERE, "out", "")); p.add_argument("--res", default="1920x1080"); p.add_argument("--samples", type=int, default=256); p.add_argument("--device", default="GPU"); p.add_argument("--fine", type=float, default=.0125); p.add_argument("--cam", help="override camera: x,y,z,tx,ty,tz,lens")
    p.add_argument("--crop", help="x0,x1,y0,y1 as fractions, y from the bottom"); a = p.parse_args(argv); World.fine = a.fine; t0 = time.time(); w = World(); print("built in %.1f s" % (time.time() - t0)); setup([int(v) for v in a.res.split("x")], a.samples, a.device); S = bpy.context.scene
    if a.crop: r = S.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = [float(v) for v in a.crop.split(",")]
    if a.t: fr = [int(round(t * FPS)) + 1 for t in a.t]
    else: b, *e = (a.frames or "1-720").split("-"); fr = range(int(b), int(e[0] if e else b) + 1)
    os.makedirs(os.path.dirname(os.path.abspath(a.out + "x")), exist_ok=True)
    for f in fr:
        path = a.out if a.out.endswith(".png") else os.path.join(a.out, f"f{f:04d}.png")
        if a.frames and os.path.exists(path): continue                    # lets an interrupted render continue
        t1 = time.time(); w.pose(f)
        if a.cam: v = [float(x) for x in a.cam.split(",")]; w.cam.location = v[:3]; d = Vector(v[3:6]) - Vector(v[:3]); w.cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); w.cam.data.lens = v[6]; w.cam.data.dof.focus_distance = d.length
        S.frame_set(f); S.render.filepath = path; t2 = time.time(); bpy.ops.render.render(write_still=True); print("frame %d  pose %.1f s  render %.1f s" % (f, t2 - t1, time.time() - t2), flush=True)

if __name__ == "__main__": main()
