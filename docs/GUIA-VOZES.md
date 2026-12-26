# Guia de Vozes — VoiceStudio (OmniVoice), ElevenLabs e Edge-TTS

Um bom áudio responde por metade da retenção de qualquer história. Este guia mostra como gerar, clonar, normalizar e sincronizar vozes em português para **qualquer estilo de história**.

---

## 1. Regra de Ouro: Uma Fala por Arquivo

Nunca gere um episódio inteiro com vários personagens em um único MP3. Use sempre:
```text
assets/vozes/.raw/
├── leo-01.wav (ou .mp3)
├── nina-02.wav
└── leo-03.wav
```
Vantagens:
- Você pode refazer uma única fala ruim sem gastar tempo/crédito nas outras.
- Cada personagem recebe seu próprio volume e velocidade (`atempo`).
- O `build_episode.py` controla exatamente a pausa dramática entre cada fala.
- O lip-sync e as legendas ficam travados com precisão de milissegundos.

---

## 2. Opção 1: VoiceStudio / OmniVoice (Local e Gratuito — Recomendado)

O **VoiceStudio** embute o modelo **OmniVoice** (`k2-fsa/OmniVoice`), capaz de clonar qualquer voz em português a partir de um clipe limpo de **3 a 5 segundos**.

### 2.1. Como configurar
1. Instale o VoiceStudio no seu computador.
2. Descubra o caminho da pasta `runtime/project` dele (onde fica o pacote `omnivoice`).
3. No seu `.env`, configure:
   ```env
   VOICESTUDIO_PROJECT=/caminho/para/VoiceStudio/runtime/project
   HF_HOME=/caminho/para/cache_modelos
   ```
   *(No Windows, ex.: `C:\Users\<SEU_USUARIO>\AppData\Roaming\VoiceStudio\runtime\project`.)*

### 2.2. Como preparar um áudio de referência limpo (3–5s)
Escolha um trecho onde o personagem/narrador fale com clareza, **sem música e sem ruído**, e extraia em `24kHz mono WAV` usando o utilitário incluído:
```bash
python scripts/clip_tools.py extract-ref gravacao_limpa.mp4 \
  ./projetos/meu-ep01/assets/vozes/refs/narrador_ref.wav \
  --inicio 1.2 --duracao 4.0
```
Depois anote a **transcrição exata** desse trecho no `elenco.json`:
```json
"voicestudio": {
  "ref_audio": "assets/vozes/refs/narrador_ref.wav",
  "ref_text": "Se a luz do corredor piscar três vezes, não abra a porta.",
  "velocidade": 1.0
}
```

### 2.3. Gerar as falas
```bash
# 1. Conferir orçamento e arquivos (não gera áudio)
python scripts/generate_voices_voicestudio.py --projeto ./projetos/meu-ep01 --dry-run

# 2. Gerar todas as falas
python scripts/generate_voices_voicestudio.py --projeto ./projetos/meu-ep01

# 3. Gerar só um personagem ou só o que faltou
python scripts/generate_voices_voicestudio.py --projeto ./projetos/meu-ep01 --personagem narrador --so-faltantes
```

### 2.4. Dicas de qualidade no OmniVoice
- **`--num-step 24`:** ótimo equilíbrio entre velocidade e naturalidade (use `32` para ainda mais fidelidade em GPU).
- **`--guidance-scale 2.0`:** mantém a pronúncia natural em português sem distorcer a voz clonada.
- **`seed` por fala:** se uma fala sair com entonação estranha, basta adicionar `"seed": 999` naquela fala no `episode.json` e regerar só ela!
- **CPU vs GPU:** em GPU NVIDIA (`cuda`), cada frase leva poucos segundos. Em CPU (`--device cpu`), espere ~30–90s por frase.

---

## 3. Opção 2: ElevenLabs (Nuvem, Expressivo)

Ótima para elencos com muitos personagens distintos ou emoção teatral forte:
- Use modelo rápido (`eleven_flash_v2_5`) para testes/rascunhos.
- Use modelo expressivo (`eleven_v4`) para a versão final.
- **Controle de gastos:** some os caracteres das falas antes de gerar. Um episódio curto (40–50s) costuma ter **600 a 1.000 caracteres**. Se passar de **2.000 caracteres**, revise o roteiro antes.
- Nunca salve `ELEVENLABS_API_KEY` no repositório — use o `.env` ou o MCP oficial.
- Salve cada fala gerada em `assets/vozes/.raw/<id>.mp3`.

---

## 4. Opção 3: Edge-TTS (Gratuito, Sem GPU)

Se o computador não tiver GPU e você quiser testar rapidamente vozes brasileiras:
```bash
pip install edge-tts
edge-tts --voice pt-BR-AntonioNeural --text "Sua frase aqui." --write-media ./projetos/meu-ep01/assets/vozes/.raw/nar-01.mp3
```
Outras vozes PT-BR populares: `pt-BR-FranciscaNeural`, `pt-BR-ThalitaNeural`, `pt-BR-AntonioNeural`.

---

## 5. Opção 4: Gravação Própria

Grave cada fala no celular ou microfone em ambiente silencioso e salve como `assets/vozes/.raw/<id>.m4a` (ou `.wav`/`.mp3`).

---

## 6. Direção de Ritmo por Estilo de História

| Estilo | Ritmo / Velocidade sugerida | Pausas entre falas |
|---|---|---|
| **Reels/TikTok de comédia ou drama (`3d-cubico`)** | `atempo: 1.08–1.15` (mais ágil!) | `0.20–0.45s` |
| **Suspense / Terror / Regras (`2d-suspense`)** | `atempo: 0.92–1.00` (calmo e grave) | `0.45–1.10s` *(nunca corte as pausas!)* |
| **Fantasia / Infantil / Emocional (`2d-ilustrado`)** | `atempo: 0.98–1.05` (claro e expressivo) | `0.30–0.55s` |
| **Documentário / Motion (`motion-editorial`)** | `atempo: 1.02–1.08` (firme e articulado) | `0.25–0.45s` |

---

## 7. Normalização e Lip-Sync (`process_voices.py`)

Depois de colocar os áudios em `assets/vozes/.raw/`, rode sempre:
```bash
python scripts/process_voices.py --projeto ./projetos/meu-ep01
```
Por quê? Diferentes vozes (e diferentes gerações da mesma IA) costumam vir com volumes muito desiguais (às vezes 10–14 dB de diferença!). O `process_voices.py`:
- Iguala **cada fala** para **`-14.5 LUFS`** (`TP -1.5 dBTP`).
- Gera o envelope RMS a 30 fps (`"envelope": [0.0, 0.24, 0.88, ...]`) no `<id>.json` para lip-sync automático.
- Alinha cada palavra do roteiro ao tempo real usando Faster-Whisper.
