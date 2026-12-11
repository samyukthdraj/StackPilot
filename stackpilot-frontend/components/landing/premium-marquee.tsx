"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

const metrics = [
  {
    number: "95%",
    label: "ATS Success Rate",
    description: "Resumes passing automated screening",
  },
  {
    number: "2.5x",
    label: "Faster Hiring",
    description: "Average time to job offer",
  },
  {
    number: "1,247",
    label: "Placements",
    description: "Developers hired this quarter",
  },
  {
    number: "500+",
    label: "Partner Companies",
    description: "From startups to Fortune 500",
  },
];

export function PremiumMarquee() {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".metric-card",
          { y: 60, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            stagger: 0.15,
            ease: "power3.out",
            scrollTrigger: {
              trigger: section,
              start: "top 75%",
              toggleActions: "play none none reverse",
            },
          },
        );

        gsap.to(".metrics-grid", {
          y: -20,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: "bottom top",
            scrub: 1,
          },
        });
      });
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      className="premium-metrics-section"
      data-cursor-theme="dark"
    >
      <div className="premium-container">
        <div className="metrics-grid">
          {metrics.map((metric, index) => (
            <div key={index} className="metric-card">
              <div className="metric-number">{metric.number}</div>
              <div className="metric-label">{metric.label}</div>
              <div className="metric-description">{metric.description}</div>
              <div className="metric-border"></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
