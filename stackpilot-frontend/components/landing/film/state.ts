export type ShotId =
  | "S0_HERO"
  | "S1_LIFT"
  | "S2_SCORE"
  | "S3_MATCH"
  | "S4_DOOR"
  | "S5_HALL"
  | "S6_EXIT";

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
  station1Progress: number;
  station2Progress: number;
  station3Progress: number;
  heroOverlayOpacity: number;
  scrollCueOpacity: number;
  chapter01Opacity: number;
  chapter02Opacity: number;
  chapter03Opacity: number;
  hall01Opacity: number;
  hall02Opacity: number;
  hall03Opacity: number;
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
    station1Progress: 0,
    station2Progress: 0,
    station3Progress: 0,
    heroOverlayOpacity: 1,
    scrollCueOpacity: 1,
    chapter01Opacity: 0,
    chapter02Opacity: 0,
    chapter03Opacity: 0,
    hall01Opacity: 0,
    hall02Opacity: 0,
    hall03Opacity: 0,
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
  if (p < 0.025) return "S0_HERO";
  if (p < 0.185) return "S1_LIFT";
  if (p < 0.34) return "S2_SCORE";
  if (p < 0.52) return "S3_MATCH";
  if (p < 0.675) return "S4_DOOR";
  if (p < 0.96) return "S5_HALL";
  return "S6_EXIT";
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
    case "S6_EXIT":
      return "S6 Exit";
  }
}
