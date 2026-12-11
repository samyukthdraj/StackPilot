"use client";

import { Fragment, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { attachMagneticButtons } from "./magnetic";

interface PremiumHeroProps {
  onGetStarted: () => void;
  onSeeHowItWorks: () => void;
}

const HEADLINE_TEXT = "Elevate Your Developer Career with AI Intelligence";
const HEADLINE_WORDS = HEADLINE_TEXT.split(" ");

const DEMO_KEYWORDS = [
  "TypeScript",
  "React",
  "Next.js",
  "Node.js",
  "PostgreSQL",
];

const DEMO_SUGGESTIONS = [
  "Add Docker",
  "Quantify impact",
  "Missing: CI/CD",
];

const TARGET_SCORE = 92;
const RING_RADIUS = 34;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const TARGET_DASH_OFFSET = RING_CIRCUMFERENCE * (1 - TARGET_SCORE / 100);
const MAX_TILT_DEG = 6;

export function PremiumHero({
  onGetStarted,
  onSeeHowItWorks,
}: PremiumHeroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const scoreNumRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const container = sectionRef.current;
      if (!container) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".word span",
          { y: 40, clipPath: "inset(0 0 100% 0)", opacity: 0 },
          {
            y: 0,
            clipPath: "inset(0 0 0% 0)",
            opacity: 1,
            duration: 0.9,
            stagger: 0.05,
            ease: "power4.out",
            clearProps: "transform,clipPath,opacity",
          },
        );

        const ringEl = ringRef.current;
        const scoreEl = scoreNumRef.current;
        if (ringEl) {
          gsap.fromTo(
            ringEl,
            { strokeDashoffset: RING_CIRCUMFERENCE },
            {
              strokeDashoffset: TARGET_DASH_OFFSET,
              duration: 1.2,
              ease: "power3.out",
              delay: 0.15,
            },
          );
        }

        if (scoreEl) {
          const counter = { val: 0 };
          gsap.to(counter, {
            val: TARGET_SCORE,
            duration: 1.2,
            ease: "power3.out",
            delay: 0.15,
            onUpdate: () => {
              scoreEl.textContent = Math.round(counter.val).toString();
            },
            onComplete: () => {
              scoreEl.textContent = TARGET_SCORE.toString();
            },
          });
        }

        gsap.fromTo(
          ".hero-keyword-gold",
          { opacity: 0, clipPath: "inset(0 100% 0 0)" },
          {
            opacity: 1,
            clipPath: "inset(0 0% 0 0)",
            duration: 0.4,
            stagger: 0.15,
            ease: "power2.out",
            delay: 0.25,
            clearProps: "clipPath,opacity",
          },
        );

        gsap.fromTo(
          ".hero-annotation-chip",
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            stagger: 0.12,
            ease: "power3.out",
            delay: 0.9,
            clearProps: "transform,opacity",
          },
        );

        return attachMagneticButtons(container);
      });

      mm.add(
        "(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)",
        () => {
          const stage = stageRef.current;
          const card = cardRef.current;
          if (!stage || !card) return;

          gsap.set(card, { transformPerspective: 1000 });
          const tiltX = gsap.quickTo(card, "rotateX", {
            duration: 0.35,
            ease: "power2.out",
          });
          const tiltY = gsap.quickTo(card, "rotateY", {
            duration: 0.35,
            ease: "power2.out",
          });

          let cachedRect: DOMRect | null = null;
          let rafId: number | null = null;
          let latestX = 0;
          let latestY = 0;

          const invalidateRect = () => {
            cachedRect = null;
          };

          const flushTilt = () => {
            rafId = null;
            if (!cachedRect) {
              cachedRect = stage.getBoundingClientRect();
            }
            if (cachedRect.width === 0 || cachedRect.height === 0) return;

            const nx = Math.max(
              -1,
              Math.min(
                1,
                ((latestX - cachedRect.left) / cachedRect.width - 0.5) * 2,
              ),
            );
            const ny = Math.max(
              -1,
              Math.min(
                1,
                ((latestY - cachedRect.top) / cachedRect.height - 0.5) * 2,
              ),
            );

            tiltX(ny * -MAX_TILT_DEG);
            tiltY(nx * MAX_TILT_DEG);
          };

          const handlePointerEnter = () => {
            cachedRect = stage.getBoundingClientRect();
          };

          const handlePointerMove = (e: PointerEvent) => {
            latestX = e.clientX;
            latestY = e.clientY;
            if (rafId === null) {
              rafId = requestAnimationFrame(flushTilt);
            }
          };

          const handlePointerLeave = () => {
            if (rafId !== null) {
              cancelAnimationFrame(rafId);
              rafId = null;
            }
            cachedRect = null;
            gsap.to(card, {
              rotateX: 0,
              rotateY: 0,
              duration: 0.45,
              ease: "power2.out",
              overwrite: "auto",
            });
          };

          stage.addEventListener("pointerenter", handlePointerEnter, {
            passive: true,
          });
          stage.addEventListener("pointermove", handlePointerMove, {
            passive: true,
          });
          stage.addEventListener("pointerleave", handlePointerLeave, {
            passive: true,
          });
          window.addEventListener("resize", invalidateRect, { passive: true });
          window.addEventListener("scroll", invalidateRect, { passive: true });

          return () => {
            if (rafId !== null) cancelAnimationFrame(rafId);
            stage.removeEventListener("pointerenter", handlePointerEnter);
            stage.removeEventListener("pointermove", handlePointerMove);
            stage.removeEventListener("pointerleave", handlePointerLeave);
            window.removeEventListener("resize", invalidateRect);
            window.removeEventListener("scroll", invalidateRect);
            gsap.set(card, { clearProps: "transform" });
          };
        },
      );

      mm.add("(prefers-reduced-motion: reduce)", () => {
        if (ringRef.current) {
          gsap.set(ringRef.current, { strokeDashoffset: TARGET_DASH_OFFSET });
        }
        if (scoreNumRef.current) {
          scoreNumRef.current.textContent = TARGET_SCORE.toString();
        }
      });
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} className="premium-hero" data-cursor-theme="dark">
      <svg
        className="premium-hero-grain"
        width="100%"
        height="100%"
        aria-hidden="true"
      >
        <filter id="premium-hero-grain-filter">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <rect
          width="100%"
          height="100%"
          filter="url(#premium-hero-grain-filter)"
        />
      </svg>

      <div className="premium-hero-grid">
        <div className="premium-hero-copy">
          <p className="premium-label-small premium-hero-eyebrow">
            AI-POWERED RESUME OPTIMIZATION • JOB MATCHING • CAREER ACCELERATION
          </p>
          <h1
            className="premium-headline-large premium-hero-headline"
            aria-label={HEADLINE_TEXT}
          >
            {HEADLINE_WORDS.map((word, index) => (
              <Fragment key={`${word}-${index}`}>
                <span className="word" aria-hidden="true">
                  <span>{word}</span>
                </span>
                {index < HEADLINE_WORDS.length - 1 ? " " : ""}
              </Fragment>
            ))}
          </h1>
          <div className="premium-hero-ctas">
            <button
              type="button"
              onClick={onGetStarted}
              className="premium-btn-pill premium-btn-light magnetic-btn"
              aria-label="Scan my resume free with StackPilot"
            >
              Scan my resume free
            </button>
            <button
              type="button"
              onClick={onSeeHowItWorks}
              className="premium-btn-pill premium-btn-dark hero-secondary-btn magnetic-btn"
              aria-label="See how StackPilot works"
            >
              See how it works
            </button>
          </div>
        </div>

        <div ref={stageRef} className="premium-hero-card-stage">
          <div className="premium-hero-glow" aria-hidden="true" />

          <div
            ref={cardRef}
            className="hero-scan-card"
            role="region"
            aria-label="Sample resume ATS scan preview showing a score of 92 out of 100, matched keywords TypeScript, React, Next.js, Node.js, PostgreSQL, and 3 improvement suggestions"
          >
            <div className="hero-scan-header">
              <div>
                <div className="hero-scan-filename">senior-swe-resume.pdf</div>
                <div className="hero-scan-meta">6 ATS CATEGORIES • 5MB MAX</div>
              </div>

              <div className="hero-ring-wrap">
                <svg
                  className="hero-ring-svg"
                  width="80"
                  height="80"
                  viewBox="0 0 80 80"
                  aria-hidden="true"
                >
                  <circle
                    cx="40"
                    cy="40"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="rgba(245, 240, 232, 0.12)"
                    strokeWidth="6"
                  />
                  <circle
                    ref={ringRef}
                    cx="40"
                    cy="40"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="#f5c842"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={TARGET_DASH_OFFSET}
                    transform="rotate(-90 40 40)"
                  />
                </svg>
                <div className="hero-ring-label">
                  <span ref={scoreNumRef} className="hero-ring-score tabular-nums">
                    {TARGET_SCORE}
                  </span>
                  <span className="hero-ring-unit">ATS</span>
                </div>
              </div>
            </div>

            <div className="hero-scan-skeleton" aria-hidden="true">
              <div className="hero-skel-line hero-skel-title" />
              <div className="hero-skel-line hero-skel-subtitle" />
              <div className="hero-skel-divider" />
              <div className="hero-skel-line hero-skel-full" />
              <div className="hero-skel-line hero-skel-medium" />
              <div className="hero-skel-line hero-skel-short" />
            </div>

            <div className="hero-scan-block">
              <div className="hero-scan-section-title">MATCHED KEYWORDS</div>
              <div className="hero-keyword-list">
                {DEMO_KEYWORDS.map((keyword) => (
                  <span key={keyword} className="hero-keyword">
                    <span className="hero-keyword-base">{keyword}</span>
                    <span className="hero-keyword-gold" aria-hidden="true">
                      {keyword}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            <div className="hero-scan-block">
              <div className="hero-scan-section-title">ATS SUGGESTIONS</div>
              <div className="hero-annotation-list">
                {DEMO_SUGGESTIONS.map((chip) => (
                  <span key={chip} className="hero-annotation-chip">
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
