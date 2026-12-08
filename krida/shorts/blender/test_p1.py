# Style test: P1 alone, pointing and laughing (panel 4's beat), a few frames.
#   blender -b -P krida/shorts/blender/test_p1.py -- <out dir>

import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
import voxel  # noqa: E402

out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/tmp/krida-p1"
os.makedirs(out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x, scene.render.resolution_y = 540, 960
scene.render.fps = 24
scene.frame_start, scene.frame_end = 1, 48

# Warm afternoon world and a floor.
world = bpy.data.worlds.new("sky")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.93, 0.80, 0.62, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9
scene.world = world
floor = {}
voxel.box(floor, -14, 14, -14, 14, -1, 0, "#D9B98F")
voxel.mesh("floor", floor)

sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.2
sun.data.angle = math.radians(12)
sun.data.color = (1.0, 0.93, 0.82)
sun.rotation_euler = (math.radians(50), math.radians(-10), math.radians(-35))
scene.collection.objects.link(sun)

rig, faces = voxel.character("P1", shirt="#E86A8E", pants="#4A6FA5", hair="#2B2430", streak="#FF6FA8", long_hair=True)

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.lens = 50
cam.location = (0.9, -3.6, 1.0)
scene.collection.objects.link(cam)
target = bpy.data.objects.new("target", None)
target.location = (0, 0, 0.7)
scene.collection.objects.link(target)
track = cam.constraints.new("TRACK_TO")
track.target = target
scene.camera = cam

# Beat: smirk, raise the right arm to point at the camera, burst out laughing, bounce.
P = voxel.pose
voxel.expression(faces, "smirk", 1)
P(rig, 1, **{"upperarm.R": (0, 0, 0), "forearm.R": (0, 0, 0), "chest": (0, 0, 0), "head": (0, 0, 0), "lift": 0})
P(rig, 10, **{"upperarm.R": (-80, 0, -10), "forearm.R": (-10, 0, 0), "chest": (0, 10, 0), "head": (0, 8, 0)})
voxel.expression(faces, "laugh", 14)
P(rig, 16, head=(-14, 8, 0), chest=(-6, 10, 0), lift=0.6)
P(rig, 20, lift=0)
P(rig, 24, head=(-10, 8, 0), lift=0.6)
P(rig, 28, lift=0)
voxel.expression(faces, "happy", 30)
P(rig, 34, **{"upperarm.R": (-20, 0, -5), "head": (0, 0, 0), "chest": (0, 0, 0)})

for frame in (1, 10, 18, 34):
    scene.frame_set(frame)
    scene.render.filepath = f"{out}/f{frame:03d}.png"
    bpy.ops.render.render(write_still=True)
