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
  voidDustCount: number;
  hallMoteCount: number;
  dprMax: number;
  antialias: boolean;
  doorTexture: readonly [number, number];
  siblingTexture: readonly [number, number];
}

export const TIER_CONFIG: Record<QualityTier, TierSettings> = {
  HIGH: {
    tier: "HIGH",
    wordCount: 60,
    voidDustCount: 400,
    hallMoteCount: 120,
    dprMax: 1.75,
    antialias: true,
    doorTexture: [1024, 1792],
    siblingTexture: [512, 768],
  },
  MEDIUM: {
    tier: "MEDIUM",
    wordCount: 40,
    voidDustCount: 250,
    hallMoteCount: 80,
    dprMax: 1.5,
    antialias: true,
    doorTexture: [768, 1344],
    siblingTexture: [384, 576],
  },
  LOW: {
    tier: "LOW",
    wordCount: 24,
    voidDustCount: 120,
    hallMoteCount: 48,
    dprMax: 1.0,
    antialias: false,
    doorTexture: [768, 1344],
    siblingTexture: [256, 384],
  },
};

export const SHEET_CENTER: readonly [number, number, number] = [1.15, 0.0, 0.0];
export const SHEET_WIDTH = 2.6;
export const SHEET_HEIGHT = 3.5;

export const COLUMNS_BASE_POS: readonly [number, number, number] = [
  4.95, -0.55, -1.2,
];
export const COLUMN_SPACING = 0.64;

export interface KeywordSpec {
  id: number;
  text: string;
  categoryIndex: number;
  /** Normalized horizontal slot on the Sample resume sheet [0..1] left->right */
  slotU: number;
  /** Normalized vertical slot on the Sample resume sheet [0..1] top->bottom */
  slotV: number;
  /** Width weight hint on texture [0..1] */
  chipWidthNorm: number;
}

const RAW_KEYWORDS: ReadonlyArray<readonly [string, number]> = [
  ["TypeScript", 0],
  ["React", 0],
  ["Next.js", 0],
  ["Node.js", 0],
  ["PostgreSQL", 0],
  ["Scaled +340%", 1],
  ["NestJS", 0],
  ["Architected", 5],
  ["Docker", 0],
  ["EXPERIENCE", 3],
  ["TypeORM", 0],
  ["42ms p99", 1],
  ["Redis", 0],
  ["Senior SWE", 2],
  ["GraphQL", 0],
  ["Kubernetes", 0],
  ["CI/CD", 4],
  ["Deployed", 5],
  ["REST APIs", 4],
  ["1.4M req/day", 1],
  ["SUMMARY", 3],
  ["Python", 0],
  ["Go", 0],
  ["Cut cost 38%", 1],
  ["Distributed", 4],
  ["SKILLS", 3],
  ["WebGL", 0],
  ["Orchestrated", 5],
  ["AWS", 0],
  ["Platform Team", 2],
  ["99.98% SLA", 1],
  ["Telemetry", 4],
  ["Terraform", 0],
  ["Linux", 0],
  ["Zero-Downtime", 4],
  ["PROJECTS", 3],
  ["GitHub Actions", 4],
  ["Reduced 60%", 1],
  ["SQL", 0],
  ["Optimized", 5],
  ["Queues", 4],
  ["Staff Track", 2],
  ["Streaming", 4],
  ["OAuth2", 0],
  ["Playwright", 0],
  ["EDUCATION", 3],
  ["65k users", 1],
  ["Rate Limiting", 4],
  ["WebSockets", 0],
  ["Automated", 5],
  ["Tailwind", 0],
  ["Auth JWT", 4],
  ["Backend Lead", 2],
  ["3.2x throughput", 1],
  ["Strict TS", 4],
  ["Unit Tests", 4],
  ["Delivered", 5],
  ["Cloudflare", 0],
  ["Cache Layer", 4],
  ["Indexed Search", 4],
];

/**
 * Maps each keyword deterministically onto one of 12 resume rows × 5 slots
 * so the sheet CanvasTexture draws empty slots at the exact origin coordinates.
 */
export const KEYWORD_SPECS: readonly KeywordSpec[] = RAW_KEYWORDS.map(
  ([text, categoryIndex], index) => {
    const row = Math.floor(index / 5);
    const col = index % 5;
    const slotU = 0.13 + col * 0.178 + (row % 2 === 0 ? 0 : 0.025);
    const slotV = 0.24 + row * 0.056;
    const chipWidthNorm = Math.min(0.15, Math.max(0.08, text.length * 0.0115));

    return {
      id: index,
      text,
      categoryIndex,
      slotU,
      slotV,
      chipWidthNorm,
    };
  },
);
