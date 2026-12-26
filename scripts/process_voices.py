#!/usr/bin/env python3
"""
Processa falas brutas de QUALQUER origem (VoiceStudio, ElevenLabs, Edge-TTS ou microfone):
  1. Aplica ajuste de velocidade (atempo) por personagem ou por fala
  2. Cadeia vocal FFmpeg (highpass 85 Hz + compressor suave + alimiter)
  3. Normaliza CADA fala individualmente via EBU R128 (-14.5 LUFS, TP -1.5 dBTP)
  4. Extrai envelope RMS a 30 fps (para lip-sync 3D/2D e reatividade visual)
  5. Alinha timestamps palavra por palavra com Faster-Whisper (fallback proporcional automático)
  6. Salva <id>.mp3 e <id>.json em assets/vozes/

Uso:
  python scripts/process_voices.py --projeto ./projetos/meu-ep01
  python scripts/process_voices.py --projeto ./projetos/meu-ep01 --whisper-model small --sem-whisper
"""
from __future__ import annotations

import argparse
import json
import os
import re
import struct
import subprocess
import sys
import tempfile
from pathlib import Path


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"Comando falhou: {' '.join(cmd)}\n{proc.stderr}")
    return proc


def probe_duration(path: Path) -> float:
    out = run_cmd(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ]
    )
    return float(out.stdout.strip())


def measure_lufs(path: Path) -> dict[str, float]:
    proc = run_cmd(
        [
            "ffmpeg",
            "-hide_banner",
            "-i",
            str(path),
            "-af",
            "ebur128=framelog=quiet:peak=true",
            "-f",
            "null",
            os.devnull,
        ]
    )
    tail = proc.stderr[proc.stderr.rfind("Summary:") :] if "Summary:" in proc.stderr else proc.stderr
    i_m = re.search(r"\bI:\s*([-\d.]+)\s*LUFS", tail)
    tp_m = re.search(r"\bPeak:\s*([-\d.]+)\s*dBFS", tail)
    return {
        "lufs": float(i_m.group(1)) if i_m else -70.0,
        "tp": float(tp_m.group(1)) if tp_m else -99.0,
    }


def extract_envelope(path: Path, fps: int = 30) -> list[float]:
    with tempfile.NamedTemporaryFile(suffix=".raw", delete=False) as tmp:
        raw_path = Path(tmp.name)
    try:
        sr = 12000
        run_cmd(["ffmpeg", "-y", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(sr), str(raw_path)])
        data = raw_path.read_bytes()
        n = len(data) // 2
        if n == 0:
            return []
        samples = struct.unpack(f"<{n}h", data)
        hop = max(1, sr // fps)
        rms_list: list[float] = []
        for idx in range(0, n, hop):
            chunk = samples[idx : idx + hop]
            if not chunk:
                break
            sq = sum(s * s for s in chunk) / len(chunk)
            rms_list.append((sq ** 0.5) / 32768.0)
        peak = max(rms_list) if rms_list else 1.0
        peak = max(peak, 1e-4)
        return [round(min(1.0, (v / peak) * 1.25), 3) for v in rms_list]
    finally:
        raw_path.unlink(missing_ok=True)


def normalize_token(tok: str) -> str:
    return re.sub(r"[^\wÀ-ÿ]", "", tok.lower())


def align_script_words(script_text: str, whisper_words: list[dict], total_dur: float) -> list[dict]:
    script_tokens = script_text.split()
    if not script_tokens:
        return []
    if not whisper_words:
        weights = [max(2, len(normalize_token(t))) for t in script_tokens]
        wsum = sum(weights)
        cur = 0.04
        usable = max(0.25, total_dur - 0.08)
        out = []
        for tok, wt in zip(script_tokens, weights):
            d = usable * (wt / wsum)
            out.append({"text": tok, "start": round(cur, 3), "end": round(cur + d, 3)})
            cur += d
        return out

    if len(whisper_words) == len(script_tokens):
        return [
            {
                "text": tok,
                "start": round(float(ww["start"]), 3),
                "end": round(max(float(ww["start"]) + 0.06, float(ww["end"])), 3),
            }
            for tok, ww in zip(script_tokens, whisper_words)
        ]

    t0 = max(0.0, float(whisper_words[0]["start"]))
    t1 = min(total_dur, max(t0 + 0.25, float(whisper_words[-1]["end"])))
    weights = [max(2, len(normalize_token(t))) for t in script_tokens]
    wsum = sum(weights)
    cur = t0
    usable = t1 - t0
    out = []
    for tok, wt in zip(script_tokens, weights):
        d = usable * (wt / wsum)
        out.append({"text": tok, "start": round(cur, 3), "end": round(cur + d, 3)})
        cur += d
    return out


def find_raw_audio(raw_dir: Path, line_id: str) -> Path | None:
    for ext in (".wav", ".mp3", ".m4a", ".ogg", ".flac"):
        cand = raw_dir / f"{line_id}{ext}"
        if cand.exists():
            return cand
    return None


def main() -> int:
    parser = argparse.ArgumentParser(description="Normaliza falas, extrai lip-sync e gera timestamps por palavra.")
    parser.add_argument("--projeto", required=True, help="Pasta do episódio")
    parser.add_argument("--target-lufs", type=float, default=-14.5, help="Loudness alvo por fala (padrão: -14.5 LUFS)")
    parser.add_argument("--target-tp", type=float, default=-1.5, help="True peak máximo (padrão: -1.5 dBTP)")
    parser.add_argument("--fps", type=int, default=30, help="FPS do envelope de lip-sync (padrão: 30)")
    parser.add_argument(
        "--whisper-model",
        default="large-v3-turbo",
        help="Modelo Faster-Whisper (ex.: base, small, medium, large-v3-turbo)",
    )
    parser.add_argument("--idioma", default="pt", help="Idioma para o Whisper (padrão: pt)")
    parser.add_argument("--sem-whisper", action="store_true", help="Usa apenas alinhamento proporcional (mais rápido)")
    args = parser.parse_args()

    proj = Path(args.projeto).resolve()
    episode = json.loads((proj / "episode.json").read_text(encoding="utf-8"))
    elenco_path = proj / "elenco.json"
    if not elenco_path.exists():
        elenco_path = proj / "elenco.example.json"
    elenco = json.loads(elenco_path.read_text(encoding="utf-8")) if elenco_path.exists() else {}
    personagens = elenco.get("personagens", {})

    raw_dir = proj / "assets" / "vozes" / ".raw"
    out_dir = proj / "assets" / "vozes"
    out_dir.mkdir(parents=True, exist_ok=True)

    whisper_model = None
    if not args.sem_whisper:
        try:
            from faster_whisper import WhisperModel

            print(f"[Whisper] Carregando '{args.whisper_model}' (CPU int8)...")
            whisper_model = WhisperModel(args.whisper_model, device="cpu", compute_type="int8")
        except Exception as exc:
            print(f"AVISO: Faster-Whisper indisponível ({exc}). Usando alinhamento proporcional.")

    falas = episode.get("falas", [])
    if not falas:
        print("ERRO: Nenhuma fala definida em episode.json.", file=sys.stderr)
        return 1

    missing = []
    report = []
    for f in falas:
        fid = f["id"]
        src = find_raw_audio(raw_dir, fid)
        if src is None:
            missing.append(fid)
            continue

        char_id = f.get("personagem", "")
        char_cfg = personagens.get(char_id, {})
        speed = float(f.get("atempo", char_cfg.get("atempo", 1.0)))

        # Estágio 1: atempo + cadeia vocal limpa
        pre_filters = []
        if abs(speed - 1.0) > 0.01:
            # atempo aceita [0.5, 2.0] por estágio
            s = max(0.5, min(2.0, speed))
            pre_filters.append(f"atempo={s:.4f}")
        pre_filters.extend(
            [
                "highpass=f=85",
                "acompressor=threshold=-20dB:ratio=2.8:attack=6:release=100:makeup=2dB",
            ]
        )

        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
            pre_wav = Path(tmp.name)
        try:
            run_cmd(
                [
                    "ffmpeg",
                    "-y",
                    "-i",
                    str(src),
                    "-af",
                    ",".join(pre_filters),
                    "-ar",
                    "44100",
                    "-ac",
                    "2",
                    str(pre_wav),
                ]
            )
            pre_metrics = measure_lufs(pre_wav)
            gain_db = args.target_lufs - pre_metrics["lufs"]
            out_mp3 = out_dir / f"{fid}.mp3"

            # Estágio 2: ganho exato + true peak limiter
            run_cmd(
                [
                    "ffmpeg",
                    "-y",
                    "-i",
                    str(pre_wav),
                    "-af",
                    f"volume={gain_db:.2f}dB,alimiter=limit={args.target_tp:.1f}dB:level=disabled:attack=5:release=50",
                    "-ar",
                    "44100",
                    "-ac",
                    "2",
                    "-b:a",
                    "192k",
                    str(out_mp3),
                ]
            )
        finally:
            pre_wav.unlink(missing_ok=True)

        dur = probe_duration(out_mp3)
        post_metrics = measure_lufs(out_mp3)
        env = extract_envelope(out_mp3, fps=args.fps)

        whisper_words: list[dict] = []
        if whisper_model is not None:
            segments, _ = whisper_model.transcribe(
                str(out_mp3),
                language=args.idioma,
                word_timestamps=True,
                vad_filter=False,
            )
            for seg in segments:
                for w in (seg.words or []):
                    whisper_words.append({"text": w.word.strip(), "start": float(w.start), "end": float(w.end)})

        words = align_script_words(f.get("texto", ""), whisper_words, dur)
        meta = {
            "id": fid,
            "personagem": char_id,
            "cena": f.get("cena", ""),
            "texto": f.get("texto", ""),
            "eh_pensamento": bool(f.get("eh_pensamento", False)),
            "atempo": speed,
            "duration": round(dur, 3),
            "lufs": post_metrics["lufs"],
            "tp": post_metrics["tp"],
            "fps": args.fps,
            "words": words,
            "envelope": env,
        }
        (out_dir / f"{fid}.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        report.append(meta)
        print(
            f"OK {fid:16s} | {dur:5.2f}s | {post_metrics['lufs']:6.2f} LUFS | TP {post_metrics['tp']:5.2f} dB | {len(words)} palavras"
        )

    if missing:
        print(f"\nAVISO: {len(missing)} fala(s) sem áudio em '{raw_dir}': {', '.join(missing)}", file=sys.stderr)
        print("Gere com VoiceStudio/ElevenLabs/Edge-TTS ou grave manualmente com o mesmo nome.", file=sys.stderr)
        return 2 if not report else 0

    print(f"\nProcessamento concluído: {len(report)} fala(s) em '{out_dir}'.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
