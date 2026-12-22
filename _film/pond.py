"""The pond, as one still. Paints the layers, lights the buoy and the robin in Blender, and puts it all together:
    python _film/pond.py            -> _film/out/pond.png     (about a minute; add --fresh to paint everything again)"""
import os, sys, time, subprocess
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); CACHE, OUT = os.path.join(HERE, "cache"), os.path.join(HERE, "out")
SUN, EYE, BX, BZ = (-.80, -.18, .46), (0, 0, 1.40), .8433, 3.45      # sun, camera, where the buoy lies
p_ = lambda n: os.path.join(CACHE, n)

def blender():
    from models import reset, buoy, robin, camera, sun, shoot, bpy
    reset(); f = buoy(); f.at((BX, BZ, .030), (.02, -.045, .42)); r = robin(); bpy.context.view_layer.update(); r.at(f.e.matrix_world @ f.tip, (0, .0, .32), 1.38); camera(EYE, 3600, 430, (3840, 2160)); sun(SUN); shoot(p_("buoy.exr"), (2300, 600, 3300, 2160), 24)
def paint_layer(k):
    import numpy as np
    from shots import POND
    np.save(p_(k + ".npy"), POND[k]().c.astype(np.float16)); return k
def compose():
    from shots import (np, cv2, math, W, H, PAD, F, HOR, CAM, Z, POND, hexc, mix, sm, fbm, sheet, at, bank_y, wl, rings, pond_water, from_line); from plane import bokeh, place, over, glow, grade; from figure import paint_figure; from letters import lines; from brush import save
    L = {k: np.load(p_(k + ".npy")).astype(np.float32) for k in POND}; fig = cv2.resize(paint_figure(p_("buoy.exr"), SUN, EYE, 3600, 430, (3840, 2160), ink=4.6, water=0.), (W, H), interpolation=cv2.INTER_AREA); wat = pond_water([(L["far"], Z["far"]), (L["farm"], Z["farm"]), (L["oak"], Z["bank"]), (L["reeds"], Z["bank"]), (L["jetty"], Z["jetty"])]).c
    AP = 3.6; blur = lambda z: AP * abs(1 / BZ - 1 / z) / abs(1 / BZ - 1 / 13.); still = lambda c: place(c, 1e4, (0, 0, 0), HOR, F); lay = lambda A, k, z, q=1.: over(A, bokeh(place(L[k], z, (0, 0, 0), HOR, F), blur(z) * q)); solid = lambda a: np.dstack([a, np.ones((H, W), np.float32)]); y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    A = bokeh(solid(place(L["sky"], 1e6)[..., :3]), 4.5)[..., :3]; A = lay(A, "far", Z["far"]); A = lay(A, "farm", Z["farm"], .75); low = np.exp(-(np.hypot((x - 600) / 1.7, y - 170) / 210) ** 1.4)[..., None]; A = 1 - (1 - A) * (1 - low * np.array([.60, .43, .19], np.float32))       # the low sun behind the oak
    w0 = still(wat)[..., :3]; w3 = bokeh(solid(w0), 4.)[..., :3]; zz = CAM * F / np.maximum(y - HOR, 1); k = np.clip(blur(1.) * 0 + AP * np.abs(1 / BZ - 1 / zz) / abs(1 / BZ - 1 / 13.) / 4., 0, 1)[..., None]; m = sm(y, bank_y(x) - 4, bank_y(x) + 1)[..., None]; A = A * (1 - m) + (w0 * (1 - k) + w3 * k) * m
    wy = wl(BZ); wob = (fbm((H, W), 26, 4, 3, (2.6, .4)) - .5) * 26 * np.clip((y - wy) / 60, 0, 1.6); rf = cv2.remap(fig, (x + wob).astype(np.float32), np.clip(2 * wy - y, 0, H - 1).astype(np.float32), cv2.INTER_LINEAR); rf = cv2.GaussianBlur(rf, (0, 0), sigmaX=1.2, sigmaY=5); rf[y < wy - 2] = 0; k = .80 * (1 - sm(y, wy, wy + 330))[..., None]; A = A * (1 - rf[..., 3:] * k) + rf[..., :3] * np.array([.62, .78, .76], np.float32) * k      # the buoy, mirrored
    A = over(A, still(rings(sheet(21), BX, BZ, (.46, .64, .88), 7.5, hexc("#F3E6BE"), .80).c)); gl = sheet(22); r = gl.rng; n = 520; d = r.uniform(205, 560, n); gx = r.normal(930, 190, n); gl.dabs(gx + PAD, HOR + PAD + d, 0, d * r.uniform(.03, .10, n), np.maximum(d * .009, 2), hexc("#FFEDB5"), .85 * np.exp(-(d - 205) / 170) * r.uniform(.3, 1, n) * (gx < 1150), tv=.02); A = over(A, bokeh(still(gl.c), 1.5))
    for k, z, q in (("land", Z["bank"], 1.15), ("oak", Z["bank"], 1.), ("reeds", Z["bank"], .7), ("jetty", Z["jetty"], .5)): A = lay(A, k, z, q)
    fr = sheet(25); [fr.ink(at([(a - 26 * q, b), (a - 18 * q, b + 5 * q), (a, b + 7 * q), (a + 20 * q, b + 5 * q), (a + 28 * q, b)]), 2.2, hexc("#F6E6B8"), .8) for a, b in ((735, 454), (752, 456)) for q in (.7, 1.25)]; A = over(over(A, still(fr.c)), fig)
    th = np.linspace(.06, math.pi - .06, 60); B = np.zeros((H, W), np.float32); qz = BZ - np.sin(th) * .358; from_line(B, np.column_stack([W / 2 + F * (BX + np.cos(th) * .358) / qz, HOR + F * CAM / qz]), 2.6 + 1.6 * np.sin(th * 9) ** 2); A = A * (1 - B[..., None] * .75) + B[..., None] * .75 * hexc("#E9E2BC")
    # the words stand on the water, behind the nearest grass
    msk, _ = lines("Dammen berättar\nhur mycket\nsom finns kvar.", 150 + PAD, 660 + PAD, 134); S = sheet(23); S.fill(cv2.GaussianBlur(np.roll(msk, (7, 5), (0, 1)), (0, 0), 7) * .55, hexc("#0C2323")); S.fill(cv2.GaussianBlur(msk, (0, 0), 34) * .42, hexc("#0F2C2B")); q = np.clip((np.arange(S.w) - PAD - 100) / 900, 0, 1).astype(np.float32); col = mix(np.broadcast_to(hexc("#FFF0C8"), (S.w, 3)), hexc("#EFE3C6"), q); S.fill(msk, col[None]); S.cover(msk, lambda a, b: col[np.clip(a, 0, S.w - 1).astype(int)], 15, -.5, .85, 1.6, 4., .2, tv=.035, jit=.010, hue=.006); A = over(A, still(S.c))
    A = lay(A, "front", Z["front"], .80); A = lay(A, "leaves", Z["leaves"], .6); A = glow(A.astype(np.float32), .55, .72); A = 1 - (1 - A) * (1 - low * np.array([.16, .11, .03], np.float32)); os.makedirs(OUT, exist_ok=True); save(os.path.join(OUT, "pond.png"), grade(A))

if __name__ == "__main__":
    if "--blender" in sys.argv: blender(); sys.exit()
    t = time.time(); os.makedirs(CACHE, exist_ok=True); from shots import POND
    fresh = "--fresh" in sys.argv; todo = [k for k in POND if fresh or not os.path.exists(p_(k + ".npy"))]
    if fresh or not os.path.exists(p_("buoy.npz")): subprocess.run([sys.executable, __file__, "--blender"], check=True, stdout=subprocess.DEVNULL)
    with ProcessPoolExecutor(4) as ex: list(ex.map(paint_layer, todo))
    compose(); print("out/pond.png, %.0f s" % (time.time() - t))
