import type { PublicStats } from "@/lib/api/public-stats";

export const MIN_PUBLIC_COUNT = 0;

export const FACTS_COUNT_BASE_START = 0.846;
export const FACTS_COUNT_STAGGER = 0.004;

export interface MetricTile {
  id: string;
  numericValue?: number;
  suffix?: string;
  displayText?: string;
  label: string;
  description: string;
}

export function buildStatTiles(
  stats: PublicStats | null | undefined,
): MetricTile[] {
  const jobsCount =
    stats && stats.jobsIndexed >= MIN_PUBLIC_COUNT
      ? stats.jobsIndexed
      : undefined;
  const companiesCount =
    stats && stats.companiesIndexed >= MIN_PUBLIC_COUNT
      ? stats.companiesIndexed
      : undefined;
  const resumesCount =
    stats && stats.resumesAnalyzed >= MIN_PUBLIC_COUNT
      ? stats.resumesAnalyzed
      : undefined;
  const accountsCount =
    stats && stats.registeredDevelopers >= MIN_PUBLIC_COUNT
      ? stats.registeredDevelopers
      : undefined;

  return [
    {
      id: "jobs-indexed",
      numericValue: jobsCount,
      displayText: "—",
      label: "Jobs indexed",
      description:
        "Developer job listings aggregated across connected job feeds",
    },
    {
      id: "companies-indexed",
      numericValue: companiesCount,
      displayText: "—",
      label: "Companies indexed",
      description: "Distinct employers across indexed developer listings",
    },
    {
      id: "resumes-analyzed",
      numericValue: resumesCount,
      displayText: "—",
      label: "Resumes analyzed",
      description: "Uploaded PDF resumes scored across 6 ATS categories",
    },
    {
      id: "registered-accounts",
      numericValue: accountsCount,
      displayText: "—",
      label: "Registered accounts",
      description: "Developer accounts created on StackPilot",
    },
  ];
}

export function computeStatCountWindow(value: number): number {
  const raw = 0.01 + 0.007 * Math.log10(Math.max(value, 1));
  return Math.min(0.036, Math.max(0.01, raw));
}

export function formatStatTileValue(tile: MetricTile, ratio = 1): string {
  if (tile.numericValue === undefined) {
    return tile.displayText ?? "—";
  }
  const scaled = Math.round(tile.numericValue * Math.min(1, Math.max(0, ratio)));
  return `${scaled.toLocaleString("en-US")}${tile.suffix ?? ""}`;
}

export function evaluateStatTileAtProgress(
  tile: MetricTile,
  progress: number,
  index: number,
): { display: string; settled: boolean; rawRatio: number } {
  if (tile.numericValue === undefined) {
    return {
      display: tile.displayText ?? "—",
      settled: true,
      rawRatio: 1,
    };
  }
  const startP = FACTS_COUNT_BASE_START + index * FACTS_COUNT_STAGGER;
  const winLen = computeStatCountWindow(tile.numericValue);
  const rawRatio = Math.min(1, Math.max(0, (progress - startP) / winLen));
  const eased = 1 - Math.pow(1 - rawRatio, 3);
  const scaled = Math.round(tile.numericValue * eased);
  return {
    display: `${scaled.toLocaleString("en-US")}${tile.suffix ?? ""}`,
    settled: rawRatio >= 1,
    rawRatio,
  };
}
