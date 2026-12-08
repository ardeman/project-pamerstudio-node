# Drawn phone screens for the shots that aren't the Krida app: P1 typing a
# question (shot 1) and switching on airplane mode (shot 3). Generic phone UI
# with no brand or logo, drawn as HTML and photographed by headless Chrome,
# one picture per state. Plain Python: no Blender needed.

import html
import os
import subprocess
import tempfile

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
W, H = 360, 784  # about the recordings' aspect (1206 x 2622); even, for the encoder
_profile = tempfile.mkdtemp()


def png(page, path, width=W, height=H, transparent=False):
    """Photographs an HTML string at width x height."""
    src = path[:-4] + ".html"
    with open(src, "w") as f:
        f.write(page)
    cmd = [CHROME, "--headless", "--disable-gpu", f"--user-data-dir={_profile}", "--hide-scrollbars",
           f"--window-size={width},{height}", f"--screenshot={path}", "file://" + os.path.abspath(src)]
    if transparent:
        cmd.insert(3, "--default-background-color=00000000")
    subprocess.run(cmd, check=True, capture_output=True)
    return path


PLANE = ('<svg viewBox="0 0 24 24" width="{s}" height="{s}"><path fill="{c}" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2'
         'l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>')
BT = ('<svg viewBox="0 0 24 24" width="{s}" height="{s}"><path fill="none" stroke="{c}" stroke-width="2.2" stroke-linecap="round" '
      'stroke-linejoin="round" d="M7 7l10 10-5 5V2l5 5L7 17"/></svg>')
WIFI = ('<svg viewBox="0 0 24 24" width="{s}" height="{s}"><path fill="none" stroke="{c}" stroke-width="2.2" stroke-linecap="round" '
        'd="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.7 16a5 5 0 0 1 6.6 0"/><circle cx="12" cy="19.3" r="1.4" fill="{c}"/></svg>')
CELL = ('<svg viewBox="0 0 24 24" width="{s}" height="{s}"><g fill="{c}"><rect x="3" y="15" width="3" height="5" rx="1"/>'
        '<rect x="8" y="11" width="3" height="9" rx="1"/><rect x="13" y="7" width="3" height="13" rx="1"/>'
        '<rect x="18" y="3" width="3" height="17" rx="1"/></g></svg>')

BASE = """<!doctype html><meta charset=utf-8><style>
*{{box-sizing:border-box}}html,body{{margin:0;width:{w}px;height:{h}px;overflow:hidden;position:relative;font-family:-apple-system,Helvetica,Arial,sans-serif}}
.bar{{position:absolute;top:0;left:0;right:0;height:44px;display:flex;justify-content:space-between;align-items:center;padding:10px 40px 0;font-weight:600;font-size:14px}}
</style><body style="background:{bg};color:{fg}">{body}</body>"""


def _bar(right, fg):
    return f'<div class="bar" style="color:{fg}"><span>09.41</span><span style="display:flex;gap:6px;align-items:center">{right}</span></div>'


def typing(text):
    """A plain search field with `text` typed so far, and a keyboard."""
    keys = "".join(
        f'<div style="display:flex;gap:6px;justify-content:center;margin:8px 0">'
        + "".join(f'<div style="width:{w}px;height:40px;border-radius:6px;background:#fff;box-shadow:0 1px 0 #999;'
                  f'display:flex;align-items:center;justify-content:center;font-size:19px">{k}</div>' for k in row)
        + "</div>"
        for row, w in (("qwertyuiop", 29), ("asdfghjkl", 29), ("zxcvbnm", 29)))
    body = (
        _bar('<span style="font-size:13px;font-weight:500">Tanpa layanan</span>', "#111")
        + '<div style="position:absolute;top:84px;left:18px;right:18px;background:#e9e9ee;border-radius:14px;'
        'padding:14px 16px;font-size:21px;min-height:56px">'
        + html.escape(text)
        + '<span style="display:inline-block;width:2px;height:24px;background:#2f6cf6;vertical-align:-4px;margin-left:1px"></span></div>'
        + '<div style="position:absolute;bottom:0;left:0;right:0;height:300px;background:#d1d3d9;padding-top:12px">'
        + keys
        + '<div style="display:flex;gap:6px;justify-content:center;margin:8px 0"><div style="width:240px;height:40px;'
        'border-radius:6px;background:#fff;box-shadow:0 1px 0 #999"></div></div></div>'
    )
    return BASE.format(w=W, h=H, bg="#fff", fg="#111", body=body)


def quick_settings(airplane):
    """A quick-settings panel: airplane, cellular, Wi-Fi, Bluetooth."""

    def tile(icon, on, color):
        bg = color if on else "#ffffff2e"
        fg = "#fff"
        return (f'<div style="width:68px;height:68px;border-radius:50%;background:{bg};display:flex;'
                f'align-items:center;justify-content:center">{icon.format(s=34, c=fg)}</div>')

    right = PLANE.format(s=16, c="#fff") if airplane else '<span style="font-size:13px;font-weight:500">Tanpa layanan</span>'
    grid = (
        '<div style="position:absolute;top:110px;left:28px;width:178px;height:178px;border-radius:28px;background:#ffffff26;'
        'display:grid;grid-template-columns:1fr 1fr;place-items:center;padding:10px">'
        + tile(PLANE, airplane, "#ff9500")
        + tile(CELL, False, "#34c759")
        + tile(WIFI, False, "#2f6cf6")
        + tile(BT, True, "#2f6cf6")
        + "</div>"
        + '<div style="position:absolute;top:110px;left:220px;width:112px;height:178px;border-radius:28px;background:#ffffff26"></div>'
        + '<div style="position:absolute;top:304px;left:28px;width:304px;height:64px;border-radius:24px;background:#ffffff26"></div>'
    )
    body = _bar(right, "#fff") + grid
    return BASE.format(w=W, h=H, bg="linear-gradient(160deg,#3b3f4a,#1d1f26)", fg="#fff", body=body)


def sequence(pages, folder, fps, out):
    """An mp4 of exactly sum(frames) frames from (html, frames) pairs."""
    os.makedirs(folder, exist_ok=True)
    frame = 0
    for n, (page, frames) in enumerate(pages):
        still = png(page, os.path.join(folder, f"page{n:03d}.png"))
        for _ in range(frames):
            target = os.path.join(folder, f"f{frame:05d}.png")
            if os.path.lexists(target):
                os.remove(target)
            os.link(still, target)
            frame += 1
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", os.path.join(folder, "f%05d.png"),
                    "-frames:v", str(frame), "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "20", out], check=True)
    return out


def typing_clip(question, frames, folder, fps, out, start=4, per_char=2):
    """Types `question` a letter every `per_char` frames after `start` blank frames, then holds."""
    pages = [(typing(""), start)]
    for i in range(1, len(question) + 1):
        pages.append((typing(question[:i]), per_char))
    used = start + per_char * len(question)
    pages[-1] = (pages[-1][0], pages[-1][1] + max(1, frames - used))
    return sequence(pages, folder, fps, out)


def airplane_clip(frames, flip, folder, fps, out):
    """Quick settings with airplane mode off, switched on at frame `flip`."""
    return sequence([(quick_settings(False), flip), (quick_settings(True), frames - flip)], folder, fps, out)
