# Joins the frames from shots.py into one mp4 with sound and text: shot 7
# becomes a split screen (P2 on top, P1 below); the voices, effects, music bed,
# on-screen text and subtitles are placed from timeline.py. Text is drawn as
# transparent images by headless Chrome (this ffmpeg has no text filter).
#   python3 krida/shorts/blender/animatic.py krida/out/shorts/anim

import html
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(__file__))
import screens  # noqa: E402
import timeline as t  # noqa: E402

folder = sys.argv[1] if len(sys.argv) > 1 else "krida/out/shorts/anim"
a7, b7 = t.START["s7"], t.END["s7"]
seconds = t.LAST / t.FPS

# Picture: before shot 7, the split, after it. Halves keep the upper middle of each frame.
crop = "crop=iw:ih/2:0:ih/8"
video = (
    f"[0]split=3[a][m][c];"
    f"[a]trim=start_frame=0:end_frame={a7 - 1},setpts=PTS-STARTPTS[pre];"
    f"[m]trim=start_frame={a7 - 1}:end_frame={b7},setpts=PTS-STARTPTS,{crop}[top];"
    f"[1]{crop},setpts=PTS-STARTPTS[bot];[top][bot]vstack[split];"
    f"[c]trim=start_frame={b7},setpts=PTS-STARTPTS[post];"
    f"[pre][split][post]concat=n=3:v=1,format=yuv420p[v]"
)

# Sound: every cue delayed to its frame, then summed without normalising.
cues = [(prefix, first, 0) for prefix, _, first, _, _ in t.LINES]
cues += t.SFX + [t.MUSIC]
inputs, chains = [], []
for n, (prefix, first, gain) in enumerate(cues):
    inputs += ["-i", t.audio_file(prefix)]
    ms = round((first - 1) / t.FPS * 1000)
    chains.append(f"[{n + 2}:a]aresample=48000,volume={gain}dB,adelay={ms}:all=1[s{n}]")
mixed = "".join(f"[s{n}]" for n in range(len(cues)))
audio = ";".join(chains) + f";{mixed}amix=inputs={len(cues)}:normalize=0,atrim=0:{seconds},alimiter=limit=0.95[a]"

# Text: one transparent image per item, laid over the picture on its frames.
# One sticker look throughout: bold type on solid rounded shapes with a soft
# shadow. Sizes in vw, so any render size works.
FONT = "font-family:'Arial Black',Impact,sans-serif"
UI = "font-family:-apple-system,Helvetica,Arial,sans-serif;font-weight:800"
SHADOW = "box-shadow:0 1.2vw 3vw #0007"
ICONS = {
    "HP": '<svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="18" r="1.3" fill="currentColor"/></svg>',
    "meja": '<svg viewBox="0 0 24 24"><path d="M2 8h20M5 8v11M19 8v11M5 13h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    "kuota": '<svg viewBox="0 0 24 24"><g fill="currentColor"><rect x="3" y="15" width="3" height="5" rx="1"/><rect x="8" y="11" width="3" height="9" rx="1"/><rect x="13" y="7" width="3" height="13" rx="1"/><rect x="18" y="3" width="3" height="17" rx="1"/></g><path d="M3 3l18 18" stroke="#E53935" stroke-width="2.6" stroke-linecap="round"/></svg>',
    "trophy": '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V17h3v3H8v-3h3v-2.1A5 5 0 0 1 8.3 12H8a4 4 0 0 1-4-4V5h3zm0 4H6v1a2 2 0 0 0 1 1.7zm10 0v2.7A2 2 0 0 0 18 8V7z"/></svg>',
    "x": '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#fff"/><path d="M8 8l8 8M16 8l-8 8" stroke="#C62828" stroke-width="2.8" stroke-linecap="round"/></svg>',
}


def icon(name, size):
    return f'<i style="display:inline-flex;width:{size}vw;height:{size}vw">{ICONS[name]}</i>'


def block(words, style):
    """(CSS for the positioned box, inner HTML) for an item."""
    w = html.escape(words)
    if style == "hook":
        return ("top:19%", f'<b style="{FONT};font-size:8vw;line-height:1.15;color:#fff;background:#111d;padding:2vw 4vw;'
                f'border-radius:4vw;{SHADOW};display:inline-block">{w}</b>')
    if style == "shout":
        return ("top:36%", f'<b style="{FONT};font-size:17vw;color:#E53935;-webkit-text-stroke:1vw #fff;paint-order:stroke fill;'
                f'display:inline-block;transform:rotate(-6deg);text-shadow:0 1.5vw 3vw #0008">{w}</b>')
    if style == "pov":
        return ("top:12%", f'<b style="{UI};font-size:5.2vw;line-height:1.25;color:#fff;background:#000b;padding:1.8vw 3.4vw;'
                f'border-radius:3vw;display:inline-block">{w}</b>')
    if style == "chips":
        chips = []
        for part in words.split(" · "):
            key = next((k for k in ICONS if k in part.split()), None)
            chips.append(f'<span style="display:inline-flex;align-items:center;gap:1.4vw;{UI};font-size:5.6vw;color:#1d1d1f;'
                         f'background:#fff;padding:1.6vw 3.2vw;border-radius:8vw;{SHADOW};white-space:nowrap">'
                         f'{icon(key, 5.6) if key else ""}{html.escape(part)}</span>')
        return ("top:12%", f'<div style="display:flex;flex-wrap:wrap;gap:2vw;justify-content:center">{"".join(chips)}</div>')
    if style in ("lose", "win"):
        lose = style == "lose"
        look = ("color:#fff;background:linear-gradient(#EF5350,#C62828);transform:rotate(-4deg)" if lose else
                "color:#3a2600;background:linear-gradient(#FFE082,#FFB300);transform:rotate(3deg)")
        return ("top:4%" if lose else "top:53%",
                f'<span style="display:inline-flex;align-items:center;gap:2.4vw;{FONT};font-size:10vw;letter-spacing:0.3vw;'
                f'padding:1.6vw 5vw 1.6vw 3vw;border-radius:5vw;border:0.8vw solid #fff;{SHADOW};{look}">'
                f'{icon("x" if lose else "trophy", 10)}{w}</span>')
    if style == "sub":
        return ("top:68%", f'<b style="{UI};font-size:5.2vw;color:#fff;background:#000b;padding:1.3vw 3.2vw;'
                f'border-radius:2.4vw;display:inline-block">{w}</b>')
    raise ValueError(style)


width, height = map(int, subprocess.run(
    ["ffprobe", "-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x",
     os.path.join(folder, "main", "0001.png")], capture_output=True, text=True, check=True).stdout.strip().split("x"))

items = list(t.TEXT)
for prefix, _, first, _, _ in t.LINES:  # a subtitle spans the speech itself
    if prefix in t.SUBTITLES:
        talk = t.mouth(t.audio_file(prefix))
        on = [i for i, x in enumerate(talk) if x]
        items.append((t.SUBTITLES[prefix], first + on[0], first + on[-1] + 6, "sub"))

text_dir = os.path.join(folder, "text")
os.makedirs(text_dir, exist_ok=True)
pictures = []
for n, (words, first, last, style) in enumerate(items):
    where, inner = block(words, style)
    page = (f"<!doctype html><meta charset=utf-8><style>html,body{{margin:0;background:transparent}}"
            f"i svg{{width:100%;height:100%}}</style><div style='position:absolute;left:6%;width:76%;text-align:center;{where}'>"
            f"{inner}</div>")
    pictures.append((screens.png(page, os.path.join(text_dir, f"{n:02d}.png"), width, height, transparent=True), first, last))

# Shot 5: P1's real screen recording, almost full frame, with a white rim.
clip, at, pip_first, pip_last = t.PIP
pip_h = int(height * 0.74) // 2 * 2
pip_in = len(cues) + 2 + len(pictures)
pip = (f";[{pip_in}]scale=-2:{pip_h},pad=iw+12:ih+12:6:6:white,setpts=PTS-STARTPTS+{(pip_first - 1) / t.FPS}/TB[pip]")

overlay, last_label = pip, "[v]"
for n, (png, first, last) in enumerate(pictures):
    label = f"[t{n}]"
    overlay += f";{last_label}[{n + 2 + len(cues)}]overlay=enable='between(n,{first - 1},{last - 1})'{label}"
    last_label = label
overlay += (f";{last_label}[pip]overlay=x=(W-w)/2-W*0.04:y=H*0.1:eof_action=pass:"
            f"enable='between(n,{pip_first - 1},{pip_last - 1})'[final]")
last_label = "[final]"

out = os.path.join(folder, "animatic.mp4")
subprocess.run(
    ["ffmpeg", "-y", "-loglevel", "error",
     "-framerate", str(t.FPS), "-start_number", "1", "-i", os.path.join(folder, "main", "%04d.png"),
     "-framerate", str(t.FPS), "-start_number", str(a7), "-i", os.path.join(folder, "s7b", "%04d.png"),
     *inputs,
     *[x for png, _, _ in pictures for x in ("-i", png)],
     "-ss", str(at), "-t", str((pip_last - pip_first + 1) / t.FPS), "-i", os.path.join(t.AUDIO, "..", "..", "..", "promo", "clips", clip + ".mp4"),
     "-filter_complex", video + ";" + audio + overlay,
     "-map", last_label, "-map", "[a]", "-c:v", "libx264", "-crf", "20", "-c:a", "aac", "-b:a", "160k",
     "-shortest", out],
    check=True,
)
print(out)
