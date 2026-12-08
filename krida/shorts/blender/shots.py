# "Sinyal SOS": the nine shots of short-sinyal-sos.md on one timeline (see
# timeline.py, 30 fps). Timeline markers switch the camera per shot. Shot 7
# is a split screen: the main pass films P2, a second pass films P1. Shots 1
# and 3 are close-ups of P1's phone whose screens the edit replaces.
# Phone screens play the real Balok recordings, cut to the timeline; mouths
# follow the loudness of the voice files.
#   blender -b -P krida/shorts/blender/shots.py -- <out dir> [--preview] [--still]
# --preview renders 540x960 with few samples; --still renders one frame per shot;
# --only=s1,s3 re-renders just those shots into an existing render.
# Then: python3 krida/shorts/blender/animatic.py <out dir>

import math
import os
import subprocess
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(__file__)
sys.path.insert(0, HERE)
import cast  # noqa: E402
import timeline  # noqa: E402
import poses  # noqa: E402
import screens  # noqa: E402
import sets  # noqa: E402
import voxel  # noqa: E402
from voxel import U  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
out = next((a for a in args if not a.startswith("--")), "/tmp/krida-shots")
PREVIEW = "--preview" in args
STILL = "--still" in args
# --only s1,s3 renders just those shots, e.g. after a fix.
ONLY = next((a.split("=", 1)[1].split(",") for a in args if a.startswith("--only=")), None)
os.makedirs(out, exist_ok=True)

FPS, SHOTS, START, END, LAST = timeline.FPS, timeline.SHOTS, timeline.START, timeline.END, timeline.LAST

# ---- Phone screens: one video per phone, cut to the global timeline --------

CLIPS = os.path.join(HERE, "..", "..", "promo", "clips")
SCREENS = os.path.join(HERE, "..", "..", "out", "shorts", "screens")
# Segments in timeline order: ("clip", recording, start second, seconds), or a
# drawn screen: ("typing", frames) for shot 1, ("airplane", frames, flip frame)
# for shot 3. P1 is the winner (host of game 2), P2 the loser; shots 5-6 use
# game 3, where the guest's phone shows the two-line clear.
def _sec(a, b):
    return (START[b] - START[a]) / FPS


_CLEAR = ("balok-guest-3", 68.9)  # P1's phone in game 3 (also the shot 5 PiP)
TIMELINE = {
    "P1": [
        ("clip", "balok-host-2", 0.0, (START["s1"] - 1) / FPS),
        ("typing", END["s1"] - START["s1"] + 1),
        ("clip", "balok-host-2", 0.5, _sec("s2", "s3")),
        ("airplane", END["s3"] - START["s3"] + 1, 8),
        ("clip", "balok-host-2", 3.0, _sec("s4", "s5")),
        ("clip", *_CLEAR, _sec("s5", "s7")),
        ("clip", "balok-host-2", 85.5, (LAST - START["s7"] + 1) / FPS),
    ],
    "P2": [
        ("clip", "balok-guest-2", 0.0, (START["s5"] - 1) / FPS),
        ("clip", "balok-host-3", 68.9, _sec("s5", "s7")),
        ("clip", "balok-guest-2", 85.5, (LAST - START["s7"] + 1) / FPS),
    ],
    "P3": [("clip", "balok-guest-2", 20.0, LAST / FPS)],
    "P4": [("clip", "balok-host-2", 20.0, LAST / FPS)],
}
QUESTION = "bisa mabar tanpa sinyal?"


def screen_video(who):
    cut = repr(TIMELINE[who]) + QUESTION
    path = os.path.abspath(os.path.join(SCREENS, f"{who}-{abs(hash(cut)) % 10**8:08d}.mp4"))
    if os.path.exists(path):
        return path
    os.makedirs(SCREENS, exist_ok=True)
    cmd, chains = ["ffmpeg", "-y", "-loglevel", "error"], []
    for n, seg in enumerate(TIMELINE[who]):
        if seg[0] == "clip":
            _, clip, at, length = seg
            frames = round(length * FPS)
            cmd += ["-ss", str(at), "-t", str(length), "-i", os.path.join(CLIPS, clip + ".mp4")]
        else:
            drawn = os.path.join(SCREENS, "drawn", f"{who}-{n}")
            clip = drawn + ".mp4"
            if seg[0] == "typing":
                screens.typing_clip(QUESTION, seg[1], drawn, FPS, clip)
            else:
                screens.airplane_clip(seg[1], seg[2], drawn, FPS, clip)
            cmd += ["-i", clip]
            frames = seg[1]
        # Trim to the exact frame count: seeking can add a frame or two per piece.
        chains.append(f"[{n}:v]scale={screens.W}:{screens.H},fps={FPS},setsar=1,trim=end_frame={frames},setpts=PTS-STARTPTS[v{n}]")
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
# Shots 1-3: P1 asks; the uncle's answer lands on a gloomy P1, who then looks
# up at the camera: "Siapa bilang?".
poses.sit(P1, "sit_phone", 1, face="neutral")
poses.sit(P1, "sit_phone", s["s2"], face="sad", head=(22, 0, 0))
poses.sit(P1, "sit_phone", s["s2"] + 48, face="sad", head=(22, 0, 0))
poses.sit(P1, "sit_phone", s["s2"] + 54, face="smirk", head=(0, 0, 0))
poses.sit(P1, "sit_phone", s["s3"], face="smirk")
poses.sit(P2, "sit_phone", 1, face="neutral")

# Shot 4: P2 swivels to the camera, shows the joined room and points at P1:
# "Yang kalah cuci piring!" Then turns back; P1 nods: "Deal."
poses.sit(P2, "sit_phone", s["s4"], face="neutral")
for f, turn in ((s["s4"], TURN2), (s["s4"] + 6, -15), (s["s4"] + 52, -15), (s["s4"] + 58, TURN2)):
    put(P2, SEAT2, turn, f)
poses.sit(P2, "show_phone", s["s4"] + 6, face="smirk")
poses.sit(P2, "show_phone", s["s4"] + 20)
poses.sit(P2, "show_point", s["s4"] + 26)
poses.sit(P2, "show_point", s["s4"] + 52)
poses.sit(P2, "sit_phone", s["s4"] + 58, face="smirk")
poses.sit(P1, "sit_phone", s["s4"], face="smirk", head=(0, -20, 0))
poses.sit(P1, "sit_phone", s["s4"] + 52, head=(-6, -30, 0))
poses.sit(P1, "sit_phone", s["s4"] + 64, head=(10, -30, 0))
poses.sit(P1, "sit_phone", s["s4"] + 70, head=(-4, -30, 0))

# Shot 5: both play; the clear lands near the middle of the shot.
poses.sit(P1, "sit_phone", s["s5"], face="neutral")
poses.sit(P2, "sit_phone", s["s5"], face="neutral")
poses.sit(P1, "sit_phone", s["s5"] + 24, face="laugh", head=(-8, 0, 0))
poses.sit(P2, "sit_phone", s["s5"] + 24, face="sad")

# Shot 6: P3 and P4 walk in from both sides, phones up, calling "Ikut dong!".
poses.sit(P1, "sit_phone", s["s6"], face="happy")
poses.sit(P2, "sit_phone", s["s6"], face="neutral")
for who, start, stop, turn_in, turn_end in ((P3, LEFT_IN, LEFT_STOP, 90, 25), (P4, RIGHT_IN, RIGHT_STOP, -90, -25)):
    poses.apply(who, "idle", 1)
    put(who, start, turn_in, s["s6"])
    poses.walk(who, s["s6"], steps=4, frames=5, stride=0)
    put(who, stop, turn_in, s["s6"] + 20)
    put(who, stop, turn_end, s["s6"] + 24)
    poses.apply(who, "show_phone", s["s6"] + 22, face="happy")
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

# Shots 1 and 3 film from P1's eyes, so P1's own head (hair included) would
# block the screen: shrink it to nothing there. Scaling the bone leaves the
# face keys alone.
head = P1["rig"].pose.bones["head"]
for f, size in ((1, 1), (s["s1"], 0.001), (s["s2"], 1), (s["s3"], 0.001), (s["s4"], 1)):
    head.scale = (size, size, size)
    head.keyframe_insert("scale", frame=f)
for fc in sets._curves(P1["rig"]):
    if fc.data_path == 'pose.bones["head"].scale':
        for kp in fc.keyframe_points:
            kp.interpolation = "CONSTANT"

# ---- Lip sync: mouths follow each voice file, frame by frame ----------------
for prefix, name, first, talk_face, rest_face in timeline.LINES:
    if not name:
        continue
    states = timeline.mouth(timeline.audio_file(prefix))
    for i, open_ in enumerate(states):
        voxel.expression(people[name], talk_face if open_ else rest_face, first + i)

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

# Shots 1 and 3: P1's view straight down at the screen, image upright.
for name in ("s1", "s3"):
    cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    cam.data.lens = 24
    scene.collection.objects.link(cam)
    scene.frame_set(START[name] + 4)
    m = phones["P1"].matrix_world.to_3x3().normalized()
    back = m @ Vector((0, -1, 0))  # out of the screen
    up = m @ Vector((0, 0, -1))  # toward the image's top
    side = up.cross(back)
    rot = Matrix((side, up, back)).transposed()
    cam.matrix_world = Matrix.Translation(phones["P1"].matrix_world.translation + back * 5 * U) @ rot.to_4x4()
    cams[name] = (cam, None)

cam, tgt = cams["s2"] = camera("s2", lens=40)
h = head_of(P1, START["s2"] + 60)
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
elif ONLY:  # re-render some shots into an existing render
    for name in ONLY:
        render(range(START[name], END[name] + 1), os.path.join(out, "main"))
        if name == "s7":
            render(range(START["s7"], END["s7"] + 1), os.path.join(out, "s7b"), ("s7", cams["s7b"][0]))
else:
    render(range(1, LAST + 1), os.path.join(out, "main"))
    render(range(START["s7"], END["s7"] + 1), os.path.join(out, "s7b"), ("s7", cams["s7b"][0]))
