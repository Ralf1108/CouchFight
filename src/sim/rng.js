// Deterministischer Zufall (mulberry32). Der Zustand liegt in state.rng,
// damit der komplette Spielzustand serialisierbar und reproduzierbar bleibt.
export function rand(s) {
  s.rng = (s.rng + 0x6D2B79F5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function randInt(s, a, b) { return a + Math.floor(rand(s) * (b - a + 1)); }
export function pick(s, arr) { return arr[Math.floor(rand(s) * arr.length)]; }
