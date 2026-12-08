// Paid assets for the "Sinyal SOS di Rumah Nenek" short (short-sinyal-sos.md):
// voice lines, sound effects and a music bed from ElevenLabs, and, for the flat
// look only, the two places from fal.ai (Recraft, vector). People are never
// generated: they are drawn by us (flat SVG or voxel in Blender). Indonesian only
// (owner's decision for this short). Cached, so a re-run is free.
//   node krida/shorts/assets.mjs [--flat] [--dry-run]

import { dryRun as elevenDry, estimate as elevenEstimate, music, sfx, speak } from '../../shared/eleven.mjs'
import { estimate as falEstimate, picture } from '../../shared/fal.mjs'

const ROOT = new URL('../', import.meta.url).pathname
const audio = `${ROOT}audio/shorts/sinyal-sos`
const art = `${ROOT}art/shorts/sinyal-sos`
const flat = process.argv.includes('--flat')

// Native Indonesian voices from the voice library (as Catat Saja's cast).
const voices = {
  om: 'plgKUYgnlZ1DCNh54DwJ', // Dakocan
  p1: 'iWydkXKoiVtvdn4vLKp9', // Cahaya
  p2: 'q8qwd1jY2jS3AWOBeq25', // Pratama
  p3: 'JHaelifedLm9HxMzB9A5', // HK: young, energetic (P3 is a boy)
  p4: 'ffTJE9l3Kt2ipEM32UOc', // Aita
}
const lines = [
  ['p1-tanya', 'p1', 'Di sini bisa mabar nggak sih?'],
  ['om-nggak', 'om', 'Nggak! Di sini sinyalnya jelek!'],
  ['p1-siapa-bilang', 'p1', 'Siapa bilang?'],
  ['p2-taruhan', 'p2', 'Yang kalah cuci piring!'],
  ['p1-deal', 'p1', 'Deal.'],
  ['p3-ikut', 'p3', 'Ikut dong!'],
  ['p4-juga', 'p4', 'Aku juga!'],
]
const effects = {
  typing: { prompt: 'Fast thumb typing on a phone touch keyboard, soft clicks', seconds: 1 },
  plates: { prompt: 'A tall stack of ceramic plates clinking in a home kitchen', seconds: 1 },
  toggle: { prompt: 'A single crisp phone UI toggle click', seconds: 0.5 },
  connect: { prompt: 'Short friendly two-note connect chime, bright and soft', seconds: 0.6 },
  hit: { prompt: 'Punchy deep bass hit with a quick wooden crack, for a combo moment', seconds: 0.8 },
  win: { prompt: 'Short playful victory sting, marimba and claps, cheerful', seconds: 1.2 },
  tap: { prompt: 'Running kitchen tap water splashing on dishes', seconds: 1.5 },
}
const bed = {
  name: 'bed',
  prompt: 'Upbeat playful Indonesian-flavoured pop beat, light kendang and bright plucks, 120 BPM, loopable, no vocals',
  seconds: 11,
}

for (const [name, who, text] of lines) await speak({ dir: audio, lang: 'id', name, text, voice: voices[who] })
for (const [name, sound] of Object.entries(effects)) await sfx({ dir: audio, name, ...sound })
await music({ dir: audio, ...bed })

// The flat look's two places, people-free (they are drawn on top).
const places = {
  teras: 'Front porch (teras) of a simple Indonesian village house in the afternoon, tiled floor with a woven mat (tikar), a window with wooden frame, potted plants, a small table with jars of holiday cookies, a standing fan. Seen straight on, flat and simple. Warm daylight, soft flat colours, no outlines. No people. No text, letters, signs or logos.',
  dapur: 'A simple Indonesian home kitchen seen straight on, a sink under a window, a tiled counter, an empty space in front of the sink for a tall stack of dishes, a water tap, a dish rack. Flat and simple, warm daylight, soft flat colours, no outlines. No people. No text, letters, signs or logos.',
}
if (flat)
  for (const [name, prompt] of Object.entries(places))
    await picture({
      dir: art,
      project: 'krida',
      name,
      model: 'fal-ai/recraft/v3/text-to-image',
      input: { prompt, style: 'vector_illustration/roundish_flat', image_size: 'portrait_16_9' },
    })

if (elevenDry) {
  await elevenEstimate()
  if (flat) falEstimate()
}
