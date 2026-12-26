# Referência: Padrões HyperFrames

## Regras de Composição
1. `#root` deve ter `data-composition-id`, `data-start`, `data-duration`, `data-width`, `data-height` e `data-fps="30"`.
2. Cada track de sobreposição (`data-track-index="2"`) não pode sobrepor outro clip na mesma track.
3. Todas as sub-composições HTML usam `<template>` no topo com `<style>`, `<div id="root">`, e `<script>`.
4. Sempre exponha `window.__timelines["<id>"] = tl;` com `gsap.timeline({ paused: true })`.
5. Para renderizar estado procedural (Three.js, Canvas 2D, SVG dinâmico), desenhe o quadro `0` imediatamente e escute:
   ```js
   window.addEventListener("hf-seek", (e) => renderAt(Number(e.detail?.time ?? 0)));
   ```
6. Para inicialização assíncrona (ES modules / Three.js), defina `window.__hf.buildReady["<id>"] = Promise` e resolva somente após o primeiro render.

## Safe Zones
- **9:16 (`1080×1920`):**
  - Título/HUD: topo `y: 52–200px`
  - Ação principal: `y: 260–1360px`
  - Legendas: `top: 1410px` (evitar abaixo de `y: 1620px`)
- **16:9 (`1920×1080`):**
  - Margem lateral: `≥ 96px`
  - Legendas: `bottom: 54px`

## Comandos Essenciais
```bash
npm run dev       # npx --yes hyperframes@latest preview
npm run check     # npx --yes hyperframes@latest check
npm run render    # npx --yes hyperframes@latest render --fps 30 --quality delivery
```
