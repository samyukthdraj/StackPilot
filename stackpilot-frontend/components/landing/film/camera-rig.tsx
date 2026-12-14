"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { unscalePreDuskP, type QualityTier } from "./constants";
import { getFilmCameraPath } from "./camera-path";
import { applyCameraProjectionOffset } from "./projection";
import type { FilmState } from "./state";

const PARALLAX_MAX_DEG = 2.4;

const _pos = new THREE.Vector3();
const _look = new THREE.Vector3();
const _offset = new THREE.Vector3();

interface CameraRigProps {
  stateRef: React.RefObject<FilmState>;
  tier: QualityTier;
  prefersReducedMotion: boolean;
  navHeightPx: number;
}

function computeBellEnvelope(
  p: number,
  rampInStart: number,
  flatStart: number,
  flatEnd: number,
  rampOutEnd: number,
): number {
  if (p <= rampInStart || p >= rampOutEnd) return 0;
  if (p < flatStart) {
    return THREE.MathUtils.smoothstep(p, rampInStart, flatStart);
  }
  if (p <= flatEnd) return 1;
  return 1 - THREE.MathUtils.smoothstep(p, flatEnd, rampOutEnd);
}

const HALL_PLATEAUS: ReadonlyArray<readonly [number, number]> = [
  [0.676, 0.708],
  [0.734, 0.766],
  [0.792, 0.824],
  [0.85, 0.886],
];

export function evaluatePlateauCreep(p: number): {
  zDelta: number;
  yawRad: number;
} {
  for (const [pStart, pEnd] of HALL_PLATEAUS) {
    const pad = 0.008;
    if (p >= pStart - pad && p <= pEnd + pad) {
      const w = computeBellEnvelope(
        p,
        pStart - pad,
        pStart + 0.003,
        pEnd - 0.003,
        pEnd + pad,
      );
      const tau = THREE.MathUtils.clamp((p - pStart) / (pEnd - pStart), 0, 1);
      return {
        zDelta: -0.35 * tau * w,
        yawRad: THREE.MathUtils.degToRad((tau - 0.5) * 1.2) * w,
      };
    }
  }
  return { zDelta: 0, yawRad: 0 };
}

export function CameraRig({
  stateRef,
  tier,
  prefersReducedMotion,
  navHeightPx,
}: CameraRigProps) {
  const invalidate = useThree((s) => s.invalidate);
  const pointerRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  useEffect(() => {
    if (prefersReducedMotion || tier === "LOW") return;
    if (
      typeof window === "undefined" ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      pointerRef.current.tx = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.ty = THREE.MathUtils.clamp(ny, -1, 1);
      if (unscalePreDuskP(stateRef.current.progress) < 0.35) {
        invalidate();
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [prefersReducedMotion, tier, invalidate, stateRef]);

  useFrame((rootState, delta) => {
    const cam = rootState.camera as THREE.PerspectiveCamera;
    const state = stateRef.current;
    const { curvePath, evaluateLookAt } = getFilmCameraPath();

    const u = THREE.MathUtils.clamp(state.cameraU, 0, 1);
    curvePath.getPointAt(u, _pos);
    evaluateLookAt(u, _look);

    const lp = unscalePreDuskP(state.progress);
    const creep = evaluatePlateauCreep(lp);
    _pos.z += creep.zDelta;
    _look.x += Math.tan(creep.yawRad) * 4.8;

    const parallaxWeight =
      tier !== "LOW" && !prefersReducedMotion && lp < 0.36
        ? THREE.MathUtils.clamp(1 - lp / 0.36, 0, 1)
        : 0;

    if (parallaxWeight > 0.001) {
      const p = pointerRef.current;
      const lerpAlpha = 1 - Math.exp(-delta * 6);
      p.x += (p.tx - p.x) * lerpAlpha;
      p.y += (p.ty - p.y) * lerpAlpha;

      const maxRad =
        THREE.MathUtils.degToRad(PARALLAX_MAX_DEG) * parallaxWeight;
      _offset.set(
        p.x * Math.sin(maxRad) * 2.2,
        -p.y * Math.sin(maxRad) * 1.4,
        0,
      );
      _pos.add(_offset);
    }

    applyCameraProjectionOffset(
      cam,
      rootState.size.width,
      rootState.size.height,
      navHeightPx,
      _pos,
      _look,
      state.progress,
    );
  });

  return null;
}
