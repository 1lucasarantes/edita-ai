#!/usr/bin/env python3
"""
Utilitário FFmpeg + Faster-Whisper para tarefas do dia a dia na criação de histórias:
  - probe       : inspeciona resolução, fps, codec, duração e áudio
  - cut         : corta um trecho sem perder sincronia
  - extract-ref : extrai trecho limpo (24kHz mono WAV) para clonagem no VoiceStudio
  - transcribe  : transcreve áudio/vídeo com Faster-Whisper gerando .json e .srt
  - burn-subs   : queima legenda .srt/.ass em um vídeo
  - to-vertical : converte vídeo 16:9 para 9:16 (1080x1920) com crop central ou fundo borrado

Exemplos:
  python scripts/clip_tools.py probe video.mp4
  python scripts/clip_tools.py cut video.mp4 corte.mp4 --inicio 10.5 --fim 42.0
  python scripts/clip_tools.py extract-ref gravacao.mp4 ref_voz.wav --inicio 1.0 --duracao 4.0
  python scripts/clip_tools.py transcribe fala.mp3 ./saida --modelo large-v3-turbo --idioma pt
  python scripts/clip_tools.py burn-subs video.mp4 legenda.srt video_leg.mp4
  python scripts/clip_tools.py to-vertical entrada.mp4 vertical.mp4 --modo blur
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path


def run(cmd: list[str]) -> None:
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"Comando falhou: {' '.join(cmd)}\n{proc.stderr}")


def fmt_srt_time(seconds: float) -> str:
    ms = int(round(max(0.0, seconds) * 1000))
    hh = ms // 3600000
    ms %= 3600000
    mm = ms // 60000
    ms %= 60000
    ss = ms // 1000
    ms %= 1000
    return f"{hh:02d}:{mm:02d}:{ss:02d},{ms:03d}"


def cmd_probe(args: argparse.Namespace) -> int:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration,size,bit_rate:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels",
            "-of",
            "json",
            args.arquivo,
        ],
        text=True,
    )
    print(out)
    return 0


def cmd_cut(args: argparse.Namespace) -> int:
    dur = args.fim - args.inicio
    if dur <= 0:
        print("ERRO: --fim precisa ser maior que --inicio.", file=sys.stderr)
        return 1
    run(
        [
            "ffmpeg",
            "-y",
            "-ss",
            f"{args.inicio:.3f}",
            "-i",
            args.entrada,
            "-t",
            f"{dur:.3f}",
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "18",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            args.saida,
        ]
    )
    print(f"OK Corte salvo: {args.saida} ({dur:.2f}s)")
    return 0


def cmd_extract_ref(args: argparse.Namespace) -> int:
    run(
        [
            "ffmpeg",
            "-y",
            "-ss",
            f"{args.inicio:.3f}",
            "-i",
            args.entrada,
            "-t",
            f"{args.duracao:.3f}",
            "-af",
            "highpass=f=80,aresample=24000",
            "-ac",
            "1",
            "-ar",
            "24000",
            args.saida,
        ]
    )
    print(f"OK Referência de voz salva: {args.saida} ({args.duracao:.2f}s, 24kHz mono)")
    return 0


def cmd_transcribe(args: argparse.Namespace) -> int:
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("ERRO: faster-whisper não instalado. Rode: pip install faster-whisper", file=sys.stderr)
        return 1

    out_dir = Path(args.saida_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = Path(args.entrada).stem

    print(f"[Whisper] Transcrevendo '{args.entrada}' com '{args.modelo}'...")
    model = WhisperModel(args.modelo, device=args.device, compute_type=args.compute_type)
    segments, info = model.transcribe(
        args.entrada,
        language=args.idioma,
        word_timestamps=True,
        vad_filter=True,
    )

    seg_list = []
    srt_lines = []
    for i, seg in enumerate(segments, start=1):
        words = [
            {"word": w.word.strip(), "start": round(float(w.start), 3), "end": round(float(w.end), 3)}
            for w in (seg.words or [])
        ]
        seg_list.append(
            {
                "id": i,
                "start": round(float(seg.start), 3),
                "end": round(float(seg.end), 3),
                "text": seg.text.strip(),
                "words": words,
            }
        )
        srt_lines.append(f"{i}\n{fmt_srt_time(seg.start)} --> {fmt_srt_time(seg.end)}\n{seg.text.strip()}\n")

    json_path = out_dir / f"{stem}.json"
    srt_path = out_dir / f"{stem}.srt"
    json_path.write_text(
        json.dumps({"language": info.language, "duration": info.duration, "segments": seg_list}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    srt_path.write_text("\n".join(srt_lines), encoding="utf-8")
    print(f"OK Transcrição salva:\n  - {json_path}\n  - {srt_path}")
    return 0


def cmd_burn_subs(args: argparse.Namespace) -> int:
    # Escapa caminho Windows para filtro subtitles do FFmpeg
    sub_escaped = str(Path(args.legenda).resolve()).replace("\\", "/").replace(":", "\\:")
    style = args.estilo or "FontName=Arial,FontSize=18,Bold=1,PrimaryColour=&H00FFFFFF&,OutlineColour=&H00000000&,Outline=2,Alignment=2,MarginV=60"
    run(
        [
            "ffmpeg",
            "-y",
            "-i",
            args.entrada,
            "-vf",
            f"subtitles='{sub_escaped}':force_style='{style}'",
            "-c:v",
            "libx264",
            "-crf",
            "18",
            "-c:a",
            "copy",
            args.saida,
        ]
    )
    print(f"OK Vídeo legendado salvo: {args.saida}")
    return 0


def cmd_to_vertical(args: argparse.Namespace) -> int:
    if args.modo == "crop":
        vf = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920"
    else:
        vf = (
            "split[bg][fg];"
            "[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:6[b];"
            "[fg]scale=1080:1920:force_original_aspect_ratio=decrease[f];"
            "[b][f]overlay=(W-w)/2:(H-h)/2"
        )
    run(
        [
            "ffmpeg",
            "-y",
            "-i",
            args.entrada,
            "-filter_complex" if args.modo == "blur" else "-vf",
            vf,
            "-r",
            "30",
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "19",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            args.saida,
        ]
    )
    print(f"OK Vídeo vertical (1080x1920) salvo: {args.saida}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Ferramentas FFmpeg + Whisper para histórias.")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_probe = sub.add_parser("probe", help="Inspeciona mídia")
    p_probe.add_argument("arquivo")
    p_probe.set_defaults(func=cmd_probe)

    p_cut = sub.add_parser("cut", help="Corta trecho de vídeo/áudio")
    p_cut.add_argument("entrada")
    p_cut.add_argument("saida")
    p_cut.add_argument("--inicio", type=float, required=True)
    p_cut.add_argument("--fim", type=float, required=True)
    p_cut.set_defaults(func=cmd_cut)

    p_ref = sub.add_parser("extract-ref", help="Extrai áudio de referência 24kHz mono para VoiceStudio")
    p_ref.add_argument("entrada")
    p_ref.add_argument("saida")
    p_ref.add_argument("--inicio", type=float, default=0.0)
    p_ref.add_argument("--duracao", type=float, default=4.0)
    p_ref.set_defaults(func=cmd_extract_ref)

    p_tr = sub.add_parser("transcribe", help="Transcreve áudio/vídeo com Faster-Whisper")
    p_tr.add_argument("entrada")
    p_tr.add_argument("saida_dir")
    p_tr.add_argument("--modelo", default="large-v3-turbo")
    p_tr.add_argument("--idioma", default="pt")
    p_tr.add_argument("--device", default="cpu")
    p_tr.add_argument("--compute-type", default="int8")
    p_tr.set_defaults(func=cmd_transcribe)

    p_bs = sub.add_parser("burn-subs", help="Queima legenda SRT/ASS no vídeo")
    p_bs.add_argument("entrada")
    p_bs.add_argument("legenda")
    p_bs.add_argument("saida")
    p_bs.add_argument("--estilo", default="")
    p_bs.set_defaults(func=cmd_burn_subs)

    p_tv = sub.add_parser("to-vertical", help="Converte vídeo para 9:16 (1080x1920)")
    p_tv.add_argument("entrada")
    p_tv.add_argument("saida")
    p_tv.add_argument("--modo", choices=["crop", "blur"], default="blur")
    p_tv.set_defaults(func=cmd_to_vertical)

    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
