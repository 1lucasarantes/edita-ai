# Guia de HyperFrames — Criação e Edição de Histórias

O **HyperFrames** renderiza composições feitas em **HTML, CSS, SVG, Canvas 2D e Three.js** diretamente para vídeo `.mp4` determinístico em 30 fps — permitindo controle cirúrgico de edição, legendas, HUD, câmera e som.

---

## 1. Como Funciona a Arquitetura Multi-Track

Todo episódio tem um `index.html` na raiz que empilha tracks sincronizadas:

```html
<div id="root" data-composition-id="main" data-start="0" data-duration="30.000" data-width="1080" data-height="1920" data-fps="30">
  <!-- Track 1: Palco visual (3D Three.js, SVG 2D CRT, Ilustrações Ken Burns ou <video>) -->
  <div id="stage" data-composition-id="stage" data-composition-src="compositions/stage3d.html" ... data-track-index="1"></div>

  <!-- Track 2: Overlays por cena (sem sobreposição!) -->
  <div id="scene0_gancho" data-composition-id="scene0_gancho" data-composition-src="compositions/scene0_gancho.html" ... data-track-index="2"></div>

  <!-- Track 3: HUD persistente (título, contador de episódio, REC) -->
  <div id="hud" data-composition-id="hud" data-composition-src="compositions/hud_persistente.html" ... data-track-index="3"></div>

  <!-- Track 4: Legendas karaokê palavra por palavra -->
  <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" ... data-track-index="4"></div>

  <!-- Track 5+: Áudios (vozes, BGM ducked e SFX) -->
  <audio id="voice-00" class="clip" src="assets/vozes/leo-01.mp3" data-start="0.080" data-duration="3.120" data-track-index="5" data-volume="1.05"></audio>
  <audio id="bgm-master" class="clip" src="assets/bgm/bgm_master.mp3" data-start="0" data-duration="27.000" data-track-index="6" data-volume="0.48"></audio>
</div>
```

> **Importante:** na mesma `data-track-index`, dois clips **não podem se sobrepor** no tempo. O `scripts/verify_audio_mix.py` verifica isso automaticamente.

---

## 2. O Contrato de Renderização Determinística

O HyperFrames captura cada frame saltando diretamente para o tempo `t` (às vezes em paralelo e fora de ordem). Por isso:

1. **Use GSAP com timeline pausada:**
   ```js
   const tl = gsap.timeline({ paused: true });
   tl.fromTo("#titulo", { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35 }, 0.1);
   window.__timelines = window.__timelines || {};
   window.__timelines["minha_cena"] = tl;
   ```
2. **Para Canvas 2D / SVG / Three.js, escute `hf-seek`:**
   ```js
   function renderAt(t) {
     // desenhe o estado EXATO do vídeo no instante t (segundos)
   }
   renderAt(0);
   window.addEventListener("hf-seek", (e) => renderAt(Number(e.detail?.time ?? 0)));
   ```
3. **Para cenas assíncronas (Three.js, carregamento de imagens/fontes), registre `window.__hf.buildReady`:**
   ```js
   window.__hf = window.__hf || {};
   window.__hf.buildReady = window.__hf.buildReady || {};
   window.__hf.buildReady["stage"] = new Promise((resolve, reject) => {
     // chame resolve() somente quando tudo estiver carregado e renderAt(0) já tiver desenhado
   });
   ```
4. **PROIBIDO:** `Math.random()`, `Date.now()`, `setTimeout`, `setInterval` e `requestAnimationFrame()` para controlar animações. Use `hashFloat` de `shared/fx.js` ou `shared/prng.js`.

---

## 3. Comandos Principais do HyperFrames

Dentro da pasta do episódio (`./projetos/<slug>`):
```bash
# Abrir estúdio visual de prévia no navegador
npx --yes hyperframes@latest preview

# Verificar estrutura, assets, tracks e erros de JS
npx --yes hyperframes@latest check

# Renderizar vídeo final (30 fps, alta qualidade)
npx --yes hyperframes@latest render --fps 30 --quality delivery

# Gerar link de compartilhamento (quando disponível)
npx --yes hyperframes@latest share
```

---

## 4. Safe Zones (Áreas Seguras)

### Vertical `9:16` (`1080×1920` — Reels, TikTok, Shorts)
- **Topo (`y: 0–160px`):** área do título / HUD principal (evite colar nos primeiros `48px`).
- **Centro (`y: 260–1360px`):** área nobre de ação (personagens, ilustrações, cenas 3D).
- **Zona de legendas (`y: 1380–1600px`):** ideal para legendas karaokê.
- **Rodapé (`y: 1620–1920px`):** coberto por descrição, barra de áudio e botões do Reels/TikTok — **não coloque texto essencial aqui!**
- **Direita inferior (`x: 900–1080px, y: 1000–1700px`):** botões de curtir/comentar/compartilhar.

### Horizontal `16:9` (`1920×1080` — YouTube)
- **Margem lateral:** `≥ 96px` de cada lado.
- **Legendas:** `bottom: 54px`, centralizadas, até ~34 caracteres por linha.

---

## 5. Dicas de Desempenho e Erros Comuns

- **Cenas 3D lentas no render?** Reduza sombras desnecessárias ou tamanho do `shadowMap` (ex.: `1024×1024`), reuse geometrias via `ResourcePool` e renderize com menos workers se tiver pouca RAM.
- **Fonte não aparece igual no render?** Inclua fallback de sistema (`"Montserrat", "Arial Black", "Segoe UI", sans-serif`) ou carregue a fonte localmente via `@font-face`.
- **Imagem sumiu no template `2d-ilustrado`?** Confira se o caminho em `src="assets/imagens/cena0.jpg"` existe e se a extensão (`.jpg`/`.png`/`.webp`) bate exatamente.
