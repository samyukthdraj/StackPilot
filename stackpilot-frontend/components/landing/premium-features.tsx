"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useMotion } from "@/components/providers/motion-provider";

const features = [
  {
    title: "Optimize",
    description:
      "AI-powered resume analysis that gets you past ATS systems and into interviews",
    image: "/images/feature-optimize.jpg",
  },
  {
    title: "Match",
    description:
      "Smart job matching that finds opportunities perfectly aligned with your skills",
    image: "/images/feature-match.jpg",
  },
  {
    title: "Accelerate",
    description:
      "Career insights and personalized recommendations to fast-track your growth",
    image: "/images/feature-accelerate.jpg",
  },
];

export function PremiumFeatures() {
  const sectionRef = useRef<HTMLElement>(null);
  const tiltCardRef = useRef<HTMLDivElement>(null);
  const { prefersReducedMotion } = useMotion();
  const [activeTab, setActiveTab] = useState(0);
  const [transitionTick, setTransitionTick] = useState(0);
  const [currentText, setCurrentText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion) return;

    const currentWord = features[activeTab].title;
    let timer: ReturnType<typeof setTimeout>;

    if (!isDeleting && currentText === currentWord) {
      timer = setTimeout(() => setIsDeleting(true), 2500);
    } else if (isDeleting && currentText === "") {
      timer = setTimeout(() => {
        setIsDeleting(false);
        setActiveTab((prev) => (prev + 1) % features.length);
      }, 500);
    } else {
      const nextDelay = isDeleting ? 40 : 100;
      timer = setTimeout(() => {
        setCurrentText(
          isDeleting
            ? currentWord.slice(0, currentText.length - 1)
            : currentWord.slice(0, currentText.length + 1),
        );
      }, nextDelay);
    }

    return () => clearTimeout(timer);
  }, [currentText, isDeleting, activeTab, prefersReducedMotion]);

  useGSAP(
    () => {
      const tiltCard = tiltCardRef.current;
      if (!tiltCard) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const handleMouseMove = (e: MouseEvent) => {
          const rect = tiltCard.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;

          const centerX = rect.width / 2;
          const centerY = rect.height / 2;

          const rotateX = ((y - centerY) / centerY) * -8;
          const rotateY = ((x - centerX) / centerX) * 8;

          gsap.to(tiltCard, {
            rotateX,
            rotateY,
            duration: 0.3,
            ease: "power2.out",
            transformPerspective: 1000,
          });
        };

        const handleMouseLeave = () => {
          gsap.to(tiltCard, {
            rotateX: 0,
            rotateY: 0,
            duration: 0.5,
            ease: "power2.out",
          });
        };

        tiltCard.addEventListener("mousemove", handleMouseMove);
        tiltCard.addEventListener("mouseleave", handleMouseLeave);

        return () => {
          tiltCard.removeEventListener("mousemove", handleMouseMove);
          tiltCard.removeEventListener("mouseleave", handleMouseLeave);
          gsap.set(tiltCard, { clearProps: "transform" });
        };
      });
    },
    { scope: sectionRef },
  );

  useGSAP(
    () => {
      if (transitionTick === 0) return;

      const tabImage = tiltCardRef.current;
      if (!tabImage) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          tabImage,
          { opacity: 0.2, scale: 1.03 },
          { opacity: 1, scale: 1, duration: 0.5, ease: "power2.out" },
        );
      });
    },
    { scope: sectionRef, dependencies: [transitionTick] },
  );

  const handleTabClick = (index: number) => {
    setActiveTab(index);
    setCurrentText("");
    setIsDeleting(false);
    setTransitionTick((n) => n + 1);
  };

  const displayedText = prefersReducedMotion
    ? features[activeTab].title
    : currentText;

  return (
    <section
      ref={sectionRef}
      className="premium-feature-tabs premium-section-light"
      id="features"
      data-cursor-theme="light"
    >
      <div className="premium-container">
        <div className="premium-tabs-container">
          <div
            className="premium-tab-list"
            role="tablist"
            aria-label="Platform capabilities"
          >
            {features.map((feature, index) => (
              <button
                key={index}
                type="button"
                role="tab"
                id={`feature-tab-${index}`}
                aria-selected={activeTab === index}
                aria-controls="feature-panel"
                className={`premium-tab-item tab-item ${activeTab === index ? "active" : ""}`}
                onClick={() => handleTabClick(index)}
              >
                <span className="premium-tab-title block">{feature.title}</span>
                <span className="premium-tab-description block">
                  {feature.description}
                </span>
              </button>
            ))}
          </div>

          <div
            ref={tiltCardRef}
            id="feature-panel"
            role="tabpanel"
            aria-labelledby={`feature-tab-${activeTab}`}
            className="premium-tab-image tilt-card"
          >
            <div
              style={{
                width: "100%",
                height: "600px",
                background: "linear-gradient(135deg, #f5f0e8 0%, #e8dcc8 100%)",
                borderRadius: "20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "48px",
              }}
            >
              {displayedText}
              {!prefersReducedMotion && (
                <span
                  className="premium-typing-cursor"
                  style={{
                    fontWeight: "300",
                    opacity: 0.7,
                    animation: "premiumBlink 1s step-end infinite",
                    marginLeft: "4px",
                  }}
                >
                  |
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
