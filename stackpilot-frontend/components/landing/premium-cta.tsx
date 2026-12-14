"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { attachMagneticButtons } from "./magnetic";
import { usePublicStats, type PublicStats } from "@/lib/hooks/use-public-stats";

interface PremiumCTAProps {
  onGetStarted: () => void;
  variant?: "dark" | "gold";
  initialPublicStats?: PublicStats | null;
  initialStatsFetchedAt?: number;
}

export function PremiumCTA({
  onGetStarted,
  variant = "dark",
  initialPublicStats = null,
  initialStatsFetchedAt,
}: PremiumCTAProps) {
  const isGold = variant === "gold";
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
      className={
        isGold
          ? "premium-hero premium-cta-gold"
          : "premium-hero premium-section-dark"
      }
      data-cursor-theme={isGold ? "gold" : "dark"}
    >
      <div className="premium-container premium-text-center">
        <h2
          className="premium-headline-large premium-mb-60"
          style={isGold ? { color: "#0d0d0d" } : undefined}
        >
          Ready to Accelerate Your Career?
        </h2>
        {isGold && (
          <p className="premium-cta-gold-supporting">
            Deterministic 6-category ATS scoring and weighted job match feedback
            in one focused workspace.
          </p>
        )}
        <button
          onClick={onGetStarted}
          className={
            isGold
              ? "premium-btn-pill premium-btn-gold-dark magnetic-btn"
              : "premium-btn-pill premium-btn-light magnetic-btn"
          }
          aria-label="Scan my resume free with StackPilot"
        >
          Scan my resume free
        </button>
        <p
          className={
            isGold ? "premium-label-small premium-cta-gold-limit" : "premium-label-small"
          }
          style={isGold ? undefined : { marginTop: "30px", opacity: 0.6 }}
        >
          {limitSummary}
        </p>
      </div>
    </section>
  );
}
