# The one timeline of "Sinyal SOS": shots, voice lines, sound effects and the
# music bed, in frames at 30 fps. shots.py animates from it (including the lip
# sync, which follows the loudness of each voice file) and animatic.py mixes
# the sound from it, so picture and sound can't drift apart.
# Plain Python: no Blender needed.

import glob
import os
import struct
import subprocess

FPS = 30
SHOTS = [  # name, first frame, last frame
    ("s0", 1, 15),  # 0.5 s  dapur teaser
    ("s1", 16, 89),  # 2.5 s  typing; P1 asks aloud, the uncle's "Nggak!" lands
    ("s2", 90, 183),  # 3.1 s  P1 hears "di sini sinyalnya jelek", then: "Siapa bilang?"
    ("s3", 184, 207),  # 0.8 s  airplane mode
    ("s4", 208, 291),  # 2.8 s  P2: "Yang kalah cuci piring!", P1: "Deal."
    ("s5", 292, 336),  # 1.5 s  the two-line clear
    ("s6", 337, 382),  # 1.5 s  P3: "Ikut dong!", P4: "Aku juga!"
    ("s7", 383, 418),  # 1.2 s  split: P2 out, P1 wins
    ("s8", 419, 466),  # 1.6 s  sink, tilt to the pile, loop
]
START = {name: a for name, a, _ in SHOTS}
END = {name: b for name, _, b in SHOTS}
LAST = SHOTS[-1][2]

AUDIO = os.path.join(os.path.dirname(__file__), "..", "..", "audio", "shorts", "sinyal-sos")

# Voice lines: (file prefix, who, first frame, face while talking, face at rest).
# `who` None is off screen.
LINES = [
    ("p1-tanya", "P1", START["s1"] + 2, "talk", "neutral"),
    ("om-nggak", None, START["s1"] + 62, None, None),
    ("p1-siapa-bilang", "P1", START["s2"] + 58, "talk", "smirk"),
    ("p2-taruhan", "P2", START["s4"] + 4, "talk", "smirk"),
    ("p1-deal", "P1", START["s4"] + 60, "talk", "smirk"),
    ("p3-ikut", "P3", START["s6"] - 6, "talk", "happy"),
    ("p4-juga", "P4", START["s6"] + 12, "talk", "happy"),
]

# Sound effects: (file prefix, first frame, gain in dB).
SFX = [
    ("plates", START["s0"], -4),
    ("typing", START["s1"], -6),
    ("toggle", START["s3"] + 8, -4),
    ("connect", START["s4"] + 8, -6),
    ("tap", START["s5"], -8),
    ("hit", START["s5"] + 24, -2),
    ("connect", START["s6"] + 20, -8),
    ("connect", START["s6"] + 26, -8),
    ("win", START["s7"], -4),
    ("plates", START["s8"] + 18, -6),
]
MUSIC = ("music-bed", 1, -16)


def audio_file(prefix):
    """The generated file for `prefix` (names carry a content hash after the prefix)."""
    found = sorted(glob.glob(os.path.join(AUDIO, f"{prefix}-*.mp3")), key=os.path.getmtime)
    if not found:
        raise FileNotFoundError(f"no audio for {prefix} in {AUDIO}")
    return found[-1]


def loudness(path, rate=8000):
    """Loudness per video frame (0..1, RMS) of an audio file."""
    raw = subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", str(rate), "-f", "s16le", "-"],
        check=True,
        capture_output=True,
    ).stdout
    samples = struct.unpack(f"<{len(raw) // 2}h", raw)
    step = rate // FPS
    frames = []
    for i in range(0, len(samples), step):
        chunk = samples[i : i + step]
        frames.append((sum(s * s for s in chunk) / max(1, len(chunk))) ** 0.5 / 32768)
    return frames


def mouth(path, threshold=0.22, hold=2, flap=5):
    """Open (True) or shut per frame, from loudness. Runs shorter than `hold`
    frames are smoothed away; then long opens shut for one frame every `flap`
    frames, so fast speech reads as talking rather than a held "O"."""
    level = loudness(path)
    peak = max(level) or 1
    out = [v / peak > threshold for v in level]
    for i in range(1, len(out) - hold):
        if out[i] != out[i - 1] and all(out[j] == out[i - 1] for j in range(i + 1, i + 1 + hold)):
            out[i] = out[i - 1]
    run = 0
    for i, s in enumerate(out):
        run = run + 1 if s else 0
        if run > 0 and run % flap == 0 and i + 1 < len(out) and out[i + 1]:
            out[i] = False
            run = 0
    return out


# On-screen text: (text, first frame, last frame, style). Styles live in
# animatic.py; all of them stay inside the platforms' safe area (clear of the
# top bar, the right-hand buttons and the caption at the bottom).
TEXT = [
    ("Siapa yang bakal nyuci ini?", START["s0"], END["s0"], "hook"),
    ("NGGAK!", START["s1"] + 62, START["s2"] + 8, "shout"),
    ("POV: tahun baru di rumah nenek, sinyal jelek", START["s2"] + 9, END["s2"], "pov"),
    ("4 HP · 1 meja · 0 kuota", START["s6"] + 6, END["s6"], "chips"),
    ("KALAH", START["s7"], END["s7"], "lose"),
    ("MENANG", START["s7"], END["s7"], "win"),
]

# Subtitles for the spoken lines, so the short also works with the sound off.
SUBTITLES = {
    "p1-tanya": "Di sini bisa mabar nggak sih?",
    "om-nggak": "Nggak! Di sini sinyalnya jelek!",
    "p1-siapa-bilang": "Siapa bilang?",
    "p2-taruhan": "Yang kalah cuci piring!",
    "p1-deal": "Deal.",
    "p3-ikut": "Ikut dong!",
    "p4-juga": "Aku juga!",
}

# Shot 5: P1's real screen, almost full frame, over the two phones.
PIP = ("balok-guest-3", 68.9, START["s5"], END["s5"])
