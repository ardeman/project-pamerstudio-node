# Named poses for the voxel cast, so every shot reuses the same acting.
# A pose sets every bone (others go back to rest), the hand shapes, and
# optionally the expression. Angles in degrees; axes as in voxel.py.
#   poses.apply(p1, "point", 10)   # key the whole pose at frame 10
#   poses.walk(p3, 40, steps=4)    # a walk cycle from frame 40

import voxel

REST = {bone: (0, 0, 0) for bone in voxel.BONES if bone != "root"}

POSES = {
    "idle": {},
    # Right arm straight at the camera, a little twist into it.
    "point": {
        "upperarm.R": (-85, 0, -8),
        "forearm.R": (-5, 0, 0),
        "chest": (0, 10, 0),
        "head": (0, 6, 0),
        "hands": ("open", "point"),
    },
    # Phone held low in both hands, looking down at it.
    "hold_phone": {
        "upperarm.L": (-15, 0, 12),
        "upperarm.R": (-15, 0, -12),
        "forearm.L": (-70, 0, 0),
        "forearm.R": (-70, 0, 0),
        "head": (14, 0, 0),
        "hands": ("fist", "fist"),
    },
    # Phone up at the camera, showing the screen.
    "show_phone": {
        "upperarm.R": (-70, 0, -12),
        "forearm.R": (-105, 0, 0),
        "hand.R": (0, 180, 0),  # twist, so the screen faces the camera
        "chest": (0, 8, 0),
        "head": (0, 6, -4),
        "hands": ("open", "fist"),
    },
    # Phone up in the right hand, the left hand points ahead.
    "show_point": {
        "upperarm.R": (-70, 0, -12),
        "forearm.R": (-105, 0, 0),
        "hand.R": (0, 180, 0),
        "upperarm.L": (-85, 0, 8),
        "forearm.L": (-5, 0, 0),
        "chest": (0, -10, 0),
        "head": (0, -6, 0),
        "hands": ("point", "fist"),
    },
    "laugh": {
        "head": (-16, 0, 0),
        "chest": (-6, 0, 0),
        "upperarm.L": (0, 0, -18),
        "upperarm.R": (0, 0, 18),
        "forearm.L": (-20, 0, 0),
        "forearm.R": (-20, 0, 0),
        "hands": ("open", "open"),
    },
    # The loser: palms up beside the face, head down. (Chibi arms are too short
    # to reach across the face, so the pose reads as "nooo" instead.)
    "despair": {
        "upperarm.L": (-75, 0, 42),
        "upperarm.R": (-75, 0, -42),
        "forearm.L": (-115, 0, 0),
        "forearm.R": (-115, 0, 0),
        "head": (20, 0, 0),
        "chest": (10, 0, 0),
        "hands": ("open", "open"),
    },
    "wave": {
        "upperarm.R": (0, 0, 155),
        "forearm.R": (0, 0, 15),
        "head": (0, 0, -6),
        "hands": ("open", "open"),
    },
    "cheer": {
        "upperarm.L": (0, 0, -155),
        "upperarm.R": (0, 0, 155),
        "head": (-10, 0, 0),
        "hands": ("fist", "fist"),
    },
    "shrug": {
        "upperarm.L": (0, 0, -25),
        "upperarm.R": (0, 0, 25),
        "forearm.L": (-70, 0, 0),
        "forearm.R": (-70, 0, 0),
        "head": (0, 0, 10),
        "hands": ("open", "open"),
    },
    # Washing dishes at a sink in front.
    "wash": {
        "upperarm.L": (-25, 0, 10),
        "upperarm.R": (-25, 0, -10),
        "forearm.L": (-55, 0, 0),
        "forearm.R": (-55, 0, 0),
        "chest": (12, 0, 0),
        "head": (18, 0, 0),
        "hands": ("open", "open"),
    },
    # Sitting on the mat, legs out in front.
    "sit": {
        "thigh.L": (-90, 0, 0),
        "thigh.R": (-90, 0, 0),
        "upperarm.L": (-20, 0, 0),
        "upperarm.R": (-20, 0, 0),
        "lift": -3,
        "hands": ("open", "open"),
    },
    # Sitting with the phone in both hands.
    "sit_phone": {
        "thigh.L": (-90, 0, 0),
        "thigh.R": (-90, 0, 0),
        "upperarm.L": (-15, 0, 12),
        "upperarm.R": (-15, 0, -12),
        "forearm.L": (-70, 0, 0),
        "forearm.R": (-70, 0, 0),
        "head": (16, 0, 0),
        "lift": -3,
        "hands": ("fist", "fist"),
    },
}


def apply(who, name, frame, face=None, **overrides):
    """Keys pose `name` at `frame`; `overrides` replace single bones, `face` sets the expression."""
    pose = {**REST, "lift": 0, "hands": ("open", "open"), **POSES[name], **overrides}
    left, right = pose.pop("hands")
    voxel.hand(who, "L", left, frame)
    voxel.hand(who, "R", right, frame)
    voxel.pose(who, frame, **pose)
    if face:
        voxel.expression(who, face, frame)


SIT = {"thigh.L": (-90, 0, 0), "thigh.R": (-90, 0, 0), "lift": -3}


def sit(who, name, frame, face=None, **overrides):
    """Like `apply`, but seated on the mat."""
    apply(who, name, frame, face, **{**SIT, **overrides})


def talk(who, start, end, face="talk", rest="neutral", every=3):
    """Flaps the mouth between `face` and `rest` from `start` to `end`, then rests."""
    for n, f in enumerate(range(start, end, every)):
        voxel.expression(who, face if n % 2 == 0 else rest, f)
    voxel.expression(who, rest, end)


def walk(who, start, steps=4, frames=6, stride=4, origin=(0, 0)):
    """A walk forward (the way the character faces): `steps` steps of `frames`
    frames, `stride` base units each, starting at `origin` (x, forward)."""
    x, forward = origin
    for i in range(steps + 1):
        f = start + i * frames
        lead = 1 if i % 2 else -1  # which leg is in front
        if i == steps:
            apply(who, "idle", f, move=(x, forward + i * stride))
            break
        apply(
            who,
            "idle",
            f,
            move=(x, forward + i * stride),
            **{
                "thigh.L": (-25 * lead, 0, 0),
                "thigh.R": (25 * lead, 0, 0),
                "shin.L": (30 if lead < 0 else 0, 0, 0),
                "shin.R": (30 if lead > 0 else 0, 0, 0),
                "upperarm.L": (22 * lead, 0, 0),
                "upperarm.R": (-22 * lead, 0, 0),
                "forearm.L": (-15, 0, 0),
                "forearm.R": (-15, 0, 0),
            },
        )
        # Passing position halfway: legs together, body up.
        voxel.pose(who, f + frames // 2, lift=0.6)
