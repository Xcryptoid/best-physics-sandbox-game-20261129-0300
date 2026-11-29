// A tiny seeded random generator (mulberry32) so a screenshot scene staged from a
// seed always plays out the same way, and a level's scatter never surprises the
// player twice in a row. One function, no state outside the closure.
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max) from a generator made by makeRandom. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry of `list` with a generator made by makeRandom. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}
