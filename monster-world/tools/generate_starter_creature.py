"""Generate an original, rigged MONSTER WORLD starter creature GLB.

Run with Blender 4.x:
  blender --background --python generate_starter_creature.py -- --output ../client/assets/models/starter-creature.glb

The script creates original low-poly geometry, a compact armature, and four
loopable/action clips. It does not use or extract assets from another game.
"""
import argparse
import math
import os
import sys

import bpy
from mathutils import Vector


def arguments():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="../client/assets/models/starter-creature.glb")
    parser.add_argument("--element", choices=("Fire", "Water", "Nature", "Earth", "Air", "Ice", "Shadow", "Light", "Electric", "Arcane"), default="Fire")
    return parser.parse_args(argv)


PALETTES = {
    "Fire": ("#D96532", "#F5B45E", "#8F3D2D"),
    "Water": ("#318BC4", "#9CE4EF", "#245A87"),
    "Nature": ("#4B9B4E", "#C3DC75", "#28633B"),
    "Earth": ("#9B7048", "#D9B77B", "#5F4935"),
    "Air": ("#A6D9D0", "#EDF8E9", "#659EAA"),
    "Ice": ("#80BEDB", "#E5F8FF", "#487EAE"),
    "Shadow": ("#634B85", "#A28AC1", "#302443"),
    "Light": ("#E2C36D", "#FFF2B6", "#A88B3F"),
    "Electric": ("#D7AD28", "#FFF08A", "#6A55B4"),
    "Arcane": ("#A34FB8", "#E4A2E8", "#58316F"),
}


def hex_color(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) / 255 for i in (0, 2, 4))


def material(name, color, metallic=0.0, roughness=0.72):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*hex_color(color), 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*hex_color(color), 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return mat


def ellipsoid(name, location, scale, mat, bone, armature, groups):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    group = obj.vertex_groups.new(name=bone)
    group.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    modifier = obj.modifiers.new("Creature skeleton", "ARMATURE")
    modifier.object = armature
    obj.parent = armature
    groups.append(obj)
    return obj


def cylinder_between(name, start, end, radius, mat, bone, armature, groups):
    start, end = Vector(start), Vector(end)
    direction = end - start
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=radius, depth=direction.length, location=(start + end) / 2)
    obj = bpy.context.object
    obj.name = name
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = direction.to_track_quat("Z", "Y")
    obj.data.materials.append(mat)
    bevel = obj.modifiers.new("Soft edges", "BEVEL")
    bevel.width = min(radius * 0.18, 0.045)
    bevel.segments = 2
    group = obj.vertex_groups.new(name=bone)
    group.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    modifier = obj.modifiers.new("Creature skeleton", "ARMATURE")
    modifier.object = armature
    obj.parent = armature
    groups.append(obj)
    return obj


def create_armature():
    data = bpy.data.armatures.new("MW Starter Creature Rig")
    rig = bpy.data.objects.new("MW Starter Creature", data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bones = {
        "root": ((0, 0, 0), (0, 0, 0.65), None),
        "body": ((0, 0, 0.65), (0, 0, 1.35), "root"),
        "head": ((0, -0.42, 1.2), (0, -0.92, 1.55), "body"),
        "tail": ((0, 0.52, 1.0), (0, 1.25, 0.95), "body"),
        "tail_tip": ((0, 1.25, 0.95), (0, 1.85, 0.85), "tail"),
        "wing.L": ((0.38, 0.12, 1.22), (1.0, 0.35, 1.55), "body"),
        "wing.R": ((-0.38, 0.12, 1.22), (-1.0, 0.35, 1.55), "body"),
        "leg.FL": ((0.38, -0.35, 0.78), (0.4, -0.35, 0.12), "body"),
        "leg.FR": ((-0.38, -0.35, 0.78), (-0.4, -0.35, 0.12), "body"),
        "leg.BL": ((0.38, 0.48, 0.78), (0.4, 0.48, 0.12), "body"),
        "leg.BR": ((-0.38, 0.48, 0.78), (-0.4, 0.48, 0.12), "body"),
    }
    for name, (head, tail, parent) in bones.items():
        bone = data.edit_bones.new(name)
        bone.head, bone.tail = head, tail
        if parent:
            bone.parent = data.edit_bones[parent]
            bone.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")
    rig.select_set(False)
    return rig


def add_action(rig, name, frames, rotations):
    bpy.context.view_layer.objects.active = rig
    rig.animation_data_create()
    action = bpy.data.actions.new(name)
    rig.animation_data.action = action
    for frame, pose in frames:
        for bone_name, euler in pose.items():
            bone = rig.pose.bones[bone_name]
            bone.rotation_mode = "XYZ"
            bone.rotation_euler = euler
            bone.keyframe_insert(data_path="rotation_euler", frame=frame, group=bone_name)
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, frames[0][0], action)
    rig.animation_data.action = None
    # Action.fcurves is not available on all Blender 4.x action types.
    # Use the default Bezier interpolation; the client controls looping.
    for bone in rig.pose.bones:
        bone.rotation_mode = "XYZ"
        bone.rotation_euler = (0, 0, 0)
    rotations.append(action)


def main():
    args = arguments()
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    body_color, belly_color, accent_color = PALETTES[args.element]
    body = material("MW Scales", body_color)
    belly = material("MW Warm Underside", belly_color)
    accent = material("MW Horns and Wing Membranes", accent_color)
    eye = material("MW Eyes", "#FFF9E8", roughness=0.28)
    pupil = material("MW Pupils", "#211B27", roughness=0.25)
    rig = create_armature()
    meshes = []
    ellipsoid("Torso", (0, 0.05, 1.0), (0.58, 0.82, 0.48), body, "body", rig, meshes)
    ellipsoid("Chest", (0, -0.47, 0.93), (0.43, 0.34, 0.38), belly, "body", rig, meshes)
    ellipsoid("Head", (0, -0.78, 1.48), (0.42, 0.46, 0.38), body, "head", rig, meshes)
    ellipsoid("Muzzle", (0, -1.12, 1.37), (0.27, 0.24, 0.19), belly, "head", rig, meshes)
    for side in (-1, 1):
        ellipsoid("Eye", (side * 0.29, -1.02, 1.57), (0.09, 0.075, 0.105), eye, "head", rig, meshes)
        ellipsoid("Pupil", (side * 0.31, -1.078, 1.57), (0.04, 0.035, 0.065), pupil, "head", rig, meshes)
        cylinder_between("Horn", (side * 0.24, -0.65, 1.72), (side * 0.34, -0.61, 2.02), 0.095, accent, "head", rig, meshes)
        ellipsoid("Wing", (side * 0.72, 0.17, 1.36), (0.52, 0.17, 0.38), accent, "wing.L" if side > 0 else "wing.R", rig, meshes)
        for y, label in ((-0.35, "F"), (0.48, "B")):
            bone = "leg.%s%s" % (label, "L" if side > 0 else "R")
            cylinder_between("Leg", (side * 0.38, y, 0.88), (side * 0.4, y, 0.16), 0.105, body, bone, rig, meshes)
            ellipsoid("Foot", (side * 0.4, y - 0.08, 0.12), (0.16, 0.22, 0.1), accent, bone, rig, meshes)
    cylinder_between("Tail", (0, 0.55, 0.98), (0, 1.38, 0.9), 0.16, body, "tail", rig, meshes)
    ellipsoid("Tail Tip", (0, 1.55, 0.87), (0.24, 0.28, 0.2), accent, "tail_tip", rig, meshes)

    actions = []
    add_action(rig, "MW_Idle", [
        (1, {"body": (0, 0, 0), "head": (0, 0, 0), "wing.L": (0, 0, -0.08), "wing.R": (0, 0, 0.08), "tail": (0, 0, 0)}),
        (16, {"body": (0.025, 0, 0), "head": (-0.035, 0.04, 0), "wing.L": (0.08, 0, -0.22), "wing.R": (-0.08, 0, 0.22), "tail": (0, 0.08, 0)}),
        (31, {"body": (0, 0, 0), "head": (0, 0, 0), "wing.L": (0, 0, -0.08), "wing.R": (0, 0, 0.08), "tail": (0, 0, 0)}),
    ], actions)
    add_action(rig, "MW_Walk", [
        (1, {"leg.FL": (0.35, 0, 0), "leg.FR": (-0.35, 0, 0), "leg.BL": (-0.35, 0, 0), "leg.BR": (0.35, 0, 0), "body": (0.04, 0, 0)}),
        (7, {"leg.FL": (-0.35, 0, 0), "leg.FR": (0.35, 0, 0), "leg.BL": (0.35, 0, 0), "leg.BR": (-0.35, 0, 0), "body": (-0.04, 0, 0)}),
        (13, {"leg.FL": (0.35, 0, 0), "leg.FR": (-0.35, 0, 0), "leg.BL": (-0.35, 0, 0), "leg.BR": (0.35, 0, 0), "body": (0.04, 0, 0)}),
    ], actions)
    add_action(rig, "MW_Attack", [
        (1, {"body": (0, 0, 0), "head": (0, 0, 0)}),
        (5, {"body": (-0.18, 0, 0), "head": (0.24, 0, 0), "tail": (0, -0.25, 0)}),
        (9, {"body": (0.22, 0, 0), "head": (-0.28, 0, 0), "wing.L": (0.2, 0, -0.35), "wing.R": (-0.2, 0, 0.35)}),
        (14, {"body": (0, 0, 0), "head": (0, 0, 0), "tail": (0, 0, 0)}),
    ], actions)
    add_action(rig, "MW_Hatch", [
        (1, {"body": (0, 0, 0), "head": (0, 0, 0)}),
        (8, {"body": (-0.12, 0, 0), "head": (-0.12, 0, 0)}),
        (15, {"body": (0.16, 0, 0), "head": (0.16, 0, 0), "wing.L": (0.18, 0, -0.3), "wing.R": (-0.18, 0, 0.3)}),
        (24, {"body": (0, 0, 0), "head": (0, 0, 0)}),
    ], actions)

    output = os.path.abspath(args.output)
    os.makedirs(os.path.dirname(output), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(
        filepath=output,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_nla_strips=True,
        export_skins=True,
        export_morph=False,
        export_apply=True,
    )
    if not os.path.isfile(output) or os.path.getsize(output) < 4096:
        raise RuntimeError("GLB export did not produce a valid-sized file")
    print("Exported original MONSTER WORLD creature:", output, os.path.getsize(output), "bytes")


if __name__ == "__main__":
    main()
