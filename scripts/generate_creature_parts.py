"""
Blender Python script to generate stylized low-poly Wuxia/Fantasy creature body parts
and export them to public/models/creature_parts.glb.

Run:
    blender --background --python scripts/generate_creature_parts.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in list(bpy.data.meshes):
        if block.users == 0:
            bpy.data.meshes.remove(block)
    for block in list(bpy.data.materials):
        if block.users == 0:
            bpy.data.materials.remove(block)


def create_mesh_object(name: str, bm: bmesh.types.BMesh) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.name = name
    obj.data.name = name
    bpy.context.collection.objects.link(obj)
    return obj


def add_bevel(obj: bpy.types.Object, width: float = 0.015, segments: int = 1):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(30)


def add_box(bm: bmesh.types.BMesh, size_xyz, center_xyz=(0, 0, 0), rot_euler=(0, 0, 0)):
    sx, sy, sz = size_xyz
    cx, cy, cz = center_xyz
    mat = (
        Matrix.Translation((cx, cy, cz))
        @ Matrix.Rotation(rot_euler[2], 4, "Z")
        @ Matrix.Rotation(rot_euler[1], 4, "Y")
        @ Matrix.Rotation(rot_euler[0], 4, "X")
        @ Matrix.Diagonal((sx, sy, sz, 1.0))
    )
    bmesh.ops.create_cube(bm, size=1.0, matrix=mat)


def add_cone(
    bm: bmesh.types.BMesh,
    radius1: float,
    radius2: float,
    depth: float,
    segments: int = 8,
    center_xyz=(0, 0, 0),
    rot_euler=(0, 0, 0),
):
    cx, cy, cz = center_xyz
    mat = (
        Matrix.Translation((cx, cy, cz))
        @ Matrix.Rotation(rot_euler[2], 4, "Z")
        @ Matrix.Rotation(rot_euler[1], 4, "Y")
        @ Matrix.Rotation(rot_euler[0], 4, "X")
    )
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius1,
        radius2=radius2,
        depth=depth,
        matrix=mat,
    )


def build_head_horn() -> bpy.types.Object:
    """Horned oni/dragon head: faceted skull, jaw, and swept-back dual horns.
    Blender coords: -Y is forward (+Z in glTF), +Z is up (+Y in glTF).
    Base sits at Z=0.
    """
    bm = bmesh.new()
    # Cranium
    add_box(bm, (0.34, 0.36, 0.30), center_xyz=(0.0, 0.0, 0.20))
    # Brow ridge
    add_box(bm, (0.38, 0.14, 0.08), center_xyz=(0.0, -0.14, 0.27), rot_euler=(math.radians(12), 0, 0))
    # Snout / Jaw
    add_box(bm, (0.24, 0.22, 0.14), center_xyz=(0.0, -0.12, 0.09))
    # Cheek plates
    for side in (-1, 1):
        add_box(
            bm,
            (0.08, 0.24, 0.18),
            center_xyz=(side * 0.17, -0.02, 0.16),
            rot_euler=(0, side * math.radians(-10), side * math.radians(8)),
        )
    # Swept-back Oni/Dragon horns (base + curved tip)
    for side in (-1, 1):
        add_cone(
            bm,
            0.055,
            0.032,
            0.22,
            segments=6,
            center_xyz=(side * 0.13, 0.03, 0.39),
            rot_euler=(math.radians(-28), side * math.radians(24), 0),
        )
        add_cone(
            bm,
            0.032,
            0.008,
            0.20,
            segments=6,
            center_xyz=(side * 0.19, 0.13, 0.54),
            rot_euler=(math.radians(-42), side * math.radians(16), 0),
        )

    obj = create_mesh_object("head_horn", bm)
    add_bevel(obj, width=0.014, segments=1)
    return obj


def build_head_visor() -> bpy.types.Object:
    """Sleek spirit-construct visor helm with angled faceplate and top crest."""
    bm = bmesh.new()
    # Main helm dome
    add_cone(bm, 0.21, 0.15, 0.30, segments=8, center_xyz=(0.0, 0.01, 0.19))
    # Angled front visor plate
    add_box(
        bm,
        (0.28, 0.12, 0.11),
        center_xyz=(0.0, -0.14, 0.20),
        rot_euler=(math.radians(15), 0, 0),
    )
    # Chin guard
    add_box(
        bm,
        (0.20, 0.16, 0.11),
        center_xyz=(0.0, -0.10, 0.08),
        rot_euler=(math.radians(-10), 0, 0),
    )
    # Side ear fins
    for side in (-1, 1):
        add_box(
            bm,
            (0.05, 0.18, 0.20),
            center_xyz=(side * 0.19, 0.02, 0.20),
            rot_euler=(math.radians(-15), 0, side * math.radians(10)),
        )
    # Top Wuxia crest blade
    add_box(
        bm,
        (0.04, 0.26, 0.14),
        center_xyz=(0.0, 0.04, 0.37),
        rot_euler=(math.radians(-18), 0, 0),
    )

    obj = create_mesh_object("head_visor", bm)
    add_bevel(obj, width=0.012, segments=1)
    return obj


def build_head_beast() -> bpy.types.Object:
    """Snarling Spirit Wolf / Chimera beast head with elongated snout and ears."""
    bm = bmesh.new()
    # Skull
    add_box(bm, (0.30, 0.32, 0.26), center_xyz=(0.0, 0.04, 0.17))
    # Upper snout
    add_cone(
        bm,
        0.14,
        0.08,
        0.26,
        segments=6,
        center_xyz=(0.0, -0.20, 0.16),
        rot_euler=(math.radians(94), 0, 0),
    )
    # Lower jaw (slightly open snarl)
    add_box(
        bm,
        (0.16, 0.22, 0.07),
        center_xyz=(0.0, -0.18, 0.06),
        rot_euler=(math.radians(-14), 0, 0),
    )
    # Pointed beast ears
    for side in (-1, 1):
        add_cone(
            bm,
            0.065,
            0.01,
            0.20,
            segments=5,
            center_xyz=(side * 0.12, 0.08, 0.34),
            rot_euler=(math.radians(-18), side * math.radians(20), 0),
        )
    # Mane ruff
    add_cone(
        bm,
        0.22,
        0.18,
        0.16,
        segments=8,
        center_xyz=(0.0, 0.14, 0.13),
        rot_euler=(math.radians(75), 0, 0),
    )

    obj = create_mesh_object("head_beast", bm)
    add_bevel(obj, width=0.012, segments=1)
    return obj


def build_torso_heavy() -> bpy.types.Object:
    """Armored broad Wuxia guardian torso with chestplate and shoulder pauldrons."""
    bm = bmesh.new()
    # Tapered lower waist / belt
    add_cone(bm, 0.26, 0.34, 0.34, segments=8, center_xyz=(0.0, 0.0, 0.17))
    # Broad armored chest
    add_box(bm, (0.64, 0.42, 0.46), center_xyz=(0.0, 0.0, 0.56))
    # Front chestplate crest
    add_box(
        bm,
        (0.42, 0.14, 0.34),
        center_xyz=(0.0, -0.20, 0.57),
        rot_euler=(math.radians(8), 0, 0),
    )
    # Heavy shoulder pauldrons
    for side in (-1, 1):
        add_box(
            bm,
            (0.24, 0.38, 0.22),
            center_xyz=(side * 0.38, 0.0, 0.72),
            rot_euler=(0, side * math.radians(18), 0),
        )
    # High armored collar
    add_cone(bm, 0.20, 0.24, 0.14, segments=8, center_xyz=(0.0, 0.04, 0.84))

    obj = create_mesh_object("torso_heavy", bm)
    add_bevel(obj, width=0.018, segments=1)
    return obj


def build_torso_slim() -> bpy.types.Object:
    """Agile Wuxia cultivator / spirit torso with flared sash and sleek shoulders."""
    bm = bmesh.new()
    # Flared lower robe/tunic skirt
    add_cone(bm, 0.30, 0.19, 0.36, segments=8, center_xyz=(0.0, 0.0, 0.18))
    # Slim upper chest
    add_cone(bm, 0.19, 0.27, 0.48, segments=8, center_xyz=(0.0, 0.0, 0.58))
    # Sash belt
    add_cone(bm, 0.22, 0.22, 0.10, segments=8, center_xyz=(0.0, 0.0, 0.36))
    # Sleek shoulder guards
    for side in (-1, 1):
        add_box(
            bm,
            (0.16, 0.24, 0.10),
            center_xyz=(side * 0.25, 0.0, 0.76),
            rot_euler=(0, side * math.radians(22), 0),
        )

    obj = create_mesh_object("torso_slim", bm)
    add_bevel(obj, width=0.014, segments=1)
    return obj


def build_tail_spike() -> bpy.types.Object:
    """Articulated spiked tail extending backward (+Y in Blender = -Z in glTF)."""
    bm = bmesh.new()
    # Base segment
    add_cone(
        bm,
        0.13,
        0.09,
        0.30,
        segments=6,
        center_xyz=(0.0, 0.15, 0.02),
        rot_euler=(math.radians(-82), 0, 0),
    )
    # Mid segment curving slightly up
    add_cone(
        bm,
        0.09,
        0.055,
        0.28,
        segments=6,
        center_xyz=(0.0, 0.40, 0.08),
        rot_euler=(math.radians(-68), 0, 0),
    )
    # Sharp spear-tip
    add_cone(
        bm,
        0.075,
        0.006,
        0.24,
        segments=5,
        center_xyz=(0.0, 0.61, 0.19),
        rot_euler=(math.radians(-52), 0, 0),
    )
    # Dorsal spikes along tail
    for idx, (y_pos, z_pos, h) in enumerate([(0.18, 0.12, 0.12), (0.38, 0.18, 0.11)]):
        add_cone(
            bm,
            0.035,
            0.005,
            h,
            segments=4,
            center_xyz=(0.0, y_pos, z_pos),
            rot_euler=(math.radians(20 + idx * 8), 0, 0),
        )

    obj = create_mesh_object("tail_spike", bm)
    add_bevel(obj, width=0.008, segments=1)
    return obj


def build_wing_bat() -> bpy.types.Object:
    """Dual swept-back bat/spirit wings with bone spars and scalloped webs."""
    bm = bmesh.new()
    for side in (-1, 1):
        # Upper wing arm spar
        add_box(
            bm,
            (0.46, 0.055, 0.055),
            center_xyz=(side * 0.28, 0.18, 0.20),
            rot_euler=(0, side * math.radians(-18), side * math.radians(-22)),
        )
        # Outer wing tip spar
        add_box(
            bm,
            (0.42, 0.045, 0.045),
            center_xyz=(side * 0.64, 0.30, 0.26),
            rot_euler=(0, side * math.radians(14), side * math.radians(-16)),
        )
        # Inner membrane panel
        add_box(
            bm,
            (0.42, 0.025, 0.34),
            center_xyz=(side * 0.28, 0.20, 0.03),
            rot_euler=(math.radians(12), side * math.radians(-10), side * math.radians(-20)),
        )
        # Outer membrane panel
        add_box(
            bm,
            (0.38, 0.022, 0.28),
            center_xyz=(side * 0.60, 0.31, 0.09),
            rot_euler=(math.radians(10), side * math.radians(12), side * math.radians(-15)),
        )

    obj = create_mesh_object("wing_bat", bm)
    add_bevel(obj, width=0.006, segments=1)
    return obj


def main():
    clear_scene()

    builders = [
        build_head_horn,
        build_head_visor,
        build_head_beast,
        build_torso_heavy,
        build_torso_slim,
        build_tail_spike,
        build_wing_bat,
    ]

    objects = [fn() for fn in builders]

    # Apply modifiers and transforms cleanly on all objects
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        for mod in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        obj.select_set(False)

    script_dir = os.path.dirname(os.path.abspath(__file__))
    project_root = os.path.dirname(script_dir)
    out_dir = os.path.join(project_root, "public", "models")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "creature_parts.glb")

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
    )
    print(f"[generate_creature_parts] Exported {len(objects)} parts to {out_path}")


if __name__ == "__main__":
    main()
