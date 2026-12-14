export interface PublicStats {
  resumesAnalyzed: number;
  jobsIndexed: number;
  companiesIndexed: number;
  registeredDevelopers: number;
  limits: {
    dailyResumeScans: number;
    freeTierSavedJobs: number;
  };
}

const SERVER_STATS_TIMEOUT_MS = 1500;
const CLIENT_STATS_TIMEOUT_MS = 2000;

export function isValidPublicStats(value: unknown): value is PublicStats {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  const limits = candidate.limits as Record<string, unknown> | undefined;

  return (
    typeof candidate.resumesAnalyzed === "number" &&
    typeof candidate.jobsIndexed === "number" &&
    typeof candidate.companiesIndexed === "number" &&
    typeof candidate.registeredDevelopers === "number" &&
    Boolean(limits) &&
    typeof limits?.dailyResumeScans === "number" &&
    typeof limits?.freeTierSavedJobs === "number"
  );
}

function getStatsEndpointUrl(): string {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
  return `${apiUrl}/public/stats`;
}

function extractPayload(json: unknown): PublicStats | null {
  const payload =
    json && typeof json === "object" && "data" in json
      ? (json as { data?: unknown }).data
      : json;

  return isValidPublicStats(payload) ? payload : null;
}

export interface ServerPublicStatsResult {
  stats: PublicStats | null;
  fetchedAt?: number;
}

/**
 * Server-side fetch for landing SSR HTML (60s ISR revalidation, 1.5s timeout).
 * Fails silently to null so sleeping/unreachable backends never block initial paint.
 */
export async function fetchPublicStatsOnServer(): Promise<ServerPublicStatsResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    SERVER_STATS_TIMEOUT_MS,
  );

  try {
    const response = await fetch(getStatsEndpointUrl(), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
      next: { revalidate: 60 },
    });

    if (!response.ok) return { stats: null };
    const json = (await response.json()) as unknown;
    const stats = extractPayload(json);
    return {
      stats,
      fetchedAt: stats ? Date.now() : undefined,
    };
  } catch {
    return { stats: null };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Client-side refetch helper: throws on failure so TanStack Query preserves the
 * last loaded stats instead of clearing live counts back to empty.
 */
export async function fetchPublicStatsClient(): Promise<PublicStats> {
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    CLIENT_STATS_TIMEOUT_MS,
  );

  try {
    const response = await fetch(getStatsEndpointUrl(), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Public stats status ${response.status}`);
    }

    const json = (await response.json()) as unknown;
    const parsed = extractPayload(json);
    if (!parsed) {
      throw new Error("Invalid public stats payload");
    }
    return parsed;
  } finally {
    clearTimeout(timeoutId);
  }
}
