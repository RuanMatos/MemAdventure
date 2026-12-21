"""
Rigged organic procedural generator & GLB exporter for Wuxia/Mythic creature parts.

Builds all 7 BodyPartKeys with mythic Wuxia silhouettes:
  - head_horn: Qilin/Dragon branched antlers & snout
  - head_visor: Jade Daoist construct helm & crest
  - head_beast: Spirit Fox / Taotie beast snout & ears
  - torso_heavy: Jade-armored broad guardian torso
  - torso_slim: Daoist agile cultivator/spirit torso
  - tail_spike: Multi-spined Qinglong/Qilin dragon tail
  - wing_bat: Celestial Phoenix / Spirit wings

Uses Wuxia/Mythic textures (mythic_beast_scales.png, mythic_spirit_fur.png,
wuxia_jade_armor.png, wuxia_silk_robe.png) with fallback to skin_*.png,
Armature + ARMATURE_AUTO skinning, and 24-frame pose animation, exporting to
public/models/creature_parts.glb with export_skins=True and export_animations=True.
"""

import math
import os
import bpy
import bmesh


SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
TEXTURES_DIR = os.path.join(PROJECT_ROOT, "textures_ai")
OUTPUT_DIR = os.path.join(PROJECT_ROOT, "public", "models")
OUTPUT_PATH = os.path.join(OUTPUT_DIR, "creature_parts.glb")


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in (
        bpy.data.meshes,
        bpy.data.armatures,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.actions,
    ):
        for block in list(collection):
            if block.users == 0:
                collection.remove(block)


def resolve_texture(preferred: str, fallback: str) -> str | None:
    p1 = os.path.join(TEXTURES_DIR, preferred)
    if os.path.exists(p1):
        return p1
    p2 = os.path.join(TEXTURES_DIR, fallback)
    if os.path.exists(p2):
        return p2
    return None


def create_pbr_material(
    name: str,
    preferred_tex: str,
    fallback_tex: str,
    roughness: float = 0.50,
    metallic: float = 0.12,
    bump_strength: float = 0.30,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    output = nodes.new(type="ShaderNodeOutputMaterial")
    output.location = (420, 0)

    bsdf = nodes.new(type="ShaderNodeBsdfPrincipled")
    bsdf.location = (120, 0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])

    tex_coord = nodes.new(type="ShaderNodeTexCoord")
    tex_coord.location = (-620, 0)

    mapping = nodes.new(type="ShaderNodeMapping")
    mapping.location = (-430, 0)
    mapping.inputs["Scale"].default_value = (1.4, 1.4, 1.4)
    links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

    img_path = resolve_texture(preferred_tex, fallback_tex)
    tex_node = nodes.new(type="ShaderNodeTexImage")
    tex_node.location = (-180, 100)
    tex_node.projection = "FLAT"
    if img_path:
        tex_node.image = bpy.data.images.load(img_path, check_existing=True)
    else:
        print(f"[warn] Texture not found: {preferred_tex} / {fallback_tex}")

    links.new(mapping.outputs["Vector"], tex_node.inputs["Vector"])
    links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

    bump = nodes.new(type="ShaderNodeBump")
    bump.location = (-50, -160)
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.02
    links.new(tex_node.outputs["Color"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def smart_uv_project(obj: bpy.types.Object):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.select_set(False)


def rig_and_animate_object(
    mesh_obj: bpy.types.Object,
    bone_chain: list[tuple[tuple[float, float, float], tuple[float, float, float]]],
    swing_axis: str = "X",
    swing_amp: float = 0.10,
) -> bpy.types.Object:
    arm_data = bpy.data.armatures.new(f"arm_{mesh_obj.name}")
    arm_obj = bpy.data.objects.new(f"arm_{mesh_obj.name}", arm_data)
    bpy.context.collection.objects.link(arm_obj)

    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = arm_obj
    arm_obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")

    parent_bone = None
    bone_names: list[str] = []
    for idx, (head_pos, tail_pos) in enumerate(bone_chain):
        bname = f"{mesh_obj.name}_bone_{idx}"
        bone = arm_data.edit_bones.new(bname)
        bone.head = head_pos
        bone.tail = tail_pos
        if parent_bone is not None:
            bone.parent = parent_bone
            bone.use_connect = True
        parent_bone = bone
        bone_names.append(bname)

    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    bpy.ops.object.mode_set(mode="POSE")
    axis_idx = {"X": 0, "Y": 1, "Z": 2}.get(swing_axis.upper(), 0)
    frames = [1, 7, 13, 19, 25]
    angles = [0.0, swing_amp, 0.0, -swing_amp, 0.0]

    for b_idx, bname in enumerate(bone_names):
        pbone = arm_obj.pose.bones[bname]
        pbone.rotation_mode = "XYZ"
        weight = 0.6 + 0.4 * (b_idx / max(1, len(bone_names) - 1))
        for frame, angle in zip(frames, angles):
            rot = [0.0, 0.0, 0.0]
            rot[axis_idx] = angle * weight
            pbone.rotation_euler = rot
            pbone.keyframe_insert(data_path="rotation_euler", frame=frame)

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="DESELECT")
    return arm_obj


def build_rigged_organic_part(
    name: str,
    nodes_xyz_r: list[tuple[float, float, float, float]],
    edges: list[tuple[int, int]],
    bone_chain: list[tuple[tuple[float, float, float], tuple[float, float, float]]],
    material: bpy.types.Material,
    swing_axis: str = "X",
    swing_amp: float = 0.10,
    subsurf_levels: int = 2,
    root_index: int = 0,
) -> tuple[bpy.types.Object, bpy.types.Object]:
    bm = bmesh.new()
    verts = [bm.verts.new((x, y, z)) for (x, y, z, _r) in nodes_xyz_r]
    for a, b in edges:
        bm.edges.new((verts[a], verts[b]))

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.name = name
    obj.data.name = name
    bpy.context.collection.objects.link(obj)

    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    skin_mod = obj.modifiers.new(name="Skin", type="SKIN")
    skin_mod.use_smooth_shade = True

    skin_layer = obj.data.skin_vertices[0].data
    for idx, (_x, _y, _z, radius) in enumerate(nodes_xyz_r):
        skin_layer[idx].radius = (radius, radius)
        if idx == root_index:
            skin_layer[idx].use_root = True

    sub_mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    sub_mod.levels = subsurf_levels
    sub_mod.render_levels = subsurf_levels

    bpy.ops.object.modifier_apply(modifier=skin_mod.name)
    bpy.ops.object.modifier_apply(modifier=sub_mod.name)

    for poly in obj.data.polygons:
        poly.use_smooth = True
    smart_uv_project(obj)

    obj.data.materials.append(material)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    arm_obj = rig_and_animate_object(obj, bone_chain, swing_axis=swing_axis, swing_amp=swing_amp)
    return obj, arm_obj


def build_rigged_celestial_wings(
    material: bpy.types.Material,
    swing_axis: str = "Z",
    swing_amp: float = 0.28,
) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Celestial Phoenix / Spirit wings with layered feathered/swept silhouette."""
    bm = bmesh.new()
    for side in (-1, 1):
        v_root = bm.verts.new((side * 0.06, 0.05, 0.12))
        v_elbow = bm.verts.new((side * 0.36, 0.18, 0.28))
        v_tip = bm.verts.new((side * 0.84, 0.34, 0.44))
        v_mid_pinion = bm.verts.new((side * 0.62, 0.24, 0.12))
        v_inner_pinion = bm.verts.new((side * 0.30, 0.12, -0.05))
        v_lower_plume = bm.verts.new((side * 0.16, 0.08, -0.10))

        bm.faces.new((v_root, v_elbow, v_mid_pinion, v_inner_pinion))
        bm.faces.new((v_elbow, v_tip, v_mid_pinion))
        bm.faces.new((v_root, v_inner_pinion, v_lower_plume))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("wing_bat")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("wing_bat", mesh)
    obj.name = "wing_bat"
    obj.data.name = "wing_bat"
    bpy.context.collection.objects.link(obj)

    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    solid = obj.modifiers.new(name="Solidify", type="SOLIDIFY")
    solid.thickness = 0.030
    solid.offset = 0.0

    sub = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    sub.levels = 2
    sub.render_levels = 2

    bpy.ops.object.modifier_apply(modifier=solid.name)
    bpy.ops.object.modifier_apply(modifier=sub.name)

    for poly in obj.data.polygons:
        poly.use_smooth = True
    smart_uv_project(obj)

    obj.data.materials.append(material)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    bone_chain = [
        ((0.0, 0.06, 0.10), (0.0, 0.18, 0.24)),
        ((0.0, 0.18, 0.24), (0.0, 0.32, 0.38)),
    ]
    arm_obj = rig_and_animate_object(obj, bone_chain, swing_axis=swing_axis, swing_amp=swing_amp)
    return obj, arm_obj


def main():
    clear_scene()

    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 24

    mat_scales = create_pbr_material(
        "Mat_MythicBeastScales",
        "mythic_beast_scales.png",
        "skin_scales.png",
        roughness=0.46,
        metallic=0.14,
        bump_strength=0.32,
    )
    mat_fur = create_pbr_material(
        "Mat_MythicSpiritFur",
        "mythic_spirit_fur.png",
        "skin_fur.png",
        roughness=0.70,
        metallic=0.04,
        bump_strength=0.28,
    )
    mat_jade_armor = create_pbr_material(
        "Mat_WuxiaJadeArmor",
        "wuxia_jade_armor.png",
        "skin_chitin.png",
        roughness=0.36,
        metallic=0.28,
        bump_strength=0.34,
    )
    mat_silk_robe = create_pbr_material(
        "Mat_WuxiaSilkRobe",
        "wuxia_silk_robe.png",
        "skin_scales.png",
        roughness=0.56,
        metallic=0.06,
        bump_strength=0.22,
    )

    parts: list[tuple[bpy.types.Object, bpy.types.Object]] = []

    # 1. torso_heavy: Jade-armored broad guardian torso (Xuanwu / Taotie / Qinglong)
    parts.append(
        build_rigged_organic_part(
            "torso_heavy",
            nodes_xyz_r=[
                (0.0, 0.0, 0.10, 0.22),
                (0.0, 0.0, 0.42, 0.28),
                (0.0, -0.02, 0.72, 0.31),
                (0.0, 0.02, 0.90, 0.17),
                (-0.36, 0.0, 0.74, 0.19),
                (0.36, 0.0, 0.74, 0.19),
            ],
            edges=[(0, 1), (1, 2), (2, 3), (2, 4), (2, 5)],
            bone_chain=[
                ((0.0, 0.0, 0.08), (0.0, 0.0, 0.45)),
                ((0.0, 0.0, 0.45), (0.0, 0.0, 0.90)),
            ],
            material=mat_jade_armor,
            swing_axis="X",
            swing_amp=0.06,
        )
    )

    # 2. torso_slim: Daoist agile cultivator/spirit torso (Qilin / Jiuwei / JianXiu)
    parts.append(
        build_rigged_organic_part(
            "torso_slim",
            nodes_xyz_r=[
                (0.0, 0.0, 0.08, 0.20),
                (0.0, 0.0, 0.38, 0.14),
                (0.0, -0.01, 0.68, 0.21),
                (0.0, 0.01, 0.87, 0.12),
                (-0.26, 0.0, 0.71, 0.11),
                (0.26, 0.0, 0.71, 0.11),
            ],
            edges=[(0, 1), (1, 2), (2, 3), (2, 4), (2, 5)],
            bone_chain=[
                ((0.0, 0.0, 0.08), (0.0, 0.0, 0.42)),
                ((0.0, 0.0, 0.42), (0.0, 0.0, 0.87)),
            ],
            material=mat_silk_robe,
            swing_axis="X",
            swing_amp=0.08,
        )
    )

    # 3. head_beast: Spirit Fox / Taotie snout & flared ears
    parts.append(
        build_rigged_organic_part(
            "head_beast",
            nodes_xyz_r=[
                (0.0, 0.05, 0.15, 0.16),
                (0.0, -0.13, 0.15, 0.11),
                (0.0, -0.30, 0.14, 0.062),
                (0.0, -0.15, 0.05, 0.06),
                (-0.12, 0.08, 0.28, 0.062),
                (-0.17, 0.16, 0.45, 0.014),
                (0.12, 0.08, 0.28, 0.062),
                (0.17, 0.16, 0.45, 0.014),
            ],
            edges=[(0, 1), (1, 2), (0, 3), (0, 4), (4, 5), (0, 6), (6, 7)],
            bone_chain=[
                ((0.0, 0.04, 0.04), (0.0, 0.0, 0.24)),
                ((0.0, 0.0, 0.24), (0.0, -0.24, 0.15)),
            ],
            material=mat_fur,
            swing_axis="X",
            swing_amp=0.12,
        )
    )

    # 4. head_horn: Qilin / Qinglong branched antlers & dragon snout
    parts.append(
        build_rigged_organic_part(
            "head_horn",
            nodes_xyz_r=[
                (0.0, 0.02, 0.14, 0.16),
                (0.0, -0.16, 0.12, 0.11),
                (0.0, 0.04, 0.28, 0.14),
                (-0.12, -0.02, 0.30, 0.062),
                (-0.20, 0.10, 0.44, 0.040),
                (-0.24, 0.24, 0.60, 0.014),
                (-0.28, 0.08, 0.52, 0.014),  # antler tine L
                (0.12, -0.02, 0.30, 0.062),
                (0.20, 0.10, 0.44, 0.040),
                (0.24, 0.24, 0.60, 0.014),
                (0.28, 0.08, 0.52, 0.014),   # antler tine R
            ],
            edges=[
                (0, 1), (0, 2),
                (2, 3), (3, 4), (4, 5), (4, 6),
                (2, 7), (7, 8), (8, 9), (8, 10),
            ],
            bone_chain=[
                ((0.0, 0.02, 0.04), (0.0, 0.02, 0.28)),
                ((0.0, 0.02, 0.28), (0.0, 0.16, 0.52)),
            ],
            material=mat_scales,
            swing_axis="X",
            swing_amp=0.10,
        )
    )

    # 5. head_visor: Jade Daoist construct helm & swept Guan crest
    parts.append(
        build_rigged_organic_part(
            "head_visor",
            nodes_xyz_r=[
                (0.0, 0.02, 0.12, 0.15),
                (0.0, -0.13, 0.17, 0.13),
                (0.0, 0.04, 0.28, 0.16),
                (0.0, 0.17, 0.46, 0.045),
                (-0.15, 0.02, 0.19, 0.06),
                (0.15, 0.02, 0.19, 0.06),
            ],
            edges=[(0, 1), (0, 2), (1, 2), (2, 3), (0, 4), (0, 5)],
            bone_chain=[
                ((0.0, 0.02, 0.04), (0.0, 0.02, 0.26)),
                ((0.0, 0.02, 0.26), (0.0, 0.14, 0.42)),
            ],
            material=mat_jade_armor,
            swing_axis="X",
            swing_amp=0.08,
        )
    )

    # 6. tail_spike: Multi-spined Qinglong / Qilin dragon tail
    parts.append(
        build_rigged_organic_part(
            "tail_spike",
            nodes_xyz_r=[
                (0.0, 0.0, 0.0, 0.12),
                (0.0, 0.22, 0.03, 0.092),
                (0.0, 0.44, 0.10, 0.068),
                (0.0, 0.64, 0.22, 0.050),
                (0.0, 0.80, 0.38, 0.014),
                (0.0, 0.24, 0.16, 0.018),  # dorsal spine 1
                (0.0, 0.48, 0.24, 0.016),  # dorsal spine 2
            ],
            edges=[(0, 1), (1, 2), (2, 3), (3, 4), (1, 5), (2, 6)],
            bone_chain=[
                ((0.0, 0.0, 0.0), (0.0, 0.38, 0.08)),
                ((0.0, 0.38, 0.08), (0.0, 0.80, 0.38)),
            ],
            material=mat_scales,
            swing_axis="Z",
            swing_amp=0.35,
        )
    )

    # 7. wing_bat: Celestial Phoenix / Spirit wings
    parts.append(build_rigged_celestial_wings(mat_jade_armor, swing_axis="Z", swing_amp=0.28))

    bpy.ops.object.select_all(action="DESELECT")
    for mesh_obj, arm_obj in parts:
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
    )
    print(f"[blender_rig_and_export] Exported {len(parts)} mythic rigged parts to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
