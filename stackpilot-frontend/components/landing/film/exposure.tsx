"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import {
  CTA_THEME,
  GOLD_PROGRESS,
  PALETTE,
  unscalePreDuskP,
} from "./constants";
import {
  evaluateDuskVerticalSkyLinear,
  GOLD_CTA_STOPS,
} from "./dusk-metrics";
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

const GOLD_BACKDROP_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const GOLD_BACKDROP_FRAG = `
  uniform vec3 uPeakBright;
  uniform vec3 uCenterGlow;
  uniform vec3 uMidGold;
  uniform vec3 uTopGold;
  uniform vec3 uEdgeGold;
  uniform vec3 uBottomBronze;
  uniform vec3 uShadowUmber;
  uniform vec3 uSheenCream;
  uniform vec3 uDarkSky;
  uniform float uSunriseT;
  uniform float uGoldEase;
  uniform vec2 uCenterUV;
  uniform float uSheenPhase;
  varying vec2 vUv;

  void main() {
    float u = clamp(vUv.x, 0.0, 1.0);
    float v = clamp(vUv.y, 0.0, 1.0);

    vec3 vertBase = (v <= 0.45)
      ? mix(uBottomBronze, uMidGold, v / 0.45)
      : mix(uMidGold, uTopGold, (v - 0.45) / 0.55);

    float distSheet = length(vec2((u - uCenterUV.x) * 1.12, v - uCenterUV.y));
    float centerGlowW = exp(-pow(distSheet / 0.34, 2.0));
    vec3 richCol = mix(vertBase, uCenterGlow, centerGlowW * 0.92);

    float textZoneY = 1.0 - smoothstep(0.24, 0.44, abs(v - 0.5));
    float textZoneX = 1.0 - smoothstep(0.32, 0.50, u);
    richCol = mix(richCol, uMidGold, textZoneX * textZoneY * 0.42);

    float radialEdge = smoothstep(0.38, 0.99, length(vec2(u - 0.52, v - 0.52)) * 1.15);
    richCol = mix(richCol, uEdgeGold, radialEdge * 0.42);
    richCol = mix(richCol, uBottomBronze, radialEdge * 0.12);

    float diag = u * 0.72 + v * 0.68 - uSheenPhase;
    float sheen = exp(-pow(diag / 0.14, 2.0)) * 0.06;
    richCol = mix(richCol, uSheenCream, sheen);

    vec3 floodCore = mix(uCenterGlow, uPeakBright, exp(-pow(distSheet / 0.42, 2.0)));
    vec3 floodOuter = mix(uMidGold, uEdgeGold, radialEdge * 0.74);
    vec3 peakFloodCol = mix(floodOuter, floodCore, centerGlowW * 0.94);

    vec3 col;
    if (uGoldEase > 0.0001) {
      col = mix(peakFloodCol, richCol, clamp(uGoldEase, 0.0, 1.0));
    } else {
      float s = clamp(uSunriseT, 0.0, 1.0);
      float floodV = -0.05 + 1.48 * s;
      float softSpan = 0.34 + 0.54 * s;
      float litMask = 1.0 - smoothstep(floodV - softSpan, floodV + softSpan, v);
      vec3 warmFloorMid = mix(uShadowUmber, uEdgeGold, smoothstep(0.20, 0.95, s));
      vec3 darkWarmed = mix(uDarkSky, warmFloorMid, smoothstep(0.05, 0.90, s));
      col = mix(darkWarmed, peakFloodCol, litMask * smoothstep(0.0, 0.90, 0.10 + s * 0.90));
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const CURTAIN_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const CURTAIN_FRAG = `
  uniform vec3 uVoidBg;
  uniform vec3 uHairlineGold;
  uniform float uCurtain;
  uniform float uHeightPx;
  varying vec2 vUv;

  void main() {
    float c = clamp(uCurtain, 0.0, 1.0);
    if (c <= 0.0005) discard;
    if (c >= 0.9995) {
      gl_FragColor = vec4(uVoidBg, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }

    float v = clamp(vUv.y, 0.0, 1.0);
    float lipV = -0.64 + 1.64 * c;
    float hairlineH = 2.0 / max(1.0, uHeightPx);
    float shadowH = 0.64;

    if (v <= lipV - hairlineH) {
      gl_FragColor = vec4(uVoidBg, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }
    if (v <= lipV) {
      gl_FragColor = vec4(uHairlineGold, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }
    if (v < lipV + shadowH) {
      float t = clamp((v - lipV) / shadowH, 0.0, 1.0);
      float shadowAlpha = (1.0 - t * t * (3.0 - 2.0 * t)) * 0.95;
      gl_FragColor = vec4(uVoidBg, shadowAlpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }
    discard;
  }
`;

interface ExposureRigProps {
  stateRef: React.RefObject<FilmState>;
  prefersReducedMotion?: boolean;
}

export function ExposureRig({
  stateRef,
  prefersReducedMotion = false,
}: ExposureRigProps) {
  const fogRef = useRef<THREE.FogExp2>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const goldBackdropMeshRef = useRef<THREE.Mesh>(null);
  const curtainMeshRef = useRef<THREE.Mesh>(null);

  const skyGradientRef = useRef<{
    tex: THREE.DataTexture;
    data: Uint8Array;
  } | null>(null);

  const goldBackdropMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uPeakBright: { value: new THREE.Color(GOLD_CTA_STOPS.peakBright) },
          uCenterGlow: { value: new THREE.Color(GOLD_CTA_STOPS.centerGlow) },
          uMidGold: { value: new THREE.Color(GOLD_CTA_STOPS.midGold) },
          uTopGold: { value: new THREE.Color(GOLD_CTA_STOPS.topGold) },
          uEdgeGold: { value: new THREE.Color(GOLD_CTA_STOPS.edgeGold) },
          uBottomBronze: { value: new THREE.Color(GOLD_CTA_STOPS.bottomBronze) },
          uShadowUmber: { value: new THREE.Color(GOLD_CTA_STOPS.shadowUmber) },
          uSheenCream: { value: new THREE.Color(GOLD_CTA_STOPS.sheenCream) },
          uDarkSky: { value: new THREE.Color("#14110a") },
          uSunriseT: { value: 0 },
          uGoldEase: { value: 0 },
          uCenterUV: { value: new THREE.Vector2(0.68, 0.5) },
          uSheenPhase: { value: 0.5 },
        },
        vertexShader: GOLD_BACKDROP_VERT,
        fragmentShader: GOLD_BACKDROP_FRAG,
      }),
    [],
  );

  const curtainMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uVoidBg: { value: new THREE.Color(GOLD_CTA_STOPS.voidBg) },
          uHairlineGold: { value: new THREE.Color(GOLD_CTA_STOPS.hairlineGold) },
          uCurtain: { value: 0 },
          uHeightPx: { value: 900 },
        },
        vertexShader: CURTAIN_VERT,
        fragmentShader: CURTAIN_FRAG,
      }),
    [],
  );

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
      goldBackdropMat.dispose();
      curtainMat.dispose();
    };
  }, [goldBackdropMat, curtainMat]);

  useFrame((rootState) => {
    const state = stateRef.current;
    rootState.gl.toneMappingExposure = state.exposure;

    const warmth = THREE.MathUtils.clamp(state.bgWarmth, 0, 1);
    const preP = unscalePreDuskP(state.progress);

    if (CTA_THEME === "gold") {
      const showGoldCanvas =
        state.progress >= GOLD_PROGRESS.lowerThird &&
        state.curtainProgress < 0.999;

      if (goldBackdropMeshRef.current) {
        goldBackdropMeshRef.current.visible = showGoldCanvas;
        if (showGoldCanvas) {
          const goldMat = goldBackdropMeshRef.current
            .material as THREE.ShaderMaterial;
          const isPortrait = rootState.size.width < rootState.size.height;
          goldMat.uniforms.uCenterUV.value.set(
            isPortrait ? 0.5 : 0.68,
            isPortrait ? 0.64 : 0.5,
          );
          goldMat.uniforms.uSunriseT.value = state.sunriseProgress;
          goldMat.uniforms.uGoldEase.value = state.goldEaseToRich;
          const sheenDrift = prefersReducedMotion
            ? 0
            : Math.sin(rootState.clock.elapsedTime * 0.32) * 0.22;
          goldMat.uniforms.uSheenPhase.value =
            0.5 + state.goldEaseToRich * 0.12 + sheenDrift;
        }
      }

      if (curtainMeshRef.current) {
        const showCurtain = state.curtainProgress > 0.0005;
        curtainMeshRef.current.visible = showCurtain;
        if (showCurtain) {
          const curtainShaderMat = curtainMeshRef.current
            .material as THREE.ShaderMaterial;
          curtainShaderMat.uniforms.uCurtain.value = state.curtainProgress;
          curtainShaderMat.uniforms.uHeightPx.value = Math.max(
            1,
            rootState.size.height,
          );
        }
      }

      if (state.curtainProgress >= 0.999) {
        rootState.scene.background = _voidColor;
      } else if (preP >= 0.886 && skyGradientRef.current) {
        const { data, tex } = skyGradientRef.current;
        for (let row = 0; row < SKY_GRADIENT_ROWS; row++) {
          const vNorm = (row + 0.5) / SKY_GRADIENT_ROWS;
          const [lr, lg, lb] = evaluateDuskVerticalSkyLinear(
            state.duskSkyWarmth,
            0,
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
        _bgColor.copy(_voidColor);
      } else {
        if (warmth <= 0.5) {
          _bgColor.copy(_voidColor).lerp(_warmColor, warmth * 2);
        } else {
          _bgColor.copy(_warmColor).lerp(_creamColor, (warmth - 0.5) * 2);
        }
        rootState.scene.background = _bgColor;
      }
    } else {
      if (goldBackdropMeshRef.current) goldBackdropMeshRef.current.visible = false;
      if (curtainMeshRef.current) curtainMeshRef.current.visible = false;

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
    }

    if (fogRef.current) {
      fogRef.current.color.copy(_bgColor);
      if (preP >= 0.886) {
        fogRef.current.density =
          CTA_THEME === "gold"
            ? 0.012 *
              (1 - Math.min(1, state.duskSkyWarmth * 1.4)) *
              (1 - state.sunriseProgress)
            : 0.012 *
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
      {/* Fullscreen Sunrise -> Rich Gold CTA Backdrop (-100 renderOrder behind 3D scene) */}
      <mesh
        ref={goldBackdropMeshRef}
        material={goldBackdropMat}
        frustumCulled={false}
        renderOrder={-100}
        visible={false}
      >
        <planeGeometry args={[2, 2]} />
      </mesh>
      {/* Rising #0d0d0d Curtain with 2px #f5c842 hairline + soft twilight shadow (+50 renderOrder over all CTA geometry) */}
      <mesh
        ref={curtainMeshRef}
        material={curtainMat}
        frustumCulled={false}
        renderOrder={50}
        visible={false}
      >
        <planeGeometry args={[2, 2]} />
      </mesh>
    </>
  );
}
