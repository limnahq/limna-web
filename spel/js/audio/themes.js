// The tune book of Törstarp. Ten original melodies in the manner of Swedish
// visor, gånglåtar, polskor and schottisar, written as scale steps so that the
// same tune can be played in another colour (a dry week turns major to dorian).
//
//   1..7   scale step      '  octave up   ,  octave down     b7  lowered step
//   :n     length in eighths (default 1)    r  rest           |  bar line
//
// Chords are diatonic scale steps, one or two per bar ("4 5"); 57 = with seventh.
//
// One little figure runs through the whole book: "droppen", a short high note
// that falls to a longer low one (5:1 1:3). It opens the title tune, ends
// phrases elsewhere, and is what the kalimba answers with in the pauses.

export const SCALES = {
  dur: [0, 2, 4, 5, 7, 9, 11],
  mixo: [0, 2, 4, 5, 7, 9, 10],
  lydisk: [0, 2, 4, 6, 7, 9, 11],
  dorisk: [0, 2, 3, 5, 7, 9, 10],
  moll: [0, 2, 3, 5, 7, 8, 10],
};

const T = {
  // Title. A drop falls, the rings spread.
  torstarp: {
    name: 'Törstarp', root: 67, scale: 'dur', meter: 8, bpm: 76, swing: 0.5, feel: 'visa',
    A: `5:1 1:3 2:1 3:3 | 5:1 6,:3 1:1 3:3 | 6:1 4:3 3:1 1:3 | 2:5 r:3
        5:1 1:3 2:1 3:3 | 6:1 3:3 5:1 6:3 | 1':2 6:1 5:1 4:1 3:1 2:2 | 1:5 r:3`,
    a: '1 | 6 | 4 | 5 | 1 | 6 | 4 57 | 1',
    B: `3:2 6:2 5:1 3:3 | 2:2 4:2 3:1 2:1 1:2 | 2:3 5,:1 7,:2 2:2 | 3:6 r:2
        3:2 6:2 7:1 1':3 | 6:2 5:1 4:1 3:2 1:2 | 4:1 2:3 3:1 7,:3 | 1:6 r:2`,
    b: '6 | 2 | 5 | 1 | 6 | 4 | 2 5 | 1',
  },
  // Still water at dusk. A slow waltz that never quite lands.
  vattenspegeln: {
    name: 'Vattenspegeln', root: 65, scale: 'lydisk', meter: 6, bpm: 80, swing: 0.5, feel: 'vals',
    A: `5:4 3:2 | 6:3 5:1 4:2 | 5:2 3:2 1:2 | 2:1 3:5
        3:2 6:2 1':2 | 7:3 5:1 3:2 | 2:2 5:2 2:2 | 3:5 r:1`,
    a: '1 | 2 | 1 | 6 | 6 | 3 | 5 | 1',
    B: `5:2 7:2 3':2 | 1':3 7:1 6:2 | 4:2 6:2 1':1 7:1 | 5:4 r:2
        6:2 3:1 5:1 6:2 | 5:2 3:2 7,:2 | 2:2 4:2 3:1 2:1 | 1:5 r:1`,
    b: '3 | 6 | 2 | 5 | 6 | 3 | 2 | 1',
  },
  // Monday, five o'clock, a pencil and seven empty squares. Mostly silence.
  veckoplanen: {
    name: 'Veckoplanen', root: 65, scale: 'dur', meter: 8, bpm: 72, swing: 0.5, feel: 'glest',
    A: `r:2 5:1 6:1 1':4 | r:2 6:1 5:1 3:4 | r:2 1:1 2:1 4:3 3:1 | 3:1 2:3 5,:4
        r:2 3:1 5:1 6:4 | r:2 5:1 7:1 3':3 5:1 | 6:2 4:2 5:2 2:2 | 3:1 1:5 r:2`,
    a: '1 | 1 | 4 | 5 | 6 | 3 | 4 5 | 1',
    B: `4:3 3:1 2:4 | 3:3 2:1 1:4 | 2:2 1:2 6,:2 1:2 | 2:4 r:4
        4:3 5:1 6:4 | 1':3 6:1 5:2 3:2 | 4:2 2:2 3:1 2:3 | 1:4 r:4`,
    b: '2 | 6 | 4 | 5 | 2 | 6 | 2 5 | 1',
  },
  // Farmor puts the kettle on. A small minor waltz with a warm fourth chord.
  kaffe: {
    name: 'Kaffe i köket', root: 69, scale: 'dorisk', meter: 6, bpm: 84, swing: 0.5, feel: 'vals',
    A: `5:3 4:1 3:2 | 2:2 4:4 | 3:3 2:1 1:2 | 5,:4 7,:2
        1:2 3:2 5:2 | 6:3 7:1 6:2 | 5:2 4:1 3:1 2:2 | 1:5 r:1`,
    a: '1 | 7 | 1 | 5 | 1 | 4 | 5 | 1',
    B: `7:3 5:1 3:2 | 4:2 2:2 7,:2 | 6:3 5:1 4:2 | 5:4 r:2
        3:2 5:2 1':2 | 7:1 6:3 4:2 | 5:1 3:1 2:2 7,:2 | 1:4 r:2`,
    b: '3 | 7 | 4 | 5 | 3 | 4 | 5 | 1',
  },
  // A gånglåt: walking tune for a gravel road.
  grusvagen: {
    name: 'Grusvägen', root: 62, scale: 'dur', meter: 8, bpm: 88, swing: 0.55, feel: 'marsch',
    A: `5 6 1':2 3' 2' 1':2 | 6 1' 5:2 3 5 2:2 | 4 6 1':2 2' 1' 6:2 | 5:3 3 2:4
        5 6 1':2 3' 2' 1':2 | 3':2 1' 6 5:2 6:2 | 4' 3' 2':2 1' 7 6 7 | 1':2 5 3 1:2 r:2`,
    a: '1 | 1 5 | 4 | 5 | 1 | 6 | 2 5 | 1',
    B: `1' 1' 5:2 1' 2' 3':2 | 4':2 2' 1' b7:2 r:2 | 6 1' 4':2 3' 2' 1':2 | 2':2 6:2 5:4
        1' 1' 5:2 1' 2' 3':2 | 5':2 3' 2' 1':2 6:2 | 4 6 1':2 7 2' 5:2 | 1':5 r:3`,
    b: '1 | b7 | 4 | 5 | 1 | 6 | 4 5 | 1',
  },
  // Slow polska. The weight sits on one and three, the sprinkler fills in the rest.
  nattvak: {
    name: 'Nattvak', root: 64, scale: 'dorisk', meter: 6, bpm: 82, swing: 0.5, feel: 'polska',
    A: `5:1.5 4:.5 3 2 1:2 | 1 3 5:2 7:2 | 6:1.5 5:.5 4 6 1':2 | 5:4 r:2
        7:1.5 6:.5 5 3 5:2 | 4 6 5 4 3:2 | 2 4 3 2 7,:2 | 1:4 r:2`,
    a: '1 | 1 | 4 | 5 | 3 | 4 | 7 | 1',
    B: `1':1.5 7:.5 5:2 3:2 | 4:1.5 5:.5 4 2 7,:2 | 1 4 6:2 5 4 | 5:4 r:2
        1':1.5 2':.5 1' 7 5:2 | 6 1' 6 5 4:2 | 4 3 2 4 2 7, | 1:4 r:2`,
    b: '3 | 7 | 4 | 5 | 3 | 4 | 7 | 1',
  },
  // Yvonne and the milk lorry. A schottis that will not disturb, and stays ten minutes.
  mjolkbilen: {
    name: 'Mjölkbilen', root: 67, scale: 'dur', meter: 8, bpm: 86, swing: 0.62, feel: 'schottis',
    A: `1 1 3 5 6 5 3:2 | 4 4 6 1' 6 5 4:2 | 3 5 3 1 2 3 1:2 | 2:2 5,:2 2:2 r:2
        1 1 3 5 6 5 3:2 | 4 4 6 1' 2' 1' 6:2 | 5 3 1 3 4 2 7, 2 | 1:2 5,:2 1:2 r:2`,
    a: '1 | 4 | 1 | 5 | 1 | 4 | 1 5 | 1',
    B: `3 6 6 5 6:2 3:2 | 2 4 4 3 4:2 2:2 | 7, 2 5 4 2 7, 5,:2 | 1 2 3 5 3:4
        3 6 6 7 1':2 6:2 | 4 6 1' 6 5 4 2:2 | 2 5 4 2 7, 2 5,:2 | 1:2 5,:2 1:2 r:2`,
    b: '6 | 2 | 5 | 1 | 6 | 4 | 5 | 1',
  },
  // For the music box, with frost on the window.
  forstasnon: {
    name: 'Första snön', root: 72, scale: 'dur', meter: 6, bpm: 76, swing: 0.5, feel: 'speldosa',
    A: `5:2 3 5 1':2 | 7:3 5 3:2 | 1':2 6 1' 4':2 | 3':4 r:2
        2':2 1' 6 4:2 | 7:3 6 5:2 | 4:2 6 5 4:2 | 3:4 r:2`,
    a: '1 | 3 | 4 | 1 | 2 | 5 | 4 | 1',
    B: `1 3 6:2 5:2 | 7:3 6 5:2 | 4 6 1':2 7:2 | 5:4 r:2
        1 3 6:2 1':2 | 2':3 1' 6:2 | 5:2 4:2 2:2 | 1:4 r:2`,
    b: '6 | 3 | 4 | 1 | 6 | 2 | 57 | 1',
  },
  // The harvest party. A polka for a barn floor.
  skordefesten: {
    name: 'Skördefesten', root: 62, scale: 'dur', meter: 8, bpm: 92, swing: 0.5, feel: 'polka',
    A: `1' 5:.5 5:.5 1':.5 2':.5 3' 5' 3':.5 2':.5 1' 5 | 6:.5 1':.5 4' 3':.5 2':.5 1' 7:.5 1':.5 2' 5:2 | 1' 5:.5 5:.5 1':.5 2':.5 3' 3':.5 4':.5 5' 3' 1' | 2':.5 3':.5 2':.5 1':.5 7:.5 6:.5 7 1' 5 1' r
        1' 5:.5 5:.5 1':.5 2':.5 3' 5' 3':.5 2':.5 1' 5 | 6:.5 1':.5 4' 6' 5':.5 4':.5 4':.5 3':.5 2' 4' 2' | 1':.5 7:.5 6 7 2' 5:.5 6:.5 7:.5 1':.5 2' 7 | 1' 5 3' 5 1':2 r:2`,
    a: '1 | 4 5 | 1 | 5 1 | 1 | 4 2 | 5 | 1',
    B: `1':.5 4':.5 4' 3':.5 4':.5 6' 5' 3' 1':2 | 2':.5 3':.5 2':.5 1':.5 7 5 1':.5 2':.5 3' 5':2 | 1':.5 4':.5 4' 3':.5 4':.5 6' 5' 3' 1':2 | 2':.5 3':.5 2':.5 1':.5 7:.5 6:.5 7 1' 5 1' r
        6:.5 1':.5 3' 2':.5 1':.5 6 5:.5 7:.5 3' 2':.5 1':.5 7 | 4:.5 6:.5 1' 2':.5 1':.5 6 5 6:.5 7:.5 2':2 | 1' 5:.5 5:.5 1':.5 2':.5 3' 3':.5 4':.5 5' 3' 1' | 2':.5 3':.5 2':.5 1':.5 7:.5 6:.5 7 1' 5 1' r`,
    b: '4 1 | 5 1 | 4 1 | 5 1 | 6 3 | 4 5 | 1 | 5 1',
  },
  // Barefoot schottis round the maypole.
  midsommar: {
    name: 'Midsommarängen', root: 69, scale: 'dur', meter: 8, bpm: 90, swing: 0.62, feel: 'schottis',
    A: `5 5 3 5 1':2 5:2 | 6 6 4 6 1' 6 4:2 | 5 5 2 5 7:2 5:2 | 3 5 3 2 1:2 r:2
        5 5 3 5 1':2 3':2 | 2' 1' 6 1' 4:2 6:2 | 5 4 2 4 7,:2 2:2 | 1:2 1:2 1:2 r:2`,
    a: '1 | 4 | 5 | 1 | 1 | 4 | 57 | 1',
    B: `1' 6 3 6 1':2 r:2 | 7 5 3 5 7:2 r:2 | 6 4 1 4 6 5 4:2 | 5 6 5 4 2:4
        1' 6 3 6 1':2 2':2 | 3' 2' 1' 6 4:2 1':2 | 7 6 5 4 2 4 7,:2 | 1:2 5:2 1:2 r:2`,
    b: '6 | 3 | 4 | 5 | 6 | 4 | 57 | 1',
  },
};

// ---- parsing ----------------------------------------------------------------

function melody(src, meter, id) {
  const bars = src.trim().split(/\||\n/).map((s) => s.trim()).filter(Boolean), out = [];
  bars.forEach((bar, b) => {
    let u = 0;
    for (const tok of bar.split(/\s+/)) {
      const m = /^(b?)([1-7r])([',]*)(?::([\d.]+))?$/.exec(tok);
      if (!m) throw new Error(`${id}: "${tok}"`);
      const d = m[4] ? +m[4] : 1;
      if (m[2] !== 'r') {
        let step = +m[2] - 1;
        for (const c of m[3]) step += c === "'" ? 7 : -7;
        out.push({ u: b * meter + u, d, step, flat: m[1] ? 1 : 0 });
      }
      u += d;
    }
    if (Math.abs(u - meter) > 1e-6) throw new Error(`${id} bar ${b + 1}: ${u} of ${meter} eighths`);
  });
  return { notes: out, bars: bars.length };
}

function chords(src, meter) {
  const out = [];
  src.split('|').forEach((bar, b) => {
    const c = bar.trim().split(/\s+/);
    c.forEach((tok, i) => {
      const m = /^(b?)([1-7])(7?)$/.exec(tok);
      out.push({ u: b * meter + (i * meter) / c.length, d: meter / c.length, step: +m[2] - 1, flat: m[1] ? 1 : 0, sev: !!m[3] });
    });
  });
  return out;
}

export const THEMES = {};
for (const [id, t] of Object.entries(T)) {
  const part = (m, c) => ({ ...melody(m, t.meter, id), chords: chords(c, t.meter) });
  THEMES[id] = { id, ...t, A: part(t.A, t.a), B: part(t.B, t.b) };
}

/** Scale step (0 = tonic, 7 = the octave) to midi note. */
export function pitch(theme, step, flat = 0, scale = theme.scale) {
  const oct = Math.floor(step / 7), s = SCALES[scale];
  // in a scale that already has the low seventh there is nothing to lower
  return theme.root + 12 * oct + s[step - 7 * oct] - (flat && scale === 'dur' ? 1 : 0);
}
