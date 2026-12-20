"""
Blender Python script to generate organic, UV-mapped, PBR-textured
Wuxia/Fantasy creature body parts and export them to public/models/creature_parts.glb.

Run via:
    npm run blender:gen
or:
    blender --background --python scripts/generate_creature_parts.py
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
    for block in list(bpy.data.meshes):
        if block.users == 0:
            bpy.data.meshes.remove(block)
    for block in list(bpy.data.materials):
        if block.users == 0:
            bpy.data.materials.remove(block)
    for block in list(bpy.data.images):
        if block.users == 0:
            bpy.data.images.remove(block)


def create_pbr_material(name: str, image_filename: str, roughness: float = 0.55, bump_strength: float = 0.28) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    output = nodes.new(type="ShaderNodeOutputMaterial")
    output.location = (400, 0)

    bsdf = nodes.new(type="ShaderNodeBsdfPrincipled")
    bsdf.location = (100, 0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = 0.08
    links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])

    tex_coord = nodes.new(type="ShaderNodeTexCoord")
    tex_coord.location = (-600, 0)

    mapping = nodes.new(type="ShaderNodeMapping")
    mapping.location = (-420, 0)
    mapping.inputs["Scale"].default_value = (1.4, 1.4, 1.4)
    links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

    img_path = os.path.join(TEXTURES_DIR, image_filename)
    tex_node = nodes.new(type="ShaderNodeTexImage")
    tex_node.location = (-180, 100)
    tex_node.projection = "FLAT"
    if os.path.exists(img_path):
        tex_node.image = bpy.data.images.load(img_path, check_existing=True)
    else:
        print(f"[warn] Texture not found: {img_path}")

    links.new(mapping.outputs["Vector"], tex_node.inputs["Vector"])
    links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

    bump = nodes.new(type="ShaderNodeBump")
    bump.location = (-60, -160)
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


def create_organic_limb(
    name: str,
    nodes_xyz_r: list[tuple[float, float, float, float]],
    edges: list[tuple[int, int]],
    material: bpy.types.Material,
    subsurf_levels: int = 2,
    root_index: int = 0,
) -> bpy.types.Object:
    """Builds an organic mesh from a skeleton graph using Skin + Subsurf + Smart UV Project."""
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

    # Smooth shading & UV unwrap
    for poly in obj.data.polygons:
        poly.use_smooth = True
    smart_uv_project(obj)

    obj.data.materials.append(material)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return obj


def build_head_horn(mat: bpy.types.Material) -> bpy.types.Object:
    """Organic horned oni/dragon head with snout and swept-back dual horns."""
    nodes = [
        (0.0, 0.02, 0.14, 0.16),   # 0: skull center (root)
        (0.0, -0.14, 0.12, 0.11),  # 1: snout
        (0.0, 0.04, 0.28, 0.14),   # 2: upper cranium
        (-0.12, -0.02, 0.29, 0.065),  # 3: left horn base
        (-0.19, 0.09, 0.42, 0.042),   # 4: left horn mid
        (-0.22, 0.22, 0.55, 0.015),   # 5: left horn tip
        (0.12, -0.02, 0.29, 0.065),   # 6: right horn base
        (0.19, 0.09, 0.42, 0.042),    # 7: right horn mid
        (0.22, 0.22, 0.55, 0.015),    # 8: right horn tip
    ]
    edges = [
        (0, 1),
        (0, 2),
        (2, 3),
        (3, 4),
        (4, 5),
        (2, 6),
        (6, 7),
        (7, 8),
    ]
    return create_organic_limb("head_horn", nodes, edges, mat, subsurf_levels=2, root_index=0)


def build_head_visor(mat: bpy.types.Material) -> bpy.types.Object:
    """Sleek chitin spirit-construct helm with brow visor and swept crest."""
    nodes = [
        (0.0, 0.02, 0.12, 0.15),   # 0: neck/jaw base
        (0.0, -0.13, 0.17, 0.13),  # 1: front visor ridge
        (0.0, 0.04, 0.28, 0.16),   # 2: crown
        (0.0, 0.16, 0.42, 0.05),   # 3: swept crest tip
        (-0.15, 0.02, 0.19, 0.06), # 4: left cheek fin
        (0.15, 0.02, 0.19, 0.06),  # 5: right cheek fin
    ]
    edges = [
        (0, 1),
        (0, 2),
        (1, 2),
        (2, 3),
        (0, 4),
        (0, 5),
    ]
    return create_organic_limb("head_visor", nodes, edges, mat, subsurf_levels=2, root_index=0)


def build_head_beast(mat: bpy.types.Material) -> bpy.types.Object:
    """Snarling Spirit Wolf / Chimera head with elongated snout and pointed ears."""
    nodes = [
        (0.0, 0.05, 0.15, 0.16),   # 0: skull
        (0.0, -0.12, 0.15, 0.11),  # 1: mid snout
        (0.0, -0.28, 0.14, 0.065), # 2: nose tip
        (0.0, -0.14, 0.05, 0.06),  # 3: lower jaw
        (-0.11, 0.07, 0.28, 0.06), # 4: left ear base
        (-0.15, 0.14, 0.42, 0.015),# 5: left ear tip
        (0.11, 0.07, 0.28, 0.06),  # 6: right ear base
        (0.15, 0.14, 0.42, 0.015), # 7: right ear tip
    ]
    edges = [
        (0, 1),
        (1, 2),
        (0, 3),
        (0, 4),
        (4, 5),
        (0, 6),
        (6, 7),
    ]
    return create_organic_limb("head_beast", nodes, edges, mat, subsurf_levels=2, root_index=0)


def build_torso_heavy(mat: bpy.types.Material) -> bpy.types.Object:
    """Broad armored Wuxia guardian torso with massive shoulders."""
    nodes = [
        (0.0, 0.0, 0.10, 0.22),    # 0: pelvis/waist
        (0.0, 0.0, 0.42, 0.27),    # 1: mid ribcage
        (0.0, -0.02, 0.72, 0.30),  # 2: upper chest
        (0.0, 0.02, 0.88, 0.16),   # 3: neck collar
        (-0.34, 0.0, 0.72, 0.18),  # 4: left pauldron shoulder
        (0.34, 0.0, 0.72, 0.18),   # 5: right pauldron shoulder
    ]
    edges = [
        (0, 1),
        (1, 2),
        (2, 3),
        (2, 4),
        (2, 5),
    ]
    return create_organic_limb("torso_heavy", nodes, edges, mat, subsurf_levels=2, root_index=0)


def build_torso_slim(mat: bpy.types.Material) -> bpy.types.Object:
    """Agile cultivator / spirit torso with tapered waist and sleek shoulders."""
    nodes = [
        (0.0, 0.0, 0.08, 0.18),    # 0: hips
        (0.0, 0.0, 0.38, 0.14),    # 1: narrow waist
        (0.0, -0.01, 0.68, 0.20),  # 2: chest
        (0.0, 0.01, 0.86, 0.11),   # 3: neck
        (-0.24, 0.0, 0.70, 0.10),  # 4: left shoulder
        (0.24, 0.0, 0.70, 0.10),   # 5: right shoulder
    ]
    edges = [
        (0, 1),
        (1, 2),
        (2, 3),
        (2, 4),
        (2, 5),
    ]
    return create_organic_limb("torso_slim", nodes, edges, mat, subsurf_levels=2, root_index=0)


def build_tail_spike(mat: bpy.types.Material) -> bpy.types.Object:
    """Curved organic spiked tail extending backward (+Y in Blender = -Z in glTF)."""
    nodes = [
        (0.0, 0.0, 0.0, 0.11),     # 0: tail base
        (0.0, 0.22, 0.02, 0.085),  # 1: mid-base
        (0.0, 0.44, 0.09, 0.06),   # 2: curve up
        (0.0, 0.62, 0.21, 0.045),  # 3: stinger collar
        (0.0, 0.76, 0.34, 0.012),  # 4: sharp spike tip
    ]
    edges = [
        (0, 1),
        (1, 2),
        (2, 3),
        (3, 4),
    ]
    return create_organic_limb("tail_spike", nodes, edges, mat, subsurf_levels=2, root_index=0)


def build_wing_bat(mat: bpy.types.Material) -> bpy.types.Object:
    """Dual swept-back bat/spirit wings with organic bone spars and sculpted membrane."""
    bm = bmesh.new()
    for side in (-1, 1):
        v_root = bm.verts.new((side * 0.06, 0.05, 0.12))
        v_elbow = bm.verts.new((side * 0.34, 0.16, 0.26))
        v_tip = bm.verts.new((side * 0.76, 0.28, 0.38))
        v_mid_edge = bm.verts.new((side * 0.48, 0.18, 0.04))
        v_inner_edge = bm.verts.new((side * 0.20, 0.08, -0.06))

        bm.faces.new((v_root, v_elbow, v_mid_edge, v_inner_edge))
        bm.faces.new((v_elbow, v_tip, v_mid_edge))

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
    solid.thickness = 0.032
    solid.offset = 0.0

    sub = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    sub.levels = 2
    sub.render_levels = 2

    bpy.ops.object.modifier_apply(modifier=solid.name)
    bpy.ops.object.modifier_apply(modifier=sub.name)

    for poly in obj.data.polygons:
        poly.use_smooth = True
    smart_uv_project(obj)

    obj.data.materials.append(mat)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return obj


def main():
    clear_scene()

    mat_scales = create_pbr_material("Mat_SpiritScales", "skin_scales.png", roughness=0.52, bump_strength=0.30)
    mat_chitin = create_pbr_material("Mat_SpiritChitin", "skin_chitin.png", roughness=0.38, bump_strength=0.35)

    objects = [
        build_head_horn(mat_scales),
        build_head_visor(mat_chitin),
        build_head_beast(mat_scales),
        build_torso_heavy(mat_chitin),
        build_torso_slim(mat_scales),
        build_tail_spike(mat_scales),
        build_wing_bat(mat_chitin),
    ]

    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)

    os.makedirs(OUTPUT_DIR, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUTPUT_PATH,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    print(f"[generate_creature_parts] Exported {len(objects)} organic textured parts to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
