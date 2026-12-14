"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { PALETTE } from "./constants";
import { evaluateDuskVerticalSkyLinear } from "./dusk-metrics";
import type { FilmState } from "./state";

const _voidColor = new THREE.Color(PALETTE.void);
const _warmColor = new THREE.Color(PALETTE.warmDoor);
const _creamColor = new THREE.Color(PALETTE.cream);
const _bgColor = new THREE.Color(PALETTE.void);

const SKY_GRADIENT_ROWS = 64;

function linearToSrgbByte(lin: number): number {
  const c = Math.min(1, Math.max(0, lin));
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, s)) * 255);
}

interface ExposureRigProps {
  stateRef: React.RefObject<FilmState>;
}

export function ExposureRig({ stateRef }: ExposureRigProps) {
  const fogRef = useRef<THREE.FogExp2>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);

  const skyGradientRef = useRef<{
    tex: THREE.DataTexture;
    data: Uint8Array;
  } | null>(null);

  useEffect(() => {
    const data = new Uint8Array(1 * SKY_GRADIENT_ROWS * 4);
    for (let i = 0; i < SKY_GRADIENT_ROWS; i++) {
      data[i * 4] = 13;
      data[i * 4 + 1] = 13;
      data[i * 4 + 2] = 13;
      data[i * 4 + 3] = 255;
    }
    const tex = new THREE.DataTexture(
      data,
      1,
      SKY_GRADIENT_ROWS,
      THREE.RGBAFormat,
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    skyGradientRef.current = { tex, data };
    return () => {
      tex.dispose();
      skyGradientRef.current = null;
    };
  }, []);

  useFrame((rootState) => {
    const state = stateRef.current;
    rootState.gl.toneMappingExposure = state.exposure;

    const warmth = THREE.MathUtils.clamp(state.bgWarmth, 0, 1);

    if (state.progress >= 0.886 && skyGradientRef.current) {
      const { data, tex } = skyGradientRef.current;
      for (let row = 0; row < SKY_GRADIENT_ROWS; row++) {
        const vNorm = (row + 0.5) / SKY_GRADIENT_ROWS;
        const [lr, lg, lb] = evaluateDuskVerticalSkyLinear(
          state.duskSkyWarmth,
          state.ctaGradientMix,
          vNorm,
        );
        const idx = row * 4;
        data[idx] = linearToSrgbByte(lr);
        data[idx + 1] = linearToSrgbByte(lg);
        data[idx + 2] = linearToSrgbByte(lb);
        data[idx + 3] = 255;
      }
      tex.needsUpdate = true;
      rootState.scene.background = tex;

      const midSample = evaluateDuskVerticalSkyLinear(
        state.duskSkyWarmth,
        state.ctaGradientMix,
        0.45,
      );
      _bgColor.setRGB(midSample[0], midSample[1], midSample[2]);
    } else {
      if (warmth <= 0.5) {
        _bgColor.copy(_voidColor).lerp(_warmColor, warmth * 2);
      } else {
        _bgColor.copy(_warmColor).lerp(_creamColor, (warmth - 0.5) * 2);
      }
      rootState.scene.background = _bgColor;
    }

    if (fogRef.current) {
      fogRef.current.color.copy(_bgColor);
      if (state.progress >= 0.886) {
        fogRef.current.density =
          0.012 *
          (1 - Math.min(1, state.duskSkyWarmth * 1.4)) *
          (1 - state.ctaGradientMix);
      } else {
        fogRef.current.density = THREE.MathUtils.lerp(
          0.018,
          0.0,
          Math.min(1, warmth * 1.4),
        );
      }
    }

    // Fade lights out as Hall enters so Hall surfaces remain strictly unlit #f5f0e8
    const voidLightMult = 1 - Math.min(1, warmth * 1.4);
    if (ambientRef.current) ambientRef.current.intensity = 0.45 * voidLightMult;
    if (keyLightRef.current) keyLightRef.current.intensity = 1.15 * voidLightMult;
    if (rimLightRef.current) rimLightRef.current.intensity = 0.45 * voidLightMult;
  });

  return (
    <>
      <fogExp2 ref={fogRef} attach="fog" args={[PALETTE.void, 0.018]} />
      <ambientLight ref={ambientRef} intensity={0.45} color={PALETTE.cream} />
      <directionalLight
        ref={keyLightRef}
        position={[3.2, 4.5, 5.2]}
        intensity={1.15}
        color={PALETTE.cream}
      />
      <directionalLight
        ref={rimLightRef}
        position={[-2.5, -1.0, -2.5]}
        intensity={0.45}
        color={PALETTE.gold}
      />
    </>
  );
}
