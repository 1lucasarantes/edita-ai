#!/usr/bin/env python3
"""
Sintetiza trilhas de fundo (BGM) e efeitos sonoros (SFX) 100% livres de direitos autorais
usando Python puro + FFmpeg loudnorm — ideal para qualquer estilo de história:
  - bgm_light.mp3       (leve/cotidiano/comédia)
  - bgm_melancholic.mp3 (emocional/drama/virada)
  - bgm_suspense.mp3    (dark sub-drone para terror/mistério/regras)
  - sfx/whoosh.mp3
  - sfx/chime.mp3
  - sfx/notif.mp3
  - sfx/impact.mp3
  - sfx/sub_boom.mp3
  - sfx/room_tone.mp3

Uso:
  python scripts/synthesize_audio.py --projeto ./projetos/meu-ep01
  python scripts/synthesize_audio.py --projeto ./projetos/meu-ep01 --forcar
"""
from __future__ import annotations

import argparse
import math
import random
import shutil
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

SR = 44100


def run_cmd(cmd: list[str]) -> None:
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg falhou: {' '.join(cmd)}\n{proc.stderr}")


def write_stereo_wav(path: Path, left: list[float], right: list[float] | None = None) -> None:
    if right is None:
        right = left
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        buf = bytearray()
        for vl, vr in zip(left, right):
            cl = max(-0.98, min(0.98, vl))
            cr = max(-0.98, min(0.98, vr))
            buf.extend(struct.pack("<hh", int(cl * 32767), int(cr * 32767)))
        wf.writeframes(buf)


def encode_normalized(wav_path: Path, out_mp3: Path, target_lufs: float = -16.0, tp: float = -2.0) -> None:
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    run_cmd(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(wav_path),
            "-af",
            f"loudnorm=I={target_lufs}:TP={tp}:LRA=9",
            "-ar",
            str(SR),
            "-ac",
            "2",
            "-b:a",
            "192k",
            str(out_mp3),
        ]
    )


def gen_bgm_light(tmp: Path, out: Path, dur: float = 28.0) -> None:
    n = int(SR * dur)
    l_ch = [0.0] * n
    r_ch = [0.0] * n
    chords = [
        [261.63, 329.63, 392.00, 493.88],
        [220.00, 261.63, 329.63, 392.00],
        [174.61, 220.00, 261.63, 329.63],
        [196.00, 246.94, 293.66, 392.00],
    ]
    melody = [
        [523.25, 659.25, 587.33, 659.25],
        [493.88, 523.25, 440.00, 523.25],
        [523.25, 440.00, 392.00, 440.00],
        [493.88, 587.33, 659.25, 587.33],
    ]
    bar_dur, beat_dur = 2.4, 0.6
    for i in range(n):
        t = i / SR
        bi = int(t / bar_dur) % len(chords)
        bt = t % bar_dur
        beat_i = int(bt / beat_dur) % 4
        beat_t = bt % beat_dur
        pad_env = min(1.0, bt / 0.08) * math.exp(-bt * 0.42)
        pad = sum(math.sin(2 * math.pi * f * t) * 0.045 for f in chords[bi]) * (0.65 + 0.35 * pad_env)
        bass = math.sin(2 * math.pi * chords[bi][0] * 0.5 * t) * 0.08 * math.exp(-bt * 0.8)
        mf = melody[bi][beat_i]
        bell = math.sin(2 * math.pi * mf * beat_t) * 0.075 * math.exp(-beat_t * 4.5) * (1 - math.exp(-beat_t * 220))
        l_ch[i] = pad + bass + bell * 0.9
        r_ch[i] = pad + bass + bell * 1.05
    wav = tmp / "bgm_light.wav"
    write_stereo_wav(wav, l_ch, r_ch)
    encode_normalized(wav, out, -16.5, -2.0)


def gen_bgm_melancholic(tmp: Path, out: Path, dur: float = 28.0) -> None:
    n = int(SR * dur)
    l_ch = [0.0] * n
    r_ch = [0.0] * n
    chords = [
        [146.83, 174.61, 220.00],  # Dm
        [130.81, 164.81, 196.00],  # C
        [116.54, 146.83, 174.61],  # Bb
        [110.00, 146.83, 164.81],  # Asus4
    ]
    bar_dur = 3.5
    for i in range(n):
        t = i / SR
        bi = int(t / bar_dur) % len(chords)
        bt = t % bar_dur
        env = min(1.0, bt / 0.28) * math.exp(-bt * 0.25)
        pad = sum(math.sin(2 * math.pi * f * t) * 0.08 for f in chords[bi]) * env
        shimmer = math.sin(2 * math.pi * chords[bi][2] * 2.0 * t) * 0.028 * math.exp(-bt * 1.1)
        l_ch[i] = pad * 0.96 + shimmer * 0.85
        r_ch[i] = pad * 1.04 + shimmer * 1.1
    wav = tmp / "bgm_melancholic.wav"
    write_stereo_wav(wav, l_ch, r_ch)
    encode_normalized(wav, out, -16.5, -2.0)


def gen_bgm_suspense(tmp: Path, out: Path, dur: float = 32.0) -> None:
    n = int(SR * dur)
    l_ch = [0.0] * n
    r_ch = [0.0] * n
    for i in range(n):
        t = i / SR
        lfo = 0.72 + 0.28 * math.sin(2 * math.pi * 0.14 * t)
        sub = math.sin(2 * math.pi * 46.25 * t) * 0.22 * lfo
        drone_l = math.sin(2 * math.pi * 92.5 * t) * 0.08 + math.sin(2 * math.pi * 138.6 * t) * 0.04
        drone_r = math.sin(2 * math.pi * 93.1 * t) * 0.08 + math.sin(2 * math.pi * 139.2 * t) * 0.04
        pulse = (0.5 + 0.5 * math.sin(2 * math.pi * 0.5 * t)) ** 6 * 0.04 * math.sin(2 * math.pi * 62.0 * t)
        l_ch[i] = sub + drone_l + pulse
        r_ch[i] = sub + drone_r + pulse
    wav = tmp / "bgm_suspense.wav"
    write_stereo_wav(wav, l_ch, r_ch)
    encode_normalized(wav, out, -18.0, -2.5)


def gen_sfx_whoosh(tmp: Path, out: Path) -> None:
    rng = random.Random(101)
    dur = 0.34
    n = int(SR * dur)
    raw = []
    lp = 0.0
    for i in range(n):
        u = i / n
        env = math.sin(math.pi * u) ** 1.4
        coeff = 0.04 + 0.22 * math.sin(math.pi * u)
        noise = rng.uniform(-1.0, 1.0)
        lp += coeff * (noise - lp)
        raw.append(lp * env * 0.9)
    wav = tmp / "whoosh.wav"
    write_stereo_wav(wav, raw)
    encode_normalized(wav, out, -16.0, -2.0)


def gen_sfx_chime(tmp: Path, out: Path) -> None:
    dur = 0.75
    n = int(SR * dur)
    out_s = []
    freqs = [783.99, 1046.50, 1318.51]
    for i in range(n):
        t = i / SR
        v = 0.0
        for idx, f in enumerate(freqs):
            dt = t - idx * 0.06
            if dt > 0:
                v += math.sin(2 * math.pi * f * dt) * math.exp(-dt * 5.2) * 0.24
        out_s.append(v)
    wav = tmp / "chime.wav"
    write_stereo_wav(wav, out_s)
    encode_normalized(wav, out, -15.5, -2.0)


def gen_sfx_notif(tmp: Path, out: Path) -> None:
    dur = 0.52
    n = int(SR * dur)
    out_s = []
    for i in range(n):
        t = i / SR
        v = 0.0
        if t < 0.22:
            v += math.sin(2 * math.pi * 880.0 * t) * math.exp(-t * 14.0) * 0.35
        if t >= 0.14:
            dt = t - 0.14
            v += math.sin(2 * math.pi * 1174.66 * dt) * math.exp(-dt * 11.0) * 0.35
        out_s.append(v)
    wav = tmp / "notif.wav"
    write_stereo_wav(wav, out_s)
    encode_normalized(wav, out, -14.5, -2.0)


def gen_sfx_impact(tmp: Path, out: Path) -> None:
    dur = 0.65
    n = int(SR * dur)
    out_s = []
    for i in range(n):
        t = i / SR
        f = 120.0 * math.exp(-t * 8.0) + 42.0
        body = math.sin(2 * math.pi * f * t) * math.exp(-t * 5.5) * 0.72
        out_s.append(body)
    wav = tmp / "impact.wav"
    write_stereo_wav(wav, out_s)
    encode_normalized(wav, out, -14.0, -1.8)


def gen_sfx_sub_boom(tmp: Path, out: Path) -> None:
    dur = 1.1
    n = int(SR * dur)
    out_s = []
    for i in range(n):
        t = i / SR
        f = 68.0 * math.exp(-t * 2.8) + 34.0
        env = min(1.0, t / 0.015) * math.exp(-t * 3.1)
        out_s.append(math.sin(2 * math.pi * f * t) * env * 0.85)
    wav = tmp / "sub_boom.wav"
    write_stereo_wav(wav, out_s)
    encode_normalized(wav, out, -14.5, -1.8)


def gen_sfx_room_tone(tmp: Path, out: Path, dur: float = 16.0) -> None:
    rng = random.Random(2026)
    n = int(SR * dur)
    raw = []
    lp = 0.0
    for i in range(n):
        noise = rng.uniform(-1.0, 1.0)
        lp += 0.015 * (noise - lp)
        raw.append(lp * 0.35)
    wav = tmp / "room_tone.wav"
    write_stereo_wav(wav, raw)
    encode_normalized(wav, out, -28.0, -6.0)


def main() -> int:
    parser = argparse.ArgumentParser(description="Sintetiza BGM e SFX procedurais sem copyright.")
    parser.add_argument("--projeto", required=True, help="Pasta do episódio")
    parser.add_argument("--forcar", action="store_true", help="Regera mesmo se os arquivos já existirem")
    args = parser.parse_args()

    proj = Path(args.projeto).resolve()
    bgm_dir = proj / "assets" / "bgm"
    sfx_dir = proj / "assets" / "sfx"
    bgm_dir.mkdir(parents=True, exist_ok=True)
    sfx_dir.mkdir(parents=True, exist_ok=True)

    tmp_dir = Path(tempfile.mkdtemp(prefix="cdh_audio_"))
    try:
        jobs = [
            (bgm_dir / "bgm_light.mp3", lambda p: gen_bgm_light(tmp_dir, p)),
            (bgm_dir / "bgm_melancholic.mp3", lambda p: gen_bgm_melancholic(tmp_dir, p)),
            (bgm_dir / "bgm_suspense.mp3", lambda p: gen_bgm_suspense(tmp_dir, p)),
            (sfx_dir / "whoosh.mp3", lambda p: gen_sfx_whoosh(tmp_dir, p)),
            (sfx_dir / "chime.mp3", lambda p: gen_sfx_chime(tmp_dir, p)),
            (sfx_dir / "notif.mp3", lambda p: gen_sfx_notif(tmp_dir, p)),
            (sfx_dir / "impact.mp3", lambda p: gen_sfx_impact(tmp_dir, p)),
            (sfx_dir / "sub_boom.mp3", lambda p: gen_sfx_sub_boom(tmp_dir, p)),
            (sfx_dir / "room_tone.mp3", lambda p: gen_sfx_room_tone(tmp_dir, p)),
        ]
        for target, fn in jobs:
            if target.exists() and not args.forcar:
                print(f"SKIP {target.relative_to(proj)} (já existe)")
                continue
            fn(target)
            print(f"OK   {target.relative_to(proj)}")
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)

    print("\nÁudio base pronto!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
