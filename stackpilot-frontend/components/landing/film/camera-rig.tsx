"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import type { QualityTier } from "./constants";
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
      if (stateRef.current.progress < 0.35) {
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

    const parallaxWeight =
      tier !== "LOW" && !prefersReducedMotion && state.progress < 0.36
        ? THREE.MathUtils.clamp(1 - state.progress / 0.36, 0, 1)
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
