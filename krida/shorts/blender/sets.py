# The two places of "Sinyal SOS": the village teras (shots 2, 4-7) and the
# kitchen sink with its mountain of dirty dishes (shots 0, 8). Architecture is
# bevelled blocks; props are smooth voxel solids like the cast. Everything is in
# base units (voxel.U), x right, y away from the camera, z up.
# Imported by the scene scripts in this folder; run inside Blender.

import math
import random

import bmesh
import bpy

import voxel
from voxel import U, capsule, ellipsoid, rbox


def _collection(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def box(col, name, lo, hi, color, r=0.4, rough=0.7, at=(0, 0, 0)):
    """A block with rounded edges, lo..hi in base units, shifted by `at`."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for f in bm.faces:
        f.smooth = True
    data = bpy.data.meshes.new(name)
    bm.to_mesh(data)
    bm.free()
    obj = bpy.data.objects.new(name, data)
    data.materials.append(voxel.material(color, rough))
    col.objects.link(obj)
    obj.location = tuple(((a + b) / 2 + o) * U for a, b, o in zip(lo, hi, at))
    obj.scale = tuple((b - a) * U for a, b in zip(lo, hi))
    if r > 0:
        bevel = obj.modifiers.new("bevel", "BEVEL")
        bevel.width = r * U
        bevel.segments = 3
        bevel.harden_normals = True
    return obj


def frame(col, name, x0, x1, z0, z1, y0, y1, color, w=2.0, at=(0, 0, 0)):
    """A window or door frame: four bars around an open middle."""
    box(col, f"{name} top", (x0, y0, z1 - w), (x1, y1, z1), color, 0.3, at=at)
    box(col, f"{name} bottom", (x0, y0, z0), (x1, y1, z0 + w), color, 0.3, at=at)
    box(col, f"{name} left", (x0, y0, z0), (x0 + w, y1, z1), color, 0.3, at=at)
    box(col, f"{name} right", (x1 - w, y0, z0), (x1, y1, z1), color, 0.3, at=at)


def _cyl(p, c, r, z0, z1):
    """Signed distance to an upright cylinder (centre c on the xy plane)."""
    d = math.hypot(p[0] - c[0], p[1] - c[1]) - r
    h = max(z0 - p[2], p[2] - z1)
    return max(d, h) if d < 0 or h < 0 else math.hypot(d, h)


def _torus(q, R, r):
    """Torus around the local z axis."""
    return math.hypot(math.hypot(q[0], q[1]) - R, q[2]) - r


def _rotated(p, c, rx=0.0, ry=0.0, rz=0.0):
    """`p` in an item's frame: about `c`, undoing rotations X, then Y, then Z (degrees)."""
    x, y, z = p[0] - c[0], p[1] - c[1], p[2] - c[2]
    for axis, deg in (("z", rz), ("y", ry), ("x", rx)):
        if not deg:
            continue
        s, k = math.sin(math.radians(-deg)), math.cos(math.radians(-deg))
        if axis == "z":
            x, y = x * k - y * s, x * s + y * k
        elif axis == "y":
            x, z = x * k + z * s, -x * s + z * k
        else:
            y, z = y * k - z * s, y * s + z * k
    return x, y, z


def prop(col, name, items):
    """Smooth voxel objects from `items`: (color_at(local p), centre, bound radius, rotation)."""
    vox = {}
    for color_at, c, bound, rot in items:
        lo = [c[i] - bound for i in range(3)]
        hi = [c[i] + bound for i in range(3)]
        vox.update(voxel.voxelize(lambda x, y, z: color_at(_rotated((x, y, z), c, *rot)), lo, hi))
    objs = voxel.solid(name, vox, (0, 0, 0), col)
    return objs


def placed(fn, centre, bound, at):
    """An item for `prop` from `fn(p)` in set coordinates, sampled within `bound` of `centre`."""
    c = centre

    def local(q):
        return fn((q[0] + c[0], q[1] + c[1], q[2] + c[2]))

    return local, tuple(a + b for a, b in zip(c, at)), bound, (0, 0, 0)


# ---- Dish shapes, local frame: bottom centre at the origin ----------------

PLATE = ["#F7F4EC", "#F7F4EC", "#ECE5D6", "#F7F4EC", "#DCE7F0"]
SAMBAL = "#B5482E"
RICE = "#F2EBD3"


def plates(n, rng, top_mess=True, pitch=0.8, palette=PLATE):
    """A stack of `n` dinner plates: each one flares out, so the stack shows ridges."""
    offsets = [(rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35)) for _ in range(n)]
    food = top_mess and rng.random() < 0.7
    fx, fy = rng.uniform(-1.2, 1.2), rng.uniform(-1.2, 1.2)
    top = n * pitch

    def color_at(p):
        x, y, z = p
        if food and z >= top - 0.3:
            if ellipsoid(p, (fx, fy, top - 0.3), (1.7, 1.3, 1.0)) < 0:
                return RICE
            if ellipsoid(p, (-fx * 0.8, -fy * 0.8 + 1.4, top - 0.3), (1.3, 0.9, 0.6)) < 0:
                return SAMBAL
        if z < 0 or z >= top:
            return None
        k = int(z / pitch)
        t = z / pitch - k
        ox, oy = offsets[k]
        rad = math.hypot(x - ox, y - oy)
        if rad > 3.3 + 1.2 * t:
            return None
        return palette[k % len(palette)]

    return color_at, n * pitch + (0.8 if food else 0)


def bowls(n, color="#F2EBDD"):
    """Nested rice bowls: each one sits a little higher in the one below."""
    pitch, depth = 0.9, 3.0

    def color_at(p):
        x, y, z = p
        top = (n - 1) * pitch + depth
        if z < 0 or z > top:
            return None
        rad = math.hypot(x, y)
        k = min(n - 1, int(z / pitch))
        # The highest bowl whose wall reaches this height decides the outline.
        for j in range(k, -1, -1):
            t = (z - j * pitch) / depth
            if 0 <= t <= 1:
                outer = 1.6 + 1.9 * math.sqrt(t)
                if rad <= outer:
                    if j == n - 1 and t > 0.12 and rad < outer - 0.45:
                        return None
                    return color
                break
        return None

    return color_at, (n - 1) * pitch + depth


def pot(r=4.0, h=5.0, metal="#B9BEC4", lid=True, dark="#2F2C33"):
    def color_at(p):
        x, y, z = p
        rad = math.hypot(x, y)
        if 0 <= z <= h and rad <= r:
            if not lid and z > 0.6 and rad < r - 0.45:
                return None
            return metal
        if lid and h <= z <= h + 0.6 and rad <= r + 0.2:
            return metal
        if lid and h + 0.6 < z <= h + 1.5 and rad <= 0.7:
            return dark
        for s in (-1, 1):
            if capsule(p, (s * (r - 0.2), 0, h - 1), (s * (r + 1.4), 0, h - 1), 0.5) < 0:
                return dark
        return None

    return color_at, h + 1.5


def wok(R=7.0, depth=2.6, color="#3B3B42", wood="#8A5A3C"):
    def color_at(p):
        x, y, z = p
        if capsule(p, (R * 0.8, 0, depth), (R * 0.8 + 5, 0, depth + 1.2), 0.55) < 0:
            return wood
        if z < 0 or z > depth:
            return None
        d = math.dist(p, (0, 0, R))
        if R - 0.55 <= d <= R:
            return color
        return None

    return color_at, depth + 1.5


def glass(color="#CFE8F0", r=1.4, h=4.4):
    def color_at(p):
        x, y, z = p
        rad = math.hypot(x, y)
        if 0 <= z <= h and rad <= r and not (z > 0.4 and rad < r - 0.35):
            return color
        return None

    return color_at, h


def mug(color="#C8463C"):
    body, _ = glass(color, 1.6, 3.6)

    def color_at(p):
        c = body(p)
        if c:
            return c
        if p[1] < 0.6 and p[1] > -0.6 and _torus((p[0] - 2.1, p[2] - 1.8, p[1]), 0.9, 0.32) < 0:
            return color
        return None

    return color_at, 3.6


def basin(r0=7.0, r1=9.0, h=6.0, color="#E2783A"):
    """A plastic washing tub, open at the top."""

    def color_at(p):
        x, y, z = p
        if z < 0 or z > h:
            return None
        rad = math.hypot(x, y)
        outer = r0 + (r1 - r0) * z / h
        if rad > outer + (0.5 if z > h - 0.6 else 0):
            return None
        if z > 0.6 and rad < outer - 0.6:
            return None
        return color

    return color_at, h


def item(shape, at, rot=(0, 0, 0), reach=6.0):
    """Places a dish shape: `at` is its bottom centre, `reach` its widest radius."""
    color_at, h = shape
    centre = (at[0], at[1], at[2] + h / 2)
    lift = h / 2

    def local(p):
        return color_at((p[0], p[1], p[2] + lift))

    return local, centre, math.hypot(h / 2, reach) + 0.5, rot


# ---- Teras ------------------------------------------------------------------

TILE_A, TILE_B, GROUT = "#EADDC5", "#C9765A", "#8E7C6A"
WALL, PLINTH = "#9CC9B4", "#6F9A86"
WOOD, WOOD_LIGHT = "#8A5A3C", "#A97452"
MAT = ["#D9B45A", "#D9B45A", "#C0473A", "#D9B45A", "#D9B45A", "#3F7A5A"]


def teras(at=(0, 0, 0)):
    """The grandmother's veranda. Returns {'collection', 'fan_blades', 'anchors'}."""
    col = _collection("teras")

    def b(name, lo, hi, color, r=0.4, rough=0.7):
        return box(col, name, lo, hi, color, r, rough, at)

    # Floor: checker tegel on dark grout.
    b("grout", (-72, -128, -1.4), (72, 30, -0.9), GROUT, r=0)
    for i in range(-9, 9):
        for j in range(-16, 4):
            lo = (i * 8 + 0.15, j * 8 + 0.15, -1)
            hi = (i * 8 + 7.85, j * 8 + 7.85, 0)
            b(f"tile {i} {j}", lo, hi, TILE_A if (i + j) % 2 else TILE_B, r=0.25, rough=0.35)

    # Back wall with door, window and a plinth; wooden posts and the eave.
    b("wall", (-72, 30, 0), (72, 33, 58), WALL, r=0.2)
    b("plinth", (-72, 29.4, 0), (72, 30.2, 3.5), PLINTH, r=0.2)
    b("door frame", (-37, 29, 0), (-15, 30.5, 40), WOOD, r=0.3)
    b("door", (-35, 28.6, 0), (-17, 29.4, 38), WOOD_LIGHT, r=0.3)
    for z0 in (4, 21):
        b(f"door panel {z0}", (-33, 28.2, z0), (-19, 28.8, z0 + 13), WOOD, r=0.3)
    b("door knob", (-20.5, 27.6, 18.5), (-19, 28.6, 20), "#D8B45A", r=0.5, rough=0.3)
    frame(col, "window frame", 8, 36, 14, 38, 28.6, 30.5, WOOD, at=at)
    b("window glass", (10, 29.4, 16), (34, 30, 36), "#5A7D96", r=0, rough=0.08)
    b("window mullion", (21.2, 28.8, 16), (22.8, 29.6, 36), WOOD, r=0.2)
    b("window transom", (10, 28.8, 25.2), (34, 29.6, 26.8), WOOD, r=0.2)
    for x in (13, 16, 19, 25, 28, 31):
        b(f"window bar {x}", (x - 0.25, 28.5, 16), (x + 0.25, 28.9, 36), "#3E3A40", r=0.1, rough=0.4)
    for x in (-64, 64):
        b(f"post {x}", (x - 1.8, -34, 0), (x + 1.8, -30.4, 62), WOOD, r=0.4)
    b("eave beam", (-72, -35, 58), (72, -29.5, 62), WOOD, r=0.4)
    b("ceiling", (-72, -36, 62), (72, 33, 63), "#E8DFCF", r=0)

    # Wooden bench along the wall, right of the window.
    b("bench seat", (40, 21, 9), (62, 28, 10.6), WOOD_LIGHT, r=0.3)
    for x in (41.5, 58.5):
        b(f"bench leg {x}", (x, 22, 0), (x + 2, 27, 9), WOOD, r=0.3)

    # Tikar: woven stripes with a red border, and the low table on it.
    b("tikar border", (-24, -16, 0), (24, 16, 0.3), "#A63A30", r=0.15, rough=0.9)
    for n, x in enumerate(range(-22, 22, 3)):
        b(f"tikar {n}", (x + 0.05, -14.5, 0.1), (x + 2.95, 14.5, 0.45), MAT[n % len(MAT)], r=0.15, rough=0.9)
    b("table top", (-10, -6, 7), (10, 6, 8.4), WOOD, r=0.5, rough=0.45)
    for x in (-8.6, 7.2):
        for y in (-4.6, 3.2):
            b(f"table leg {x} {y}", (x, y, 0.4), (x + 1.4, y + 1.4, 7), WOOD, r=0.3)

    # Cookie jars and a plate of kue on the table.
    def jar(x, y):
        return placed(lambda p: _jar((p[0] - x, p[1] - y, p[2] - 8.4)), (x, y, 11.6), 3.4, at)

    prop(col, "toples", [jar(-6.5, 3), jar(6.5, 3.5)])
    prop(col, "kue", [placed(lambda p: _kue((p[0], p[1] + 2.5, p[2] - 8.4)), (0, -2.5, 9.6), 3.6, at)])

    # Potted plant by the door.
    prop(col, "plant", [placed(lambda p: _plant((p[0] + 48, p[1] - 22, p[2])), (-48, 22, 9), 9, at)])

    blades = _fan(col, (40 + at[0], 6 + at[1], at[2]), turn=-35)

    anchors = {  # base units, relative to `at`; turn in degrees (0 faces the camera)
        "seat_P1": ((-14, -3, 0), 55),
        "seat_P2": ((14, -3, 0), -55),
        "seat_P3": ((-12, 9, 0), 120),
        "seat_P4": ((12, 9, 0), -120),
        "enter_left": ((-60, -10, 0), -90),
        "enter_right": ((60, -10, 0), 90),
        "table": ((0, 0, 8.4), 0),
    }
    return {"collection": col, "fan_blades": blades, "anchors": anchors}


def _jar(p):
    x, y, z = p
    rad = math.hypot(x, y)
    if 0 <= z <= 4.2 and rad <= 2.3:
        if rad > 2.0 and (z > 3.6 or z < 0.3):
            return "#EDE8DA"
        return "#E3A94E" if (math.sin(x * 3) + math.sin(y * 3) + math.sin(z * 3)) > -0.6 else "#C98A35"
    if 4.2 < z <= 5.4 and rad <= 2.5:
        return "#C8323C"
    if 5.4 < z <= 6.0 and rad <= 0.8:
        return "#C8323C"
    return None


def _kue(p):
    x, y, z = p
    rad = math.hypot(x, y)
    if 0 <= z <= 0.5 and rad <= 3.2:
        return "#F7F4EC"
    for cx, cy in ((-1.2, -0.8), (1.1, -0.9), (0, 0.9), (-1.6, 0.9), (1.5, 0.8), (0, -0.1)):
        if ellipsoid(p, (cx, cy, 1.0), (0.75, 0.75, 0.6)) < 0:
            return "#E0A04A"
    return None


def _plant(p):
    x, y, z = p
    if _cyl(p, (0, 0), 3.4 - 0.12 * z, 0, 7) < 0:
        return "#B9643E" if z < 6.2 else "#9C4F30"
    for k in range(7):
        a = k * 2 * math.pi / 7
        tip = (5.5 * math.cos(a), 5.5 * math.sin(a), 13 + 3 * math.sin(k * 1.7))
        if capsule(p, (0, 0, 6.5), tip, 1.1 - 0.06 * (z - 6)) < 0:
            return "#4F8F4A" if k % 2 else "#3E7A3E"
    return None


def _fan(col, base, turn):
    """A stand fan; its blades spin forever. Returns the blades' pivot empty."""
    pivot = bpy.data.objects.new("fan pivot", None)
    col.objects.link(pivot)
    pivot.location = (base[0] * U, base[1] * U, base[2] * U)
    pivot.rotation_euler = (0, 0, math.radians(turn))

    head = 21.0

    def body(p):
        x, y, z = p
        if _cyl(p, (0, 0), 4.2, 0, 1.0) < 0:
            return "#3E3A40"
        if _cyl(p, (0, 0), 0.55, 1.0, head - 1.5) < 0:
            return "#D9DDE2"
        if ellipsoid(p, (0, 1.6, head), (1.8, 2.6, 1.8)) < 0:
            return "#E8ECEF"
        for ring_y in (1.0, -1.6):
            if _torus((x, z - head, y - ring_y), 6.2, 0.22) < 0:
                return "#D9DDE2"
            if abs(y - ring_y) < 0.22 and math.hypot(x, z - head) < 6.2:
                if abs(math.sin(math.atan2(z - head, x) * 4)) < 0.1:
                    return "#D9DDE2"
        return None

    for obj in prop(col, "fan", [placed(body, (0, 0, 14), 14, (0, 0, 0))]):
        obj.parent = pivot

    hub = bpy.data.objects.new("fan hub", None)
    col.objects.link(hub)
    hub.parent = pivot
    hub.location = (0, -0.3 * U, head * U)

    def blades(p):
        x, y, z = p
        if math.hypot(x, z) < 1.1 and abs(y) < 0.6:
            return "#5FA8D8"
        for k in range(3):
            a = k * 2 * math.pi / 3
            if ellipsoid(p, (3.0 * math.cos(a), 0, 3.0 * math.sin(a)), (2.2, 0.35, 1.4)) < 0:
                return "#8CC6EA"
        return None

    for obj in prop(col, "fan blades", [(blades, (0, 0, 0), 6, (0, 0, 0))]):
        obj.parent = hub
    hub.rotation_euler = (0, 0, 0)
    hub.keyframe_insert("rotation_euler", index=1, frame=1)
    hub.rotation_euler = (0, math.radians(-360), 0)
    hub.keyframe_insert("rotation_euler", index=1, frame=13)
    _linear_cycle(hub)
    return hub


def _curves(obj):
    """`obj`'s animation curves (layered actions)."""
    curves = []
    for layer in obj.animation_data.action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                curves.extend(bag.fcurves)
    return curves


def _linear_cycle(obj):
    """Linear, repeating spin for `obj`'s animation curves."""
    for fc in _curves(obj):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"
        fc.modifiers.new("CYCLES")


# ---- Dapur ------------------------------------------------------------------

CEMENT, CEMENT_TOP, BASIN_IN = "#B9B2A6", "#D6CFC3", "#8E8A82"
DAPUR_WALL = "#E8D8B8"


def dapur(at=(0, 0, 0), seed=7):
    """The kitchen sink and its mountain of dishes. Returns {'collection', 'water', 'anchors'}."""
    col = _collection("dapur")
    rng = random.Random(seed)

    def b(name, lo, hi, color, r=0.4, rough=0.7):
        return box(col, name, lo, hi, color, r, rough, at)

    # Cement floor, cream wall with a tiled splashback and a bright window.
    b("floor base", (-60, -120, -1.4), (60, 30, -0.9), "#7E7A72", r=0)
    for i in range(-6, 6):
        for j in range(-12, 3):
            b(f"floor {i} {j}", (i * 10 + 0.15, j * 10 + 0.15, -1), (i * 10 + 9.85, j * 10 + 9.85, 0),
              "#A8A49C" if (i + j) % 2 else "#B3AFA6", r=0.2, rough=0.8)
    b("wall", (-60, 24, 0), (60, 27, 62), DAPUR_WALL, r=0.2)
    for i in range(-7, 7):
        for k in range(5):
            b(f"splash {i} {k}", (i * 4 + 0.1, 23.4, 18 + k * 4 + 0.1), (i * 4 + 3.9, 24.2, 18 + k * 4 + 3.9),
              "#F2F2EE" if (i + k) % 3 else "#BFD8E8", r=0.2, rough=0.25)
    frame(col, "window frame", -13, 13, 40, 58, 22.6, 24.6, WOOD, at=at)
    b("window sky", (-11, 23.6, 42), (11, 24.2, 56), "#CFEAF7", r=0, rough=0.9)
    b("window mullion", (-0.8, 22.8, 42), (0.8, 23.6, 56), WOOD, r=0.2)
    b("shelf", (-46, 16, 40), (-22, 24, 41.4), WOOD_LIGHT, r=0.3)

    # The sink: a cement counter with a basin in the middle.
    b("counter left", (-28, 8, 0), (-9, 23, 16), CEMENT, r=0.6, rough=0.9)
    b("counter right", (9, 8, 0), (28, 23, 16), CEMENT, r=0.6, rough=0.9)
    b("basin front", (-9, 8, 0), (9, 10, 16), CEMENT, r=0.6, rough=0.9)
    b("basin back", (-9, 21, 0), (9, 23, 16), CEMENT, r=0.6, rough=0.9)
    b("basin floor", (-9, 10, 0), (9, 21, 8), BASIN_IN, r=0.3, rough=0.9)
    b("top left", (-28.5, 7.5, 16), (-9, 23.2, 17.6), CEMENT_TOP, r=0.5, rough=0.5)
    b("top right", (9, 7.5, 16), (28.5, 23.2, 17.6), CEMENT_TOP, r=0.5, rough=0.5)
    b("top front lip", (-9, 7.5, 16), (9, 10, 17.6), CEMENT_TOP, r=0.5, rough=0.5)

    def tap(p):
        if capsule(p, (0, 23, 31), (0, 18, 31), 0.6) < 0 or capsule(p, (0, 18, 31), (0, 18, 28.5), 0.6) < 0:
            return "#C9CED3"
        if capsule(p, (-1.4, 21.5, 32.5), (1.4, 21.5, 32.5), 0.45) < 0:
            return "#C8323C"
        return None

    prop(col, "tap", [placed(tap, (0, 20.5, 30), 4, at)])

    def stream(p):
        return "#9FD3F0" if capsule(p, (0, 18, 28), (0, 17.2, 8.2), 0.5) < 0 else None

    water = prop(col, "water", [placed(stream, (0, 17.6, 18), 10.5, at)])
    for obj in water:
        obj.active_material = _water_material()

    # The mountain: stacks on both counters, dishes heaped in the basin, a full tub on the floor.
    top = 17.6
    heap = [
        # Left counter: a tower of plates crowned with bowls, a pot with plates on it.
        item(plates(22, rng, top_mess=False), (-20, 15.5, top)),
        item(bowls(6), (-19.6, 15.8, top + 22 * 0.8)),
        item(plates(12, rng), (-13, 12, top), (6, -4, 0)),
        item(pot(4.0, 5.0, lid=False), (-24.5, 19.5, top)),
        item(plates(9, rng), (-24.5, 19.5, top + 5.0), (0, 0, 0)),
        item(glass(), (-12.5, 9.2, top)),
        item(mug(), (-25.5, 10.5, top), (0, 0, 40)),
        # Right counter: another tower, the wok leaning on the wall, glasses up front.
        item(plates(18, rng), (14.5, 15, top), (0, 3, 0)),
        item(pot(3.4, 4.4, lid=False), (22, 12.5, top)),
        item(plates(10, rng), (22, 12.5, top + 4.4)),
        item(wok(), (20, 21.5, top + 6.5), (-68, 0, 15), reach=12.5),
        item(glass(), (10.8, 9.6, top)),
        item(glass("#E7D7A8", 1.3, 4.0), (13.4, 9.0, top)),
        item(mug("#3E7FC1"), (25, 9.5, top), (0, 0, -30)),
        # The basin, heaped above the rim.
        item(plates(16, rng, top_mess=False), (0, 18.5, 8)),
        item(plates(10, rng), (-4, 14.5, 8), (38, 0, 0)),
        item(plates(10, rng), (3.5, 15.5, 8), (34, 8, 20)),
        item(pot(3.6, 4.6, lid=False), (2, 12, 9), (0, 22, 0)),
        item(bowls(4), (-5, 12, 12), (20, -18, 0)),
        item(plates(8, rng), (0.5, 18.5, 8 + 16 * 0.8), (8, -10, 0)),
        # The floor: a full tub, a stack and the biggest pot.
        item(basin(), (-34, 2, 0), reach=9.6),
        item(plates(9, rng), (-36, 1, 0.6), (0, -22, 0)),
        item(plates(9, rng), (-31.5, 3.5, 0.6), (12, 18, 0)),
        item(bowls(4), (-34, -2.5, 0.6), (-20, 0, 0)),
        item(plates(14, rng, top_mess=False), (34, 6, 0)),
        item(plates(10, rng), (34.5, 5.6, 11.2), (6, 0, 0)),
        item(pot(4.6, 6.0), (31, -3, 0)),
    ]
    prop(col, "dishes", [(fn, (c[0] + at[0], c[1] + at[1], c[2] + at[2]), bound, rot) for fn, c, bound, rot in heap])
    prop(col, "bucket", [placed(lambda p: _bucket((p[0] - 44, p[1] - 12, p[2])), (44, 12, 6.5), 7, at)])

    anchors = {
        "stand_P2": ((-14, -3, 0), 15),
        "heap": ((0, 15, 24), 0),
    }
    return {"collection": col, "water": water, "anchors": anchors}


def _bucket(p):
    x, y, z = p
    rad = math.hypot(x, y)
    outer = 3.6 + 0.5 * z / 9
    if 0 <= z <= 9 and rad <= outer and not (z > 0.6 and rad < outer - 0.5):
        return "#3E7FC1"
    if _torus((x, z - 9, y), outer, 0.4) < 0 and z > 9:
        return "#2F2C33"
    return None


def _water_material():
    m = bpy.data.materials.get("water")
    if m:
        return m
    m = voxel.material("#9FD3F0", rough=0.05).copy()
    m.name = "water"
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Alpha"].default_value = 0.55
    return m
