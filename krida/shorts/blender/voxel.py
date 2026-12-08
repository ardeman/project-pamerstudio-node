# Voxel kit for Krida's shorts: cube meshes from a voxel map, flat materials,
# and a rigged character built from rigid parts (no skinning, so the blocks
# never bend), with swappable face features for expressions.
# Imported by the scene scripts in this folder; run inside Blender.

import bmesh
import bpy
from mathutils import Matrix, Vector

V = 0.05  # one voxel, in metres

_materials = {}


def material(hex_color, rough=0.75):
    key = (hex_color, rough)
    if key in _materials:
        return _materials[key]
    m = bpy.data.materials.new(f"vox {hex_color}")
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")

    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = (int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5))
    bsdf.inputs["Base Color"].default_value = (lin(r), lin(g), lin(b), 1)
    bsdf.inputs["Roughness"].default_value = rough
    _materials[key] = m
    return m


# Outward quads per face direction: (neighbour offset, corner offsets).
_FACES = [
    ((1, 0, 0), [(1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)]),
    ((-1, 0, 0), [(0, 0, 0), (0, 0, 1), (0, 1, 1), (0, 1, 0)]),
    ((0, 1, 0), [(0, 1, 0), (0, 1, 1), (1, 1, 1), (1, 1, 0)]),
    ((0, -1, 0), [(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)]),
    ((0, 0, 1), [(0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)]),
    ((0, 0, -1), [(0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0)]),
]


def box(vox, x0, x1, y0, y1, z0, z1, color):
    for x in range(x0, x1):
        for y in range(y0, y1):
            for z in range(z0, z1):
                vox[(x, y, z)] = color


def mesh(name, vox, pivot=(0, 0, 0), collection=None):
    """One object from {(x, y, z): '#rrggbb'}; its origin sits at `pivot` (voxel units)."""
    colors = sorted(set(vox.values()))
    index = {c: i for i, c in enumerate(colors)}
    bm = bmesh.new()
    verts = {}

    def vert(p):
        if p not in verts:
            verts[p] = bm.verts.new(((p[0] - pivot[0]) * V, (p[1] - pivot[1]) * V, (p[2] - pivot[2]) * V))
        return verts[p]

    for (x, y, z), color in vox.items():
        for (dx, dy, dz), corners in _FACES:
            if (x + dx, y + dy, z + dz) in vox:
                continue
            f = bm.faces.new([vert((x + a, y + b, z + c)) for a, b, c in corners])
            f.material_index = index[color]
    data = bpy.data.meshes.new(name)
    bm.to_mesh(data)
    bm.free()
    obj = bpy.data.objects.new(name, data)
    for c in colors:
        data.materials.append(material(c))
    (collection or bpy.context.scene.collection).objects.link(obj)
    obj.location = (pivot[0] * V, pivot[1] * V, pivot[2] * V)
    # Soft block edges catch the light without losing the voxel look.
    bevel = obj.modifiers.new("edge", "BEVEL")
    bevel.width = V * 0.14
    bevel.segments = 2
    bevel.limit_method = "ANGLE"
    return obj


# ---- Character ----------------------------------------------------------
# Krida's chibi proportions: a big head (almost half the height), short body
# and legs. Local voxel space: x across (character's left is +x), y depth (face
# looks toward -y), z up, feet on z = 0. 26 voxels = 1.3 m tall.
# Bone axes: on upright bones (hips, chest, head) X bends forward (+) or back
# (-), Y turns, Z leans sideways; on hanging limbs X swings forward (-) or
# back (+), Z raises sideways.

SKIN = "#E9B48C"
DARK = "#2B2430"
WHITE = "#FFFFFF"

BONES = {
    # name: (head, tail, parent) in voxel units
    "root": ((0, 0, 0), (0, 0, 3), None),
    "hips": ((0, 0, 5), (0, 0, 7), "root"),
    "chest": ((0, 0, 7), (0, 0, 14), "hips"),
    "head": ((0, 0, 14), (0, 0, 26), "chest"),
    "upperarm.L": ((5.5, -0.5, 13.5), (5.5, -0.5, 11), "chest"),
    "forearm.L": ((5.5, -0.5, 11), (5.5, -0.5, 7), "upperarm.L"),
    "upperarm.R": ((-5.5, -0.5, 13.5), (-5.5, -0.5, 11), "chest"),
    "forearm.R": ((-5.5, -0.5, 11), (-5.5, -0.5, 7), "upperarm.R"),
    "thigh.L": ((2, 0, 5), (2, 0, 3), "hips"),
    "shin.L": ((2, 0, 3), (2, 0, 0), "thigh.L"),
    "thigh.R": ((-2, 0, 5), (-2, 0, 3), "hips"),
    "shin.R": ((-2, 0, 3), (-2, 0, 0), "thigh.R"),
}

# Face features on the face plane (y = -6) as (x, z, colour) pixels.
_EYE_L, _EYE_R = (-4, -3), (2, 3)


def _eyes_open():
    px = []
    for x0, x1 in (_EYE_L, _EYE_R):
        for x in (x0, x1):
            for z in (18, 19, 20):
                px.append((x, z, WHITE if (x == x0 and z == 20) else DARK))
    return px


FEATURES = {
    "eyes_open": _eyes_open(),
    "eyes_happy": [(-5, 19, DARK), (-4, 20, DARK), (-3, 20, DARK), (-2, 19, DARK), (1, 19, DARK), (2, 20, DARK), (3, 20, DARK), (4, 19, DARK)],
    "eyes_shut": [(x, 19, DARK) for x in (-5, -4, -3, -2, 1, 2, 3, 4)],
    "brows_smirk": [(-5, 22, DARK), (-4, 22, DARK), (-3, 22, DARK), (2, 22, DARK), (3, 23, DARK), (4, 23, DARK)],
    "brows_sad": [(-5, 22, DARK), (-4, 23, DARK), (-3, 23, DARK), (2, 23, DARK), (3, 23, DARK), (4, 22, DARK)],
    "mouth_flat": [(-1, 16, DARK), (0, 16, DARK)],
    "mouth_smirk": [(-2, 16, DARK), (-1, 16, DARK), (0, 16, DARK), (1, 17, DARK)],
    "mouth_happy": [(-2, 17, DARK), (-1, 16, DARK), (0, 16, DARK), (1, 17, DARK), (-1, 15, "#C0485A"), (0, 15, "#C0485A")],
    "mouth_open": [(-1, 15, DARK), (0, 15, DARK), (-2, 16, DARK), (1, 16, DARK), (-1, 16, "#C0485A"), (0, 16, "#C0485A"), (-1, 17, DARK), (0, 17, DARK)],
    "mouth_sad": [(-2, 15, DARK), (-1, 16, DARK), (0, 16, DARK), (1, 15, DARK)],
}
EXPRESSIONS = {
    "neutral": ["eyes_open", "mouth_flat"],
    "smirk": ["eyes_open", "brows_smirk", "mouth_smirk"],
    "happy": ["eyes_happy", "mouth_happy"],
    "laugh": ["eyes_shut", "mouth_open"],
    "shout": ["eyes_open", "brows_smirk", "mouth_open"],
    "sad": ["eyes_open", "brows_sad", "mouth_sad"],
}

# Fringe: how low each column of the bangs comes (x from -6 to 5).
_FRINGE = [23, 22, 23, 24, 23, 22, 23, 24, 23, 22, 23, 24]


def character(name, shirt, pants, hair, shoes="#3A3340", streak=None, long_hair=False):
    """Builds a rigged voxel person; returns (armature, feature objects by name)."""
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)

    data = bpy.data.armatures.new(f"{name} rig")
    rig = bpy.data.objects.new(f"{name} rig", data)
    col.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for bone, (h, t, parent) in BONES.items():
        eb = data.edit_bones.new(bone)
        eb.head = Vector(h) * V
        eb.tail = Vector(t) * V
        if parent:
            eb.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"

    parts = {}

    def part(key, vox, bone, pivot):
        parts[key] = (mesh(f"{name} {key}", vox, pivot, col), bone)

    for side, x0 in (("L", 0), ("R", -4)):
        shin = {}
        box(shin, x0, x0 + 4, -2, 2, 0, 1, shoes)
        box(shin, x0, x0 + 4, -3, -2, 0, 1, shoes)
        box(shin, x0, x0 + 4, -2, 2, 1, 3, pants)
        part(f"shin.{side}", shin, f"shin.{side}", (x0 + 2, 0, 3))
        thigh = {}
        box(thigh, x0, x0 + 4, -2, 2, 3, 5, pants)
        part(f"thigh.{side}", thigh, f"thigh.{side}", (x0 + 2, 0, 5))

    hips = {}
    box(hips, -4, 4, -2, 2, 5, 7, pants)
    part("hips", hips, "hips", (0, 0, 5))
    chest = {}
    box(chest, -4, 4, -2, 2, 7, 14, shirt)
    part("chest", chest, "chest", (0, 0, 7))

    for side, x0 in (("L", 4), ("R", -7)):
        upper = {}
        box(upper, x0, x0 + 3, -2, 1, 12, 14, shirt)
        box(upper, x0, x0 + 3, -2, 1, 11, 12, SKIN)
        part(f"upperarm.{side}", upper, f"upperarm.{side}", (x0 + 1.5, -0.5, 13.5))
        fore = {}
        box(fore, x0, x0 + 3, -2, 1, 7, 11, SKIN)
        part(f"forearm.{side}", fore, f"forearm.{side}", (x0 + 1.5, -0.5, 11))

    head = {}
    box(head, -6, 6, -6, 5, 14, 26, SKIN)
    box(head, -7, 7, -7, 6, 24, 28, hair)  # crown
    box(head, -7, -6, -7, 6, 17, 24, hair)  # sides
    box(head, 6, 7, -7, 6, 17, 24, hair)
    box(head, -7, 7, 5, 6, 9 if long_hair else 15, 24, hair)  # back
    for i, low in enumerate(_FRINGE):
        box(head, i - 6, i - 5, -7, -6, low, 24, hair)
    if long_hair:
        # Long sides fall behind the arms (arms are y -2..0), so they never cross.
        box(head, -7, -6, 2, 6, 9, 17, hair)
        box(head, 6, 7, 2, 6, 9, 17, hair)
    if streak:
        box(head, -7, -5, -8, -6, 19, 27, streak)  # a lock beside the left eye
    head[(-5, -7, 17)] = "#F1A39A"
    head[(4, -7, 17)] = "#F1A39A"
    part("head", head, "head", (0, 0, 14))

    features = {}
    for key, pixels in FEATURES.items():
        vox = {(x, -7, z): c for x, z, c in pixels}
        obj = mesh(f"{name} {key}", vox, (0, -6, 14), col)
        obj.modifiers.clear()
        obj.scale = (1, 0.18, 1)
        features[key] = obj
        parts[key] = (obj, "head")

    bpy.context.view_layer.update()
    for key, (obj, bone) in parts.items():
        world = obj.matrix_world.copy()
        obj.parent = rig
        obj.parent_type = "BONE"
        obj.parent_bone = bone
        bpy.context.view_layer.update()
        obj.matrix_world = world
    return rig, features


def expression(features, which, frame):
    """Shows only `which` expression's features from `frame` on (constant keys)."""
    show = set(EXPRESSIONS[which])
    for key, obj in features.items():
        hidden = key not in show
        obj.hide_render = hidden
        obj.hide_viewport = hidden
        obj.keyframe_insert("hide_render", frame=frame)
        obj.keyframe_insert("hide_viewport", frame=frame)


def pose(rig, frame, **bones):
    """Keys bone rotations in degrees: pose(rig, 12, head=(10, 0, 0)); 'lift' moves root up (voxels)."""
    import math

    for bone, value in bones.items():
        if bone == "lift":
            pb = rig.pose.bones["root"]
            pb.location = (0, value * V, 0)  # root's local y points up
            pb.keyframe_insert("location", frame=frame)
            continue
        pb = rig.pose.bones[bone]
        pb.rotation_euler = tuple(math.radians(a) for a in value)
        pb.keyframe_insert("rotation_euler", frame=frame)
