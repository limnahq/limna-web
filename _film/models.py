"""3D figures, built and lit in Blender/Cycles. This file only gives form, paint colour and light, as separate
passes; figure.py turns them into a painting. x right, y away from the camera, z up, metres."""
import math, os
import bpy, numpy as np
from mathutils import Matrix, Vector
from geo import *

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = "CYCLES"; c = S.cycles; c.device = "CPU"; c.samples = 48; c.use_denoising = False; c.max_bounces = 2; c.diffuse_bounces = 1; c.transparent_max_bounces = 4; S.render.film_transparent = True; S.view_settings.view_transform = "Raw"
    vl = S.view_layers[0]; vl.use_pass_normal = vl.use_pass_position = vl.use_pass_object_index = vl.use_pass_diffuse_color = vl.use_pass_diffuse_direct = vl.use_pass_diffuse_indirect = True; S.render.image_settings.media_type = "MULTI_LAYER_IMAGE"; S.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"; S.render.image_settings.color_depth = "32"
    W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; bg = W.node_tree.nodes.get("Background") or W.node_tree.nodes.new("ShaderNodeBackground"); bg.inputs[0].default_value = (.62, .70, .74, 1); bg.inputs[1].default_value = 1.; return S
def matte():
    m = bpy.data.materials.get("matte")
    if m: return m
    m = bpy.data.materials.new("matte"); m.use_nodes = True; t = m.node_tree; b = t.nodes.new("ShaderNodeBsdfDiffuse"); a = t.nodes.new("ShaderNodeAttribute"); a.attribute_name = "col"; t.links.new(a.outputs["Color"], b.inputs[0]); o = next((n for n in t.nodes if n.type == "OUTPUT_MATERIAL"), None) or t.nodes.new("ShaderNodeOutputMaterial"); t.links.new(b.outputs[0], o.inputs[0]); return m

class Figure:
    """Parts with their own paint. Every part gets a number, so that pen and brush know where it ends."""
    n = 0; parts = {}
    def __init__(s, name, parent=None): s.e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(s.e); s.e.parent = parent; s.obs = []
    def add(s, VF, col, flow=(0, 0, 1), size=.035, ink=1., smooth=True, wear=0., flat=False, gloss=0., parent=None, group=0):
        """col: one colour (display values) or a function of the points. flow: axis that the strokes wind round or follow. size: brush width in metres."""
        V, F = VF; V = np.asarray(V, float); me = bpy.data.meshes.new(s.e.name); me.from_pydata(V.tolist(), [], [list(map(int, f)) for f in F]); me.polygons.foreach_set("use_smooth", np.full(len(me.polygons), smooth)); c = col(V) if callable(col) else np.tile(np.asarray(col, float), (len(V), 1)); me.attributes.new("col", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[c, np.ones(len(V))].astype(np.float32).ravel()); me.materials.append(matte()); me.update()
        ob = bpy.data.objects.new(s.e.name, me); bpy.context.scene.collection.objects.link(ob); ob.parent = parent or s.e; Figure.n += 1; ob.pass_index = Figure.n; s.obs.append(ob)
        # points on the surface where the brush will touch down: they follow the part wherever it goes
        rng = np.random.default_rng(Figure.n); tri = np.array([(f[0], f[i], f[i + 1]) for f in F for i in range(1, len(f) - 1)]); A, B, Cc = V[tri[:, 0]], V[tri[:, 1]], V[tri[:, 2]]; ar = np.linalg.norm(np.cross(B - A, Cc - A), axis=1) / 2; k = int(min(9000, ar.sum() / size ** 2 * 2.6)) + 6; i = rng.choice(len(tri), k, p=ar / ar.sum()); u, v = rng.random(k), rng.random(k); q = u + v > 1; u[q], v[q] = 1 - u[q], 1 - v[q]; P = A[i] + (B - A)[i] * u[:, None] + (Cc - A)[i] * v[:, None]; N = np.cross(B - A, Cc - A)[i]; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
        T = np.cross(np.asarray(flow, float), N) if not flat else np.tile(np.asarray(flow, float), (k, 1)); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; Figure.parts[ob.pass_index] = dict(ob=ob, P=P, N=N, T=T, size=size, ink=ink, wear=wear, gloss=gloss, group=group, seed=rng.random(k)); return ob
    def at(s, loc, rot=(0, 0, 0), sc=1.): s.e.matrix_local = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[0], 4, "X") @ Matrix.Scale(sc, 4); return s

def camera(loc, f, hor, res, yaw=0.):
    """Level camera with f in pixels; the horizon is placed by shifting the lens, so uprights stay upright."""
    S = bpy.context.scene; c = bpy.data.objects.get("cam")
    if not c: c = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(c); S.camera = c
    W, H = res; S.render.resolution_x, S.render.resolution_y = W, H; c.location = loc; c.rotation_euler = (math.pi / 2, 0, yaw); d = c.data; d.sensor_width = 36; d.lens = f / W * 36; d.shift_y = (hor - H / 2) / W; d.clip_start = .02; return c
def sun(direction, power=3.2, size=.03, col=(1, .86, .62)):
    o = bpy.data.objects.get("sun")
    if not o: o = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = Vector(direction).to_track_quat("Z", "Y").to_euler(); o.data.energy = power; o.data.angle = size; o.data.color = col; return o
def shoot(path, crop=None, samples=48):
    """Render the passes to a multilayer EXR and save where every brush touch-down is right now."""
    S = bpy.context.scene; S.cycles.samples = samples; W, H = S.render.resolution_x, S.render.resolution_y
    if crop: S.render.use_border = True; S.render.use_crop_to_border = False; S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = crop[0] / W, crop[2] / W, 1 - crop[3] / H, 1 - crop[1] / H
    S.render.filepath = path; bpy.context.view_layer.update(); bpy.ops.render.render(write_still=True); d = {}
    for i, p in Figure.parts.items():
        if p["ob"].hide_render: continue
        M = np.array(p["ob"].matrix_world); R = M[:3, :3]; d[f"P{i}"] = p["P"] @ R.T + M[:3, 3]; n = p["N"] @ np.linalg.inv(R); d[f"N{i}"] = n / np.linalg.norm(n, axis=1)[:, None]; d[f"T{i}"] = p["T"] @ R.T; d[f"m{i}"] = np.array([p["size"] * abs(np.linalg.det(R)) ** (1 / 3), p["ink"], p["wear"], p["gloss"], p["group"]]); d[f"s{i}"] = p["seed"]; d[f"L{i}"] = p["P"]
    np.savez(path.replace(".exr", ".npz"), **d)

# ---------------------------------------------------------------- the buoy
def buoy(M=None):
    """As in the identity brief: a plain round matte shell in dark teal, no seams, short mast, small panel, thin antenna, gold ring."""
    f = Figure("buoy"); teal, dk = srgb("#25554F"), srgb("#1A4340"); steel = srgb("#C9C1A8")
    a = np.linspace(-math.pi / 2, math.pi / 2 * .86, 34); prof = [(max(.002, .36 * math.cos(t) ** .90), .29 * math.sin(t)) for t in a]; z = prof[-1][1]
    def shell(V):
        c = np.tile(teal, (len(V), 1)); band = np.exp(-((V[:, 2] + .012 + .012 * np.sin(np.arctan2(V[:, 1], V[:, 0]) * 5)) / .030) ** 2)[:, None]; return c * (1 - band * .55) + srgb("#8E9A62") * band * .55
    f.add(lathe(prof, 72), shell, size=.036, gloss=.5); f.add(lathe([(.088, z - .012), (.090, z + .016), (.066, z + .030)], 40), dk, size=.014); f.add(torus(.050, .0165, z + .040), srgb("#E9BE4E"), size=.010, gloss=1.)
    top = z + .33; f.add(lathe([(.021, z + .03), (.021, top - .02), (.017, top - .014)], 24), steel, size=.010, gloss=.6); A = lambda VF: (np.asarray(VF[0]) + (0, .024, 0), VF[1]); f.add(A(lathe([(.0058, top - .10), (.0046, top + .20), (.0036, top + .21)], 10)), srgb("#4A443A"), size=.005, ink=.5); f.add(A(ball((0, 0, top + .215), .011, 16, 10)), srgb("#E9BE4E"), size=.006)
    # the panel, tilted towards the sky, on a small bracket
    c, s_ = math.cos(.80), math.sin(.80); R = np.array([[1, 0, 0], [0, c, -s_], [0, s_, c]]); o = np.array([0, -.090, top - .075]); T = lambda VF: (np.asarray(VF[0]) @ R.T + o, VF[1])
    f.add(T(box(-.190, -.125, -.014, .190, .125, 0)), steel, flow=(1, 0, 0), size=.012, smooth=False, flat=True); [f.add(T(box(-.176 + i * .1185, -.111 + j * .1125, .0, -.176 + i * .1185 + .1125, -.111 + j * .1125 + .1065, .004)), srgb("#24414C"), flow=R @ (1., 0, 0), size=.022, smooth=False, flat=True, ink=.7, gloss=1.) for i in range(3) for j in range(2)]
    f.add(loft([(0, .0, top - .13), (0, -.05, top - .125), (0, -.088, top - .094)], [.012, .012, .016], 12), steel * .8, size=.010); f.tip = Vector((0, .024, top + .225)); return f

def robin():
    """A plump garden robin. Looks along -x. Origin at the feet."""
    f = Figure("robin"); br, gr, wh, og = srgb("#7D6040"), srgb("#9FA08E"), srgb("#F1E6CC"), srgb("#DE6A26"); n = lambda V, k: .012 * (np.sin(V[:, 0] * 310 + V[:, 2] * 190 + k) + np.sin(V[:, 1] * 270 - V[:, 2] * 330 + 2 * k)); lp = lambda a, b, t: a * (1 - t[:, None]) + b * t[:, None]; st = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
    def body(V):
        d = V - np.array([-.006, 0, .074]); front = -d[:, 0] * .80 + d[:, 2] * .10; low = -d[:, 2] * .9 - d[:, 0] * .12; c = np.tile(br, (len(V), 1)); e = n(V, 0); c = lp(c, gr, st(front + e, .000, .006)); c = lp(c, og, st(front + e, .008, .012)); return lp(c, wh, st(low + e, .021, .026))
    def head(V): d = V - np.array([-.034, 0, .132]); e = n(V, 1); fr = -d[:, 0] * .85 - d[:, 2] * .55; c = lp(np.tile(br * 1.05, (len(V), 1)), gr, st(fr + e, -.004, .001)); return lp(c, og, st(fr + e, .004, .008))
    k = lambda P: P; f.add(blob([(.050, 0, .052), (.030, 0, .066), (.004, 0, .073), (-.018, 0, .080), (-.032, 0, .098), (-.036, 0, .116)], [(.016, .014), (.036, .032), (.046, .043), (.045, .042), (.034, .032), (.022, .022)], 40), body, flow=(1, 0, .5), size=.0095, group=1); f.add(ball((-.034, 0, .130), (.032, .030, .0305), 44, 30), head, flow=(1, 0, 0), size=.008, group=1)
    f.add(loft([(-.060, 0, .131), (-.070, 0, .1285), (-.080, 0, .1262)], [(.0062, .0056), (.0040, .0036), (.0006, .0006)], 14), srgb("#3A2E24"), size=.004, ink=.8)
    for s in (-1, 1): f.add(ball((-.0475, s * .0232, .1375), (.0068, .0042, .0070), 18, 12), srgb("#17110D"), size=.003, ink=.4); f.add(ball((-.0502, s * .0268, .1402), (.0024, .0014, .0024), 10, 8), srgb("#FFFFFF") * 1.6, size=.0015, ink=0)
    for s in (-1, 1):                                                 # folded wings, three layers of feathers
        for i, (l, w, z, c) in enumerate(((.078, .024, .0, br * .72), (.060, .021, .004, br * .86), (.040, .018, .008, br * 1.12))): u = np.linspace(0, 1, 9); P = np.column_stack([-.012 + l * u, s * (.043 + .0035 * i - .016 * u ** 2), .086 + z - .034 * u - .006 * u ** 2]); f.add(loft(P, np.column_stack([np.full(9, .0035), w * np.sin(np.clip(u * .86 + .16, 0, 1) * math.pi) ** .7 * .92 + .0015]), 18, (0, s * .2, 1)), c, flow=(0, s, 0), size=.007)
    f.add(loft([(.040, 0, .054), (.072, 0, .046), (.108, 0, .040)], [(.012, .007), (.013, .0045), (.0125, .003)], 14, (0, 0, 1)), br * .70, flow=(0, 0, 1), size=.007)
    for s in (-1, 1): f.add(loft([(-.002, s * .010, .036), (.001, s * .009, .018), (-.003, s * .005, .002)], [.0027, .0021, .0021], 8), srgb("#7A4A30"), size=.003, ink=.6)
    return f

# ---------------------------------------------------------------- the hand and the phone
def fuse(parts, voxel=.0016, smooth=6):
    """Several closed forms grown together into one skin."""
    V, F, n = [], [], 0
    for v, f in parts: V.append(np.asarray(v, float)); F += [tuple(int(i) + n for i in q) for q in f]; n += len(v)
    me = bpy.data.meshes.new("fuse"); me.from_pydata(np.vstack(V).tolist(), [], F); me.update(); ob = bpy.data.objects.new("fuse", me); bpy.context.scene.collection.objects.link(ob); a = ob.modifiers.new("r", "REMESH"); a.mode = "VOXEL"; a.voxel_size = voxel; b = ob.modifiers.new("s", "SMOOTH"); b.iterations = smooth; b.factor = .5
    bpy.context.view_layer.update(); e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); o = np.empty(len(m.vertices) * 3); m.vertices.foreach_get("co", o); out = o.reshape(-1, 3).copy(), [tuple(p.vertices) for p in m.polygons]; e.to_mesh_clear(); bpy.data.objects.remove(ob); return out
def rounded(w, h, r, y0, y1, n=8):
    """A slab with round corners in the x-z plane, from depth y0 to y1."""
    P = [(sx * (w / 2 - r) + r * math.cos(t), sz * (h / 2 - r) + r * math.sin(t)) for sx, sz, a in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for t in np.linspace(a * math.pi / 2, (a + 1) * math.pi / 2, n)]; m = len(P); V = np.array([(x, y0, z) for x, z in P] + [(x, y1, z) for x, z in P]); return V, outward(V, [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))] + [(i, m + i, m + (i + 1) % m, (i + 1) % m) for i in range(m)])
PW, PH = .076, .158                                                  # the phone, metres
SCREEN = [(-PW / 2 + .0035, PH / 2 - .0035), (PW / 2 - .0035, PH / 2 - .0035), (PW / 2 - .0035, -PH / 2 + .0035), (-PW / 2 + .0035, -PH / 2 + .0035)]
def phone():
    """A plain phone, front towards -y. .screen = number of the part that shows the app."""
    f = Figure("phone"); f.add(rounded(PW, PH, .0125, 0, .0085), srgb("#23302F"), size=.006, smooth=False, flat=True, gloss=.4); f.add(rounded(PW - .007, PH - .007, .0095, -.0006, .001), srgb("#F2EBDA"), size=.01, smooth=False, flat=True, ink=.5); f.screen = Figure.n; f.add(box(PW / 2 - .0004, .0022, .022, PW / 2 + .0014, .0062, .038), srgb("#3A4846"), size=.004, smooth=False, ink=.6); return f
def hand(tap=0., parent=None):
    """A farmer's right hand round the phone: palm behind it, thumb free to tap the glass, sleeve rolled up. tap 0..1 brings the thumb down."""
    f = Figure("hand", parent); sk, dk, lt = srgb("#D08C60"), srgb("#B4663F"), srgb("#EBB286"); T = np.array([.0190 - .001 * tap, -.0215 + .0105 * tap, -.0590 - .003 * tap])
    fingers = []; tips = []                                                              # behind the phone, round its edge, the last joint lying on the front with the nail towards us
    for z, l, r, up in ((.0385, -.0285, .0102, .0050), (.0183, -.0250, .0106, .0036), (-.0022, -.0262, .0103, .0022), (-.0215, -.0302, .0093, .0008)):
        P = [(.030, .030, z * .72 - .012), (.004, .0330, z * .92 - .006), (-.030, .0262, z - .003), (-.0485, .0135, z - .001), (-.0465, -.0020, z), (-.0400, -.0080, z + up * .45), (l, -.0088, z + up)]; fingers.append(blob(P, [(r * 1.1,) * 2, (r * 1.08,) * 2, (r * 1.04,) * 2, (r * 1.0,) * 2, (r * .98,) * 2, (r * .95, r * .88), (r * .78, r * .66)], 24, 6)); tips.append((np.array(P[-1]), np.array(P[-2]), r))
    palm = blob([(.050, .037, -.128), (.043, .037, -.098), (.030, .036, -.060), (.018, .034, -.018), (.010, .032, .026)], [(.025, .019), (.031, .020), (.040, .018), (.041, .015), (.036, .012)], 30, 7); ball_ = blob([(.050, .031, -.118), (.0545, .022, -.094), (.0550, .011, -.068)], [(.015, .015), (.0175, .016), (.0135, .0125)], 22, 6)
    A, B, C_ = np.array([.055, .012, -.080]), np.array([.0565, -.0040, -.0520 - .004 * tap]), np.array([.0415, -.0150 + .004 * tap, -.0465 - .006 * tap]); thumb = blob([A, B, C_, T], [(.0132, .0126), (.0112, .0108), (.0110, .0102), (.0090, .0076)], 22, 7); arm = blob([(.048, .037, -.116), (.058, .043, -.170), (.076, .052, -.235), (.100, .064, -.310)], [(.0262, .0205), (.0255, .0225), (.0320, .0300), (.0400, .0370)], 30, 7)
    cr = np.array([t[1] * .75 + t[0] * .25 for t in tips] + [np.array(B)])
    def skin(V):
        c = np.tile(sk, (len(V), 1)); k = np.exp(-(np.linalg.norm(V[:, None] - cr[None], axis=2).min(1) / .011) ** 2)[:, None]; tp = np.exp(-(np.linalg.norm(V[:, None] - np.array([t[0] for t in tips] + [T])[None], axis=2).min(1) / .010) ** 2)[:, None]; n = (.5 + .5 * np.sin(V[:, 0] * 160 + V[:, 2] * 90) * np.sin(V[:, 2] * 130 - V[:, 1] * 200))[:, None]; c = c * (1 - .12 * n) + lt * .12 * n; c = c * (1 - .42 * k) + dk * .42 * k; return c * (1 - .30 * tp) + srgb("#D97C58") * .30 * tp
    f.add(fuse([palm, ball_, thumb, arm]), skin, flow=(.25, 0, 1), size=.0072, gloss=.15)
    for F_ in fingers: f.add(F_, skin, flow=(.1, 0, 1), size=.0060, gloss=.15)
    def nail(T, d, up, w, L, h, col):
        """A nail lying on the back of a fingertip: d along the finger, up away from it."""
        d = d / np.linalg.norm(d); up = up - d * (up @ d); up /= np.linalg.norm(up); sd = np.cross(d, up); u = np.linspace(-1, 1, 11); g = [(a, b) for a in u for b in u]; K = lambda a, b: T + d * L * a + sd * w * b * (1 - .14 * max(a, 0) ** 2) + up * (h - .42 * w * b * b - .16 * L * max(a, 0) ** 2); NV = np.array([K(a * math.sqrt(1 - b * b / 2.4), b * math.sqrt(1 - a * a / 2.4)) for a, b in g]); F_ = [(i * 11 + j, i * 11 + j + 1, (i + 1) * 11 + j + 1, (i + 1) * 11 + j) for i in range(10) for j in range(10)]; F_ = F_ if np.cross(NV[1] - NV[0], NV[11] - NV[0]) @ up > 0 else [q[::-1] for q in F_]; f.add((NV, F_), col, size=.004, ink=.7, gloss=.3)
    for a, b, r in tips: nail(a + (a - b) / np.linalg.norm(a - b) * r * .02, a - b, np.array([-.18, -1., .30]), r * .56, r * .60, r * .70, srgb("#E6B394"))
    d = T - C_; d /= np.linalg.norm(d); up = np.array([.10, -1., .22]); up -= d * (up @ d); up /= np.linalg.norm(up); sd = np.cross(d, up); u = np.linspace(-1, 1, 11); g = np.array([(a, b) for a in u for b in u]); keep = lambda a, b: T + d * (.0010 + .0078 * a) + sd * (.0064 * b * (1 - .16 * max(a, 0) ** 2) * math.sqrt(max(1 - .30 * a * a, 0))) + up * (.0088 - .0030 * b * b - .0016 * max(a, 0) ** 2 - .0010 * (a < -.8)); NV = np.array([keep(a * math.sqrt(1 - b * b / 2.6), b * math.sqrt(1 - a * a / 2.6)) for a, b in g]); NF = [(i * 11 + j, i * 11 + j + 1, (i + 1) * 11 + j + 1, (i + 1) * 11 + j) for i in range(10) for j in range(10)]; n0 = np.cross(NV[1] - NV[0], NV[11] - NV[0]); NF = NF if n0 @ up > 0 else [q[::-1] for q in NF]; f.add((NV, NF), srgb("#E9BC9C"), size=.004, ink=.8, gloss=.3)
    ar = np.array([(.084, .056, -.262), (.100, .064, -.310), (.128, .078, -.39)]); f.add(loft(ar, [.0475, .0520, .0600], 40), srgb("#E4D3AE"), flow=(.3, 0, 1), size=.012); f.add(blob([(.0795, .0535, -.249), (.0845, .0560, -.263)], [(.046, .044), (.047, .045)], 40, 4, .12), srgb("#EADBB8"), flow=(.3, 0, 1), size=.010); return f

def sensor():
    """The soil sensor, in the same family as the buoy: dark teal head, gold ring, pale stake with three steel pins. Origin at the soil line."""
    f = Figure("sensor"); teal, dk = srgb("#25554F"), srgb("#1A4340"); a = np.linspace(0, math.pi / 2, 12); f.add(lathe([(.030, .072), (.0345, .076)] + [(.0345 * math.cos(t) ** .7 + .0003, .098 + .026 * math.sin(t)) for t in a], 48), teal, size=.0072, gloss=.5); f.add(torus(.0315, .0042, .0715, 48, 12), srgb("#E9BE4E"), size=.0035, gloss=1.)
    f.add(lathe([(.013, .069), (.0125, -.060), (.0125, -.128), (.0095, -.134)], 28), srgb("#D3C5A2"), size=.0055, wear=.2); f.add(lathe([(.0131, -.058), (.0131, -.066)], 28), dk, size=.003); f.add(lathe([(.0036, .123), (.0030, .158), (.0044, .160), (.0044, .167), (.001, .170)], 14), srgb("#4A443A"), size=.003, ink=.6)
    for x in (-.0075, 0, .0075): f.add(lathe([(.0021, -.132), (.0021, -.176), (.0003, -.186)], 10) if x == 0 else (lambda V, F: (V + (x, 0, 0), F))(*lathe([(.0021, -.132), (.0021, -.176), (.0003, -.186)], 10)), srgb("#BFB79E"), size=.0025, ink=.7, gloss=.8)
    return f
