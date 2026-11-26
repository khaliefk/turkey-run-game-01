// A tiny seeded random generator (mulberry32) so a ?seed=N run is the same
// every time: the screenshots and the judge's replays see the same farm.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one of `choices` with the seeded generator. */
export function pick(random, choices) {
  return choices[Math.floor(random() * choices.length)];
}
