"""Takes the painted pictures apart into the pieces that move in the film, each kept in cache/film-<job>.npz:
    python _film/loose.py [job ...]"""
import os, sys, time, subprocess
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); CACHE = os.path.join(HERE, "cache")
def path(n): return os.path.join(CACHE, "film-%s.npz" % n)
def keep(n, **S):
    import numpy as np
    from live import cut
    D = {}
    for k, c in S.items(): a, x, y = cut(getattr(c, "c", c)); D[k] = a; D[k + "@"] = np.array([x, y])
    np.savez(path(n), **D)
def lifted(fn, **names):
    """Paint fn() with some of its things on sheets of their own. names: thing = how many sheets (0 = leave it out). -> rest, {thing: [sheets]}"""
    from scenery import ROUTE, sheet
    G = {k: [sheet() for _ in range(n)] for k, n in names.items()}; ROUTE.clear(); ROUTE.update({k: None if not v else v[0] if len(v) == 1 else list(v) for k, v in G.items()}); S = fn(); ROUTE.clear(); return S, G

# the farmer in the drought: how the head is bent, how far the cup is tipped, the eye
KNEEL = [(-13, -52, "down"), (-13, -72, "down"), (-13, -92, "down"), (-13, -108, "down"), (-9, -107, "down"), (-5, -104, "down"), (-1, -100, "open"), (2, -97, "open")]
def torkan(which=(3, 0, 1, 2)):
    from parts import dry_people; from brush import Sheet, Tape
    tape = Sheet.tape = Tape(); D = {}
    for n, i in enumerate(which):
        S, G = lifted(lambda: dry_people(False, nod=KNEEL[i][0], cup=KNEEL[i][1], eye=KNEEL[i][2]), farmer_kneeling=1, dog_sitting=1, seedling=1); tape.again(); D["farmer%d" % i] = G["farmer_kneeling"][0]
        if n == 0: D.update(rest=S, dog=G["dog_sitting"][0], plant=G["seedling"][0])
    Sheet.tape = None; return D
def torkan2(): D = torkan((3, 4, 5, 6, 7)); return {k: v for k, v in D.items() if k[-1] in "4567"}
def small():
    """A drop and a birch leaf to let fall."""
    import numpy as np, cv2; from scenery import sheet, drop, at, hexc, PAD
    A, B = sheet(3), sheet(4); drop(A, 960, 540, 30); r = B.rng; t = np.linspace(0, 1, 40); w = 40 * np.sin(np.pi * t ** .72) ** .9 * (1 + .10 * (np.arange(40) % 4 == 0)); e = np.r_[np.column_stack([890 + 140 * t, 540 - w - 7 * np.sin(np.pi * t)]), np.column_stack([890 + 140 * t, 540 + w * .92 - 7 * np.sin(np.pi * t)])[::-1]]      # a birch leaf: broad at the stalk, pointed, with a toothed edge
    m = np.zeros((B.h, B.w), np.float32); cv2.fillPoly(m, [np.round(at(e) * 16).astype(np.int32)], 1., cv2.LINE_AA, 4); mid = np.zeros_like(m); cv2.fillPoly(mid, [np.round(at(np.r_[np.column_stack([890 + 140 * t, 540 - w - 7 * np.sin(np.pi * t)]), np.column_stack([890 + 140 * t, 540 - 7 * np.sin(np.pi * t)])[::-1]]) * 16).astype(np.int32)], 1., cv2.LINE_AA, 4); B.fill(m, hexc("#B98A2C")); B.fill(mid * m, hexc("#E9C35A"))
    B.ink(at(np.r_[e, e[:1]]), 3.2, hexc("#4A3917"), .9, .3); B.ink(at([(862, 548), (890, 541), (960, 533), (1026, 539)]), 5, hexc("#4A3917"), .95, .4); [B.ink(at([(x, 535), (x + 22, 535 + s * h)]), 2.4, hexc("#6B5222"), .7, .4) for x, h in ((912, 26), (938, 30), (964, 25), (990, 15)) for s in (-1, 1)]; return dict(drop=A, leaf=B)
HANDS = [dict(var=0, much=0, when=0), dict(var=1, much=0, when=0), dict(much=1, when=0), dict(much=2, when=0), dict(much=3, when=0), dict()]
def hand(i): from parts import app_hand; return {"s%d" % i: app_hand(**HANDS[i])}
TAPS = {"t00": ("00", 0), "t15": ("15", 0), "t65": ("65", 0), "p65": ("65", 1), "p99": ("99", 1), "p35": ("", 1)}
def tap(k): from parts import app_hand; f, p = TAPS[k]; return {k: app_hand(os.path.join(CACHE, "hand%s.exr" % f), press=p)}
def app(): from parts import app_far; S, G = lifted(app_far, smoke=1); return dict(far=S, smoke=G["smoke"][0])
def pond():
    from shots import pond_farm, pond_jetty, pond_water, POND, Z, np, wl, jet, JET, PAD, ppm, sm; from pond import p_
    S, G = lifted(pond_farm, smoke=1, birds=0); J, K = lifted(pond_jetty, dog_sitting=1, farmer_seated=1); f = K["farmer_seated"][0].c; z = 10.6; k = ppm(z); x = jet(JET["x1"] - .10, z)[0]; w = int(wl(z) + PAD); f[w:, int(x + .25 * k + PAD):int(x + 1. * k + PAD)] *= (1 - sm(np.arange(f.shape[0] - w), 0, 5))[:, None, None]
    L = lambda n: np.load(p_(n + ".npy")).astype(np.float32); wat = pond_water([(L("far"), Z["far"]), (L("farm"), Z["farm"]), (L("oak"), Z["bank"]), (L("reeds"), Z["bank"]), (L("jetty"), Z["jetty"])]); return dict(farm=S, smoke=G["smoke"][0], jetty=J, dog=K["dog_sitting"][0], farmer=f, water=wat)
def buoy(i):
    import cv2; from pond import p_, SUN, EYE; from figure import paint_figure; from scenery import W, H, PAD
    return {"b%d" % i: cv2.copyMakeBorder(cv2.resize(paint_figure(p_("buoy%s.exr" % (i or "")), SUN, EYE, 3600, 430, (3840, 2160), ink=4.6, water=0.), (W, H), interpolation=cv2.INTER_AREA), PAD, PAD, PAD, PAD, cv2.BORDER_CONSTANT)}
def sensor(): from parts import sens_far, sens_life; S, G = lifted(sens_far, smoke=1); T, K = lifted(sens_life, dog_sniff=1); return dict(far=S, smoke=G["smoke"][0], life=T, dog=K["dog_sniff"][0])
def groda():
    import numpy as np, parts
    S, G = lifted(parts.gro_far, smoke=1, cloud=1, rain=0); paths = []; r0 = parts.root
    def spy(S, x, y, a, L, w, col, depth=0, r=None): P = r0(S, x, y, a, L, w, col, depth, r); depth == 0 and w > 8 and paths.append(P); return P
    parts.root = spy; parts.gro_plant(); parts.root = r0; np.save(os.path.join(CACHE, "film-roots.npy"), np.array(paths)); return dict(far=S, smoke=G["smoke"][0], cloud=G["cloud"][0])
def veckan(): from parts import vk_far; S, G = lifted(vk_far, smoke=1, cloud=1); return dict(far=S, smoke=G["smoke"][0], cloud=G["cloud"][0])
def soils(which):
    from parts import vk_soil, vk_y
    return dict(wet=vk_soil(lambda x: vk_y(x) + 16, 1)) if which == "wet" else dict(dry=vk_soil(lambda x: 0 * x + 4000., 0), whole=vk_soil(lambda x: 0 * x + 4000., 0, 0.))
def thirst():
    """The crop of the coming days in six stages, from fresh to hanging, with the same brushwork."""
    from parts import vk_life; from brush import Sheet, Tape
    tape = Sheet.tape = Tape(); D = {}
    for q in (5, 0, 1, 2, 3, 4):
        S, G = lifted(lambda: vk_life(q / 5), beet=9, rain=0, drops=0); tape.again()
        for i, b in enumerate(G["beet"]):
            if q == 5 or i > 3: D["b%d-%d" % (i, q)] = b
        if q == 5: D["rest"] = S
    Sheet.tape = None; return D
def slutet():
    from parts import end_farm
    S, G = lifted(end_farm, smoke=1, birds=0, farmer_bench=1, end_buoy=1); return dict(farm=S, smoke=G["smoke"][0], bench=G["farmer_bench"][0], buoy=G["end_buoy"][0])
def text(part, v):
    import numpy as np; from live import words; from parts import PARTS, CREAM
    W_ = [("Bojen vet\nhur mycket vatten\ndu har.", 150, 660, 134, CREAM)] if part == "pond" else PARTS[part].words[v]; D = {}
    for i, w in enumerate(W_): D["n%d" % i] = np.array(0); D.update({"%s%d" % (k, i): a for k, a in zip("citxy", words(*w))})
    np.savez(path("text-%s-%d" % (part, v)), **D)
JOBS = {"torkan": (torkan,), "torkan2": (torkan2,), "small": (small,), "app": (app,), "pond": (pond,), "sensor": (sensor,), "groda": (groda,), "veckan": (veckan,), "wet": (soils, "wet"), "dry": (soils, "dry"), "thirst": (thirst,), "slutet": (slutet,), **{"hand%d" % i: (hand, i) for i in range(6)}, **{"tap-" + k: (tap, k) for k in TAPS}, **{"buoy%d" % i: (buoy, i) for i in range(4)}, **{"text-%s-%d" % (p, v): (text, p, v) for p, v in (("torkan", 0), ("torkan", 1), ("appen", 0), ("appen", 1), ("pond", 0), ("sensorn", 0), ("groda", 0), ("veckan", 0), ("slutet", 0))}}
def run(n):
    import cv2; cv2.setNumThreads(1); t = time.time(); fn, *a = JOBS[n]; D = fn(*a)
    if D is not None: keep(n, **D)
    return "%s %.0f s" % (n, time.time() - t)
def pictures():
    """Whatever the pieces are cut from that is not there yet: the stills' layers and the 3D figures in all their poses."""
    from parts import PARTS; go = lambda *a: subprocess.run([sys.executable, os.path.join(HERE, a[0]), *a[1:]], check=True); c = lambda n: os.path.join(CACHE, n); os.makedirs(CACHE, exist_ok=True)
    if not all(os.path.exists(c(n)) for n in ("buoy.exr", "sky.npy", "leaves.npy")): go("pond.py")
    for p in PARTS: all(os.path.exists(c("%s-%s.npy" % (p, l[0]))) for l in PARTS[p].layers if l[0] != "text") or go("still.py", p)
    for n, a in [("hand%s" % t, ("hand", c("hand%s.exr" % t), "." + t)) for t in ("00", "15", "65", "99")] + [("buoy%d" % i, ("buoy", c("buoy%d.exr" % i), str(i))) for i in (1, 2, 3)]: os.path.exists(c(n + ".exr")) or go("blend.py", *a)
def prepare(sel=()):
    pictures()
    todo = [n for n in JOBS if n in sel or not os.path.exists(path(n))]
    with ProcessPoolExecutor(4, max_tasks_per_child=3) as ex: [print(r, flush=True) for r in ex.map(run, todo)]
if __name__ == "__main__": prepare(sys.argv[1:])
