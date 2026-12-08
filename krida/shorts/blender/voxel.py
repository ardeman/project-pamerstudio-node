# Voxel kit for Krida's shorts. Shapes are described as smooth solids (rounded
# boxes, capsules, ellipsoids) in base units, then voxelised at RES voxels per
# unit, so the density can be raised without redrawing anything. A character
# is built from rigid parts on an armature (no skinning: the blocks never
# bend), with swappable face features and hand shapes.
# Imported by the scene scripts in this folder; run inside Blender.

import math

import bmesh
import bpy
from mathutils import Vector

U = 0.05  # one base unit, in metres (a character is 26 units tall)
RES = 4  # voxels per base unit
V = U / RES  # one voxel, in metres
FACE_RES = RES * 3  # face lines are finer, so their edges read as curves
SMOOTH = True  # melt the voxel steps into soft, toy-like surfaces

_materials = {}


def material(hex_color, rough=0.7):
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


def mesh(name, vox, pivot=(0, 0, 0), collection=None, res=RES, smooth=False):
    """One object from {(i, j, k): '#rrggbb'} voxel indices at `res` per unit; origin at `pivot` (base units).

    `smooth` remeshes the blocks into a soft surface (one colour per object).
    """
    colors = sorted(set(vox.values()))
    index = {c: n for n, c in enumerate(colors)}
    v = U / res
    px, py, pz = (p * res for p in pivot)
    bm = bmesh.new()
    verts = {}

    def vert(p):
        if p not in verts:
            verts[p] = bm.verts.new(((p[0] - px) * v, (p[1] - py) * v, (p[2] - pz) * v))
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
    obj.location = (pivot[0] * U, pivot[1] * U, pivot[2] * U)
    if smooth:
        remesh = obj.modifiers.new("remesh", "REMESH")
        remesh.mode = "VOXEL"
        remesh.voxel_size = v * 0.8
        remesh.use_smooth_shade = True
        soften = obj.modifiers.new("soften", "LAPLACIANSMOOTH")
        soften.iterations = 6
        soften.lambda_factor = 0.6
        soften.use_volume_preserve = True
    return obj


def solid(name, vox, pivot, collection):
    """A part as objects: one smooth object per colour, or one block object."""
    if not SMOOTH:
        return [mesh(name, vox, pivot, collection)]
    by_color = {}
    for key, c in vox.items():
        by_color.setdefault(c, {})[key] = c
    return [mesh(f"{name} {c}", part, pivot, collection, smooth=True) for c, part in by_color.items()]


def voxelize(color_at, lo, hi, res=RES):
    """Samples `color_at(x, y, z)` (base units; a colour or None) at every voxel centre in the box lo..hi."""
    vox = {}
    rng = [range(math.floor(a * res), math.ceil(b * res)) for a, b in zip(lo, hi)]
    for i in rng[0]:
        x = (i + 0.5) / res
        for j in rng[1]:
            y = (j + 0.5) / res
            for k in rng[2]:
                c = color_at(x, y, (k + 0.5) / res)
                if c:
                    vox[(i, j, k)] = c
    return vox


def slab(name, lo, hi, color):
    """A plain block (floor, table, wall) in base units, as one cube."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    data = bpy.data.meshes.new(name)
    bm.to_mesh(data)
    bm.free()
    obj = bpy.data.objects.new(name, data)
    data.materials.append(material(color))
    bpy.context.scene.collection.objects.link(obj)
    obj.location = tuple((a + b) / 2 * U for a, b in zip(lo, hi))
    obj.scale = tuple((b - a) * U for a, b in zip(lo, hi))
    return obj


# ---- Signed distances (negative inside), base units ----------------------


def rbox(p, lo, hi, r):
    d = [abs(p[i] - (lo[i] + hi[i]) / 2) - ((hi[i] - lo[i]) / 2 - r) for i in range(3)]
    outside = math.sqrt(sum(max(v, 0) ** 2 for v in d))
    return outside + min(max(d), 0) - r


def ellipsoid(p, c, radii):
    return math.sqrt(sum(((p[i] - c[i]) / radii[i]) ** 2 for i in range(3))) - 1


def capsule(p, a, b, r):
    ab = [b[i] - a[i] for i in range(3)]
    ap = [p[i] - a[i] for i in range(3)]
    t = max(0, min(1, sum(ap[i] * ab[i] for i in range(3)) / sum(v * v for v in ab)))
    return math.dist(p, [a[i] + ab[i] * t for i in range(3)]) - r


def segment2(x, z, a, b):
    """Distance from (x, z) to the segment a-b in the face plane."""
    ax, az = a
    bx, bz = b
    dx, dz = bx - ax, bz - az
    t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    return math.hypot(x - ax - dx * t, z - az - dz * t)


# ---- Character ------------------------------------------------------------
# Krida's chibi proportions: a big head (almost half the height), short body
# and legs. Base space: x across (character's left is +x), y depth (face looks
# toward -y), z up, feet on z = 0. 26 units = 1.3 m tall.
# Bone axes: on upright bones (root, hips, chest, head) X bends forward (+) or
# back (-), Y turns (+ to the character's left), Z leans sideways; on hanging
# limbs X swings forward (-) or back (+), and Z raises sideways: the left arm
# goes out with -Z, the right arm with +Z.

SKIN = "#E9B48C"
DARK = "#2B2430"
WHITE = "#FFFFFF"
BLUSH = "#F1A39A"
TONGUE = "#C0485A"

BONES = {
    # name: (head, tail, parent) in base units
    "root": ((0, 0, 0), (0, 0, 3), None),
    "hips": ((0, 0, 5), (0, 0, 7), "root"),
    "chest": ((0, 0, 7), (0, 0, 14), "hips"),
    "head": ((0, 0, 14), (0, 0, 26), "chest"),
    "upperarm.L": ((5.5, -0.5, 13.2), (5.5, -0.5, 11), "chest"),
    "forearm.L": ((5.5, -0.5, 11), (5.5, -0.5, 8.3), "upperarm.L"),
    "hand.L": ((5.5, -0.5, 8.3), (5.5, -0.5, 6), "forearm.L"),
    "upperarm.R": ((-5.5, -0.5, 13.2), (-5.5, -0.5, 11), "chest"),
    "forearm.R": ((-5.5, -0.5, 11), (-5.5, -0.5, 8.3), "upperarm.R"),
    "hand.R": ((-5.5, -0.5, 8.3), (-5.5, -0.5, 6), "forearm.R"),
    "thigh.L": ((2, 0, 5), (2, 0, 3), "hips"),
    "shin.L": ((2, 0, 3), (2, 0, 0), "thigh.L"),
    "thigh.R": ((-2, 0, 5), (-2, 0, 3), "hips"),
    "shin.R": ((-2, 0, 3), (-2, 0, 0), "thigh.R"),
}

HEAD_LO, HEAD_HI = (-6, -6, 14), (6, 5, 26)
FACE_Y = -6  # the face plane


def _head_sd(p):
    return rbox(p, HEAD_LO, HEAD_HI, 1.6)


# Face features as functions of (x, z) on the face plane: colour or None.
def _eye_open(x, z):
    for cx in (-3, 3):
        if ((x - cx) / 1.15) ** 2 + ((z - 19) / 1.55) ** 2 < 1:
            hx = cx - 0.4
            return WHITE if math.hypot(x - hx, z - 19.6) < 0.45 else DARK
    return None


def _arc(x, z, centres, r0, r1, above):
    for cx, cz in centres:
        d = math.hypot(x - cx, z - cz)
        if r0 < d < r1 and ((z > cz) if above else (z < cz)):
            return DARK
    return None


def _lines(x, z, segments, width):
    return DARK if any(segment2(x, z, a, b) < width for a, b in segments) else None


FEATURES = {
    "eyes_open": _eye_open,
    "eyes_happy": lambda x, z: _arc(x, z, [(-3, 18.6), (3, 18.6)], 0.8, 1.35, True),
    "eyes_shut": lambda x, z: _arc(x, z, [(-3, 19.8), (3, 19.8)], 0.8, 1.35, False),
    "brows_smirk": lambda x, z: _lines(x, z, [((-4.2, 21.8), (-1.9, 21.8)), ((1.9, 22.1), (4.2, 22.8))], 0.3),
    "brows_sad": lambda x, z: _lines(x, z, [((-4.2, 21.5), (-1.9, 22.3)), ((1.9, 22.3), (4.2, 21.5))], 0.3),
    "mouth_flat": lambda x, z: _lines(x, z, [((-0.8, 16.2), (0.8, 16.2))], 0.3),
    "mouth_smirk": lambda x, z: _lines(x, z, [((-1.3, 16.0), (0.6, 16.0)), ((0.6, 16.0), (1.4, 16.6))], 0.3),
    "mouth_happy": lambda x, z: (
        (TONGUE if z < 15.9 else DARK) if (x / 1.5) ** 2 + ((z - 16.9) / 1.4) ** 2 < 1 and z < 16.9 else None
    ),
    "mouth_open": lambda x, z: (
        (TONGUE if z < 15.6 else DARK) if (x / 0.95) ** 2 + ((z - 16.1) / 1.25) ** 2 < 1 else None
    ),
    "mouth_sad": lambda x, z: _arc(x, z, [(0, 15.2)], 0.85, 1.25, True),
    "blush": lambda x, z: BLUSH if any(((x - bx) / 1.0) ** 2 + ((z - 17) / 0.55) ** 2 < 1 for bx in (-4.4, 4.4)) else None,
}
EXPRESSIONS = {
    "neutral": ["eyes_open", "mouth_flat", "blush"],
    "smirk": ["eyes_open", "brows_smirk", "mouth_smirk", "blush"],
    "happy": ["eyes_happy", "mouth_happy", "blush"],
    "laugh": ["eyes_shut", "mouth_open", "blush"],
    "shout": ["eyes_open", "brows_smirk", "mouth_open", "blush"],
    "sad": ["eyes_open", "brows_sad", "mouth_sad", "blush"],
    "talk": ["eyes_open", "mouth_open", "blush"],
    "talk_sad": ["eyes_open", "brows_sad", "mouth_open", "blush"],
}

# Hair styles: how low the hair comes beside the face and at the back, and extras.
HAIR = {
    "long": dict(side=17, back=15, curtain=True),
    "short": dict(side=20, back=16.5),
    "spiky": dict(side=20.5, back=17, spikes=True),
    "buns": dict(side=18, back=16, buns=True),
}


def _fringe(x):
    # Wavy bangs: how low the hair comes on the forehead.
    return 22.4 + 0.75 * math.cos(x * 1.7)


def _head_color(style, hair, streak):
    s = HAIR[style]

    def color_at(x, y, z):
        p = (x, y, z)
        head = _head_sd(p)
        shell = rbox(p, (-7, -7, 15.5), (7, 6, 28.3), 2.6)
        in_hair = shell < 0 and (
            z >= _fringe(x) or (abs(x) > 5.7 and z >= s["side"]) or (y > 4.7 and z >= s["back"])
        )
        if s.get("curtain") and rbox(p, (-7, 1.5, 8.5), (7, 6, 20), 1.4) < 0:
            in_hair = True
        if s.get("spikes"):
            for sx, sy, h in ((-4, -2, 32), (-1, -0.5, 33), (2.5, -1, 32.5), (4.8, 1.5, 31), (0.5, 3, 32), (-3.5, 3, 31)):
                if 26 <= z <= h and math.hypot(x - sx, y - sy) < 2.4 * (h - z) / (h - 26):
                    in_hair = True
        if s.get("buns"):
            for bx in (-6.6, 6.6):
                if ellipsoid(p, (bx, 0.5, 27.6), (2.3, 2.3, 2.3)) < 0:
                    in_hair = True
        if in_hair:
            if streak and x < -4.8 and y < -4 and z >= 19:
                return streak
            return hair
        if head < 0:
            return SKIN
        return None

    return color_at


def _hand_color(shape, cx, inner):
    """A hand below the wrist (z < 8.3): 'open' with fingers, 'fist', or 'point'."""

    def color_at(x, y, z):
        p = (x, y, z)
        if shape == "open":
            parts = [
                rbox(p, (cx - 1.3, -1.1, 6.3), (cx + 1.3, 0.2, 8.4), 0.5),
                capsule(p, (inner, -1.0, 7.7), (inner, -2.1, 6.9), 0.45),
            ] + [capsule(p, (cx + dx, -0.45, 6.4), (cx + dx, -0.45, 5.2), 0.38) for dx in (-0.85, 0, 0.85)]
        else:
            parts = [
                ellipsoid(p, (cx, -0.6, 7.1), (1.45, 1.35, 1.3)),
                ellipsoid(p, (inner, -1.8, 7.3), (0.55, 0.5, 0.75)),
            ]
            if shape == "point":
                parts.append(capsule(p, (inner, -1.5, 6.5), (inner, -1.5, 4.3), 0.42))
        return SKIN if min(parts) < 0 else None

    return color_at


HANDS = ("open", "fist", "point")


def character(name, shirt, pants, hair, shoes="#3A3340", streak=None, hair_style="short", scale=1.0):
    """Builds a rigged voxel person.

    Returns a dict: rig (armature object), faces (feature objects), hands
    ({'L': {shape: obj}, 'R': {...}}). `scale` < 1 makes a younger cousin.
    """
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)

    data = bpy.data.armatures.new(f"{name} rig")
    rig = bpy.data.objects.new(f"{name} rig", data)
    col.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for bone, (h, t, parent) in BONES.items():
        eb = data.edit_bones.new(bone)
        eb.head = Vector(h) * U
        eb.tail = Vector(t) * U
        if parent:
            eb.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"

    parts = {}

    def part(key, color_at, lo, hi, bone, pivot):
        objs = solid(f"{name} {key}", voxelize(color_at, lo, hi), pivot, col)
        parts[key] = (objs, bone)
        return objs

    for side, cx in (("L", 2), ("R", -2)):
        lo, hi = (cx - 1.85, -2, 0.9), (cx + 1.85, 2, 3.4)
        shoe_lo, shoe_hi = (cx - 1.9, -3.1, 0), (cx + 1.9, 2, 1.4)

        def shin(x, y, z, lo=lo, hi=hi, shoe_lo=shoe_lo, shoe_hi=shoe_hi):
            if rbox((x, y, z), shoe_lo, shoe_hi, 0.6) < 0:
                return shoes
            return pants if rbox((x, y, z), lo, hi, 0.7) < 0 else None

        part(f"shin.{side}", shin, (cx - 2, -3.2, 0), (cx + 2, 2.1, 3.5), f"shin.{side}", (cx, 0, 3))

        def thigh(x, y, z, cx=cx):
            return pants if rbox((x, y, z), (cx - 1.9, -2.05, 2.9), (cx + 1.9, 2.05, 5.6), 0.8) < 0 else None

        part(f"thigh.{side}", thigh, (cx - 2, -2.1, 2.8), (cx + 2, 2.1, 5.7), f"thigh.{side}", (cx, 0, 5))

    part("hips", lambda x, y, z: pants if rbox((x, y, z), (-4, -2.15, 4.8), (4, 2.15, 7.5), 0.9) < 0 else None,
         (-4.1, -2.2, 4.7), (4.1, 2.2, 7.6), "hips", (0, 0, 5))
    part("chest", lambda x, y, z: shirt if rbox((x, y, z), (-4, -2.25, 7.2), (4, 2.25, 14.4), 1.2) < 0 else None,
         (-4.1, -2.3, 7.1), (4.1, 2.3, 14.5), "chest", (0, 0, 7))

    hands = {}
    for side, cx, inner in (("L", 5.5, 4.5), ("R", -5.5, -4.5)):

        def upper(x, y, z, cx=cx):
            if capsule((x, y, z), (cx, -0.5, 13.1), (cx, -0.5, 11), 1.45) < 0:
                return shirt if z > 11.9 else SKIN
            return None

        part(f"upperarm.{side}", upper, (cx - 1.5, -2, 9.5), (cx + 1.5, 1, 14.6), f"upperarm.{side}", (cx, -0.5, 13.2))

        def fore(x, y, z, cx=cx):
            return SKIN if capsule((x, y, z), (cx, -0.5, 11), (cx, -0.5, 8.6), 1.3) < 0 else None

        part(f"forearm.{side}", fore, (cx - 1.4, -1.9, 7.2), (cx + 1.4, 0.9, 12.4), f"forearm.{side}", (cx, -0.5, 11))
        hands[side] = {
            shape: part(f"hand.{side} {shape}", _hand_color(shape, cx, inner), (cx - 1.6, -2.8, 3.8), (cx + 1.6, 0.9, 8.9),
                        f"hand.{side}", (cx, -0.5, 8.3))
            for shape in HANDS
        }

    part("head", _head_color(hair_style, hair, streak), (-9.2, -7.2, 8.3), (9.2, 6.2, 33.2), "head", (0, 0, 14))

    # Features: one fine voxel thick, just in front of the face plane.
    faces = {}
    j = math.floor(FACE_Y * FACE_RES) - 1
    for key, fn in FEATURES.items():
        vox = {}
        for i in range(-6 * FACE_RES, 6 * FACE_RES):
            for k in range(14 * FACE_RES, 24 * FACE_RES):
                c = fn((i + 0.5) / FACE_RES, (k + 0.5) / FACE_RES)
                if c:
                    vox[(i, j, k)] = c
        obj = mesh(f"{name} {key}", vox, (0, FACE_Y, 14), col, res=FACE_RES)
        parts[key] = ([obj], "head")
        faces[key] = [obj]

    bpy.context.view_layer.update()
    for key, (objs, bone) in parts.items():
        for obj in objs:
            world = obj.matrix_world.copy()
            obj.parent = rig
            obj.parent_type = "BONE"
            obj.parent_bone = bone
            bpy.context.view_layer.update()
            obj.matrix_world = world
    rig.scale = (scale, scale, scale)

    who = {"rig": rig, "faces": faces, "hands": hands}
    expression(who, "neutral", 1)
    hand(who, "L", "open", 1)
    hand(who, "R", "open", 1)
    return who


def _show(objects, visible, frame):
    for key, objs in objects.items():
        hidden = key not in visible
        for obj in objs:
            obj.hide_render = hidden
            obj.hide_viewport = hidden
            obj.keyframe_insert("hide_render", frame=frame)
            obj.keyframe_insert("hide_viewport", frame=frame)


def expression(who, which, frame):
    """Shows only `which` expression's features from `frame` on."""
    _show(who["faces"], set(EXPRESSIONS[which]), frame)


def hand(who, side, shape, frame):
    """Swaps the hand on `side` ('L' or 'R') to 'open', 'fist' or 'point' from `frame` on."""
    _show(who["hands"][side], {shape}, frame)


def pose(who, frame, **bones):
    """Keys bone rotations in degrees: pose(p1, 12, head=(10, 0, 0)).

    'lift' raises the whole body (base units; negative sits down), 'move'
    slides it (x, forward) in base units.
    """
    rig = who["rig"]
    root = rig.pose.bones["root"]
    for bone, value in bones.items():
        if bone == "lift":
            root.location[1] = value * U  # root's local y points up
            root.keyframe_insert("location", index=1, frame=frame)
        elif bone == "move":
            root.location[0] = value[0] * U
            root.location[2] = value[1] * U  # local z points forward (toward -y)
            root.keyframe_insert("location", index=0, frame=frame)
            root.keyframe_insert("location", index=2, frame=frame)
        else:
            pb = rig.pose.bones[bone]
            pb.rotation_euler = tuple(math.radians(a) for a in value)
            pb.keyframe_insert("rotation_euler", frame=frame)
