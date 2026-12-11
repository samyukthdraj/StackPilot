"use client";

import { useMemo, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { PublicStats, usePublicStats } from "@/lib/hooks/use-public-stats";

const LIVE_THRESHOLD = 100;

interface MetricTile {
  id: string;
  numericValue?: number;
  suffix?: string;
  displayText?: string;
  label: string;
  description: string;
}

function buildTiles(stats: PublicStats | null | undefined): MetricTile[] {
  const resumesTile: MetricTile =
    stats && stats.resumesAnalyzed >= LIVE_THRESHOLD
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
    stats && stats.jobsIndexed >= LIVE_THRESHOLD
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
    stats && stats.companiesIndexed >= LIVE_THRESHOLD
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
    stats && stats.registeredDevelopers >= LIVE_THRESHOLD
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

function formatTileValue(tile: MetricTile): string {
  if (tile.numericValue === undefined) {
    return tile.displayText ?? "";
  }
  return `${tile.numericValue.toLocaleString("en-US")}${tile.suffix ?? ""}`;
}

export function PremiumStats() {
  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const completedCountIdsRef = useRef<Set<string>>(new Set());
  const { data: stats } = usePublicStats();

  const tiles = useMemo(() => buildTiles(stats), [stats]);
  const tilesSignature = tiles.map((tile) => tile.id).join("|");

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (!hasRevealedRef.current) {
          gsap.fromTo(
            ".metric-card",
            { y: 40, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.75,
              stagger: 0.12,
              ease: "power3.out",
              scrollTrigger: {
                trigger: section,
                start: "top 80%",
                once: true,
              },
              onComplete: () => {
                hasRevealedRef.current = true;
              },
            },
          );
        }

        const cards = section.querySelectorAll<HTMLElement>("[data-stat-card]");
        cards.forEach((card) => {
          const id = card.getAttribute("data-stat-card");
          const valueEl = card.querySelector<HTMLElement>("[data-stat-value]");
          if (!id || !valueEl) return;

          const targetAttr = valueEl.getAttribute("data-stat-value");
          if (targetAttr === null || targetAttr === "") return;

          const target = Number(targetAttr);
          if (!Number.isFinite(target) || completedCountIdsRef.current.has(id)) {
            return;
          }

          const suffix = valueEl.getAttribute("data-stat-suffix") ?? "";

          ScrollTrigger.create({
            trigger: card,
            start: "top 85%",
            once: true,
            onEnter: () => {
              const state = { val: 0 };
              gsap.to(state, {
                val: target,
                duration: 1.4,
                ease: "power2.out",
                onUpdate: () => {
                  valueEl.textContent = `${Math.round(state.val).toLocaleString("en-US")}${suffix}`;
                },
                onComplete: () => {
                  valueEl.textContent = `${target.toLocaleString("en-US")}${suffix}`;
                  completedCountIdsRef.current.add(id);
                },
              });
            },
          });
        });

        ScrollTrigger.refresh();
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        const valueEls = section.querySelectorAll<HTMLElement>("[data-stat-value]");
        valueEls.forEach((valueEl) => {
          const target = Number(valueEl.getAttribute("data-stat-value"));
          const suffix = valueEl.getAttribute("data-stat-suffix") ?? "";
          if (Number.isFinite(target)) {
            valueEl.textContent = `${target.toLocaleString("en-US")}${suffix}`;
          }
        });
      });
    },
    { scope: sectionRef, dependencies: [tilesSignature] },
  );

  return (
    <section
      ref={sectionRef}
      className="premium-metrics-section premium-section-dark"
      data-cursor-theme="dark"
      aria-label="Platform capabilities and live metrics"
    >
      <div className="premium-container">
        <div className="metrics-grid">
          {tiles.map((tile) => {
            const finalDisplay = formatTileValue(tile);
            return (
              <div
                key={tile.id}
                className="metric-card"
                data-stat-card={tile.id}
              >
                <div
                  className="metric-number"
                  aria-label={`${finalDisplay} ${tile.label}`}
                >
                  <span className="sr-only">{finalDisplay}</span>
                  <span
                    className="tabular-nums"
                    aria-hidden="true"
                    data-stat-value={tile.numericValue}
                    data-stat-suffix={tile.suffix ?? ""}
                  >
                    {finalDisplay}
                  </span>
                </div>
                <div className="metric-label">{tile.label}</div>
                <div className="metric-description">{tile.description}</div>
                <div className="metric-border" aria-hidden="true" />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
