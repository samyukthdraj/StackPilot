export const PALETTE = {
  void: "#0d0d0d",
  cream: "#f5f0e8",
  gold: "#f5c842",
  highlight: "#fff2c2",
  mutedGold: "#8a6a00",
  warmDoor: "#e9b84a",
  missingRed: "#d4533b",
} as const;

export const FULL_FILM_TRAVEL_SVH = 800;
export const FULL_FILM_WRAPPER_SVH = 100 + FULL_FILM_TRAVEL_SVH;
export const M1_MAX_PROGRESS = 0.34;
export const M1_WRAPPER_HEIGHT_SVH = Math.round(
  100 + FULL_FILM_TRAVEL_SVH * M1_MAX_PROGRESS,
);

/** Single-layer exponential damping constant (12–14 range -> ~164ms to 90% settle). */
export const FILM_DAMP_LAMBDA = 14;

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

export const COLUMNS_BASE_POS: readonly [number, number, number] = [
  4.95, -0.78, -1.2,
];
export const COLUMN_SPACING = 0.54;
export const COLUMN_BLOCK_WIDTH = 0.38;
export const COLUMN_BLOCK_HEIGHT = 0.185;
export const COLUMN_BLOCK_GAP = 0.032;

export const WORD_BASE_FONT_SIZE = 0.168;
export type WordSizeTier = 0 | 1 | 2;

export function getWordTierScale(sizeTier: WordSizeTier): number {
  return sizeTier === 0 ? 1.0 : sizeTier === 1 ? 0.75 : 0.55;
}

export function getWordTierOpacity(sizeTier: WordSizeTier): number {
  return sizeTier === 2 ? 0.7 : 1.0;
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

interface RawWordToken {
  text: string;
  categoryIndex: number;
  sizeTier: WordSizeTier;
  isMetric?: boolean;
}

/**
 * 20 curated technical & metric tokens ordered across 8 staggered alternating
 * [3-short, 2-long] bands so neither sheet origins nor lifted words overlap on
 * desktop (1440/1920) or portrait (390) viewports:
 * - 7 primary (tier 0, scale 1.0)
 * - 7 secondary (tier 1, scale 0.75)
 * - 6 tertiary (tier 2, scale 0.55, 70% opacity; includes 3 tracked metrics)
 */
const CURATED_TOKENS: readonly RawWordToken[] = [
  // Band 0 (3 short)
  { text: "React", categoryIndex: 0, sizeTier: 0 },
  { text: "42MS P99", categoryIndex: 1, sizeTier: 2, isMetric: true },
  { text: "AWS", categoryIndex: 0, sizeTier: 1 },
  // Band 1 (2 long)
  { text: "TypeScript", categoryIndex: 0, sizeTier: 0 },
  { text: "GraphQL", categoryIndex: 0, sizeTier: 1 },
  // Band 2 (3 short)
  { text: "Docker", categoryIndex: 0, sizeTier: 0 },
  { text: "Go", categoryIndex: 0, sizeTier: 2 },
  { text: "CI/CD", categoryIndex: 4, sizeTier: 1 },
  // Band 3 (2 long)
  { text: "PostgreSQL", categoryIndex: 0, sizeTier: 0 },
  { text: "10M REQ/DAY", categoryIndex: 1, sizeTier: 2, isMetric: true },
  // Band 4 (3 short)
  { text: "Next.js", categoryIndex: 0, sizeTier: 0 },
  { text: "TypeORM", categoryIndex: 0, sizeTier: 2 },
  { text: "Redis", categoryIndex: 0, sizeTier: 1 },
  // Band 5 (2 long)
  { text: "Kubernetes", categoryIndex: 0, sizeTier: 0 },
  { text: "REST APIs", categoryIndex: 4, sizeTier: 1 },
  // Band 6 (3 short)
  { text: "Node.js", categoryIndex: 0, sizeTier: 0 },
  { text: "-38% COST", categoryIndex: 1, sizeTier: 2, isMetric: true },
  { text: "NestJS", categoryIndex: 0, sizeTier: 1 },
  // Band 7 (2 long)
  { text: "Python", categoryIndex: 0, sizeTier: 1 },
  { text: "Terraform", categoryIndex: 0, sizeTier: 2 },
];

const BAND_X_LANES: ReadonlyArray<readonly number[]> = [
  [-0.96, 0.02, 0.98],
  [-0.64, 0.68],
  [-1.0, 0.0, 1.0],
  [-0.62, 0.66],
  [-0.98, 0.02, 0.98],
  [-0.64, 0.68],
  [-0.96, 0.0, 0.98],
  [-0.58, 0.64],
];

const BAND_V_CENTERS = [0.14, 0.22, 0.30, 0.38, 0.46, 0.54, 0.72, 0.83] as const;
const BAND_Y_POCKETS = [1.62, 1.26, 0.9, 0.54, 0.18, -0.18, -0.78, -1.24] as const;

export const KEYWORD_SPECS: readonly KeywordSpec[] = (() => {
  const specs: KeywordSpec[] = [];
  let tokenIdx = 0;

  for (
    let band = 0;
    band < BAND_X_LANES.length && tokenIdx < CURATED_TOKENS.length;
    band++
  ) {
    const xs = BAND_X_LANES[band];
    const vBand = BAND_V_CENTERS[band];
    const yWorldBand = BAND_Y_POCKETS[band];

    for (
      let col = 0;
      col < xs.length && tokenIdx < CURATED_TOKENS.length;
      col++
    ) {
      const token = CURATED_TOKENS[tokenIdx];
      const slotU = 0.5 + xs[col] * 0.32;
      const slotV =
        vBand + (col === 1 && xs.length === 3 ? -0.028 : col * 0.01);
      const scale = getWordTierScale(token.sizeTier);
      const chipWidthNorm = Math.min(
        0.24,
        Math.max(0.08, token.text.length * 0.018 * scale),
      );

      specs.push({
        id: tokenIdx,
        text: token.text,
        categoryIndex: token.categoryIndex,
        sizeTier: token.sizeTier,
        isMetric: Boolean(token.isMetric),
        slotU,
        slotV,
        pocketX: xs[col] * 1.12,
        pocketY:
          yWorldBand +
          (col === 1 && xs.length === 3 ? 0.05 : col === 0 ? -0.01 : 0.01),
        chipWidthNorm,
        bandIndex: band,
      });
      tokenIdx += 1;
    }
  }

  return specs;
})();

/** Extra resume detail bars that lift as small InstancedMesh gold ticks instead of text. */
export const TICK_SPECS: readonly TickSlotSpec[] = Array.from(
  { length: 28 },
  (_, index) => {
    const row = Math.floor(index / 4);
    const col = index % 4;
    const slotU = 0.14 + col * 0.235 + (row % 2 === 0 ? 0.02 : -0.01);
    const slotV = 0.18 + row * 0.094;
    const categoryIndex = index % ATS_CATEGORIES.length;
    const widthNorm = 0.08 + ((index * 13) % 5) * 0.014;
    return {
      id: index,
      categoryIndex,
      slotU,
      slotV,
      widthNorm,
    };
  },
);
