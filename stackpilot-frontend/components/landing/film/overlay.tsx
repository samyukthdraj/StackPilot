"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useMotion } from "@/components/providers/motion-provider";
import type { PublicStats } from "@/lib/api/public-stats";
import { usePublicStats } from "@/lib/hooks/use-public-stats";
import {
  buildStatTiles,
  computeStatCountWindow,
  evaluateStatTileAtProgress,
  FACTS_COUNT_BASE_START,
  FACTS_COUNT_STAGGER,
  formatStatTileValue,
} from "@/lib/landing/public-stats-tiles";
import { CTA_THEME } from "./constants";
import { attachMagneticButtons } from "../magnetic";

const HEADLINE_TEXT = "Elevate Your Developer Career with AI Intelligence";
const HEADLINE_WORDS = HEADLINE_TEXT.split(" ");

export interface FilmOverlayElements {
  hero: HTMLDivElement | null;
  scrollCue: HTMLDivElement | null;
  ch01: HTMLDivElement | null;
  ch02: HTMLDivElement | null;
  ch03: HTMLDivElement | null;
  hall01: HTMLDivElement | null;
  hall02: HTMLDivElement | null;
  hall03: HTMLDivElement | null;
  facts: HTMLDivElement | null;
  cta: HTMLDivElement | null;
  endCard: HTMLElement | null;
  endRule: HTMLDivElement | null;
  syncFactsCount: (ratio: number) => void;
}

interface FilmOverlayProps {
  debugMode: boolean;
  initialPublicStats?: PublicStats | null;
  initialStatsFetchedAt?: number;
  onRegisterElements: (elements: FilmOverlayElements) => void;
  onGetStarted: () => void;
  onSeeHowItWorks: () => void;
  onSkipToFeatures: () => void;
  onSkipToGetStarted: () => void;
  onFocusCta: () => void;
  onFocusEndCard: () => void;
  onBackToTop: () => void;
}

export function FilmOverlay({
  debugMode,
  initialPublicStats = null,
  initialStatsFetchedAt,
  onRegisterElements,
  onGetStarted,
  onSeeHowItWorks,
  onSkipToFeatures,
  onSkipToGetStarted,
  onFocusCta,
  onFocusEndCard,
  onBackToTop,
}: FilmOverlayProps) {
  const { prefersReducedMotion } = useMotion();
  const { data: stats } = usePublicStats({
    initialData: initialPublicStats,
    initialDataUpdatedAt: initialStatsFetchedAt,
  });
  const tiles = useMemo(() => buildStatTiles(stats), [stats]);
  const tilesRef = useRef(tiles);
  const lastProgressRef = useRef(0);
  const initializedTilesRef = useRef(false);
  const prevNumericRef = useRef<Array<number | null>>([null, null, null, null]);
  const activeTweensRef = useRef<Array<gsap.core.Tween | null>>([
    null,
    null,
    null,
    null,
  ]);
  const tweenOverridesRef = useRef<Array<string | null>>([
    null,
    null,
    null,
    null,
  ]);

  const overlayRootRef = useRef<HTMLDivElement>(null);
  const heroElRef = useRef<HTMLDivElement>(null);
  const scrollCueRef = useRef<HTMLDivElement>(null);
  const ch01ElRef = useRef<HTMLDivElement>(null);
  const ch02ElRef = useRef<HTMLDivElement>(null);
  const ch03ElRef = useRef<HTMLDivElement>(null);
  const hall01ElRef = useRef<HTMLDivElement>(null);
  const hall02ElRef = useRef<HTMLDivElement>(null);
  const hall03ElRef = useRef<HTMLDivElement>(null);
  const factsElRef = useRef<HTMLDivElement>(null);
  const factsNumRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const ctaElRef = useRef<HTMLDivElement>(null);
  const endCardElRef = useRef<HTMLElement>(null);
  const endRuleElRef = useRef<HTMLDivElement>(null);

  const syncFactsCount = useCallback((progress: number) => {
    lastProgressRef.current = progress;
    const activeTiles = tilesRef.current;
    activeTiles.forEach((tile, idx) => {
      const el = factsNumRefs.current[idx];
      if (!el) return;
      const { display } = evaluateStatTileAtProgress(tile, progress, idx);
      const out = tweenOverridesRef.current[idx] ?? display;
      if (el.textContent !== out) {
        el.textContent = out;
      }
    });
  }, []);

  useEffect(() => {
    tilesRef.current = tiles;
    const p = lastProgressRef.current;

    if (!initializedTilesRef.current) {
      initializedTilesRef.current = true;
      prevNumericRef.current = tiles.map((t) => t.numericValue ?? null);
      syncFactsCount(p);
      return;
    }

    tiles.forEach((tile, idx) => {
      const prev = prevNumericRef.current[idx];
      const next = tile.numericValue ?? null;
      if (prev === next) return;
      prevNumericRef.current[idx] = next;

      activeTweensRef.current[idx]?.kill();
      activeTweensRef.current[idx] = null;

      const settledAtRest =
        next !== null &&
        p >=
          FACTS_COUNT_BASE_START +
            idx * FACTS_COUNT_STAGGER +
            computeStatCountWindow(next);

      if (!prefersReducedMotion && settledAtRest && next !== null) {
        const proxy = { val: prev ?? 0 };
        const suffix = tile.suffix ?? "";
        activeTweensRef.current[idx] = gsap.to(proxy, {
          val: next,
          duration: 0.8,
          ease: "power2.out",
          onUpdate: () => {
            const formatted = `${Math.round(proxy.val).toLocaleString("en-US")}${suffix}`;
            tweenOverridesRef.current[idx] = formatted;
            const el = factsNumRefs.current[idx];
            if (el && el.textContent !== formatted) {
              el.textContent = formatted;
            }
          },
          onComplete: () => {
            tweenOverridesRef.current[idx] = null;
            activeTweensRef.current[idx] = null;
            syncFactsCount(lastProgressRef.current);
          },
        });
      } else {
        tweenOverridesRef.current[idx] = null;
        syncFactsCount(p);
      }
    });
  }, [tiles, prefersReducedMotion, syncFactsCount]);

  useEffect(() => {
    const tweens = activeTweensRef.current;
    return () => {
      tweens.forEach((tw) => tw?.kill());
    };
  }, []);

  const limitSummary = stats
    ? `NO CREDIT CARD REQUIRED • FREE PLAN: ${stats.limits.dailyResumeScans} SCANS PER DAY`
    : "NO CREDIT CARD REQUIRED • FREE PLAN WITH DAILY SCAN LIMITS";

  useEffect(() => {
    onRegisterElements({
      hero: heroElRef.current,
      scrollCue: scrollCueRef.current,
      ch01: ch01ElRef.current,
      ch02: ch02ElRef.current,
      ch03: ch03ElRef.current,
      hall01: hall01ElRef.current,
      hall02: hall02ElRef.current,
      hall03: hall03ElRef.current,
      facts: factsElRef.current,
      cta: ctaElRef.current,
      endCard: endCardElRef.current,
      endRule: endRuleElRef.current,
      syncFactsCount,
    });
    return () => {
      onRegisterElements({
        hero: null,
        scrollCue: null,
        ch01: null,
        ch02: null,
        ch03: null,
        hall01: null,
        hall02: null,
        hall03: null,
        facts: null,
        cta: null,
        endCard: null,
        endRule: null,
        syncFactsCount: () => {},
      });
    };
  }, [onRegisterElements, syncFactsCount, tiles]);

  useGSAP(
    () => {
      const root = overlayRootRef.current;
      if (!root) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".film-hero-word span",
          { y: 36, clipPath: "inset(0 0 100% 0)", opacity: 0 },
          {
            y: 0,
            clipPath: "inset(0 0 0% 0)",
            opacity: 1,
            duration: 0.85,
            stagger: 0.045,
            ease: "power4.out",
            clearProps: "transform,clipPath,opacity",
          },
        );

        return attachMagneticButtons(root);
      });
    },
    { scope: overlayRootRef },
  );

  return (
    <div ref={overlayRootRef} className="film-overlay-root">
      {debugMode && (
        <div className="film-safe-guides" aria-hidden="true">
          <div className="film-safe-line-v is-left-42">
            <span className="film-safe-label" style={{ top: 8, left: 4 }}>
              42% Text/Scene Split
            </span>
          </div>
          <div className="film-safe-line-v is-hero-52">
            <span className="film-safe-label" style={{ top: 28, left: 4 }}>
              52% Hero Sheet Min-Left
            </span>
          </div>
          <div className="film-safe-line-v is-com-68">
            <span className="film-safe-label" style={{ top: 48, left: 4 }}>
              68% CoM
            </span>
          </div>
          <div className="film-safe-line-h is-nav-clearance">
            <span className="film-safe-label" style={{ right: 8, top: 4 }}>
              --nav-h + clearance
            </span>
          </div>
          <div className="film-safe-line-h is-mobile-60">
            <span className="film-safe-label" style={{ right: 8, top: 4 }}>
              60% Mobile Subject Max-Bottom
            </span>
          </div>
        </div>
      )}

      {/* S0: Accessible Hero Copy & Primary Actions (LCP = h1) */}
      <div ref={heroElRef} className="film-overlay-hero">
        <div className="film-hero-copy-col">
          <p className="premium-label-small film-eyebrow">
            AI-POWERED RESUME OPTIMIZATION • JOB MATCHING • CAREER ACCELERATION
          </p>
          <h1 className="film-hero-headline" aria-label={HEADLINE_TEXT}>
            {HEADLINE_WORDS.map((word, index) => (
              <Fragment key={`${word}-${index}`}>
                <span className="film-hero-word" aria-hidden="true">
                  <span>{word}</span>
                </span>
                {index < HEADLINE_WORDS.length - 1 ? " " : ""}
              </Fragment>
            ))}
          </h1>
          <div className="film-hero-actions">
            <button
              type="button"
              onClick={onSeeHowItWorks}
              className="premium-btn-pill premium-btn-dark hero-secondary-btn magnetic-btn"
              aria-label="See how StackPilot works"
            >
              See how it works
            </button>
          </div>
          <div className="film-jump-row">
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                onSkipToFeatures();
              }}
              className="film-jump-link"
            >
              Skip to Features ↓
            </a>
            <a
              href="#get-started"
              onClick={(e) => {
                e.preventDefault();
                onSkipToGetStarted();
              }}
              className="film-jump-link"
            >
              Get Started ↓
            </a>
          </div>
        </div>
      </div>

      {/* Hero Scroll Cue (fades out cleanly by p = 0.016) */}
      <div ref={scrollCueRef} className="film-scroll-cue" aria-hidden="true">
        <span className="film-scroll-cue-label">SCROLL</span>
        <span className="film-scroll-cue-track">
          <span className="film-scroll-cue-runner" />
        </span>
      </div>

      {/* S1: Parse / Lift Chapter HUD (aria-hidden; FeaturesIndex provides SR copy) */}
      <div
        ref={ch01ElRef}
        className="film-chapter-panel"
        style={{ opacity: 0 }}
        aria-hidden="true"
      >
        <span className="film-chapter-num">01</span>
        <p className="film-chapter-eyebrow">PARSE</p>
        <p className="film-chapter-title">Words lift from the page</p>
        <p className="film-chapter-body">
          Gemini AI reads your PDF resume up to 5MB and extracts skills,
          metrics, roles, and project evidence from structured text.
        </p>
      </div>

      {/* S2: Score Columns Chapter HUD */}
      <div
        ref={ch02ElRef}
        className="film-chapter-panel"
        style={{ opacity: 0 }}
        aria-hidden="true"
      >
        <span className="film-chapter-num">02</span>
        <p className="film-chapter-eyebrow">SCORE</p>
        <p className="film-chapter-title">Weighted across 6 ATS signals</p>
        <p className="film-chapter-body">
          Every keyword settles into weighted columns: skills 40%, projects
          20%, experience 15%, structure 10%, keywords 10%, and action verbs 5%.
        </p>
      </div>

      {/* S3: Match Wall Chapter HUD */}
      <div
        ref={ch03ElRef}
        className="film-chapter-panel"
        style={{ opacity: 0 }}
        aria-hidden="true"
      >
        <span className="film-chapter-num">03</span>
        <p className="film-chapter-eyebrow">MATCH</p>
        <p className="film-chapter-title">Your signal reads live roles</p>
        <p className="film-chapter-body">
          Each listing scores your weighted profile by experience 50%, skills
          30%, keywords 15%, and recency 5%, opening the strongest fit.
        </p>
      </div>

      {/* S5 Hall Station 1: Optimize */}
      <div
        ref={hall01ElRef}
        className="film-chapter-panel is-hall-panel"
        style={{ opacity: 0 }}
        aria-hidden="true"
      >
        <span className="film-chapter-num" data-station-num="1">
          01
        </span>
        <p className="film-chapter-eyebrow">
          <span className="film-line-mask">
            <span className="film-line-inner" data-line-idx="0">
              OPTIMIZE
            </span>
          </span>
        </p>
        <p className="film-chapter-title">
          <span className="film-line-mask">
            <span className="film-line-inner" data-line-idx="1">
              Six-signal ATS breakdown
            </span>
          </span>
        </p>
        <p className="film-chapter-body">
          <span className="film-line-mask">
            <span className="film-line-inner" data-line-idx="2">
              See deterministic scores across skills, projects, experience,
              structure, keyword density, and action verbs with concrete edits.
            </span>
          </span>
        </p>
      </div>

      {/* S5 Hall Station 2: Match */}
      <div
        ref={hall02ElRef}
        className="film-chapter-panel is-hall-panel"
        style={{ opacity: 0 }}
        aria-hidden="true"
      >
        <span className="film-chapter-num" data-station-num="2">
          02
        </span>
        <p className="film-chapter-eyebrow">
          <span className="film-line-mask">
            <span className="film-line-inner" data-line-idx="0">
              MATCH
            </span>
          </span>
        </p>
        <p className="film-chapter-title">
          <span className="film-line-mask">
            <span className="film-line-inner" data-line-idx="1">
              Ranked across real weights
            </span>
          </span>
        </p>
        <p className="film-chapter-body">
          <span className="film-line-mask">
            <span className="film-line-inner" data-line-idx="2">
              Roles from indexed job feeds score against your profile:
              experience 50%, skills 30%, keywords 15%, and recency 5%.
            </span>
          </span>
        </p>
      </div>

      {/* S5 Hall Station 3: Accelerate */}
      <div
        ref={hall03ElRef}
        className="film-chapter-panel is-hall-panel"
        style={{ opacity: 0 }}
        aria-hidden="true"
      >
        <span className="film-chapter-num" data-station-num="3">
          03
        </span>
        <p className="film-chapter-eyebrow">
          <span className="film-line-mask">
            <span className="film-line-inner" data-line-idx="0">
              ACCELERATE
            </span>
          </span>
        </p>
        <p className="film-chapter-title">
          <span className="film-line-mask">
            <span className="film-line-inner" data-line-idx="1">
              Close gaps and track status
            </span>
          </span>
        </p>
        <p className="film-chapter-body">
          <span className="film-line-mask">
            <span className="film-line-inner" data-line-idx="2">
              Spot missing skills immediately and organize applications cleanly
              through Saved, Pending, and Applied statuses.
            </span>
          </span>
        </p>
      </div>

      {/* S6 Facts Bay 4: 4 Hairline Fact Columns (cream hall continuity, no boxes) */}
      <section
        ref={factsElRef}
        className="film-facts-bay"
        style={{ opacity: 0 }}
        aria-labelledby="film-facts-heading"
      >
        <div className="film-facts-inner">
          <div className="film-facts-head">
            <p className="film-chapter-eyebrow film-facts-eyebrow">
              <span className="film-line-mask">
                <span className="film-line-inner" data-facts-mask="0">
                  04 — VERIFIED PLATFORM FACTS
                </span>
              </span>
            </p>
            <h2 id="film-facts-heading" className="film-facts-heading">
              <span className="film-line-mask">
                <span className="film-line-inner" data-facts-mask="1">
                  By the numbers
                </span>
              </span>
            </h2>
          </div>

          <div className="film-facts-columns">
            {tiles.map((tile, idx) => {
              const finalDisplay = formatStatTileValue(tile);
              return (
                <div key={tile.id} className="film-fact-col">
                  <div
                    className="film-fact-num-wrap film-line-mask"
                    aria-label={`${finalDisplay} ${tile.label}`}
                  >
                    <span className="sr-only">{finalDisplay}</span>
                    <span
                      ref={(el) => {
                        factsNumRefs.current[idx] = el;
                      }}
                      className="film-fact-num tabular-nums film-line-inner"
                      data-facts-num={idx}
                      aria-hidden="true"
                    >
                      {finalDisplay}
                    </span>
                  </div>
                  <p className="film-fact-label">{tile.label}</p>
                  <p className="film-fact-desc">{tile.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* S7 CTA Overlay ("gold" sunrise scene or "dark" amber scene) */}
      <section
        ref={ctaElRef}
        id="get-started"
        className={
          CTA_THEME === "gold" ? "film-cta-bay is-gold-cta" : "film-cta-bay"
        }
        data-cursor-theme={CTA_THEME === "gold" ? "gold" : "dark"}
        style={{ opacity: 0, pointerEvents: "none" }}
        aria-labelledby="film-cta-heading"
      >
        <div className="film-hero-copy-col">
          <p className="premium-label-small film-eyebrow">START YOUR SCAN</p>
          <h2 id="film-cta-heading" className="film-hero-headline">
            Ready to Accelerate Your Career?
          </h2>
          {CTA_THEME === "gold" && (
            <p className="film-cta-supporting">
              Deterministic 6-category ATS scoring and weighted job match
              feedback in one focused workspace.
            </p>
          )}
          <div className="film-hero-actions">
            <button
              type="button"
              onClick={onGetStarted}
              onFocus={onFocusCta}
              className={
                CTA_THEME === "gold"
                  ? "premium-btn-pill film-cta-gold-btn magnetic-btn"
                  : "premium-btn-pill premium-btn-light magnetic-btn"
              }
              aria-label="Scan my resume free with StackPilot"
            >
              Scan my resume free
            </button>
          </div>
          <p className="premium-label-small film-cta-limit">{limitSummary}</p>
        </div>
      </section>

      {/* S8 End Card: the single DOM <footer> landmark inside the film */}
      <footer
        ref={endCardElRef}
        className="film-end-card"
        style={{ opacity: 0, pointerEvents: "none" }}
        data-cursor-theme="dark"
      >
        <div className="film-end-inner">
          <div className="film-end-brand-row">
            <div className="film-end-wordmark">StackPilot</div>
            <p className="film-end-tagline">
              AI-powered career acceleration for developers
            </p>
          </div>

          <div className="film-end-rule" aria-hidden="true" />

          <div className="film-end-columns">
            <div className="film-end-col">
              <div className="film-end-col-heading">PRODUCT</div>
              <Link
                href="/#features"
                onClick={(e) => {
                  e.preventDefault();
                  onSkipToFeatures();
                }}
                onFocus={onFocusEndCard}
              >
                Features
              </Link>
              <Link href="/pricing" onFocus={onFocusEndCard}>
                Pricing
              </Link>
              <Link href="/faq" onFocus={onFocusEndCard}>
                FAQ
              </Link>
            </div>

            <div className="film-end-col">
              <div className="film-end-col-heading">COMPANY</div>
              <Link href="/about" onFocus={onFocusEndCard}>
                About
              </Link>
              <Link href="/blog" onFocus={onFocusEndCard}>
                Blog
              </Link>
              <Link href="/contact" onFocus={onFocusEndCard}>
                Contact
              </Link>
            </div>

            <div className="film-end-col">
              <div className="film-end-col-heading">LEGAL</div>
              <Link
                href="/privacy"
                data-cursor="golden"
                onFocus={onFocusEndCard}
              >
                Privacy Policy
              </Link>
              <Link
                href="/terms"
                data-cursor="golden"
                onFocus={onFocusEndCard}
              >
                Terms &amp; Conditions
              </Link>
            </div>
          </div>

          <div ref={endRuleElRef} className="film-end-rule is-animated" aria-hidden="true" />

          <div className="film-end-bottom">
            <p className="film-end-copy">
              © {new Date().getFullYear()} StackPilot. All rights reserved.
            </p>
            <button
              type="button"
              onClick={onBackToTop}
              onFocus={onFocusEndCard}
              data-cursor="golden"
              className="film-end-top-btn"
            >
              Back to top ↑
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
