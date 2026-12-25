// Small seeded random numbers. Everything random in the game comes from here, so
// the same seed always gives the same summer.
export function rng(seed) {
  let a = (Math.imul(seed | 0, 2654435761) ^ 0x9E3779B9) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** One number 0..1 from a few integers, for things that must not depend on call order. */
export function hash(...n) {
  let h = 2166136261;
  for (const x of n) { h = Math.imul(h ^ (x | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; }
  return (h >>> 0) / 4294967296;
}
export const normal = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185307 * r());
