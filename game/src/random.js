// A small seeded random number generator (mulberry32): the same seed gives the same
// weather and weeds, which is what makes the screenshot scenes repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one entry of `weighted` ({value, chance}) with `random()`. */
export function pickWeighted(random, weighted) {
  let roll = random();
  for (const entry of weighted) {
    roll -= entry.chance;
    if (roll <= 0) return entry.value;
  }
  return weighted[weighted.length - 1].value;
}
