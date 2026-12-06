import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  Easing,
} from "remotion";
import { loadFont } from "@remotion/google-fonts/Baloo2";
import { C, COPY, GAMES, Lang } from "./copy";

const { fontFamily } = loadFont("normal", { weights: ["600", "800"], subsets: ["latin"] });

// Scene timing in frames at 30 fps.
const T = {
  hook: [0, 80],
  games: [80, 380],
  ular: [380, 470],
  congklak: [470, 560],
  modes: [560, 670],
  cta: [670, 780],
} as const;
const PER_GAME = (T.games[1] - T.games[0]) / GAMES.length;
export const DURATION = T.cta[1];

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const useSpring = (delay = 0, damping = 12) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, mass: 0.8 } });
};

// Fade a scene out over its last frames.
const useExit = (length: number, frames = 10) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [length - frames, length], [1, 0], clamp);
};

const Title: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({
  children,
  size = 84,
  color = C.tinta,
  style,
}) => (
  <div
    style={{
      fontFamily,
      fontWeight: 800,
      fontSize: size,
      lineHeight: 1.05,
      color,
      textAlign: "center",
      letterSpacing: -1,
      ...style,
    }}
  >
    {children}
  </div>
);

const Backdrop: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 35% 25%, ${C.glow}, ${C.edge})` }}>
      {/* Drifting voxel cubes in the four player colours. */}
      {Array.from({ length: 14 }).map((_, i) => {
        const color = C.players[i % 4];
        const x = (i * 197) % 1080;
        const speed = 0.6 + ((i * 7) % 5) * 0.25;
        const y = 1920 - ((frame * speed * 2 + i * 263) % 2200);
        const size = 26 + ((i * 13) % 4) * 10;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size,
              height: size,
              background: color,
              opacity: 0.18,
              borderRadius: 6,
              transform: `rotate(${frame * speed + i * 30}deg)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const Hook: React.FC<{ lang: Lang }> = ({ lang }) => {
  const frame = useCurrentFrame();
  const die = useSpring(0, 9);
  const l1 = useSpring(14);
  const l2 = useSpring(28, 8);
  const exit = useExit(T.hook[1] - T.hook[0]);
  const copy = COPY[lang];
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: exit }}>
      <Img
        src={staticFile("die.svg")}
        style={{
          width: 340,
          height: 340,
          transform: `scale(${die}) rotate(${interpolate(die, [0, 1], [-200, 0]) + Math.sin(frame / 8) * 4}deg)`,
          filter: "drop-shadow(0 24px 30px rgba(80,40,10,0.35))",
        }}
      />
      <div style={{ height: 80 }} />
      <Title size={80} style={{ opacity: l1, transform: `translateY(${(1 - l1) * 40}px)`, padding: "0 70px" }}>
        {copy.hook1}
      </Title>
      <Title
        size={150}
        color={C.krem}
        style={{
          marginTop: 10,
          transform: `scale(${l2})`,
          textShadow: `0 8px 0 ${C.kayuGelap}, 0 18px 30px rgba(80,40,10,0.35)`,
        }}
      >
        {copy.hook2}
      </Title>
    </AbsoluteFill>
  );
};

const GameCard: React.FC<{ index: number; lang: Lang }> = ({ index, lang }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const g = GAMES[index];
  const enter = spring({ frame, fps, config: { damping: 14, mass: 0.7 } });
  const leave = interpolate(frame, [PER_GAME - 10, PER_GAME], [0, 1], {
    ...clamp,
    easing: Easing.in(Easing.cubic),
  });
  const last = index === GAMES.length - 1;
  const x = (1 - enter) * 1100 - (last ? 0 : leave * 1100);
  const rot = (1 - enter) * 14 - (last ? 0 : leave * 14);
  const zoom = interpolate(frame, [0, PER_GAME], [1.0, 1.08]);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: 120 }}>
      <div
        style={{
          width: 800,
          borderRadius: 56,
          background: g.color,
          padding: 36,
          transform: `translateX(${x}px) rotate(${rot}deg)`,
          boxShadow: "0 40px 60px rgba(70,35,10,0.35)",
        }}
      >
        <Title size={92} color="#fff" style={{ textAlign: "left" }}>
          {g.name[lang]}
        </Title>
        <div style={{ borderRadius: 36, overflow: "hidden", marginTop: 20, height: 620 }}>
          <Img
            src={staticFile(g.art)}
            style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom})` }}
          />
        </div>
        <div
          style={{
            fontFamily,
            fontWeight: 600,
            fontSize: 48,
            color: "rgba(255,255,255,0.92)",
            marginTop: 22,
          }}
        >
          {g.line[lang]}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Games: React.FC<{ lang: Lang }> = ({ lang }) => {
  const frame = useCurrentFrame();
  const head = useSpring(0);
  const current = Math.min(GAMES.length - 1, Math.floor(frame / PER_GAME));
  const exit = useExit(T.games[1] - T.games[0], 8);
  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <AbsoluteFill style={{ top: 230, height: 200, opacity: head, transform: `translateY(${(1 - head) * -40}px)` }}>
        <Title size={76} style={{ padding: "0 60px" }}>
          {COPY[lang].gamesTitle}
        </Title>
      </AbsoluteFill>
      {GAMES.map((g, i) => (
        <Sequence key={g.key} from={Math.round(i * PER_GAME)} durationInFrames={i === GAMES.length - 1 ? undefined : Math.round(PER_GAME)}>
          <GameCard index={i} lang={lang} />
          <Audio src={staticFile("audio/sfx_tap.m4a")} volume={0.8} />
        </Sequence>
      ))}
      {/* Progress pips */}
      <div style={{ position: "absolute", top: 1560, width: "100%", display: "flex", justifyContent: "center", gap: 18 }}>
        {GAMES.map((g, i) => (
          <div
            key={g.key}
            style={{
              width: i === current ? 56 : 20,
              height: 20,
              borderRadius: 10,
              background: i === current ? GAMES[current].color : "rgba(43,33,26,0.25)",
            }}
          />
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Phone: React.FC<{ src: string; width: number; height: number; style?: React.CSSProperties; zoom?: number }> = ({
  src,
  width,
  height,
  style,
  zoom = 1,
}) => (
  <div
    style={{
      width,
      height,
      background: "#14100D",
      borderRadius: Math.min(width, height) * 0.13,
      padding: Math.min(width, height) * 0.03,
      boxShadow: "0 50px 80px rgba(60,30,10,0.45)",
      ...style,
    }}
  >
    <div style={{ width: "100%", height: "100%", overflow: "hidden", borderRadius: Math.min(width, height) * 0.1 }}>
      <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom})` }} />
    </div>
  </div>
);

const Caption: React.FC<{ text: string; top: number }> = ({ text, top }) => {
  const s = useSpring(4);
  return (
    <div style={{ position: "absolute", top, width: "100%", display: "flex", justifyContent: "center" }}>
      <div
        style={{
          fontFamily,
          fontWeight: 800,
          fontSize: 64,
          color: C.krem,
          background: C.tinta,
          padding: "14px 40px",
          borderRadius: 999,
          transform: `scale(${s}) rotate(${(1 - s) * -6}deg)`,
          maxWidth: 940,
          textAlign: "center",
        }}
      >
        {text}
      </div>
    </div>
  );
};

const UlarScene: React.FC<{ lang: Lang }> = ({ lang }) => {
  const frame = useCurrentFrame();
  const rise = useSpring(0, 15);
  const exit = useExit(T.ular[1] - T.ular[0], 8);
  const zoom = interpolate(frame, [0, 90], [1, 1.12]);
  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <Caption text={COPY[lang].playUlar} top={200} />
      <AbsoluteFill style={{ alignItems: "center", top: 360 }}>
        <Phone
          src="shots/ular-portrait.jpg"
          width={600}
          height={1304}
          zoom={zoom}
          style={{ transform: `translateY(${(1 - rise) * 1400}px) rotate(${(1 - rise) * 8 - 2}deg)` }}
        />
      </AbsoluteFill>
      <Sequence from={6}>
        <Audio src={staticFile("audio/sfx_die.m4a")} volume={0.9} />
      </Sequence>
    </AbsoluteFill>
  );
};

const CongklakScene: React.FC<{ lang: Lang }> = ({ lang }) => {
  const frame = useCurrentFrame();
  const enter = useSpring(0, 14);
  const exit = useExit(T.congklak[1] - T.congklak[0], 8);
  const zoom = interpolate(frame, [0, 90], [1.0, 1.1]);
  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <Caption text={COPY[lang].playCongklak} top={470} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: 20 }}>
        <Phone
          src="shots/congklak-game.png"
          width={1000}
          height={460}
          zoom={zoom}
          style={{ transform: `scale(${0.6 + enter * 0.4}) rotate(${(1 - enter) * -90}deg)` }}
        />
      </AbsoluteFill>
      <div style={{ position: "absolute", top: 1290, width: "100%", display: "flex", justifyContent: "center", gap: 24 }}>
        {COPY[lang].levels.map((l, i) => (
          <Level key={l} text={l} delay={22 + i * 8} />
        ))}
      </div>
      <Sequence from={20}>
        <Audio src={staticFile("audio/sfx_sow.m4a")} volume={0.8} />
      </Sequence>
    </AbsoluteFill>
  );
};

const Level: React.FC<{ text: string; delay: number }> = ({ text, delay }) => {
  const s = useSpring(delay, 10);
  return (
    <div
      style={{
        fontFamily,
        fontWeight: 800,
        fontSize: 52,
        color: C.tinta,
        background: C.krem,
        padding: "12px 40px",
        borderRadius: 999,
        transform: `scale(${s})`,
        boxShadow: "0 10px 24px rgba(80,40,10,0.18)",
      }}
    >
      {text}
    </div>
  );
};

const Modes: React.FC<{ lang: Lang }> = ({ lang }) => {
  const copy = COPY[lang];
  const head = useSpring(0);
  const badge = useSpring(60, 9);
  const exit = useExit(T.modes[1] - T.modes[0], 8);
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 260, opacity: exit }}>
      <Title size={88} style={{ opacity: head, transform: `scale(${0.8 + head * 0.2})`, padding: "0 60px" }}>
        {copy.modesTitle}
      </Title>
      <div style={{ display: "flex", flexDirection: "column", gap: 30, marginTop: 70, width: 900 }}>
        {copy.modes.map((m, i) => (
          <ModeRow key={m} text={m} color={C.players[i]} delay={12 + i * 10} />
        ))}
      </div>
      <div
        style={{
          marginTop: 70,
          display: "flex",
          alignItems: "center",
          gap: 22,
          transform: `scale(${badge})`,
        }}
      >
        {C.players.map((c) => (
          <div key={c} style={{ width: 58, height: 58, borderRadius: 14, background: c, boxShadow: "0 6px 0 rgba(0,0,0,0.2)" }} />
        ))}
        <Title size={72} style={{ marginLeft: 16 }}>
          {copy.players}
        </Title>
      </div>
    </AbsoluteFill>
  );
};

const ModeRow: React.FC<{ text: string; color: string; delay: number }> = ({ text, color, delay }) => {
  const s = useSpring(delay, 13);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 30,
        background: C.krem,
        borderRadius: 40,
        padding: "28px 36px",
        boxShadow: "0 14px 30px rgba(80,40,10,0.18)",
        transform: `translateX(${(1 - s) * -1200}px)`,
      }}
    >
      <div style={{ width: 44, height: 44, borderRadius: 12, background: color, flexShrink: 0 }} />
      <div style={{ fontFamily, fontWeight: 800, fontSize: 54, color: C.tinta, lineHeight: 1.1 }}>{text}</div>
      <Sequence from={delay}>
        <Audio src={staticFile("audio/sfx_tap.m4a")} volume={0.5} />
      </Sequence>
    </div>
  );
};

const Cta: React.FC<{ lang: Lang }> = ({ lang }) => {
  const frame = useCurrentFrame();
  const copy = COPY[lang];
  const mark = useSpring(0, 10);
  const pill = useSpring(14, 8);
  const rest = useSpring(26);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingBottom: 160 }}>
      <Img
        src={staticFile("wordmark.svg")}
        style={{
          width: 860,
          transform: `scale(${mark}) rotate(${Math.sin(frame / 10) * 1.5}deg)`,
          filter: "drop-shadow(0 20px 30px rgba(80,40,10,0.3))",
        }}
      />
      <div
        style={{
          marginTop: 90,
          fontFamily,
          fontWeight: 800,
          fontSize: 110,
          color: "#fff",
          background: C.players[2],
          padding: "6px 70px 0",
          borderRadius: 999,
          transform: `scale(${pill}) rotate(-3deg)`,
          boxShadow: "0 10px 0 #2C7039",
        }}
      >
        {copy.free}
      </div>
      <Title size={64} style={{ marginTop: 70, opacity: rest }}>
        {copy.stores}
      </Title>
      <Title size={56} color={C.kayuGelap} style={{ marginTop: 18, opacity: rest }}>
        {copy.search}
      </Title>
      <Audio src={staticFile("audio/sfx_win.m4a")} volume={0.8} />
    </AbsoluteFill>
  );
};

export const KridaReel: React.FC<{ lang: Lang }> = ({ lang }) => {
  const { durationInFrames } = useVideoConfig();
  const seq = (k: keyof typeof T) => ({ from: T[k][0], durationInFrames: T[k][1] - T[k][0] });
  return (
    <AbsoluteFill style={{ fontFamily }}>
      <Backdrop />
      <Audio
        src={staticFile("audio/bgm.m4a")}
        volume={(f) => interpolate(f, [0, 15, durationInFrames - 30, durationInFrames], [0, 0.55, 0.55, 0], clamp)}
      />
      <Sequence {...seq("hook")}>
        <Hook lang={lang} />
        <Sequence from={4}>
          <Audio src={staticFile("audio/sfx_die.m4a")} />
        </Sequence>
      </Sequence>
      <Sequence {...seq("games")}>
        <Games lang={lang} />
      </Sequence>
      <Sequence {...seq("ular")}>
        <UlarScene lang={lang} />
      </Sequence>
      <Sequence {...seq("congklak")}>
        <CongklakScene lang={lang} />
      </Sequence>
      <Sequence {...seq("modes")}>
        <Modes lang={lang} />
      </Sequence>
      <Sequence {...seq("cta")}>
        <Cta lang={lang} />
      </Sequence>
    </AbsoluteFill>
  );
};
