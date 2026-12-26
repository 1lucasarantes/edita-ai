# Guia de FFmpeg — Cortes, Legendas, Transcrição e Áudio

O **FFmpeg** (junto com o **Faster-Whisper**) faz todo o trabalho pesado de mídia antes e depois da edição no HyperFrames. Todos os comandos abaixo estão prontos no utilitário `scripts/clip_tools.py` ou diretamente no terminal.

---

## 1. Usando o `scripts/clip_tools.py`

### Inspecionar qualquer vídeo ou áudio (`probe`)
```bash
python scripts/clip_tools.py probe video.mp4
```

### Cortar um trecho exato (`cut`)
```bash
python scripts/clip_tools.py cut video_bruto.mp4 corte.mp4 --inicio 12.5 --fim 48.0
```

### Extrair áudio limpo de referência para o VoiceStudio (`extract-ref`)
```bash
python scripts/clip_tools.py extract-ref gravacao.mp4 ref_voz.wav --inicio 1.0 --duracao 4.0
```
*(Aplica high-pass 80 Hz e exporta em `24000 Hz`, mono, WAV — formato ideal para o OmniVoice.)*

### Transcrever áudio ou vídeo com Faster-Whisper (`transcribe`)
```bash
python scripts/clip_tools.py transcribe podcast.mp4 ./saida --modelo large-v3-turbo --idioma pt
```
Gera automaticamente:
- `./saida/podcast.json` (segmentos + timestamps palavra por palavra);
- `./saida/podcast.srt` (legenda pronta para YouTube, CapCut ou queimar no vídeo).

> **Dica de memória RAM:** se o modelo `large-v3-turbo` der erro de memória, use `--modelo small` ou `--modelo medium`.

### Queimar legenda `.srt` ou `.ass` no vídeo (`burn-subs`)
```bash
python scripts/clip_tools.py burn-subs video.mp4 ./saida/podcast.srt video_legendado.mp4
```

### Converter vídeo horizontal (16:9) para vertical (9:16 — 1080×1920)
- **Com fundo borrado (não corta as laterais):**
  ```bash
  python scripts/clip_tools.py to-vertical entrada_16x9.mp4 saida_9x16.mp4 --modo blur
  ```
- **Com corte central (preenche a tela toda):**
  ```bash
  python scripts/clip_tools.py to-vertical entrada_16x9.mp4 saida_9x16.mp4 --modo crop
  ```

---

## 2. Receitas Úteis de FFmpeg Direto

### Medir Loudness (LUFS) e True Peak
```bash
ffmpeg -hide_banner -i video.mp4 -af ebur128=framelog=quiet:peak=true -f null -
```
Alvos recomendados:
- **Reels / TikTok / Shorts / YouTube:** **`-14.0 LUFS`** (faixa aceita `-15.5` a `-12.5`), True Peak **`≤ -1.0 dBTP`**.

### Normalizar um vídeo/áudio em 2 passos (EBU R128)
```bash
# Passo 1: medir
ffmpeg -i entrada.mp4 -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null -

# Passo 2: aplicar usando os valores measured_* do passo 1
ffmpeg -i entrada.mp4 -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=...:measured_TP=...:measured_LRA=...:measured_thresh=...:offset=...:linear=true" -c:v copy saida.mp4
```

### Remover silêncios mortos das pontas
```bash
ffmpeg -i fala.wav -af "silenceremove=start_periods=1:start_threshold=-42dB:detection=peak,areverse,silenceremove=start_periods=1:start_threshold=-42dB:detection=peak,areverse" fala_limpa.wav
```

### Acelerar ou desacelerar voz sem mudar o tom (`atempo`)
```bash
ffmpeg -i fala.mp3 -af "atempo=1.12" fala_rapida.mp3
```
*(Aceita valores entre `0.5` e `2.0`. Acima de 15% costuma soar artificial.)*

### Cadeia de áudio para voz "atrás da porta" / telefone / rádio
- **Voz abafada atrás de uma porta:**
  ```bash
  ffmpeg -i fala.mp3 -af "highpass=f=110,lowpass=f=420,aecho=0.8:0.88:42:0.30" abafada.mp3
  ```
- **Voz de telefone / rádio antigo:**
  ```bash
  ffmpeg -i fala.mp3 -af "highpass=f=320,lowpass=f=3200,acompressor=threshold=-18dB:ratio=4" telefone.mp3
  ```

### Reduzir peso de um MP4 mantendo qualidade para redes sociais
```bash
ffmpeg -i render.mp4 -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 192k final_web.mp4
```

---

## 3. Folha de Contato Visual (`scripts/contact_sheet.py`)

Evite usar o filtro `drawtext` do FFmpeg no Windows (algumas builds travam com segfault). Use sempre:
```bash
python scripts/contact_sheet.py video.mp4 folha.jpg --qtd 8
# ou escolhendo timestamps exatos:
python scripts/contact_sheet.py video.mp4 folha.jpg --tempos 0.1 2.0 5.5 10.0 14.5
```
Isso gera uma grade `.jpg` leve com o tempo marcado em cada quadro para você (ou a IA) validar enquadramento, legendas e transições.
