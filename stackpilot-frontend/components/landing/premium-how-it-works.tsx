"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

const steps = [
  {
    number: "01",
    title: "Upload Your Resume",
    description:
      "Upload a PDF resume up to 5MB. Gemini AI parses your skills, experience, and projects, scores it across 6 ATS categories, and suggests improvements.",
  },
  {
    number: "02",
    title: "Get Matched",
    description:
      "Receive job recommendations scored across your experience, skills, description keywords, and job recency.",
  },
  {
    number: "03",
    title: "Refine & Track Applications",
    description:
      "Review ATS-style category feedback, missing skills, and actionable revision suggestions, then save and track target roles.",
  },
];

export function PremiumHowItWorks() {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;

      const stepElements = section.querySelectorAll<HTMLElement>(".premium-step");
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        stepElements.forEach((step, index) => {
          gsap.fromTo(
            step,
            {
              y: 50,
              opacity: 0,
            },
            {
              y: 0,
              opacity: 1,
              duration: 0.8,
              ease: "power3.out",
              scrollTrigger: {
                trigger: step,
                start: "top 85%",
                toggleActions: "play none none reverse",
              },
              delay: index * 0.2,
            },
          );
        });
      });
    },
    { scope: sectionRef },
  );

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="premium-how-it-works premium-section-light"
      data-cursor-theme="light"
    >
      <div className="premium-container premium-text-center">
        <h2 className="premium-headline-large premium-mb-60">How It Works</h2>

        <div className="premium-steps">
          {steps.map((step, index) => (
            <div key={index} className="premium-step">
              <div className="premium-step-number">{step.number}</div>
              <div className="premium-step-content">
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
