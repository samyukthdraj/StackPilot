"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { PALETTE, TIER_CONFIG, type QualityTier } from "./constants";
import { createSeededRng, type FilmState } from "./state";

interface VoidDustProps {
  stateRef: React.RefObject<FilmState>;
  tier: QualityTier;
  prefersReducedMotion: boolean;
}

export function VoidDust({
  stateRef,
  tier,
  prefersReducedMotion,
}: VoidDustProps) {
  const pointsRef = useRef<THREE.Points>(null);
  const matRef = useRef<THREE.PointsMaterial>(null);

  const count = TIER_CONFIG[tier].voidDustCount;

  const geometry = useMemo(() => {
    const rng = createSeededRng(1137);
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      let x = -5.5 + rng() * 21.5;
      const y = -4.2 + rng() * 8.4;
      const z = -9.0 + rng() * 14.5;

      // Enforce >= 1.25 world-unit clearance around the x=12 door corridor for z < -5.5
      if (z < -5.5 && Math.abs(x - 12.0) < 1.35) {
        x += x < 12.0 ? -1.4 : 1.4;
      }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [count]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame(({ clock }) => {
    const state = stateRef.current;
    const pts = pointsRef.current;
    const mat = matRef.current;
    if (!pts || !mat) return;

    const visible = state.voidDustOpacity > 0.005;
    pts.visible = visible;
    if (!visible) return;

    mat.opacity = 0.55 * state.voidDustOpacity;
    if (!prefersReducedMotion) {
      const t = clock.elapsedTime;
      pts.position.y = Math.sin(t * 0.45) * 0.08;
      pts.position.x = Math.cos(t * 0.32) * 0.05;
    }
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        ref={matRef}
        color={PALETTE.gold}
        size={0.042}
        sizeAttenuation
        transparent
        opacity={0.55}
        depthWrite={false}
      />
    </points>
  );
}
