"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useMotion } from "@/components/providers/motion-provider";

const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";
const INTERACTIVE_SELECTOR =
  'a, button, .premium-btn-pill, [role="button"], [role="tab"], label, summary, [data-cursor]';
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
    const dotTrack = dotTrackRef.current;
    const ringTrack = ringTrackRef.current;
    const dotInner = dotInnerRef.current;
    const ringInner = ringInnerRef.current;
    if (!dotTrack || !ringTrack || !dotInner || !ringInner) return;

    dotTrack.classList.remove("is-over-input");
    ringTrack.classList.remove("is-over-input", "is-hovering");
    dotInner.classList.remove("hover", "golden", "dark-mode", "gold-mode");
    ringInner.classList.remove("hover", "golden", "dark-mode", "gold-mode");
    gsap.set(dotInner, { scale: 1 });
    gsap.set(ringInner, { scale: 1 });
  }, [pathname]);

  useGSAP(
    () => {
      const dotTrack = dotTrackRef.current;
      const ringTrack = ringTrackRef.current;
      const dotInner = dotInnerRef.current;
      const ringInner = ringInnerRef.current;

      if (
        !shouldRender ||
        !dotTrack ||
        !ringTrack ||
        !dotInner ||
        !ringInner
      ) {
        return;
      }

      gsap.set(dotTrack, { xPercent: 0, yPercent: 0 });
      gsap.set(ringTrack, { xPercent: -50, yPercent: -50 });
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
      let lastThemeEl: HTMLElement | null = null;
      let isCurrentlyHovering = false;

      const syncCursorTheme = () => {
        const theme = lastThemeEl?.dataset.cursorTheme;
        const isLight = theme === "light";
        const isGold = theme === "gold";
        dotInner.classList.toggle("dark-mode", isLight);
        ringInner.classList.toggle("dark-mode", isLight);
        dotInner.classList.toggle("gold-mode", isGold);
        ringInner.classList.toggle("gold-mode", isGold);
      };

      const setVisible = (visible: boolean) => {
        dotTrack.classList.toggle("is-visible", visible);
        ringTrack.classList.toggle("is-visible", visible);
      };

      const setOverInput = (overInput: boolean) => {
        dotTrack.classList.toggle("is-over-input", overInput);
        ringTrack.classList.toggle("is-over-input", overInput);
      };

      const setHoverVisual = (hover: boolean, golden: boolean) => {
        dotInner.classList.toggle("hover", hover);
        ringInner.classList.toggle("hover", hover);
        ringTrack.classList.toggle("is-hovering", hover);
        dotInner.classList.toggle("golden", golden);
        ringInner.classList.toggle("golden", golden);

        if (isCurrentlyHovering === hover) return;
        isCurrentlyHovering = hover;

        gsap.to(ringInner, {
          scale: hover ? 0.75 : 1,
          duration: 0.12,
          ease: "power2.out",
          overwrite: "auto",
        });
      };

      const handlePointerMove = (e: PointerEvent) => {
        if (!hasMoved) {
          hasMoved = true;
          gsap.set([dotTrack, ringTrack], { x: e.clientX, y: e.clientY });
          setVisible(true);
        } else {
          moveDotX(e.clientX);
          moveDotY(e.clientY);
          moveRingX(e.clientX);
          moveRingY(e.clientY);
        }

        const target = e.target instanceof Element ? e.target : null;
        if (target && target !== lastThemeTarget) {
          lastThemeTarget = target;
          lastThemeEl = target.closest<HTMLElement>("[data-cursor-theme]");
        }
        syncCursorTheme();
      };

      const handleMouseOver = (e: MouseEvent) => {
        const target = e.target instanceof Element ? e.target : null;
        if (!target) return;

        lastThemeTarget = target;
        lastThemeEl = target.closest<HTMLElement>("[data-cursor-theme]");
        syncCursorTheme();

        const isOverInput = Boolean(target.closest(FORM_INPUT_SELECTOR));
        setOverInput(isOverInput);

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
          lastThemeEl = null;
          setVisible(false);
          setOverInput(false);
          setHoverVisual(false, false);
        }
      };

      const handlePointerDown = () => {
        const restRingScale = isCurrentlyHovering ? 0.75 : 1;
        gsap.fromTo(
          dotInner,
          { scale: 0.88 },
          { scale: 1, duration: 0.14, ease: "power2.out", overwrite: "auto" },
        );
        gsap.fromTo(
          ringInner,
          { scale: isCurrentlyHovering ? 0.92 : 1.18 },
          {
            scale: restRingScale,
            duration: 0.18,
            ease: "power2.out",
            overwrite: "auto",
          },
        );
      };

      window.addEventListener("pointermove", handlePointerMove, {
        passive: true,
      });
      window.addEventListener("scroll", syncCursorTheme, { passive: true });
      document.addEventListener("mouseover", handleMouseOver, {
        passive: true,
      });
      document.addEventListener("mouseout", handleMouseOut, { passive: true });
      document.addEventListener("pointerdown", handlePointerDown, {
        passive: true,
      });

      return () => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("scroll", syncCursorTheme);
        document.removeEventListener("mouseover", handleMouseOver);
        document.removeEventListener("mouseout", handleMouseOut);
        document.removeEventListener("pointerdown", handlePointerDown);
      };
    },
    { scope: dotTrackRef, dependencies: [shouldRender] },
  );

  if (!shouldRender) return null;

  return (
    <>
      <div ref={dotTrackRef} className="premium-cursor" aria-hidden="true">
        <div ref={dotInnerRef} className="premium-cursor-head">
          <span className="premium-cursor-dot" />
          <svg
            className="premium-cursor-icon"
            width="16"
            height="18"
            viewBox="0 0 16 18"
            overflow="visible"
          >
            <path d="M0 0 L0 15.2 L4.1 11.4 L6.9 17.4 L9.2 16.4 L6.4 10.4 L11.8 10.4 Z" />
          </svg>
        </div>
      </div>
      <div
        ref={ringTrackRef}
        className="premium-cursor-ring"
        aria-hidden="true"
      >
        <div ref={ringInnerRef} className="premium-cursor-circle" />
      </div>
    </>
  );
}
