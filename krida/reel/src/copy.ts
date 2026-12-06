export type Lang = "id" | "en";

export type Game = {
  key: string;
  art: string;
  color: string;
  name: Record<Lang, string>;
  line: Record<Lang, string>;
};

// Card colours sampled from the in-app game cards.
export const GAMES: Game[] = [
  {
    key: "congklak",
    art: "shots/art-congklak.png",
    color: "#8A5A2E",
    name: { id: "Congklak", en: "Congklak" },
    line: { id: "Kumpulkan biji terbanyak", en: "Gather the most seeds" },
  },
  {
    key: "ular",
    art: "shots/art-ular.png",
    color: "#4F8A3B",
    name: { id: "Ular tangga", en: "Snakes & ladders" },
    line: { id: "Naik tangga, hindari ular", en: "Climb ladders, dodge snakes" },
  },
  {
    key: "ludo",
    art: "shots/art-ludo.png",
    color: "#3D6EB5",
    name: { id: "Ludo", en: "Ludo" },
    line: { id: "Bawa empat bidakmu pulang", en: "Race your four tokens home" },
  },
  {
    key: "perangkapal",
    art: "shots/art-perangkapal.png",
    color: "#1B4F72",
    name: { id: "Perang kapal", en: "Battleship" },
    line: { id: "Tenggelamkan armada lawan", en: "Sink the enemy fleet" },
  },
  {
    key: "gaple",
    art: "shots/art-gaple.png",
    color: "#7B2D3B",
    name: { id: "Gaple", en: "Gaple dominoes" },
    line: { id: "Cocokkan ujung, habiskan kartu", en: "Match the ends, empty your hand" },
  },
];

export const COPY: Record<
  Lang,
  {
    hook1: string;
    hook2: string;
    gamesTitle: string;
    playUlar: string;
    playCongklak: string;
    levels: string[];
    modesTitle: string;
    modes: string[];
    players: string;
    free: string;
    stores: string;
    search: string;
  }
> = {
  id: {
    hook1: "Permainan masa kecilmu",
    hook2: "sekarang 3D!",
    gamesTitle: "Satu aplikasi, banyak permainan",
    playUlar: "Lempar dadu, naik tangga",
    playCongklak: "Lawan komputer kapan saja",
    levels: ["Mudah", "Sedang", "Sulit"],
    modesTitle: "Main bareng di mana saja",
    modes: ["Lawan komputer", "Gantian di satu HP", "Bluetooth & Wi‑Fi, tanpa internet", "Online bareng teman"],
    players: "1–4 pemain",
    free: "Gratis",
    stores: "App Store · Google Play",
    search: "Cari “Krida”",
  },
  en: {
    hook1: "The games you grew up with",
    hook2: "now in 3D!",
    gamesTitle: "One app, many board games",
    playUlar: "Roll the dice, climb the ladders",
    playCongklak: "Play the computer any time",
    levels: ["Easy", "Medium", "Hard"],
    modesTitle: "Play together anywhere",
    modes: ["Against the computer", "Pass one phone around", "Bluetooth & Wi‑Fi, no internet", "Online with friends"],
    players: "1–4 players",
    free: "Free",
    stores: "App Store · Google Play",
    search: "Search “Krida”",
  },
};

// Brand palette (docs/brand.md).
export const C = {
  aksen: "#C9783A",
  glow: "#F7D7B5",
  edge: "#E39A5C",
  krem: "#FFF7EC",
  tinta: "#2B211A",
  kayu: "#B8743F",
  kayuGelap: "#8F552A",
  players: ["#D6453D", "#2F6FD1", "#3E9A4F", "#F0B429"],
};
