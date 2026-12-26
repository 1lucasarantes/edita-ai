# Criador de Histórias

Fábrica completa e **multi-estilo** para criar histórias animadas e narradas com IA — prontas para **Instagram Reels, TikTok, YouTube Shorts (9:16)** e **YouTube (16:9)**.

> Não é só 3D cúbico: o mesmo pipeline funciona para **qualquer estilo visual** — 3D Cúbico/Voxel, 2D Suspense Analógico (CRT/VHS), 2D Ilustrado (Anime/HQ/Infantil/Fantasia), Motion Editorial (Tipografia Cinética/Colagem/Documental) e Vídeos Híbridos com B-roll real ou gerado por IA.

## O que vem neste repositório

| Camada | Ferramenta | Papel |
|---|---|---|
| **Criação e Edição de Vídeo** | **HyperFrames** + **GSAP** | Composições HTML/CSS/JS multi-track renderizadas frame a frame em 30 fps (`1080×1920` ou `1920×1080`) |
| **Motor 3D (opcional)** | **Three.js** (`engine/3d-cubico/`) | Personagens articulados (`BlockyRig`), lip-sync, câmera de cinema com DoF, iluminação e cenários voxel |
| **Kit 2D / FX (opcional)** | `engine/2d-kit/fx.js` | Ken Burns, parallax 2.5D, glitch CRT/VHS, timecode `REC`, partículas determinísticas e envelope de áudio |
| **Geração de Vozes** | **VoiceStudio / OmniVoice** (local) | Clonagem de voz em português por personagem (suporta também ElevenLabs, Edge-TTS ou gravação própria) |
| **Áudio, Cortes e Legendas** | **FFmpeg** + **Faster-Whisper** | Cortes, normalização EBU R128 (`-14 LUFS`), auto-ducking, transcrição, legendas karaokê, SRT/ASS e folha de contato |
| **Cérebro para IA** | `AGENTS.md` + `skill/criador-de-historias/` | Manual passo a passo e Agent Skill pronta para qualquer IA (Antigravity, Claude Code, Cursor, Codex, etc.) |

## Arquitetura do Pipeline

```mermaid
flowchart LR
    A["Roteiro (episode.json)"] --> B["Vozes (VoiceStudio / ElevenLabs / Edge-TTS)"]
    B --> C["Processamento (FFmpeg -14.5 LUFS + Lip-sync + Whisper)"]
    D["BGM & SFX (synthesize_audio.py)"] --> E["Montagem (build_episode.py)"]
    C --> E
    E --> F["Visual (HyperFrames: 3D, 2D CRT, Ilustrado, Motion)"]
    F --> G["QC (verify_audio_mix.py + hyperframes check + contact_sheet.py)"]
    G --> H["Render Final (.mp4 30fps)"]
```

## Estilos Suportados

| Estilo | Template | Ideal para |
|---|---|---|
| **`3d-cubico`** | `templates/3d-cubico/` | Séries de comédia, drama, ação e escolhas A/B com bonecos voxel 3D e lip-sync |
| **`2d-suspense`** | `templates/2d-suspense/` | Histórias de mistério, terror, "regras", estética câmera de segurança / fita VHS / CRT |
| **`2d-ilustrado`** | `templates/2d-ilustrado/` | Fantasia, anime, HQ, histórias infantis, contos com arte própria/IA + Ken Burns e partículas |
| **`motion-editorial`** | `templates/2d-ilustrado/` | Documentários curtos, curiosidades, histórias por chat/celular, tipografia cinética e colagem |
| **`hibrido`** | `scripts/clip_tools.py` + HyperFrames | Vídeos reais/B-roll/AI video cortados no FFmpeg com legendas, HUD e sound design |

## Quick Start (5 passos)

```bash
git clone https://github.com/1lucasarantes/edita-ai.git
cd edita-ai
```

1. **Pré-requisitos:** instale Node.js 18+, Python 3.11/3.12 e FFmpeg no `PATH`. Depois instale as dependências Python:
   ```bash
   pip install -r requirements.txt
   ```
2. **Configure o ambiente (opcional para VoiceStudio / ElevenLabs):**
   ```bash
   cp .env.example .env
   ```
3. **Crie seu primeiro episódio** (troque `--estilo` e `--formato` como quiser):
   ```bash
   python scripts/new_episode.py minha-historia --estilo 2d-ilustrado --formato 9:16
   ```
4. **Gere áudio base e monte a prévia visual** (mesmo antes de gravar as vozes):
   ```bash
   python scripts/synthesize_audio.py --projeto ./projetos/minha-historia
   python scripts/build_episode.py --projeto ./projetos/minha-historia --sem-vozes
   ```
5. **Abra no HyperFrames Studio ou renderize:**
   ```bash
   cd projetos/minha-historia
   npm run dev      # prévia interativa
   npm run check    # validação técnica
   npm run render   # gera MP4 final em 30 fps
   ```

> Quando quiser adicionar as vozes reais: gere via `scripts/generate_voices_voicestudio.py` (ou salve `.mp3`/`.wav` em `assets/vozes/.raw/`), rode `scripts/process_voices.py`, depois `scripts/build_episode.py` (sem `--sem-vozes`) e audite com `scripts/verify_audio_mix.py`.

## Usando com uma IA (Instalar a Skill)

Copie a pasta `skill/criador-de-historias/` para a pasta de skills do seu assistente:
- **Workspace local:** `.agents/skills/criador-de-historias/`
- **Claude Code:** `.claude/skills/criador-de-historias/`
- **Global (Gemini/Antigravity):** `~/.gemini/config/skills/criador-de-historias/`

E garanta que a IA leia o arquivo **[`AGENTS.md`](./AGENTS.md)** na raiz do repositório.

## Documentação Completa

- **[`AGENTS.md`](./AGENTS.md)** — Manual operacional completo para a IA saber exatamente o que fazer.
- **[`docs/DOCUMENTACAO.md`](./docs/DOCUMENTACAO.md)** — Guia completo passo a passo para humanos (instalação, criação, edição, exportação e FAQ).
- **[`docs/GUIA-VOZES.md`](./docs/GUIA-VOZES.md)** — VoiceStudio (OmniVoice local), clonagem, ElevenLabs, Edge-TTS, normalização e lip-sync.
- **[`docs/GUIA-FFMPEG.md`](./docs/GUIA-FFMPEG.md)** — Cortes, transcrição (Whisper), legendas, áudio EBU R128, conversão 9:16 e folha de contato.
- **[`docs/GUIA-HYPERFRAMES.md`](./docs/GUIA-HYPERFRAMES.md)** — Composição multi-track, `hf-seek`, GSAP determinístico, safe zones e render.
- **[`docs/GUIA-ESTILOS-E-ROTEIRO.md`](./docs/GUIA-ESTILOS-E-ROTEIRO.md)** — Como estruturar roteiros virais e dirigir cada estilo visual.

## Licença

MIT — use, adapte e crie suas próprias histórias à vontade.
