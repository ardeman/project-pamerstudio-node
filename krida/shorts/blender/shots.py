# "Sinyal SOS": the nine shots of short-sinyal-sos.md on one 10.5 s timeline
# (30 fps, frames 1-315). Timeline markers switch the camera per shot. Shot 7
# is a split screen: the main pass films P2, a second pass films P1. Shots 1
# and 3 are close-ups of P1's phone whose screens the edit replaces.
# Phone screens play the real Balok recordings, cut to the timeline.
#   blender -b -P krida/shorts/blender/shots.py -- <out dir> [--preview] [--still]
# --preview renders 540x960 with few samples; --still renders one frame per shot.

import math
import os
import subprocess
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(__file__)
sys.path.insert(0, HERE)
import cast  # noqa: E402
import poses  # noqa: E402
import sets  # noqa: E402
import voxel  # noqa: E402
from voxel import U  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
out = next((a for a in args if not a.startswith("--")), "/tmp/krida-shots")
PREVIEW = "--preview" in args
STILL = "--still" in args
os.makedirs(out, exist_ok=True)

FPS = 30
SHOTS = [  # name, first frame, last frame (from the shot list's timecodes)
    ("s0", 1, 15),
    ("s1", 16, 51),
    ("s2", 52, 87),
    ("s3", 88, 111),
    ("s4", 112, 150),
    ("s5", 151, 195),
    ("s6", 196, 231),
    ("s7", 232, 267),
    ("s8", 268, 315),
]
START = {name: a for name, a, _ in SHOTS}
END = {name: b for name, _, b in SHOTS}
LAST = SHOTS[-1][2]

# ---- Phone screens: one video per phone, cut to the global timeline --------

CLIPS = os.path.join(HERE, "..", "..", "promo", "clips")
SCREENS = os.path.join(HERE, "..", "..", "out", "shorts", "screens")
# (clip, start second, length): P1 is the winner (host of game 2), P2 the loser.
# Shots 5-6 use game 3, where the guest's phone shows the two-line clear.
TIMELINE = {
    "P1": [("balok-host-2", 0.0, 5.0), ("balok-guest-3", 68.9, 2.7), ("balok-host-2", 85.5, 2.8)],
    "P2": [("balok-guest-2", 0.0, 5.0), ("balok-host-3", 68.9, 2.7), ("balok-guest-2", 85.5, 2.8)],
    "P3": [("balok-guest-2", 20.0, 10.5)],
    "P4": [("balok-host-2", 20.0, 10.5)],
}


def screen_video(who):
    path = os.path.abspath(os.path.join(SCREENS, f"{who}.mp4"))
    if os.path.exists(path):
        return path
    os.makedirs(SCREENS, exist_ok=True)
    cmd, chains = ["ffmpeg", "-y", "-loglevel", "error"], []
    for n, (clip, at, length) in enumerate(TIMELINE[who]):
        cmd += ["-ss", str(at), "-t", str(length), "-i", os.path.join(CLIPS, clip + ".mp4")]
        chains.append(f"[{n}:v]scale=360:-2,fps={FPS},setsar=1[v{n}]")
    joined = "".join(f"[v{n}]" for n in range(len(chains)))
    graph = ";".join(chains) + f";{joined}concat=n={len(chains)}:v=1[out]"
    cmd += ["-filter_complex", graph, "-map", "[out]", "-an", "-c:v", "libx264", "-crf", "22", "-pix_fmt", "yuv420p", path]
    subprocess.run(cmd, check=True)
    return path


def screen_material(who):
    m = bpy.data.materials.new(f"screen {who}")
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(screen_video(who))
    tex.image.source = "MOVIE"
    tex.image_user.frame_duration = LAST
    tex.image_user.frame_start = 1
    tex.image_user.use_auto_refresh = True
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 1.3
    output = nodes.new("ShaderNodeOutputMaterial")
    links.new(tex.outputs["Color"], emit.inputs["Color"])
    links.new(emit.outputs["Emission"], output.inputs["Surface"])
    return m


# ---- Phone prop, held in the right fist --------------------------------------

PHONE_W, PHONE_H, PHONE_T = 3.0, 6.4, 0.45
SCREEN_W, SCREEN_H = 2.7, 5.87  # the recordings' aspect


def phone(who, name):
    """A phone in `who`'s right fist. At rest it hangs below the fist, screen
    forward; the image's top is the far end, so it reads right when held."""
    col = who["rig"].users_collection[0]
    root = bpy.data.objects.new(f"{name} phone", None)
    col.objects.link(root)
    body = sets.box(col, f"{name} phone body", (-PHONE_W / 2, -PHONE_T / 2, -PHONE_H / 2),
                    (PHONE_W / 2, PHONE_T / 2, PHONE_H / 2), "#26232B", r=0.35, rough=0.3)
    body.parent = root

    sx, sz, y = SCREEN_W / 2 * U, SCREEN_H / 2 * U, (-PHONE_T / 2 - 0.02) * U
    data = bpy.data.meshes.new(f"{name} screen")
    data.from_pydata([(sx, y, sz), (-sx, y, sz), (-sx, y, -sz), (sx, y, -sz)], [], [(0, 1, 2, 3)])
    uv = data.uv_layers.new()
    # u = 1 at -x (the holder's right), v = 1 at -z (the far end).
    for loop, (u, v) in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop.uv = (u, v)
    data.materials.append(screen_material(name))
    screen = bpy.data.objects.new(f"{name} screen", data)
    col.objects.link(screen)
    screen.parent = root

    # Rest pose: in front of the right fist, reaching past it.
    rig = who["rig"]
    bpy.context.view_layer.update()
    local = Vector((-5.5, -0.6 - 1.35 - PHONE_T / 2, 7.1 - 1.9)) * U
    root.matrix_world = rig.matrix_world @ Matrix.Translation(local)
    world = root.matrix_world.copy()
    root.parent = rig
    root.parent_type = "BONE"
    root.parent_bone = "hand.R"
    bpy.context.view_layer.update()
    root.matrix_world = world
    return root


# ---- Scene ------------------------------------------------------------------

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.fps = FPS
scene.frame_start, scene.frame_end = 1, LAST
scene.render.resolution_x, scene.render.resolution_y = (540, 960) if PREVIEW else (1080, 1920)
scene.eevee.taa_render_samples = 8 if PREVIEW else 64

world = bpy.data.worlds.new("sky")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.85, 0.78, 0.66, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.8
scene.world = world

DAPUR = (400, 0, 0)
teras = sets.teras()
dapur = sets.dapur(DAPUR)


def light(name, kind, energy, loc, rot, color=(1, 0.93, 0.82), size=None):
    obj = bpy.data.objects.new(name, bpy.data.lights.new(name, kind))
    obj.data.energy = energy
    obj.data.color = color
    if size:
        obj.data.size = size
    obj.location = loc
    obj.rotation_euler = tuple(math.radians(a) for a in rot)
    scene.collection.objects.link(obj)
    return obj


sun = light("sun", "SUN", 3.0, (0, 0, 5), (55, 0, -40))
sun.data.angle = math.radians(10)
window = light("window", "AREA", 600, (DAPUR[0] * U, 18 * U, 50 * U), (-40, 0, 0), (0.85, 0.92, 1.0), 1.4)
fill = light("fill", "AREA", 250, ((DAPUR[0] + 10) * U, -60 * U, 40 * U), (70, 0, 0), size=3)
# The sun lights the teras; the window and fill light the dapur.
for f, on in ((1, False), (START["s1"], True), (START["s8"], False)):
    sun.hide_render = not on
    window.hide_render = fill.hide_render = on
    for obj in (sun, window, fill):
        obj.keyframe_insert("hide_render", frame=f)
for obj in dapur["water"]:
    for f, on in ((1, False), (START["s8"], True)):
        obj.hide_render = not on
        obj.keyframe_insert("hide_render", frame=f)


def put(who, pos, turn, frame, base=(0, 0, 0)):
    rig = who["rig"]
    rig.location = tuple((p + b) * U for p, b in zip(pos, base))
    rig.rotation_euler = (0, 0, math.radians(turn))
    rig.keyframe_insert("location", frame=frame)
    rig.keyframe_insert("rotation_euler", frame=frame)


def interpolation(obj, kind, paths=("location", "rotation_euler")):
    """Sets how the object itself moves between keys (not its bones)."""
    for fc in sets._curves(obj):
        if fc.data_path not in paths:
            continue
        for kp in fc.keyframe_points:
            kp.interpolation = kind


people = {name: cast.build(name) for name in ("P1", "P2", "P3", "P4")}
P1, P2, P3, P4 = (people[n] for n in ("P1", "P2", "P3", "P4"))
A = teras["anchors"]
SEAT1, TURN1 = A["seat_P1"]
SEAT2, TURN2 = A["seat_P2"]
LEFT_IN, RIGHT_IN = (-54, -14, 0), (54, -14, 0)
LEFT_STOP, RIGHT_STOP = (-27, -14, 0), (27, -14, 0)

put(P1, SEAT1, TURN1, 1)
put(P2, SEAT2, TURN2, 1)
put(P3, LEFT_IN, 90, 1)
put(P4, RIGHT_IN, -90, 1)
# Phones are attached in the rest pose, before any acting is keyed.
phones = {name: phone(who, name) for name, who in people.items()}

# ---- Acting -----------------------------------------------------------------

s = START
# Shots 1-3: P1 alone with the phone; looks up at the camera, "Siapa bilang?".
poses.sit(P1, "sit_phone", 1, face="neutral")
poses.sit(P1, "sit_phone", s["s2"] + 14, face="sad")
poses.sit(P1, "sit_phone", s["s2"] + 20, face="smirk", head=(0, 0, 0))
poses.talk(P1, s["s2"] + 22, s["s2"] + 34, rest="smirk")
poses.sit(P1, "sit_phone", s["s3"], face="smirk")
poses.sit(P2, "sit_phone", 1, face="neutral")

# Shot 4: P2 shows the joined room and points: "Yang kalah cuci piring!"; P1: "Deal."
poses.sit(P2, "sit_phone", s["s4"], face="neutral")
# P2 swivels toward the camera to show the screen, then back to P1.
for f, turn in ((s["s4"], TURN2), (s["s4"] + 6, -15), (s["s4"] + 30, -15), (s["s5"], TURN2)):
    put(P2, SEAT2, turn, f)
poses.sit(P2, "show_phone", s["s4"] + 6, face="smirk")
poses.talk(P2, s["s4"] + 4, s["s4"] + 24, rest="smirk")
poses.sit(P2, "show_point", s["s4"] + 16)
poses.sit(P2, "show_point", s["s4"] + 30, face="smirk")
poses.sit(P1, "sit_phone", s["s4"], face="smirk", head=(0, -20, 0))
poses.sit(P1, "sit_phone", s["s4"] + 26, head=(-6, -30, 0))
poses.talk(P1, s["s4"] + 28, s["s4"] + 36, rest="smirk")

# Shot 5: both play; P1's clear lands near the middle of the shot.
poses.sit(P1, "sit_phone", s["s5"], face="neutral")
poses.sit(P2, "sit_phone", s["s5"], face="neutral")
poses.sit(P1, "sit_phone", s["s5"] + 24, face="laugh", head=(-8, 0, 0))
poses.sit(P2, "sit_phone", s["s5"] + 24, face="sad")

# Shot 6: P3 and P4 walk in from both sides, phones up: "Ikut dong!"
poses.sit(P1, "sit_phone", s["s6"], face="happy")
poses.sit(P2, "sit_phone", s["s6"], face="neutral")
for who, start, stop, turn_in, turn_end in ((P3, LEFT_IN, LEFT_STOP, 90, 25), (P4, RIGHT_IN, RIGHT_STOP, -90, -25)):
    poses.apply(who, "idle", 1)
    put(who, start, turn_in, s["s6"])
    poses.walk(who, s["s6"], steps=4, frames=5, stride=0)
    put(who, stop, turn_in, s["s6"] + 20)
    put(who, stop, turn_end, s["s6"] + 24)
    poses.apply(who, "show_phone", s["s6"] + 24, face="happy")
    poses.talk(who, s["s6"] + 24, s["s6"] + 34, face="talk", rest="happy")
for who in (P3, P4):
    interpolation(who["rig"], "LINEAR")

# Shot 7: P2 is out, P1 wins and waves the phone.
poses.sit(P2, "sit_phone", s["s7"], face="sad")
poses.sit(P2, "despair", s["s7"] + 6, face="sad")
poses.sit(P1, "sit_phone", s["s7"], face="happy")
poses.sit(P1, "wave", s["s7"] + 6, face="laugh")
poses.sit(P1, "wave", s["s7"] + 14, face="laugh", **{"forearm.R": (0, 0, -25)})
poses.sit(P1, "wave", s["s7"] + 22, face="laugh")
poses.sit(P1, "wave", s["s7"] + 30, face="laugh", **{"forearm.R": (0, 0, -25)})

# Shot 8: P2 at the sink with wet hands, typing "cara menang balok".
STAND, TURN_SINK = dapur["anchors"]["stand_P2"]
put(P2, SEAT2, TURN2, s["s8"] - 1)
put(P2, STAND, TURN_SINK, s["s8"], DAPUR)
interpolation(P2["rig"], "CONSTANT", ("location",))
poses.apply(P2, "hold_phone", s["s8"], face="sad")
poses.apply(P2, "hold_phone", s["s8"] + 10, face="sad", head=(20, 0, 0))
poses.apply(P2, "hold_phone", s["s8"] + 20, face="sad", head=(12, 0, 4))

# ---- Cameras ------------------------------------------------------------------


def camera(name, lens=24):
    cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    cam.data.lens = lens
    scene.collection.objects.link(cam)
    target = bpy.data.objects.new(f"{name} target", None)
    scene.collection.objects.link(target)
    cam.constraints.new("TRACK_TO").target = target
    return cam, target


def aim(cam, target, frame, at, look, base=(0, 0, 0)):
    cam.location = tuple((a + b) * U for a, b in zip(at, base))
    target.location = tuple((a + b) * U for a, b in zip(look, base))
    cam.keyframe_insert("location", frame=frame)
    target.keyframe_insert("location", frame=frame)


def facing(pos, turn, dist, height, look_height):
    """A camera `dist` units in front of someone at `pos` facing `turn`."""
    a = math.radians(turn)
    fx, fy = math.sin(a), -math.cos(a)  # turn 0 faces -y
    return (pos[0] + fx * dist, pos[1] + fy * dist, height), (pos[0], pos[1], look_height)


def head_of(who, frame):
    scene.frame_set(frame)
    rig = who["rig"]
    return (rig.matrix_world @ rig.pose.bones["head"].head) / U


def phone_of(name, frame):
    scene.frame_set(frame)
    return phones[name].matrix_world.translation / U


cams = {}
# Shot 0 and the end of shot 8 share this framing, so the loop cuts clean.
WS_DAPUR = ((0, -42, 24), (0, 14, 26))
cam, tgt = cams["s0"] = camera("s0")
aim(cam, tgt, 1, *WS_DAPUR, DAPUR)

# Shots 1 and 3: over P1's right shoulder onto the phone.
a1 = math.radians(TURN1)
ahead, right = (math.sin(a1), -math.cos(a1)), (-math.cos(a1), -math.sin(a1))
for name in ("s1", "s3"):
    cam, tgt = cams[name] = camera(name, lens=45)
    p = phone_of("P1", START[name] + 4)
    at = (p.x - ahead[0] * 3 + right[0] * 7, p.y - ahead[1] * 3 + right[1] * 7, p.z + 17)
    aim(cam, tgt, 1, at, tuple(p))

cam, tgt = cams["s2"] = camera("s2", lens=40)
h = head_of(P1, START["s2"] + 20)
at, look = facing(SEAT1, TURN1, 44, h.z + 2, h.z - 3)
aim(cam, tgt, 1, at, look)

cam, tgt = cams["s4"] = camera("s4", lens=30)
aim(cam, tgt, 1, (0, -52, 24), (0, 0, 11))

cam, tgt = cams["s5"] = camera("s5", lens=26)
mid = (phone_of("P1", START["s5"] + 10) + phone_of("P2", START["s5"] + 10)) / 2
aim(cam, tgt, 1, (mid.x, mid.y - 12, mid.z + 32), tuple(mid))

cam, tgt = cams["s6"] = camera("s6")
aim(cam, tgt, 1, (0, -70, 40), (0, -4, 9))

for name, who, seat, turn in (("s7", P2, SEAT2, TURN2), ("s7b", P1, SEAT1, TURN1)):
    cam, tgt = cams[name] = camera(name, lens=35)
    h = head_of(who, START["s7"] + 10)
    at, look = facing(seat, turn, 50, h.z + 1, h.z - 2)
    aim(cam, tgt, 1, at, look)

# Shot 8: from P2 to the pile, ending on shot 0's framing.
cam, tgt = cams["s8"] = camera("s8")
pos2 = (STAND[0] + DAPUR[0], STAND[1], 0)
at, look = facing(pos2, TURN_SINK, 26, 18, 13)
aim(cam, tgt, START["s8"], at, look)
aim(cam, tgt, START["s8"] + 16, at, look)
aim(cam, tgt, START["s8"] + 40, *WS_DAPUR, DAPUR)

for name, first, _ in SHOTS:
    scene.timeline_markers.new(name, frame=first).camera = cams[name][0]

# ---- Bake ---------------------------------------------------------------------
# The smoothing and bevel modifiers never change after the build; turning them
# into plain meshes stops Blender from recomputing them on every frame.
depsgraph = bpy.context.evaluated_depsgraph_get()
for obj in [o for o in scene.objects if o.type == "MESH" and o.modifiers]:
    baked = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph))
    obj.modifiers.clear()
    obj.data = baked

# ---- Render -------------------------------------------------------------------


def render(frames, folder, swap=None):
    """Renders `frames`; `swap` = (marker name, camera) films that shot with another camera."""
    os.makedirs(folder, exist_ok=True)
    marker = scene.timeline_markers[swap[0]] if swap else None
    saved = marker.camera if marker else None
    if marker:
        marker.camera = swap[1]
    for f in frames:
        scene.frame_set(f)
        scene.render.filepath = os.path.join(folder, f"{f:04d}.png")
        bpy.ops.render.render(write_still=True)
    if marker:
        marker.camera = saved


if "--debug" in args:
    for f in (5, 137, 180, 255, 299):
        scene.frame_set(f)
        for n, who in people.items():
            rig = who["rig"]
            hand = rig.matrix_world @ rig.pose.bones["hand.R"].head / U
            print("DBG", f, n, tuple(round(v, 1) for v in phones[n].matrix_world.translation / U),
                  tuple(round(v, 1) for v in hand), [o.hide_render for o in phones[n].children])
    raise SystemExit
if STILL:
    render([a + (b - a) * 2 // 3 for _, a, b in SHOTS], os.path.join(out, "stills"))
    render([START["s7"] + 20], os.path.join(out, "stills-s7b"), ("s7", cams["s7b"][0]))
else:
    render(range(1, LAST + 1), os.path.join(out, "main"))
    render(range(START["s7"], END["s7"] + 1), os.path.join(out, "s7b"), ("s7", cams["s7b"][0]))
