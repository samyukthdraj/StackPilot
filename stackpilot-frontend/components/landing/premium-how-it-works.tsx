"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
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
  const stepsContainerRef = useRef<HTMLDivElement>(null);
  const progressLineRef = useRef<SVGLineElement>(null);

  useGSAP(
    () => {
      const stepsEl = stepsContainerRef.current;
      const progressLine = progressLineRef.current;
      if (!stepsEl) return;

      const stepElements = Array.from(
        stepsEl.querySelectorAll<HTMLElement>(".premium-step"),
      );
      if (stepElements.length === 0) return;

      const mm = gsap.matchMedia();

      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        stepsEl.classList.add("is-step-tracking");

        const updateActiveStep = () => {
          const viewportCenter = window.innerHeight * 0.5;
          let nearestIndex = 0;
          let minDistance = Infinity;

          stepElements.forEach((step, index) => {
            const rect = step.getBoundingClientRect();
            const stepCenter = rect.top + rect.height * 0.5;
            const distance = Math.abs(stepCenter - viewportCenter);
            if (distance < minDistance) {
              minDistance = distance;
              nearestIndex = index;
            }
          });

          stepElements.forEach((step, index) => {
            step.classList.toggle("is-active", index === nearestIndex);
          });
        };

        updateActiveStep();

        if (progressLine) {
          gsap.fromTo(
            progressLine,
            { strokeDashoffset: 1 },
            {
              strokeDashoffset: 0,
              ease: "none",
              scrollTrigger: {
                trigger: stepsEl,
                start: "top 65%",
                end: "bottom 60%",
                scrub: 0.6,
              },
            },
          );
        }

        const activeTrigger = ScrollTrigger.create({
          trigger: stepsEl,
          start: "top bottom",
          end: "bottom top",
          onUpdate: updateActiveStep,
          onRefresh: updateActiveStep,
        });

        return () => {
          activeTrigger.kill();
          stepsEl.classList.remove("is-step-tracking");
          stepElements.forEach((step) => step.classList.remove("is-active"));
          if (progressLine) {
            gsap.set(progressLine, { strokeDashoffset: 0 });
          }
        };
      });

      mm.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => {
        stepElements.forEach((step) => {
          gsap.fromTo(
            step,
            { y: 36, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.65,
              ease: "power3.out",
              clearProps: "transform,opacity",
              scrollTrigger: {
                trigger: step,
                start: "top 85%",
                once: true,
              },
            },
          );
        });
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        stepsEl.classList.remove("is-step-tracking");
        stepElements.forEach((step) => {
          step.classList.remove("is-active");
          gsap.set(step, { clearProps: "transform,opacity" });
        });
        if (progressLine) {
          gsap.set(progressLine, { strokeDashoffset: 0 });
        }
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

        <div ref={stepsContainerRef} className="premium-steps">
          <svg
            className="premium-steps-track"
            viewBox="0 0 4 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <line
              x1="2"
              y1="0"
              x2="2"
              y2="100"
              stroke="var(--hairline-on-light)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
            <line
              ref={progressLineRef}
              x1="2"
              y1="0"
              x2="2"
              y2="100"
              stroke="#8a6a00"
              strokeWidth="2.5"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={0}
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {steps.map((step) => (
            <div key={step.number} className="premium-step">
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
