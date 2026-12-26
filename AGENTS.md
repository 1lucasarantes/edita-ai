# AGENTS.md — Manual Operacional Completo para IAs

Este arquivo é a **fonte da verdade** para qualquer agente de IA (Antigravity, Claude Code, Codex, Cursor, etc.) que operar neste repositório para planejar, escrever, gerar vozes, animar, legendar, auditar e renderizar **histórias em vídeo de qualquer estilo**.

---

## 0. Regra Zero: Qual Estilo de História?

**NUNCA assuma que toda história é 3D cúbica.** Antes de criar um episódio, identifique (ou pergunte ao usuário):
1. **Estilo visual:**
   - `3d-cubico` — Personagens e cenários 3D voxel em Three.js (`engine/3d-cubico/`).
   - `2d-suspense` — Minimalismo geométrico, silhuetas SVG, estética CRT/VHS, `REC` piscando, cartões `REGRA [1]`.
   - `2d-ilustrado` — Ilustrações 2D, anime, HQ, infantil, fantasia (imagens PNG/JPG/WebP em `assets/imagens/` com Ken Burns, parallax 2.5D e partículas).
   - `motion-editorial` — Documentário curto, curiosidade, história por chat/SMS, tipografia cinética e colagem.
   - `hibrido` — Cortes de vídeo real/B-roll/AI video via FFmpeg (`scripts/clip_tools.py`) + overlays/legendas no HyperFrames.
2. **Formato:** `9:16` (`1080×1920`, Reels/TikTok/Shorts) ou `16:9` (`1920×1080`, YouTube).
3. **Duração alvo:**
   - Curto viral (padrão): **30s a 60s**.
   - Narrativa longa (ex.: suspense / documentário): **2 min a 6 min**.
4. **Provedor de voz:**
   - **VoiceStudio / OmniVoice local** (recomendado, gratuito com clonagem por áudio de referência 3–5s).
   - **ElevenLabs** (opcional, em nuvem — **sempre** some caracteres antes e avise se passar de 2.000 chars).
   - **Edge-TTS** (opcional, gratuito, sem GPU).
   - **Gravação manual** (o usuário salva `.wav`/`.mp3` em `assets/vozes/.raw/`).

---

## 1. Regras Inegociáveis de Qualidade e Segurança

1. **Segurança e privacidade:**
   - **NUNCA** escreva API keys, tokens ou caminhos pessoais absolutos dentro do repositório, de `elenco.json` ou de `episode.json`.
   - Use apenas variáveis de ambiente (`VOICESTUDIO_PROJECT`, `HF_HOME`, `OMNIVOICE_MODEL`, `ELEVENLABS_API_KEY`).
   - Use `elenco.example.json` como modelo; `elenco.json` e `.env` ficam no `.gitignore`.
2. **Frame 0 obrigatório (gancho imediato):**
   - Nunca comece com tela preta ou fade-in lento. O título/cenário principal deve estar legível **no frame `t = 0.0`**.
3. **Determinismo total no HyperFrames:**
   - **Proibido usar `Math.random()`**, `Date.now()` ou `requestAnimationFrame()` para dirigir animações.
   - Use `hashFloat` / `createDeterministicParticles` (de `shared/fx.js` ou `shared/prng.js`) e reaja apenas ao evento `hf-seek` ou a timelines GSAP `{ paused: true }`.
4. **Áudio profissional (padrão obrigatório):**
   - Uma fala por arquivo (`assets/vozes/<id>.mp3`). Nunca gere a história inteira num único arquivo quando houver múltiplos personagens ou cenas.
   - Cada fala é normalizada individualmente para **`-14.5 LUFS`** (`TP ≤ -1.5 dBTP`) via `scripts/process_voices.py`.
   - A BGM usa **auto-ducking** (`-12.5 dB` sob a fala) gerado automaticamente por `scripts/build_episode.py`.
   - O mix final deve passar no `scripts/verify_audio_mix.py` com **`-15.5 ≤ LUFS ≤ -12.5`** e **`TP ≤ -1.0 dBFS`**.
5. **Legendas & Safe Zones:**
   - Legendas karaokê palavra por palavra sincronizadas com Faster-Whisper (ou fallback proporcional se Whisper não estiver instalado).
   - Em `9:16` (`1080×1920`), mantenha textos principais longe das bordas e da UI do Instagram/TikTok (topo `≥ 60px`, base das legendas perto de `y = 1410px`, nunca acima de `y = 1650px`).
6. **Revisão visual obrigatória:**
   - Nunca entregue um `.mp4` sem rodar `scripts/contact_sheet.py` e inspecionar visualmente a folha de contato gerada.

---

## 2. Pipeline Padrão em 8 Etapas

Execute sempre nesta ordem:

### Etapa 1 — Criar a estrutura do episódio
```bash
python scripts/new_episode.py <slug> --estilo <3d-cubico|2d-suspense|2d-ilustrado|motion-editorial> --formato <9:16|16:9>
```
Isso cria `./projetos/<slug>/` com `lib/`, `shared/`, `compositions/`, `assets/`, `episode.json` e `elenco.json` prontos.

### Etapa 2 — Escrever o roteiro e configurar `episode.json` + `elenco.json`
Edite `./projetos/<slug>/episode.json`:
- Defina `titulo`, `estilo`, `formato`, `cor_fundo`, `cor_destaque`.
- Liste as `cenas` na ordem (marque a última como `"eh_final": true` se houver tela de votação A/B ou CTA).
- Liste todas as `falas` em ordem cronológica (cada uma com `id`, `personagem`, `cena`, `texto`, `pausa_depois`, e opcionalmente `eh_pensamento`, `atempo`, `velocidade_tts`).
- Para `2d-ilustrado`: coloque as artes (PNG/JPG/WebP) em `assets/imagens/` com os nomes referenciados nas cenas.
- Para `hibrido`: corte/prepare os vídeos de fundo usando `scripts/clip_tools.py cut` ou `to-vertical`.

### Etapa 3 — Sintetizar BGM e SFX base (sem copyright)
```bash
python scripts/synthesize_audio.py --projeto ./projetos/<slug>
```
Gera `bgm_light.mp3`, `bgm_melancholic.mp3`, `bgm_suspense.mp3` e os SFX (`whoosh.mp3`, `chime.mp3`, `notif.mp3`, `impact.mp3`, `sub_boom.mp3`, `room_tone.mp3`). O usuário pode substituir qualquer arquivo mantendo o mesmo nome.

### Etapa 4 — Gerar vozes (uma por fala em `assets/vozes/.raw/`)
- **Opção A — VoiceStudio / OmniVoice local (preferida):**
  1. Se ainda não tiver áudio de referência (3–5s limpo) do personagem:
     ```bash
     python scripts/clip_tools.py extract-ref gravacao.mp4 ./projetos/<slug>/assets/vozes/refs/narrador_ref.wav --inicio 1.0 --duracao 4.0
     ```
  2. Confira o orçamento (dry-run):
     ```bash
     python scripts/generate_voices_voicestudio.py --projeto ./projetos/<slug> --dry-run
     ```
  3. Gere os áudios:
     ```bash
     python scripts/generate_voices_voicestudio.py --projeto ./projetos/<slug>
     ```
- **Opção B — ElevenLabs (opcional):**
  - **Obrigatório:** some todos os caracteres das falas e mostre a estimativa ao usuário. **Se passar de 2.000 caracteres, pare e peça confirmação.**
  - Salve cada fala como `assets/vozes/.raw/<id>.mp3`.
- **Opção C — Edge-TTS ou gravação humana:**
  - Salve cada fala como `assets/vozes/.raw/<id>.mp3` ou `.wav`.

### Etapa 5 — Processar vozes, lip-sync e transcrição (FFmpeg + Faster-Whisper)
```bash
python scripts/process_voices.py --projeto ./projetos/<slug>
```
- Se a máquina tiver pouca RAM, passe `--whisper-model small` ou `--sem-whisper`.
- Saída para cada fala: `assets/vozes/<id>.mp3` (normalizado em `-14.5 LUFS`) e `assets/vozes/<id>.json` (timestamps palavra por palavra + envelope RMS 30 fps para lip-sync).

### Etapa 6 — Construir timeline, BGM ducked, legendas e `index.html`
```bash
python scripts/build_episode.py --projeto ./projetos/<slug>
```
*(Para prévia visual rápida antes das vozes existirem, use `--sem-vozes`.)*

### Etapa 7 — Personalizar a direção visual das cenas
Adapte os arquivos em `./projetos/<slug>/compositions/` e `shared/` conforme o estilo:
- **`3d-cubico`:** ajuste elenco em `shared/characters/cast.js` e câmeras/emoções/cenários em `shared/director.js`. Reutilize `CinemaCamera`, `LightingSystem`, `VoxelApartmentSet`, `VoxelBeachSet`, `VoxelChristmasSet`, `LivingVoxelSet`, `ParticleSystem`.
- **`2d-suspense`:** edite `compositions/stage2d.html` (SVG minimalista, silhuetas, linhas de chão, glitch CRT via `crtGlitch`), `hud_rec.html` e cartões `REGRA [N]` nos overlays de cena. **Não corte pausas curtas** de suspense.
- **`2d-ilustrado` / `motion-editorial`:** adicione as camadas de imagem em `assets/imagens/`, configure `kenBurnsTransform` / `parallaxOffset` em `compositions/stage_ilustrado.html` e crie cards/títulos nos overlays `scene*.html`.
- **`hibrido`:** posicione `<video class="clip" ...>` em uma track de fundo no `index.html` (ou corte antes com `scripts/clip_tools.py`), mantendo `captions.html`, `hud` e áudio nas tracks superiores.

### Etapa 8 — Auditoria de Áudio, Check, Render e Revisão Visual
```bash
# 1. Auditoria seca de áudio (EBU R128 + overlaps + arquivos ausentes)
python scripts/verify_audio_mix.py --projeto ./projetos/<slug>

# 2. Validação técnica do HyperFrames
cd ./projetos/<slug> && npm run check

# 3. Render final 30 fps
npm run render

# 4. Folha de contato visual (volte para a raiz do repo se preferir)
python scripts/contact_sheet.py ./projetos/<slug>/renders/<arquivo>.mp4 ./projetos/<slug>/renders/folha.jpg --qtd 8
```
Abra `folha.jpg` e confira:
- Frame 0 tem gancho imediato?
- Personagens/artes estão enquadrados e sem cortes estranhos?
- Legendas estão legíveis, sincronizadas e fora das zonas proibidas?
- Nenhum texto sobrepõe outro texto ou fica cortado nas bordas?

---

## 3. Schemas de Referência

### `episode.json`
```json
{
  "id": "slug-do-ep",
  "titulo": "Título Visível",
  "estilo": "3d-cubico | 2d-suspense | 2d-ilustrado | motion-editorial | hibrido",
  "formato": "9:16 | 16:9",
  "width": 1080,
  "height": 1920,
  "fps": 30,
  "cor_fundo": "#060b1c",
  "cor_destaque": "#FACC15",
  "inicio_lead_s": 0.08,
  "duracao_final_s": 3.0,
  "stage": "compositions/stage3d.html",
  "hud": "compositions/hud_persistente.html",
  "audio": {
    "bgm_principal": "bgm_light.mp3",
    "bgm_virada": "bgm_melancholic.mp3",
    "cena_virada": "scene1_dialogo"
  },
  "cenas": [
    { "id": "scene0_gancho", "overlay": "compositions/scene0_gancho.html", "titulo": "Abertura" },
    { "id": "scene1_dialogo", "overlay": "compositions/scene1_dialogo.html", "titulo": "Conflito" },
    { "id": "scene2_votacao", "overlay": "compositions/scene2_votacao.html", "titulo": "Escolha", "eh_final": true, "duracao_fixa": 3.0 }
  ],
  "falas": [
    {
      "id": "p01",
      "personagem": "narrador",
      "cena": "scene0_gancho",
      "eh_pensamento": false,
      "pausa_depois": 0.30,
      "texto": "Texto exato que será falado e legendado."
    }
  ],
  "sfx": [
    { "arquivo": "whoosh.mp3", "na_cena": "scene1_dialogo", "offset": 0.0, "duracao": 0.32, "volume": 0.25 }
  ]
}
```

### `elenco.json`
```json
{
  "projeto": "Nome da Série",
  "provedor_padrao": "voicestudio",
  "personagens": {
    "narrador": {
      "nome": "Narrador",
      "atempo": 1.0,
      "voicestudio": {
        "ref_audio": "assets/vozes/refs/narrador_ref.wav",
        "ref_text": "Transcrição exata do trecho de referência.",
        "velocidade": 1.0
      },
      "elevenlabs": {
        "voice_id": "SEU_VOICE_ID_AQUI",
        "modelo_final": "eleven_v4",
        "modelo_teste": "eleven_flash_v2_5"
      }
    }
  }
}
```

---

## 4. Resolução Rápida de Problemas

| Problema | Causa provável | Solução |
|---|---|---|
| `VoiceStudio/OmniVoice não encontrado` | `VOICESTUDIO_PROJECT` vazio ou Python errado | Configure `.env` apontando para `VoiceStudio/runtime/project` ou use Edge-TTS/ElevenLabs |
| `Out of memory` no Whisper | Modelo `large-v3` em pouca RAM | Use `--whisper-model large-v3-turbo` ou `--whisper-model small` |
| `verify_audio_mix.py` acusa pico > `-1.0 dBFS` | Soma de voz + SFX + BGM no mesmo instante | Reduza `volume` do SFX em `episode.json` e rode `build_episode.py` novamente |
| Render cintilando / frame fora de ordem | Uso de `Math.random()` ou `requestAnimationFrame` | Substitua por `hashFloat` e dirija tudo via `hf-seek` / timeline GSAP pausada |
| Legenda cobrindo rosto ou HUD | Safe zone errada para o enquadramento | Ajuste `.cap-stage` em `compositions/captions.html` (ou enquadramento no `stage`) |
| `ffmpeg drawtext` trava no Windows | Bug conhecido de build FFmpeg | Use sempre `scripts/contact_sheet.py` (PIL) para rótulos em imagens |
| Cena 3D fica preta | Erro JS no módulo `director.js` ou WebGL | Rode `npm run check` e verifique o console; confira imports relativos de `three.module.js` |

---

## 5. Guias de Referência Detalhados

- `docs/DOCUMENTACAO.md` — Visão completa para humanos.
- `docs/GUIA-VOZES.md` — VoiceStudio, ElevenLabs, Edge-TTS, clonagem e normalização.
- `docs/GUIA-FFMPEG.md` — Cortes, Whisper, legendas, loudness e conversão.
- `docs/GUIA-HYPERFRAMES.md` — Composições, `hf-seek`, GSAP, safe zones e render.
- `docs/GUIA-ESTILOS-E-ROTEIRO.md` — Direção criativa para cada estilo de história.
- `skill/criador-de-historias/SKILL.md` — Skill portátil com referências de API.
