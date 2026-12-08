# The short's four cousins. Shirt colours follow the seat colours in the app's
# lobby (seat 1 pink, 2 blue, 3 green, 4 purple): check them against the
# lobby before a final render.

import voxel

CAST = {
    "P1": dict(shirt="#E86A8E", pants="#4A6FA5", hair="#2B2430", streak="#FF6FA8", hair_style="long"),
    "P2": dict(shirt="#4A8FD8", pants="#3E4A5C", hair="#1F1A22", hair_style="short"),
    "P3": dict(shirt="#5BB37A", pants="#8A6A4A", hair="#3B2A20", hair_style="spiky", scale=0.85),
    "P4": dict(shirt="#9B6BD3", pants="#4A6FA5", hair="#2B2430", hair_style="buns", scale=0.9),
}


def build(name):
    return voxel.character(name, **CAST[name])
