# Guia de Estilos Visuais e Roteiro

O **Criador de Histórias** foi pensado para você produzir **qualquer estilo de história** — de séries cómicas em 3D a terror minimalista em 2D, fantasia ilustrada, documentários curtos e vídeos híbridos.

---

## 1. Catálogo de Estilos Visuais

### A) `3d-cubico` (Voxel / Blocky 3D)
- **Engine:** Three.js (`engine/3d-cubico/shared/`) + `BlockyRig` + `CinemaCamera` + `LightingSystem`.
- **Cenários prontos incluídos:** apartamento (`VoxelApartmentSet`), praia (`VoxelBeachSet`), sala festiva (`VoxelChristmasSet`), vila voxel (`LivingVoxelSet`) e partículas (`ParticleSystem`).
- **Pontos fortes:** ótimo para **séries recorrentes com elenco fixo**, comédia, romance, drama e finais com escolha A/B.
- **Regras visuais:** personagens expressivos com piscar automático, emoções (`happy`, `fear`, `anger`, `inLove`, `shy`, `surprise`, `sharp`) e lip-sync via envelope RMS.

### B) `2d-suspense` (Minimalista / CRT / VHS / "História de Regras")
- **Engine:** SVG/Canvas 2D + `engine/2d-kit/fx.js` (`crtGlitch`, `formatTimecode`, `isRecBlinkOn`).
- **Estética:** fundo preto `#050505`, scanlines horizontais, vinheta forte, `● REC` piscando (1s ON / 1s OFF), silhuetas brancas limpas e entidade escura com olhos vermelhos `#FF3B30`.
- **Pontos fortes:** viraliza tanto em `9:16` quanto em `16:9` (formato de arquivo/câmera de segurança); altíssima retenção com **baixo custo de render**.
- **Regras de ouro:** voz grave e calma; **nunca corte pausas de suspense (`0.4s–1.1s`)**; use cartões `REGRA [1]`, `PASSO [2]`, `ERRO [3]` com sublinhado vermelho animado e `bgm_suspense.mp3` (sub-drone).

### C) `2d-ilustrado` (Anime / HQ / Infantil / Fantasia / Contos)
- **Engine:** Camadas de imagens (`assets/imagens/`) + `kenBurnsTransform` + `parallaxOffset` + partículas determinísticas (`createDeterministicParticles`).
- **Como obter as imagens:** ilustrações próprias, Photoshop/Procreate, Figma ou geradores de imagem por IA (mantenha a mesma descrição de traço e paleta entre as cenas para consistência!).
- **Pontos fortes:** qualquer universo visual possível (medieval, cyberpunk, aquarela infantil, mangá, conto bíblico, romance).

### D) `motion-editorial` (Documentário / Curiosidades / Chat-UI)
- **Engine:** HTML/CSS/SVG + GSAP + `engine/2d-kit/fx.js`.
- **Recursos visuais:** tipografia cinética, balões de conversa estilo WhatsApp/SMS, linhas do tempo, recortes de jornal/dossiê, gráficos simples e destaques numéricos.
- **Pontos fortes:** histórias baseadas em fatos reais, "thread" de mistério, curiosidades históricas e casos policiais.

### E) `hibrido` (Live-Action / B-Roll / Vídeo de IA)
- **Engine:** `scripts/clip_tools.py` (cortes FFmpeg, conversão `to-vertical`) + HyperFrames (legendas karaokê, HUD, SFX, trilha ducked).
- **Pontos fortes:** ótimo quando você já tem gravações reais ou clipes curtos de vídeo gerados por IA e quer montagem limpa com narração consistente.

---

## 2. Estrutura de Roteiro que Segura Retenção

### Fórmula 1: História Curta Viral (`35s a 55s` — 9:16)
1. **Gancho Frame 0 (`0s – 3s`):** comece direto no conflito, nunca com "Oi pessoal". Ex.: *"Eu pedi um café simples. E veio um bilhete embaixo do copo."*
2. **Escalada (`3s – 25s`):** cada frase acrescenta uma informação nova ou muda o rumo (corte visual ou movimento de câmera a cada 3–6s).
3. **Virada / Revelação (`25s – 42s`):** momento de troca de música (`bgm_virada` no `episode.json`) e mudança de iluminação/enquadramento.
4. **Gancho Final / Escolha A ou B (`últimos 3s`):** *"Eu respondo agora ou finjo que não vi? Comenta A ou B para a Parte 2."*

### Fórmula 2: História de Regras / Suspense (`45s a 6 min` — 9:16 ou 16:9)
1. **Premissa condicional (`0s – 15s`):** *"Se você [situação cotidiana] acontecer... não faça X, e aconteça o que acontecer, não faça Z."*
2. **Contagem (`15s – 30s`):** anuncie o número exato de regras/passos.
3. **Desenvolvimento numerado:** para cada regra → comando direto + consequência + lógica da ameaça.
4. **Detalhe violado:** alguém cumpriu quase tudo, mas errou em um detalhe mínimo.
5. **Fechamento memorável:** frase curta que ecoa na cabeça de quem assistiu + corte seco após 2–3s de silêncio ou *sub-boom*.

---

## 3. Dicas Práticas de Direção

- **Título persistente curto:** até 4–6 palavras, visível desde o frame 0 (`O CAFÉ E O BILHETE`).
- **Mudança visual frequente:** em vídeos curtos verticais, nunca deixe a tela completamente parada por mais de 3 segundos — mesmo em 2D ilustrado, use Ken Burns suave e partículas flutuantes.
- **Menos texto na tela:** o texto overlay reforça a fala (ex.: `REGRA 1`, `“LEIA O VERSO...”`), nunca duplica o parágrafo inteiro que já está na legenda.
- **Consistência de série:** crie um `elenco.json` fixo para sua série (mesma voz de referência e mesma paleta de cor por personagem) e reutilize em todos os episódios.
