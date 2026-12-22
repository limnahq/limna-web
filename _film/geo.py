"""Shapes: vertices and faces, nothing else."""
import math
import numpy as np
def srgb(h): h = h.lstrip("#"); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def curve(P, k):
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); t = np.linspace(0, 1, k, endpoint=False)[:, None]; out = []
    for i in range(len(P) - 1): a, b, c, d = Q[i:i + 4]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + [P[-1:]])
def outward(V, F):
    c = V.mean(0); s = sum(float((V[f[0]] - c) @ np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])) for f in F); return F if s > 0 else [tuple(f[::-1]) for f in F]
def loft(C, R, m=14, up=(0, 1, 0), fine=6):
    """Tube through centres C, radii (n,) or (n, 2) = (side, up). Bends are rounded."""
    C = np.asarray(C, float); R = np.asarray(R, float); R = np.c_[R, R] if R.ndim == 1 else R
    if fine > 1 and len(C) > 2: lo = R.min(0) * .8; C, R = curve(C, fine), np.maximum(curve(R, fine), lo)
    T = unit(np.gradient(C, axis=0)); a = np.linspace(0, 2 * math.pi, m, endpoint=False); V = []; n = len(C)
    for i in range(n): s = unit(np.cross(T[i], up)); u = np.cross(s, T[i]); V.append(C[i] + np.cos(a)[:, None] * s * R[i, 0] + np.sin(a)[:, None] * u * R[i, 1])
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)] + [tuple(range(m))[::-1], tuple((n - 1) * m + j for j in range(m))]; V = np.vstack(V); return V, outward(V, F)
def blob(C, R, m=32, fine=8, cap=.5):
    """A loft with rounded ends."""
    C, R = curve(np.asarray(C, float), fine), curve(np.asarray(R, float), fine); T = unit(np.gradient(C, axis=0)); t = np.linspace(0, math.pi / 2, 7)[1:]; r0, r1 = R[0].mean() * cap * 2, R[-1].mean() * cap * 2
    A = [C[0] - T[0] * r0 * math.sin(k) for k in t[::-1]]; B = [C[-1] + T[-1] * r1 * math.sin(k) for k in t]; C2 = np.vstack([A, C, B]); R2 = np.vstack([[R[0] * max(math.cos(k), .02) for k in t[::-1]], R, [R[-1] * max(math.cos(k), .02) for k in t]]); return loft(C2, R2, m, (0, 1, 0), 1)
def ball(c, r, m=20, k=12):
    r = np.broadcast_to(np.asarray(r, float), (3,)); a = np.linspace(0, 2 * math.pi, m, endpoint=False); V = [(0, 0, -1)]
    for i in range(1, k): p = -math.pi / 2 + math.pi * i / k; V += [(math.cos(p) * math.cos(b), math.cos(p) * math.sin(b), math.sin(p)) for b in a]
    V.append((0, 0, 1)); F = [(0, 1 + (j + 1) % m, 1 + j) for j in range(m)] + [(1 + i * m + j, 1 + i * m + (j + 1) % m, 1 + (i + 1) * m + (j + 1) % m, 1 + (i + 1) * m + j) for i in range(k - 2) for j in range(m)]; e = len(V) - 1
    return np.array(V) * r + np.asarray(c, float), F + [(e, 1 + (k - 2) * m + j, 1 + (k - 2) * m + (j + 1) % m) for j in range(m)]
def lathe(P, m=32):
    P = np.asarray(P, float); a = np.linspace(0, 2 * math.pi, m, endpoint=False); V = np.vstack([np.c_[np.cos(a) * r, np.sin(a) * r, np.full(m, z)] for r, z in P]); return V, [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(len(P) - 1) for j in range(m)] + [tuple(range(m))[::-1], tuple((len(P) - 1) * m + j for j in range(m))]
def torus(R, r, z, m=48, k=14):
    a, b = np.linspace(0, 2 * math.pi, m, endpoint=False), np.linspace(0, 2 * math.pi, k, endpoint=False); V = np.array([((R + r * math.cos(q)) * math.cos(p), (R + r * math.cos(q)) * math.sin(p), z + r * math.sin(q)) for p in a for q in b]); return V, [(i * k + j, ((i + 1) % m) * k + j, ((i + 1) % m) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(m) for j in range(k)]
def box(x0, y0, z0, x1, y1, z1): return np.array([(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], float), [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
