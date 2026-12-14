import type { PublicStats } from "@/lib/hooks/use-public-stats";

export const STATS_LIVE_THRESHOLD = 100;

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
  const resumesTile: MetricTile =
    stats && stats.resumesAnalyzed >= STATS_LIVE_THRESHOLD
      ? {
          id: `resumes-live-${stats.resumesAnalyzed}`,
          numericValue: stats.resumesAnalyzed,
          label: "Resumes Analyzed",
          description: "PDF resumes parsed and scored across StackPilot",
        }
      : {
          id: "ats-categories",
          numericValue: 6,
          label: "ATS Scoring Categories",
          description:
            "Evaluated across skills, projects, experience, structure, keywords, and action verbs",
        };

  const jobsTile: MetricTile =
    stats && stats.jobsIndexed >= STATS_LIVE_THRESHOLD
      ? {
          id: `jobs-live-${stats.jobsIndexed}`,
          numericValue: stats.jobsIndexed,
          label: "Jobs Indexed",
          description: "Developer job listings synced across connected sources",
        }
      : {
          id: "job-sources",
          numericValue: 3,
          label: "Job Sources Searched",
          description:
            "Live listings aggregated across JSearch, Adzuna, and Arbeitnow",
        };

  const companiesOrScansTile: MetricTile =
    stats && stats.companiesIndexed >= STATS_LIVE_THRESHOLD
      ? {
          id: `companies-live-${stats.companiesIndexed}`,
          numericValue: stats.companiesIndexed,
          label: "Companies Indexed",
          description: "Distinct employers across indexed developer listings",
        }
      : stats
        ? {
            id: `free-scans-live-${stats.limits.dailyResumeScans}`,
            numericValue: stats.limits.dailyResumeScans,
            label: "Free Scans Per Day",
            description: `Daily resume scans on the free tier (${stats.limits.freeTierSavedJobs} saved jobs max)`,
          }
        : {
            id: "free-scans-fact",
            displayText: "Free",
            label: "Daily Resume Scans",
            description:
              "Includes daily free-tier resume scans and job match tracking",
          };

  const developersOrUploadTile: MetricTile =
    stats && stats.registeredDevelopers >= STATS_LIVE_THRESHOLD
      ? {
          id: `developers-live-${stats.registeredDevelopers}`,
          numericValue: stats.registeredDevelopers,
          label: "Registered Developers",
          description:
            "Developers using StackPilot for resume optimization and matching",
        }
      : {
          id: "pdf-limit",
          numericValue: 5,
          suffix: "MB",
          label: "PDF Resumes Up To 5MB",
          description:
            "Text extracted from selectable PDF resumes and parsed with Gemini AI",
        };

  return [resumesTile, jobsTile, companiesOrScansTile, developersOrUploadTile];
}

export function formatStatTileValue(tile: MetricTile, ratio = 1): string {
  if (tile.numericValue === undefined) {
    return tile.displayText ?? "";
  }
  const scaled = Math.round(tile.numericValue * Math.min(1, Math.max(0, ratio)));
  return `${scaled.toLocaleString("en-US")}${tile.suffix ?? ""}`;
}
