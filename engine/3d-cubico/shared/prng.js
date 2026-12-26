// Deterministic math, PRNG, and easing helpers for HyperFrames + Three.js

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashFloat(index, seed = 1337) {
  let x = (Math.imul(index + 1, 0x9e3779b1) ^ (seed + 0x85ebca6b)) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 0x2c1b3c6d) >>> 0;
  x ^= x >>> 12;
  return (x >>> 0) / 4294967296;
}

export function easeOutExpo(t) {
  const x = clamp(t, 0, 1);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutQuad(t) {
  const x = clamp(t, 0, 1);
  return 1 - (1 - x) * (1 - x);
}

export function easeInQuad(t) {
  const x = clamp(t, 0, 1);
  return x * x;
}

export function easeOutBack(t, s = 1.55) {
  const x = clamp(t, 0, 1) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
}

export function easeOutElastic(t, amplitude = 1.0, period = 0.35) {
  const x = clamp(t, 0, 1);
  if (x === 0 || x === 1) return x;
  const s = (period / (2 * Math.PI)) * Math.asin(1 / Math.max(1, amplitude));
  return amplitude * Math.pow(2, -10 * x) * Math.sin(((x - s) * (2 * Math.PI)) / period) + 1;
}

export function springOvershoot(t, overshoot = 1.2) {
  const x = clamp(t, 0, 1);
  if (x < 0.6) {
    return easeOutQuad(x / 0.6) * overshoot;
  }
  const u = (x - 0.6) / 0.4;
  return lerp(overshoot, 1.0, easeInOutCubic(u));
}
