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
  const voidPtsRef = useRef<THREE.Points>(null);
  const voidMatRef = useRef<THREE.PointsMaterial>(null);
  const hallPtsRef = useRef<THREE.Points>(null);
  const hallMatRef = useRef<THREE.PointsMaterial>(null);

  const voidCount = TIER_CONFIG[tier].voidDustCount;
  const hallCount = TIER_CONFIG[tier].hallMoteCount;

  const voidGeometry = useMemo(() => {
    const rng = createSeededRng(1137);
    const positions = new Float32Array(voidCount * 3);

    for (let i = 0; i < voidCount; i++) {
      let x = -5.5 + rng() * 21.5;
      const y = -4.2 + rng() * 8.4;
      const z = -9.0 + rng() * 14.5;

      // Enforce >= 1.35 world-unit corridor around x=12 door path for z < -5.5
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
  }, [voidCount]);

  const hallGeometry = useMemo(() => {
    const rng = createSeededRng(8821);
    const positions = new Float32Array(hallCount * 3);

    for (let i = 0; i < hallCount; i++) {
      const x = 11.2 + rng() * 14.8;
      const y = -2.6 + rng() * 5.2;
      const z = -16.8 + rng() * 5.4;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [hallCount]);

  useEffect(() => {
    return () => {
      voidGeometry.dispose();
      hallGeometry.dispose();
    };
  }, [voidGeometry, hallGeometry]);

  useFrame(({ clock }) => {
    const state = stateRef.current;
    const t = clock.elapsedTime;

    const voidPts = voidPtsRef.current;
    const voidMat = voidMatRef.current;
    if (voidPts && voidMat) {
      const showVoid = state.voidDustOpacity > 0.005;
      voidPts.visible = showVoid;
      if (showVoid) {
        voidMat.opacity = 0.55 * state.voidDustOpacity;
        if (!prefersReducedMotion) {
          voidPts.position.y = Math.sin(t * 0.45) * 0.07;
          voidPts.position.x = Math.cos(t * 0.32) * 0.04;
        }
      }
    }

    const hallPts = hallPtsRef.current;
    const hallMat = hallMatRef.current;
    if (hallPts && hallMat) {
      const showHall = state.hallMoteOpacity > 0.005;
      hallPts.visible = showHall;
      if (showHall) {
        hallMat.opacity = 0.24 * state.hallMoteOpacity;
        if (!prefersReducedMotion) {
          hallPts.position.y = Math.sin(t * 0.35 + 1.1) * 0.05;
          hallPts.position.x = Math.cos(t * 0.26) * 0.03;
        }
      }
    }
  });

  return (
    <group>
      <points ref={voidPtsRef} geometry={voidGeometry}>
        <pointsMaterial
          ref={voidMatRef}
          color={PALETTE.gold}
          size={0.042}
          sizeAttenuation
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </points>

      <points ref={hallPtsRef} geometry={hallGeometry} visible={false}>
        <pointsMaterial
          ref={hallMatRef}
          color={PALETTE.mutedGold}
          size={0.034}
          sizeAttenuation
          transparent
          opacity={0}
          depthWrite={false}
        />
      </points>
    </group>
  );
}
