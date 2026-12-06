import React from "react";
import { Composition } from "remotion";
import { DURATION, KridaReel } from "./KridaReel";

// 1080x1920 vertical for Instagram Reels and YouTube Shorts.
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="KridaReelID" component={KridaReel} durationInFrames={DURATION} fps={30} width={1080} height={1920} defaultProps={{ lang: "id" as const }} />
    <Composition id="KridaReelEN" component={KridaReel} durationInFrames={DURATION} fps={30} width={1080} height={1920} defaultProps={{ lang: "en" as const }} />
  </>
);
