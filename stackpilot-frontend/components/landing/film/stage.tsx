"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { TIER_CONFIG, type QualityTier } from "./constants";
import { getFilmCameraPath } from "./camera-path";
import { CameraRig } from "./camera-rig";
import { ExposureRig } from "./exposure";
import { SampleSheet } from "./sheet";
import { FloatingWords } from "./words";
import { WeightedColumns } from "./columns";
import { VoidDust } from "./dust";
import type { FilmState } from "./state";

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
  isProbeActive: boolean;
  onProbeComplete: (measuredFps: number) => void;
  onFpsSample?: (fps: number) => void;
  stateRef: React.RefObject<FilmState>;
  isInViewport: boolean;
  prefersReducedMotion: boolean;
}

function DemandBridge({
  onRegisterInvalidate,
  isProbeActive,
  onProbeComplete,
  onFpsSample,
  stateRef,
  isInViewport,
  prefersReducedMotion,
}: DemandBridgeProps) {
  const invalidate = useThree((s) => s.invalidate);
  const probeStartRef = useRef<number | null>(null);
  const probeFramesRef = useRef(0);
  const probeDoneRef = useRef(false);
  const lastDriftMsRef = useRef(0);
  const fpsWindowStartRef = useRef(0);
  const fpsWindowFramesRef = useRef(0);

  useEffect(() => {
    onRegisterInvalidate(invalidate);
    invalidate();
    return () => {
      onRegisterInvalidate(null);
    };
  }, [invalidate, onRegisterInvalidate]);

  useFrame((rootState) => {
    const now = performance.now();

    if (fpsWindowStartRef.current === 0) {
      fpsWindowStartRef.current = now;
    }
    fpsWindowFramesRef.current += 1;
    const windowElapsed = now - fpsWindowStartRef.current;
    if (windowElapsed >= 450) {
      onFpsSample?.(
        Math.round((fpsWindowFramesRef.current * 1000) / windowElapsed),
      );
      fpsWindowStartRef.current = now;
      fpsWindowFramesRef.current = 0;
    }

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
      } else {
        rootState.invalidate();
      }
      return;
    }

    if (
      isInViewport &&
      !prefersReducedMotion &&
      stateRef.current.progress < 0.35
    ) {
      if (now - lastDriftMsRef.current >= 33.3) {
        lastDriftMsRef.current = now;
        rootState.invalidate();
      }
    }
  });

  useEffect(() => {
    if (!isInViewport) return;
    if (prefersReducedMotion && !isProbeActive) return;

    let rafId = 0;
    let lastKick = 0;

    const tick = (now: number) => {
      const interval = isProbeActive && !probeDoneRef.current ? 0 : 33.3;
      if (now - lastKick >= interval) {
        lastKick = now;
        invalidate();
      }
      if (
        (isProbeActive && !probeDoneRef.current) ||
        stateRef.current.progress < 0.35
      ) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isInViewport,
    isProbeActive,
    prefersReducedMotion,
    invalidate,
    stateRef,
  ]);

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
  onRegisterInvalidate: (fn: (() => void) | null) => void;
  isProbeActive: boolean;
  onProbeComplete: (fps: number) => void;
  onFpsSample: (fps: number) => void;
  onContextLost: () => void;
  renderScenes?: (args: SceneRenderArgs) => React.ReactNode;
}

export function FilmStage({
  stateRef,
  tier,
  prefersReducedMotion,
  debugMode,
  isInViewport,
  onRegisterInvalidate,
  isProbeActive,
  onProbeComplete,
  onFpsSample,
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
        }}
        camera={{ position: [0.15, 0.35, 5.2], fov: 40, near: 0.1, far: 80 }}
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
        <ExposureRig stateRef={stateRef} />
        <CameraRig
          stateRef={stateRef}
          tier={tier}
          prefersReducedMotion={prefersReducedMotion}
        />
        <DemandBridge
          onRegisterInvalidate={onRegisterInvalidate}
          isProbeActive={isProbeActive}
          onProbeComplete={onProbeComplete}
          onFpsSample={onFpsSample}
          stateRef={stateRef}
          isInViewport={isInViewport}
          prefersReducedMotion={prefersReducedMotion}
        />
        {renderScenes ? (
          renderScenes({ onTextSync: handleTextSync })
        ) : (
          <>
            <SampleSheet
              stateRef={stateRef}
              prefersReducedMotion={prefersReducedMotion}
            />
            <FloatingWords
              stateRef={stateRef}
              tier={tier}
              onTextSync={handleTextSync}
            />
            <WeightedColumns stateRef={stateRef} />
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
