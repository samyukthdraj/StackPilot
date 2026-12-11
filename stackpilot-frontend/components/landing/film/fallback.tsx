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

          <article className="film-fallback-chapter">
            <div>
              <p className="film-chapter-eyebrow">03 — MATCHED JOB WALL</p>
              <h2 className="film-fallback-title">
                Your signal reads a wall of roles
              </h2>
              <p className="film-chapter-body">
                Weighted resume columns dock into five Example listings, scoring
                each fit by experience 50%, skills 30%, keywords 15%, and recency
                5%.
              </p>
            </div>
            <svg
              className="film-fallback-svg"
              viewBox="0 0 260 150"
              aria-hidden="true"
            >
              <rect
                x="1"
                y="1"
                width="258"
                height="148"
                rx="6"
                fill="#111111"
                stroke="#f5c842"
                strokeOpacity="0.22"
              />
              <rect x="26" y="28" width="34" height="92" rx="3" fill="#211f1b" stroke="#5a5346" strokeWidth="1" />
              <rect x="68" y="26" width="34" height="96" rx="3" fill="#2c2822" stroke="#6f6654" strokeWidth="1" />
              <rect x="111" y="18" width="40" height="112" rx="3" fill="#f5f0e8" stroke="#f5c842" strokeWidth="2.5" />
              <rect x="160" y="26" width="34" height="96" rx="3" fill="#2c2822" stroke="#6f6654" strokeWidth="1" />
              <rect x="202" y="28" width="34" height="92" rx="3" fill="#211f1b" stroke="#5a5346" strokeWidth="1" />
              <rect x="107" y="34" width="4" height="10" rx="1" fill="#f5c842" />
              <rect x="107" y="48" width="4" height="8" rx="1" fill="#f5c842" />
              <rect x="107" y="60" width="4" height="7" rx="1" fill="#f5c842" />
              <rect x="107" y="71" width="4" height="5" rx="1" fill="#fff2c2" />
              <rect x="117" y="24" width="28" height="11" rx="2" fill="#0d0d0d" />
              <text
                x="131"
                y="32"
                textAnchor="middle"
                fill="#f5c842"
                fontSize="7"
                fontWeight="700"
              >
                92%
              </text>
              <line x1="118" y1="44" x2="144" y2="44" stroke="#8a6a00" strokeWidth="2" />
              <line x1="118" y1="53" x2="139" y2="53" stroke="#0d0d0d" strokeOpacity="0.28" strokeWidth="2" />
              <line x1="118" y1="62" x2="143" y2="62" stroke="#0d0d0d" strokeOpacity="0.28" strokeWidth="2" />
              <line x1="118" y1="71" x2="136" y2="71" stroke="#0d0d0d" strokeOpacity="0.28" strokeWidth="2" />
              <line x1="16" y1="112" x2="111" y2="86" stroke="#f5c842" strokeOpacity="0.45" strokeWidth="1.2" />
              <line x1="16" y1="116" x2="111" y2="102" stroke="#fff2c2" strokeOpacity="0.35" strokeWidth="1" />
            </svg>
          </article>

          <article className="film-fallback-chapter">
            <div>
              <p className="film-chapter-eyebrow">04 — INTO THE CREAM HALL</p>
              <h2 className="film-fallback-title">
                The matched door opens into the hall
              </h2>
              <p className="film-chapter-body">
                Stepping through brings clarity: inspect the 6-category ATS
                ring, weighted match bars, and missing-skill gaps with Saved,
                Pending, and Applied tracking below.
              </p>
            </div>
            <svg
              className="film-fallback-svg"
              viewBox="0 0 260 150"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="fallbackDoorWash" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#0d0d0d" />
                  <stop offset="38%" stopColor="#e9b84a" />
                  <stop offset="100%" stopColor="#f5f0e8" />
                </linearGradient>
              </defs>
              <rect
                x="1"
                y="1"
                width="258"
                height="148"
                rx="6"
                fill="url(#fallbackDoorWash)"
                stroke="#f5c842"
                strokeOpacity="0.28"
              />
              <rect x="10" y="8" width="60" height="134" rx="2" fill="#0d0d0d" fillOpacity="0.92" />
              <polygon
                points="70,22 110,12 110,136 70,128"
                fill="#1f1c16"
                stroke="#f5c842"
                strokeWidth="2"
              />
              <line x1="148" y1="22" x2="148" y2="128" stroke="#0d0d0d" strokeOpacity="0.16" strokeWidth="1" />
              <circle cx="202" cy="75" r="28" fill="none" stroke="#0d0d0d" strokeOpacity="0.14" strokeWidth="7" />
              <circle
                cx="202"
                cy="75"
                r="28"
                fill="none"
                stroke="#8a6a00"
                strokeWidth="7"
                strokeDasharray="68 18 34 14 24 20"
              />
              <circle cx="202" cy="75" r="14" fill="#f5f0e8" />
            </svg>
          </article>
        </div>
      </div>
    </section>
  );
}
