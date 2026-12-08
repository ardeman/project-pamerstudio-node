// Assemble the ±15s “butuh penguji beta” short from existing vertical teaser
// segments (gameplay window cropped full-bleed). No paid APIs.
//   node bilahaksara/shorts/render-beta-tester.mjs
// Out: bilahaksara/out/shorts/beta-tester/final.mp4 + stills/

import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const outDir = join(root, 'out/shorts/beta-tester')
const stills = join(outDir, 'stills')
const work = join(outDir, 'work')
const segv = '/Users/arde/Documents/github/project-bilahaksara-godot/.tmp/campaign/segv'
const teaserAudio = join(segv, 'audio.m4a')
const font =
  '/Users/arde/Documents/github/project-bilahaksara-godot/assets/fonts/PixelifySans.ttf'
const py = join(outDir, '.venv/bin/python')

const W = 1080
const H = 1920
// Gameplay window only (see cards.py GAME_Y=656, h=608) — strip logo/footer chrome.
const CROP = 'crop=1080:608:0:656'
// 3× nearest zoom, center-crop to 9:16 (fills frame without mushy stretch).
const SCALE =
  `scale=3240:1824:flags=neighbor,crop=${W}:1824:(iw-${W})/2:0,` +
  `pad=${W}:${H}:0:(oh-ih)/2:0x140C22,setsar=1`

// audioAt = offset in segv/audio.m4a (same timeline as teaser vertical).
const shots = [
  { file: '06.mp4', take: 3.0, audioAt: 16.6 },
  { file: '09.mp4', take: 3.5, audioAt: 27.4 },
  { file: '12.mp4', take: 3.0, audioAt: 38.2 },
  { file: '15.mp4', take: 3.0, audioAt: 46.6 },
  { file: '06.mp4', take: 2.5, audioAt: 16.6 },
]

const overlays = [
  { t0: 0.0, t1: 2.4, lines: ['POV: game pixel Indo', 'lagi cari yang mau tes'] },
  { t0: 2.5, t1: 5.5, lines: ['Open-world', 'Android & iPhone'] },
  { t0: 5.6, t1: 8.4, lines: ['Era 1 gratis', 'cerita penuh di dalam'] },
  { t0: 8.5, t1: 11.4, lines: ['Cukup main sesekali', '· 14 hari ·'] },
  { t0: 11.5, t1: 14.9, lines: ['Pasang · main sesekali', 'jangan dihapus', 'Link di bio / komen'] },
]

function ff(...args) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' })
}

mkdirSync(work, { recursive: true })
mkdirSync(stills, { recursive: true })
if (!existsSync(font)) throw new Error(`Missing font: ${font}`)
if (!existsSync(join(segv, '06.mp4'))) throw new Error(`Missing segv clips under ${segv}`)
if (!existsSync(py)) throw new Error(`Missing Pillow venv at ${py} (python3 -m venv … && pip install Pillow)`)

if (!existsSync(teaserAudio)) throw new Error(`Missing teaser audio: ${teaserAudio}`)

const parts = []
const audioParts = []
shots.forEach((shot, i) => {
  const src = join(segv, shot.file)
  const part = join(work, `part-${String(i).padStart(2, '0')}.mp4`)
  const aPart = join(work, `apart-${String(i).padStart(2, '0')}.m4a`)
  ff(
    '-i',
    src,
    '-t',
    String(shot.take),
    '-vf',
    `${CROP},${SCALE},fps=30,format=yuv420p`,
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '18',
    part,
  )
  ff(
    '-ss',
    String(shot.audioAt),
    '-i',
    teaserAudio,
    '-t',
    String(shot.take),
    '-vn',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    aPart,
  )
  parts.push(part)
  audioParts.push(aPart)
})

const list = join(work, 'concat.txt')
writeFileSync(list, parts.map((p) => `file '${p}'`).join('\n') + '\n')
const bare = join(work, 'bare.mp4')
ff('-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', bare)

const alist = join(work, 'aconcat.txt')
writeFileSync(alist, audioParts.map((p) => `file '${p}'`).join('\n') + '\n')
const bed = join(work, 'bed.m4a')
ff('-f', 'concat', '-safe', '0', '-i', alist, '-c', 'copy', bed)

// Transparent PNG cards via Pillow (Homebrew ffmpeg has no drawtext).
const makeCards = `
from PIL import Image, ImageDraw, ImageFont
import json, os
font_path = ${JSON.stringify(font)}
out_dir = ${JSON.stringify(work)}
overlays = ${JSON.stringify(overlays)}
W, H = ${W}, ${H}
font = ImageFont.truetype(font_path, 54)
for i, ov in enumerate(overlays):
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    y = 320
    for line in ov['lines']:
        bbox = d.textbbox((0, 0), line, font=font)
        tw = bbox[2] - bbox[0]
        x = (W - tw) // 2
        # soft plate behind text
        pad = 18
        d.rounded_rectangle((x - pad, y - 8, x + tw + pad, y + 62), radius=14, fill=(10, 6, 20, 150))
        d.text((x + 3, y + 3), line, font=font, fill=(0, 0, 0, 200))
        d.text((x, y), line, font=font, fill=(255, 255, 255, 255))
        y += 78
    path = os.path.join(out_dir, f'card-{i}.png')
    img.save(path)
    print(path)
`
writeFileSync(join(work, 'make_cards.py'), makeCards)
execFileSync(py, [join(work, 'make_cards.py')], { stdio: 'inherit' })

const inputs = ['-i', bare]
overlays.forEach((_, i) => {
  inputs.push('-loop', '1', '-t', '15', '-i', join(work, `card-${i}.png`))
})
let filter = ''
overlays.forEach((ov, i) => {
  const inV = i === 0 ? '[0:v]' : `[v${i}]`
  const outV = i === overlays.length - 1 ? '[vout]' : `[v${i + 1}]`
  filter += `${inV}[${i + 1}:v]overlay=0:0:enable='between(t\\,${ov.t0}\\,${ov.t1})'${outV};`
})
filter = filter.replace(/;$/, '')

const silent = join(work, 'silent.mp4')
ff(
  ...inputs,
  '-filter_complex',
  filter,
  '-map',
  '[vout]',
  '-an',
  '-c:v',
  'libx264',
  '-preset',
  'fast',
  '-crf',
  '18',
  '-t',
  '15',
  silent,
)

const final = join(outDir, 'final.mp4')
ff(
  '-i',
  silent,
  '-i',
  bed,
  '-map',
  '0:v',
  '-map',
  '1:a',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-b:a',
  '160k',
  '-shortest',
  '-movflags',
  '+faststart',
  final,
)

;[0.8, 3.5, 7.0, 10.0, 13.0].forEach((t, i) => {
  ff('-ss', String(t), '-i', final, '-frames:v', '1', '-q:v', '2', join(stills, `beat-${i + 1}.jpg`))
})

console.log(`Wrote ${final}`)
console.log(`Stills → ${stills}`)
