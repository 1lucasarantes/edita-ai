/**
 * Criador de Histórias — 2D & Visual FX Kit
 * Helpers determinísticos para estilos 2D Suspense (CRT/VHS), 2D Ilustrado (Ken Burns / Parallax),
 * Motion Editorial e Híbrido. ZERO Math.random(): 100% compatível com render paralelo no HyperFrames.
 */

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeOutCubic(t) {
  const u = clamp(t, 0, 1);
  return 1 - Math.pow(1 - u, 3);
}

export function easeInOutCubic(t) {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function hashFloat(index, seed = 42) {
  let n = Math.imul(index ^ seed, 0x27d4eb2d);
  n = (n ^ (n >>> 15)) >>> 0;
  n = Math.imul(n, 0x85ebca6b) >>> 0;
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

/**
 * Calcula transformação CSS para efeito Ken Burns (zoom + pan suave) em imagens 2D.
 * @param {number} t - Tempo atual em segundos
 * @param {number} start - Início da cena em segundos
 * @param {number} duration - Duração da cena em segundos
 * @param {object} opts - { zoomFrom, zoomTo, panXFrom, panXTo, panYFrom, panYTo }
 */
export function kenBurnsTransform(t, start, duration, opts = {}) {
  const u = easeInOutCubic(clamp((t - start) / Math.max(0.001, duration), 0, 1));
  const z = lerp(opts.zoomFrom ?? 1.04, opts.zoomTo ?? 1.14, u);
  const px = lerp(opts.panXFrom ?? 0, opts.panXTo ?? -18, u);
  const py = lerp(opts.panYFrom ?? 0, opts.panYTo ?? -10, u);
  return `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) scale(${z.toFixed(4)})`;
}

/**
 * Calcula deslocamento de parallax 2.5D para camadas de fundo/meio/frente.
 * @param {number} progress - Progresso normalizado [0..1]
 * @param {number} depth - Profundidade da camada (0.1 = fundo, 1.0 = frente)
 * @param {number} maxOffset - Deslocamento máximo em pixels
 */
export function parallaxOffset(progress, depth = 0.5, maxOffset = 48) {
  const u = easeInOutCubic(clamp(progress, 0, 1)) - 0.5;
  return (u * 2 * maxOffset * depth).toFixed(2);
}

/**
 * Glitch horizontal determinístico (estilo VHS/CRT) para revelações dramáticas.
 * Retorna offsetX em pixels e intensidade [0..1].
 */
export function crtGlitch(t, triggerStart, triggerDur = 0.35, intensity = 14, seed = 7) {
  if (t < triggerStart || t > triggerStart + triggerDur) {
    return { active: false, offsetX: 0, sliceShift: 0, strength: 0 };
  }
  const frame = Math.floor(t * 30);
  const env = 1 - (t - triggerStart) / Math.max(0.001, triggerDur);
  const offsetX = (hashFloat(frame, seed) * 2 - 1) * intensity * env;
  const sliceShift = (hashFloat(frame, seed + 19) * 2 - 1) * intensity * 0.6 * env;
  return {
    active: true,
    offsetX: Number(offsetX.toFixed(2)),
    sliceShift: Number(sliceShift.toFixed(2)),
    strength: Number(env.toFixed(3)),
  };
}

/**
 * Formata tempo em segundos para timecode CRT "HH:MM:SS:FF" a `fps` frames/s.
 */
export function formatTimecode(t, fps = 30) {
  const safe = Math.max(0, t);
  const totalFrames = Math.floor(safe * fps);
  const ff = totalFrames % fps;
  const totalSec = Math.floor(totalFrames / fps);
  const ss = totalSec % 60;
  const mm = Math.floor(totalSec / 60) % 60;
  const hh = Math.floor(totalSec / 3600);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(ff)}`;
}

/**
 * Estado do indicador ● REC piscando (1s ligado / 1s desligado).
 */
export function isRecBlinkOn(t, period = 2.0) {
  return (t % period) < period * 0.5;
}

/**
 * Cria pontos determinísticos de partículas/poeira/estrelas para Canvas 2D ou SVG.
 */
export function createDeterministicParticles(count = 36, width = 1080, height = 1920, seed = 99) {
  const list = [];
  for (let i = 0; i < count; i++) {
    list.push({
      x: hashFloat(i * 3, seed) * width,
      y: hashFloat(i * 3 + 1, seed) * height,
      r: 1.5 + hashFloat(i * 3 + 2, seed) * 3.0,
      speedY: 10 + hashFloat(i * 5, seed + 11) * 34,
      driftX: (hashFloat(i * 7, seed + 23) - 0.5) * 18,
      alpha: 0.25 + hashFloat(i * 11, seed + 37) * 0.55,
      phase: hashFloat(i * 13, seed + 51) * Math.PI * 2,
    });
  }
  return list;
}

/**
 * Amostra envelope RMS de áudio (para reação visual ou lip-sync 2D) em tempo `t`.
 */
export function sampleEnvelope(t, envelope, fps = 30) {
  if (!envelope || envelope.length === 0) return 0;
  const f = t * fps;
  const i0 = clamp(Math.floor(f), 0, envelope.length - 1);
  const i1 = clamp(i0 + 1, 0, envelope.length - 1);
  const frac = f - Math.floor(f);
  return clamp(lerp(envelope[i0], envelope[i1], frac), 0, 1);
}
