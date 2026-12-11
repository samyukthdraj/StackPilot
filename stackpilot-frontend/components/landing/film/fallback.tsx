"use client";

import { ATS_CATEGORIES } from "./constants";

interface FilmFallbackProps {
  onGetStarted: () => void;
  onSeeFeatures: () => void;
  reason?: string;
}

/**
 * Reduced-motion / non-WebGL / Save-Data fallback skeleton for M1 (S0-S2).
 * Renders crisp Hero copy + static editorial SVG chapters on #0d0d0d.
 */
export function FilmFallback({
  onGetStarted,
  onSeeFeatures,
  reason,
}: FilmFallbackProps) {
  return (
    <section
      className="film-fallback-section premium-section-dark"
      data-cursor-theme="dark"
      data-fallback-reason={reason}
      aria-label="StackPilot interactive overview"
    >
      <div className="premium-container">
        <div className="film-fallback-hero">
          <p className="premium-label-small film-eyebrow">
            AI-POWERED RESUME OPTIMIZATION • JOB MATCHING • CAREER ACCELERATION
          </p>
          <h1 className="film-hero-headline">
            Elevate Your Developer Career with AI Intelligence
          </h1>
          <div className="film-hero-actions">
            <button
              type="button"
              onClick={onGetStarted}
              className="premium-btn-pill premium-btn-light"
              aria-label="Scan my resume free with StackPilot"
            >
              Scan my resume free
            </button>
            <button
              type="button"
              onClick={onSeeFeatures}
              className="premium-btn-pill premium-btn-dark hero-secondary-btn"
              aria-label="See StackPilot features"
            >
              Explore capabilities
            </button>
          </div>
        </div>

        <div className="film-fallback-chapters">
          <article className="film-fallback-chapter">
            <div>
              <p className="film-chapter-eyebrow">01 — SAMPLE RESUME PARSING</p>
              <h2 className="film-fallback-title">Words lift from the page</h2>
              <p className="film-chapter-body">
                Gemini AI parses selectable PDF resumes up to 5MB, extracting
                skills, scale metrics, and technical roles without guesswork.
              </p>
            </div>
            <svg
              className="film-fallback-svg"
              viewBox="0 0 260 150"
              aria-hidden="true"
            >
              <rect
                x="14"
                y="12"
                width="106"
                height="126"
                rx="4"
                fill="#f5f0e8"
              />
              <rect x="26" y="26" width="52" height="5" fill="#0d0d0d" />
              <rect x="26" y="38" width="82" height="2" fill="rgba(13,13,13,0.22)" />
              <line
                x1="8"
                y1="72"
                x2="128"
                y2="72"
                stroke="#f5c842"
                strokeWidth="2"
              />
              <text x="148" y="48" fill="#f5c842" fontSize="13" fontFamily="serif">
                TypeScript
              </text>
              <text x="164" y="76" fill="#fff2c2" fontSize="12" fontFamily="serif">
                PostgreSQL
              </text>
              <text x="146" y="106" fill="#f5c842" fontSize="12" fontFamily="serif">
                Docker • CI/CD
              </text>
            </svg>
          </article>

          <article className="film-fallback-chapter">
            <div>
              <p className="film-chapter-eyebrow">02 — ATS WEIGHT COLUMNS</p>
              <h2 className="film-fallback-title">
                Weighted across 6 ATS signals
              </h2>
              <p className="film-chapter-body">
                Parsed terms condense into six weighted ATS category blocks so
                weak structure or missing metrics stand out immediately.
              </p>
            </div>
            <svg
              className="film-fallback-svg"
              viewBox="0 0 260 150"
              aria-hidden="true"
            >
              {ATS_CATEGORIES.map((cat, idx) => {
                const barW = 24;
                const gap = 12;
                const x = 24 + idx * (barW + gap);
                const totalH = Math.round(cat.weight * 230);
                const y = 120 - totalH;
                return (
                  <g key={cat.key}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={totalH}
                      rx="3"
                      fill="#f5c842"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.min(11, totalH)}
                      rx="3"
                      fill="#fff2c2"
                    />
                    <text
                      x={x + barW / 2}
                      y="138"
                      textAnchor="middle"
                      fill="#f5f0e8"
                      fontSize="9"
                    >
                      {cat.weightPct}%
                    </text>
                  </g>
                );
              })}
            </svg>
          </article>
        </div>
      </div>
    </section>
  );
}
