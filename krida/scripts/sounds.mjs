// Krida's in-game sounds: congklak sound effects and short voice lines in
// Indonesian and English, made with ElevenLabs and cached in krida/audio/. export.mjs turns
// them into the app's files.
//   node krida/scripts/sounds.mjs [--dry-run] [--force]

import { dryRun, estimate, music, sfx, speak } from '../../shared/eleven.mjs'

const dir = new URL('../audio/', import.meta.url).pathname

// Gavrila, a native Indonesian voice from the library (as in Catat Saja's
// stories), used by id without adding it to the account.
const VOICE = 'gjhfBUoH6DHh0DG1X4u0'
// Cheerful arcade announcer (Modoo Marble / Line Get Rich vibe): expressive, bright, quick.
const VO_CHEER = { stability: 0.25, similarity_boost: 0.68, style: 0.85, speed: 1.15 }

const MODEL = 'eleven_text_to_sound_v3'

// Seeds are cowrie shells or small stones, the board is carved wood.
export const effects = {
  sow: {
    name: 'sow',
    seconds: 0.5,
    model: MODEL,
    prompt:
      'One single small cowrie shell dropped into a shallow carved wooden bowl: a short, soft, bright wooden click, close up, one drop only, no reverb, no other sounds',
  },
  store: {
    name: 'store',
    seconds: 0.7,
    model: MODEL,
    prompt:
      'One single small cowrie shell dropped into a large deep wooden bowl already holding many shells: a short clack with a light rattle of shells, close up, one drop only, no reverb, no other sounds',
  },
  capture: {
    name: 'capture',
    seconds: 1.2,
    model: MODEL,
    prompt:
      'A handful of small cowrie shells scooped up and poured together into a deep wooden bowl: a quick satisfying rattling cascade of shells, close up, no reverb, no voices, no music',
  },
  // Ular tangga: a wooden die on the wooden board, and a pawn hopping one square.
  die: {
    name: 'die',
    seconds: 0.5,
    model: MODEL,
    prompt:
      'One single small wooden dice hitting a hard wooden table once: a sharp, hollow, bright clack, close up, one hit only, no rolling, no reverb, no other sounds',
  },
  step: {
    name: 'step',
    seconds: 0.5,
    model: MODEL,
    prompt:
      'A small rounded wooden game pawn set down once on a soft cloth-covered wooden board: a short, low, muffled, gentle tok, close up, one touch only, no reverb, no other sounds',
  },
  turn: {
    name: 'turn',
    seconds: 0.6,
    model: MODEL,
    prompt: 'A soft, warm, short wooden chime, like a single gentle tap on a bamboo angklung, pleasant game notification, no reverb, no other sounds',
  },
  win: {
    name: 'win',
    seconds: 2.5,
    model: MODEL,
    prompt:
      'A short cheerful victory jingle played on a Javanese gamelan, bright bonang and saron notes rising to a happy ending, mobile game win sound, no voices',
  },
  lose: {
    name: 'lose',
    seconds: 2,
    model: MODEL,
    prompt: 'A short gentle falling melody of three soft gamelan notes, a friendly mobile game lose sound, not sad, no voices',
  },
  // Perang kapal: a peg on the ocean / a ship, and a sinking.
  miss: {
    name: 'miss',
    seconds: 0.7,
    model: MODEL,
    prompt:
      'A small wooden peg dropped once into shallow water: a short soft splash, close up, one drop only, no reverb, no voices, no music',
  },
  hit: {
    name: 'hit',
    seconds: 0.6,
    model: MODEL,
    prompt:
      'A small wooden peg striking a hollow wooden toy ship once: a sharp short knock, close up, one hit only, no reverb, no voices, no music',
  },
  sunk: {
    name: 'sunk',
    seconds: 1.2,
    model: MODEL,
    prompt:
      'A small wooden toy ship sinking into water: a deeper splash with a short bubbling trail, close up, satisfying, no reverb, no voices, no music',
  },
  // Werewolf: night fall and dawn — short atmosphere stingers, no voices.
  night: {
    name: 'night',
    seconds: 1.4,
    model: MODEL,
    prompt:
      'A short distant wolf howl at night over a quiet village, soft and atmospheric, one howl only, fades quickly, no other animals, no voices, no music',
  },
  dawn: {
    name: 'dawn',
    seconds: 1.2,
    model: MODEL,
    prompt:
      'A short warm morning village chime: two soft wooden bamboo notes rising gently like sunrise, pleasant mobile game dawn sting, no rooster, no voices, no music',
  },
  // Werewolf moments on the village board.
  vote: {
    name: 'vote',
    seconds: 0.5,
    model: MODEL,
    prompt:
      'A small flat wooden token dropped once into a wooden ballot box: a short soft hollow clunk, close up, one drop only, no reverb, no voices, no music',
  },
  fire: {
    name: 'fire',
    seconds: 1.5,
    model: MODEL,
    prompt:
      'A village bonfire flaring up: a short warm whoosh of flames with a few crackles, then settling, close up, no screams, no voices, no music',
  },
  fall: {
    name: 'fall',
    seconds: 0.8,
    model: MODEL,
    prompt:
      'A small cartoon wooden figure toppling over onto soft grass: a short soft thud with a tiny wooden knock, gentle and playful, not violent, no voices, no music',
  },
  shot: {
    name: 'shot',
    seconds: 1,
    model: MODEL,
    prompt:
      'One single old hunting rifle shot in an open village, a short crisp pop with a soft echo tail, toy-like and not harsh, one shot only, no voices, no music',
  },
  bell: {
    name: 'bell',
    seconds: 1.5,
    model: MODEL,
    prompt:
      'A small village bell rung twice, warm bright bronze tone, a cheerful announcement, short decay, no voices, no music',
  },
  peek: {
    name: 'peek',
    seconds: 1,
    model: MODEL,
    prompt:
      'A short soft magical shimmer, like a crystal ball glowing: gentle rising sparkle chimes, mysterious and light, mobile game reveal sound, no voices, no music',
  },
  // Balok: a soft rounded block set on the board, a full line breaking, no room left.
  place: {
    name: 'place',
    seconds: 0.5,
    model: MODEL,
    prompt:
      'A small soft rounded plastic toy block set down once on a wooden board: a short, muffled, satisfying tok, close up, one touch only, no reverb, no other sounds',
  },
  shatter: {
    name: 'shatter',
    seconds: 0.9,
    model: MODEL,
    prompt:
      'A row of small toy blocks breaking apart into pieces: a quick bright crumbling crunch with a light sparkle, satisfying puzzle game line clear, no glass, no voices, no music',
  },
  out: {
    name: 'out',
    seconds: 0.9,
    model: MODEL,
    prompt:
      'A short soft descending two-note wooden xylophone bloop, a friendly mobile game "no moves left" sound, not sad, no voices',
  },
  // Gaple: a domino tile clacking onto the line, and the tiles shuffled at a round start.
  domino: {
    name: 'domino',
    seconds: 0.5,
    model: MODEL,
    prompt:
      'One single domino tile placed firmly on a wooden table against another tile: a short sharp bright clack, close up, one placement only, no reverb, no other sounds',
  },
  shuffle: {
    name: 'shuffle',
    seconds: 1.5,
    model: MODEL,
    prompt:
      'A set of domino tiles shuffled face down by hand on a wooden table: a short rattling clatter of tiles sliding and knocking together, close up, no voices, no music',
  },
}

// Spoken over the game: short, punchy, cheerful (board-game announcer).
export const lines = {
  your_turn: 'Giliranmu!',
  their_turn: 'Giliran lawan!',
  shoot: 'Tembak!',
  win: 'Kamu menang!',
  lose: 'Kamu kalah!',
  draw: 'Seri!',
  pick: 'Pilih bidakmu!',
  roll_again: 'Lempar lagi!',
  captured: 'Kena!',
  home: 'Masuk rumah!',
  ladder: 'Naik tangga!',
  snake: 'Digigit ular!',
  pass: 'Pas!',
  dice_off: 'Lempar dadu untuk urutan main!',
  place_ships: 'Seret kapal ke lautmu!',
  die_1: 'Satu!',
  die_2: 'Dua!',
  die_3: 'Tiga!',
  die_4: 'Empat!',
  die_5: 'Lima!',
  die_6: 'Enam!',
  miss: 'Meleset!',
  hit: 'Kena!',
  sunk: 'Kapal tenggelam!',
  // Werewolf narrator: short story beats, not one-word phase labels.
  night: 'Malam tiba. Desa terlelap… serigala mulai bergerak!',
  dawn: 'Fajar menyingsing. Mari lihat siapa yang gugur semalam!',
  peaceful: 'Fajar menyingsing. Semalam desa aman!',
  day: 'Siang hari. Waktunya desa berdiskusi!',
  vote: 'Waktunya voting! Pilih siapa yang dihukum!',
  election: 'Pemilihan kepala desa dimulai!',
  town_win: 'Desa menang! Serigala telah dikalahkan!',
  wolves_win: 'Serigala menang! Desa telah jatuh!',
  you_died: 'Kamu gugur…',
  intro: 'Selamat datang di desa. Lihat peranmu… dan jaga rahasiamu!',
  wolves_wake: 'Serigala, bangun… pilih mangsamu malam ini.',
  seer_wake: 'Peramal, bangun… intip satu warga.',
  doctor_wake: 'Dokter, bangun… pilih siapa yang kamu lindungi.',
  witch_wake: 'Penyihir, bangun… ramuanmu siap dipakai.',
  lynched: 'Desa telah memutuskan. Satu warga dihukum!',
  no_lynch: 'Suara terbelah. Tidak ada yang dihukum hari ini.',
  new_head: 'Desa punya kepala desa baru!',
  hunter_shot: 'Pemburu gugur… tapi masih sempat menembak!',
  successor: 'Kepala desa gugur. Saatnya menunjuk pengganti!',
  // Gaple round ends: a hand emptied ("domino") or nobody can play ("gaple").
  domino: 'Domino! Kartu habis!',
  gaple_block: 'Gaple! Semua buntu, hitung mata kartu!',
  // Balok clears.
  line_clear: 'Satu baris penuh!',
  combo: 'Kombo!',
  no_room: 'Tidak ada tempat lagi!',
}

// The same lines for the English app, in the same voice so the game keeps
// one narrator. Exported as vo_<key>_en.
export const linesEn = {
  your_turn: 'Your turn!',
  their_turn: "Opponent's turn!",
  shoot: 'Shoot!',
  win: 'You win!',
  lose: 'You lose!',
  draw: "It's a draw!",
  pick: 'Pick a token!',
  roll_again: 'Roll again!',
  captured: 'Captured!',
  home: 'Home!',
  ladder: 'Up the ladder!',
  snake: 'Snake!',
  pass: 'Pass!',
  dice_off: 'Throw the die for the playing order!',
  place_ships: 'Drag ships onto your ocean!',
  die_1: 'One!',
  die_2: 'Two!',
  die_3: 'Three!',
  die_4: 'Four!',
  die_5: 'Five!',
  die_6: 'Six!',
  miss: 'Miss!',
  hit: 'Hit!',
  sunk: 'Ship sunk!',
  night: 'Night falls. The village sleeps… the wolves are on the move!',
  dawn: 'Dawn breaks. Let’s see who was taken in the night!',
  peaceful: 'Dawn breaks. The village made it through the night!',
  day: 'Daytime. The village gathers to talk!',
  vote: 'Time to vote! Choose who to eliminate!',
  election: 'The village elects a head!',
  town_win: 'The town wins! The wolves are defeated!',
  wolves_win: 'The wolves win! The village has fallen!',
  you_died: 'You were eliminated…',
  intro: 'Welcome to the village. Check your role… and keep it secret!',
  wolves_wake: 'Werewolves, wake up… choose your prey tonight.',
  seer_wake: 'Seer, wake up… peek at one villager.',
  doctor_wake: 'Doctor, wake up… choose who to protect.',
  witch_wake: 'Witch, wake up… your potions are ready.',
  lynched: 'The village has decided. One villager is eliminated!',
  no_lynch: 'The vote is split. No one is eliminated today.',
  new_head: 'The village has a new head!',
  hunter_shot: 'The hunter falls… but still gets one last shot!',
  successor: 'The village head has fallen. Time to name a successor!',
  domino: 'Domino! Out of tiles!',
  gaple_block: "Gaple! Everyone's stuck. Count the pips!",
  line_clear: 'Line clear!',
  combo: 'Combo!',
  no_room: 'No room left!',
}

// Background music under the menus and the board: calm enough to think over,
// looped in the app (export.mjs crossfades its ends).
export const bgm = {
  name: 'bgm',
  seconds: 60,
  prompt:
    'Calm, warm, loopable background music for a relaxed traditional Indonesian board game: a soft Javanese gamelan with gentle bonang and saron patterns, light kendang hand drum, a mellow bamboo flute melody now and then, steady medium-slow tempo, peaceful and friendly, no build-up, no big ending, instrumental',
}

// One loop per game, and werewolf's night / day / vote moods. The menu keeps [bgm]. All calm,
// instrumental and steady so a move can be thought over; exported as bgm_<key>.
const LOOP = 'steady tempo, no build-up, no big ending, loopable, instrumental, no voices'
export const tracks = {
  congklak: {
    name: 'bgm-congklak',
    seconds: 60,
    prompt: `Gentle Sundanese kacapi suling music for a calm traditional shell board game: soft plucked kacapi zither patterns, a mellow bamboo flute, light wooden percussion, thoughtful and warm, slow, ${LOOP}`,
  },
  gaple: {
    name: 'bgm-gaple',
    seconds: 60,
    prompt: `Relaxed Indonesian keroncong music for a friendly domino game at a night food stall: cak and cuk ukuleles strumming, a soft cello pizzicato bass, a light flute, easygoing and warm, medium-slow, ${LOOP}`,
  },
  ludo: {
    name: 'bgm-ludo',
    seconds: 60,
    prompt: `Bright playful angklung and marimba music for a cheerful family dice game: bouncy bamboo angklung chords, light kendang hand drum, happy and friendly, medium tempo, ${LOOP}`,
  },
  ular_tangga: {
    name: 'bgm-ular-tangga',
    seconds: 60,
    prompt: `Whimsical children's game music: playful marimba and angklung melody with soft bamboo flute, light hand claps, cute and curious, medium tempo, ${LOOP}`,
  },
  perang_kapal: {
    name: 'bgm-perang-kapal',
    seconds: 60,
    prompt: `Light maritime adventure music for a naval strategy board game: steady kendang and low gong pulse, a bold bamboo flute melody, a hint of tension like ships at sea, focused, medium tempo, ${LOOP}`,
  },
  balok: {
    name: 'bgm-balok',
    seconds: 60,
    prompt: `Calm focused puzzle game music: soft kalimba and saron plucks in a gentle repeating pattern, light airy pads, a soft pulse, clean and modern with a gamelan touch, medium-slow, ${LOOP}`,
  },
  werewolf_night: {
    name: 'bgm-werewolf-night',
    seconds: 60,
    prompt: `Dark quiet night music for a village werewolf party game: low gong drones, a slow soft suling flute line, sparse muted bonang notes, mysterious and tense but not scary, slow, ${LOOP}`,
  },
  werewolf_day: {
    name: 'bgm-werewolf-day',
    seconds: 60,
    prompt: `Warm village daytime music for a party game discussion: light kacapi plucks, gentle hand drum, a curious bamboo flute melody, slightly suspicious and playful, medium tempo, ${LOOP}`,
  },
  werewolf_vote: {
    name: 'bgm-werewolf-vote',
    seconds: 60,
    prompt: `Suspenseful voting music for a village werewolf party game: a steady low kendang heartbeat pulse, a held low string drone, sparse tense gong hits, building suspicion without climax, medium tempo, ${LOOP}`,
  },
}

export const make = async () => {
  const files = {}
  files.bgm = await music({ dir, ...bgm })
  for (const [key, track] of Object.entries(tracks)) files[`bgm_${key}`] = await music({ dir, ...track })
  for (const [key, sound] of Object.entries(effects)) files[`sfx_${key}`] = await sfx({ dir, ...sound })
  // The sound model gives near-silent UI taps; the seed click doubles as one.
  files.sfx_tap = files.sfx_sow
  for (const [key, text] of Object.entries(lines))
    files[`vo_${key}`] = (await speak({ dir, lang: 'id', name: `vo-${key}`, text, voice: VOICE, settings: VO_CHEER })).file
  for (const [key, text] of Object.entries(linesEn))
    files[`vo_${key}_en`] = (await speak({ dir, lang: 'en', name: `vo-${key}-en`, text, voice: VOICE, settings: VO_CHEER })).file
  return files
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = await make()
  if (dryRun) await estimate()
  else for (const [key, file] of Object.entries(files)) console.log(key, file)
}
