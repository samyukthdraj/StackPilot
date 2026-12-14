"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  CTA_THEME,
  GOLD_PROGRESS,
  TIER_CONFIG,
  scaleFilmP,
  type QualityTier,
} from "./constants";
import { getFilmCameraPath } from "./camera-path";
import { CameraRig } from "./camera-rig";
import { ExposureRig } from "./exposure";
import { ReturnSheet, SampleSheet } from "./sheet";
import { FloatingWords } from "./words";
import { WeightedColumns } from "./columns";
import { JobWall } from "./job-wall";
import { DoorPortal } from "./door";
import { CreamHall } from "./hall";
import { DuskSunset } from "./dusk-sunset";
import { VoidDust } from "./dust";
import type {
  FramePerfTelemetry,
  HallSurfaceSample,
  NavContrastSample,
  SheetBrightnessSample,
} from "./debug-hud";
import {
  analyzeRgbaBufferFlatField,
  analyzeRowEdgesAndWarmDarks,
  type FlatFieldSample,
} from "./dusk-metrics";
import type { MeasuredLocalBounds } from "./projection";
import type { FilmState } from "./state";

const CREAM_LUMINANCE = 0.2126 * 245 + 0.7152 * 240 + 0.0722 * 232;

function DebugPathOverlay() {
  const { camLine, lookLine, cornerArcMarkers } = useMemo(() => {
    const { curvePath, evaluateLookAt, waypoints } = getFilmCameraPath();
    const camSamples: THREE.Vector3[] = [];
    const lookSamples: THREE.Vector3[] = [];
    const totalSamples = 180;

    for (let i = 0; i <= totalSamples; i++) {
      const u = i / totalSamples;
      camSamples.push(curvePath.getPointAt(u));
      lookSamples.push(evaluateLookAt(u));
    }

    const camGeo = new THREE.BufferGeometry().setFromPoints(camSamples);
    const camMat = new THREE.LineBasicMaterial({ color: "#f5c842" });
    const camObj = new THREE.Line(camGeo, camMat);

    const lookGeo = new THREE.BufferGeometry().setFromPoints(lookSamples);
    const lookMat = new THREE.LineBasicMaterial({
      color: "#d4533b",
      transparent: true,
      opacity: 0.7,
    });
    const lookObj = new THREE.Line(lookGeo, lookMat);

    return {
      camLine: camObj,
      lookLine: lookObj,
      cornerArcMarkers: waypoints,
    };
  }, []);

  useEffect(() => {
    return () => {
      camLine.geometry.dispose();
      (camLine.material as THREE.Material).dispose();
      lookLine.geometry.dispose();
      (lookLine.material as THREE.Material).dispose();
    };
  }, [camLine, lookLine]);

  return (
    <group>
      <primitive object={camLine} />
      <primitive object={lookLine} />
      {cornerArcMarkers.map((wp) => (
        <mesh
          key={wp.name}
          position={[wp.position.x, wp.position.y, wp.position.z]}
        >
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshBasicMaterial
            color={wp.name === "threshold" ? "#d4533b" : "#fff2c2"}
          />
        </mesh>
      ))}
    </group>
  );
}

interface DemandBridgeProps {
  onRegisterInvalidate: (fn: (() => void) | null) => void;
  onStepFrame: (dtSec: number, nowMs: number) => boolean;
  onGetLatencyMs: () => number | null;
  isProbeActive: boolean;
  onProbeComplete: (measuredFps: number) => void;
  onTelemetrySample: (telemetry: FramePerfTelemetry) => void;
  onSheetBrightnessSample?: (sample: SheetBrightnessSample) => void;
  onHallSurfaceSample?: (sample: HallSurfaceSample) => void;
  onNavContrastSample?: (sample: NavContrastSample) => void;
  onFlatFieldSample?: (sample: FlatFieldSample) => void;
  onRegisterFrameReader?: (
    fn: ((overrideProgress?: number) => FlatFieldSample | null) | null,
  ) => void;
  stateRef: React.RefObject<FilmState>;
  isInViewport: boolean;
  prefersReducedMotion: boolean;
  debugMode: boolean;
  navHeightPx: number;
}

const FRAME_BUFFER_LEN = 60;

function srgbToRelativeLum(r: number, g: number, b: number): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function DemandBridge({
  onRegisterInvalidate,
  onStepFrame,
  onGetLatencyMs,
  isProbeActive,
  onProbeComplete,
  onTelemetrySample,
  onSheetBrightnessSample,
  onHallSurfaceSample,
  onNavContrastSample,
  onFlatFieldSample,
  onRegisterFrameReader,
  stateRef,
  isInViewport,
  prefersReducedMotion,
  debugMode,
  navHeightPx,
}: DemandBridgeProps) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const probeStartRef = useRef<number | null>(null);
  const probeFramesRef = useRef(0);
  const probeDoneRef = useRef(false);

  const frameTimesRef = useRef(new Float32Array(FRAME_BUFFER_LEN));
  const frameWriteIdxRef = useRef(0);
  const frameSampleCountRef = useRef(0);
  const prevNowRef = useRef<number | null>(null);
  const lastUiReportRef = useRef(0);
  const lastBrightnessSampleRef = useRef(0);
  const pixelBufRef = useRef(new Uint8Array(4));
  const gridFullBufRef = useRef<Uint8Array | null>(null);

  useEffect(() => {
    onRegisterInvalidate(invalidate);
    invalidate();
    return () => {
      onRegisterInvalidate(null);
    };
  }, [invalidate, onRegisterInvalidate]);

  useEffect(() => {
    if (!debugMode || !onRegisterFrameReader) return;
    const reader = (overrideProgress?: number): FlatFieldSample | null => {
      const glCtx = gl.getContext();
      const dbW = glCtx.drawingBufferWidth;
      const dbH = glCtx.drawingBufferHeight;
      if (dbW <= 0 || dbH <= 0) return null;
      const needed = dbW * dbH * 4;
      if (!gridFullBufRef.current || gridFullBufRef.current.length !== needed) {
        gridFullBufRef.current = new Uint8Array(needed);
      }
      glCtx.readPixels(0, 0, dbW, dbH, glCtx.RGBA, glCtx.UNSIGNED_BYTE, gridFullBufRef.current);
      const p = overrideProgress ?? stateRef.current.progress;
      const sample = analyzeRgbaBufferFlatField(
        gridFullBufRef.current,
        dbW,
        dbH,
        p,
      );
      const bandVisibleInFrame =
        CTA_THEME === "gold"
          ? p >= scaleFilmP(0.902) && p <= GOLD_PROGRESS.sunrise50
          : p >= 0.902 && p <= 0.9185;
      const hasReturnSheet =
        stateRef.current.returnSheetOpacity > 0.05 ||
        (CTA_THEME === "gold"
          ? p >= 0.848 && p <= GOLD_PROGRESS.curtain50
          : p >= 0.919 && p <= 0.953);
      sample.rowEdge = analyzeRowEdgesAndWarmDarks(
        gridFullBufRef.current,
        dbW,
        dbH,
        p,
        bandVisibleInFrame,
        hasReturnSheet
          ? { lNorm: 0.51, rNorm: 0.86, tNorm: 0.16, bNorm: 0.91 }
          : undefined,
        true,
      );
      return sample;
    };
    onRegisterFrameReader(reader);
    return () => onRegisterFrameReader(null);
  }, [debugMode, gl, onRegisterFrameReader, stateRef]);

  useEffect(() => {
    const onVisChange = () => {
      if (!document.hidden && isInViewport) {
        invalidate();
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, [isInViewport, invalidate]);

  useFrame((rootState, delta) => {
    const now = performance.now();
    const prevNow = prevNowRef.current;
    prevNowRef.current = now;

    if (prevNow !== null) {
      const elapsedMs = Math.min(250, Math.max(0.5, now - prevNow));
      const idx = frameWriteIdxRef.current % FRAME_BUFFER_LEN;
      frameTimesRef.current[idx] = elapsedMs;
      frameWriteIdxRef.current += 1;
      frameSampleCountRef.current = Math.min(
        FRAME_BUFFER_LEN,
        frameSampleCountRef.current + 1,
      );
    }

    const dtSec = Math.min(0.05, Math.max(0.001, delta));
    const hasPendingSmooth = onStepFrame(dtSec, now);

    if (isProbeActive && !probeDoneRef.current) {
      if (probeStartRef.current === null) {
        probeStartRef.current = now;
        probeFramesRef.current = 0;
      }
      probeFramesRef.current += 1;
      const elapsedSec = (now - probeStartRef.current) / 1000;
      if (elapsedSec >= 1.0) {
        probeDoneRef.current = true;
        onProbeComplete(Math.round(probeFramesRef.current / elapsedSec));
      }
    }

    const isPageVisible =
      typeof document === "undefined" ? true : !document.hidden;
    const continuous =
      (isInViewport && isPageVisible && !prefersReducedMotion) ||
      (isProbeActive && !probeDoneRef.current);

    if (now - lastUiReportRef.current >= 350 && frameSampleCountRef.current > 0) {
      lastUiReportRef.current = now;
      const count = frameSampleCountRef.current;
      const copy: number[] = [];
      let sum = 0;
      for (let i = 0; i < count; i++) {
        const v = frameTimesRef.current[i];
        copy.push(v);
        sum += v;
      }
      copy.sort((a, b) => a - b);
      const avgMs = sum / count;
      const p95Idx = Math.min(count - 1, Math.floor(count * 0.95));
      const p95Ms = copy[p95Idx];

      onTelemetrySample({
        fps: Math.round(1000 / Math.max(1, avgMs)),
        avgFrameMs: avgMs,
        p95FrameMs: p95Ms,
        inputToRenderLatencyMs: onGetLatencyMs(),
        renderMode: continuous
          ? "Continuous (in-view)"
          : hasPendingSmooth
            ? "Settling damp"
            : "Paused (offscreen)",
      });
    }

    // In debug mode, sample sheet brightness (S0), Hall RGB (S5), and top navbar strip luminance/contrast
    if (debugMode && now - lastBrightnessSampleRef.current >= 550) {
      lastBrightnessSampleRef.current = now;
      const glCtx = rootState.gl.getContext();
      const dbW = glCtx.drawingBufferWidth;
      const dbH = glCtx.drawingBufferHeight;
      if (dbW > 0 && dbH > 0) {
        const px = pixelBufRef.current;

        if (
          onSheetBrightnessSample &&
          (stateRef.current.progress <= scaleFilmP(0.08) ||
            (CTA_THEME === "gold"
              ? stateRef.current.progress >= GOLD_PROGRESS.goldPlateauStart &&
                stateRef.current.progress <= GOLD_PROGRESS.curtainStart
              : stateRef.current.progress >= 0.928 &&
                stateRef.current.progress <= 0.95))
        ) {
          let bestLum = -1;
          let bestR = 0;
          let bestG = 0;
          let bestB = 0;
          const startX = Math.floor(dbW * 0.5);
          const endX = Math.floor(dbW * 0.86);
          const startY = Math.floor(dbH * 0.16);
          const endY = Math.floor(dbH * 0.84);
          const stepX = Math.max(1, Math.floor((endX - startX) / 10));
          const stepY = Math.max(1, Math.floor((endY - startY) / 10));

          for (let y = startY; y <= endY; y += stepY) {
            for (let x = startX; x <= endX; x += stepX) {
              glCtx.readPixels(x, y, 1, 1, glCtx.RGBA, glCtx.UNSIGNED_BYTE, px);
              const lum = 0.2126 * px[0] + 0.7152 * px[1] + 0.0722 * px[2];
              if (lum > bestLum) {
                bestLum = lum;
                bestR = px[0];
                bestG = px[1];
                bestB = px[2];
              }
            }
          }
          onSheetBrightnessSample({
            r: bestR,
            g: bestG,
            b: bestB,
            luminanceRatioPct: (bestLum / CREAM_LUMINANCE) * 100,
          });
        }

        if (
          onHallSurfaceSample &&
          stateRef.current.progress >= scaleFilmP(0.66) &&
          stateRef.current.progress <= scaleFilmP(0.888)
        ) {
          glCtx.readPixels(
            Math.floor(dbW * 0.72),
            Math.floor(dbH * 0.42),
            1,
            1,
            glCtx.RGBA,
            glCtx.UNSIGNED_BYTE,
            px,
          );
          const maxDiff = Math.max(
            Math.abs(px[0] - 245),
            Math.abs(px[1] - 240),
            Math.abs(px[2] - 232),
          );
          onHallSurfaceSample({ r: px[0], g: px[1], b: px[2], maxDiff });
        }

        if (onNavContrastSample) {
          const stripH = Math.max(
            12,
            Math.floor((navHeightPx / Math.max(1, rootState.size.height)) * dbH),
          );
          const yTop = dbH - Math.floor(stripH * 0.5);
          let sumRelLum = 0;
          let count = 0;
          for (let i = 1; i <= 8; i++) {
            const x = Math.floor((i / 9) * dbW);
            glCtx.readPixels(x, yTop, 1, 1, glCtx.RGBA, glCtx.UNSIGNED_BYTE, px);
            sumRelLum += srgbToRelativeLum(px[0], px[1], px[2]);
            count += 1;
          }
          const avgRelLum = sumRelLum / Math.max(1, count);
          const isCream = stateRef.current.navTheme === "light";
          // Dark mode has 0.72 black top scrim -> effective bg lum blended toward dark
          const effectiveBgLum = isCream
            ? 0.95 * 0.88 + 0.05 * avgRelLum
            : 0.28 * avgRelLum + 0.72 * 0.006;
          const textLum = isCream ? 0.006 : 0.88;
          const ratio =
            (Math.max(textLum, effectiveBgLum) + 0.05) /
            (Math.min(textLum, effectiveBgLum) + 0.05);
          onNavContrastSample({
            avgCanvasLuminance: avgRelLum,
            contrastRatio: ratio,
            theme: stateRef.current.navTheme,
          });
        }

        if (onFlatFieldSample) {
          const needed = dbW * dbH * 4;
          if (!gridFullBufRef.current || gridFullBufRef.current.length !== needed) {
            gridFullBufRef.current = new Uint8Array(needed);
          }
          glCtx.readPixels(
            0,
            0,
            dbW,
            dbH,
            glCtx.RGBA,
            glCtx.UNSIGNED_BYTE,
            gridFullBufRef.current,
          );
          const p = stateRef.current.progress;
          const ff = analyzeRgbaBufferFlatField(
            gridFullBufRef.current,
            dbW,
            dbH,
            p,
          );
          const bandVisibleInFrame =
            CTA_THEME === "gold"
              ? p >= scaleFilmP(0.902) && p <= GOLD_PROGRESS.sunrise50
              : p >= 0.902 && p <= 0.9185;
          const hasReturnSheet = stateRef.current.returnSheetOpacity > 0.05;
          ff.rowEdge = analyzeRowEdgesAndWarmDarks(
            gridFullBufRef.current,
            dbW,
            dbH,
            p,
            bandVisibleInFrame,
            hasReturnSheet
              ? { lNorm: 0.51, rNorm: 0.86, tNorm: 0.16, bNorm: 0.91 }
              : undefined,
            true,
          );
          onFlatFieldSample(ff);
        }
      }
    }

    if (continuous || hasPendingSmooth) {
      rootState.invalidate();
    }
  });

  return null;
}

export interface SceneRenderArgs {
  onTextSync: () => void;
}

export interface FilmStageProps {
  stateRef: React.RefObject<FilmState>;
  tier: QualityTier;
  prefersReducedMotion: boolean;
  debugMode: boolean;
  isInViewport: boolean;
  navHeightPx: number;
  onRegisterInvalidate: (fn: (() => void) | null) => void;
  onStepFrame: (dtSec: number, nowMs: number) => boolean;
  onGetLatencyMs: () => number | null;
  isProbeActive: boolean;
  onProbeComplete: (fps: number) => void;
  onTelemetrySample: (telemetry: FramePerfTelemetry) => void;
  onSheetBrightnessSample?: (sample: SheetBrightnessSample) => void;
  onHallSurfaceSample?: (sample: HallSurfaceSample) => void;
  onNavContrastSample?: (sample: NavContrastSample) => void;
  onFlatFieldSample?: (sample: FlatFieldSample) => void;
  onRegisterFrameReader?: (
    fn: ((overrideProgress?: number) => FlatFieldSample | null) | null,
  ) => void;
  onMeasureWordBounds?: (id: number, bounds: MeasuredLocalBounds) => void;
  onContextLost: () => void;
  renderScenes?: (args: SceneRenderArgs) => React.ReactNode;
}

export function FilmStage({
  stateRef,
  tier,
  prefersReducedMotion,
  debugMode,
  isInViewport,
  navHeightPx,
  onRegisterInvalidate,
  onStepFrame,
  onGetLatencyMs,
  isProbeActive,
  onProbeComplete,
  onTelemetrySample,
  onSheetBrightnessSample,
  onHallSurfaceSample,
  onNavContrastSample,
  onFlatFieldSample,
  onRegisterFrameReader,
  onMeasureWordBounds,
  onContextLost,
  renderScenes,
}: FilmStageProps) {
  const [canvasReady, setCanvasReady] = useState(false);
  const [textSynced, setTextSynced] = useState(false);
  const cleanupCanvasListenerRef = useRef<(() => void) | null>(null);
  const tierConfig = TIER_CONFIG[tier];

  const handleTextSync = useCallback(() => {
    setTextSynced(true);
  }, []);

  useEffect(() => {
    if (textSynced) return;
    const timer = window.setTimeout(() => {
      setTextSynced(true);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [textSynced]);

  useEffect(() => {
    return () => {
      cleanupCanvasListenerRef.current?.();
      cleanupCanvasListenerRef.current = null;
    };
  }, []);

  const visible = canvasReady && textSynced;

  return (
    <div
      className={`film-canvas-shell ${visible ? "is-ready" : ""}`}
      aria-hidden="true"
    >
      <Canvas
        frameloop="demand"
        dpr={[1, tierConfig.dprMax]}
        gl={{
          antialias: tierConfig.antialias,
          powerPreference: "high-performance",
          alpha: false,
          preserveDrawingBuffer: debugMode,
        }}
        camera={{ position: [-0.08, 0.12, 6.7], fov: 36, near: 0.1, far: 80 }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.LinearToneMapping;
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.toneMappingExposure = 1.0;
          setCanvasReady(true);

          const canvas = gl.domElement;
          const handleLost = (e: Event) => {
            e.preventDefault();
            onContextLost();
          };
          canvas.addEventListener("webglcontextlost", handleLost);
          cleanupCanvasListenerRef.current = () => {
            canvas.removeEventListener("webglcontextlost", handleLost);
          };
        }}
      >
        <ExposureRig
          stateRef={stateRef}
          prefersReducedMotion={prefersReducedMotion}
        />
        <CameraRig
          stateRef={stateRef}
          tier={tier}
          prefersReducedMotion={prefersReducedMotion}
          navHeightPx={navHeightPx}
        />
        <DemandBridge
          onRegisterInvalidate={onRegisterInvalidate}
          onStepFrame={onStepFrame}
          onGetLatencyMs={onGetLatencyMs}
          isProbeActive={isProbeActive}
          onProbeComplete={onProbeComplete}
          onTelemetrySample={onTelemetrySample}
          onSheetBrightnessSample={onSheetBrightnessSample}
          onHallSurfaceSample={onHallSurfaceSample}
          onNavContrastSample={onNavContrastSample}
          onFlatFieldSample={onFlatFieldSample}
          onRegisterFrameReader={onRegisterFrameReader}
          stateRef={stateRef}
          isInViewport={isInViewport}
          prefersReducedMotion={prefersReducedMotion}
          debugMode={debugMode}
          navHeightPx={navHeightPx}
        />
        {renderScenes ? (
          renderScenes({ onTextSync: handleTextSync })
        ) : (
          <>
            <SampleSheet
              stateRef={stateRef}
              prefersReducedMotion={prefersReducedMotion}
              tier={tier}
            />
            <FloatingWords
              stateRef={stateRef}
              tier={tier}
              onTextSync={handleTextSync}
              onMeasureBounds={onMeasureWordBounds}
            />
            <WeightedColumns stateRef={stateRef} />
            <JobWall stateRef={stateRef} tier={tier} />
            <DoorPortal stateRef={stateRef} tier={tier} />
            <CreamHall stateRef={stateRef} onTextSync={handleTextSync} />
            <DuskSunset stateRef={stateRef} tier={tier} />
            <ReturnSheet
              stateRef={stateRef}
              prefersReducedMotion={prefersReducedMotion}
              tier={tier}
            />
            <VoidDust
              stateRef={stateRef}
              tier={tier}
              prefersReducedMotion={prefersReducedMotion}
            />
          </>
        )}
        {debugMode && <DebugPathOverlay />}
      </Canvas>
    </div>
  );
}
