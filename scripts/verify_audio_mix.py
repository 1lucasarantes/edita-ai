#!/usr/bin/env python3
"""
Auditoria seca (dry-run) da mixagem de áudio do index.html via FFmpeg EBU R128.
Verifica:
  - Arquivos de áudio existentes
  - Duração de cada clip dentro do arquivo e da duração total do vídeo
  - Ausência de sobreposição acidental na mesma track
  - Loudness Integrado (LUFS), Faixa Dinâmica (LRA) e True Peak (dBFS)

Uso:
  python scripts/verify_audio_mix.py --projeto ./projetos/meu-ep01
"""
from __future__ import annotations

import argparse
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
from html.parser import HTMLParser
from pathlib import Path


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"Comando falhou ({proc.returncode}): {' '.join(cmd)}\n{proc.stderr}")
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


def measure_ebur128(path: Path) -> dict[str, float]:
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
    lra_m = re.search(r"\bLRA:\s*([-\d.]+)\s*LU", tail)
    tp_m = re.search(r"\bPeak:\s*([-\d.]+)\s*dBFS", tail)
    return {
        "lufs": float(i_m.group(1)) if i_m else -70.0,
        "lra": float(lra_m.group(1)) if lra_m else 0.0,
        "tp": float(tp_m.group(1)) if tp_m else -99.0,
    }


class AudioTagParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.root_duration = 0.0
        self.clips: list[dict] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        d = {k: v for k, v in attrs if v is not None}
        if tag == "div" and d.get("id") == "root" and "data-duration" in d:
            self.root_duration = float(d["data-duration"])
        if tag == "audio" and "src" in d:
            self.clips.append(
                {
                    "id": d.get("id", ""),
                    "src": d["src"],
                    "start": float(d.get("data-start", "0")),
                    "duration": float(d.get("data-duration", "0")),
                    "media_start": float(d.get("data-media-start", "0")),
                    "volume": float(d.get("data-volume", "1.0")),
                    "fade_in": float(d.get("data-fade-in", "0")),
                    "fade_out": float(d.get("data-fade-out", "0")),
                    "track": d.get("data-track-index", "0"),
                }
            )


def main() -> int:
    parser = argparse.ArgumentParser(description="Auditoria EBU R128 do mix de áudio de um episódio.")
    parser.add_argument("--projeto", required=True, help="Pasta do episódio com index.html")
    parser.add_argument("--lufs-min", type=float, default=-15.5)
    parser.add_argument("--lufs-max", type=float, default=-12.5)
    parser.add_argument("--tp-max", type=float, default=-1.0)
    args = parser.parse_args()

    proj = Path(args.projeto).resolve()
    index_path = proj / "index.html"
    if not index_path.exists():
        print(f"ERRO: {index_path} não encontrado.", file=sys.stderr)
        return 1

    tag_parser = AudioTagParser()
    tag_parser.feed(index_path.read_text(encoding="utf-8"))
    clips = tag_parser.clips
    total_dur = tag_parser.root_duration

    if not clips:
        print("AVISO: Nenhuma tag <audio> encontrada em index.html.")
        return 0

    by_track: dict[str, list[dict]] = {}
    errors: list[str] = []
    for c in clips:
        fpath = proj / urllib.parse.unquote(c["src"])
        if not fpath.exists():
            errors.append(f"Arquivo ausente: {fpath}")
            continue
        fdur = probe_duration(fpath)
        if c["duration"] <= 0:
            c["duration"] = fdur - c["media_start"]
        if c["media_start"] + c["duration"] > fdur + 0.03:
            errors.append(
                f"Clip '{c['id']}' excede duração do arquivo ({c['media_start']:.3f}+{c['duration']:.3f} > {fdur:.3f})"
            )
        if total_dur > 0 and c["start"] + c["duration"] > total_dur + 0.04:
            errors.append(
                f"Clip '{c['id']}' ultrapassa duração total ({c['start']+c['duration']:.3f} > {total_dur:.3f})"
            )
        by_track.setdefault(c["track"], []).append(c)

    for tr, tr_clips in sorted(by_track.items()):
        tr_clips.sort(key=lambda x: x["start"])
        for a, b in zip(tr_clips, tr_clips[1:]):
            if a["start"] + a["duration"] > b["start"] + 0.01:
                errors.append(
                    f"Sobreposição na track {tr}: '{a['id']}' ({a['start']+a['duration']:.3f}s) > '{b['id']}' ({b['start']:.3f}s)"
                )

    if errors:
        for e in errors:
            print(f"FAIL: {e}", file=sys.stderr)
        return 1

    tmp_dir = Path(tempfile.mkdtemp(prefix="cdh_mix_"))
    try:
        inputs: list[str] = []
        filter_parts: list[str] = []
        for idx, c in enumerate(clips):
            inputs.extend(["-i", str(proj / urllib.parse.unquote(c["src"]))])
            delay_ms = int(round(c["start"] * 1000))
            parts = [
                f"atrim=start={c['media_start']:.4f}:duration={c['duration']:.4f}",
                "asetpts=PTS-STARTPTS",
                f"volume={c['volume']:.4f}",
            ]
            if c["fade_in"] > 0:
                parts.append(f"afade=t=in:st=0:d={c['fade_in']:.4f}")
            if c["fade_out"] > 0:
                fo_st = max(0.0, c["duration"] - c["fade_out"])
                parts.append(f"afade=t=out:st={fo_st:.4f}:d={c['fade_out']:.4f}")
            parts.append(f"adelay={delay_ms}:all=1")
            parts.append("aformat=sample_rates=44100:channel_layouts=stereo")
            filter_parts.append(f"[{idx}:a]{','.join(parts)}[c{idx}]")

        mix_inputs = "".join(f"[c{i}]" for i in range(len(clips)))
        trim_dur = f",atrim=0:{total_dur:.4f}" if total_dur > 0 else ""
        filter_parts.append(f"{mix_inputs}amix=inputs={len(clips)}:duration=longest:normalize=0{trim_dur}[mix]")
        mix_wav = tmp_dir / "dry_mix.wav"
        run_cmd(["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filter_parts), "-map", "[mix]", "-ar", "44100", "-ac", "2", str(mix_wav)])
        eb = measure_ebur128(mix_wav)
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)

    lufs_ok = args.lufs_min <= eb["lufs"] <= args.lufs_max
    tp_ok = eb["tp"] <= args.tp_max
    status = "PASS" if (lufs_ok and tp_ok) else "WARN"
    print(
        f"[{status}] MIX ({total_dur:.2f}s, {len(clips)} clips): "
        f"I={eb['lufs']:.2f} LUFS (alvo {args.lufs_min}..{args.lufs_max}) | "
        f"LRA={eb['lra']:.2f} LU | TP={eb['tp']:.2f} dBFS (max {args.tp_max})"
    )
    if not tp_ok:
        print("DICA: Reduza data-volume da voz/SFX em ~0.05-0.10 para evitar pico acima do limite.")
    return 0 if (lufs_ok and tp_ok) else 2


if __name__ == "__main__":
    raise SystemExit(main())
