#!/usr/bin/env python3
"""
Gera falas individuais em português (uma por arquivo) usando VoiceStudio / OmniVoice local.

Configuração por variáveis de ambiente (sem caminhos fixos no código):
  VOICESTUDIO_PROJECT  Caminho para a pasta 'runtime/project' do VoiceStudio
  HF_HOME              Cache opcional dos modelos Hugging Face / OmniVoice
  OMNIVOICE_MODEL      Repo ou caminho local do modelo (padrão: k2-fsa/OmniVoice)

Uso:
  python scripts/generate_voices_voicestudio.py --projeto ./projetos/meu-ep01 --dry-run
  python scripts/generate_voices_voicestudio.py --projeto ./projetos/meu-ep01
  python scripts/generate_voices_voicestudio.py --projeto ./projetos/meu-ep01 --personagem narrador --so-faltantes
"""
from __future__ import annotations

import argparse
import gc
import json
import os
import sys
from pathlib import Path


def load_json(path: Path) -> dict:
    if not path.exists():
        raise FileNotFoundError(f"Arquivo não encontrado: {path}")
    return json.loads(path.read_text(encoding="utf-8"))


def compute_budget(episode: dict) -> tuple[int, int]:
    lines = episode.get("falas", [])
    total_chars = sum(len(item.get("texto", "")) for item in lines)
    return len(lines), total_chars


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Gera falas por personagem usando VoiceStudio / OmniVoice (clonagem local)."
    )
    parser.add_argument("--projeto", required=True, help="Pasta do episódio (com episode.json e elenco.json)")
    parser.add_argument("--personagem", default=None, help="Gerar apenas para este personagem")
    parser.add_argument("--so-faltantes", action="store_true", help="Pula falas que já existem em .raw/")
    parser.add_argument("--num-step", type=int, default=24, help="Passos de difusão OmniVoice (padrão: 24)")
    parser.add_argument("--guidance-scale", type=float, default=2.0, help="Guidance scale (padrão: 2.0)")
    parser.add_argument("--idioma", default="pt", help="Código do idioma (padrão: pt)")
    parser.add_argument("--device", choices=["auto", "cuda", "cpu"], default="auto", help="Dispositivo de inferência")
    parser.add_argument("--dry-run", action="store_true", help="Apenas mostra plano e contagem de caracteres")
    args = parser.parse_args()

    proj = Path(args.projeto).resolve()
    episode = load_json(proj / "episode.json")
    elenco_path = proj / "elenco.json"
    if not elenco_path.exists():
        elenco_path = proj / "elenco.example.json"
    elenco = load_json(elenco_path)
    personagens = elenco.get("personagens", {})

    raw_dir = proj / "assets" / "vozes" / ".raw"
    raw_dir.mkdir(parents=True, exist_ok=True)

    falas = episode.get("falas", [])
    if args.personagem:
        falas = [f for f in falas if f.get("personagem") == args.personagem]

    n_lines, total_chars = compute_budget({"falas": falas})
    print(f"[Orçamento] {n_lines} falas | {total_chars} caracteres no total")

    for f in falas:
        pid = f["id"]
        char_id = f["personagem"]
        cfg = personagens.get(char_id, {})
        vs_cfg = cfg.get("voicestudio", {})
        ref_audio = vs_cfg.get("ref_audio", "")
        spd = float(f.get("velocidade_tts", vs_cfg.get("velocidade", 1.0)))
        status = "JA_EXISTE" if (raw_dir / f"{pid}.wav").exists() and args.so_faltantes else "GERAR"
        print(f"  - {pid:16s} | {char_id:10s} | speed={spd:.2f} | ref={ref_audio or '(sem ref)'} | {status}")

    if args.dry_run:
        print("\n[Dry-Run] Nenhum áudio foi gerado.")
        return 0

    # Evita problemas conhecidos de compilação em Windows
    os.environ.setdefault("TORCH_COMPILE_DISABLE", "1")
    os.environ.setdefault("TORCHDYNAMO_DISABLE", "1")
    os.environ.setdefault("TORCHINDUCTOR_DISABLE", "1")
    os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS", "1")
    os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

    vs_project = os.environ.get("VOICESTUDIO_PROJECT", "").strip()
    if vs_project:
        if not Path(vs_project).exists():
            print(f"ERRO: VOICESTUDIO_PROJECT não existe: {vs_project}", file=sys.stderr)
            return 1
        if vs_project not in sys.path:
            sys.path.insert(0, vs_project)

    try:
        import torch
        from pydub import AudioSegment
        from pydub.silence import detect_nonsilent
        from omnivoice.models.omnivoice import OmniVoice
        from omnivoice.utils.audio import save_audio
        from omnivoice.utils.dtype import tts_dtype_name
    except ImportError as exc:
        print("\nERRO: Dependências do VoiceStudio/OmniVoice não encontradas neste Python.", file=sys.stderr)
        print(f"Detalhe: {exc}", file=sys.stderr)
        print("\nComo resolver:", file=sys.stderr)
        print("  1. Defina a variável VOICESTUDIO_PROJECT apontando para '.../VoiceStudio/runtime/project'", file=sys.stderr)
        print("  2. Ou execute com o Python embutido do VoiceStudio.", file=sys.stderr)
        print("  3. Alternativa sem GPU: use Edge-TTS ou ElevenLabs e salve em assets/vozes/.raw/", file=sys.stderr)
        print("     Veja docs/GUIA-VOZES.md para detalhes.", file=sys.stderr)
        return 2

    def trim_silence(seg: "AudioSegment", thresh_db: float = -42.0, pad_ms: int = 38) -> "AudioSegment":
        ranges = detect_nonsilent(seg, min_silence_len=55, silence_thresh=thresh_db)
        if not ranges:
            return seg
        return seg[max(0, ranges[0][0] - pad_ms) : min(len(seg), ranges[-1][1] + pad_ms)]

    if args.device == "auto":
        device = "cuda" if torch.cuda.is_available() else "cpu"
    else:
        device = args.device
    dtype_name = tts_dtype_name(device)
    model_source = os.environ.get("OMNIVOICE_MODEL", "k2-fsa/OmniVoice")

    print(f"\n[OmniVoice] Carregando '{model_source}' em {device} ({dtype_name})...")
    model = OmniVoice.from_pretrained(
        model_source,
        device_map=device,
        dtype=getattr(torch, dtype_name),
    )
    sr = model.sampling_rate

    prompt_cache: dict[str, object] = {}
    generated = 0

    for idx, f in enumerate(falas, start=1):
        pid = f["id"]
        out_wav = raw_dir / f"{pid}.wav"
        if out_wav.exists() and args.so_faltantes:
            print(f"[{idx:02d}/{len(falas)}] Pulando {pid} (já existe).")
            continue

        char_id = f["personagem"]
        char_cfg = personagens.get(char_id, {})
        vs_cfg = char_cfg.get("voicestudio", {})
        ref_rel = vs_cfg.get("ref_audio", "")
        ref_text = vs_cfg.get("ref_text", "")
        speed = float(f.get("velocidade_tts", vs_cfg.get("velocidade", 1.0)))
        seed = int(f.get("seed", 100 + idx))

        gen_kwargs = {
            "text": f["texto"],
            "language": args.idioma,
            "speed": speed,
            "num_step": args.num_step,
            "guidance_scale": args.guidance_scale,
            "seed": seed,
        }

        if ref_rel:
            ref_path = Path(ref_rel)
            if not ref_path.is_absolute():
                ref_path = proj / ref_rel
            if not ref_path.exists():
                print(f"AVISO: Áudio de referência não encontrado para '{char_id}': {ref_path}", file=sys.stderr)
            else:
                cache_key = f"{char_id}::{ref_path}"
                if cache_key not in prompt_cache:
                    print(f"[Clone] Criando prompt de voz para '{char_id}' a partir de {ref_path.name}...")
                    prompt_cache[cache_key] = model.create_voice_clone_prompt(
                        ref_audio=str(ref_path),
                        ref_text=ref_text,
                        preprocess_prompt=True,
                    )
                gen_kwargs["voice_clone_prompt"] = prompt_cache[cache_key]

        audios = model.generate(**gen_kwargs)
        save_audio(str(out_wav), audios[0], sr)
        seg = trim_silence(AudioSegment.from_wav(out_wav))
        seg.export(out_wav, format="wav")
        print(f"[{idx:02d}/{len(falas)}] OK {pid}.wav ({len(seg)/1000:.2f}s) -> {f['texto']}")
        generated += 1

    del prompt_cache
    del model
    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()

    print(f"\nConcluído! {generated} arquivo(s) salvo(s) em: {raw_dir}")
    print(f"Próximo passo: python scripts/process_voices.py --projeto \"{proj}\"")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
