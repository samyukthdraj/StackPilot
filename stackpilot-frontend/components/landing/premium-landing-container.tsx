"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { useMotion } from "@/components/providers/motion-provider";
import { authUtil } from "@/lib/api/auth";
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
const WordsMatterFilm = dynamic(
  () => import("./film").then((mod) => mod.WordsMatterFilm),
  { ssr: false },
);

interface FilmFlags {
  enabled: boolean;
  debug: boolean;
}

const DEFAULT_FILM_FLAGS: FilmFlags = { enabled: false, debug: false };
let lastSearchKey = "";
let cachedFlags: FilmFlags = DEFAULT_FILM_FLAGS;

function subscribeFilmFlags() {
  return () => {};
}

function getClientFilmFlags(): FilmFlags {
  const envEnabled = process.env.NEXT_PUBLIC_FILM === "1";
  if (typeof window === "undefined") {
    return envEnabled ? { enabled: true, debug: false } : DEFAULT_FILM_FLAGS;
  }

  const key = `${envEnabled ? "1" : "0"}|${window.location.search}`;
  if (key === lastSearchKey) return cachedFlags;

  const params = new URLSearchParams(window.location.search);
  const filmValues = params.getAll("film");
  const enabled = envEnabled || filmValues.includes("on");
  const debug = filmValues.includes("debug") || params.get("debug") === "1";

  lastSearchKey = key;
  cachedFlags = { enabled, debug };
  return cachedFlags;
}

function getServerFilmFlags(): FilmFlags {
  return process.env.NEXT_PUBLIC_FILM === "1"
    ? { enabled: true, debug: false }
    : DEFAULT_FILM_FLAGS;
}

export function PremiumLandingContainer() {
  const router = useRouter();
  const { scrollTo } = useMotion();
  const filmFlags = useSyncExternalStore(
    subscribeFilmFlags,
    getClientFilmFlags,
    getServerFilmFlags,
  );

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
      <PremiumPageLayout>
        {filmFlags.enabled ? (
          <WordsMatterFilm
            debugMode={filmFlags.debug}
            onGetStarted={handleGetStarted}
            onSkipToFeatures={handleSkipToFeatures}
          />
        ) : (
          <>
            <PremiumHero
              onGetStarted={handleGetStarted}
              onSeeHowItWorks={handleSeeHowItWorks}
            />
            <PremiumHowItWorks />
          </>
        )}
        <PremiumStats />
        <FeaturesIndex />
        <PremiumCTA onGetStarted={handleGetStarted} />
      </PremiumPageLayout>
      <ScrollSoftPrompt onAction={handleGetStarted} />
    </div>
  );
}
