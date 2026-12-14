import {
  JOB_SHEET_PITCH,
  JOB_WALL_CENTER_X,
  KEYWORD_SPECS,
  MATCH_WEIGHTS,
} from "./constants";

export const SAMPLE_RESUME_SKILLS = [
  "TypeScript",
  "React",
  "Next.js",
  "Node.js",
  "NestJS",
  "PostgreSQL",
  "TypeORM",
  "Docker",
  "Kubernetes",
  "GraphQL",
  "Redis",
  "Python",
  "Go",
  "AWS",
  "CI/CD",
  "REST APIs",
  "Terraform",
] as const;

export const SAMPLE_RESUME_SKILL_SET: ReadonlySet<string> = new Set(
  SAMPLE_RESUME_SKILLS,
);

export interface JobChipSpec {
  skill: string;
  matched: boolean;
}

export interface JobWallRoleSeed {
  id: number;
  title: string;
  roleTag: string;
  required: readonly string[];
  experience: number;
  keywords: number;
  recency: number;
  lines: readonly [string, string, string];
  isDoor: boolean;
  x: number;
}

export interface JobWallSheetSpec extends JobWallRoleSeed {
  skillMatchRatio: number;
  matchPct: number;
  chips: readonly JobChipSpec[];
}

const MATCH_WEIGHT_BY_KEY = {
  experience:
    MATCH_WEIGHTS.find((w) => w.key === "experience")?.weight ?? 0.5,
  skills: MATCH_WEIGHTS.find((w) => w.key === "skills")?.weight ?? 0.3,
  keywords: MATCH_WEIGHTS.find((w) => w.key === "keywords")?.weight ?? 0.15,
  recency: MATCH_WEIGHTS.find((w) => w.key === "recency")?.weight ?? 0.05,
} as const;

export function computeJobFitPct(
  seed: Pick<
    JobWallRoleSeed,
    "required" | "experience" | "keywords" | "recency"
  >,
  resumeSkills: ReadonlySet<string> = SAMPLE_RESUME_SKILL_SET,
): { skillMatchRatio: number; matchPct: number } {
  let matchedCount = 0;
  for (const req of seed.required) {
    if (resumeSkills.has(req)) matchedCount += 1;
  }
  const skillMatchRatio =
    seed.required.length > 0 ? matchedCount / seed.required.length : 0;
  const rawScore =
    MATCH_WEIGHT_BY_KEY.experience * seed.experience +
    MATCH_WEIGHT_BY_KEY.skills * skillMatchRatio +
    MATCH_WEIGHT_BY_KEY.keywords * seed.keywords +
    MATCH_WEIGHT_BY_KEY.recency * seed.recency;

  return {
    skillMatchRatio,
    matchPct: Math.round(100 * rawScore),
  };
}

const JOB_WALL_ROLE_SEEDS: readonly JobWallRoleSeed[] = [
  {
    id: 0,
    title: "Backend API Engineer",
    roleTag: "EXAMPLE MATCH",
    required: [
      "Node.js",
      "PostgreSQL",
      "REST APIs",
      "RabbitMQ",
      "NestJS",
      "Redis",
      "OpenAPI",
    ],
    experience: 0.8,
    keywords: 0.82,
    recency: 0.85,
    lines: [
      "5+ years building production APIs",
      "Owns schema design and migrations",
      "Documents and versions endpoints",
    ],
    isDoor: false,
    x: JOB_WALL_CENTER_X - JOB_SHEET_PITCH * 2,
  },
  {
    id: 1,
    title: "Full-Stack TypeScript Dev",
    roleTag: "EXAMPLE MATCH",
    required: [
      "TypeScript",
      "React",
      "Next.js",
      "Playwright",
      "Node.js",
      "PostgreSQL",
      "GraphQL",
    ],
    experience: 0.88,
    keywords: 0.79,
    recency: 0.9,
    lines: [
      "4+ years shipping TypeScript apps",
      "Builds accessible React interfaces",
      "Writes end-to-end tests",
    ],
    isDoor: false,
    x: JOB_WALL_CENTER_X - JOB_SHEET_PITCH,
  },
  {
    id: 2,
    title: "Senior Platform Engineer",
    roleTag: "EXAMPLE MATCH · BEST FIT",
    required: [
      "Kubernetes",
      "Terraform",
      "AWS",
      "Docker",
      "CI/CD",
      "Go",
      "Prometheus",
    ],
    experience: 0.95,
    keywords: 0.92,
    recency: 1.0,
    lines: [
      "7+ years running Kubernetes in prod",
      "Automates infrastructure as code",
      "Leads on-call and incident reviews",
    ],
    isDoor: true,
    x: JOB_WALL_CENTER_X,
  },
  {
    id: 3,
    title: "Distributed Systems Dev",
    roleTag: "EXAMPLE MATCH",
    required: [
      "Go",
      "Kubernetes",
      "Redis",
      "Kafka",
      "PostgreSQL",
      "gRPC",
      "AWS",
    ],
    experience: 0.9,
    keywords: 0.87,
    recency: 0.9,
    lines: [
      "5+ years on high-throughput services",
      "Designs for retries and idempotency",
      "Profiles latency and throughput",
    ],
    isDoor: false,
    x: JOB_WALL_CENTER_X + JOB_SHEET_PITCH,
  },
  {
    id: 4,
    title: "Infrastructure Engineer",
    roleTag: "EXAMPLE MATCH",
    required: [
      "Terraform",
      "AWS",
      "CI/CD",
      "Ansible",
      "Python",
      "Linux",
      "Bash",
    ],
    experience: 0.82,
    keywords: 0.79,
    recency: 0.8,
    lines: [
      "4+ years managing cloud environments",
      "Maintains CI/CD pipelines",
      "Tracks cost and reliability",
    ],
    isDoor: false,
    x: JOB_WALL_CENTER_X + JOB_SHEET_PITCH * 2,
  },
];

export const JOB_WALL_SHEETS: readonly JobWallSheetSpec[] =
  JOB_WALL_ROLE_SEEDS.map((seed) => {
    const { skillMatchRatio, matchPct } = computeJobFitPct(seed);
    const chips: JobChipSpec[] = seed.required.slice(0, 4).map((skill) => ({
      skill,
      matched: SAMPLE_RESUME_SKILL_SET.has(skill),
    }));
    return {
      ...seed,
      skillMatchRatio,
      matchPct,
      chips,
    };
  });

const EXPECTED_FITS = [78, 86, 92, 84, 74] as const;

export function runJobWallDataAssertions(): void {
  const resumeKeywordSet = new Set(KEYWORD_SPECS.map((k) => k.text));
  for (const skill of SAMPLE_RESUME_SKILLS) {
    if (!resumeKeywordSet.has(skill)) {
      throw new Error(
        `Sample resume skill "${skill}" missing from lifted resume keywords`,
      );
    }
  }

  JOB_WALL_SHEETS.forEach((sheet, idx) => {
    if (sheet.matchPct !== EXPECTED_FITS[idx]) {
      throw new Error(
        `Job sheet ${sheet.title} expected computed fit ${EXPECTED_FITS[idx]}%, got ${sheet.matchPct}%`,
      );
    }
    for (const chip of sheet.chips) {
      if (!sheet.required.includes(chip.skill)) {
        throw new Error(
          `Shown chip "${chip.skill}" is not in "${sheet.title}" required list`,
        );
      }
      if (chip.matched && !resumeKeywordSet.has(chip.skill)) {
        throw new Error(
          `Matched skill "${chip.skill}" missing from sample resume list`,
        );
      }
    }
  });
}

if (process.env.NODE_ENV !== "production") {
  runJobWallDataAssertions();
}
