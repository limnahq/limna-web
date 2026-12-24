// The save file is the state as JSON. Anything we do not recognise is not ours.
const VERSION = 2;
export const save = {
  dump: (s) => JSON.stringify(s),
  load(text) {
    try {
      const s = JSON.parse(text);
      if (!s || s.v !== VERSION || !s.p || !Array.isArray(s.p.fields) || !Array.isArray(s.plan) || !s.phase) return null;
      return s;
    } catch { return null; }
  },
};
