// Seeded randomness for STARLIGHT SURVEY.
//
// The whole sector — stars, asteroids, and any later die roll — comes from
// one seeded generator, so the same seed always builds the same sector and
// the same inputs always play out the same way. That is what makes the
// logic tests deterministic and the screenshots reproducible.

// mulberry32: a small, fast seeded PRNG with a uniform [0, 1) output.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A uniform number in [min, max).
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// One element of an array, picked uniformly.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
