# Documentação Completa — Criador de Histórias

Bem-vindo ao guia completo do **Criador de Histórias** — um kit aberto, modular e **multi-estilo** para planejar, dublar, editar, legendar e renderizar histórias em vídeo com ajuda de IA.

> **Serve para qualquer estilo de história:** comédia/drama 3D cúbico (voxel), terror/suspense minimalista 2D com estética CRT/VHS, histórias ilustradas (anime, HQ, infantil, fantasia), documentários/motion editorial e até vídeos híbridos com filmagens reais ou geradas por IA.

---

## 1. Requisitos do Computador

| Ferramenta | Versão recomendada | Obrigatória? | Para quê |
|---|---|---|---|
| **Node.js** | 18+ (LTS) | Sim | Rodar o HyperFrames (`preview`, `check`, `render`) |
| **Python** | 3.11 ou 3.12 | Sim | Scripts de áudio, montagem, transcrição e folha de contato |
| **FFmpeg + FFprobe** | 6+ no `PATH` | Sim | Cortes, loudness EBU R128, conversão 9:16, legendas e mixagem |
| **Faster-Whisper** | `>=1.0.0` | Recomendado | Timestamps palavra por palavra e transcrição SRT/JSON |
| **VoiceStudio / OmniVoice** | Local (CUDA ou CPU) | Opcional | Clonagem e geração de vozes locais grátis em PT-BR |
| **GPU NVIDIA (6 GB+ VRAM)** | Ex.: GTX 1660 / RTX 3060 | Opcional | Acelera geração local no VoiceStudio e render WebGL 3D |

---

## 2. Instalação Passo a Passo

### 2.1. Instalar Node.js, Python e FFmpeg

- **Windows (via winget):**
  ```powershell
  winget install OpenJS.NodeJS.LTS
  winget install Python.Python.3.12
  winget install Gyan.FFmpeg
  ```
- **macOS (via Homebrew):**
  ```bash
  brew install node python@3.12 ffmpeg
  ```
- **Linux (Ubuntu/Debian):**
  ```bash
  sudo apt update && sudo apt install -y nodejs npm python3 python3-pip ffmpeg
  ```

Confira se tudo está no `PATH`:
```bash
node --version
python --version
ffmpeg -version
ffprobe -version
```

### 2.2. Instalar dependências Python do projeto

Na raiz do repositório:
```bash
pip install -r requirements.txt
```

### 2.3. Configurar variáveis de ambiente

Copie `.env.example` para `.env`:
```bash
cp .env.example .env
```
- Se você usar **VoiceStudio** local, preencha `VOICESTUDIO_PROJECT` com o caminho da pasta `runtime/project` dentro da instalação do VoiceStudio.
- Se quiser guardar os modelos (OmniVoice / Faster-Whisper) em outro disco, preencha `HF_HOME`.
- Se quiser usar **ElevenLabs** opcionalmente, preencha `ELEVENLABS_API_KEY`.
- **Nunca faça commit do `.env`!** Ele já está protegido no `.gitignore`.

---

## 3. Estrutura de Pastas do Repositório

```text
criador-de-historias/
├── AGENTS.md                 # Manual operacional completo para IAs
├── CLAUDE.md                 # Atalho para Claude Code / agentes compatíveis
├── README.md                 # Visão geral e Quick Start
├── requirements.txt          # Dependências Python
├── .env.example              # Modelo de variáveis de ambiente
├── docs/                     # Documentação completa para humanos
│   ├── DOCUMENTACAO.md
│   ├── GUIA-VOZES.md
│   ├── GUIA-FFMPEG.md
│   ├── GUIA-HYPERFRAMES.md
│   └── GUIA-ESTILOS-E-ROTEIRO.md
├── engine/
│   ├── lib/                  # gsap.min.js + three/ (compartilhados)
│   ├── 2d-kit/fx.js          # Helpers determinísticos 2D/CRT/Ken Burns/partículas
│   └── 3d-cubico/shared/     # Motor voxel 3D (BlockyRig, CinemaCamera, cenários, lip-sync)
├── scripts/
│   ├── new_episode.py        # Cria um novo episódio a partir de qualquer estilo
│   ├── generate_voices_voicestudio.py
│   ├── process_voices.py     # Normalização LUFS + lip-sync RMS + Whisper word-sync
│   ├── synthesize_audio.py   # Gera BGM e SFX sem copyright
│   ├── build_episode.py      # Monta timeline, BGM ducked, legendas e index.html
│   ├── verify_audio_mix.py   # Auditoria EBU R128 antes do render
│   ├── contact_sheet.py      # Gera folha de contato JPG para revisão visual
│   └── clip_tools.py         # Utilitário FFmpeg (cut, extract-ref, transcribe, burn-subs, to-vertical)
├── templates/
│   ├── 3d-cubico/            # Starter "O Café Que Mudou Tudo" (Leo & Nina)
│   ├── 2d-suspense/          # Starter "As 3 Regras da Cabana" (CRT/VHS)
│   └── 2d-ilustrado/         # Starter "A Carta no Sótão" (Ken Burns/HQ/Motion)
└── skill/
    └── criador-de-historias/ # Agent Skill pronta para instalar em qualquer IA
```

---

## 4. Fluxo Completo: Do Zero ao Vídeo Final

### Passo 1 — Criar o episódio
Escolha o estilo e a proporção (`9:16` vertical ou `16:9` horizontal):
```bash
# Exemplos:
python scripts/new_episode.py cafe-ep01 --estilo 3d-cubico --formato 9:16
python scripts/new_episode.py regras-ep01 --estilo 2d-suspense --formato 16:9
python scripts/new_episode.py carta-ep01 --estilo 2d-ilustrado --formato 9:16
python scripts/new_episode.py doc-ep01 --estilo motion-editorial --formato 9:16
```

### Passo 2 — Editar roteiro e elenco
Dentro de `./projetos/<slug>/`:
- **`episode.json`**: título, cenas, ordem das falas, pausas, música principal, música de virada e SFX.
- **`elenco.json`**: lista de personagens, velocidade (`atempo`), referência de voz do VoiceStudio (`ref_audio` + `ref_text`) e opcionalmente IDs de outro provedor.

### Passo 3 — Criar trilha e efeitos sonoros base
```bash
python scripts/synthesize_audio.py --projeto ./projetos/<slug>
```
Isso cria 3 trilhas procedurais (`bgm_light.mp3`, `bgm_melancholic.mp3`, `bgm_suspense.mp3`) e 6 efeitos (`whoosh`, `chime`, `notif`, `impact`, `sub_boom`, `room_tone`) livres de direitos autorais. Se quiser usar suas próprias músicas/SFX, basta substituir os arquivos mantendo o mesmo nome.

### Passo 4 — Gerar as vozes
Veja o **[`GUIA-VOZES.md`](./GUIA-VOZES.md)** para todas as opções (VoiceStudio local, ElevenLabs, Edge-TTS ou microfone próprio).
Resumo rápido com VoiceStudio:
```bash
python scripts/generate_voices_voicestudio.py --projeto ./projetos/<slug> --dry-run
python scripts/generate_voices_voicestudio.py --projeto ./projetos/<slug>
```

### Passo 5 — Processar vozes, lip-sync e legendas
```bash
python scripts/process_voices.py --projeto ./projetos/<slug>
```
Cada fala recebe:
1. ajuste de ritmo (`atempo`);
2. limpeza básica (high-pass 85 Hz + compressor suave + limiter);
3. normalização exata em **`-14.5 LUFS`** (`TP -1.5 dBTP`);
4. envelope RMS a 30 fps (usado para abrir/fechar boca no 3D ou animar elementos 2D);
5. timestamps exatos palavra por palavra via Faster-Whisper.

### Passo 6 — Montar o projeto HyperFrames
```bash
python scripts/build_episode.py --projeto ./projetos/<slug>
```
Gera automaticamente:
- `assets/bgm/bgm_master.mp3` (com auto-ducking `-12.5 dB` sempre que alguém fala e crossfade suave na cena de virada);
- `shared/episode_timeline.js`;
- `compositions/captions.html` (legendas karaokê adaptadas para 9:16 ou 16:9);
- `index.html` com todas as tracks conectadas.

### Passo 7 — Validar áudio e visual
```bash
python scripts/verify_audio_mix.py --projeto ./projetos/<slug>
cd ./projetos/<slug>
npm run check
npm run dev     # abre prévia interativa no navegador
```

### Passo 8 — Renderizar e inspecionar
```bash
cd ./projetos/<slug>
npm run render
```
Depois gere uma folha de contato para revisar rapidamente vários frames de uma vez:
```bash
python scripts/contact_sheet.py ./projetos/<slug>/renders/<nome>.mp4 ./projetos/<slug>/renders/folha.jpg --qtd 8
```

---

## 5. Como Compartilhar com um Amigo

O repositório é público! Basta enviar o link para o seu amigo clonar direto:
```bash
git clone https://github.com/1lucasarantes/edita-ai.git
cd edita-ai
```
1. Ele segue a seção **Instalação Passo a Passo** acima.
2. Ele pode usar qualquer IA compatível pedindo algo como:
   > *"Leia `AGENTS.md` e crie uma história de suspense 2D de 40 segundos sobre um elevador parado no 13º andar, usando VoiceStudio para a narração."*

---

## 6. Perguntas Frequentes (FAQ)

**Preciso de placa de vídeo (GPU)?**
Não! Os templates 2D (`2d-suspense`, `2d-ilustrado`, `motion-editorial`), o Whisper em CPU (`int8`), o FFmpeg e até o VoiceStudio funcionam em CPU (apenas mais devagar). Para 3D pesado ou VoiceStudio rápido, uma GPU NVIDIA de 6 GB+ ajuda bastante.

**Posso misturar estilos no mesmo episódio?**
Sim! Como o HyperFrames é HTML/CSS/JS, você pode colocar uma track de vídeo real, um canvas Three.js 3D e overlays 2D/CRT no mesmo `index.html`.

**Posso usar músicas e vozes gravadas no celular?**
Sim! Salve suas falas em `assets/vozes/.raw/<id>.m4a` (ou `.wav`/`.mp3`) e rode `process_voices.py` — ele normaliza e alinha tudo automaticamente.

**Onde ficam os vídeos prontos?**
Em `./projetos/<slug>/renders/`. A pasta `projetos/` está no `.gitignore`, então seus vídeos e testes nunca poluem o repositório.
