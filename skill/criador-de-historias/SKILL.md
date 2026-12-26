---
name: criador-de-historias
description: Crie, duble, edite, legende e renderize histórias em vídeo de QUALQUER estilo (3D cúbico/voxel, 2D suspense CRT/VHS, 2D ilustrado/anime/HQ/infantil, motion editorial ou híbrido com vídeo real) usando HyperFrames, FFmpeg, Faster-Whisper e VoiceStudio/OmniVoice (ou ElevenLabs/Edge-TTS).
---

# Criador de Histórias (Skill Multi-Estilo)

Esta skill orienta agentes de IA a produzir histórias completas em vídeo (`9:16` `1080×1920` ou `16:9` `1920×1080`, 30 fps, `-14 LUFS`) em **qualquer estilo visual**.

## 1. Sempre Identifique o Estilo Primeiro

Não assuma um único estilo visual. Pergunte ou detecte pelo pedido do usuário:
- **`3d-cubico`** — Personagens e cenários voxel 3D (Three.js + `BlockyRig` + lip-sync). Leia `references/engine-3d-api.md`.
- **`2d-suspense`** — Minimalista/silhuetas SVG, estética CRT/VHS, `● REC`, cartões `REGRA [N]`, dark sub-drone. Leia `references/estilos-visuais.md`.
- **`2d-ilustrado`** — Anime, HQ, fantasia, infantil ou contos com imagens 2D + Ken Burns + parallax 2.5D + partículas. Leia `references/estilos-visuais.md`.
- **`motion-editorial`** — Documentários curtos, curiosidades, chat-UI, tipografia cinética e colagem. Leia `references/estilos-visuais.md`.
- **`hibrido`** — Cortes de vídeo real/B-roll/AI video com FFmpeg + overlays e legendas no HyperFrames.

## 2. Pipeline Padrão (8 Etapas)

Consulte `references/audio-e-vozes.md` e `references/hyperframes-patterns.md` conforme necessário:

1. **Scaffold do episódio:**
   ```bash
   python scripts/new_episode.py <slug> --estilo <estilo> --formato <9:16|16:9>
   ```
2. **Roteiro & Elenco:** preencha `./projetos/<slug>/episode.json` e `elenco.json` (sem API keys e sem caminhos pessoais).
3. **BGM & SFX base (sem copyright):**
   ```bash
   python scripts/synthesize_audio.py --projeto ./projetos/<slug>
   ```
4. **Geração de vozes (1 arquivo por fala em `assets/vozes/.raw/`):**
   - Preferido (local): `python scripts/generate_voices_voicestudio.py --projeto ./projetos/<slug>` (rode `--dry-run` antes).
   - Alternativas: ElevenLabs (sempre some os caracteres antes e pare se > 2.000 chars), Edge-TTS ou gravação humana.
5. **Processamento vocal + Lip-sync + Whisper:**
   ```bash
   python scripts/process_voices.py --projeto ./projetos/<slug>
   ```
6. **Montagem automática (timeline, BGM auto-ducked, legendas karaokê, `index.html`):**
   ```bash
   python scripts/build_episode.py --projeto ./projetos/<slug>
   ```
   *(Use `--sem-vozes` para prévia visual rápida antes de gerar as vozes.)*
7. **Direção visual:** personalize `compositions/` (overlays, HUD, stage) e `shared/director.js` (no caso 3D) ou `assets/imagens/` (no caso ilustrado).
8. **Auditoria, Render e Revisão Visual:**
   ```bash
   python scripts/verify_audio_mix.py --projeto ./projetos/<slug>
   cd ./projetos/<slug> && npm run check && npm run render
   python scripts/contact_sheet.py ./projetos/<slug>/renders/<arquivo>.mp4 ./projetos/<slug>/renders/folha.jpg --qtd 8
   ```

## 3. Regras Inegociáveis

- **Frame 0 com gancho imediato:** nunca comece em tela preta.
- **Render determinístico:** proibido `Math.random()`, `Date.now()` ou `requestAnimationFrame` para animação. Use `hashFloat`, `hf-seek` e GSAP `{ paused: true }`.
- **Áudio limpo e nivelado:** cada fala normalizada em `-14.5 LUFS`; mix final entre `-15.5` e `-12.5 LUFS`, `TP ≤ -1.0 dBFS`.
- **Segurança:** nunca salve API keys, tokens ou caminhos pessoais absolutos dentro dos arquivos do projeto.
- **Revisão obrigatória:** inspecione a folha de contato (`contact_sheet.py`) antes de dar a tarefa como concluída.

## 4. Referências desta Skill

- `references/estilos-visuais.md` — Direção visual de 2D Suspense/CRT, 2D Ilustrado, Motion Editorial e Híbrido.
- `references/engine-3d-api.md` — API real do motor 3D (`BlockyRig`, `animations`, `lipsync`, `CinemaCamera`, `LightingSystem`, cenários).
- `references/audio-e-vozes.md` — VoiceStudio/OmniVoice, ElevenLabs, Edge-TTS, FFmpeg, Whisper e targets de loudness.
- `references/hyperframes-patterns.md` — Tracks multi-camada, `hf-seek`, `buildReady`, legendas e safe zones.
