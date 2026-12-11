"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

export interface FeaturesIndexProps {
  theme?: "light" | "dark";
  id?: string;
}

const ATS_RING_RADIUS = 36;
const ATS_RING_CIRCUMFERENCE = 2 * Math.PI * ATS_RING_RADIUS;
const ATS_SEGMENT_GAP = 4.5;

const ATS_CATEGORIES = [
  { key: "skills", label: "Skill Match", shortLabel: "Skills", weight: 0.4, primary: true },
  { key: "projects", label: "Project Strength", shortLabel: "Projects", weight: 0.2, primary: false },
  { key: "experience", label: "Experience Relevance", shortLabel: "Experience", weight: 0.15, primary: false },
  { key: "structure", label: "Resume Structure", shortLabel: "Structure", weight: 0.1, primary: false },
  { key: "keywords", label: "Keyword Density", shortLabel: "Keywords", weight: 0.1, primary: false },
  { key: "verbs", label: "Action Verbs", shortLabel: "Verbs", weight: 0.05, primary: false },
] as const;

const ATS_SEGMENTS = (() => {
  const usable = ATS_RING_CIRCUMFERENCE - ATS_CATEGORIES.length * ATS_SEGMENT_GAP;
  let offset = 0;

  return ATS_CATEGORIES.map((category, index) => {
    const length = category.weight * usable;
    const segment = {
      ...category,
      length,
      offset,
      opacity: category.primary ? 1 : Math.max(0.24, 0.84 - index * 0.13),
    };
    offset += length + ATS_SEGMENT_GAP;
    return segment;
  });
})();

const MATCH_WEIGHTS = [
  { key: "experience", label: "EXPERIENCE", pct: 50, weight: 0.5, primary: true },
  { key: "skills", label: "SKILLS", pct: 30, weight: 0.3, primary: false },
  { key: "keywords", label: "KEYWORDS", pct: 15, weight: 0.15, primary: false },
  { key: "recency", label: "RECENCY", pct: 5, weight: 0.05, primary: false },
] as const;

const ACCELERATE_CHIPS = [
  { label: "TypeScript", missing: false, x: 2, width: 78 },
  { label: "PostgreSQL", missing: false, x: 88, width: 82 },
  { label: "- Docker", missing: true, x: 178, width: 72 },
] as const;

const APPLICATION_STATUSES = [
  { label: "SAVED", cx: 26, active: true },
  { label: "PENDING", cx: 136, active: false },
  { label: "APPLIED", cx: 246, active: true },
] as const;

function OptimizeSpecimen() {
  return (
    <svg
      className="features-specimen-svg"
      viewBox="0 0 280 100"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="rotate(-90 48 50)">
        {ATS_SEGMENTS.map((seg) => (
          <circle
            key={seg.key}
            cx="48"
            cy="50"
            r={ATS_RING_RADIUS}
            fill="none"
            stroke={seg.primary ? "var(--specimen-gold)" : "var(--specimen-ink)"}
            strokeOpacity={seg.opacity}
            strokeWidth="7"
            strokeDasharray={`${seg.length.toFixed(2)} ${ATS_RING_CIRCUMFERENCE.toFixed(2)}`}
            strokeDashoffset={(-seg.offset).toFixed(2)}
          />
        ))}
      </g>
      <text
        x="48"
        y="48"
        textAnchor="middle"
        className="features-svg-center-num"
      >
        6
      </text>
      <text
        x="48"
        y="61"
        textAnchor="middle"
        className="features-svg-center-label"
      >
        CATS
      </text>

      {ATS_CATEGORIES.map((cat, idx) => {
        const y = 16 + idx * 14.5;
        return (
          <g key={cat.key}>
            <circle
              cx="114"
              cy={y - 3.5}
              r="2.5"
              fill={cat.primary ? "var(--specimen-gold)" : "var(--specimen-ink)"}
              fillOpacity={cat.primary ? 1 : Math.max(0.28, 0.84 - idx * 0.13)}
            />
            <text x="124" y={y} className="features-svg-legend-label">
              {cat.shortLabel}
            </text>
            <text
              x="276"
              y={y}
              textAnchor="end"
              className="features-svg-legend-value"
            >
              {Math.round(cat.weight * 100)}%
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function MatchSpecimen() {
  const trackX = 88;
  const trackWidth = 148;

  return (
    <svg
      className="features-specimen-svg"
      viewBox="0 0 280 100"
      aria-hidden="true"
      focusable="false"
    >
      {MATCH_WEIGHTS.map((item, idx) => {
        const y = 17 + idx * 22;
        const barWidth = Math.max(6, trackWidth * item.weight);
        return (
          <g key={item.key}>
            <text x="0" y={y} className="features-svg-legend-label">
              {item.label}
            </text>
            <rect
              x={trackX}
              y={y - 6}
              width={trackWidth}
              height="5"
              rx="2.5"
              fill="var(--specimen-hairline)"
            />
            <rect
              x={trackX}
              y={y - 6}
              width={barWidth}
              height="5"
              rx="2.5"
              fill={item.primary ? "var(--specimen-gold)" : "var(--specimen-ink)"}
              fillOpacity={item.primary ? 1 : 0.78 - idx * 0.12}
            />
            <text
              x="276"
              y={y}
              textAnchor="end"
              className="features-svg-legend-value"
            >
              {item.pct}%
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function AccelerateSpecimen() {
  return (
    <svg
      className="features-specimen-svg"
      viewBox="0 0 280 100"
      aria-hidden="true"
      focusable="false"
    >
      <text x="2" y="13" className="features-svg-micro-heading">
        SKILL GAPS
      </text>
      {ACCELERATE_CHIPS.map((chip) => (
        <g key={chip.label}>
          <rect
            x={chip.x}
            y="21"
            width={chip.width}
            height="24"
            rx="12"
            fill="none"
            stroke={chip.missing ? "var(--specimen-danger)" : "var(--specimen-ink)"}
            strokeOpacity={chip.missing ? 1 : 0.55}
            strokeWidth="1.25"
            strokeDasharray={chip.missing ? "4 3" : undefined}
          />
          <text
            x={chip.x + chip.width / 2}
            y="36.5"
            textAnchor="middle"
            className="features-svg-chip-text"
            fill={chip.missing ? "var(--specimen-danger)" : "var(--specimen-ink)"}
          >
            {chip.label}
          </text>
        </g>
      ))}

      <line
        x1="26"
        y1="72"
        x2="246"
        y2="72"
        stroke="var(--specimen-hairline)"
        strokeWidth="1.5"
      />
      {APPLICATION_STATUSES.map((step) => (
        <g key={step.label}>
          <circle
            cx={step.cx}
            cy="72"
            r="4.5"
            fill={step.active ? "var(--specimen-gold)" : "var(--specimen-surface)"}
            stroke={step.active ? "var(--specimen-gold)" : "var(--specimen-ink)"}
            strokeWidth="1.5"
          />
          <text
            x={step.cx}
            y="91"
            textAnchor="middle"
            className="features-svg-status-label"
          >
            {step.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

const FEATURE_ROWS = [
  {
    id: "optimize",
    number: "01",
    title: "Optimize",
    description:
      "AI-powered resume parsing and 6-category ATS feedback with concrete improvement suggestions.",
    specimenCaption: "ATS category weights",
    srSummary:
      "Illustration: Six-category ATS scoring weight ring showing Skill Match 40%, Project Strength 20%, Experience Relevance 15%, Resume Structure 10%, Keyword Density 10%, and Action Verbs 5%.",
    renderSpecimen: () => <OptimizeSpecimen />,
  },
  {
    id: "match",
    number: "02",
    title: "Match",
    description:
      "Weighted job matching across experience, skills, description keywords, and job recency.",
    specimenCaption: "Job match weight distribution",
    srSummary:
      "Illustration: Horizontal bar chart showing job matching weights: Experience 50%, Skills 30%, Keywords 15%, and Recency 5%.",
    renderSpecimen: () => <MatchSpecimen />,
  },
  {
    id: "accelerate",
    number: "03",
    title: "Accelerate",
    description:
      "Spot missing skills against target descriptions, save roles, and track applications in one place.",
    specimenCaption: "Missing skills & application status",
    srSummary:
      "Illustration: Skill chips showing matched skills TypeScript and PostgreSQL beside a dashed missing skill chip for Docker, paired with an application status line for Saved, Pending, and Applied.",
    renderSpecimen: () => <AccelerateSpecimen />,
  },
] as const;

export function FeaturesIndex({
  theme = "light",
  id = "features",
}: FeaturesIndexProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const headingId = `${id}-heading`;

  useGSAP(
    () => {
      const listEl = listRef.current;
      if (!listEl) return;

      const rows = listEl.querySelectorAll<HTMLElement>(".features-index-row");
      if (rows.length === 0) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          rows,
          { opacity: 0, y: 18, clipPath: "inset(0 0 14% 0)" },
          {
            opacity: 1,
            y: 0,
            clipPath: "inset(0 0 0% 0)",
            duration: 0.7,
            stagger: 0.12,
            ease: "power3.out",
            clearProps: "transform,clipPath,opacity",
            scrollTrigger: {
              trigger: listEl,
              start: "top 82%",
              once: true,
            },
          },
        );
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(rows, { clearProps: "transform,clipPath,opacity" });
      });
    },
    { scope: sectionRef },
  );

  const surfaceClass =
    theme === "dark" ? "premium-section-dark" : "premium-section-light";

  return (
    <section
      ref={sectionRef}
      id={id}
      className={`features-index ${surfaceClass}`}
      data-cursor-theme={theme}
      aria-labelledby={headingId}
    >
      <div className="premium-container">
        <header className="features-index-header">
          <p className="premium-label-small features-index-eyebrow">
            CAPABILITIES
          </p>
          <h2 id={headingId} className="features-index-heading">
            Built for every stage of your search
          </h2>
        </header>

        <ol ref={listRef} className="features-index-list">
          {FEATURE_ROWS.map((feature) => (
            <li key={feature.id} className="features-index-row">
              <div className="features-index-number" aria-hidden="true">
                {feature.number}
              </div>

              <div className="features-index-copy">
                <h3 className="features-index-title">{feature.title}</h3>
                <p className="features-index-description">
                  {feature.description}
                </p>
              </div>

              <figure className="features-index-specimen">
                <div className="features-specimen-header">
                  <span className="features-specimen-tag">Illustration</span>
                  <span className="features-specimen-sub" aria-hidden="true">
                    {feature.specimenCaption}
                  </span>
                </div>
                {feature.renderSpecimen()}
                <figcaption className="sr-only">{feature.srSummary}</figcaption>
              </figure>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
