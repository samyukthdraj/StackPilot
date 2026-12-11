"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { attachMagneticButtons } from "./magnetic";

interface PremiumCTAProps {
  onGetStarted: () => void;
}

export function PremiumCTA({ onGetStarted }: PremiumCTAProps) {
  const sectionRef = useRef<HTMLElement>(null);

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
      className="premium-hero premium-section-dark"
      data-cursor-theme="dark"
    >
      <div className="premium-container premium-text-center">
        <h2 className="premium-headline-large premium-mb-60">
          Ready to Accelerate Your Career?
        </h2>
        <button
          onClick={onGetStarted}
          className="premium-btn-pill premium-btn-light magnetic-btn"
        >
          Start Free Trial
        </button>
        <p
          className="premium-label-small"
          style={{ marginTop: "30px", opacity: 0.6 }}
        >
          NO CREDIT CARD REQUIRED • 14-DAY FREE TRIAL
        </p>
      </div>
    </section>
  );
}
