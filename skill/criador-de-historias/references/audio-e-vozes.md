# Referência: Áudio, Vozes e FFmpeg

## 1. Fluxo de Vozes (1 arquivo por fala)
- Pasta de entrada bruta: `assets/vozes/.raw/<id>.wav` ou `.mp3`
- Pasta processada: `assets/vozes/<id>.mp3` + `<id>.json`

### VoiceStudio / OmniVoice (Local)
- Variáveis de ambiente: `VOICESTUDIO_PROJECT`, `HF_HOME`, `OMNIVOICE_MODEL`.
- Referência de clonagem: 3–5s de fala limpa, sem música (`24kHz mono WAV`), extraída com:
  ```bash
  python scripts/clip_tools.py extract-ref fonte.mp4 ref.wav --inicio 1.0 --duracao 4.0
  ```
- Checar orçamento:
  ```bash
  python scripts/generate_voices_voicestudio.py --projeto ./projetos/<slug> --dry-run
  ```
- Gerar:
  ```bash
  python scripts/generate_voices_voicestudio.py --projeto ./projetos/<slug>
  ```

### ElevenLabs (Opcional)
- Some os caracteres antes. Episódio típico de 45s: ~800 chars. **Se passar de 2.000 chars, peça confirmação ao usuário.**
- Nunca grave a chave em arquivo versionado.

### Processamento Obrigatório (`scripts/process_voices.py`)
- `atempo` por personagem/fala
- `highpass=f=85` + `acompressor` + `alimiter`
- Loudness individual: **`-14.5 LUFS`**, **`TP -1.5 dBTP`**
- Envelope RMS a 30 fps para lip-sync
- Timestamps por palavra via Faster-Whisper (`--sem-whisper` para fallback rápido)

## 2. Alvos Finais de Mixagem (`scripts/verify_audio_mix.py`)
- **Integrated Loudness (I):** `-15.5` a `-12.5 LUFS` (alvo ideal: `-14.0 LUFS`)
- **True Peak (TP):** `≤ -1.0 dBFS`
- **Auto-ducking da BGM:** `-12.5 dB` sob a fala (attack `70ms`, release `160ms`), gerado por `scripts/build_episode.py`
- **Zero sobreposição** na mesma `data-track-index`
