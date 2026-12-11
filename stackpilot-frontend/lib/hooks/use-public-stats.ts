import { useQuery } from "@tanstack/react-query";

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

const PUBLIC_STATS_TIMEOUT_MS = 2000;
const PUBLIC_STATS_CACHE_MS = 10 * 60 * 1000;

function isValidPublicStats(value: unknown): value is PublicStats {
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

async function fetchPublicStats(): Promise<PublicStats | null> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), PUBLIC_STATS_TIMEOUT_MS);

  try {
    const response = await fetch(`${apiUrl}/public/stats`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    if (!response.ok) return null;

    const json = (await response.json()) as { data?: unknown } | unknown;
    const payload =
      json && typeof json === "object" && "data" in json
        ? (json as { data?: unknown }).data
        : json;

    return isValidPublicStats(payload) ? payload : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function usePublicStats() {
  return useQuery<PublicStats | null>({
    queryKey: ["public", "stats"],
    queryFn: fetchPublicStats,
    staleTime: PUBLIC_STATS_CACHE_MS,
    gcTime: PUBLIC_STATS_CACHE_MS,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
