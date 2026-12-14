"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useState, useSyncExternalStore } from "react";
import { useMotion } from "@/components/providers/motion-provider";
import type { PublicStats } from "@/lib/api/public-stats";
import { authUtil } from "@/lib/api/auth";
import { CTA_THEME } from "./film/constants";
import { PremiumHero } from "./premium-hero";
import { PremiumPageLayout } from "./premium-page-layout";

const PremiumHowItWorks = dynamic(() =>
  import("./premium-how-it-works").then((mod) => mod.PremiumHowItWorks),
);
const PremiumStats = dynamic(() =>
  import("./premium-stats").then((mod) => mod.PremiumStats),
);
const FeaturesIndex = dynamic(() =>
  import("./features-index").then((mod) => mod.FeaturesIndex),
);
const PremiumCTA = dynamic(() =>
  import("./premium-cta").then((mod) => mod.PremiumCTA),
);
const ScrollSoftPrompt = dynamic(
  () => import("./scroll-soft-prompt").then((mod) => mod.ScrollSoftPrompt),
  { ssr: false },
);
const WordsMatterFilm = dynamic(() =>
  import("./film").then((mod) => mod.WordsMatterFilm),
);

interface FilmFlags {
  enabled: boolean;
  debug: boolean;
  debugFallback: string | null;
}

const DEFAULT_FILM_FLAGS: FilmFlags = {
  enabled: process.env.NEXT_PUBLIC_FILM !== "0",
  debug: false,
  debugFallback: null,
};
let lastSearchKey = "";
let cachedFlags: FilmFlags = DEFAULT_FILM_FLAGS;

function subscribeFilmFlags() {
  return () => {};
}

function getClientFilmFlags(): FilmFlags {
  const envDisabled = process.env.NEXT_PUBLIC_FILM === "0";
  if (typeof window === "undefined") {
    return envDisabled
      ? { enabled: false, debug: false, debugFallback: null }
      : DEFAULT_FILM_FLAGS;
  }

  const key = `${envDisabled ? "0" : "1"}|${window.location.search}`;
  if (key === lastSearchKey) return cachedFlags;

  const params = new URLSearchParams(window.location.search);
  const filmValues = params.getAll("film");
  const urlDisabled = filmValues.includes("off");
  const enabled = !envDisabled && !urlDisabled;
  const debug = filmValues.includes("debug") || params.get("debug") === "1";
  const debugFallback = debug ? params.get("fallback") : null;

  lastSearchKey = key;
  cachedFlags = { enabled, debug, debugFallback };
  return cachedFlags;
}

function getServerFilmFlags(): FilmFlags {
  return DEFAULT_FILM_FLAGS;
}

interface PremiumLandingContainerProps {
  initialPublicStats?: PublicStats | null;
  initialStatsFetchedAt?: number;
}

export function PremiumLandingContainer({
  initialPublicStats = null,
  initialStatsFetchedAt,
}: PremiumLandingContainerProps = {}) {
  const router = useRouter();
  const { scrollTo } = useMotion();
  const [filmFallback, setFilmFallback] = useState(false);
  const filmFlags = useSyncExternalStore(
    subscribeFilmFlags,
    getClientFilmFlags,
    getServerFilmFlags,
  );

  const showStaticFallback = filmFlags.enabled && filmFallback;
  const showLegacyPage = !filmFlags.enabled;
  const showLiveFilm = filmFlags.enabled && !filmFallback;

  const handleFallbackChange = useCallback((isFallback: boolean) => {
    setFilmFallback(isFallback);
  }, []);

  const handleGetStarted = () => {
    if (authUtil.isAuthenticated()) {
      router.push("/dashboard");
    } else {
      window.dispatchEvent(new CustomEvent("open-register"));
    }
  };

  const handleSeeHowItWorks = () => {
    scrollTo("#how-it-works");
  };

  const handleSkipToFeatures = () => {
    scrollTo("#features", { duration: 1.8 });
  };

  return (
    <div className="premium-landing-root">
      <PremiumPageLayout hideFooter={showLiveFilm}>
        {filmFlags.enabled ? (
          <WordsMatterFilm
            debugMode={filmFlags.debug}
            debugFallbackReason={filmFlags.debugFallback}
            initialPublicStats={initialPublicStats}
            initialStatsFetchedAt={initialStatsFetchedAt}
            onGetStarted={handleGetStarted}
            onSkipToFeatures={handleSkipToFeatures}
            onFallbackChange={handleFallbackChange}
          />
        ) : (
          <>
            <PremiumHero
              onSeeHowItWorks={handleSeeHowItWorks}
            />
            <PremiumHowItWorks />
          </>
        )}

        {showLiveFilm && (
          <div className="sr-only">
            <FeaturesIndex id="features-sr" />
          </div>
        )}

        {showLegacyPage && (
          <>
            <PremiumStats
              initialPublicStats={initialPublicStats}
              initialStatsFetchedAt={initialStatsFetchedAt}
            />
            <FeaturesIndex />
            <PremiumCTA
              variant="dark"
              onGetStarted={handleGetStarted}
              initialPublicStats={initialPublicStats}
              initialStatsFetchedAt={initialStatsFetchedAt}
            />
          </>
        )}

        {showStaticFallback && (
          <>
            <FeaturesIndex />
            <PremiumStats
              initialPublicStats={initialPublicStats}
              initialStatsFetchedAt={initialStatsFetchedAt}
            />
            <PremiumCTA
              variant={CTA_THEME}
              onGetStarted={handleGetStarted}
              initialPublicStats={initialPublicStats}
              initialStatsFetchedAt={initialStatsFetchedAt}
            />
          </>
        )}
      </PremiumPageLayout>
      {!showLiveFilm && <ScrollSoftPrompt onAction={handleGetStarted} />}
    </div>
  );
}
