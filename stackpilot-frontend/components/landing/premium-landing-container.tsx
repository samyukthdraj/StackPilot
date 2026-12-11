"use client";

import { useRouter } from "next/navigation";
import { useMotion } from "@/components/providers/motion-provider";
import { authUtil } from "@/lib/api/auth";
import { PremiumHero } from "./premium-hero";
import { PremiumFeatures } from "./premium-features";
import { PremiumStats } from "./premium-stats";
import { PremiumHowItWorks } from "./premium-how-it-works";
import { PremiumCTA } from "./premium-cta";
import { PremiumPageLayout } from "./premium-page-layout";
import { ScrollSoftPrompt } from "./scroll-soft-prompt";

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
        <PremiumFeatures />
        <PremiumStats />
        <PremiumHowItWorks />
        <PremiumCTA onGetStarted={handleGetStarted} />
      </PremiumPageLayout>
      <ScrollSoftPrompt onAction={handleGetStarted} />
    </div>
  );
}
