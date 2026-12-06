// Fills public/ for Remotion from real sources, so no media is committed:
// board art cropped from the app repo's store screenshots, the brand die and
// wordmark from the app repo, and the in-game music and effects from ../out.

import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { app } from '../scripts/app.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const pub = join(here, 'public')
const shots = join(app, 'docs/brand/store/screenshots')

// Board picture inside each game card on the 2622x1206 menu screenshots.
// Two-line titles (ular, perang kapal) push the picture down.
const art = [
  ['01-congklak-menu', 'congklak', '572:470:296:388'],
  ['03-ular-menu', 'ular', '572:430:296:440'],
  ['04-ludo-menu', 'ludo', '572:470:296:388'],
  ['05-perangkapal-menu', 'perangkapal', '572:470:296:452'],
  ['06-gaple-menu', 'gaple', '572:470:296:388'],
]
const sounds = ['bgm', 'sfx_die', 'sfx_tap', 'sfx_sow', 'sfx_win']

const need = (p, hint) => {
  if (!existsSync(p)) throw new Error(`Missing ${p}${hint ? ` (${hint})` : ''}`)
  return p
}
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args])

rmSync(pub, { recursive: true, force: true })
for (const d of ['shots', 'audio']) mkdirSync(join(pub, d), { recursive: true })

for (const [file, name, crop] of art) {
  ffmpeg('-i', need(join(shots, `${file}.png`)), '-vf', `crop=${crop}`, join(pub, `shots/art-${name}.png`))
}
cpSync(need(join(shots, '02-congklak-game.png')), join(pub, 'shots/congklak-game.png'))
// Simulator capture of ular tangga in portrait; the store set is landscape only.
cpSync(join(here, 'assets/ular-portrait.jpg'), join(pub, 'shots/ular-portrait.jpg'))
for (const f of ['die.svg', 'wordmark.svg']) cpSync(need(join(app, 'docs/brand', f)), join(pub, f))
for (const s of sounds) {
  cpSync(need(join(here, '../out', `${s}.m4a`), 'run krida/scripts/export.mjs'), join(pub, `audio/${s}.m4a`))
}
console.log(`public/ ready from ${app}`)
