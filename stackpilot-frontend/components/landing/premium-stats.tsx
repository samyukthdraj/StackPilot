"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

const stats = [
  { value: 95, label: "ATS PASS RATE" },
  { value: 1247, label: "DEVELOPERS HIRED" },
  { value: 24, label: "HOUR RESPONSE TIME" },
];

export function PremiumStats() {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;

      const counters = section.querySelectorAll<HTMLElement>("[data-count]");
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        counters.forEach((counter) => {
          const target = parseInt(
            counter.getAttribute("data-count") || "0",
            10,
          );

          ScrollTrigger.create({
            trigger: counter,
            start: "top 80%",
            onEnter: () => {
              gsap.to(
                { val: 0 },
                {
                  val: target,
                  duration: 2.5,
                  ease: "power2.out",
                  onUpdate() {
                    counter.textContent = Math.round(
                      (this.targets()[0] as { val: number }).val,
                    ).toString();
                  },
                },
              );
            },
          });
        });
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        counters.forEach((counter) => {
          counter.textContent = counter.getAttribute("data-count") || "0";
        });
      });
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      className="premium-stats-section premium-section-dark"
      data-cursor-theme="dark"
    >
      <div className="premium-container">
        <div className="premium-stats-grid">
          {stats.map((stat, index) => (
            <div key={index} className="premium-stat">
              <div className="premium-stat-number" data-count={stat.value}>
                0
              </div>
              <div className="premium-label-small">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
