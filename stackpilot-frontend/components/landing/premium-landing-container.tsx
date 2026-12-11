"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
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

export function PremiumLandingContainer() {
  const router = useRouter();
  const { scrollTo } = useMotion();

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

  return (
    <div className="premium-landing-root">
      <PremiumPageLayout>
        <PremiumHero
          onGetStarted={handleGetStarted}
          onSeeHowItWorks={handleSeeHowItWorks}
        />
        <PremiumHowItWorks />
        <PremiumStats />
        <FeaturesIndex />
        <PremiumCTA onGetStarted={handleGetStarted} />
      </PremiumPageLayout>
      <ScrollSoftPrompt onAction={handleGetStarted} />
    </div>
  );
}
