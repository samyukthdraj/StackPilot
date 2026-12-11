"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { PALETTE } from "./constants";
import type { FilmState } from "./state";

const _voidColor = new THREE.Color(PALETTE.void);
const _warmColor = new THREE.Color(PALETTE.warmDoor);
const _creamColor = new THREE.Color(PALETTE.cream);
const _bgColor = new THREE.Color(PALETTE.void);

interface ExposureRigProps {
  stateRef: React.RefObject<FilmState>;
}

export function ExposureRig({ stateRef }: ExposureRigProps) {
  const fogRef = useRef<THREE.FogExp2>(null);
  const bgRef = useRef<THREE.Color>(null);

  useFrame((rootState) => {
    const state = stateRef.current;
    rootState.gl.toneMappingExposure = state.exposure;

    const warmth = THREE.MathUtils.clamp(state.bgWarmth, 0, 1);
    if (warmth <= 0.5) {
      _bgColor.copy(_voidColor).lerp(_warmColor, warmth * 2);
    } else {
      _bgColor.copy(_warmColor).lerp(_creamColor, (warmth - 0.5) * 2);
    }

    if (bgRef.current) {
      bgRef.current.copy(_bgColor);
    }
    if (fogRef.current) {
      fogRef.current.color.copy(_bgColor);
      fogRef.current.density = THREE.MathUtils.lerp(
        0.018,
        0.0,
        Math.min(1, warmth * 1.4),
      );
    }
  });

  return (
    <>
      <color ref={bgRef} attach="background" args={[PALETTE.void]} />
      <fogExp2 ref={fogRef} attach="fog" args={[PALETTE.void, 0.018]} />
      <ambientLight intensity={0.45} color={PALETTE.cream} />
      <directionalLight
        position={[3.2, 4.5, 5.2]}
        intensity={1.15}
        color={PALETTE.cream}
      />
      <directionalLight
        position={[-2.5, -1.0, -2.5]}
        intensity={0.45}
        color={PALETTE.gold}
      />
    </>
  );
}
