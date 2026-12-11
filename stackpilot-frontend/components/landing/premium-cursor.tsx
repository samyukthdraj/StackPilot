"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useMotion } from "@/components/providers/motion-provider";

const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";
const INTERACTIVE_SELECTOR = 'a, button, [role="button"], [data-cursor]';
const FORM_INPUT_SELECTOR = "input, textarea, select, [contenteditable]";

function subscribeFinePointer(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mediaQuery = window.matchMedia(FINE_POINTER_QUERY);
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function getFinePointerSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia(FINE_POINTER_QUERY).matches;
}

function getFinePointerServerSnapshot() {
  return false;
}

export function PremiumCursor() {
  const rootRef = useRef<HTMLDivElement>(null);
  const dotTrackRef = useRef<HTMLDivElement>(null);
  const ringTrackRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { prefersReducedMotion } = useMotion();
  const isFinePointer = useSyncExternalStore(
    subscribeFinePointer,
    getFinePointerSnapshot,
    getFinePointerServerSnapshot,
  );

  const shouldRender = isFinePointer && !prefersReducedMotion;

  useEffect(() => {
    document.documentElement.classList.toggle(
      "has-custom-cursor",
      shouldRender,
    );
    return () => {
      document.documentElement.classList.remove("has-custom-cursor");
    };
  }, [shouldRender]);

  useEffect(() => {
    const root = rootRef.current;
    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!root || !dot || !ring) return;

    root.classList.remove("is-over-input");
    dot.classList.remove("hover", "golden", "dark-mode");
    ring.classList.remove("hover", "golden", "dark-mode");
  }, [pathname]);

  useGSAP(
    () => {
      const root = rootRef.current;
      const dotTrack = dotTrackRef.current;
      const ringTrack = ringTrackRef.current;
      const dot = dotRef.current;
      const ring = ringRef.current;

      if (!shouldRender || !root || !dotTrack || !ringTrack || !dot || !ring) {
        return;
      }

      const moveDotX = gsap.quickTo(dotTrack, "x", {
        duration: 0.12,
        ease: "power3.out",
      });
      const moveDotY = gsap.quickTo(dotTrack, "y", {
        duration: 0.12,
        ease: "power3.out",
      });
      const moveRingX = gsap.quickTo(ringTrack, "x", {
        duration: 0.25,
        ease: "power3.out",
      });
      const moveRingY = gsap.quickTo(ringTrack, "y", {
        duration: 0.25,
        ease: "power3.out",
      });

      let clickTimer: ReturnType<typeof setTimeout> | null = null;

      const handleMouseMove = (e: MouseEvent) => {
        root.classList.add("is-visible");
        moveDotX(e.clientX);
        moveDotY(e.clientY);
        moveRingX(e.clientX);
        moveRingY(e.clientY);

        const target = e.target instanceof Element ? e.target : null;
        const themeEl = target?.closest<HTMLElement>("[data-cursor-theme]");
        const isLight = themeEl?.dataset.cursorTheme === "light";

        dot.classList.toggle("dark-mode", isLight);
        ring.classList.toggle("dark-mode", isLight);
      };

      const handleMouseOver = (e: MouseEvent) => {
        const target = e.target instanceof Element ? e.target : null;
        if (!target) return;

        const isOverInput = Boolean(target.closest(FORM_INPUT_SELECTOR));
        root.classList.toggle("is-over-input", isOverInput);

        if (isOverInput) {
          dot.classList.remove("hover", "golden");
          ring.classList.remove("hover", "golden");
          return;
        }

        const interactive = target.closest<HTMLElement>(INTERACTIVE_SELECTOR);
        const isHover = Boolean(interactive);
        const isGolden = interactive?.dataset.cursor === "golden";

        dot.classList.toggle("hover", isHover);
        ring.classList.toggle("hover", isHover);
        dot.classList.toggle("golden", isGolden);
        ring.classList.toggle("golden", isGolden);
      };

      const handleMouseOut = (e: MouseEvent) => {
        if (e.relatedTarget === null) {
          root.classList.remove("is-visible", "is-over-input");
          dot.classList.remove("hover", "golden");
          ring.classList.remove("hover", "golden");
        }
      };

      const handleMouseDown = () => {
        dot.classList.remove("hover", "golden");
        ring.classList.remove("hover", "golden");
        dot.classList.add("click");
        ring.classList.add("click");

        if (clickTimer) clearTimeout(clickTimer);
        clickTimer = setTimeout(() => {
          dot.classList.remove("click");
          ring.classList.remove("click");
          clickTimer = null;
        }, 300);
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseover", handleMouseOver);
      document.addEventListener("mouseout", handleMouseOut);
      document.addEventListener("mousedown", handleMouseDown);

      return () => {
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseover", handleMouseOver);
        document.removeEventListener("mouseout", handleMouseOut);
        document.removeEventListener("mousedown", handleMouseDown);
        if (clickTimer) clearTimeout(clickTimer);
      };
    },
    { scope: rootRef, dependencies: [shouldRender] },
  );

  if (!shouldRender) return null;

  return (
    <div ref={rootRef} className="premium-cursor-layer" aria-hidden="true">
      <div ref={dotTrackRef} className="premium-cursor-track">
        <div ref={dotRef} className="premium-cursor">
          <svg
            className="premium-cursor-icon"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="#f5c842"
          >
            <path d="M5.5 3.21V20.8c0 .45.54.67.85.35l4.83-4.83 2.3 5.42c.1.23.36.33.59.23l2.42-1.03c.23-.1.33-.36.23-.59l-2.35-5.54 6.33.61c.32.03.52-.34.33-.6l-15.15-15.6c-.23-.24-.6-.08-.6.23z" />
          </svg>
        </div>
      </div>
      <div
        ref={ringTrackRef}
        className="premium-cursor-track premium-cursor-ring-track"
      >
        <div ref={ringRef} className="premium-cursor-ring" />
      </div>
    </div>
  );
}
