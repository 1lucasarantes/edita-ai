#!/usr/bin/env python3
"""
Monta automaticamente um episódio HyperFrames (funciona para QUALQUER estilo e formato):
  1. Lê episode.json + metadados das falas (assets/vozes/*.json)
  2. Calcula timeline exata sem sobreposição (cenas, falas, gaps, tela final)
  3. Gera BGM contínua com auto-ducking (-12.5 dB sob a fala) e crossfade opcional de clima
  4. Gera shared/episode_timeline.js (usado por 3D director, 2D stage ou motion overlays)
  5. Gera compositions/captions.html (legendas karaokê palavra por palavra, adaptadas 9:16 e 16:9)
  6. Gera index.html com todas as tracks HyperFrames sincronizadas

Uso:
  python scripts/build_episode.py --projeto ./projetos/meu-ep01
"""
from __future__ import annotations

import argparse
import html
import json
import struct
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

SR = 44100


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"Comando falhou: {' '.join(cmd)}\n{proc.stderr}")
    return proc


def decode_raw_stereo(mp3_path: Path) -> list[int]:
    with tempfile.NamedTemporaryFile(suffix=".raw", delete=False) as tf:
        rp = Path(tf.name)
    try:
        run_cmd(["ffmpeg", "-y", "-i", str(mp3_path), "-f", "s16le", "-ac", "2", "-ar", str(SR), str(rp)])
        data = rp.read_bytes()
        return list(struct.unpack(f"<{len(data)//2}h", data))
    finally:
        rp.unlink(missing_ok=True)


def build_ducked_bgm(
    bgm_a_path: Path,
    bgm_b_path: Path | None,
    t_crossfade: float | None,
    t_end: float,
    speech_windows: list[tuple[float, float]],
    out_mp3: Path,
    duck_db: float = -12.5,
) -> Path:
    n_total = int(round(t_end * SR))
    a_data = decode_raw_stereo(bgm_a_path)
    a_frames = max(1, len(a_data) // 2)
    b_data = decode_raw_stereo(bgm_b_path) if (bgm_b_path and bgm_b_path.exists()) else None
    b_frames = max(1, len(b_data) // 2) if b_data else 1

    duck_target = 10.0 ** (duck_db / 20.0)
    atk_coeff = 1.0 - pow(0.01, 1.0 / (0.07 * SR))
    rel_coeff = 1.0 - pow(0.01, 1.0 / (0.16 * SR))

    speech_idx = sorted([(int(s * SR), int(e * SR)) for s, e in speech_windows])
    env = 1.0
    sw_pos = 0
    num_sw = len(speech_idx)

    xf_half = int(0.30 * SR)
    xf_c = int(round((t_crossfade if t_crossfade is not None else t_end + 10.0) * SR))
    fade_out_n = int(0.04 * SR)

    out_bytes = bytearray(n_total * 4)
    for i in range(n_total):
        while sw_pos < num_sw and i > speech_idx[sw_pos][1]:
            sw_pos += 1
        in_speech = sw_pos < num_sw and speech_idx[sw_pos][0] <= i <= speech_idx[sw_pos][1]
        target = duck_target if in_speech else 1.0
        coeff = atk_coeff if target < env else rel_coeff
        env += (target - env) * coeff

        if b_data is not None and t_crossfade is not None:
            if i <= xf_c - xf_half:
                mix_b = 0.0
            elif i >= xf_c + xf_half:
                mix_b = 1.0
            else:
                mix_b = (i - (xf_c - xf_half)) / (2.0 * xf_half)
            ai = (i % a_frames) * 2
            bi = (i % b_frames) * 2
            ga = (1.0 - mix_b) ** 0.7
            gb = mix_b ** 0.7
            lv = a_data[ai] * ga + b_data[bi] * gb
            rv = a_data[ai + 1] * ga + b_data[bi + 1] * gb
        else:
            ai = (i % a_frames) * 2
            lv = a_data[ai]
            rv = a_data[ai + 1]

        end_gain = (n_total - i) / fade_out_n if i > n_total - fade_out_n else 1.0
        g = env * end_gain
        sl = max(-32767, min(32767, int(lv * g)))
        sr_s = max(-32767, min(32767, int(rv * g)))
        struct.pack_into("<hh", out_bytes, i * 4, sl, sr_s)

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tw:
        wav_path = Path(tw.name)
    try:
        with wave.open(str(wav_path), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(out_bytes)
        out_mp3.parent.mkdir(parents=True, exist_ok=True)
        run_cmd(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(wav_path),
                "-ar",
                str(SR),
                "-ac",
                "2",
                "-b:a",
                "192k",
                str(out_mp3),
            ]
        )
    finally:
        wav_path.unlink(missing_ok=True)
    return out_mp3


def chunk_words(words: list[dict], max_words: int = 3, max_chars: int = 18) -> list[list[dict]]:
    groups: list[list[dict]] = []
    cur: list[dict] = []
    cur_len = 0
    for w in words:
        tlen = len(w["text"])
        if cur and (len(cur) >= max_words or cur_len + 1 + tlen > max_chars):
            groups.append(cur)
            cur = []
            cur_len = 0
        cur.append(w)
        cur_len += tlen + (1 if len(cur) > 1 else 0)
    if cur:
        groups.append(cur)
    return groups


def render_captions_html(
    groups: list[list[dict]],
    width: int,
    height: int,
    style_name: str,
    accent_color: str = "#FACC15",
) -> str:
    is_vertical = height > width
    if is_vertical:
        stage_css = "left: 70px; top: 1410px; width: 940px; height: 180px;"
        font_size = 48
        pill_pad = "16px 34px"
        max_w = 940
    else:
        stage_css = "left: 160px; bottom: 54px; width: 1600px; height: 120px;"
        font_size = 42
        pill_pad = "12px 28px"
        max_w = 1600

    if style_name == "2d-suspense":
        pill_css = (
            "background: transparent; border: none; box-shadow: none; "
            f"padding: 8px 16px; display: inline-flex; flex-wrap: nowrap; "
            "justify-content: center; align-items: center; column-gap: 20px;"
        )
        inactive_color = "#6B7280"
        active_color = "#FFFFFF"
    else:
        pill_css = (
            f"background: rgba(10, 14, 24, 0.90); border: 3px solid {accent_color}; "
            f"border-radius: 26px; padding: {pill_pad}; display: inline-flex; flex-wrap: nowrap; "
            "justify-content: center; align-items: center; column-gap: 24px; "
            "box-shadow: 0 12px 34px rgba(0, 0, 0, 0.65);"
        )
        inactive_color = "#E2E8F0"
        active_color = accent_color

    html_groups = []
    js_entries = []
    for gi, grp in enumerate(groups):
        g_start = max(0.0, grp[0]["start"] - 0.04)
        g_end = grp[-1]["end"] + 0.08
        if gi + 1 < len(groups):
            next_start = max(0.0, groups[gi + 1][0]["start"] - 0.04)
            g_end = min(g_end, next_start - 0.01)
        spans = []
        w_meta = []
        for wi, w in enumerate(grp):
            txt = html.escape(w["text"])
            spans.append(
                f'<span class="cap-word" data-w="{wi}">{txt}</span>'
            )
            w_meta.append({"s": round(w["start"], 3), "e": round(w["end"], 3)})
        html_groups.append(
            f'      <div id="cap-g{gi}" class="cap-group">'
            f'<div class="cap-pill">{" ".join(spans)}</div></div>'
        )
        js_entries.append({"id": f"cap-g{gi}", "s": round(g_start, 3), "e": round(g_end, 3), "w": w_meta})

    js_data = json.dumps(js_entries, ensure_ascii=False)
    return f"""<template>
  <style>
    #root {{
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: visible;
    }}
    .cap-stage {{
      position: absolute;
      {stage_css}
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: visible;
    }}
    .cap-group {{
      position: absolute;
      left: 0;
      width: {max_w}px;
      display: flex;
      justify-content: center;
      align-items: center;
      opacity: 0;
      visibility: hidden;
    }}
    .cap-pill {{
      {pill_css}
      line-height: 1.15;
    }}
    .cap-word {{
      display: inline-block;
      padding: 2px 6px;
      white-space: nowrap;
      font-family: "Montserrat", "Arial Black", "Segoe UI", sans-serif;
      font-weight: 900;
      font-size: {font_size}px;
      letter-spacing: 0.02em;
      color: {inactive_color};
      text-transform: {"none" if style_name == "2d-suspense" else "uppercase"};
      transform-origin: center center;
    }}
  </style>
  <div id="root" data-composition-id="captions" data-width="{width}" data-height="{height}">
    <div class="cap-stage" data-layout-allow-caption-zone>
{chr(10).join(html_groups)}
    </div>
  </div>
  <script>
    const GROUPS = {js_data};
    const INACTIVE = "{inactive_color}";
    const ACTIVE = "{active_color}";
    const tl = gsap.timeline({{ paused: true }});

    function applyAt(t) {{
      for (let i = 0; i < GROUPS.length; i++) {{
        const g = GROUPS[i];
        const el = document.getElementById(g.id);
        if (!el) continue;
        const on = t >= g.s && t <= g.e;
        el.style.visibility = on ? "visible" : "hidden";
        el.style.opacity = on ? "1" : "0";
        if (on) {{
          const spans = el.querySelectorAll(".cap-word");
          for (let j = 0; j < spans.length; j++) {{
            const wm = g.w[j];
            const hit = t >= wm.s && t <= wm.e + 0.04;
            spans[j].style.color = hit ? ACTIVE : INACTIVE;
            spans[j].style.transform = hit ? "scale(1.09)" : "scale(1.0)";
          }}
        }}
      }}
    }}

    applyAt(0);
    window.addEventListener("hf-seek", (e) => applyAt(Number(e.detail?.time ?? 0)));
    window.__timelines = window.__timelines || {{}};
    window.__timelines["captions"] = tl;
  </script>
</template>
"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Constrói timeline, BGM ducked, legendas e index.html.")
    parser.add_argument("--projeto", required=True, help="Pasta do episódio")
    parser.add_argument("--sem-vozes", action="store_true", help="Permite montar preview visual usando durações estimadas")
    args = parser.parse_args()

    proj = Path(args.projeto).resolve()
    ep = json.loads((proj / "episode.json").read_text(encoding="utf-8"))
    width = int(ep.get("width", 1080))
    height = int(ep.get("height", 1920))
    fps = int(ep.get("fps", 30))
    style = ep.get("estilo", "2d-ilustrado")
    accent = ep.get("cor_destaque", "#FACC15")

    vozes_dir = proj / "assets" / "vozes"
    falas_cfg = ep.get("falas", [])
    cenas_cfg = ep.get("cenas", [])
    cenas_map = {c["id"]: c for c in cenas_cfg}

    # Calcula posicionamento temporal de cada fala
    cursor = float(ep.get("inicio_lead_s", 0.08))
    clips_out = []
    speech_windows = []
    caption_groups_raw = []
    scene_bounds: dict[str, list[float]] = {}

    for f in falas_cfg:
        fid = f["id"]
        meta_path = vozes_dir / f"{fid}.json"
        if meta_path.exists():
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            dur = float(meta["duration"])
            words_local = meta.get("words", [])
            env = meta.get("envelope", [])
            has_audio = (vozes_dir / f"{fid}.mp3").exists()
        elif args.sem_vozes:
            tokens = f.get("texto", "").split()
            dur = max(1.6, round(len(tokens) * 0.34, 3))
            step = dur / max(1, len(tokens))
            words_local = [
                {"text": tok, "start": round(i * step, 3), "end": round((i + 1) * step, 3)}
                for i, tok in enumerate(tokens)
            ]
            env = []
            has_audio = False
        else:
            print(f"ERRO: Metadados de voz ausentes: {meta_path}", file=sys.stderr)
            print("Rode process_voices.py antes ou use --sem-vozes para prévia visual.", file=sys.stderr)
            return 1

        start_t = round(cursor, 3)
        end_t = round(start_t + dur, 3)
        gap_after = float(f.get("pausa_depois", 0.28))
        cena_id = f.get("cena", cenas_cfg[0]["id"] if cenas_cfg else "cena0")

        if cena_id not in scene_bounds:
            scene_bounds[cena_id] = [start_t if cena_id != (cenas_cfg[0]["id"] if cenas_cfg else "") else 0.0, end_t]
        else:
            scene_bounds[cena_id][1] = end_t

        abs_words = [
            {"text": w["text"], "start": round(start_t + float(w["start"]), 3), "end": round(start_t + float(w["end"]), 3)}
            for w in words_local
        ]
        caption_groups_raw.extend(chunk_words(abs_words, max_words=3 if height > width else 5, max_chars=18 if height > width else 34))
        speech_windows.append((start_t, end_t))
        clips_out.append(
            {
                "id": fid,
                "personagem": f.get("personagem", ""),
                "cena": cena_id,
                "texto": f.get("texto", ""),
                "eh_pensamento": bool(f.get("eh_pensamento", False)),
                "start": start_t,
                "duration": round(dur, 3),
                "end": end_t,
                "hasAudio": has_audio,
                "envelope": env,
            }
        )
        cursor = end_t + gap_after

    # Constrói lista contínua e sem sobreposição de cenas
    final_scene_dur = float(ep.get("duracao_final_s", 3.0))
    scenes_out = []
    if cenas_cfg:
        prev_end = 0.0
        for idx, c in enumerate(cenas_cfg):
            cid = c["id"]
            if c.get("eh_final"):
                s0 = prev_end
                s1 = s0 + float(c.get("duracao_fixa", final_scene_dur))
            elif cid in scene_bounds:
                s0 = prev_end
                s1 = max(s0 + 0.5, scene_bounds[cid][1] + 0.25)
                if idx + 1 < len(cenas_cfg) and cenas_cfg[idx + 1]["id"] in scene_bounds:
                    next_first = scene_bounds[cenas_cfg[idx + 1]["id"]][0]
                    s1 = max(s0 + 0.5, min(next_first, scene_bounds[cid][1] + 0.45))
            else:
                s0 = prev_end
                s1 = s0 + float(c.get("duracao_fixa", 3.0))
            s0 = round(s0, 3)
            s1 = round(s1, 3)
            scenes_out.append(
                {
                    "id": cid,
                    "src": c.get("overlay", ""),
                    "start": s0,
                    "end": s1,
                    "duration": round(s1 - s0, 3),
                    "titulo": c.get("titulo", ""),
                    "eh_final": bool(c.get("eh_final", False)),
                    "imagem": c.get("imagem", ""),
                }
            )
            prev_end = s1
        total_dur = round(prev_end, 3)
    else:
        total_dur = round(cursor + final_scene_dur, 3)

    audio_end = total_dur
    if scenes_out and scenes_out[-1].get("eh_final"):
        audio_end = scenes_out[-1]["start"]

    # Gera BGM ducked se houver arquivo base
    bgm_cfg = ep.get("audio", {})
    bgm_dir = proj / "assets" / "bgm"
    bgm_a_name = bgm_cfg.get("bgm_principal", "bgm_light.mp3")
    bgm_b_name = bgm_cfg.get("bgm_virada", "")
    bgm_a = bgm_dir / bgm_a_name
    bgm_b = (bgm_dir / bgm_b_name) if bgm_b_name else None
    t_xf = None
    if bgm_cfg.get("cena_virada"):
        for sc in scenes_out:
            if sc["id"] == bgm_cfg["cena_virada"]:
                t_xf = sc["start"]
                break

    has_bgm = False
    bgm_master_path = bgm_dir / "bgm_master.mp3"
    if bgm_a.exists() and audio_end > 0.5:
        build_ducked_bgm(bgm_a, bgm_b, t_xf, audio_end, speech_windows, bgm_master_path)
        has_bgm = True
        print(f"OK BGM master gerada: {bgm_master_path.relative_to(proj)} ({audio_end:.2f}s)")

    # 1. Salva shared/episode_timeline.js
    tl_js_path = proj / "shared" / "episode_timeline.js"
    tl_js_path.parent.mkdir(parents=True, exist_ok=True)
    timeline_payload = {
        "id": ep.get("id", "episodio"),
        "titulo": ep.get("titulo", ""),
        "estilo": style,
        "width": width,
        "height": height,
        "fps": fps,
        "totalDuration": total_dur,
        "audioEnd": audio_end,
        "scenes": scenes_out,
        "clips": clips_out,
    }
    tl_js_path.write_text(
        "// Gerado automaticamente por scripts/build_episode.py\n"
        f"export const TIMELINE = {json.dumps(timeline_payload, ensure_ascii=False, indent=2)};\n",
        encoding="utf-8",
    )

    # 2. Salva compositions/captions.html
    comp_dir = proj / "compositions"
    comp_dir.mkdir(parents=True, exist_ok=True)
    captions_html = render_captions_html(caption_groups_raw, width, height, style, accent)
    (comp_dir / "captions.html").write_text(captions_html, encoding="utf-8")

    # 3. Monta index.html multi-track
    stage_src = ep.get("stage", "")
    hud_src = ep.get("hud", "")
    bg_color = ep.get("cor_fundo", "#060b1c")

    track_lines = []
    if stage_src and (proj / stage_src).exists():
        track_lines.append(
            f'      <div id="stage" data-composition-id="stage" data-composition-src="{stage_src}" '
            f'data-start="0" data-duration="{total_dur:.3f}" data-track-index="1" data-track-kind="graphics" '
            f'data-width="{width}" data-height="{height}" style="z-index: 1;"></div>'
        )

    for sc in scenes_out:
        if sc["src"] and (proj / sc["src"]).exists():
            track_lines.append(
                f'      <div id="{sc["id"]}" data-composition-id="{sc["id"]}" data-composition-src="{sc["src"]}" '
                f'data-start="{sc["start"]:.3f}" data-duration="{sc["duration"]:.3f}" data-track-index="2" '
                f'data-track-kind="graphics" data-width="{width}" data-height="{height}" style="z-index: 10;"></div>'
            )

    if hud_src and (proj / hud_src).exists():
        hud_dur = audio_end if (scenes_out and scenes_out[-1].get("eh_final")) else total_dur
        track_lines.append(
            f'      <div id="hud" data-composition-id="hud" data-composition-src="{hud_src}" '
            f'data-start="0" data-duration="{hud_dur:.3f}" data-track-index="3" data-track-kind="graphics" '
            f'data-width="{width}" data-height="{height}" style="z-index: 15;"></div>'
        )

    track_lines.append(
        f'      <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" '
        f'data-start="0" data-duration="{total_dur:.3f}" data-track-index="4" data-track-kind="captions" '
        f'data-width="{width}" data-height="{height}" style="z-index: 20;"></div>'
    )

    audio_lines = []
    for idx, cl in enumerate(clips_out):
        if cl["hasAudio"]:
            audio_lines.append(
                f'      <audio id="voice-{idx:02d}-{cl["id"]}" class="clip" src="assets/vozes/{cl["id"]}.mp3" '
                f'data-start="{cl["start"]:.3f}" data-duration="{cl["duration"]:.3f}" '
                f'data-track-index="5" data-volume="1.05"></audio>'
            )

    if has_bgm:
        audio_lines.append(
            f'      <audio id="bgm-master" class="clip" src="assets/bgm/bgm_master.mp3" '
            f'data-start="0" data-duration="{audio_end:.3f}" data-media-start="0" '
            f'data-track-index="6" data-volume="0.48" data-fade-in="0.08" data-fade-out="0.04"></audio>'
        )

    # SFX opcionais definidos em episode.json
    for s_idx, sfx in enumerate(ep.get("sfx", [])):
        s_file = sfx.get("arquivo", "")
        s_path = proj / "assets" / "sfx" / s_file
        if not s_file or not s_path.exists():
            continue
        t_start = float(sfx.get("tempo", 0.0))
        if sfx.get("na_cena"):
            for sc in scenes_out:
                if sc["id"] == sfx["na_cena"]:
                    t_start = sc["start"] + float(sfx.get("offset", 0.0))
                    break
        dur = float(sfx.get("duracao", 0.6))
        vol = float(sfx.get("volume", 0.30))
        if t_start + dur <= total_dur:
            audio_lines.append(
                f'      <audio id="sfx-{s_idx:02d}" class="clip" src="assets/sfx/{s_file}" '
                f'data-start="{t_start:.3f}" data-duration="{dur:.3f}" '
                f'data-track-index="{7 + s_idx}" data-volume="{vol:.2f}"></audio>'
            )

    index_html = f"""<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={width}, height={height}" />
    <script src="lib/gsap.min.js"></script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ margin: 0; width: {width}px; height: {height}px; overflow: hidden; background: {bg_color}; }}
      #root {{ position: relative; width: {width}px; height: {height}px; overflow: hidden; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{total_dur:.3f}" data-width="{width}" data-height="{height}" data-fps="{fps}">
{chr(10).join(track_lines)}
{chr(10).join(audio_lines)}
    </div>
    <script>
      const tl = gsap.timeline({{ paused: true }});
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
"""
    (proj / "index.html").write_text(index_html, encoding="utf-8")

    print(f"OK Timeline gerada: {total_dur:.2f}s | {len(scenes_out)} cenas | {len(clips_out)} falas | {len(caption_groups_raw)} blocos de legenda")
    print(f"OK index.html atualizado em: {proj / 'index.html'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
