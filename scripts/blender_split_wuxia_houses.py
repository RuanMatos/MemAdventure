"""Split the supplied Wuxia collection into centered, reusable building GLBs."""
import bpy
import re
from pathlib import Path
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[1]
source = root / "art/source/wuxia_houses.glb"
output = root / "godot/assets/environment/buildings"
output.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
groups = {}
for obj in bpy.context.scene.objects:
    if obj.type != "MESH":
        continue
    match = re.match(r"(Casa|Torre|Pavilhao|Templo)_(\d+)", obj.name)
    if match:
        groups.setdefault(int(match.group(2)), []).append(obj)
assert set(groups) == set(range(1, 9)), "Unexpected building names"
for number, objects in sorted(groups.items()):
    corners = [obj.matrix_world @ Vector(c) for obj in objects for c in obj.bound_box]
    origin = Vector(((min(p.x for p in corners) + max(p.x for p in corners)) / 2,
                     (min(p.y for p in corners) + max(p.y for p in corners)) / 2,
                     min(p.z for p in corners)))
    shift = Matrix.Translation(-origin)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        world = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = shift @ world
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(filepath=str(output / f"building_{number:02}.glb"),
                              export_format="GLB", use_selection=True,
                              export_animations=False)
