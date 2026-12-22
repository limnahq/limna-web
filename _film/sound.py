"""The sound of the film: an own small piano piece in three-four, played on a sampled upright, and the sounds of the farm,
each set to the frame where it happens.   python _film/sound.py  -> out/sound.wav (-14 LUFS), out/sound.png"""
import os, sys, subprocess, math
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, stft, istft
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); SRC, OUT = os.path.join(HERE, "audio"), os.path.join(HERE, "out"); R = 48000
from film import START, END, LEAD, BEAT, TIME, MARK, ZOOM, Torkan
from book import TURNS, leaf as sheet, SG, VG
TAP, OPEN = 21, 22                                                    # the bar in which the thumb comes down, and the one that begins as the water lands
N = int((LEAD + END) * R); rng = np.random.default_rng(12)
def load(n): return np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", os.path.join(SRC, n + ".ogg"), "-ac", "2", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
def band(x, lo=None, hi=None, order=2): return sosfilt(butter(order, [lo, hi] if lo and hi else (lo or hi), "bandpass" if lo and hi else "highpass" if lo else "lowpass", fs=R, output="sos"), x, axis=0)
def db(v): return 10 ** (v / 20)
def curve(*P):
    """Level over the whole film from points (second, dB)."""
    t, v = zip(*P); return db(np.interp(np.arange(N) / R - LEAD, t, v))[:, None]
def put(mix, x, t, gain=0., pan=0.):
    x = np.column_stack([x, x]) if x.ndim == 1 else x; i = int(round((t + LEAD) * R)); j = max(0, -i); i = max(i, 0); n = min(len(x) - j, len(mix) - i)
    if n > 0: mix[i:i + n] += x[j:j + n] * db(gain) * [math.cos((pan + 1) * math.pi / 4) * 1.414, math.sin((pan + 1) * math.pi / 4) * 1.414]
def even(x, much, T=.35):
    """Ride the level: loud stretches down, quiet ones up. much = 0 leaves it, 1 makes it quite even."""
    e = np.sqrt(np.maximum(sosfilt(butter(1, 1 / T, "lowpass", fs=R, output="sos"), (x[::-1] ** 2).mean(1))[::-1], 1e-12)); e = np.maximum(e, np.sqrt(np.maximum(sosfilt(butter(1, 1 / T, "lowpass", fs=R, output="sos"), (x ** 2).mean(1)), 1e-12))); return x * ((np.median(e) / (e + .25 * np.median(e))) ** much)[:, None]
def clean(x):
    """Keep the song, lower the hiss between: each pitch is let through only where it rises above its own usual level."""
    f, t, Z = stft(x.T, R, nperseg=2048, noverlap=1536); a = np.abs(Z).mean(0); a = (a + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 3; fl = np.percentile(a, 40, axis=1, keepdims=True); g = np.clip((a / (fl + 1e-12) - 1.6) / 2.4, .12, 1); return istft(Z * g, R, nperseg=2048, noverlap=1536)[1].T[:len(x)]
def bed(n, t0=0., level=-23., much=0., lo=None, song=False):
    """A recording, laid from t0 to the end, brought to the same level first."""
    x = load(n); x = band(x, lo) if lo else x; x = clean(x) if song else x; x = even(x, much) if much else x; x = x / (np.sqrt((x ** 2).mean()) + 1e-9) * db(level); o = np.zeros((N, 2)); i = int(t0 * R); f = R // 2; w = np.linspace(0, 1, f)[:, None]
    while i < N: y = x.copy(); y[:f] *= w ** .5; y[-f:] *= w[::-1] ** .5; m = min(len(y), N - i); o[i:i + m] += y[:m]; i += len(y) - f
    return o

# ---------------------------------------------------------------- the piano
PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def midi(n): return PC[n[0]] + (n[1] == "#") + 12 * (int(n[-1]) + 1)
HAVE = {midi(a) + 12: a.replace("#", "s") for a in "A0 B0 C#1 D#1 F1 G1 A1 B1 C#2 D#2 F2 G2 A2 B2 C#3 D#3 F3 G3 A3 B3 C#4 D#4 F4 G4 A4 B4 C#5 D#5 F5".split()}; _P = {}       # the library counts octaves from the lowest A, one below the usual
def note(n, dur, vel):
    """One key: the nearest recorded string, moved at most a semitone, darker when played softly, held by the pedal for dur seconds."""
    m = midi(n); s = min(HAVE, key=lambda h: (abs(h - m), h)); 
    if s not in _P: x = load("piano-" + HAVE[s]); i = int(np.argmax(np.abs(x).max(1) > .02 * np.abs(x).max())); x = x[max(i - 60, 0):]; _P[s] = x / np.abs(x).max() ** .4 / (band(x[:R], 120) ** 2).mean() ** .3 * .10 ** .6
    x = _P[s]; r = 2 ** ((m - s) / 12)
    if m != s: q = np.arange(0, len(x) - 2, r); i = q.astype(int); f = (q - i)[:, None]; x = x[i] * (1 - f) + x[i + 1] * f
    k = min(int((dur + .7) * R), len(x)); x = x[:k].copy(); e = np.minimum(1, np.maximum(0, (dur + .7 - np.arange(k) / R) / .7)) ** 1.6; return band(x * e[:, None], None, 1500 + 5200 * vel) * vel ** 1.25
#        chord of each bar: bass, then the notes broken over it
CH = {"Bm": "B2 F#3 B3 D4 F#4", "G": "G2 D3 G3 B3 D4", "Asus": "A2 E3 A3 D4 E4", "D": "D3 A3 D4 F#4 A4", "A/C#": "C#3 A3 C#4 E4 A4", "D/F#": "F#2 D3 A3 D4 F#4", "Em": "E3 B3 E4 G4 B4", "A": "A2 E3 A3 C#4 E4", "G/B": "B2 G3 B3 D4 G4", "DD": "D2 A2 D3 F#3 A3", "GG": "G2 D3 G3 B3 D4"}
BARS = ["Bm", "G", "Asus", "A", "D", "A/C#", "Bm", "G", "D/F#", "Em", "G", "A", "Bm", "G", "D/F#", "Asus", "Bm", "G", "Em", "A", "Asus", "A", "DD", "GG", "Bm", "G", "D/F#", "Em", "G", "Asus", "DD"]
TUNE = [[(1, "F#5"), (2, "E5")], [(0, "D5"), (2, "B4")], [(0, "A4"), (1.5, "B4"), (2, "E5")], [(0, "C#5"), (2, "E5")],                                                       # the drought
        [(0, "F#5"), (2, "E5")], [(0, "E5"), (1, "C#5"), (2, "A4")], [(0, "D5"), (2, "C#5"), (2.5, "B4")],                                                                    # the app
        [(0, "B4"), (2, "D5")], [(0, "A4"), (1, "D5"), (2, "F#5")], [(0, "G5"), (1.5, "F#5"), (2, "E5")],                                                                     # the pond
        [(0, "D5"), (2, "B4")], [(0, "C#5"), (1, "E5"), (2, "A5")], [(0, "F#5"), (2, "E5"), (2.5, "D5")],                                                                     # the sensor
        [(0, "B4"), (1, "D5"), (2, "G5")], [(0, "F#5"), (2, "A5")], [(0, "E5"), (2, "D5")],                                                                                   # the crop
        [(1, "F#5"), (2, "E5")], [(0, "D5"), (1, "B4"), (2, "D5")], [(0, "G5"), (2, "E5")], [(0, "E5"), (2, "F#5"), (2.5, "E5")],                                             # the days ahead
        [(0, "E5"), (2, "D5")], [(0, "C#5"), (2, "C#5"), (2.5, "E5")], [(0, "F#5"), (0, "A5"), (2, "E5")], [(0, "D5"), (0, "G5"), (1, "B5"), (2, "A5")],                      # the decision, and the water
        [(0, "F#5"), (2, "E5"), (2.5, "D5")], [(0, "B4"), (2, "D5")], [(0, "A4"), (1, "D5"), (2, "F#5")], [(0, "G5"), (1.5, "F#5"), (2, "E5")], [(0, "D5"), (2, "B4")], [(0, "A4"), (1.5, "C#5"), (2, "E5")], [(0, "D5"), (.12, "F#5"), (1.5, "A5"), (2, "D6")]]      # the evening; the last chord as the real mark stands there
FORCE = [.36, .37, .40, .42, .46, .46, .46, .45, .46, .48, .48, .50, .50, .50, .52, .50, .44, .48, .52, .54, .50, .42, .72, .72, .62, .54, .52, .50, .45, .43, .50]
def piano():
    o = np.zeros((N + 4 * R, 2)); bar = 3 * BEAT; hum = lambda: rng.normal(0, .007)
    for b, c in enumerate(BARS):
        t, v, K = b * bar, FORCE[b], CH[c].split(); last = b == len(BARS) - 1; hold = 4.4 if last else bar
        full = b in (OPEN, OPEN + 1); beats = [(0, 0), (1.5, 2)] if b < 2 or b in (16, 28) else [(0, 0), (1, 1), (2, 2)] if b in (2, 3, 17, 20, 29) else [(0, 0)] if b == TAP else [(0, 0), (.5, 1), (1, 2), (1.5, 3), (2, 4), (2.5, 3)] if full or b == OPEN + 2 else [(0, 0), (.5, 1), (1, 2), (1.5, 3), (2, 2)] if b >= 7 else [(0, 0), (1, 2), (1.5, 3), (2, 1)] if not last else [(0, 0), (.5, 1), (1, 2), (1.5, 3), (2, 4)]
        for q, i in beats: put(o, note(K[i], hold - q * BEAT + (.2 if i else .5), v * (.92 if i == 0 else .60) * rng.uniform(.93, 1.05)), t + q * BEAT + hum(), -1.5, -.14)
        if full: put(o, note(K[0][:-1] + str(int(K[0][-1]) + 1), hold, v * .55), t + .01, -4, -.1)
        for j, (q, n) in enumerate(TUNE[b]):
            nx = [p for p, _ in TUNE[b] if p > q + .3]; d = ((nx[0] if nx else 3) - q) * BEAT + .45; tap = b == TAP and q == 0; put(o, note(n, 4.2 if last else d, v * (1.05 if q == 0 else .92) * (.7 if tap else 1) * rng.uniform(.96, 1.05)), t + q * BEAT + hum() + .012, 0, .12)
    for q, k, v in ((-2, "F#3", .24), (-1, "B3", .26), (-.5, "D4", .28)): put(o, note(k, -q * BEAT + .9, v), q * BEAT, -1.5, -.1)        # three soft notes as the book is opened
    n = int(1.9 * R); w = rng.normal(0, 1, (n, 2)) * np.exp(-np.arange(n) / R / .42)[:, None]; w = band(band(w, 180, None), None, 4200); w /= np.sqrt((w ** 2).sum(0)); wet = np.column_stack([fftconvolve(o[:, i], w[:, i])[:len(o)] for i in (0, 1)]); return (o + .20 * np.roll(wet, int(.018 * R), 0))[:N]

# ---------------------------------------------------------------- small sounds made by hand
def env(n, a, d): t = np.arange(n) / R; return np.minimum(t / a, 1) * np.exp(-np.maximum(t - a, 0) / d)
def tone(f0, f1, dur, d, a=.002): n = int(dur * R); t = np.arange(n) / R; f = f1 + (f0 - f1) * np.exp(-t / (dur * .22)); return np.sin(2 * np.pi * np.cumsum(f) / R) * env(n, a, d)
def hiss(dur, lo, hi, a, d): n = int(dur * R); return band(rng.normal(0, 1, n + 2000), lo, hi)[2000:] * env(n, a, d)
def plus(*P):
    """Sum of (level, sound) of different lengths."""
    o = np.zeros(max(len(x) for _, x in P))
    for g, x in P: o[:len(x)] += g * x
    return o
def drip(p=1.): return plus((.55, tone(520 * p, 980 * p, .16, .030)), (.30, tone(250, 170, .12, .025)), (.10, hiss(.05, 1500, 6000, .001, .008)))                       # a drop on dry earth
def plink(f): return plus((.5, tone(f, f, .5, .10, .003)), (.18, tone(f * 2.76, f * 2.76, .2, .03)), (.05, hiss(.02, 2000, 7000, .0005, .004)))                     # a small wooden bar
def tap(): return plus((.9, tone(210, 120, .16, .030, .001)), (.22, hiss(.05, 700, 3800, .0006, .007)), (.12, tone(1250, 1100, .05, .008)))                      # a thumb on glass
def sniff(k): return hiss(.12, 900, 3600, .030, .028) * (.10 if k % 2 else .15)
def clack(): return plus((.16, hiss(.05, 1800, 6500, .0005, .006)), (.10, tone(1720, 1700, .09, .016, .0005)), (.06, tone(3120, 3100, .06, .010, .0005)))
def spurt(): return .20 * hiss(.30, 2200, 9500, .010, .075)
def lap(): n = int(1.1 * R); t = np.arange(n) / R; e = np.sin(np.pi * np.clip(t / 1.1, 0, 1)) ** 2 * (1 + .5 * np.sin(2 * np.pi * (5 + 3 * t) * t)); return band(rng.normal(0, 1, n), 260, 1500) * e * .10
def bubble(f): return tone(f, f * 1.9, .09, .022, .004) * .35

def rustle(i):
    """The leaf after shot i, for as long as it is on its way: a recorded page, more of it and more air the faster the paper goes, and the soft landing."""
    K = TURNS[i]; D = K.pre + K.post; f = 60; P = np.array([sheet(i, a / (D * f)).P.reshape(len(SG), len(VG), 3)[-1, [0, 6, -1]] for a in range(int(D * f) + 1)]); v = np.linalg.norm(np.diff(P, axis=0), axis=2).max(1) * f; v = np.convolve(np.pad(v, 4, mode="edge"), np.ones(9) / 9, "valid"); n = int((D + .5) * R); t = np.arange(n) / R; v = np.interp(t, (np.arange(len(v)) + .5) / f, v, right=0.) * (t < D)
    x = band(load("leaf").mean(1), 320); rate = (1., .93, 1.05, .90, 1.04, .96, .86)[i]; q = np.arange(0, len(x) - 2, rate); k = q.astype(int); x = x[k] * (1 - (q - k)) + x[k + 1] * (q - k); a, b = int(.35 * R), int(1.45 * R); g = x[a:b]; e = np.sqrt(np.convolve(g ** 2, np.ones(2400) / 2400, "same") + 1e-9); g = g / (e + .3 * e.mean()); w = int(.18 * R); L = len(g); o = np.zeros(n + L); s, r = 0, np.random.default_rng(40 + i)
    ramp = np.ones(L); ramp[:w] = np.linspace(0, 1, w) ** .5; ramp[-w:] = ramp[:w][::-1]
    while s < n: o[s:s + L] += (g if r.random() < .6 else g[::-1]) * ramp; s += L - w                         # the grain of the paper, for as long as it takes
    o = o[:n] / np.sqrt((o[:n] ** 2).mean()); u = v / 2.2; paper = o * .032 * np.minimum(u, 1.3) ** 1.25; air = band(r.normal(0, 1, n), 380, 2100) * .030 * np.minimum(u, 1.3) ** 2
    if K.stir: air = air * (1 + .8 * np.sin(9.5 * t) ** 2) + band(r.normal(0, 1, n), 160, 900) * .05 * np.exp(-((t - D * .36) / .55) ** 2); paper = paper * (.7 + .8 * np.sin(9.5 * t + .6) ** 4)
    grip = hiss(.16, 1100, 5200, .012, .035) * .16; o = paper + air; o[:len(grip)] += grip; k = int((D - .10) * R); land = hiss(.22, 110, 640, .018, .05) * .24; o[k:k + len(land)] += land[:n - k]; return o
def stroke(dur, lo, hi):
    """A brush drawn over paper: it is set down, follows, and is lifted."""
    n = int(dur * R); t = np.arange(n) / R; e = np.minimum(t / (.22 * dur), 1) * np.minimum((dur - t) / (.40 * dur), 1); return band(rng.normal(0, 1, n), lo, hi) * np.clip(e, 0, 1) ** 1.3 * (1 + .35 * np.interp(t, np.linspace(0, dur, max(4, int(dur * 26))), rng.normal(0, 1, max(4, int(dur * 26))))) * .10
def lid():
    """The stiff cover: cloth against the table, air under the board, a dull knock when it lies down. 2.3 s, the knock at 1.93."""
    n = int(2.3 * R); t = np.arange(n) / R; cl = band(rng.normal(0, 1, n), 700, 3000) * (np.exp(-((t - .16) / .10) ** 2) * .05 + np.exp(-((t - 1.0) / .45) ** 2) * .012); air = band(rng.normal(0, 1, n), 140, 900) * np.exp(-((t - 1.15) / .42) ** 2) * .06; kn = np.zeros(n); k = plus((.34, tone(118, 74, .30, .055, .003)), (.20, hiss(.16, 150, 900, .003, .030)), (.05, hiss(.06, 1200, 4200, .001, .010))); i = int(1.92 * R); kn[i:i + len(k)] = k[:n - i]; return cl + air + kn
def scene():
    """Everything but the music."""
    o = np.zeros((N, 2)); T = START; S = lambda n, t: T[n] + TIME[n][0] + t * TIME[n][1]; Z = T["slutet"] + ZOOM[0]; gone = curve((-LEAD, 0), (Z + .4, 0), (Z + 3.4, -26), (Z + 4.8, -60), (END, -80))          # the farm goes quiet as its picture is painted over
    birds = bed("birds", much=.55, lo=1100, song=True) * curve((0, -12), (4, -9), (9.4, -9), (16.6, -7), (19.5, -5), (22.5, -6), (24.5, -11), (35.5, -11), (37, -14), (48, -10), (51, -14), (55.5, -10), (58, -8), (62.6, -8), (63.2, -11), (END, -10))
    wind = band(bed("wind"), 90, 5000) * curve((0, -11), (3, -7), (9, -9), (16.6, -15), (31, -13), (37.4, -9), (38.6, -6), (40, -11), (47, -10), (51, -17), (58, -15), (END, -15))
    crick = bed("crickets", much=.4, lo=2500) * curve((0, -30), (.6, -12), (8.6, -12), (10, -22), (15.8, -26), (17.4, -80), (57.4, -80), (60, -23), (END, -23))
    st = bed("stream"); pond = band(st, 160, 1500) * curve((0, -80), (15.8, -80), (17.6, -8), (22.8, -8), (24.8, -80), (56.8, -80), (59.4, -17), (END, -17)) * (1 + .5 * np.sin(1.45 * (np.arange(N) / R - LEAD - T["pond"])) ** 3)[:, None]
    on = S("beslut", 1.30); jet = (band(st, 900) * .8 + band(np.roll(bed("rain"), 3 * R, 0), 1200) * .9) * curve((0, -80), (on - .15, -80), (on + .1, -18), (on + 1.1, -5), (on + 3.6, -4), (56.6, -7), (58.6, -20), (61, -34), (62.6, -80), (END, -80))
    q = lambda t: S("veckan", t); ra = band(bed("rain"), 250) * curve((0, -80), (30.6, -80), (32., -15), (37, -15), (39, -22), (q(3.1), -20), (q(4.5), -5), (46.9, -5), (48.2, -26), (49.4, -80), (END, -80)); ra = ra * [.55, 1.25]; o += ((birds + wind + crick * [1.1, .8]) * curve((-LEAD, -7), (-1.6, -6), (.1, 0)) + pond + jet * [1.1, .9] + ra) * gone
    for i, n in enumerate(list(T)[1:]): put(o, rustle(i), T[n] - TURNS[i].pre, -5.5, .06)
    for a, b, c in ((0, .05, .3), (.05, .16, 1.), (.17, .30, 1.), (.31, .47, 1.), (.50, .57, .8), (.58, .63, .7), (.64, .74, .9), (.75, .78, .5), (.79, .88, .9), (.89, 1., .9)): m = MARK[1] - MARK[0]; put(o, stroke(max(.16, (b - a) * m * 1.05), 1100, 4600), T["slutet"] + MARK[0] + a * m, -9 + 4 * (c - 1), -.05 + .3 * a)       # the mark is painted
    for i, (a, d) in enumerate(((.95, .62), (1.38, .55), (1.75, .70), (2.22, .60), (2.62, .78), (3.10, .70))): put(o, stroke(d, 420, 2900), Z + a, -2 - .7 * i, (-.25, .3, -.35, .2, -.1, .35)[i])                           # and the page painted over, in broad strokes
    put(o, lid(), -1.68, -1.5, -.15)                                                          # the farm is heard from inside the book, and comes out when it is opened
    for i, d in enumerate(Torkan.DROPS): put(o, drip([1., 1.12, .94, 1.05, .88][i]), S("torkan", d + .47), -12, -.1)
    put(o, hiss(1.1, 200, 1400, .35, .22) * .10, S("appen", 0.), -8, .3)                                                                                      # the sleeve as the phone comes up
    for t, f in ((1.06, 587.33), (1.34, 739.99), (1.46, 880.), (1.58, 987.77), (1.88, 1174.66)): put(o, plink(f), S("appen", t), -16, .35)
    for t in (.7, 2.4, 3.3, 4.4): put(o, lap(), S("pond", t) - .3, 0, .4)
    for t, f in ((1.15, 640), (2.9, 520), (3.02, 760), (4.1, 600)): put(o, bubble(f), S("pond", t), -17, .45)
    for a, b in ((.70, 1.45), (1.75, 2.6), (3.4, 4.2)):
        for k, t in enumerate(np.arange(a, b - .05, math.pi / 13)): put(o, sniff(k), S("sensorn", t), -7, .45)
    for t, g in ((.45, 0), (.73, -2), (1.01, -4), (1.70, -3), (3.70, -3)): put(o, plus((1, tone(146.83, 146.83, 1.4, .34, .05)), (.3, tone(293.66, 293.66, 1.0, .22, .04))), S("sensorn", t), -21 + g, .25)      # the rings
    r = np.random.default_rng(5)
    for t in np.arange(.5, 4.6, .27): put(o, bubble(r.uniform(520, 1050)), S("groda", t + r.uniform(-.08, .08)), -23 + r.uniform(-4, 2), .2)
    put(o, plus((1, plink(1174.66)), (.5, plink(1760.))), S("veckan", 2.80), -14, .0)
    put(o, tap(), S("beslut", .80), -10, .35)
    for i in range(int((T["slutet"] + 2.6 - on) * 3.3)):                                                                                                       # the gun, a little more than three beats a second
        t = on + (i + .25) / 3.3; g = -4 + 2 * min(i / 6, 1) - max(0, t - T["slutet"] + .4) * 11; put(o, clack(), t, g, -.35); put(o, spurt(), t + .015, g - 3, -.2)
    return o

def loud(p):
    e = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", p, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr.split("Summary:")[1]; g = lambda k: float(e.split(k)[1].split()[0]); return g("I:"), g("LRA:"), g("Peak:")
def write(x, p, extra=()): subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", *extra, "-ar", str(R), "-c:a", "pcm_s24le", p], input=x.astype(np.float32).tobytes(), check=True)
def look(m, s, x, p):
    """A picture of the sound: music, farm and mix over time, with the shots marked."""
    import cv2; w, h = 1920, 230; A = np.full((3 * h + 40, w, 3), 244, np.uint8); k = len(x) // w
    for i, (n, y, c) in enumerate((("piano", m, (81, 84, 31)), ("farm", s, (70, 130, 170)), ("film", x, (40, 40, 40)))):
        q = np.abs(y[:k * w]).max(1).reshape(w, k); a = np.minimum(q.max(1) / .9, 1) * (h / 2 - 8); b = np.minimum(np.sqrt((y[:k * w] ** 2).mean(1).reshape(w, k).mean(1)) / .9, 1) * (h / 2 - 8); o = 30 + i * h + h // 2
        for u in range(w): cv2.line(A, (u, int(o - a[u])), (u, int(o + a[u])), tuple(int(255 - (255 - v) * .45) for v in c), 1); cv2.line(A, (u, int(o - b[u])), (u, int(o + b[u])), c, 1)
        cv2.putText(A, n, (8, o - h // 2 + 20), 0, .55, (20, 20, 20), 1, cv2.LINE_AA)
    for n, t in START.items(): u = int((t + LEAD) / (END + LEAD) * w); cv2.line(A, (u, 0), (u, A.shape[0]), (60, 60, 200), 1); cv2.putText(A, "%s %.1f" % (n, t), (u + 5, 18), 0, .5, (60, 60, 200), 1, cv2.LINE_AA)
    cv2.imwrite(p, A)
def main():
    from concurrent.futures import ProcessPoolExecutor
    os.makedirs(OUT, exist_ok=True); p = lambda n: os.path.join(OUT, n)
    with ProcessPoolExecutor(2) as ex: m, s = ex.submit(piano), ex.submit(scene); m, s = m.result(), s.result()
    write(m * .3, p("music.wav")); a = loud(p("music.wav"))[0]; m *= db(-20.5 - a) * .3
    duck = curve((0, 0), (1.7, -1.5), (4.6, -1.5), (5.1, 0), (51.0, 0), (51.15, -4), (51.5, -3), (52.4, 0), (END, 0)); m *= duck; x = m + s; w = curve((-LEAD, -30), (-LEAD + .35, 0), (END - 1.9, 0), (END - .7, -9), (END - .08, -34), (END, -60)); x, m, s = x * w, m * w, s * w; write(m, p("music.wav")); write(s, p("scene.wav")); write(x, p("mix.wav")); g = -14. - loud(p("mix.wav"))[0]
    q = db(g); look(m * q, s * q, x * q, p("sound.png"))
    for _ in range(3): write(x, p("sound.wav"), ("-af", "volume=%.2fdB,alimiter=limit=0.75:level=false:attack=4:release=120" % g)); I, L, P = loud(p("sound.wav")); g += -14. - I
    print("piano %.1f, farm %.1f before mastering (+%.1f dB); film: %.1f LUFS, range %.1f LU, true peak %.1f dBTP" % (loud(p("music.wav"))[0], loud(p("scene.wav"))[0], g, I, L, P))
if __name__ == "__main__": main()
