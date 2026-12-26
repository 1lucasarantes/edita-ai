# Referência: Estilos Visuais (2D Suspense, 2D Ilustrado, Motion e Híbrido)

## 1. `2d-suspense` (Minimalista / Analog CRT / VHS)
- **Fundo:** `#050505` (com leve vinheta radial e scanlines `2px–4px`).
- **HUD:** bolinha vermelha `●` piscando (`isRecBlinkOn(t)`, período 2s) + `REC HH:MM:SS:FF` (`formatTimecode(t, 30)`).
- **Personagens:** silhuetas/stickman em branco puro (`#FFFFFF`), sem rosto; entidade escura (`#1A1917`) com olhos vermelhos (`#FF3B30`).
- **Tipografia de capítulo:** cartão limpo `REGRA [1]` / `PASSO [2]` / `ERRO [3]` com sublinhado vermelho que cresce em `scaleX: 0 -> 1` em ~0.75s.
- **Legendas:** sem caixa de fundo, 1 linha curta, palavras inativas `#6B7280`, palavra ativa `#FFFFFF`.
- **Áudio:** voz grave e pausada (`atempo: 0.92–1.00`), pausas preservadas (`0.45–1.1s`), `bgm_suspense.mp3` + `sub_boom.mp3` nos cartões de regra.

## 2. `2d-ilustrado` (Anime / HQ / Infantil / Fantasia)
- **Camadas:** coloque imagens em `assets/imagens/cena0.jpg`, `cena1.jpg`, etc. (PNG/JPG/WebP).
- **Movimento contínuo:** aplique `kenBurnsTransform(t, start, dur, { zoomFrom, zoomTo, panXTo })` de `shared/fx.js` em cada imagem.
- **Profundidade 2.5D:** se tiver fundo e personagem separados (PNG transparente), use `parallaxOffset(progress, depth, maxOffset)` com `depth = 0.2` (fundo) e `0.8` (frente).
- **Atmosfera:** partículas determinísticas via `createDeterministicParticles(count, width, height, seed)` desenhadas em `<canvas>` dentro de `hf-seek`.

## 3. `motion-editorial` (Documentário / Curiosidades / Chat-UI)
- **Recursos:** cards estilo jornal/dossiê, balões de chat (WhatsApp/SMS) entrando no tempo exato da fala, contadores animados, linhas do tempo e destaques numéricos.
- **Dica:** mantenha tipografia com forte contraste (Sans ExtraBold para impacto + Monospace para datas/dados/horários).

## 4. `hibrido` (Vídeo Real / B-Roll / Vídeo de IA)
- Prepare clipes com `scripts/clip_tools.py cut` e `to-vertical --modo blur|crop`.
- No `index.html`, adicione `<video class="clip" src="assets/videos/clipe1.mp4" data-start="..." data-duration="..." data-track-index="1" muted></video>` e mantenha overlays, HUD, legendas, narração, BGM e SFX nas tracks superiores.

## Helpers em `engine/2d-kit/fx.js`
- `clamp(v, min, max)` / `lerp(a, b, t)` / `easeOutCubic(t)` / `easeInOutCubic(t)`
- `hashFloat(index, seed)` — substituto determinístico para `Math.random()`
- `kenBurnsTransform(t, start, duration, opts)` — string CSS `transform`
- `parallaxOffset(progress, depth, maxOffset)` — deslocamento em px
- `crtGlitch(t, triggerStart, triggerDur, intensity, seed)` — `{ active, offsetX, sliceShift, strength }`
- `formatTimecode(t, fps)` — `"HH:MM:SS:FF"`
- `isRecBlinkOn(t, period)` — boolean
- `createDeterministicParticles(count, width, height, seed)`
- `sampleEnvelope(t, envelope, fps)` — amplitude RMS `[0..1]`
