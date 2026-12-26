import { clamp, hashFloat, lerp } from "../prng.js";

/**
 * Sample precomputed audio RMS amplitude envelope at time `t`.
 * Used in full episodes with real voice stems (fala-01.mp3 -> envelope array).
 */
export function sampleAmplitude(t, envelope, fps = 30) {
  if (!envelope || envelope.length === 0) return 0;
  const f = t * fps;
  const i0 = clamp(Math.floor(f), 0, envelope.length - 1);
  const i1 = clamp(i0 + 1, 0, envelope.length - 1);
  const frac = f - Math.floor(f);
  return clamp(lerp(envelope[i0], envelope[i1], frac), 0, 1);
}

/**
 * Deterministic synthetic speech amplitude curve for previews and lip-sync tests.
 * `segments` is an array of { start, end, energy } windows.
 */
export function createSyntheticSpeechTrack(segments = [], seed = 404) {
  return function sampleAt(t) {
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (t >= seg.start && t <= seg.end) {
        const localT = t - seg.start;
        const dur = Math.max(0.05, seg.end - seg.start);
        const env =
          Math.min(1, localT / 0.06) * Math.min(1, (dur - localT) / 0.08);
        const syllableIdx = Math.floor(localT * 6.5);
        const ampA = 0.45 + 0.55 * hashFloat(syllableIdx + i * 31, seed);
        const pulse = 0.5 + 0.5 * Math.sin(localT * 20.5 + i * 1.7);
        const pauseGate = hashFloat(syllableIdx + 99, seed + 7) < 0.14 ? 0.12 : 1.0;
        const energy = seg.energy ?? 1.0;
        return clamp(env * ampA * pulse * pauseGate * energy, 0, 1);
      }
    }
    return 0;
  };
}
