# Set test: the teras with the four cousins (shot 6) and the dapur, empty
# (shot 0) and with P2 at the sink (shot 8). Writes PNG stills.
#   blender -b -P krida/shorts/blender/test_sets.py -- <out dir>

import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
import cast  # noqa: E402
import poses  # noqa: E402
import sets  # noqa: E402
from voxel import U  # noqa: E402

out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/tmp/krida-sets"
os.makedirs(out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x, scene.render.resolution_y = 1080, 1920
scene.frame_start, scene.frame_end = 1, 40

world = bpy.data.worlds.new("sky")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.85, 0.78, 0.66, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.8
scene.world = world

DAPUR = (400, 0, 0)  # far from the teras, so the two never share a frame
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
window = light("window", "AREA", 600, ((DAPUR[0]) * U, 18 * U, 50 * U), (-40, 0, 0), (0.85, 0.92, 1.0), 1.4)
fill = light("fill", "AREA", 250, ((DAPUR[0] + 10) * U, -60 * U, 40 * U), (70, 0, 0), size=3)

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
scene.camera = cam
target = bpy.data.objects.new("target", None)
scene.collection.objects.link(target)
cam.constraints.new("TRACK_TO").target = target


def place(who, anchor, base=(0, 0, 0)):
    (x, y, z), turn = anchor
    who["rig"].location = ((x + base[0]) * U, (y + base[1]) * U, (z + base[2]) * U)
    who["rig"].rotation_euler = (0, 0, math.radians(turn))


people = {name: cast.build(name) for name in ("P1", "P2", "P3", "P4")}
a = teras["anchors"]
place(people["P1"], a["seat_P1"])
place(people["P2"], a["seat_P2"])
place(people["P3"], ((-24, -14, 0), 20))
place(people["P4"], ((24, -14, 0), -20))
poses.apply(people["P1"], "sit_phone", 1, face="smirk")
poses.apply(people["P2"], "sit_phone", 1, face="neutral")
poses.apply(people["P3"], "cheer", 1, face="happy")
poses.apply(people["P4"], "wave", 1, face="happy")

# Frame 20 onward: P2 moves to the sink; the others stay on the teras.
place(people["P2"], dapur["anchors"]["stand_P2"], DAPUR)
people["P2"]["rig"].keyframe_insert("location", frame=20)
people["P2"]["rig"].keyframe_insert("rotation_euler", frame=20)
poses.apply(people["P2"], "wash", 20, face="sad")


def shoot(frame, name, cam_at, look_at, lens, sun_on):
    scene.frame_set(frame)
    cam.location = tuple(v * U for v in cam_at)
    target.location = tuple(v * U for v in look_at)
    cam.data.lens = lens
    sun.hide_render = not sun_on
    window.hide_render = fill.hide_render = sun_on
    for obj in dapur["water"]:
        obj.hide_render = frame < 20
    scene.render.filepath = f"{out}/{name}.png"
    bpy.ops.render.render(write_still=True)


# The second key for P2 at frame 1 keeps the teras seat until frame 19.
place(people["P2"], a["seat_P2"])
people["P2"]["rig"].keyframe_insert("location", frame=1)
people["P2"]["rig"].keyframe_insert("rotation_euler", frame=1)
for fc in sets._curves(people["P2"]["rig"]):
    for kp in fc.keyframe_points:
        kp.interpolation = "CONSTANT"

shoot(1, "teras-ws", (0, -62, 58), (0, 0, 6), 24, True)
shoot(1, "dapur-ws", (DAPUR[0], -42, 24), (DAPUR[0], 14, 26), 24, False)
shoot(20, "dapur-ms", (DAPUR[0] - 16, -36, 22), (DAPUR[0] - 8, 8, 20), 24, False)
