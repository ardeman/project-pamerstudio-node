// Prepares public/ and renders the reel in both languages to ../out/reel/.
// Usage: node krida/reel/render.mjs [id|en]

import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const run = (cmd, args) => execFileSync(cmd, args, { cwd: here, stdio: 'inherit' })

if (!existsSync(`${here}node_modules`)) run('npm', ['install', '--no-audit', '--no-fund'])
run('node', ['prepare.mjs'])
const langs = process.argv[2] ? [process.argv[2]] : ['id', 'en']
for (const l of langs) {
  run('npx', ['remotion', 'render', `KridaReel${l.toUpperCase()}`, `../out/reel/krida-reel-${l}.mp4`])
}
