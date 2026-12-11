"use client";

import { Fragment, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { attachMagneticButtons } from "./magnetic";

interface PremiumHeroProps {
  onGetStarted: () => void;
  onSeeHowItWorks: () => void;
}

const HEADLINE_WORDS =
  "Elevate Your Developer Career with AI Intelligence".split(" ");

export function PremiumHero({
  onGetStarted,
  onSeeHowItWorks,
}: PremiumHeroProps) {
  const sectionRef = useRef<HTMLElement>(null);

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
            duration: 1,
            stagger: 0.05,
            ease: "power4.out",
            delay: 0.2,
            clearProps: "clipPath",
          },
        );

        return attachMagneticButtons(container);
      });
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} className="premium-hero" data-cursor-theme="dark">
      <div className="premium-hero-content">
        <h1 className="premium-headline-large premium-hero-headline">
          {HEADLINE_WORDS.map((word, index) => (
            <Fragment key={`${word}-${index}`}>
              <span className="word">
                <span>{word}</span>
              </span>
              {index < HEADLINE_WORDS.length - 1 ? " " : ""}
            </Fragment>
          ))}
        </h1>
        <p className="premium-label-small">
          AI-POWERED RESUME OPTIMIZATION • JOB MATCHING • CAREER ACCELERATION
        </p>
        <div className="premium-hero-ctas">
          <button
            onClick={onGetStarted}
            className="premium-btn-pill premium-btn-light magnetic-btn"
            aria-label="Scan my resume free with StackPilot"
          >
            Scan my resume free
          </button>
          <button
            onClick={onSeeHowItWorks}
            className="premium-btn-pill premium-btn-dark magnetic-btn"
            style={{ border: "2px solid var(--color-light)" }}
            aria-label="See how StackPilot works"
          >
            See how it works
          </button>
        </div>
      </div>

      <div className="interactive-orb" aria-hidden="true">
        <div className="orb-inner">
          <div className="orb-pulse"></div>
        </div>
      </div>
    </section>
  );
}
