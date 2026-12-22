"""The painted layers of each shot. Camera of the pond: 1.4 m above the water, looking slightly down on it."""
from scenery import *
from brush import _line as from_line

HOR, CAM, F = 215, 1.4, 1800.                                        # horizon (px from the top), camera height (m), focal length (px)
def wl(z): return HOR + CAM * F / z                                  # where something standing on the water at depth z meets it
def ppm(z): return F / z                                             # pixels per metre there
Z = dict(sky=1e6, far=150., farm=60., bank=13., jetty=10.2, buoy=3.45, front=1.5, leaves=1.35)
BANK = [(-PAD, 418), (120, 414), (360, 410), (640, 409), (900, 404), (1180, 398), (1480, 402), (1760, 420), (W + PAD, 452)]
def bank_y(x): return np.interp(x, [p[0] for p in BANK], [p[1] for p in BANK])
HZ = hexc("#DDC27E")
def tr(names, k, h=None): return [mix(C[c], HZ if h is None else h, k) for c in names]
LEAF = ("leafD", "leafM", "leafL", "leafG"); OAK = [hexc("#1A2317"), hexc("#33401F"), hexc("#67702C"), hexc("#CDB450")]

def pond_sky(): return sky(sheet(11), (560, 150, 235), hexc("#7DA9B8"), hexc("#BFD0C6"), hexc("#F6DDA4"), [(1240, 96, 280, 84, 1.3), (1720, 60, 230, 70, 1.1), (860, 40, 170, 44, .9)], 11, 34)
def pond_far():
    """Wood and hills beyond the farm, the only place where there is haze."""
    S = sheet(12); r = S.rng; x = np.linspace(-PAD, W + PAD, 40)
    for y0, amp, k, sd in ((176, 22, .62, 1), (200, 14, .46, 2)):
        rr = np.random.default_rng(sd); y = y0 + amp * np.interp(x, np.linspace(-PAD, W + PAD, 9), rr.normal(0, .6, 9)); c = mix(hexc("#77835A"), HZ, k); m = S.frisket(at(np.vstack([np.column_stack([x, y]), [(W + PAD, 290), (-PAD, 290)]])), 1.); S.fill(m, c); S.cover(m, lambda a, b: mix(np.tile(c, (len(a), 1)), HZ, np.clip((b - PAD - y0) / 60, 0, .8)), 11, 0., .9, 1.6, 3.2, .3, tv=.04, jit=.04)
    for x, h in ((1130, 150), (1176, 190), (1222, 158), (1268, 120), (1600, 150), (1652, 205), (1704, 170), (1762, 225), (1822, 180), (1880, 210), (690, 150), (735, 176), (640, 130)): spruce(S, x + r.normal(0, 5), 262, h * r.uniform(.92, 1.1), h * .86, mix(hexc("#3F5236"), HZ, .26), mix(hexc("#A3A552"), HZ, .22))
    for x in np.r_[np.arange(-90, 640, 62), np.arange(1290, 1600, 60), np.arange(1850, 2050, 70)]: R = r.uniform(34, 56); crown(S, [(x + r.normal(0, R * .5), 252 - R * r.uniform(.3, 1.5), R * r.uniform(.7, 1.)) for _ in range(4)], [mix(c, HZ, .22) for c in (hexc("#3F4D2A"), hexc("#6B7234"), hexc("#A9A044"), C["leafG"])], 12, (-.7, -.6), rim=.45)
    return S
def pond_farm():
    """The farmhouse in its garden, smoke from the chimney, orchard trees."""
    S = sheet(13); crown(S, [(1130, 158, 62), (1186, 190, 50), (1092, 196, 46), (1160, 214, 50)], tr(LEAF, .12), 13, (-.75, -.6)); trunk(S, [(1138, 268), (1136, 200)], [14, 10], tr(("woodD", "wood", "woodL"), .1))
    crown(S, [(704, 168, 50), (664, 196, 44), (728, 204, 36)], tr(LEAF, .12), 12, (-.75, -.6)); trunk(S, [(700, 270), (704, 200)], [12, 8], tr(("woodD", "wood", "woodL"), .1)); inset(S, cottage, 838, 262, 29, (4.4, 7.4, 10.6, 1.2), 1.7, hz=.07, hcol=HZ); cx, cy = 838 + 29 * (3.5 * .98 - 3.1 * .52), 262 - 29 * (2.9 + 2.35 + 1.0 + .035 + .093); smoke(S, cx, cy, 190, hexc("#B4B2A8"), .50, 1.1); birds(S, [(1330, 74, 13), (1372, 58, 10), (1398, 82, 8), (1476, 40, 8)])
    crown(S, [(x, 258 - abs(S.rng.normal(0, 4)), S.rng.uniform(10, 17)) for x in np.linspace(862, 1112, 14)] + [(x, 254, S.rng.uniform(8, 21)) for x in S.rng.uniform(-110, 2030, 46) if not 740 < x < 1130], tr(LEAF, .06), 6, (-.7, -.6)); r = S.rng; [S.dabs(r.uniform(850, 1120) + PAD, r.uniform(250, 268) + PAD, r.uniform(0, 3), 7, 5, C[r.choice(["poppy", "daisy", "daisy", "gold", "corn"])], .95) for _ in range(46)]; return S
def shade(x, y):
    """The oak's shadow over the meadow, broken by spots of sun."""
    e = 1.12 - np.hypot((x - 150) / 640, (y - 372) / 90); return np.clip(e * 2.2 + .38 * np.sin(x * .031 + y * .07) * np.sin(x * .017 - y * .11), 0, 1)
def cast(x, y):
    """Long shadows from the house, the garden trees and the spruces, away from the low sun."""
    d = y - 256; o = np.zeros(len(x), np.float32)
    for a, b, l in ((745, 1118, 44), (1092, 1205, 58), (655, 742, 46), (1560, 1720, 40), (1740, 1905, 52)): u = x - d * 3.4; e = np.clip(d / l, 0, 1); o = np.maximum(o, ((u > a + 40 * e) & (u < b - 50 * e) & (d < l * (1 - .35 * np.abs((u - a) / (b - a) * 2 - 1)))) * 1.)
    return o
def pond_land():
    """The meadow between house and water: grass, a wheat field, a trodden path, a fence."""
    S = sheet(14); r = S.rng; top = 248; edge = [(x, y) for x, y in BANK]; m = S.frisket(at([(-PAD, top), (W + PAD, top)] + edge[::-1]), .8); S.fill(m, C["grassM"]); nz = G(5, 150, 3, (3, .5))
    def col(x, y):
        n = len(x); q = nz[np.clip(y + PAD, 0, S.h - 1).astype(int), np.clip(x + PAD, 0, S.w - 1).astype(int)] + r.normal(0, .07, n); c = np.where((q < .36)[:, None], C["grassM"], np.where((q < .64)[:, None], C["grassL"], hexc("#D3B55A"))); wheat = (y < 352 - (x - 1240) * .02) & (x > 1190 + (y - 250) * 1.1) & (y > 268); c = np.where(wheat[:, None], np.where((q < .5)[:, None], C["straw"], C["strawL"]), c)
        px = 960 + (y - 262) * -2.1 + 30 * np.sin(y * .03); pw = 10 + (y - 248) * .16; c = np.where((np.abs(x - px) < pw)[:, None], mix(C["woodL"], C["strawL"], .4), c); s = np.maximum(np.maximum(shade(x, y), .85 * cast(x, y)), .62 * ((y > 368) & (np.sin(x * .013 + 1.) > .2))); return mix(c, mix(C["grassD"], hexc("#1C2C26"), .35), s.astype(np.float32) * .92)
    ground(S, top + 4, 424, HOR, col, 11000, .19, 1, flowers=240); S.c *= S.frisket(at([(-PAD, 60), (W + PAD, 60)] + [(x, y + 3) for x, y in edge[::-1]]), 1.2)[..., None]
    for i, x in enumerate(np.arange(1150, 2060, 62)): y = 356 + (x - 1150) * .012; S.ink(at([(x, y + 4), (x + 1, y - 34)]), 6.5, hexc("#6B4F35"), 1., .1, .4); S.ink(at([(x - 2, y + 3), (x - 1, y - 33)]), 2., C["strawL"], .9, .1, .3); [S.ink(at([(x - 62, y - q - .7), (x, y - q)]), 4., hexc("#8A6A48"), .95, .1, .5) for q in (12, 26)] if i else None
    x = np.linspace(-PAD, W + PAD, 120); y = bank_y(x); m = S.frisket(at(np.vstack([np.column_stack([x, y - 3]), np.column_stack([x, y + 13 + 4 * np.sin(x * .02)])[::-1]])), 1.4); S.fill(m, C["earthD"]); S.cover(m, lambda a, b: np.where((r.random(len(a)) < .35)[:, None], C["earth"], C["earthD"]), 7, 0., .95, 2., 3.); return S
def pond_oak():
    """The old oak that shades the left of the picture, with a bicycle against it."""
    S = sheet(15); r = S.rng; bk = [hexc("#1C1711"), hexc("#3E3122"), hexc("#A87B45")]; crown(S, [(20, -30, 170), (250, -50, 180), (470, -60, 150), (640, -80, 110), (110, 70, 110), (330, 60, 96), (-60, 110, 100)], OAK, 19, (.55, .55), .9, rim=.0)
    trunk(S, [(168, 396), (160, 300), (172, 200), (150, 100), (140, -40)], [104, 74, 64, 58, 44], bk, 1); trunk(S, [(172, 210), (262, 120), (390, 60), (520, 20)], [42, 32, 20, 10], bk, 1); trunk(S, [(160, 250), (80, 160), (0, 110), (-90, 80)], [36, 28, 18, 12], bk, 1)
    crown(S, [(-20, 20, 120), (210, -10, 112), (420, -20, 100), (600, -40, 86), (724, -76, 64), (300, 92, 56), (496, 66, 52), (640, 34, 40), (20, 150, 60), (404, 120, 30), (566, 98, 26)], OAK, 16, (.62, .62), 1., 2.1, .5, .22)
    for x, y in ((104, 404), (236, 403), (60, 408)): crown(S, [(x, y - 8, 24)], [C[c] for c in LEAF], 8, (.7, -.6))
    bicycle(S, 268, 398, 122, .12); x = np.sort(r.uniform(60, 470, 120)); stems(S, x, 398 + r.uniform(0, 14, 120), r.uniform(14, 34, 120), r.uniform(2.4, 4, 120), r.normal(.05, .2, 120), C["grassD"], np.where((r.random(120) < .3)[:, None], C["leafL"], C["leafM"])); return S
def pond_reeds():
    S = sheet(16); r = S.rng
    for lo, hi, n, a in ((-110, 330, 170, .9), (800, 960, 40, .7), (1010, 1190, 60, 1.), (716, 800, 34, .8), (1610, W + 110, 200, 1.15)):
        x = np.sort(r.uniform(lo, hi, n)); h = r.uniform(56, 150, n) * (.55 + .45 * np.sin((x - lo) / (hi - lo) * math.pi)) * a; s = x < 420; Pp = stems(S, x, bank_y(x) + r.uniform(4, 20, n), h, r.uniform(3.6, 7, n), r.normal(.05, .09, n), mix(C["grassD"], hexc("#1A2416"), .4), np.where(s[:, None], C["leafM"], np.where((r.random(n) < .55)[:, None], C["grassG"], C["grassL"])), bend=.4); ink_stems(S, Pp, 5, 1.6, .65)
        for i in r.choice(n, n // 9, False): p = Pp[i][-2]; S.dabs([p[0]], [p[1]], [-math.pi / 2 + .1], [30], [9.5], hexc("#5A3A22"), 1., tv=.12); S.ink([(p[0] - 4, p[1] - 12), (p[0] - 4.5, p[1] + 12)], 1.4, a=.6)
    return S
JET = dict(z0=15.6, z1=9.6, x0=-2.72, x1=-1.62, top=.42)
def jet(X, z, Y=None): Y = JET["top"] if Y is None else Y; return W / 2 + F * X / z, HOR + F * (CAM - Y) / z
def pond_jetty():
    """The jetty runs out towards us; the farmer sits on its edge with his phone, the dog beside him."""
    S = sheet(17); J = JET; r = S.rng; pc = [hexc("#2A2018"), hexc("#5A452F"), hexc("#A98658")]
    for X in (J["x0"] + .05, J["x1"] - .05):
        for z in (11.4, 9.75): x, y = jet(X, z); w = 5.5 * 10 / z; panel(S, [(x - w, y - 2), (x + w, y - 2), (x + w, jet(X, z, -.10)[1]), (x - w, jet(X, z, -.10)[1])], pc, 5, math.pi / 2, light=lambda a, b, x=x, w=w: 1 - (a - x + w) / (2 * w), ink=1.8)
    deck = [jet(J["x0"], J["z0"]), jet(J["x1"], J["z0"]), jet(J["x1"], J["z1"]), jet(J["x0"], J["z1"])]; panel(S, deck, [hexc("#7A5D3E"), hexc("#B08B5D"), hexc("#E2C18A")], 7, .02, light=lambda x, y: .62 - .75 * np.clip(1.25 - np.hypot((x - 420) / 190, (y - 400) / 70), 0, 1) + .2 * (r.random(len(x)) - .5), ink=2.2)
    for z in np.arange(J["z1"] + .19, J["z0"], .19): S.ink(at([jet(J["x0"], z), jet(J["x1"], z)]), 1.7 * 10 / z, a=.62)
    for a, b in (((J["x0"], J["z1"]), (J["x1"], J["z1"])), ((J["x1"], J["z1"]), (J["x1"], J["z0"]))): p, q = jet(*a), jet(*b); d0, d1 = jet(a[0], a[1], J["top"] - .11), jet(b[0], b[1], J["top"] - .11); panel(S, [p, q, d1, d0], [hexc("#33261A"), hexc("#54402B"), hexc("#8C6C47")], 6, 0., ink=2.)
    z = 10.6; k = ppm(z); x, y = jet(J["x1"] - .10, z); xd, yd = jet(J["x0"] + .30, z + .05); S.dabs([x + PAD - 10, xd + PAD + 14], [y + PAD + 2, yd + PAD + 3], [.0, 0], [100, 84], [17, 14], hexc("#4A3623"), .75, tv=.04); n = 130; gx = np.r_[r.uniform(388, 432, n // 2), r.uniform(704, 812, n // 2)]; stems(S, gx, bank_y(gx) + r.uniform(-14, 12, n), r.uniform(34, 92, n), r.uniform(3, 5.5, n), r.normal(.05, .14, n), mix(C['grassD'], hexc('#1A2416'), .4), np.where((r.random(n) < .4)[:, None], C['grassL'], C['leafM'])); inset(S, dog_sitting, xd + 6, yd, k, (.5, .8, .5, .15)); inset(S, farmer_seated, x, y - 3, k, (.4, 1.1, .95, .7), bare=True); w = int(wl(z) + PAD); S.c[w:, int(x + .25 * k + PAD):int(x + 1. * k + PAD)] *= (1 - sm(np.arange(S.h - w), 0, 5))[:, None, None]; inset(S, boots, jet(J['x0'] + .62, 10.1)[0], jet(0, 10.1)[1], ppm(10.1), (.2, .4, .4, .1)); tx, ty = jet(J["x0"] + .16, 9.95); inset(S, thermos, tx, ty, ppm(9.95) * 1.05, (.15, .45, .3, .1)); return S
def pond_front():
    """Near bank, close to the lens and in the shade: grass, poppies, cornflowers, daisies."""
    S = sheet(18); r = S.rng; dk, md = hexc("#121B13"), hexc("#2F3D20")
    def tuft(x0, x1, y, n, h0, h1, lean=0., lit=.25, w=(8, 15)):
        x = r.uniform(x0, x1, n); return stems(S, x, np.full(n, y) + r.uniform(-10, 40, n), r.uniform(h0, h1, n), r.uniform(*w, n), r.normal(lean, .17, n), dk, np.where((r.random(n) < lit)[:, None], C["grassG"], np.where((r.random(n) < .5)[:, None], C["leafL"], md)), 11, .5)
    tuft(-130, 210, 1140, 120, 120, 330, .12); tuft(1650, 2050, 1140, 170, 160, 440, -.12); ink_stems(S, tuft(-130, 150, 1150, 30, 180, 400, .14, .5), 2, 2.6); ink_stems(S, tuft(1700, 2040, 1150, 44, 240, 560, -.10, .5), 2, 2.6); tuft(180, 1680, 1175, 120, 60, 150, .0, .15)
    fl = [("p", 52, 848, 54, 30), ("p", 1828, 720, 58, 1850), ("p", 1722, 858, 48, 1760), ("p", 150, 1000, 44, 140), ("p", 1905, 868, 46, 1910), ("c", 74, 930, 34, 66), ("c", 1776, 936, 32, 1790), ("c", 1874, 988, 30, 1880), ("d", 246, 1040, 26, 240), ("d", 1668, 990, 27, 1690), ("d", 1812, 1032, 24, 1816), ("d", 20, 990, 26, 10)]
    for t, x, y, R, bx in fl: S.ink(at([(bx, 1190), ((bx + x) / 2 + 8, (1190 + y) / 2), (x, y)]), 6., mix(C["leafM"], dk, .3), 1., .1, .5); poppy(S, x, y, R, r.normal(0, .25)) if t == "p" else cornflower(S, x, y, R) if t == "c" else daisy(S, x, y, R)
    return S
def flip(c, z):
    """What stands at depth z, mirrored in the water."""
    h = c.shape[0]; y = np.arange(h); src = np.round(2 * (wl(z) + PAD) - y).astype(int); o = c[np.clip(src, 0, h - 1)].copy(); o[src > h - 1] = 0; return o
LILY = ((1150, 508, 25), (1196, 526, 31), (1106, 530, 20), (1700, 580, 34), (1764, 606, 40), (1650, 612, 26), (1168, 552, 26), (1838, 640, 36), (1240, 506, 16))
def pond_water(refl):
    """Still water in the evening: the sky and the trees painted once more, upside down, in level strokes over deep teal.
    refl = [(sheet pixels, depth)] of what stands behind it."""
    S = sheet(19); r = S.rng; h, w = S.h, S.w; y, x = np.mgrid[0:h, 0:w].astype(np.float32); X, Y = x - PAD, y - PAD; t = np.clip((Y - 400) / 700, 0, 1); lo, md, hi = hexc("#F0D896"), hexc("#B9BE9C"), hexc("#6F969A"); R = mix(mix(np.broadcast_to(lo, (h, w, 3)), md, sm(t, .02, .30)), hi, sm(t, .22, .80)); R = mix(R, hexc("#FFE7A2"), .55 * np.exp(-((X - 900) / 300) ** 2) * (1 - sm(t, .05, .55)))
    for c, z in refl: f = flip(c, z); k = 5 + (f.shape[0] / 60); f = cv2.GaussianBlur(f, (0, 0), sigmaX=2.5, sigmaY=9); R = R * (1 - f[..., 3:] * .96) + f[..., :3] * np.array([.80, .86, .84]) * .96
    k = .95 - .50 * sm(t, .05, 1.); body = mix(np.broadcast_to(hexc("#2C6660"), (h, w, 3)), hexc("#12383A"), sm(t, .1, .9)); U = mix(body, R, k) ; U = np.clip(U, 0, 1).astype(np.float32); dx = (fbm((h, w), 60, 3, 3, (3., .35)) - .5) * (10 + 60 * t); U = cv2.remap(U, (x + dx).astype(np.float32), y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); S.c[..., :3] = U; S.c[..., 3] = 1
    for lvl, (sz, n, a) in enumerate(((.085, 5200, .85), (.045, 12000, .85), (.022, 20000, .8))):
        ref = cv2.GaussianBlur(U, (0, 0), (9, 4.5, 2.2)[lvl]); q = r.uniform(0, 1, n); a0, b0 = 1 / 150., 1 / 1000.; d = 1 / (a0 + (b0 - a0) * q ** .55); yy = HOR + PAD + d; xx = r.uniform(0, w, n); ix, iy = np.clip(xx, 0, w - 1).astype(int), np.clip(yy, 0, h - 1).astype(int); S.dabs(xx, yy, r.normal(0, .035, n), d * sz * r.uniform(3., 6.5, n), np.maximum(d * sz * r.uniform(.35, .6, n), 2.), ref[iy, ix], a, bend=r.normal(0, .10, n), tv=.05, jit=.035, hue=.012)
    n = 2600; d = 1 / (1 / 170. + (1 / 900. - 1 / 170.) * r.uniform(0, 1, n) ** .6); yy = HOR + PAD + d; xx = r.uniform(0, w, n); g = fbm((h, w), 150, 8, 3, (2.4, .5))[np.clip(yy, 0, h - 1).astype(int), np.clip(xx, 0, w - 1).astype(int)]; ok = g > .55; xx, yy, d = xx[ok], yy[ok], d[ok]; n = len(xx); up = r.random(n) < .62; ix, iy = np.clip(xx, 0, w - 1).astype(int), np.clip(yy, 0, h - 1).astype(int); S.dabs(xx, yy, r.normal(0, .03, n), d * r.uniform(.10, .30, n), np.maximum(d * .010 * r.uniform(.7, 1.6, n), 1.8), np.where(up[:, None], np.clip(U[iy, ix] * 1.28 + .045, 0, 1), U[iy, ix] * .68), .62, bend=r.normal(0, .06, n), tv=.04)
    for px, py, R_ in LILY:                                          # water lilies
        e = .46; cx, cy = px + PAD, py + PAD; S.dabs([cx + 3], [cy + R_ * .22], 0., R_ * 2.3, R_ * .9, hexc("#0F2C2B"), .55, tv=.02); a0 = r.uniform(0, 6.28); a_ = np.linspace(a0 + .28, a0 + 2 * math.pi - .10, 15); P = [(px + math.cos(b) * R_, py + math.sin(b) * R_ * e) for b in a_] + [(px + math.cos(a0) * R_ * .12, py + math.sin(a0) * R_ * .06)]; shape(S, P, [hexc("#2E4A2A"), hexc("#5E7D38"), hexc("#A9B457")], R_ * .22, .1, (-.8, -.4), 1.5, k=4, split=-.25); [S.ink([(cx, cy), (cx + math.cos(b) * R_ * .85, cy + math.sin(b) * R_ * e * .85)], 1.1, a=.35) for b in a_[2::4]]
    for px, py, R_ in ((1190, 518, 17), (1756, 597, 21), (1152, 503, 13)):
        cx, cy = px + PAD, py + PAD; a = np.linspace(-math.pi * .98, -.06, 9); S.dabs(cx + np.cos(a) * R_ * .5, cy + np.sin(a) * R_ * .42, a, R_ * 1.0, R_ * .42, [hexc("#F4D9C4")], 1., tv=.05); a = np.linspace(-math.pi * .85, -.45, 6); S.dabs(cx + np.cos(a) * R_ * .30, cy + np.sin(a) * R_ * .34 + 2, a, R_ * .8, R_ * .36, hexc("#FFF6E2"), 1., tv=.05); S.dabs([cx], [cy - R_ * .10], 0, R_ * .5, R_ * .3, hexc("#EDB93E"), 1.)
    return S
def rings(S, X, z, radii, k, col, a=.8, seed=3):
    """Rings on the water round the point X, z (metres), each a long unsteady pull of the brush that thins out and starts
    again; the middle one carries the two notches of the Limna mark."""
    r = np.random.default_rng(seed)
    for i, R in enumerate(radii):
        n = 240; th = np.linspace(0, 2 * math.pi, n + 1); dip = np.zeros(n + 1)
        if i == 1:
            for c0 in (math.radians(222), math.radians(42)): d = (th - c0 + math.pi) % (2 * math.pi) - math.pi; dip += .15 * np.exp(-(d / .17) ** 4)
        q = R * (1 - dip); zz = z - np.sin(th) * q; P = np.column_stack([W / 2 + F * (X + np.cos(th) * q) / zz + PAD, HOR + F * CAM / zz + PAD]) + .6 * np.column_stack([np.sin(th * 7 + i), np.sin(th * 5 + 2 * i)]); w = np.maximum(k * (1. - .15 * i) * (.70 + .42 * np.sin(th)) * (.55 + .45 * np.sin(th * 2.5 + i * 2 + 1) ** 2) * (.9 + .2 * np.interp(th, np.linspace(0, 6.3, 30), r.random(30))), .5); B = np.zeros((S.h, S.w), np.float32); from_line(B, P, w); d = fbm((S.h, S.w), 22, seed + i, 3, (2.5, .6)); S.fill(B * (.45 + .55 * sm(d, .25, .5)) * a * (1 - .2 * i), col)
    return S
def pond_leaves():
    """A birch spray hanging into the picture, right at the lens."""
    S = sheet(24); r = S.rng; tw = hexc("#2A2119")
    for P, w in (([(2060, -60), (1900, 0), (1740, 22), (1600, 8)], 13), ([(1880, 4), (1830, 60), (1800, 128)], 7), ([(1990, -20), (1960, 70), (1942, 176)], 8), ([(1740, 22), (1700, 58), (1680, 92)], 5)):
        Q = spline(at(P), 12); S.ink(at(P), w, tw, 1., .8, 1.)
        for p in Q[4:]:
            for _ in range(3): a = r.uniform(.9, 2.3); x, y = p + r.normal(0, 10, 2) + (0, 14); c = [hexc("#1D2917"), hexc("#3D4F22"), hexc("#8D9A35"), hexc("#E0CB5C")][r.choice(4, p=(.34, .34, .22, .10))]; S.dabs([x], [y], [a], [r.uniform(34, 52)], [r.uniform(20, 30)], c, 1., bend=r.normal(0, .3), tv=.08)
    return S
POND = dict(sky=pond_sky, far=pond_far, farm=pond_farm, land=pond_land, oak=pond_oak, reeds=pond_reeds, jetty=pond_jetty, front=pond_front, leaves=pond_leaves)          # water is painted last, from the others
