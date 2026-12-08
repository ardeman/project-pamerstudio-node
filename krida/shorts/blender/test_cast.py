# Cast and pose test: the four cousins side by side in two sets of poses, and
# P3 mid-walk. Writes PNG stills.
#   blender -b -P krida/shorts/blender/test_cast.py -- <out dir>

import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
import cast  # noqa: E402
import poses  # noqa: E402
import voxel  # noqa: E402

out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/tmp/krida-cast"
os.makedirs(out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x, scene.render.resolution_y = 1280, 720
scene.frame_start, scene.frame_end = 1, 80

world = bpy.data.worlds.new("sky")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.93, 0.80, 0.62, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9
scene.world = world
voxel.slab("floor", (-40, -20, -1), (40, 20, 0), "#D9B98F")
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.2
sun.data.angle = math.radians(12)
sun.data.color = (1.0, 0.93, 0.82)
sun.rotation_euler = (math.radians(50), math.radians(-10), math.radians(-35))
scene.collection.objects.link(sun)

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.lens = 40
cam.location = (0.4, -5.2, 1.2)
scene.collection.objects.link(cam)
target = bpy.data.objects.new("target", None)
target.location = (0, 0, 0.6)
scene.collection.objects.link(target)
cam.constraints.new("TRACK_TO").target = target
scene.camera = cam

people = {name: cast.build(name) for name in ("P1", "P2", "P3", "P4")}
for x, who in zip((-1.6, -0.55, 0.5, 1.5), people.values()):
    who["rig"].location = (x, 0, 0)

# Frame 1: point, hold phone, cheer, wave. Frame 20: laugh, cover face, sit, wash.
A = {"P1": ("point", "smirk"), "P2": ("hold_phone", "neutral"), "P3": ("cheer", "happy"), "P4": ("wave", "happy")}
B = {"P1": ("laugh", "laugh"), "P2": ("despair", "sad"), "P3": ("sit_phone", "happy"), "P4": ("wash", "sad")}
for name, (pose, face) in A.items():
    poses.apply(people[name], pose, 1, face=face)
for name, (pose, face) in B.items():
    poses.apply(people[name], pose, 20, face=face)
# P3 walks toward the camera from frame 40.
poses.walk(people["P3"], 40, steps=4)

for frame in (1, 20, 43):
    scene.frame_set(frame)
    scene.render.filepath = f"{out}/cast{frame:03d}.png"
    bpy.ops.render.render(write_still=True)
