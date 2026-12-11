"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useMotion } from "@/components/providers/motion-provider";

const MAX_TILT_DEG = 6;

const features = [
  {
    id: "optimize",
    title: "Optimize",
    description:
      "AI-powered resume parsing and 6-category ATS feedback with concrete improvement suggestions",
    terminalTitle: "stackpilot-cli — ats-audit",
    command: "stackpilot scan senior-swe-resume.pdf --categories=6",
    srSummary:
      "Optimize tab: Terminal runs stackpilot scan senior-swe-resume.pdf across 6 ATS categories and surfaces 3 actionable findings: replace passive verb in experience bullet 3, add scaling metrics to the backend project, and confirm hard technical skills parsed cleanly.",
  },
  {
    id: "match",
    title: "Match",
    description:
      "Weighted job matching across experience, skills, description keywords, and job recency",
    terminalTitle: "stackpilot-cli — job-matcher",
    command: "stackpilot match --weights exp:50,skills:30,kw:15,recency:5",
    srSummary:
      "Match tab: Terminal displays 3 ranked job matches: Senior Full-Stack Engineer at Acme Cloud with 88 percent match, Backend Platform Engineer at Northstar Systems with 81 percent match, and TypeScript Infrastructure Engineer at Veridian Dev with 76 percent match.",
  },
  {
    id: "accelerate",
    title: "Accelerate",
    description:
      "Spot missing skills against target descriptions, save roles, and track applications in one place",
    terminalTitle: "stackpilot-cli — skill-gaps",
    command: 'stackpilot gaps --target "Backend Platform Engineer"',
    srSummary:
      "Accelerate tab: Terminal displays skill coverage comparison bars against target job requirements: TypeScript and Node.js at 95 percent, PostgreSQL and TypeORM at 88 percent, Docker and Containers at 35 percent gap, and CI/CD Pipelines missing at 15 percent.",
  },
] as const;

const OPTIMIZE_ISSUES = [
  {
    severity: "HIGH",
    category: "actionVerbs (5%)",
    message:
      'Weak opener on bullet #3 — replace "Helped build API" with "Architected REST API"',
  },
  {
    severity: "MED",
    category: "projectStrength (20%)",
    message:
      "Add measurable scale numbers (latency, req/s, or %) to Distributed Cache project",
  },
  {
    severity: "PASS",
    category: "skillMatch (40%)",
    message:
      "Verified 14 hard skills parsed: TypeScript, React, Next.js, Node.js, PostgreSQL",
  },
] as const;

const MATCH_JOBS = [
  {
    title: "Senior Full-Stack Engineer",
    company: "Acme Cloud • Remote (US)",
    score: 88,
    breakdown: "Exp 92% • Skills 86% • Keywords 81%",
  },
  {
    title: "Backend Platform Engineer",
    company: "Northstar Systems • London, UK",
    score: 81,
    breakdown: "Exp 84% • Skills 80% • Keywords 75%",
  },
  {
    title: "TypeScript Infrastructure Engineer",
    company: "Veridian Dev • Berlin, DE",
    score: 76,
    breakdown: "Exp 78% • Skills 77% • Keywords 69%",
  },
] as const;

const ACCELERATE_GAPS = [
  {
    skill: "TypeScript & Node.js",
    status: "Matched",
    coverage: 95,
    isGap: false,
  },
  {
    skill: "PostgreSQL & TypeORM",
    status: "Matched",
    coverage: 88,
    isGap: false,
  },
  {
    skill: "Docker & Containers",
    status: "Gap detected",
    coverage: 35,
    isGap: true,
  },
  {
    skill: "CI/CD Pipelines",
    status: "Missing in resume",
    coverage: 15,
    isGap: true,
  },
] as const;

export function PremiumFeatures() {
  const sectionRef = useRef<HTMLElement>(null);
  const tiltCardRef = useRef<HTMLDivElement>(null);
  const panelBodyRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { prefersReducedMotion } = useMotion();
  const [activeTab, setActiveTab] = useState(0);
  const [transitionTick, setTransitionTick] = useState(0);
  const [typedLength, setTypedLength] = useState(0);

  const activeFeature = features[activeTab];
  const fullCommand = activeFeature.command;

  useEffect(() => {
    if (prefersReducedMotion) return;
    if (typedLength >= fullCommand.length) return;

    const timer = setTimeout(() => {
      setTypedLength((prev) => Math.min(fullCommand.length, prev + 1));
    }, 28);

    return () => clearTimeout(timer);
  }, [typedLength, fullCommand, prefersReducedMotion]);

  useGSAP(
    () => {
      const tiltCard = tiltCardRef.current;
      if (!tiltCard) return;

      const mm = gsap.matchMedia();

      mm.add(
        "(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)",
        () => {
          gsap.set(tiltCard, {
            transformPerspective: 1000,
            "--spot-x": 50,
            "--spot-y": 50,
            "--spot-opacity": 0,
          });

          const tiltX = gsap.quickTo(tiltCard, "rotateX", {
            duration: 0.35,
            ease: "power2.out",
          });
          const tiltY = gsap.quickTo(tiltCard, "rotateY", {
            duration: 0.35,
            ease: "power2.out",
          });
          const spotX = gsap.quickTo(tiltCard, "--spot-x", {
            duration: 0.25,
            ease: "power2.out",
          });
          const spotY = gsap.quickTo(tiltCard, "--spot-y", {
            duration: 0.25,
            ease: "power2.out",
          });
          const spotOpacity = gsap.quickTo(tiltCard, "--spot-opacity", {
            duration: 0.2,
            ease: "power2.out",
          });

          let cachedRect: DOMRect | null = null;
          let rafId: number | null = null;
          let latestX = 0;
          let latestY = 0;

          const invalidateRect = () => {
            cachedRect = null;
          };

          const flushPointer = () => {
            rafId = null;
            if (!cachedRect) {
              cachedRect = tiltCard.getBoundingClientRect();
            }
            if (cachedRect.width === 0 || cachedRect.height === 0) return;

            const ratioX = Math.max(
              0,
              Math.min(1, (latestX - cachedRect.left) / cachedRect.width),
            );
            const ratioY = Math.max(
              0,
              Math.min(1, (latestY - cachedRect.top) / cachedRect.height),
            );

            const nx = (ratioX - 0.5) * 2;
            const ny = (ratioY - 0.5) * 2;

            tiltX(ny * -MAX_TILT_DEG);
            tiltY(nx * MAX_TILT_DEG);
            spotX(ratioX * 100);
            spotY(ratioY * 100);
          };

          const handlePointerEnter = () => {
            cachedRect = tiltCard.getBoundingClientRect();
            spotOpacity(1);
          };

          const handlePointerMove = (e: PointerEvent) => {
            latestX = e.clientX;
            latestY = e.clientY;
            if (rafId === null) {
              rafId = requestAnimationFrame(flushPointer);
            }
          };

          const handlePointerLeave = () => {
            if (rafId !== null) {
              cancelAnimationFrame(rafId);
              rafId = null;
            }
            cachedRect = null;
            tiltX(0);
            tiltY(0);
            spotOpacity(0);
          };

          tiltCard.addEventListener("pointerenter", handlePointerEnter, {
            passive: true,
          });
          tiltCard.addEventListener("pointermove", handlePointerMove, {
            passive: true,
          });
          tiltCard.addEventListener("pointerleave", handlePointerLeave, {
            passive: true,
          });
          window.addEventListener("resize", invalidateRect, { passive: true });
          window.addEventListener("scroll", invalidateRect, { passive: true });

          return () => {
            if (rafId !== null) cancelAnimationFrame(rafId);
            tiltCard.removeEventListener("pointerenter", handlePointerEnter);
            tiltCard.removeEventListener("pointermove", handlePointerMove);
            tiltCard.removeEventListener("pointerleave", handlePointerLeave);
            window.removeEventListener("resize", invalidateRect);
            window.removeEventListener("scroll", invalidateRect);
            gsap.set(tiltCard, {
              clearProps: "transform,--spot-x,--spot-y,--spot-opacity",
            });
          };
        },
      );
    },
    { scope: sectionRef },
  );

  useGSAP(
    () => {
      if (transitionTick === 0) return;

      const panelBody = panelBodyRef.current;
      if (!panelBody) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          panelBody,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.32,
            ease: "power2.out",
            clearProps: "transform,opacity",
          },
        );
      });
    },
    { scope: sectionRef, dependencies: [transitionTick] },
  );

  const selectTab = (index: number) => {
    if (index === activeTab) return;
    setActiveTab(index);
    setTypedLength(0);
    setTransitionTick((n) => n + 1);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;

    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      nextIndex = (index + 1) % features.length;
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      nextIndex = (index - 1 + features.length) % features.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = features.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      selectTab(nextIndex);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const displayedCommand = prefersReducedMotion
    ? fullCommand
    : fullCommand.slice(0, typedLength);

  return (
    <section
      ref={sectionRef}
      className="premium-feature-tabs premium-section-light"
      id="features"
      data-cursor-theme="light"
    >
      <div className="premium-container">
        <div className="premium-tabs-container">
          <div
            className="premium-tab-list"
            role="tablist"
            aria-label="Platform capabilities"
            aria-orientation="vertical"
          >
            {features.map((feature, index) => {
              const isSelected = activeTab === index;
              return (
                <button
                  key={feature.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`feature-tab-${index}`}
                  aria-selected={isSelected}
                  aria-controls="feature-panel"
                  tabIndex={isSelected ? 0 : -1}
                  className={`premium-tab-item tab-item ${isSelected ? "active" : ""}`}
                  onClick={() => selectTab(index)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  <span className="premium-tab-title block">
                    {feature.title}
                  </span>
                  <span className="premium-tab-description block">
                    {feature.description}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            ref={tiltCardRef}
            id="feature-panel"
            role="tabpanel"
            aria-labelledby={`feature-tab-${activeTab}`}
            tabIndex={0}
            className="feature-terminal-card"
            data-cursor-theme="dark"
          >
            <div className="feature-terminal-spotlight" aria-hidden="true" />

            <div className="feature-terminal-bar">
              <div className="feature-terminal-dots" aria-hidden="true">
                <span className="feature-dot feature-dot-red" />
                <span className="feature-dot feature-dot-gold" />
                <span className="feature-dot feature-dot-green" />
              </div>
              <span className="feature-terminal-title">
                {activeFeature.terminalTitle}
              </span>
            </div>

            <div className="sr-only" aria-live="polite">
              {activeFeature.srSummary}
            </div>

            <div ref={panelBodyRef} className="feature-terminal-body">
              <div className="feature-terminal-prompt">
                <span className="feature-prompt-symbol" aria-hidden="true">
                  $
                </span>
                <span className="sr-only">{fullCommand}</span>
                <span aria-hidden="true">{displayedCommand}</span>
                {!prefersReducedMotion && (
                  <span
                    className="premium-typing-cursor"
                    aria-hidden="true"
                  >
                    _
                  </span>
                )}
              </div>

              {activeTab === 0 && (
                <div className="feature-panel-section">
                  <div className="feature-panel-heading">
                    <span>ATS ISSUES &amp; SIGNALS FOUND</span>
                    <span className="feature-score-pill">6 CATEGORIES</span>
                  </div>
                  <div className="feature-issue-list">
                    {OPTIMIZE_ISSUES.map((issue) => (
                      <div key={issue.category} className="feature-issue-item">
                        <div className="feature-issue-meta">
                          <span
                            className={`feature-severity-badge ${issue.severity === "PASS" ? "is-pass" : issue.severity === "HIGH" ? "is-high" : "is-med"}`}
                          >
                            {issue.severity}
                          </span>
                          <span className="feature-issue-category">
                            {issue.category}
                          </span>
                        </div>
                        <p className="feature-issue-message">{issue.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 1 && (
                <div className="feature-panel-section">
                  <div className="feature-panel-heading">
                    <span>TOP WEIGHTED JOB MATCHES</span>
                    <span className="feature-score-pill">50/30/15/5</span>
                  </div>
                  <div className="feature-match-list">
                    {MATCH_JOBS.map((job) => (
                      <div key={job.title} className="feature-match-card">
                        <div className="feature-match-top">
                          <div>
                            <div className="feature-match-title">
                              {job.title}
                            </div>
                            <div className="feature-match-company">
                              {job.company}
                            </div>
                          </div>
                          <span className="feature-match-pct tabular-nums">
                            {job.score}% match
                          </span>
                        </div>
                        <div className="feature-match-breakdown">
                          {job.breakdown}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 2 && (
                <div className="feature-panel-section">
                  <div className="feature-panel-heading">
                    <span>SKILL-GAP COVERAGE</span>
                    <span className="feature-score-pill">TARGET DIFF</span>
                  </div>
                  <div className="feature-gap-list">
                    {ACCELERATE_GAPS.map((item) => (
                      <div key={item.skill} className="feature-gap-item">
                        <div className="feature-gap-row">
                          <span className="feature-gap-skill">{item.skill}</span>
                          <span
                            className={`feature-gap-status ${item.isGap ? "is-gap" : "is-matched"}`}
                          >
                            {item.status} ({item.coverage}%)
                          </span>
                        </div>
                        <div
                          className="feature-gap-track"
                          role="progressbar"
                          aria-label={`${item.skill} coverage`}
                          aria-valuenow={item.coverage}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div
                            className={`feature-gap-fill ${item.isGap ? "is-gap" : "is-matched"}`}
                            style={{
                              transform: `scaleX(${item.coverage / 100})`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
