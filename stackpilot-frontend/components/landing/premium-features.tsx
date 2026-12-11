"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useMotion } from "@/components/providers/motion-provider";

const features = [
  {
    title: "Optimize",
    description:
      "AI-powered resume parsing and 6-category ATS feedback with concrete improvement suggestions",
    image: "/images/feature-optimize.jpg",
  },
  {
    title: "Match",
    description:
      "Weighted job matching across experience, skills, description keywords, and job recency",
    image: "/images/feature-match.jpg",
  },
  {
    title: "Accelerate",
    description:
      "Spot missing skills against target descriptions, save roles, and track applications in one place",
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
        gsap.set(tiltCard, { transformPerspective: 1000 });
        const tiltX = gsap.quickTo(tiltCard, "rotateX", {
          duration: 0.3,
          ease: "power2.out",
        });
        const tiltY = gsap.quickTo(tiltCard, "rotateY", {
          duration: 0.3,
          ease: "power2.out",
        });

        let cachedRect: DOMRect | null = null;
        let rafId: number | null = null;
        let latestX = 0;
        let latestY = 0;

        const invalidateRect = () => {
          cachedRect = null;
        };

        const flushTilt = () => {
          rafId = null;
          if (!cachedRect) {
            cachedRect = tiltCard.getBoundingClientRect();
          }
          const x = latestX - cachedRect.left;
          const y = latestY - cachedRect.top;
          const centerX = cachedRect.width / 2;
          const centerY = cachedRect.height / 2;

          tiltX(((y - centerY) / centerY) * -8);
          tiltY(((x - centerX) / centerX) * 8);
        };

        const handlePointerEnter = () => {
          cachedRect = tiltCard.getBoundingClientRect();
        };

        const handlePointerMove = (e: PointerEvent) => {
          latestX = e.clientX;
          latestY = e.clientY;
          if (rafId === null) {
            rafId = requestAnimationFrame(flushTilt);
          }
        };

        const handlePointerLeave = () => {
          if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          cachedRect = null;
          gsap.to(tiltCard, {
            rotateX: 0,
            rotateY: 0,
            duration: 0.5,
            ease: "power2.out",
            overwrite: "auto",
          });
        };

        tiltCard.addEventListener("pointerenter", handlePointerEnter, {
          passive: true,
        });
        tiltCard.addEventListener("pointermove", handlePointerMove, {
          passive: true,
        });
        tiltCard.addEventListener("pointerleave", handlePointerLeave, {
          passive: true,
        });
        window.addEventListener("resize", invalidateRect, { passive: true });
        window.addEventListener("scroll", invalidateRect, { passive: true });

        return () => {
          if (rafId !== null) cancelAnimationFrame(rafId);
          tiltCard.removeEventListener("pointerenter", handlePointerEnter);
          tiltCard.removeEventListener("pointermove", handlePointerMove);
          tiltCard.removeEventListener("pointerleave", handlePointerLeave);
          window.removeEventListener("resize", invalidateRect);
          window.removeEventListener("scroll", invalidateRect);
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
