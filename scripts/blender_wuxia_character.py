"""
Blender Python script to build & rig the playable Wuxia Cultivator hero
from scratch and export to public/models/wuxia_player.glb with Idle & Walk animations.

Run via:
    npm run blender:player
or:
    blender --background --python scripts/blender_wuxia_character.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Matrix


SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
TEXTURES_DIR = os.path.join(PROJECT_ROOT, "textures_ai")
OUTPUT_DIR = os.path.join(PROJECT_ROOT, "public", "models")
OUTPUT_PATH = os.path.join(OUTPUT_DIR, "wuxia_player.glb")


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for col in (
        bpy.data.meshes,
        bpy.data.armatures,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.actions,
    ):
        for block in list(col):
            if block.users == 0:
                col.remove(block)


def resolve_texture(preferred: str, fallback: str) -> str | None:
    p1 = os.path.join(TEXTURES_DIR, preferred)
    if os.path.exists(p1):
        return p1
    p2 = os.path.join(TEXTURES_DIR, fallback)
    if os.path.exists(p2):
        return p2
    return None


def create_material(
    name: str,
    base_color_rgba: tuple[float, float, float, float],
    preferred_tex: str | None = None,
    fallback_tex: str | None = None,
    roughness: float = 0.55,
    metallic: float = 0.08,
    emission_rgba: tuple[float, float, float, float] | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new(type="ShaderNodeOutputMaterial")
    out.location = (420, 0)

    bsdf = nodes.new(type="ShaderNodeBsdfPrincipled")
    bsdf.location = (120, 0)
    bsdf.inputs["Base Color"].default_value = base_color_rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_rgba is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = emission_rgba
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_path = resolve_texture(preferred_tex, fallback_tex) if preferred_tex and fallback_tex else None
    if tex_path:
        tex_coord = nodes.new(type="ShaderNodeTexCoord")
        tex_coord.location = (-600, 0)

        mapping = nodes.new(type="ShaderNodeMapping")
        mapping.location = (-410, 0)
        mapping.inputs["Scale"].default_value = (1.6, 1.6, 1.6)
        links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

        tex_node = nodes.new(type="ShaderNodeTexImage")
        tex_node.location = (-180, 100)
        tex_node.projection = "FLAT"
        tex_node.image = bpy.data.images.load(tex_path, check_existing=True)
        links.new(mapping.outputs["Vector"], tex_node.inputs["Vector"])
        links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

        bump = nodes.new(type="ShaderNodeBump")
        bump.location = (-40, -160)
        bump.inputs["Strength"].default_value = 0.22
        bump.inputs["Distance"].default_value = 0.015
        links.new(tex_node.outputs["Color"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def add_box(bm: bmesh.types.BMesh, size_xyz, center_xyz, rot_euler=(0.0, 0.0, 0.0), mat_idx: int = 0):
    sx, sy, sz = size_xyz
    cx, cy, cz = center_xyz
    mat = (
        Matrix.Translation((cx, cy, cz))
        @ Matrix.Rotation(rot_euler[2], 4, "Z")
        @ Matrix.Rotation(rot_euler[1], 4, "Y")
        @ Matrix.Rotation(rot_euler[0], 4, "X")
        @ Matrix.Diagonal((sx, sy, sz, 1.0))
    )
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    for v in ret["verts"]:
        for f in v.link_faces:
            f.material_index = mat_idx


def add_cone(
    bm: bmesh.types.BMesh,
    r1: float,
    r2: float,
    depth: float,
    segments: int,
    center_xyz,
    rot_euler=(0.0, 0.0, 0.0),
    mat_idx: int = 0,
):
    cx, cy, cz = center_xyz
    mat = (
        Matrix.Translation((cx, cy, cz))
        @ Matrix.Rotation(rot_euler[2], 4, "Z")
        @ Matrix.Rotation(rot_euler[1], 4, "Y")
        @ Matrix.Rotation(rot_euler[0], 4, "X")
    )
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=r1,
        radius2=r2,
        depth=depth,
        matrix=mat,
    )
    for v in ret["verts"]:
        for f in v.link_faces:
            f.material_index = mat_idx


def build_cultivator_mesh() -> bpy.types.Object:
    """Constructs the layered Wuxia Cultivator mesh with material slots."""
    bm = bmesh.new()

    # Material indices:
    # 0: Hanfu Silk Robe
    # 1: Jade/Bronze Armor
    # 2: Skin / Face
    # 3: Dark Hair & Boots
    # 4: Spirit Jian Blade (glowing cyan-jade)

    # --- Legs & Boots (Z: 0.0 -> 0.78) ---
    for side in (-1, 1):
        lx = side * 0.12
        # Boots
        add_box(bm, (0.12, 0.22, 0.14), (lx, -0.02, 0.07), mat_idx=3)
        # Shins & thighs
        add_cone(bm, 0.065, 0.085, 0.66, 8, (lx, 0.0, 0.45), mat_idx=3)

    # --- Flowing Lower Hanfu Robe (Z: 0.25 -> 0.88) ---
    add_cone(bm, 0.30, 0.18, 0.64, 12, (0.0, 0.0, 0.56), mat_idx=0)

    # --- Jade/Bronze Waist Belt & Sash (Z: 0.86 -> 0.96) ---
    add_cone(bm, 0.19, 0.19, 0.11, 12, (0.0, 0.0, 0.90), mat_idx=1)
    add_box(bm, (0.09, 0.06, 0.09), (0.0, -0.19, 0.90), mat_idx=1)

    # --- Upper Hanfu Torso (Z: 0.92 -> 1.42) ---
    add_cone(bm, 0.17, 0.23, 0.50, 12, (0.0, 0.0, 1.18), mat_idx=0)
    # Collar / Lapel
    add_box(bm, (0.20, 0.18, 0.12), (0.0, -0.04, 1.39), mat_idx=1)

    # --- Shoulder Pauldrons & Wide Sleeves + Bracers (Arm_L / Arm_R) ---
    for side in (-1, 1):
        # Pauldron
        add_box(
            bm,
            (0.16, 0.20, 0.10),
            (side * 0.26, 0.0, 1.39),
            rot_euler=(0.0, side * math.radians(16), 0.0),
            mat_idx=1,
        )
        # Wide Hanfu upper sleeve
        add_cone(
            bm,
            0.12,
            0.09,
            0.34,
            8,
            (side * 0.30, 0.0, 1.20),
            rot_euler=(0.0, side * math.radians(12), 0.0),
            mat_idx=0,
        )
        # Jade/Bronze forearm bracer
        add_cone(
            bm,
            0.07,
            0.06,
            0.24,
            8,
            (side * 0.33, -0.02, 0.94),
            rot_euler=(math.radians(8), side * math.radians(6), 0.0),
            mat_idx=1,
        )
        # Hand
        add_box(bm, (0.06, 0.07, 0.08), (side * 0.34, -0.04, 0.79), mat_idx=2)

    # --- Head, Hair, Daoist Guan Topknot & Jade Hairpin (Z: 1.44 -> 1.88) ---
    # Neck
    add_cone(bm, 0.065, 0.06, 0.10, 8, (0.0, 0.0, 1.47), mat_idx=2)
    # Head
    add_cone(bm, 0.105, 0.115, 0.22, 10, (0.0, -0.01, 1.61), mat_idx=2)
    # Hair cap
    add_cone(bm, 0.12, 0.11, 0.14, 10, (0.0, 0.01, 1.68), mat_idx=3)
    # Daoist Topknot (Guan)
    add_cone(bm, 0.055, 0.045, 0.10, 8, (0.0, 0.01, 1.79), mat_idx=1)
    # Jade Hairpin
    add_cone(
        bm,
        0.012,
        0.012,
        0.22,
        6,
        (0.0, 0.01, 1.80),
        rot_euler=(0.0, math.radians(90), 0.0),
        mat_idx=4,
    )

    # --- Floating Spirit Jian Sword on Back (Y = +0.26, Z: 0.75 -> 1.75) ---
    # Hilt & Guard
    add_cone(
        bm,
        0.022,
        0.025,
        0.20,
        6,
        (0.0, 0.27, 1.60),
        rot_euler=(math.radians(8), math.radians(-22), 0.0),
        mat_idx=1,
    )
    add_box(
        bm,
        (0.18, 0.04, 0.035),
        (0.04, 0.26, 1.50),
        rot_euler=(math.radians(8), math.radians(-22), 0.0),
        mat_idx=1,
    )
    # Spirit Blade
    add_box(
        bm,
        (0.055, 0.018, 0.85),
        (0.19, 0.22, 1.12),
        rot_euler=(math.radians(8), math.radians(-22), 0.0),
        mat_idx=4,
    )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("WuxiaCultivator")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("WuxiaCultivator", mesh)
    bpy.context.collection.objects.link(obj)

    mat_robe = create_material(
        "Mat_WuxiaSilkRobe",
        (0.14, 0.26, 0.42, 1.0),
        "wuxia_silk_robe.png",
        "skin_scales.png",
        roughness=0.58,
        metallic=0.05,
    )
    mat_armor = create_material(
        "Mat_WuxiaJadeArmor",
        (0.12, 0.55, 0.44, 1.0),
        "wuxia_jade_armor.png",
        "skin_chitin.png",
        roughness=0.35,
        metallic=0.35,
    )
    mat_skin = create_material("Mat_CultivatorSkin", (0.85, 0.72, 0.62, 1.0), roughness=0.65, metallic=0.0)
    mat_hair = create_material("Mat_CultivatorHair", (0.07, 0.08, 0.11, 1.0), roughness=0.75, metallic=0.05)
    mat_sword = create_material(
        "Mat_SpiritJian",
        (0.35, 0.95, 0.88, 1.0),
        roughness=0.18,
        metallic=0.65,
        emission_rgba=(0.15, 0.92, 0.82, 1.0),
        emission_strength=1.4,
    )

    for mat in (mat_robe, mat_armor, mat_skin, mat_hair, mat_sword):
        obj.data.materials.append(mat)

    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    bevel = obj.modifiers.new(name="Bevel", type="BEVEL")
    bevel.width = 0.008
    bevel.segments = 1
    bevel.limit_method = "ANGLE"
    bevel.angle_limit = math.radians(32)
    bpy.ops.object.modifier_apply(modifier=bevel.name)

    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return obj


def build_humanoid_armature(mesh_obj: bpy.types.Object) -> bpy.types.Object:
    """Creates Humanoid Armature (Hips, Spine, Head, Arm_L, Arm_R, Leg_L, Leg_R, Sword_Spirit)."""
    arm_data = bpy.data.armatures.new("WuxiaArmature")
    arm_obj = bpy.data.objects.new("WuxiaArmature", arm_data)
    bpy.context.collection.objects.link(arm_obj)

    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = arm_obj
    arm_obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")

    def add_bone(name: str, head, tail, parent=None, connect: bool = False):
        b = arm_data.edit_bones.new(name)
        b.head = head
        b.tail = tail
        if parent is not None:
            b.parent = parent
            b.use_connect = connect
        return b

    hips = add_bone("Hips", (0.0, 0.0, 0.85), (0.0, 0.0, 1.02))
    spine = add_bone("Spine", (0.0, 0.0, 1.02), (0.0, 0.0, 1.42), parent=hips, connect=True)
    add_bone("Head", (0.0, 0.0, 1.42), (0.0, 0.0, 1.78), parent=spine, connect=True)

    add_bone("Arm_L", (-0.24, 0.0, 1.36), (-0.34, -0.02, 0.82), parent=spine, connect=False)
    add_bone("Arm_R", (0.24, 0.0, 1.36), (0.34, -0.02, 0.82), parent=spine, connect=False)

    add_bone("Leg_L", (-0.12, 0.0, 0.85), (-0.12, 0.0, 0.12), parent=hips, connect=False)
    add_bone("Leg_R", (0.12, 0.0, 0.85), (0.12, 0.0, 0.12), parent=hips, connect=False)

    add_bone("Sword_Spirit", (0.05, 0.25, 1.32), (0.18, 0.22, 0.95), parent=spine, connect=False)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Parent mesh to armature with automatic weights
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    return arm_obj


def create_animations(arm_obj: bpy.types.Object):
    """Creates named Idle and Walk actions and pushes both to NLA tracks for GLB export."""
    if arm_obj.animation_data is None:
        arm_obj.animation_data_create()

    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = arm_obj
    arm_obj.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")

    for pbone in arm_obj.pose.bones:
        pbone.rotation_mode = "XYZ"

    def reset_pose():
        for pbone in arm_obj.pose.bones:
            pbone.location = (0.0, 0.0, 0.0)
            pbone.rotation_euler = (0.0, 0.0, 0.0)

    # 1. Idle Action (48 frames: calm breathing + floating Spirit Jian)
    act_idle = bpy.data.actions.new("Idle")
    arm_obj.animation_data.action = act_idle
    reset_pose()

    idle_keys = [
        (1, 0.0, 0.0),
        (13, 0.03, 0.04),
        (25, 0.0, 0.0),
        (37, -0.02, -0.04),
        (49, 0.0, 0.0),
    ]
    for frame, spine_x, sword_z in idle_keys:
        arm_obj.pose.bones["Spine"].rotation_euler = (spine_x, 0.0, 0.0)
        arm_obj.pose.bones["Spine"].keyframe_insert(data_path="rotation_euler", frame=frame)

        arm_obj.pose.bones["Arm_L"].rotation_euler = (0.04 + spine_x * 0.5, 0.0, 0.04)
        arm_obj.pose.bones["Arm_L"].keyframe_insert(data_path="rotation_euler", frame=frame)

        arm_obj.pose.bones["Arm_R"].rotation_euler = (0.04 + spine_x * 0.5, 0.0, -0.04)
        arm_obj.pose.bones["Arm_R"].keyframe_insert(data_path="rotation_euler", frame=frame)

        arm_obj.pose.bones["Sword_Spirit"].location = (0.0, 0.0, sword_z)
        arm_obj.pose.bones["Sword_Spirit"].rotation_euler = (0.0, sword_z * 1.2, 0.0)
        arm_obj.pose.bones["Sword_Spirit"].keyframe_insert(data_path="location", frame=frame)
        arm_obj.pose.bones["Sword_Spirit"].keyframe_insert(data_path="rotation_euler", frame=frame)

    track_idle = arm_obj.animation_data.nla_tracks.new()
    track_idle.name = "Idle"
    track_idle.strips.new("Idle", 1, act_idle)

    # 2. Walk Action (24 frames: brisk martial-artist stride)
    act_walk = bpy.data.actions.new("Walk")
    arm_obj.animation_data.action = act_walk
    reset_pose()

    walk_keys = [
        (1, 0.0, 0.0, 0.0),
        (7, 0.42, -0.35, 0.03),
        (13, 0.0, 0.0, 0.0),
        (19, -0.42, 0.35, 0.03),
        (25, 0.0, 0.0, 0.0),
    ]
    for frame, leg_a, arm_a, bob_z in walk_keys:
        arm_obj.pose.bones["Hips"].location = (0.0, 0.0, bob_z)
        arm_obj.pose.bones["Hips"].keyframe_insert(data_path="location", frame=frame)

        arm_obj.pose.bones["Spine"].rotation_euler = (0.08, 0.0, -arm_a * 0.15)
        arm_obj.pose.bones["Spine"].keyframe_insert(data_path="rotation_euler", frame=frame)

        arm_obj.pose.bones["Leg_L"].rotation_euler = (leg_a, 0.0, 0.0)
        arm_obj.pose.bones["Leg_L"].keyframe_insert(data_path="rotation_euler", frame=frame)

        arm_obj.pose.bones["Leg_R"].rotation_euler = (-leg_a, 0.0, 0.0)
        arm_obj.pose.bones["Leg_R"].keyframe_insert(data_path="rotation_euler", frame=frame)

        arm_obj.pose.bones["Arm_L"].rotation_euler = (-arm_a, 0.0, 0.05)
        arm_obj.pose.bones["Arm_L"].keyframe_insert(data_path="rotation_euler", frame=frame)

        arm_obj.pose.bones["Arm_R"].rotation_euler = (arm_a, 0.0, -0.05)
        arm_obj.pose.bones["Arm_R"].keyframe_insert(data_path="rotation_euler", frame=frame)

        arm_obj.pose.bones["Sword_Spirit"].location = (0.0, 0.0, bob_z * 1.4)
        arm_obj.pose.bones["Sword_Spirit"].keyframe_insert(data_path="location", frame=frame)

    track_walk = arm_obj.animation_data.nla_tracks.new()
    track_walk.name = "Walk"
    track_walk.strips.new("Walk", 1, act_walk)

    bpy.ops.object.mode_set(mode="OBJECT")
    arm_obj.animation_data.action = None


def main():
    clear_scene()
    mesh_obj = build_cultivator_mesh()
    arm_obj = build_humanoid_armature(mesh_obj)
    create_animations(arm_obj)

    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    arm_obj.select_set(True)

    os.makedirs(OUTPUT_DIR, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUTPUT_PATH,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_skins=True,
        export_animations=True,
        export_nla_strips=True,
    )
    print(f"[blender_wuxia_character] Exported Wuxia Cultivator (Idle + Walk) to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
