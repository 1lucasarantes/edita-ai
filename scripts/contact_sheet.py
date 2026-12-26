#!/usr/bin/env python3
"""
Extrai frames de um vídeo MP4 e monta uma folha de contato (contact sheet) JPG
com rótulos de timestamp usando Pillow (evita bugs do filtro drawtext do FFmpeg no Windows).

Uso:
  python scripts/contact_sheet.py video.mp4 folha.jpg --qtd 8
  python scripts/contact_sheet.py video.mp4 folha.jpg --tempos 0.2 2.5 5 10 15
"""
from __future__ import annotations

import argparse
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


def probe_duration(video: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(video),
        ],
        text=True,
    ).strip()
    return float(out)


def main() -> int:
    parser = argparse.ArgumentParser(description="Gera folha de contato JPG para revisão visual de um vídeo.")
    parser.add_argument("video", help="Caminho do vídeo .mp4")
    parser.add_argument("saida", help="Caminho da imagem .jpg de saída")
    parser.add_argument("--tempos", nargs="*", type=float, default=None, help="Timestamps em segundos")
    parser.add_argument("--qtd", type=int, default=8, help="Quantidade de quadros igualmente espaçados")
    parser.add_argument("--colunas", type=int, default=4, help="Número de colunas na grade")
    parser.add_argument("--largura-celula", type=int, default=360, help="Largura máxima de cada miniatura")
    args = parser.parse_args()

    try:
        from PIL import Image, ImageDraw
    except ImportError:
        print("ERRO: Pillow não instalado. Rode: pip install Pillow", file=sys.stderr)
        return 1

    video = Path(args.video).resolve()
    saida = Path(args.saida).resolve()
    if not video.exists():
        print(f"ERRO: Vídeo não encontrado: {video}", file=sys.stderr)
        return 1

    dur = probe_duration(video)
    if args.tempos:
        times = [max(0.0, min(dur - 0.05, t)) for t in args.tempos]
    else:
        n = max(1, args.qtd)
        if n == 1:
            times = [min(0.2, dur * 0.5)]
        else:
            times = [round(0.15 + (dur - 0.30) * (i / (n - 1)), 2) for i in range(n)]

    tmp_dir = Path(tempfile.mkdtemp(prefix="cdh_sheet_"))
    try:
        thumbs = []
        for idx, t in enumerate(times):
            frame_path = tmp_dir / f"f_{idx:03d}.png"
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-ss",
                    f"{t:.3f}",
                    "-i",
                    str(video),
                    "-frames:v",
                    "1",
                    "-q:v",
                    "2",
                    str(frame_path),
                ],
                check=True,
                capture_output=True,
            )
            img = Image.open(frame_path).convert("RGB")
            ratio = args.largura_celula / img.width
            img = img.resize((args.largura_celula, int(round(img.height * ratio))), Image.Resampling.LANCZOS)
            draw = ImageDraw.Draw(img)
            label = f"{t:05.2f}s"
            draw.rectangle([8, 8, 98, 34], fill=(10, 12, 18))
            draw.text((16, 14), label, fill=(250, 204, 21))
            thumbs.append(img)

        cols = max(1, min(args.colunas, len(thumbs)))
        rows = math.ceil(len(thumbs) / cols)
        cw, ch = thumbs[0].width, thumbs[0].height
        pad = 12
        sheet = Image.new("RGB", (cols * cw + (cols + 1) * pad, rows * ch + (rows + 1) * pad), (16, 18, 24))
        for idx, im in enumerate(thumbs):
            r = idx // cols
            c = idx % cols
            sheet.paste(im, (pad + c * (cw + pad), pad + r * (ch + pad)))

        saida.parent.mkdir(parents=True, exist_ok=True)
        sheet.save(saida, quality=90)
        print(f"OK Folha de contato salva: {saida} ({len(thumbs)} quadros)")
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
