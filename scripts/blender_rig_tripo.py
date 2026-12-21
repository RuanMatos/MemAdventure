"""Rig the two supplied Tripo characters and export in-place locomotion clips.
Run with Blender: --background --python scripts/blender_rig_tripo.py
"""
import bpy
import math
from pathlib import Path
from mathutils import Matrix, Quaternion, Vector

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "godot" / "assets" / "tripo"
OUTPUT = ASSETS / "rigged"
OUTPUT.mkdir(parents=True, exist_ok=True)
SCALE = 1.75


def rig_character(name, center_x, female):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ASSETS / (name + ".glb")))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    assert len(meshes) == 1, "Expected the original single-mesh Tripo export"
    mesh = meshes[0]
    world = mesh.matrix_world.copy()
    # Bake the imported transform and establish a ground-level origin.
    transform = Matrix.Scale(SCALE, 4) @ Matrix.Translation(Vector((-center_x, -0.05, 0.502))) @ world
    mesh.data = mesh.data.copy()
    mesh.data.transform(transform)
    mesh.parent = None
    mesh.matrix_world = Matrix.Identity(4)
    for obj in list(bpy.context.scene.objects):
        if obj != mesh:
            bpy.data.objects.remove(obj, do_unlink=True)

    def point(px, py, depth):
        return Vector((( (px - 256) / 409.6 - center_x) * SCALE,
                       (depth - 0.05) * SCALE,
                       ((256 - py) / 409.6 + 0.502) * SCALE))

    # Front-view landmarks measured on the imported models.
    cx = 280 if female else 291
    shoulder_l, shoulder_r = (319, 247) if female else (334, 250)
    wrist_l, wrist_r = (362, 207) if female else (365, 216)
    bones = {}
    def add(n, a, b, parent=None):
        bones[n] = (point(*a), point(*b), parent)
    add("Hips", (cx, 239, .05), (cx, 211, .05))
    add("Spine", (cx, 211, .05), (cx, 174, .05), "Hips")
    add("Chest", (cx, 174, .05), (cx, 135, .05), "Spine")
    add("Neck", (cx, 135, .05), (cx, 115, .05), "Chest")
    add("Head", (cx, 115, .05), (cx, 56, .05), "Neck")
    for side, sx, ex, wx in [
        (".L", shoulder_l, 349 if not female else 346, wrist_l),
        (".R", shoulder_r, 232 if not female else 222, wrist_r),
    ]:
        add("Clavicle" + side, (cx, 143, .05), (sx, 143, .05), "Chest")
        add("UpperArm" + side, (sx, 143, .05), (ex, 204, .035), "Clavicle" + side)
        add("Forearm" + side, (ex, 204, .035), (wx, 256, -.005), "UpperArm" + side)
        add("Hand" + side, (wx, 256, -.005), (wx, 284, -.01), "Forearm" + side)
    for side, hx, kx, ax in [
        (".L", cx + 18, 295 if female else 329, 295 if female else 339),
        (".R", cx - 18, 266 if female else 252, 267 if female else 247),
    ]:
        add("Thigh" + side, (hx, 240, .05), (kx, 375, .045), "Hips")
        add("Shin" + side, (kx, 375, .045), (ax, 439, .06), "Thigh" + side)
        add("Foot" + side, (ax, 439, .06), (ax, 458, -.035), "Shin" + side)

    arm_data = bpy.data.armatures.new("WuxiaRig")
    rig = bpy.data.objects.new("WuxiaRig", arm_data)
    bpy.context.collection.objects.link(rig)
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for n, (a, b, parent) in bones.items():
        bone = arm_data.edit_bones.new(n)
        bone.head, bone.tail = a, b
        if parent:
            bone.parent = arm_data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")

    # Distance to shortened bone segments gives smooth weights at joints.
    # Limit to four influences for glTF and keep distant geometry rigid.
    groups = {n: mesh.vertex_groups.new(name=n) for n in bones}
    segments = []
    for n, (a, b, _) in bones.items():
        d = b - a
        segments.append((n, a, d, d.length_squared))
    for v in mesh.data.vertices:
        p = v.co
        px = ((p.x / SCALE + center_x) * 409.6 + 256)
        py = 256 - (p.z / SCALE - .502) * 409.6
        # The long blade is part of the hand-held geometry.
        if px < 199 and py > 270:
            groups["Hand.R"].add([v.index], 1.0, "REPLACE")
            continue
        scores = []
        for n, a, d, length2 in segments:
            t = max(.12, min(.88, (p - a).dot(d) / length2))
            dist2 = (p - (a + d * t)).length_squared
            # Keep opposite limbs and the torso from influencing one another.
            if n.startswith(("Thigh", "Shin", "Foot")) and py < 227:
                dist2 += .12
            if n.startswith(("UpperArm", "Forearm", "Hand")) and py > 300:
                dist2 += .12
            if n.startswith(("Hips", "Spine", "Chest", "Neck", "Head")) and py > 300:
                dist2 += .035
            score = 1.0 / (dist2 + .0009) ** 2.5
            scores.append((score, n))
        top = sorted(scores, reverse=True)[:4]
        total = sum(s for s, _ in top)
        for score, n in top:
            groups[n].add([v.index], score / total, "REPLACE")
    mesh.parent = rig
    modifier = mesh.modifiers.new("WuxiaSkin", "ARMATURE")
    modifier.object = rig
    modifier.use_deform_preserve_volume = True
    rig.animation_data_create()

    def rotate(n, axis, angle):
        bone = rig.pose.bones[n]
        local_axis = arm_data.bones[n].matrix_local.to_3x3().inverted() @ Vector(axis)
        bone.rotation_mode = "QUATERNION"
        bone.rotation_quaternion = Quaternion(local_axis.normalized(), angle)

    for clip, frames, amplitude in [("Idle", 72, 0), ("Walk", 40, .36), ("Run", 28, .65)]:
        action = bpy.data.actions.new(clip)
        rig.animation_data.action = action
        for frame in range(1, frames + 2):
            phase = 2 * math.pi * (frame - 1) / frames
            swing = math.sin(phase) * amplitude
            for n in bones:
                rig.pose.bones[n].rotation_quaternion = Quaternion()
                rig.pose.bones[n].location = (0, 0, 0)
            rotate("Spine", (0, 1, 0), .018 * math.sin(phase) if clip == "Idle" else .035 * math.sin(phase))
            rotate("Chest", (1, 0, 0), .025 * math.sin(phase) + (0.08 if clip == "Run" else 0))
            rotate("Head", (0, 0, 1), .04 * math.sin(phase))
            for side, sign in [(".L", 1), (".R", -1)]:
                rotate("Thigh" + side, (1, 0, 0), sign * swing)
                bend = max(0, sign * math.cos(phase)) * amplitude * .85
                rotate("Shin" + side, (1, 0, 0), -bend)
                rotate("Foot" + side, (1, 0, 0), bend * .45)
                rotate("UpperArm" + side, (1, 0, 0), -sign * swing * .45)
                rotate("Forearm" + side, (1, 0, 0), -.10 if clip != "Idle" else 0)
            for n in bones:
                rig.pose.bones[n].keyframe_insert(data_path="rotation_quaternion", frame=frame, group=n)
        action.frame_range = (1, frames + 1)
        track = rig.animation_data.nla_tracks.new()
        track.name = clip
        track.strips.new(clip, 1, action)
        rig.animation_data.action = None
    bpy.context.scene.frame_set(1)
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    mesh.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT / (name + "_rigged.glb")),
                              export_format="GLB", use_selection=True,
                              export_animations=True, export_animation_mode="NLA_TRACKS",
                              export_image_format="AUTO")


rig_character("wuxia_swordsman", .085, False)
rig_character("wuxia_swordswoman", .06, True)
