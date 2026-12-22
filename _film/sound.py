"""The sound of the film: an own small piano piece in three-four, played on a sampled upright, and the sounds of the farm,
each set to the frame where it happens.   python _film/sound.py  -> out/sound.wav (-14 LUFS), out/sound.png"""
import os, sys, subprocess, math
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, stft, istft
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); SRC, OUT = os.path.join(HERE, "audio"), os.path.join(HERE, "out"); R = 48000
from film import START, END, LEAD, BEAT, Torkan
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
BARS = ["Bm", "G", "Asus", "D", "A/C#", "Bm", "G", "D/F#", "Em", "G", "A", "Bm", "G", "Asus", "A", "DD", "GG", "Bm", "G", "DD"]
TUNE = {0: [(1, "F#5"), (2, "E5")], 1: [(0, "D5"), (2, "B4")], 2: [(0, "A4"), (1.5, "B4"), (2, "E5")], 3: [(0, "F#5"), (2, "E5")], 4: [(0, "E5"), (1, "C#5"), (2, "A4")], 5: [(0, "D5"), (2, "C#5"), (2.5, "B4")], 6: [(0, "B4"), (2, "D5")], 7: [(0, "A4"), (1, "D5"), (2, "F#5")], 8: [(0, "G5"), (1.5, "F#5"), (2, "E5")], 9: [(0, "D5"), (2, "B4")], 10: [(0, "C#5"), (1, "E5"), (2, "A5")], 11: [(0, "F#5"), (2, "E5"), (2.5, "D5")], 12: [(0, "B4"), (1, "D5"), (2, "G5")], 13: [(0, "E5"), (2, "F#5"), (2.5, "E5")], 14: [(0, "E5"), (2, "C#5"), (2.5, "E5")], 15: [(0, "F#5"), (0, "A5"), (2, "E5")], 16: [(0, "D5"), (0, "G5"), (1, "B5"), (2, "A5")], 17: [(0, "F#5"), (2, "E5"), (2.5, "D5")], 18: [(0, "E5"), (1, "D5"), (2, "C#5")], 19: [(0, "D5"), (.12, "F#5"), (1.5, "A5"), (2, "D6")]}
FORCE = [.36, .38, .42, .46, .46, .46, .45, .46, .48, .50, .52, .52, .54, .55, .46, .72, .72, .62, .56, .52]
def piano():
    o = np.zeros((N + 4 * R, 2)); bar = 3 * BEAT; hum = lambda: rng.normal(0, .007)
    for b, c in enumerate(BARS):
        t, v, K = b * bar, FORCE[b], CH[c].split(); last = b == 19; hold = 4.4 if last else bar
        full = b in (15, 16); beats = [(0, 0), (1.5, 2)] if b < 2 else [(0, 0), (1, 1), (2, 2)] if b == 2 else [(0, 0)] if b == 14 else [(0, 0), (.5, 1), (1, 2), (1.5, 3), (2, 4), (2.5, 3)] if full or b == 17 else [(0, 0), (.5, 1), (1, 2), (1.5, 3), (2, 2)] if b >= 7 else [(0, 0), (1, 2), (1.5, 3), (2, 1)] if not last else [(0, 0), (.5, 1), (1, 2), (1.5, 3), (2, 4)]
        for q, i in beats: put(o, note(K[i], hold - q * BEAT + (.2 if i else .5), v * (.92 if i == 0 else .60) * rng.uniform(.93, 1.05)), t + q * BEAT + hum(), -1.5, -.14)
        if full: put(o, note(K[0][:-1] + str(int(K[0][-1]) + 1), hold, v * .55), t + .01, -4, -.1)
        for j, (q, n) in enumerate(TUNE[b]):
            nx = [p for p, _ in TUNE[b] if p > q + .3]; d = ((nx[0] if nx else 3) - q) * BEAT + .45; tap = b == 14 and q == 0; put(o, note(n, 4.2 if last else d, v * (1.05 if q == 0 else .92) * (.7 if tap else 1) * rng.uniform(.96, 1.05)), t + q * BEAT + hum() + .012, 0, .12)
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

def rustle(rate):
    """A leaf turned slowly: a recorded page, a breath of air as it goes over, and the soft landing on the other side."""
    x = band(load("leaf").mean(1), 320); q = np.arange(0, len(x) - 2, rate); i = q.astype(int); x = x[i] * (1 - (q - i)) + x[i + 1] * (q - i); x = x / np.sqrt((x[int(.5 * R):int(1.25 * R)] ** 2).mean()) * .05; t = np.arange(int(2.2 * R)) / R
    air = band(rng.normal(0, 1, len(t)), 420, 2300) * (np.exp(-((t - 1.02) / .30) ** 2) * .032 + np.exp(-((t - 1.66) / .16) ** 2) * .026); land = np.r_[np.zeros(int(1.76 * R)), hiss(.20, 110, 620, .014, .045) * .26]; return plus((1, x), (1, air), (1, land))
def lid():
    """The stiff cover: cloth against the table, air under the board, a dull knock when it lies down. 2.3 s, the knock at 1.93."""
    n = int(2.3 * R); t = np.arange(n) / R; cl = band(rng.normal(0, 1, n), 700, 3000) * (np.exp(-((t - .16) / .10) ** 2) * .05 + np.exp(-((t - 1.0) / .45) ** 2) * .012); air = band(rng.normal(0, 1, n), 140, 900) * np.exp(-((t - 1.15) / .42) ** 2) * .06; kn = np.zeros(n); k = plus((.34, tone(118, 74, .30, .055, .003)), (.20, hiss(.16, 150, 900, .003, .030)), (.05, hiss(.06, 1200, 4200, .001, .010))); i = int(1.92 * R); kn[i:i + len(k)] = k[:n - i]; return cl + air + kn
def scene():
    """Everything but the music."""
    o = np.zeros((N, 2)); T = START; S = lambda n, t: T[n] + t; x = .3
    birds = bed("birds", much=.55, lo=1100, song=True) * curve((0, -12), (3, -9), (7, -9), (12, -7), (13.8, -5), (16, -6), (17, -10), (26, -10), (33.6, -10), (35, -14), (39.5, -10), (41, -5), (47.5, -5), (END, -12))
    wind = band(bed("wind"), 90, 5000) * curve((0, -11), (2, -7), (7, -9), (12, -15), (22, -13), (28, -12), (33, -10), (35, -17), (41, -15), (END, -26))
    crick = bed("crickets", much=.4, lo=2500) * curve((0, -30), (.6, -12), (6.6, -12), (7.4, -22), (11.7, -26), (12.2, -80), (40.6, -80), (43, -23), (47, -23), (END, -32))
    st = bed("stream"); pond = band(st, 160, 1500) * curve((0, -80), (11.6, -80), (12.4, -8), (16.5, -8), (17.2, -80), (40.4, -80), (42, -17), (47, -17), (END, -26)) * (1 + .5 * np.sin(1.45 * (np.arange(N) / R - LEAD - T["pond"])) ** 3)[:, None]
    jet = (band(st, 900) * .8 + band(np.roll(bed("rain"), 3 * R, 0), 1200) * .9) * curve((0, -80), (34.75, -80), (35.0, -18), (36.0, -5), (38.4, -4), (40.5, -7), (41.4, -22), (44, -36), (45, -80), (END, -80))
    ra = band(bed("rain"), 250) * curve((0, -80), (21.3, -80), (22.2, -15), (26, -15), (27, -22), (29.5, -20), (30.9, -5), (33.2, -5), (34.0, -28), (34.6, -80), (END, -80)); ra = ra * [.55, 1.25]; o += (birds + wind + crick * [1.1, .8]) * curve((-LEAD, -7), (-1.6, -6), (.1, 0)) + pond + jet * [1.1, .9] + ra
    for i, n in enumerate(list(T)[1:]): put(o, rustle((1., .93, 1.06, .97, 1.03, .92, .98)[i]), T[n] - 1.04, -7.5, .06)           # its loudest moment as the leaf stands on end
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
    put(o, tap(), S("beslut", .80), -10, .35); on = S("beslut", 1.30)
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
    duck = curve((0, 0), (1.3, -1.5), (3.8, -1.5), (4.2, 0), (34.2, 0), (34.35, -4), (34.7, -3), (35.6, 0), (END, 0)); m *= duck; x = m + s; w = curve((-LEAD, -30), (-LEAD + .35, 0), (END - 1.9, 0), (END - .7, -9), (END - .08, -34), (END, -60)); x, m, s = x * w, m * w, s * w; write(m, p("music.wav")); write(s, p("scene.wav")); write(x, p("mix.wav")); g = -14. - loud(p("mix.wav"))[0]
    q = db(g); look(m * q, s * q, x * q, p("sound.png"))
    for _ in range(3): write(x, p("sound.wav"), ("-af", "volume=%.2fdB,alimiter=limit=0.75:level=false:attack=4:release=120" % g)); I, L, P = loud(p("sound.wav")); g += -14. - I
    print("piano %.1f, farm %.1f before mastering (+%.1f dB); film: %.1f LUFS, range %.1f LU, true peak %.1f dBTP" % (loud(p("music.wav"))[0], loud(p("scene.wav"))[0], g, I, L, P))
if __name__ == "__main__": main()
