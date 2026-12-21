// rng.js — a tiny seeded random source so a room always dreams the same
// dream: dust, drips and the prisoner's idle glances repeat exactly when a
// seed repeats, which the self-tests lean on for determinism checks.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    // mulberry32: small, fast, good enough for wallpaper stains.
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}
