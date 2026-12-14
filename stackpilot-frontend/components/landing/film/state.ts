import { CTA_THEME, GOLD_PROGRESS, scaleFilmP } from "./constants";

export type ShotId =
  | "S0_HERO"
  | "S1_LIFT"
  | "S2_SCORE"
  | "S3_MATCH"
  | "S4_DOOR"
  | "S5_HALL"
  | "S6_FACTS"
  | "S7_DUSK_CTA"
  | "S8_END_CARD";

export interface FilmState {
  progress: number;
  cameraU: number;
  scanProgress: number;
  wordLiftProgress: number;
  wordFlyProgress: number;
  blockCondense: number;
  sheetOpacity: number;
  railProgress: number;
  rayProgress: number;
  jobReadProgress: number;
  stackDockProgress: number;
  doorAngle: number;
  exposure: number;
  bgWarmth: number;
  voidDustOpacity: number;
  hallMoteOpacity: number;
  duskDustOpacity: number;
  station1Progress: number;
  station2Progress: number;
  station3Progress: number;
  factsProgress: number;
  factsCountProgress: number;
  duskGoldenProgress: number;
  duskTerminatorProgress: number;
  duskSkyWarmth: number;
  ctaGradientMix: number;
  sunriseProgress: number;
  goldBackdropMix: number;
  goldEaseToRich: number;
  curtainProgress: number;
  returnSheetOpacity: number;
  returnSheetSettle: number;
  returnSheetFloat: number;
  heroOverlayOpacity: number;
  scrollCueOpacity: number;
  chapter01Opacity: number;
  chapter02Opacity: number;
  chapter03Opacity: number;
  hall01Opacity: number;
  hall02Opacity: number;
  hall03Opacity: number;
  factsOverlayOpacity: number;
  ctaOverlayOpacity: number;
  endCardOpacity: number;
  endCardProgress: number;
  navTheme: "dark" | "light";
}

export function createDefaultState(): FilmState {
  return {
    progress: 0,
    cameraU: 0,
    scanProgress: 0,
    wordLiftProgress: 0,
    wordFlyProgress: 0,
    blockCondense: 0,
    sheetOpacity: 1,
    railProgress: 0,
    rayProgress: 0,
    jobReadProgress: 0,
    stackDockProgress: 0,
    doorAngle: 0,
    exposure: 1,
    bgWarmth: 0,
    voidDustOpacity: 1,
    hallMoteOpacity: 0,
    duskDustOpacity: 0,
    station1Progress: 0,
    station2Progress: 0,
    station3Progress: 0,
    factsProgress: 0,
    factsCountProgress: 0,
    duskGoldenProgress: 0,
    duskTerminatorProgress: 0,
    duskSkyWarmth: 0,
    ctaGradientMix: 0,
    sunriseProgress: 0,
    goldBackdropMix: 0,
    goldEaseToRich: 0,
    curtainProgress: 0,
    returnSheetOpacity: 0,
    returnSheetSettle: 0,
    returnSheetFloat: 0,
    heroOverlayOpacity: 1,
    scrollCueOpacity: 1,
    chapter01Opacity: 0,
    chapter02Opacity: 0,
    chapter03Opacity: 0,
    hall01Opacity: 0,
    hall02Opacity: 0,
    hall03Opacity: 0,
    factsOverlayOpacity: 0,
    ctaOverlayOpacity: 0,
    endCardOpacity: 0,
    endCardProgress: 0,
    navTheme: "dark",
  };
}

export function cloneFilmState(source: FilmState): FilmState {
  return { ...source };
}

/**
 * Deterministic 32-bit PRNG (Mulberry32) so scatter positions never depend on Math.random.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getShotIdForProgress(p: number): ShotId {
  if (p < scaleFilmP(0.025)) return "S0_HERO";
  if (p < scaleFilmP(0.205)) return "S1_LIFT";
  if (p < scaleFilmP(0.34)) return "S2_SCORE";
  if (p < scaleFilmP(0.5)) return "S3_MATCH";
  if (p < scaleFilmP(0.66)) return "S4_DOOR";
  if (p < scaleFilmP(0.838)) return "S5_HALL";
  if (p < scaleFilmP(0.892)) return "S6_FACTS";
  if (CTA_THEME === "gold") {
    if (p < GOLD_PROGRESS.endCardStart) return "S7_DUSK_CTA";
    return "S8_END_CARD";
  }
  if (p < 0.942) return "S7_DUSK_CTA";
  return "S8_END_CARD";
}

export function getShotLabel(shot: ShotId): string {
  switch (shot) {
    case "S0_HERO":
      return "S0 Hero";
    case "S1_LIFT":
      return "S1 Lift";
    case "S2_SCORE":
      return "S2 Score";
    case "S3_MATCH":
      return "S3 Match";
    case "S4_DOOR":
      return "S4 Door";
    case "S5_HALL":
      return "S5 Hall";
    case "S6_FACTS":
      return "S6 Facts";
    case "S7_DUSK_CTA":
      return "S7 Dusk CTA";
    case "S8_END_CARD":
      return "S8 End Card";
  }
}
