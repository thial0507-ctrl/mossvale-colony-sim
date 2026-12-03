export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), 1 | state);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(x, y, seed = 0) {
  let n = Math.imul(x + seed, 0x45d9f3b) ^ Math.imul(y - seed, 0x119de1f3);
  n = Math.imul(n ^ (n >>> 16), 0x27d4eb2d);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}

export function noise(x, y, seed) {
  const a = Math.floor(x), b = Math.floor(y);
  let u = x - a, v = y - b;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const top = hash(a, b, seed) * (1-u) + hash(a+1, b, seed) * u;
  const bottom = hash(a, b+1, seed) * (1-u) + hash(a+1, b+1, seed) * u;
  return top * (1-v) + bottom * v;
}
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
