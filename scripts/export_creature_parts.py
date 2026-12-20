"""
Blender scene export script for creature_parts.glb.

Exports all MESH objects in the active Blender scene (e.g., head_horn, head_visor,
head_beast, torso_heavy, torso_slim, tail_spike, wing_bat) into a single GLB file
at public/models/creature_parts.glb.

Usage:
  - Inside Blender Scripting workspace (with a saved .blend at project root or unsaved):
    Run Script.
  - Or via CLI:
    blender my_parts.blend --background --python scripts/export_creature_parts.py
"""

import os
import bpy

FALLBACK_OUTPUT_DIR = r"c:\Users\ruyma\Documents\GameWeb\public\models"

if bpy.data.filepath:
    OUTPUT_DIR = bpy.path.abspath("//public/models/")
else:
    OUTPUT_DIR = FALLBACK_OUTPUT_DIR

os.makedirs(OUTPUT_DIR, exist_ok=True)
OUTPUT_PATH = os.path.join(OUTPUT_DIR, "creature_parts.glb")


def export_creature_parts() -> str:
    bpy.ops.object.select_all(action="DESELECT")

    mesh_objects = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    for obj in mesh_objects:
        obj.select_set(True)

    if not mesh_objects:
        raise RuntimeError("No MESH objects found in the current Blender scene to export.")

    bpy.ops.export_scene.gltf(
        filepath=OUTPUT_PATH,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
    )
    print(f"[export_creature_parts] Exported {len(mesh_objects)} mesh(es) to {OUTPUT_PATH}")
    return OUTPUT_PATH


if __name__ == "__main__":
    export_creature_parts()
