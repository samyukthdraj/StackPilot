"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useMotion } from "@/components/providers/motion-provider";
import type { PublicStats } from "@/lib/api/public-stats";
import {
  CTA_THEME,
  FILM_ANCHOR_PROGRESS,
  FILM_DAMP_LAMBDA,
  FULL_FILM_WRAPPER_SVH,
  GOLD_PROGRESS,
  M1_MAX_PROGRESS,
  NAV_FLIP_PROGRESS,
  NAV_GOLD_FLIP_PROGRESS,
  NAV_GOLD_UNFLIP_PROGRESS,
  NAV_UNFLIP_PROGRESS,
  scaleFilmP,
  unscalePreDuskP,
  type QualityTier,
} from "./constants";
import { getFilmCameraPath, type SpeedSample } from "./camera-path";
import type {
  DuskSweepReport,
  FramePerfTelemetry,
  HallSurfaceSample,
  NavContrastSample,
  SheetBrightnessSample,
} from "./debug-hud";
import {
  computeCurtainLipY,
  groupFlaggedRanges,
  groupRowEdgeRanges,
  type FlatFieldSample,
  type RowEdgeReport,
} from "./dusk-metrics";
import type { MeasuredLocalBounds } from "./projection";
import { createDefaultState, type FilmState } from "./state";
import { createFilmTimeline } from "./timeline";
import { FilmOverlay, type FilmOverlayElements } from "./overlay";
import { FilmFallback } from "./fallback";
import type { FilmStageProps } from "./stage";

const DynamicFilmStage = dynamic<FilmStageProps>(
  () => import("./stage").then((mod) => mod.FilmStage),
  { ssr: false },
);

const DynamicDebugHud = dynamic(
  () => import("./debug-hud").then((mod) => mod.FilmDebugHud),
  { ssr: false },
);

interface ClientCapabilities {
  ready: boolean;
  blockReason: string | null;
  initialTier: QualityTier;
}

const SERVER_CAPABILITIES: ClientCapabilities = {
  ready: false,
  blockReason: null,
  initialTier: "HIGH",
};

let cachedClientCaps: ClientCapabilities | null = null;

function subscribeNoop() {
  return () => {};
}

function getClientCapabilities(): ClientCapabilities {
  if (typeof window === "undefined") return SERVER_CAPABILITIES;
  if (cachedClientCaps) return cachedClientCaps;

  const conn = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  let blockReason: string | null = conn?.saveData ? "save-data" : null;

  if (!blockReason) {
    try {
      const testCanvas = document.createElement("canvas");
      const gl =
        testCanvas.getContext("webgl2") ||
        testCanvas.getContext("webgl") ||
        testCanvas.getContext("experimental-webgl");
      if (!gl) blockReason = "no-webgl";
    } catch {
      blockReason = "no-webgl";
    }
  }

  const isTouchOrNarrow =
    window.innerWidth < 768 ||
    window.matchMedia("(pointer: coarse)").matches;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency;

  const initialTier: QualityTier =
    isTouchOrNarrow ||
    (mem !== undefined && mem <= 4) ||
    (cores !== undefined && cores <= 4)
      ? "MEDIUM"
      : "HIGH";

  cachedClientCaps = {
    ready: true,
    blockReason,
    initialTier,
  };
  return cachedClientCaps;
}

function getServerCapabilities(): ClientCapabilities {
  return SERVER_CAPABILITIES;
}

interface WordsMatterFilmProps {
  debugMode: boolean;
  debugFallbackReason?: string | null;
  initialPublicStats?: PublicStats | null;
  initialStatsFetchedAt?: number;
  onGetStarted: () => void;
  onSkipToFeatures: () => void;
  onFallbackChange?: (isFallback: boolean) => void;
  renderScenes?: FilmStageProps["renderScenes"];
}

export function WordsMatterFilm({
  debugMode,
  debugFallbackReason,
  initialPublicStats = null,
  initialStatsFetchedAt,
  onGetStarted,
  onSkipToFeatures,
  onFallbackChange,
  renderScenes,
}: WordsMatterFilmProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const invalidateRef = useRef<(() => void) | null>(null);
  const stateRef = useRef<FilmState>(createDefaultState());
  const timelineCtrlRef = useRef<ReturnType<typeof createFilmTimeline> | null>(
    null,
  );
  const pingPongRef = useRef(false);
  const targetProgressRef = useRef(0);
  const smoothProgressRef = useRef(0);
  const latencyStepRef = useRef<{
    startMs: number;
    fromSmooth: number;
    toTarget: number;
    measured: boolean;
  } | null>(null);
  const latestLatencyMsRef = useRef<number | null>(null);
  const lastDebugUiSyncRef = useRef(0);
  const overlayElementsRef = useRef<FilmOverlayElements>({
    hero: null,
    scrollCue: null,
    ch01: null,
    ch02: null,
    ch03: null,
    hall01: null,
    hall02: null,
    hall03: null,
    facts: null,
    cta: null,
    endCard: null,
    endRule: null,
    syncFactsCount: () => {},
  });

  const { prefersReducedMotion, scrollTo } = useMotion();
  const caps = useSyncExternalStore(
    subscribeNoop,
    getClientCapabilities,
    getServerCapabilities,
  );

  const [contextLost, setContextLost] = useState(false);
  const [stageMounted, setStageMounted] = useState(false);
  const [isInViewport, setIsInViewport] = useState(true);
  const [navHeightPx, setNavHeightPx] = useState(96);
  const [tierOverride, setTierOverride] = useState<QualityTier | null>(null);
  const [probeActive, setProbeActive] = useState(false);
  const [probeFps, setProbeFps] = useState<number | null>(null);
  const probeCompletedRef = useRef(false);

  const [debugProgress, setDebugProgress] = useState(0);
  const [telemetry, setTelemetry] = useState<FramePerfTelemetry>({
    fps: 60,
    avgFrameMs: 16.7,
    p95FrameMs: 16.7,
    inputToRenderLatencyMs: null,
    renderMode: "Continuous (in-view)",
  });
  const [sheetBrightness, setSheetBrightness] =
    useState<SheetBrightnessSample | null>(null);
  const [hallSurfaceSample, setHallSurfaceSample] =
    useState<HallSurfaceSample | null>(null);
  const [navContrastSample, setNavContrastSample] =
    useState<NavContrastSample | null>(null);
  const [flatFieldSample, setFlatFieldSample] =
    useState<FlatFieldSample | null>(null);
  const [duskSweepReport, setDuskSweepReport] =
    useState<DuskSweepReport | null>(null);
  const [duskSweepRunning, setDuskSweepRunning] = useState(false);
  const frameReaderRef = useRef<
    ((overrideProgress?: number) => FlatFieldSample | null) | null
  >(null);
  const [measuredBounds, setMeasuredBounds] = useState<
    Map<number, MeasuredLocalBounds>
  >(() => new Map());
  const [fullUnlocked, setFullUnlocked] = useState(true);
  const [pingPong, setPingPong] = useState(false);
  const [speedSamples, setSpeedSamples] = useState<readonly SpeedSample[]>([]);
  const [assertionWarnings, setAssertionWarnings] = useState<readonly string[]>(
    [],
  );
  const [cameraPosSnapshot, setCameraPosSnapshot] = useState<
    readonly [number, number, number]
  >([-0.35, 0.1, 6.85]);

  const activeTier = tierOverride ?? caps.initialTier;
  const fallbackReason =
    debugFallbackReason ||
    (prefersReducedMotion
      ? "prefers-reduced-motion"
      : contextLost
        ? "webglcontextlost"
        : caps.blockReason);

  useEffect(() => {
    onFallbackChange?.(Boolean(fallbackReason));
  }, [fallbackReason, onFallbackChange]);

  // Read ResizeObserver --nav-h updates from PremiumNavbar
  useEffect(() => {
    const syncNavH = () => {
      const ds = Number(document.documentElement.dataset.navH || "96");
      if (!Number.isNaN(ds) && ds > 0) {
        setNavHeightPx(ds);
      }
    };
    const onHeightEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ height?: number }>).detail;
      if (detail?.height && detail.height > 0) {
        setNavHeightPx(detail.height);
      }
    };
    syncNavH();
    window.addEventListener("film-nav-height", onHeightEvent);
    return () => window.removeEventListener("film-nav-height", onHeightEvent);
  }, []);

  const syncFilmNavbarLock = useCallback(
    (p: number) => {
      const rootEl = document.documentElement;
      if (fallbackReason) {
        delete rootEl.dataset.filmActive;
        delete rootEl.dataset.filmFull;
        delete rootEl.dataset.filmNavForced;
        delete rootEl.dataset.filmProgress;
        window.dispatchEvent(
          new CustomEvent("film-nav-state", { detail: { progress: 1 } }),
        );
        return;
      }
      const wrapper = wrapperRef.current;
      const pastFilmBottom = wrapper
        ? window.scrollY >
          wrapper.offsetTop + wrapper.offsetHeight - window.innerHeight + 20
        : false;
      const isCreamFilmZone =
        CTA_THEME === "gold"
          ? (p >= NAV_FLIP_PROGRESS && p < NAV_UNFLIP_PROGRESS) ||
            (p >= NAV_GOLD_FLIP_PROGRESS && p < NAV_GOLD_UNFLIP_PROGRESS)
          : p >= NAV_FLIP_PROGRESS && p < NAV_UNFLIP_PROGRESS;
      const isGoldCursorZone =
        CTA_THEME === "gold" &&
        p >= GOLD_PROGRESS.sunrise75 &&
        p < GOLD_PROGRESS.curtain50;
      const forcedTheme = pastFilmBottom
        ? ""
        : isCreamFilmZone
          ? "cream"
          : "dark";
      if (wrapper) {
        wrapper.dataset.cursorTheme = isGoldCursorZone
          ? "gold"
          : isCreamFilmZone
            ? "light"
            : "dark";
      }
      rootEl.dataset.filmActive = "true";
      rootEl.dataset.filmFull = "true";
      rootEl.dataset.filmProgress = p.toFixed(4);
      if (forcedTheme) {
        rootEl.dataset.filmNavForced = forcedTheme;
      } else {
        delete rootEl.dataset.filmNavForced;
      }
      window.dispatchEvent(
        new CustomEvent("film-nav-state", { detail: { progress: p } }),
      );
    },
    [fallbackReason],
  );

  useEffect(() => {
    syncFilmNavbarLock(smoothProgressRef.current);
    return () => {
      delete document.documentElement.dataset.filmActive;
      delete document.documentElement.dataset.filmFull;
      delete document.documentElement.dataset.filmNavForced;
      delete document.documentElement.dataset.filmProgress;
      window.dispatchEvent(
        new CustomEvent("film-nav-state", { detail: { progress: 1 } }),
      );
    };
  }, [syncFilmNavbarLock]);

  const syncDomOverlays = useCallback(
    (s: FilmState) => {
      const {
        hero,
        scrollCue,
        ch01,
        ch02,
        ch03,
        hall01,
        hall02,
        hall03,
        facts,
        cta,
        endCard,
        endRule,
        syncFactsCount,
      } = overlayElementsRef.current;
      if (hero) {
        hero.style.opacity = String(s.heroOverlayOpacity);
        hero.style.transform = `translate3d(0, ${((1 - s.heroOverlayOpacity) * -28).toFixed(2)}px, 0)`;
        hero.style.pointerEvents = s.heroOverlayOpacity > 0.15 ? "auto" : "none";
      }
      if (scrollCue) {
        scrollCue.style.opacity = String(s.scrollCueOpacity);
      }
      const applyMaskPanel = (
        el: HTMLDivElement | null,
        winStart: number,
        winEnd: number,
        panelOpacity: number,
      ) => {
        if (!el) return;
        el.style.opacity = String(panelOpacity);
        const span = Math.max(0.001, winEnd - winStart);
        const u = Math.min(1, Math.max(0, (s.progress - winStart) / span));
        const driftX = (0.5 - u) * 44; // bounded [-22px, +22px] counter-drift
        const numEntRaw = Math.min(1, u / 0.28);
        const numEnt = 1 - Math.pow(1 - numEntRaw, 3);
        const numSlideX = (1 - numEnt) * 48;
        el.style.setProperty("--station-drift-x", `${driftX.toFixed(2)}px`);
        el.style.setProperty("--num-slide-x", `${numSlideX.toFixed(2)}px`);
        const lines = el.querySelectorAll<HTMLElement>(".film-line-inner");
        for (let i = 0; i < lines.length; i++) {
          const lineEl = lines[i];
          const lineStart = i * 0.06;
          const t = Math.min(1, Math.max(0, (u - lineStart) / 0.13));
          const eased = 1 - Math.pow(1 - t, 3);
          lineEl.style.transform = `translate3d(0, ${((1 - eased) * 105).toFixed(2)}%, 0)`;
        }
      };

      if (ch01) ch01.style.opacity = String(s.chapter01Opacity);
      if (ch02) ch02.style.opacity = String(s.chapter02Opacity);
      if (ch03) ch03.style.opacity = String(s.chapter03Opacity);
      applyMaskPanel(hall01, scaleFilmP(0.66), scaleFilmP(0.71), s.hall01Opacity);
      applyMaskPanel(hall02, scaleFilmP(0.725), scaleFilmP(0.768), s.hall02Opacity);
      applyMaskPanel(hall03, scaleFilmP(0.785), scaleFilmP(0.826), s.hall03Opacity);
      if (facts) {
        facts.style.opacity = String(s.factsOverlayOpacity);
        const fStart = scaleFilmP(0.846);
        const fEnd = scaleFilmP(0.89);
        const factsU = Math.min(
          1,
          Math.max(0, (s.progress - fStart) / Math.max(0.001, fEnd - fStart)),
        );
        const factsEntRaw = Math.min(1, factsU / 0.25);
        const factsEnt = 1 - Math.pow(1 - factsEntRaw, 3);
        const factsDrift = (1 - factsEnt) * 38 + (0.5 - factsU) * 18;
        facts.style.setProperty("--facts-drift-x", `${factsDrift.toFixed(2)}px`);
        const headLines = facts.querySelectorAll<HTMLElement>(
          "[data-facts-mask]",
        );
        for (let i = 0; i < headLines.length; i++) {
          const t = Math.min(1, Math.max(0, (factsU - i * 0.06) / 0.16));
          const eased = 1 - Math.pow(1 - t, 3);
          headLines[i].style.transform =
            `translate3d(0, ${((1 - eased) * 105).toFixed(2)}%, 0)`;
        }
        const statNumLines =
          facts.querySelectorAll<HTMLElement>("[data-facts-num]");
        for (let i = 0; i < statNumLines.length; i++) {
          const numStart = fStart + i * scaleFilmP(0.004);
          const t = Math.min(
            1,
            Math.max(0, (s.progress - numStart) / scaleFilmP(0.014)),
          );
          const eased = 1 - Math.pow(1 - t, 3);
          statNumLines[i].style.transform =
            `translate3d(0, ${((1 - eased) * 105).toFixed(2)}%, 0)`;
        }
        syncFactsCount(unscalePreDuskP(s.progress));
      }
      if (cta) {
        cta.style.opacity = String(s.ctaOverlayOpacity);
        cta.style.transform = `translate3d(0, ${((1 - s.ctaOverlayOpacity) * 16).toFixed(2)}px, 0)`;
        cta.style.pointerEvents = s.ctaOverlayOpacity > 0.15 ? "auto" : "none";
      }
      if (endCard) {
        endCard.style.opacity = String(s.endCardOpacity);
        if (CTA_THEME === "gold") {
          const lipV = computeCurtainLipY(s.curtainProgress);
          const clipTopPct = Math.max(0, Math.min(100, (1 - lipV) * 100));
          endCard.style.clipPath =
            clipTopPct > 0.05
              ? `inset(${clipTopPct.toFixed(2)}% 0 0 0)`
              : "none";
          endCard.style.pointerEvents =
            lipV >= 0.8 && s.endCardOpacity > 0.15 ? "auto" : "none";
        } else {
          endCard.style.clipPath = "none";
          endCard.style.pointerEvents =
            s.endCardOpacity > 0.15 ? "auto" : "none";
        }
      }
      if (endRule) {
        endRule.style.transform = `scaleX(${(0.35 + 0.65 * s.endCardProgress).toFixed(4)})`;
      }

      syncFilmNavbarLock(s.progress);

      if (debugMode) {
        const now = performance.now();
        if (now - lastDebugUiSyncRef.current >= 90) {
          lastDebugUiSyncRef.current = now;
          const { curvePath } = getFilmCameraPath();
          const pt = curvePath.getPointAt(Math.min(1, Math.max(0, s.cameraU)));
          setDebugProgress(s.progress);
          setCameraPosSnapshot([pt.x, pt.y, pt.z]);
        }
      }
    },
    [debugMode, syncFilmNavbarLock],
  );

  const handleRegisterOverlayElements = useCallback(
    (elements: FilmOverlayElements) => {
      overlayElementsRef.current = elements;
      syncDomOverlays(stateRef.current);
    },
    [syncDomOverlays],
  );

  const handleRegisterInvalidate = useCallback((fn: (() => void) | null) => {
    invalidateRef.current = fn;
  }, []);

  const handleMeasureWordBounds = useCallback(
    (id: number, bounds: MeasuredLocalBounds) => {
      if (!debugMode) return;
      setMeasuredBounds((prev) => {
        const existing = prev.get(id);
        if (
          existing &&
          Math.abs(existing.halfW - bounds.halfW) < 0.001 &&
          Math.abs(existing.halfH - bounds.halfH) < 0.001
        ) {
          return prev;
        }
        const next = new Map(prev);
        next.set(id, bounds);
        return next;
      });
    },
    [debugMode],
  );

  const handleGetLatencyMs = useCallback(() => latestLatencyMsRef.current, []);

  // Single-layer frame-rate-independent smoothing in useFrame
  const handleStepFrame = useCallback(
    (dtSec: number, nowMs: number): boolean => {
      if (pingPongRef.current) return false;

      const target = targetProgressRef.current;
      let smooth = smoothProgressRef.current;
      const diff = target - smooth;

      if (Math.abs(diff) > 0.0005) {
        const alpha = 1 - Math.exp(-FILM_DAMP_LAMBDA * dtSec);
        smooth += diff * alpha;
        if (Math.abs(target - smooth) <= 0.0005) {
          smooth = target;
        }
        smoothProgressRef.current = smooth;
        timelineCtrlRef.current?.applyProgress(smooth);
        syncDomOverlays(stateRef.current);

        const lat = latencyStepRef.current;
        if (lat && !lat.measured) {
          const totalStep = Math.abs(lat.toTarget - lat.fromSmooth);
          const covered = Math.abs(smooth - lat.fromSmooth);
          if (totalStep > 0.0005 && covered >= 0.9 * totalStep) {
            lat.measured = true;
            latestLatencyMsRef.current = nowMs - lat.startMs;
          }
        }
      } else if (smooth !== target) {
        smoothProgressRef.current = target;
        timelineCtrlRef.current?.applyProgress(target);
        syncDomOverlays(stateRef.current);
      }

      return Math.abs(target - smoothProgressRef.current) > 0.0005;
    },
    [syncDomOverlays],
  );

  // Mount lazy WebGL stage after first paint so SSR h1 remains LCP
  useEffect(() => {
    if (!caps.ready || fallbackReason) return;

    const rafId = requestAnimationFrame(() => {
      setStageMounted(true);
      if (caps.initialTier !== "LOW" && !probeCompletedRef.current) {
        setProbeActive(true);
      }
    });

    return () => cancelAnimationFrame(rafId);
  }, [caps.ready, caps.initialTier, fallbackReason]);

  // Pause offscreen rendering via IntersectionObserver
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || fallbackReason) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsInViewport(entry.isIntersecting);
        syncFilmNavbarLock(smoothProgressRef.current);
        if (entry.isIntersecting) {
          invalidateRef.current?.();
        }
      },
      { threshold: 0.01 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [fallbackReason, syncFilmNavbarLock]);

  // Master timeline & ScrollTrigger with scrub: true (no stacked GSAP lag)
  useGSAP(
    () => {
      if (!caps.ready || fallbackReason || !wrapperRef.current) return;

      const ctrl = createFilmTimeline(stateRef.current);
      timelineCtrlRef.current = ctrl;

      if (debugMode) {
        setSpeedSamples(ctrl.speedSamples);
        setAssertionWarnings(ctrl.assertionWarnings);
      }

      const maxRange = fullUnlocked ? 1 : M1_MAX_PROGRESS;
      const updateTargetFromScroll = (scrollProgress: number) => {
        if (pingPongRef.current) return;
        const nextTarget = scrollProgress * maxRange;
        const prevTarget = targetProgressRef.current;
        targetProgressRef.current = nextTarget;

        if (Math.abs(nextTarget - prevTarget) > 0.0008) {
          latencyStepRef.current = {
            startMs: performance.now(),
            fromSmooth: smoothProgressRef.current,
            toTarget: nextTarget,
            measured: false,
          };
        }

        syncFilmNavbarLock(smoothProgressRef.current);
        invalidateRef.current?.();
      };

      const st = ScrollTrigger.create({
        trigger: wrapperRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => updateTargetFromScroll(self.progress),
        onRefresh: (self) => {
          const initialP = self.progress * maxRange;
          targetProgressRef.current = initialP;
          smoothProgressRef.current = initialP;
          ctrl.applyProgress(initialP);
          syncDomOverlays(stateRef.current);
          invalidateRef.current?.();
        },
      });

      const initialP = st.progress * maxRange;
      targetProgressRef.current = initialP;
      smoothProgressRef.current = initialP;
      ctrl.applyProgress(initialP);
      syncDomOverlays(stateRef.current);

      return () => {
        st.kill();
        ctrl.timeline.kill();
        timelineCtrlRef.current = null;
      };
    },
    {
      scope: wrapperRef,
      dependencies: [
        caps.ready,
        fallbackReason,
        debugMode,
        fullUnlocked,
        syncDomOverlays,
        syncFilmNavbarLock,
      ],
    },
  );

  // Debug Ping-Pong auto-playback
  useEffect(() => {
    pingPongRef.current = pingPong;
    if (!debugMode || !pingPong) return;

    const maxRange = fullUnlocked ? 1.0 : M1_MAX_PROGRESS;
    const durationMs = maxRange * 12000;
    let rafId = 0;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = (now - start) % (durationMs * 2);
      const half = elapsed / durationMs;
      const linearT = half <= 1 ? half : 2 - half;
      const p = linearT * maxRange;

      targetProgressRef.current = p;
      smoothProgressRef.current = p;
      timelineCtrlRef.current?.applyProgress(p);
      syncDomOverlays(stateRef.current);
      invalidateRef.current?.();

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [debugMode, pingPong, fullUnlocked, syncDomOverlays]);

  const handleScrubProgress = useCallback(
    (p: number) => {
      pingPongRef.current = false;
      setPingPong(false);
      targetProgressRef.current = p;
      smoothProgressRef.current = p;
      timelineCtrlRef.current?.applyProgress(p);
      lastDebugUiSyncRef.current = 0;
      syncDomOverlays(stateRef.current);
      invalidateRef.current?.();
    },
    [syncDomOverlays],
  );

  const handleRegisterFrameReader = useCallback(
    (fn: ((overrideProgress?: number) => FlatFieldSample | null) | null) => {
      frameReaderRef.current = fn;
    },
    [],
  );

  const handleRunDuskSweep = useCallback(async () => {
    const reader = frameReaderRef.current;
    if (!reader || duskSweepRunning) return;
    setDuskSweepRunning(true);
    const restoreP = smoothProgressRef.current;
    const waitFrame = () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );

    const sweepStart = CTA_THEME === "gold" ? scaleFilmP(0.89) : 0.89;
    const flatEnd =
      CTA_THEME === "gold" ? GOLD_PROGRESS.goldPlateauEnd : 0.927;
    const edgeStart =
      CTA_THEME === "gold" ? GOLD_PROGRESS.lowerThird : 0.914;

    const sweepPoints: number[] = [];
    for (
      let p = Number(sweepStart.toFixed(3));
      p <= 0.996;
      p = Number((p + 0.005).toFixed(3))
    ) {
      sweepPoints.push(p);
    }
    sweepPoints.push(1.0);

    const flatFieldRows: FlatFieldSample[] = [];
    const rowEdgeReports: RowEdgeReport[] = [];
    let maxRowEdgeDiff = 0;
    let maxLumStep = 0;
    let prevLum: number | null = null;
    let worstDarkBlueExcess = -Infinity;

    for (const p of sweepPoints) {
      handleScrubProgress(p);
      await waitFrame();
      const sample = reader(p);
      if (!sample) continue;
      if (p <= flatEnd) {
        flatFieldRows.push(sample);
      }
      if (p >= edgeStart && sample.rowEdge) {
        rowEdgeReports.push(sample.rowEdge);
        if (sample.rowEdge.maxRowEdgeDiff > maxRowEdgeDiff) {
          maxRowEdgeDiff = sample.rowEdge.maxRowEdgeDiff;
        }
        if (prevLum !== null) {
          const stepDiff = Math.abs(sample.rowEdge.meanFrameLum - prevLum);
          if (stepDiff > maxLumStep) maxLumStep = stepDiff;
        }
        prevLum = sample.rowEdge.meanFrameLum;
        if (sample.rowEdge.worstDarkBlueExcess > worstDarkBlueExcess) {
          worstDarkBlueExcess = sample.rowEdge.worstDarkBlueExcess;
        }
      }
    }

    const flaggedRanges = groupFlaggedRanges(flatFieldRows);
    const maxFlaggedSpan = flaggedRanges.reduce(
      (mx, r) => Math.max(mx, r.spanP),
      0,
    );
    const rowEdgeFlaggedRanges = groupRowEdgeRanges(rowEdgeReports);
    const rowEdgeFlaggedCount = rowEdgeReports.filter((r) => r.edgeFlagged).length;
    const finalWorstBlue =
      worstDarkBlueExcess === -Infinity ? 0 : worstDarkBlueExcess;
    const lumStepFlagged = maxLumStep > 0.08;

    const report: DuskSweepReport = {
      samples: flatFieldRows,
      flaggedRanges,
      maxFlaggedSpan,
      rowEdgeReports,
      rowEdgeFlaggedRanges,
      rowEdgeFlaggedCount,
      maxRowEdgeDiff,
      maxLumStep,
      lumStepFlagged,
      worstDarkBlueExcess: finalWorstBlue,
      sweepStartP: edgeStart,
      passed:
        maxFlaggedSpan <= 0.008 &&
        rowEdgeFlaggedCount === 0 &&
        !lumStepFlagged &&
        finalWorstBlue <= 6,
    };
    setDuskSweepReport(report);
    if (typeof window !== "undefined") {
      (
        window as unknown as {
          __duskSweepReport?: DuskSweepReport;
        }
      ).__duskSweepReport = report;
    }
    handleScrubProgress(restoreP);
    setDuskSweepRunning(false);
  }, [duskSweepRunning, handleScrubProgress]);

  useEffect(() => {
    if (!debugMode || typeof window === "undefined") return;
    (
      window as unknown as {
        __filmDuskControl?: {
          scrub: (p: number) => void;
          readSample: (p?: number) => FlatFieldSample | null;
          runSweep: () => Promise<void>;
        };
      }
    ).__filmDuskControl = {
      scrub: handleScrubProgress,
      readSample: (p) => frameReaderRef.current?.(p) ?? null,
      runSweep: handleRunDuskSweep,
    };
    return () => {
      delete (
        window as unknown as { __filmDuskControl?: unknown }
      ).__filmDuskControl;
    };
  }, [debugMode, handleScrubProgress, handleRunDuskSweep]);

  const handleProbeComplete = useCallback((fps: number) => {
    probeCompletedRef.current = true;
    setProbeFps(fps);
    setProbeActive(false);
    if (fps < 40) {
      setTierOverride("LOW");
    }
  }, []);

  const scrollToFilmProgress = useCallback(
    (targetProgress: number, duration = 1.8) => {
      const el = wrapperRef.current;
      if (!el) return;
      const maxScroll = Math.max(0, el.offsetHeight - window.innerHeight);
      scrollTo(el.offsetTop + maxScroll * targetProgress, { duration });
    },
    [scrollTo],
  );

  const handleSeeHowItWorks = useCallback(() => {
    scrollToFilmProgress(FILM_ANCHOR_PROGRESS.howItWorks, 1.5);
  }, [scrollToFilmProgress]);

  const handleJumpToStation1 = useCallback(() => {
    if (!wrapperRef.current) {
      onSkipToFeatures();
      return;
    }
    scrollToFilmProgress(FILM_ANCHOR_PROGRESS.features, 1.8);
  }, [onSkipToFeatures, scrollToFilmProgress]);

  const handleJumpToGetStarted = useCallback(() => {
    scrollToFilmProgress(FILM_ANCHOR_PROGRESS.getStarted, 1.8);
  }, [scrollToFilmProgress]);

  const handleFocusCta = useCallback(() => {
    const p = smoothProgressRef.current;
    const ctaLo = CTA_THEME === "gold" ? GOLD_PROGRESS.goldPlateauStart : 0.928;
    const ctaHi = CTA_THEME === "gold" ? GOLD_PROGRESS.curtainStart : 0.948;
    if (p < ctaLo || p > ctaHi) {
      scrollToFilmProgress(FILM_ANCHOR_PROGRESS.getStarted, 1.0);
    }
  }, [scrollToFilmProgress]);

  const handleFocusEndCard = useCallback(() => {
    const endLo = CTA_THEME === "gold" ? GOLD_PROGRESS.endCardStart : 0.95;
    if (smoothProgressRef.current < endLo) {
      scrollToFilmProgress(0.975, 1.0);
    }
  }, [scrollToFilmProgress]);

  const handleBackToTop = useCallback(() => {
    scrollTo(0, { duration: 1.8 });
  }, [scrollTo]);

  useEffect(() => {
    if (fallbackReason || typeof window === "undefined") return;
    const handleHashJump = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash === "#features") {
        scrollToFilmProgress(FILM_ANCHOR_PROGRESS.features, 1.8);
      } else if (
        hash === "#get-started" ||
        hash === "#cta" ||
        hash === "#scan-resume"
      ) {
        scrollToFilmProgress(FILM_ANCHOR_PROGRESS.getStarted, 1.8);
      } else if (hash === "#how-it-works") {
        scrollToFilmProgress(FILM_ANCHOR_PROGRESS.howItWorks, 1.5);
      }
    };

    const rafId = requestAnimationFrame(handleHashJump);
    window.addEventListener("hashchange", handleHashJump);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("hashchange", handleHashJump);
    };
  }, [fallbackReason, scrollToFilmProgress]);

  if (fallbackReason) {
    return (
      <div id="how-it-works">
        <FilmFallback
          reason={fallbackReason}
          onSeeFeatures={onSkipToFeatures}
        />
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      id="how-it-works"
      className="film-wrapper"
      data-cursor-theme="dark"
      style={
        {
          "--film-wrapper-height": `${FULL_FILM_WRAPPER_SVH}svh`,
        } as CSSProperties
      }
    >
      <div className="film-sticky-stage">
        {stageMounted && (
          <DynamicFilmStage
            stateRef={stateRef}
            tier={activeTier}
            prefersReducedMotion={prefersReducedMotion}
            debugMode={debugMode}
            isInViewport={isInViewport}
            navHeightPx={navHeightPx}
            onRegisterInvalidate={handleRegisterInvalidate}
            onStepFrame={handleStepFrame}
            onGetLatencyMs={handleGetLatencyMs}
            isProbeActive={probeActive}
            onProbeComplete={handleProbeComplete}
            onTelemetrySample={setTelemetry}
            onSheetBrightnessSample={setSheetBrightness}
            onHallSurfaceSample={setHallSurfaceSample}
            onNavContrastSample={setNavContrastSample}
            onFlatFieldSample={setFlatFieldSample}
            onRegisterFrameReader={handleRegisterFrameReader}
            onMeasureWordBounds={handleMeasureWordBounds}
            onContextLost={() => setContextLost(true)}
            renderScenes={renderScenes}
          />
        )}

        <FilmOverlay
          debugMode={debugMode}
          initialPublicStats={initialPublicStats}
          initialStatsFetchedAt={initialStatsFetchedAt}
          onRegisterElements={handleRegisterOverlayElements}
          onGetStarted={onGetStarted}
          onSeeHowItWorks={handleSeeHowItWorks}
          onSkipToFeatures={handleJumpToStation1}
          onSkipToGetStarted={handleJumpToGetStarted}
          onFocusCta={handleFocusCta}
          onFocusEndCard={handleFocusEndCard}
          onBackToTop={handleBackToTop}
        />

        {debugMode && (
          <DynamicDebugHud
            progress={debugProgress}
            maxRange={fullUnlocked ? 1 : M1_MAX_PROGRESS}
            fullUnlocked={fullUnlocked}
            onToggleFullUnlock={() => setFullUnlocked((v) => !v)}
            telemetry={telemetry}
            probeFps={probeFps}
            tier={activeTier}
            onTierChange={(nextTier) => {
              probeCompletedRef.current = true;
              setProbeActive(false);
              setTierOverride(nextTier);
              invalidateRef.current?.();
            }}
            pingPong={pingPong}
            onTogglePingPong={() => setPingPong((v) => !v)}
            onScrubProgress={handleScrubProgress}
            speedSamples={speedSamples}
            assertionWarnings={assertionWarnings}
            currentCameraPos={cameraPosSnapshot}
            sheetBrightness={sheetBrightness}
            hallSurfaceSample={hallSurfaceSample}
            navContrastSample={navContrastSample}
            flatFieldSample={flatFieldSample}
            duskSweepReport={duskSweepReport}
            duskSweepRunning={duskSweepRunning}
            onRunDuskSweep={handleRunDuskSweep}
            navHeightPx={navHeightPx}
            measuredBounds={measuredBounds}
          />
        )}
      </div>
    </div>
  );
}
