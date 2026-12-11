"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis, { type ScrollToOptions } from "lenis";
import "lenis/dist/lenis.css";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function getReducedMotionSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

export type ScrollTarget = string | number | HTMLElement;

interface MotionContextValue {
  prefersReducedMotion: boolean;
  scrollTo: (target: ScrollTarget, options?: ScrollToOptions) => void;
}

const MotionContext = createContext<MotionContextValue>({
  prefersReducedMotion: false,
  scrollTo: () => {},
});

export function useMotion() {
  return useContext(MotionContext);
}

interface MotionProviderProps {
  children: ReactNode;
}

/**
 * Registers GSAP ScrollTrigger once and manages a single GSAP-synced Lenis smooth-scroll instance.
 * Skips Lenis initialization when `prefers-reduced-motion: reduce` is active.
 */
export function MotionProvider({ children }: MotionProviderProps) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );

  useEffect(() => {
    if (prefersReducedMotion) {
      lenisRef.current = null;
      return;
    }

    const lenis = new Lenis({
      autoRaf: false,
    });
    lenisRef.current = lenis;

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.off("scroll", ScrollTrigger.update);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [prefersReducedMotion]);

  const scrollTo = useCallback(
    (target: ScrollTarget, options?: ScrollToOptions) => {
      const lenis = lenisRef.current;
      if (lenis) {
        lenis.scrollTo(target, options);
        return;
      }

      if (typeof target === "number") {
        window.scrollTo({ top: target, behavior: "auto" });
        return;
      }

      const element =
        typeof target === "string" ? document.querySelector(target) : target;
      element?.scrollIntoView({ behavior: "auto" });
    },
    [],
  );

  useEffect(() => {
    const isHome = pathname === "/";
    if (isHome) {
      if ("scrollRestoration" in window.history) {
        window.history.scrollRestoration = "manual";
      }
      if (!window.location.hash) {
        window.scrollTo(0, 0);
        lenisRef.current?.scrollTo(0, { immediate: true });
      }
    } else if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "auto";
    }

    const handlePageShow = (e: PageTransitionEvent) => {
      if (isHome && e.persisted && !window.location.hash) {
        window.scrollTo(0, 0);
        lenisRef.current?.scrollTo(0, { immediate: true });
        requestAnimationFrame(() => ScrollTrigger.refresh());
      }
    };
    window.addEventListener("pageshow", handlePageShow);

    const rafId = requestAnimationFrame(() => {
      if (isHome && !window.location.hash) {
        window.scrollTo(0, 0);
        lenisRef.current?.scrollTo(0, { immediate: true });
      }
      ScrollTrigger.refresh();
      const hash = window.location.hash;
      if (hash) {
        scrollTo(hash);
      }
    });

    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      cancelAnimationFrame(rafId);
      if (isHome && "scrollRestoration" in window.history) {
        window.history.scrollRestoration = "auto";
      }
    };
  }, [pathname, scrollTo]);

  const value = useMemo(
    () => ({
      prefersReducedMotion,
      scrollTo,
    }),
    [prefersReducedMotion, scrollTo],
  );

  return (
    <MotionContext.Provider value={value}>{children}</MotionContext.Provider>
  );
}
