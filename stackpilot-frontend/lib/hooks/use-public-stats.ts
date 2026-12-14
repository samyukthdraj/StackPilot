"use client";

import { useQuery } from "@tanstack/react-query";
import {
  fetchPublicStatsClient,
  type PublicStats,
} from "@/lib/api/public-stats";

export type { PublicStats };

const PUBLIC_STATS_REFETCH_MS = 60 * 1000;
let lastKnownPublicStats: PublicStats | null = null;

interface UsePublicStatsOptions {
  initialData?: PublicStats | null;
  initialDataUpdatedAt?: number;
}

export function usePublicStats(options?: UsePublicStatsOptions) {
  const seed = options?.initialData ?? lastKnownPublicStats ?? undefined;
  const seedUpdatedAt =
    options?.initialData && options.initialDataUpdatedAt
      ? options.initialDataUpdatedAt
      : undefined;

  return useQuery<PublicStats | null>({
    queryKey: ["public", "stats"],
    queryFn: async () => {
      const fresh = await fetchPublicStatsClient();
      lastKnownPublicStats = fresh;
      return fresh;
    },
    initialData: seed,
    initialDataUpdatedAt: seedUpdatedAt,
    staleTime: PUBLIC_STATS_REFETCH_MS,
    gcTime: 10 * 60 * 1000,
    retry: false,
    refetchInterval: PUBLIC_STATS_REFETCH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: true,
  });
}
