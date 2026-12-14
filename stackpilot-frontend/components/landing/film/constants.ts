export const PALETTE = {
  void: "#0d0d0d",
  cream: "#f5f0e8",
  gold: "#f5c842",
  highlight: "#fff2c2",
  mutedGold: "#8a6a00",
  hallMutedGold: "#5c4500",
  warmDoor: "#e9b84a",
  missingRed: "#d4533b",
} as const;

export type CtaTheme = "gold" | "dark";

/** Kill switch for closing film ending: "gold" = sunrise + rich gold CTA + rising curtain; "dark" = dark-amber CTA. */
export const CTA_THEME = "gold" as CtaTheme;

export const DARK_LOWER_THIRD_P = 0.914;
export const GOLD_PROGRESS = {
  lowerThird: 0.788,
  sunriseStart: 0.788,
  sunrise25: 0.801,
  sunrise50: 0.814,
  sunrise75: 0.827,
  fullFlood: 0.84,
  goldPlateauStart: 0.86,
  goldPlateauEnd: 0.87,
  curtainStart: 0.87,
  curtain25: 0.9093,
  curtain50: 0.9191,
  curtain75: 0.9294,
  endCardStart: 0.94,
} as const;

export const PRE_DUSK_SCALE =
  CTA_THEME === "gold" ? GOLD_PROGRESS.lowerThird / DARK_LOWER_THIRD_P : 1;

export function scaleFilmP(darkModeP: number): number {
  return CTA_THEME === "gold" ? darkModeP * PRE_DUSK_SCALE : darkModeP;
}

export function unscalePreDuskP(p: number): number {
  if (CTA_THEME !== "gold") return p;
  return p >= GOLD_PROGRESS.lowerThird
    ? DARK_LOWER_THIRD_P
    : p / PRE_DUSK_SCALE;
}

export const FULL_FILM_TRAVEL_SVH = CTA_THEME === "gold" ? 1160 : 1100;
export const FULL_FILM_WRAPPER_SVH = 100 + FULL_FILM_TRAVEL_SVH; // 1260svh (gold) / 1200svh (dark)
export const M1_MAX_PROGRESS = scaleFilmP(0.34);
export const M1_WRAPPER_HEIGHT_SVH = Math.round(
  100 + FULL_FILM_TRAVEL_SVH * M1_MAX_PROGRESS,
);

/** Single-layer exponential damping constant (14 -> ~167ms 60Hz settle). */
export const FILM_DAMP_LAMBDA = 14;

/** Scroll progress where transparent dark navbar flips to cream (S4 door threshold). */
export const NAV_FLIP_PROGRESS = CTA_THEME === "gold" ? scaleFilmP(0.61) : 0.61;

/** Scroll progress where cream navbar flips back to transparent dark (D2 terminator dark sky). */
export const NAV_UNFLIP_PROGRESS =
  CTA_THEME === "gold" ? scaleFilmP(0.909) : 0.909;

/** In CTA_THEME="gold", cream-pill navbar resumes across flooded sunrise+gold CTA and flips dark cleanly as curtain approaches top. */
export const NAV_GOLD_FLIP_PROGRESS = 0.826;
export const NAV_GOLD_UNFLIP_PROGRESS = 0.928;

export const FILM_ANCHOR_PROGRESS = {
  howItWorks: scaleFilmP(0.11),
  features: scaleFilmP(0.692),
  facts: scaleFilmP(0.868),
  getStarted: CTA_THEME === "gold" ? 0.865 : 0.939,
} as const;

export const PLAYFAIR_REGULAR_WOFF =
  "/fonts/playfair-display-latin-400-normal.woff";
export const PLAYFAIR_BOLD_WOFF =
  "/fonts/playfair-display-latin-700-normal.woff";

/**
 * Verified from stackpilot-backend/src/resumes/services/ats-scoring.service.ts (line 78)
 */
export const ATS_CATEGORIES = [
  {
    key: "skillMatch",
    label: "Skill Match",
    shortLabel: "Skills",
    weight: 0.4,
    weightPct: 40,
    blocks: 8,
  },
  {
    key: "projectStrength",
    label: "Project Strength",
    shortLabel: "Projects",
    weight: 0.2,
    weightPct: 20,
    blocks: 4,
  },
  {
    key: "experienceRelevance",
    label: "Experience Relevance",
    shortLabel: "Experience",
    weight: 0.15,
    weightPct: 15,
    blocks: 3,
  },
  {
    key: "resumeStructure",
    label: "Resume Structure",
    shortLabel: "Structure",
    weight: 0.1,
    weightPct: 10,
    blocks: 2,
  },
  {
    key: "keywordDensity",
    label: "Keyword Density",
    shortLabel: "Keywords",
    weight: 0.1,
    weightPct: 10,
    blocks: 2,
  },
  {
    key: "actionVerbs",
    label: "Action Verbs",
    shortLabel: "Verbs",
    weight: 0.05,
    weightPct: 5,
    blocks: 1,
  },
] as const;

/**
 * Verified from stackpilot-backend/src/jobs/services/job-matching.service.ts (lines 75-79)
 */
export const MATCH_WEIGHTS = [
  { key: "experience", label: "Experience", weight: 0.5, weightPct: 50 },
  { key: "skills", label: "Skills", weight: 0.3, weightPct: 30 },
  { key: "keywords", label: "Keywords", weight: 0.15, weightPct: 15 },
  { key: "recency", label: "Recency", weight: 0.05, weightPct: 5 },
] as const;

/**
 * Verified from stackpilot-backend/src/jobs/services/saved-jobs.service.ts (lines 196-198)
 */
export const APPLICATION_STATUSES = ["Saved", "Pending", "Applied"] as const;

export type QualityTier = "HIGH" | "MEDIUM" | "LOW";

export interface TierSettings {
  tier: QualityTier;
  wordCount: number;
  tickCount: number;
  voidDustCount: number;
  hallMoteCount: number;
  dprMax: number;
  antialias: boolean;
  sheetTexture: readonly [number, number];
  doorTexture: readonly [number, number];
  siblingTexture: readonly [number, number];
}

export const TIER_CONFIG: Record<QualityTier, TierSettings> = {
  HIGH: {
    tier: "HIGH",
    wordCount: 20,
    tickCount: 28,
    voidDustCount: 400,
    hallMoteCount: 120,
    dprMax: 1.75,
    antialias: true,
    sheetTexture: [2048, 2800],
    doorTexture: [1024, 1792],
    siblingTexture: [512, 768],
  },
  MEDIUM: {
    tier: "MEDIUM",
    wordCount: 14,
    tickCount: 20,
    voidDustCount: 250,
    hallMoteCount: 80,
    dprMax: 1.5,
    antialias: true,
    sheetTexture: [1024, 1400],
    doorTexture: [768, 1344],
    siblingTexture: [384, 576],
  },
  LOW: {
    tier: "LOW",
    wordCount: 9,
    tickCount: 12,
    voidDustCount: 120,
    hallMoteCount: 48,
    dprMax: 1.0,
    antialias: false,
    sheetTexture: [1024, 1400],
    doorTexture: [768, 1344],
    siblingTexture: [256, 384],
  },
};

export const SHEET_CENTER: readonly [number, number, number] = [0.0, 0.0, 0.0];
export const SHEET_BASE_ROTATION: readonly [number, number, number] = [
  -0.03, -0.18, 0.01,
];
export const SHEET_WIDTH = 2.24;
export const SHEET_HEIGHT = 3.04;
/** Normalized vertical end of the sheet title/header block (0..0.178 excluded from word slots & settle). */
export const SHEET_HEADER_MAX_V = 0.145;

export const COLUMNS_BASE_POS: readonly [number, number, number] = [
  4.95, -0.78, -1.2,
];
export const COLUMN_SPACING = 0.54;
export const COLUMN_BLOCK_WIDTH = 0.38;
export const COLUMN_BLOCK_HEIGHT = 0.185;
export const COLUMN_BLOCK_GAP = 0.032;

export const JOB_WALL_Z = -10.52;
export const JOB_DOOR_Z = -10.45;
export const JOB_SIBLING_Z = -10.42;
export const JOB_WALL_CENTER_X = 12.0;
export const JOB_SHEET_PITCH = 2.6;
export const DOOR_WIDTH = 2.6;
export const DOOR_HEIGHT = 3.4;
export const DOOR_HINGE_X = JOB_WALL_CENTER_X - DOOR_WIDTH * 0.5; // 10.7

export const HALL_WALL_Z = -17.2;
export const HALL_CAMERA_Z = -12.4;
export const HALL_STATION_PITCH = 3.35;
export const HALL_SPECIMEN_WIDTH = 2.85;
export const STATION_ANCHOR_X = {
  station1: 15.0,
  station2: 15.0 + HALL_STATION_PITCH,
  station3: 15.0 + HALL_STATION_PITCH * 2,
  station4: 15.0 + HALL_STATION_PITCH * 3,
} as const;

export const RETURN_SHEET_CENTER: readonly [number, number, number] = [
  38.0, 9.2, -10.2,
];
export const CTA_CAMERA_Z = -3.25;

export const WORD_BASE_FONT_SIZE = 0.154;
export type WordSizeTier = 0 | 1 | 2;

export function getWordTierScale(sizeTier: WordSizeTier): number {
  return sizeTier === 0 ? 1.0 : sizeTier === 1 ? 0.75 : 0.55;
}

export function getWordTierOpacity(sizeTier: WordSizeTier): number {
  return sizeTier === 2 ? 1.0 : 1.0;
}

export interface KeywordSpec {
  id: number;
  text: string;
  categoryIndex: number;
  sizeTier: WordSizeTier;
  isMetric: boolean;
  slotU: number;
  slotV: number;
  pocketX: number;
  pocketY: number;
  chipWidthNorm: number;
  bandIndex: number;
}

export interface TickSlotSpec {
  id: number;
  categoryIndex: number;
  slotU: number;
  slotV: number;
  widthNorm: number;
}

interface CuratedColSpec {
  text: string;
  categoryIndex: number;
  sizeTier: WordSizeTier;
  isMetric?: boolean;
  col: 0 | 1 | 2;
  slotV: number;
  pocketY: number;
}

const CURATED_COLUMN_ITEMS: readonly CuratedColSpec[] = [
  // Row 0
  { text: "React", categoryIndex: 0, sizeTier: 0, col: 0, slotV: 0.215, pocketY: 0.85 },
  { text: "42MS P99", categoryIndex: 1, sizeTier: 2, isMetric: true, col: 1, slotV: 0.2, pocketY: 0.87 },
  { text: "AWS", categoryIndex: 0, sizeTier: 1, col: 2, slotV: 0.22, pocketY: 0.84 },
  // Row 1
  { text: "TypeScript", categoryIndex: 0, sizeTier: 0, col: 0, slotV: 0.335, pocketY: 0.48 },
  { text: "Go", categoryIndex: 0, sizeTier: 2, col: 1, slotV: 0.32, pocketY: 0.48 },
  { text: "GraphQL", categoryIndex: 0, sizeTier: 1, col: 2, slotV: 0.335, pocketY: 0.47 },
  // Row 2
  { text: "Docker", categoryIndex: 0, sizeTier: 0, col: 0, slotV: 0.45, pocketY: 0.12 },
  { text: "CI/CD", categoryIndex: 4, sizeTier: 1, col: 1, slotV: 0.44, pocketY: 0.1 },
  { text: "PostgreSQL", categoryIndex: 0, sizeTier: 0, col: 2, slotV: 0.45, pocketY: 0.1 },
  // Row 3
  { text: "Next.js", categoryIndex: 0, sizeTier: 0, col: 0, slotV: 0.575, pocketY: -0.25 },
  { text: "Redis", categoryIndex: 0, sizeTier: 1, col: 1, slotV: 0.585, pocketY: -0.42 },
  { text: "10M REQ/DAY", categoryIndex: 1, sizeTier: 2, isMetric: true, col: 2, slotV: 0.575, pocketY: -0.26 },
  // Row 4
  { text: "Kubernetes", categoryIndex: 0, sizeTier: 0, col: 0, slotV: 0.685, pocketY: -0.61 },
  { text: "-38% COST", categoryIndex: 1, sizeTier: 2, isMetric: true, col: 1, slotV: 0.71, pocketY: -0.84 },
  { text: "REST APIs", categoryIndex: 4, sizeTier: 1, col: 2, slotV: 0.69, pocketY: -0.62 },
  // Row 5
  { text: "Node.js", categoryIndex: 0, sizeTier: 0, col: 0, slotV: 0.79, pocketY: -0.98 },
  { text: "NestJS", categoryIndex: 0, sizeTier: 1, col: 1, slotV: 0.835, pocketY: -1.3 },
  { text: "TypeORM", categoryIndex: 0, sizeTier: 2, col: 2, slotV: 0.795, pocketY: -0.99 },
  // Row 6
  { text: "Python", categoryIndex: 0, sizeTier: 1, col: 0, slotV: 0.89, pocketY: -1.36 },
  { text: "Terraform", categoryIndex: 0, sizeTier: 2, col: 2, slotV: 0.895, pocketY: -1.37 },
];

export const KEYWORD_SPECS: readonly KeywordSpec[] = CURATED_COLUMN_ITEMS.map(
  (item, idx) => {
    const slotU = item.col === 0 ? 0.21 : item.col === 1 ? 0.5 : 0.79;
    const pocketX = item.col === 0 ? -0.95 : item.col === 1 ? 0.0 : 0.95;
    const scale = getWordTierScale(item.sizeTier);
    const chipWidthNorm = Math.min(
      0.24,
      Math.max(0.08, item.text.length * 0.018 * scale),
    );
    return {
      id: idx,
      text: item.text,
      categoryIndex: item.categoryIndex,
      sizeTier: item.sizeTier,
      isMetric: Boolean(item.isMetric),
      slotU,
      slotV: item.slotV,
      pocketX,
      pocketY: item.pocketY,
      chipWidthNorm,
      bandIndex: Math.floor(idx / 3),
    };
  },
);

/** Extra resume detail bars (strictly below header v >= 0.215) that lift as InstancedMesh gold ticks. */
export const TICK_SPECS: readonly TickSlotSpec[] = Array.from(
  { length: 28 },
  (_, index) => {
    const row = Math.floor(index / 4);
    const col = index % 4;
    const slotU = 0.16 + col * 0.22 + (row % 2 === 0 ? 0.015 : -0.01);
    const slotV = 0.245 + row * 0.09;
    const categoryIndex = index % ATS_CATEGORIES.length;
    const widthNorm = 0.075 + ((index * 13) % 5) * 0.013;
    return {
      id: index,
      categoryIndex,
      slotU,
      slotV,
      widthNorm,
    };
  },
);
