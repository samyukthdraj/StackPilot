"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { attachMagneticButtons } from "./magnetic";
import { usePublicStats, type PublicStats } from "@/lib/hooks/use-public-stats";

interface PremiumCTAProps {
  onGetStarted: () => void;
  initialPublicStats?: PublicStats | null;
  initialStatsFetchedAt?: number;
}

export function PremiumCTA({
  onGetStarted,
  initialPublicStats = null,
  initialStatsFetchedAt,
}: PremiumCTAProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const { data: stats } = usePublicStats({
    initialData: initialPublicStats,
    initialDataUpdatedAt: initialStatsFetchedAt,
  });

  const limitSummary = stats
    ? `NO CREDIT CARD REQUIRED • FREE PLAN: ${stats.limits.dailyResumeScans} SCANS PER DAY`
    : "NO CREDIT CARD REQUIRED • FREE PLAN WITH DAILY SCAN LIMITS";

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".premium-container",
          { y: 30, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            ease: "power2.out",
            scrollTrigger: {
              trigger: section,
              start: "top 85%",
              toggleActions: "play none none reverse",
            },
          },
        );

        return attachMagneticButtons(section);
      });
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      className="premium-hero premium-section-dark"
      data-cursor-theme="dark"
    >
      <div className="premium-container premium-text-center">
        <h2 className="premium-headline-large premium-mb-60">
          Ready to Accelerate Your Career?
        </h2>
        <button
          onClick={onGetStarted}
          className="premium-btn-pill premium-btn-light magnetic-btn"
          aria-label="Scan my resume free with StackPilot"
        >
          Scan my resume free
        </button>
        <p
          className="premium-label-small"
          style={{ marginTop: "30px", opacity: 0.6 }}
        >
          {limitSummary}
        </p>
      </div>
    </section>
  );
}
