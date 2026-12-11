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
  const dotInnerRef = useRef<HTMLDivElement>(null);
  const ringInnerRef = useRef<HTMLDivElement>(null);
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
    const dotInner = dotInnerRef.current;
    const ringInner = ringInnerRef.current;
    if (!root || !dotInner || !ringInner) return;

    root.classList.remove("is-over-input");
    dotInner.classList.remove("hover", "golden", "dark-mode");
    ringInner.classList.remove("hover", "golden", "dark-mode");
    gsap.set(dotInner, { scale: 1 });
    gsap.set(ringInner, { scale: 1 });
  }, [pathname]);

  useGSAP(
    () => {
      const root = rootRef.current;
      const dotTrack = dotTrackRef.current;
      const ringTrack = ringTrackRef.current;
      const dotInner = dotInnerRef.current;
      const ringInner = ringInnerRef.current;

      if (
        !shouldRender ||
        !root ||
        !dotTrack ||
        !ringTrack ||
        !dotInner ||
        !ringInner
      ) {
        return;
      }

      gsap.set([dotTrack, ringTrack], { xPercent: -50, yPercent: -50 });
      gsap.set([dotInner, ringInner], { scale: 1 });

      const moveDotX = gsap.quickTo(dotTrack, "x", {
        duration: 0.03,
        ease: "none",
      });
      const moveDotY = gsap.quickTo(dotTrack, "y", {
        duration: 0.03,
        ease: "none",
      });
      const moveRingX = gsap.quickTo(ringTrack, "x", {
        duration: 0.28,
        ease: "power3.out",
      });
      const moveRingY = gsap.quickTo(ringTrack, "y", {
        duration: 0.28,
        ease: "power3.out",
      });

      let hasMoved = false;
      let lastThemeTarget: Element | null = null;
      let isCurrentlyHovering = false;

      const setHoverVisual = (hover: boolean, golden: boolean) => {
        dotInner.classList.toggle("hover", hover);
        ringInner.classList.toggle("hover", hover);
        dotInner.classList.toggle("golden", golden);
        ringInner.classList.toggle("golden", golden);

        if (isCurrentlyHovering === hover) return;
        isCurrentlyHovering = hover;

        gsap.to(ringInner, {
          scale: hover ? 1.3 : 1,
          duration: 0.14,
          ease: "power2.out",
          overwrite: "auto",
        });
      };

      const handlePointerMove = (e: PointerEvent) => {
        if (!hasMoved) {
          hasMoved = true;
          gsap.set([dotTrack, ringTrack], { x: e.clientX, y: e.clientY });
          root.classList.add("is-visible");
        } else {
          moveDotX(e.clientX);
          moveDotY(e.clientY);
          moveRingX(e.clientX);
          moveRingY(e.clientY);
        }

        const target = e.target instanceof Element ? e.target : null;
        if (target && target !== lastThemeTarget) {
          lastThemeTarget = target;
          const themeEl = target.closest<HTMLElement>("[data-cursor-theme]");
          const isLight = themeEl?.dataset.cursorTheme === "light";
          dotInner.classList.toggle("dark-mode", isLight);
          ringInner.classList.toggle("dark-mode", isLight);
        }
      };

      const handleMouseOver = (e: MouseEvent) => {
        const target = e.target instanceof Element ? e.target : null;
        if (!target) return;

        const isOverInput = Boolean(target.closest(FORM_INPUT_SELECTOR));
        root.classList.toggle("is-over-input", isOverInput);

        if (isOverInput) {
          setHoverVisual(false, false);
          return;
        }

        const interactive = target.closest<HTMLElement>(INTERACTIVE_SELECTOR);
        const isHover = Boolean(interactive);
        const isGolden = interactive?.dataset.cursor === "golden";
        setHoverVisual(isHover, isGolden);
      };

      const handleMouseOut = (e: MouseEvent) => {
        if (e.relatedTarget === null) {
          hasMoved = false;
          lastThemeTarget = null;
          root.classList.remove("is-visible", "is-over-input");
          setHoverVisual(false, false);
        }
      };

      const handlePointerDown = () => {
        setHoverVisual(false, false);
        gsap.fromTo(
          dotInner,
          { scale: 0.8 },
          { scale: 1, duration: 0.18, ease: "power2.out", overwrite: "auto" },
        );
        gsap.fromTo(
          ringInner,
          { scale: 1.3 },
          { scale: 1, duration: 0.22, ease: "power2.out", overwrite: "auto" },
        );
      };

      window.addEventListener("pointermove", handlePointerMove, {
        passive: true,
      });
      document.addEventListener("mouseover", handleMouseOver, {
        passive: true,
      });
      document.addEventListener("mouseout", handleMouseOut, { passive: true });
      document.addEventListener("pointerdown", handlePointerDown, {
        passive: true,
      });

      return () => {
        window.removeEventListener("pointermove", handlePointerMove);
        document.removeEventListener("mouseover", handleMouseOver);
        document.removeEventListener("mouseout", handleMouseOut);
        document.removeEventListener("pointerdown", handlePointerDown);
      };
    },
    { scope: rootRef, dependencies: [shouldRender] },
  );

  if (!shouldRender) return null;

  return (
    <div ref={rootRef} className="premium-cursor-layer" aria-hidden="true">
      <div ref={dotTrackRef} className="premium-cursor">
        <div ref={dotInnerRef} className="premium-cursor-dot">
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
      <div ref={ringTrackRef} className="premium-cursor-ring">
        <div ref={ringInnerRef} className="premium-cursor-circle" />
      </div>
    </div>
  );
}
