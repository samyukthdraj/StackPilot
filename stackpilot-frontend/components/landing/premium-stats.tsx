"use client";

import { useMemo, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { usePublicStats, type PublicStats } from "@/lib/hooks/use-public-stats";
import {
  buildStatTiles,
  formatStatTileValue,
} from "@/lib/landing/public-stats-tiles";

interface PremiumStatsProps {
  initialPublicStats?: PublicStats | null;
  initialStatsFetchedAt?: number;
}

export function PremiumStats({
  initialPublicStats = null,
  initialStatsFetchedAt,
}: PremiumStatsProps = {}) {
  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const completedCountIdsRef = useRef<Set<string>>(new Set());
  const { data: stats } = usePublicStats({
    initialData: initialPublicStats,
    initialDataUpdatedAt: initialStatsFetchedAt,
  });

  const tiles = useMemo(() => buildStatTiles(stats), [stats]);
  const tilesSignature = tiles
    .map((tile) => `${tile.id}:${tile.numericValue ?? "none"}`)
    .join("|");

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
            const finalDisplay = formatStatTileValue(tile);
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
