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
import {
  M1_MAX_PROGRESS,
  M1_WRAPPER_HEIGHT_SVH,
  type QualityTier,
} from "./constants";
import { getFilmCameraPath, type SpeedSample } from "./camera-path";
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
  onGetStarted: () => void;
  onSkipToFeatures: () => void;
  renderScenes?: FilmStageProps["renderScenes"];
}

export function WordsMatterFilm({
  debugMode,
  onGetStarted,
  onSkipToFeatures,
  renderScenes,
}: WordsMatterFilmProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const invalidateRef = useRef<(() => void) | null>(null);
  const stateRef = useRef<FilmState>(createDefaultState());
  const timelineCtrlRef = useRef<ReturnType<typeof createFilmTimeline> | null>(
    null,
  );
  const pingPongRef = useRef(false);
  const overlayElementsRef = useRef<FilmOverlayElements>({
    hero: null,
    ch01: null,
    ch02: null,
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
  const [tierOverride, setTierOverride] = useState<QualityTier | null>(null);
  const [probeActive, setProbeActive] = useState(false);
  const [probeFps, setProbeFps] = useState<number | null>(null);
  const probeCompletedRef = useRef(false);

  const [debugProgress, setDebugProgress] = useState(0);
  const [debugFps, setDebugFps] = useState(60);
  const [fullUnlocked, setFullUnlocked] = useState(false);
  const [pingPong, setPingPong] = useState(false);
  const [speedSamples, setSpeedSamples] = useState<readonly SpeedSample[]>([]);
  const [assertionWarnings, setAssertionWarnings] = useState<readonly string[]>(
    [],
  );
  const [cameraPosSnapshot, setCameraPosSnapshot] = useState<
    readonly [number, number, number]
  >([0.15, 0.35, 5.2]);

  const activeTier = tierOverride ?? caps.initialTier;
  const fallbackReason = prefersReducedMotion
    ? "prefers-reduced-motion"
    : contextLost
      ? "webglcontextlost"
      : caps.blockReason;

  const syncDomOverlays = useCallback(
    (s: FilmState) => {
      const { hero, ch01, ch02 } = overlayElementsRef.current;
      if (hero) {
        hero.style.opacity = String(s.heroOverlayOpacity);
        hero.style.pointerEvents = s.heroOverlayOpacity > 0.15 ? "auto" : "none";
      }
      if (ch01) {
        ch01.style.opacity = String(s.chapter01Opacity);
      }
      if (ch02) {
        ch02.style.opacity = String(s.chapter02Opacity);
      }

      if (debugMode) {
        const { curvePath } = getFilmCameraPath();
        const pt = curvePath.getPointAt(Math.min(1, Math.max(0, s.cameraU)));
        setDebugProgress(s.progress);
        setCameraPosSnapshot([pt.x, pt.y, pt.z]);
      }
    },
    [debugMode],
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

  // Pause offscreen demand work
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || fallbackReason) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsInViewport(entry.isIntersecting);
        if (entry.isIntersecting) {
          invalidateRef.current?.();
        }
      },
      { threshold: 0.01 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [fallbackReason]);

  // Master timeline & ScrollTrigger
  useGSAP(
    () => {
      if (!caps.ready || fallbackReason || !wrapperRef.current) return;

      const ctrl = createFilmTimeline(stateRef.current);
      timelineCtrlRef.current = ctrl;

      if (debugMode) {
        setSpeedSamples(ctrl.speedSamples);
        setAssertionWarnings(ctrl.assertionWarnings);
      }

      const st = ScrollTrigger.create({
        trigger: wrapperRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.4,
        onUpdate: (self) => {
          if (pingPongRef.current) return;
          const p = self.progress * M1_MAX_PROGRESS;
          ctrl.applyProgress(p);
          syncDomOverlays(stateRef.current);
          invalidateRef.current?.();
        },
        onRefresh: (self) => {
          if (pingPongRef.current) return;
          const p = self.progress * M1_MAX_PROGRESS;
          ctrl.applyProgress(p);
          syncDomOverlays(stateRef.current);
          invalidateRef.current?.();
        },
      });

      ctrl.applyProgress(st.progress * M1_MAX_PROGRESS);
      syncDomOverlays(stateRef.current);

      return () => {
        st.kill();
        ctrl.timeline.kill();
        timelineCtrlRef.current = null;
      };
    },
    {
      scope: wrapperRef,
      dependencies: [caps.ready, fallbackReason, debugMode, syncDomOverlays],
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
      timelineCtrlRef.current?.applyProgress(p);
      syncDomOverlays(stateRef.current);
      invalidateRef.current?.();
    },
    [syncDomOverlays],
  );

  const handleProbeComplete = useCallback((fps: number) => {
    probeCompletedRef.current = true;
    setProbeFps(fps);
    setProbeActive(false);
    if (fps < 40) {
      setTierOverride("LOW");
    }
  }, []);

  const handleSeeHowItWorks = useCallback(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.offsetHeight - window.innerHeight);
    const targetY = el.offsetTop + maxScroll * 0.42;
    scrollTo(targetY, { duration: 1.6 });
  }, [scrollTo]);

  if (fallbackReason) {
    return (
      <FilmFallback
        reason={fallbackReason}
        onGetStarted={onGetStarted}
        onSeeFeatures={onSkipToFeatures}
      />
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
          "--film-wrapper-height": `${M1_WRAPPER_HEIGHT_SVH}svh`,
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
            onRegisterInvalidate={handleRegisterInvalidate}
            isProbeActive={probeActive}
            onProbeComplete={handleProbeComplete}
            onFpsSample={setDebugFps}
            onContextLost={() => setContextLost(true)}
            renderScenes={renderScenes}
          />
        )}

        <FilmOverlay
          onRegisterElements={handleRegisterOverlayElements}
          onGetStarted={onGetStarted}
          onSeeHowItWorks={handleSeeHowItWorks}
          onSkipToFeatures={onSkipToFeatures}
        />

        {debugMode && (
          <DynamicDebugHud
            progress={debugProgress}
            maxRange={fullUnlocked ? 1 : M1_MAX_PROGRESS}
            fullUnlocked={fullUnlocked}
            onToggleFullUnlock={() => setFullUnlocked((v) => !v)}
            fps={debugFps}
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
          />
        )}
      </div>
    </div>
  );
}
