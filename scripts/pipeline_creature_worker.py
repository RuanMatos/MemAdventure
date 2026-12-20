"""
Pipeline orchestrator for AI texture generation (Nano Banana prompts)
and headless Blender procedural creature part generation + GLB export.

Usage:
    python scripts/pipeline_creature_worker.py --check
    python scripts/pipeline_creature_worker.py
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = PROJECT_ROOT / "scripts"
TEXTURES_DIR = PROJECT_ROOT / "textures_ai"
OUTPUT_GLB = PROJECT_ROOT / "public" / "models" / "creature_parts.glb"

NANOBANANA_PROMPTS: dict[str, str] = {
    "skin_scales.png": (
        "Seamless tileable top-down PBR albedo texture of iridescent jade-obsidian "
        "dragon scales, crisp overlapping reptilian scales, subtle specular ridges, "
        "no shadows, flat even lighting, game asset texture"
    ),
    "skin_fur.png": (
        "Seamless tileable top-down PBR albedo texture of silver-white spirit wolf fur, "
        "fine directional hair strands, soft wuxia beast pelt, flat even lighting, "
        "no shadows, game asset texture"
    ),
    "skin_chitin.png": (
        "Seamless tileable top-down PBR albedo texture of dark bronze-slate armored "
        "chitin carapace, subtle glowing cyan spirit veins, metallic-organic plates, "
        "flat even lighting, no shadows, game asset texture"
    ),
}


def _version_key(path_str: str) -> tuple[int, ...]:
    nums = [int(n) for n in re.findall(r"\d+", Path(path_str).parent.name)]
    return tuple(nums) if nums else (0,)


def find_blender_executable() -> str | None:
    """Auto-detect Blender in PATH or C:\\Program Files\\Blender Foundation\\Blender*\\blender.exe."""
    in_path = shutil.which("blender")
    if in_path:
        return in_path

    if os.name == "nt":
        candidates = glob.glob(r"C:\Program Files\Blender Foundation\Blender*\blender.exe")
        if candidates:
            candidates.sort(key=_version_key, reverse=True)
            return candidates[0]

    return None


def resolve_blender_script() -> Path:
    """Use blender_rig_and_export.py if present, else generate_creature_parts.py."""
    rig_script = SCRIPTS_DIR / "blender_rig_and_export.py"
    if rig_script.exists():
        return rig_script
    return SCRIPTS_DIR / "generate_creature_parts.py"


BLENDER_BIN = find_blender_executable()
BLENDER_SCRIPT = resolve_blender_script()


def check_status() -> dict:
    textures_status = {
        filename: {
            "exists": (TEXTURES_DIR / filename).exists(),
            "path": str(TEXTURES_DIR / filename),
            "prompt": prompt,
        }
        for filename, prompt in NANOBANANA_PROMPTS.items()
    }
    return {
        "project_root": str(PROJECT_ROOT),
        "blender_bin": BLENDER_BIN,
        "blender_found": BLENDER_BIN is not None,
        "blender_script": str(BLENDER_SCRIPT),
        "blender_script_exists": BLENDER_SCRIPT.exists(),
        "textures_dir": str(TEXTURES_DIR),
        "textures": textures_status,
        "output_glb": str(OUTPUT_GLB),
        "output_glb_exists": OUTPUT_GLB.exists(),
        "output_glb_bytes": OUTPUT_GLB.stat().st_size if OUTPUT_GLB.exists() else 0,
    }


def run_pipeline() -> int:
    if not BLENDER_BIN:
        print(
            "[pipeline_creature_worker] ERROR: Blender executable not found in PATH or "
            r"C:\Program Files\Blender Foundation\Blender*\blender.exe",
            file=sys.stderr,
        )
        return 1

    if not BLENDER_SCRIPT.exists():
        print(
            f"[pipeline_creature_worker] ERROR: Blender script not found: {BLENDER_SCRIPT}",
            file=sys.stderr,
        )
        return 1

    cmd = [BLENDER_BIN, "--background", "--python", str(BLENDER_SCRIPT)]
    print(f"[pipeline_creature_worker] Running: {' '.join(cmd)}")
    result = subprocess.run(cmd, cwd=str(PROJECT_ROOT))
    return result.returncode


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Creature parts AI texture + Blender GLB pipeline orchestrator"
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Print JSON status of Blender binary, script, AI textures, and GLB output.",
    )
    args = parser.parse_args()

    if args.check:
        print(json.dumps(check_status(), indent=2))
        return 0

    return run_pipeline()


if __name__ == "__main__":
    raise SystemExit(main())
