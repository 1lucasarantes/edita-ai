#!/usr/bin/env python3
"""
Cria uma nova pasta de episódio a partir de um template do Criador de Histórias.

Suporta qualquer estilo visual:
  - 3d-cubico        (Three.js + GSAP + personagens/cenários voxel + lip-sync)
  - 2d-suspense      (SVG/Canvas 2D + estética CRT/VHS + HUD REC + cartões de regra)
  - 2d-ilustrado     (Ilustrações/HQ/Anime com Ken Burns, parallax 2.5D e partículas)
  - motion-editorial (usa base 2d-ilustrado otimizada para tipografia cinética/cards)

Uso:
  python scripts/new_episode.py meu-ep01 --estilo 3d-cubico --formato 9:16
  python scripts/new_episode.py regras-ep01 --estilo 2d-suspense --formato 16:9 --destino ./projetos
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
ENGINE_DIR = REPO_ROOT / "engine"
TEMPLATES_DIR = REPO_ROOT / "templates"

FORMATS = {
    "9:16": (1080, 1920),
    "16:9": (1920, 1080),
}

STYLE_TO_TEMPLATE = {
    "3d-cubico": "3d-cubico",
    "2d-suspense": "2d-suspense",
    "2d-ilustrado": "2d-ilustrado",
    "motion-editorial": "2d-ilustrado",
}


def copy_tree(src: Path, dst: Path) -> None:
    if not src.exists():
        raise FileNotFoundError(f"Pasta de origem não encontrada: {src}")
    shutil.copytree(src, dst, dirs_exist_ok=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Cria um novo episódio pronto para HyperFrames.")
    parser.add_argument("slug", help="Nome da pasta do episódio (sem espaços, ex.: cafe-ep01)")
    parser.add_argument(
        "--estilo",
        choices=sorted(STYLE_TO_TEMPLATE.keys()),
        default="2d-ilustrado",
        help="Estilo visual do episódio (padrão: 2d-ilustrado)",
    )
    parser.add_argument(
        "--formato",
        choices=sorted(FORMATS.keys()),
        default="9:16",
        help="Proporção do vídeo: 9:16 (vertical) ou 16:9 (horizontal)",
    )
    parser.add_argument(
        "--destino",
        default="./projetos",
        help="Diretório pai onde o episódio será criado (padrão: ./projetos)",
    )
    parser.add_argument("--forcar", action="store_true", help="Sobrescreve pasta se já existir")
    args = parser.parse_args()

    slug = args.slug.strip().replace(" ", "-")
    dest_root = Path(args.destino).resolve()
    ep_dir = dest_root / slug

    if ep_dir.exists() and not args.forcar:
        print(f"ERRO: A pasta '{ep_dir}' já existe. Use --forcar para sobrescrever.", file=sys.stderr)
        return 1

    template_name = STYLE_TO_TEMPLATE[args.estilo]
    template_dir = TEMPLATES_DIR / template_name
    if not template_dir.exists():
        print(f"ERRO: Template '{template_name}' não encontrado em {TEMPLATES_DIR}", file=sys.stderr)
        return 1

    if ep_dir.exists() and args.forcar:
        shutil.rmtree(ep_dir)

    copy_tree(template_dir, ep_dir)

    # Copia bibliotecas compartilhadas
    lib_dst = ep_dir / "lib"
    lib_dst.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ENGINE_DIR / "lib" / "gsap.min.js", lib_dst / "gsap.min.js")

    if args.estilo == "3d-cubico":
        copy_tree(ENGINE_DIR / "lib" / "three", lib_dst / "three")
        copy_tree(ENGINE_DIR / "3d-cubico" / "shared", ep_dir / "shared")
    else:
        fx_dst = ep_dir / "shared" / "fx.js"
        fx_dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ENGINE_DIR / "2d-kit" / "fx.js", fx_dst)

    # Garante pastas de assets
    for sub in ("assets/vozes/.raw", "assets/bgm", "assets/sfx", "assets/imagens", "renders"):
        (ep_dir / sub).mkdir(parents=True, exist_ok=True)

    # Atualiza episode.json com o estilo, formato e slug escolhidos
    ep_json_path = ep_dir / "episode.json"
    width, height = FORMATS[args.formato]
    if ep_json_path.exists():
        ep_data = json.loads(ep_json_path.read_text(encoding="utf-8"))
        ep_data["id"] = slug
        ep_data["estilo"] = args.estilo
        ep_data["formato"] = args.formato
        ep_data["width"] = width
        ep_data["height"] = height
        ep_json_path.write_text(json.dumps(ep_data, ensure_ascii=False, indent=2), encoding="utf-8")

    # Copia elenco.example.json para elenco.json se ainda não existir
    elenco_ex = ep_dir / "elenco.example.json"
    elenco_dst = ep_dir / "elenco.json"
    if elenco_ex.exists() and not elenco_dst.exists():
        shutil.copy2(elenco_ex, elenco_dst)

    # Atualiza nome no package.json
    pkg_path = ep_dir / "package.json"
    if pkg_path.exists():
        pkg = json.loads(pkg_path.read_text(encoding="utf-8"))
        pkg["name"] = f"historia-{slug}"
        pkg_path.write_text(json.dumps(pkg, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"OK Episódio criado em: {ep_dir}")
    print(f"   Estilo:  {args.estilo} (template: {template_name})")
    print(f"   Formato: {args.formato} ({width}x{height} @ 30fps)")
    print("\nPróximos passos:")
    print(f"  1. Edite '{ep_dir / 'episode.json'}' e '{ep_dir / 'elenco.json'}'")
    print(f"  2. Gere áudio base:  python scripts/synthesize_audio.py --projeto \"{ep_dir}\"")
    print(f"  3. Gere/coloque vozes em '{ep_dir / 'assets/vozes/.raw'}'")
    print(f"  4. Processe vozes:   python scripts/process_voices.py --projeto \"{ep_dir}\"")
    print(f"  5. Monte o projeto:  python scripts/build_episode.py --projeto \"{ep_dir}\"")
    print(f"  6. Prévia/Render:    cd \"{ep_dir}\" && npm run dev")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
