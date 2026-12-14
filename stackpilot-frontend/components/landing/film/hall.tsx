"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import {
  ATS_CATEGORIES,
  CTA_THEME,
  GOLD_PROGRESS,
  HALL_CAMERA_Z,
  HALL_STATION_PITCH,
  HALL_WALL_Z,
  MATCH_WEIGHTS,
  PALETTE,
  PLAYFAIR_BOLD_WOFF,
  STATION_ANCHOR_X,
  scaleFilmP,
  unscalePreDuskP,
} from "./constants";
import { computeDuskShaderState } from "./dusk-metrics";
import type { FilmState } from "./state";

const RING_RADIUS_INNER = 0.72;
const RING_RADIUS_OUTER = 0.96;
const RING_GAP_DEG = 2.2;
const RING_GAP_RAD = (RING_GAP_DEG * Math.PI) / 180;
const RING_USABLE_RAD = Math.PI * 2 - ATS_CATEGORIES.length * RING_GAP_RAD;

const RING_SPEC = (() => {
  let degSum = 0;
  let cursorCwTop = Math.PI * 0.5 - RING_GAP_RAD * 0.5;
  const items = ATS_CATEGORIES.map((cat, idx) => {
    const arcRad = cat.weight * RING_USABLE_RAD;
    const cwStartAngle = cursorCwTop;
    const ccwStartAngle = cwStartAngle - arcRad;
    cursorCwTop = ccwStartAngle - RING_GAP_RAD;
    degSum += (arcRad * 180) / Math.PI;
    return { cat, idx, cwStartAngle, ccwStartAngle, arcRad };
  });
  const totalCheckDeg = degSum + ATS_CATEGORIES.length * RING_GAP_DEG;
  if (Math.abs(totalCheckDeg - 360) > 0.01) {
    throw new Error(
      `Optimize ring sum mismatch: ${totalCheckDeg.toFixed(4)} deg`,
    );
  }
  return items;
})();

function createRingSectorGeometry(
  ccwStartAngle: number,
  cwStartAngle: number,
  arcRad: number,
): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(
    RING_RADIUS_INNER,
    RING_RADIUS_OUTER,
    48,
    1,
    ccwStartAngle,
    arcRad,
  );
  const posAttr = geo.getAttribute("position") as THREE.BufferAttribute;
  const cwT = new Float32Array(posAttr.count);
  const twoPi = Math.PI * 2;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const theta = Math.atan2(y, x);
    const cwDelta = (((cwStartAngle - theta) % twoPi) + twoPi) % twoPi;
    cwT[i] = THREE.MathUtils.clamp(cwDelta / arcRad, 0, 1);
  }
  geo.setAttribute("aCwT", new THREE.BufferAttribute(cwT, 1));
  return geo;
}

function createSectorShaderMaterial(
  colorHex: string,
  baseOpacity: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uHighlight: { value: new THREE.Color(PALETTE.highlight) },
      uBaseOpacity: { value: baseOpacity },
      uDrawT: { value: 1 },
    },
    vertexShader: `
      attribute float aCwT;
      varying float vCwT;
      void main() {
        vCwT = aCwT;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uHighlight;
      uniform float uBaseOpacity;
      uniform float uDrawT;
      varying float vCwT;
      void main() {
        if (uDrawT <= 0.002 || vCwT > uDrawT) discard;
        float distFromFront = uDrawT - vCwT;
        float leadMask = (uDrawT < 0.996) ? smoothstep(0.08, 0.0, distFromFront) : 0.0;
        vec3 col = mix(uColor, uHighlight, leadMask * 0.85);
        float alpha = mix(uBaseOpacity, 1.0, leadMask * 0.5);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createAccelerateDashedOutlineGeo(
  width: number,
  height: number,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const pts = [
    new THREE.Vector3(-hw, -hh, 0),
    new THREE.Vector3(hw, -hh, 0),
    new THREE.Vector3(hw, hh, 0),
    new THREE.Vector3(-hw, hh, 0),
    new THREE.Vector3(-hw, -hh, 0),
  ];
  return new THREE.BufferGeometry().setFromPoints(pts);
}

interface CreamHallProps {
  stateRef: React.RefObject<FilmState>;
  onTextSync: () => void;
}

const _creamLinear = new THREE.Color(PALETTE.cream);
const _warmGoldLinear = new THREE.Color(PALETTE.warmDoor);
const _goldLinear = new THREE.Color(PALETTE.gold);
const _softGoldLinear = new THREE.Color("#f3d27a");
const _midAmberLinear = new THREE.Color("#a8791c");
const _deepUmberLinear = new THREE.Color("#4a3510");
const _darkSkyLinear = new THREE.Color("#14110a");

const _peakLightLinear = new THREE.Color("#f7d774");
const _centerGlowLinear = new THREE.Color("#f3d27a");

const DUSK_HALL_VERT = `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const DUSK_HALL_FRAG = `
  uniform vec3 uCream;
  uniform vec3 uSoftGold;
  uniform vec3 uWarmDoor;
  uniform vec3 uGold;
  uniform vec3 uPeakLight;
  uniform vec3 uCenterGlow;
  uniform vec3 uMidAmber;
  uniform vec3 uDeepUmber;
  uniform vec3 uDarkSky;
  uniform float uDuskMix;
  uniform float uGoldenHour;
  uniform float uTerminatorY;
  uniform float uTerminatorActive;
  uniform float uBandIntensity;
  uniform float uHallAlpha;
  uniform float uUpperFalloff;
  uniform float uSunrise;
  uniform float uFloodFrontY;
  uniform float uSurfaceKind;
  varying vec3 vWorldPos;

  void main() {
    if (uDuskMix <= 0.001) {
      gl_FragColor = vec4(uCream, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }

    float hNorm = clamp((vWorldPos.y + 3.4) / 8.2, 0.0, 1.0);
    float xLeftLight = 1.0 - clamp((vWorldPos.x - 24.0) / 17.0, 0.0, 1.0);

    vec3 goldenSurface;
    if (uSurfaceKind > 1.5) {
      goldenSurface = mix(uMidAmber, uDeepUmber, 0.35 + 0.5 * (1.0 - xLeftLight));
    } else if (uSurfaceKind > 0.5) {
      float zNear = 1.0 - clamp((vWorldPos.z + 17.2) / 9.5, 0.0, 1.0);
      goldenSurface = mix(uDeepUmber, uMidAmber, 0.25 + 0.55 * xLeftLight);
      goldenSurface = mix(goldenSurface, uWarmDoor, 0.38 * zNear * xLeftLight);
    } else {
      vec3 lowerWall = mix(uWarmDoor, uSoftGold, xLeftLight * 0.58);
      vec3 midWall = mix(uMidAmber, uSoftGold, xLeftLight * 0.72);
      vec3 upperWall = mix(uDeepUmber, uMidAmber, xLeftLight * 0.65);
      float lowerBand = 1.0 - smoothstep(0.08, 0.38, hNorm);
      float upperBand = smoothstep(0.42, 0.92, hNorm);
      goldenSurface = mix(midWall, lowerWall, lowerBand);
      goldenSurface = mix(goldenSurface, upperWall, upperBand);
    }

    vec3 litCol = mix(uCream, goldenSurface, clamp(uDuskMix, 0.0, 1.0));

    // D2 Terminator sweep -> at lower third either slides down ("dark") or swells UP as Sunrise ("gold")
    float d = vWorldPos.y - uTerminatorY;
    float edgeTaper = 1.0 - 0.34 * smoothstep(3.5, 13.0, abs(vWorldPos.x - 32.0));
    float darkMask = clamp(smoothstep(-2.1, 1.6, d) * clamp(uTerminatorActive, 0.0, 1.0), 0.0, 1.0);
    float aboveFalloff = 1.0 - smoothstep(0.0, max(0.5, uUpperFalloff), max(0.0, d));
    float belowFalloff = 1.0 - smoothstep(0.0, 1.8, max(0.0, -d));
    float asymHalo = (d >= 0.0 ? aboveFalloff : belowFalloff) * clamp(uBandIntensity, 0.0, 1.0) * edgeTaper;
    float bandCore = exp(-pow(d / 0.72, 2.0)) * clamp(uBandIntensity, 0.0, 1.0) * edgeTaper;

    vec3 col = mix(litCol, uDarkSky, darkMask);
    vec3 edgeBandCol = mix(uWarmDoor, uGold, bandCore);
    col = mix(col, edgeBandCol, clamp(asymHalo * 0.62, 0.0, 1.0));
    col += uGold * bandCore * (0.09 + 0.03 * uGoldenHour);

    if (uSunrise > 0.0005) {
      float s = clamp(uSunrise, 0.0, 1.0);
      float riseSoft = mix(3.2, 8.8, s);
      float riseLit = 1.0 - smoothstep(uFloodFrontY - riseSoft, uFloodFrontY + riseSoft, vWorldPos.y);
      float upperWarmth = smoothstep(0.05, 0.92, s);
      vec3 darkMidWarm = mix(uDeepUmber, uMidAmber, smoothstep(0.25, 0.95, s));
      vec3 upperWarmedSky = mix(col, darkMidWarm, upperWarmth * 0.78);
      float centerPull = exp(-pow(length(vec2((vWorldPos.x - 39.2) / 6.2, (vWorldPos.y - 7.8) / 5.2)), 2.0));
      vec3 outerFlood = mix(uWarmDoor, uMidAmber, 0.45 * (1.0 - centerPull));
      vec3 innerFlood = mix(uCenterGlow, uPeakLight, centerPull);
      vec3 floodTarget = mix(outerFlood, innerFlood, centerPull * 0.94);
      col = mix(upperWarmedSky, floodTarget, clamp(riseLit * (0.24 + 0.76 * s), 0.0, 1.0));
    }

    gl_FragColor = vec4(col, clamp(uHallAlpha, 0.0, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function createHallDuskMaterial(surfaceKind: 0 | 1 | 2): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    uniforms: {
      uCream: { value: _creamLinear },
      uSoftGold: { value: _softGoldLinear },
      uWarmDoor: { value: _warmGoldLinear },
      uGold: { value: _goldLinear },
      uPeakLight: { value: _peakLightLinear },
      uCenterGlow: { value: _centerGlowLinear },
      uMidAmber: { value: _midAmberLinear },
      uDeepUmber: { value: _deepUmberLinear },
      uDarkSky: { value: _darkSkyLinear },
      uDuskMix: { value: 0 },
      uGoldenHour: { value: 0 },
      uTerminatorY: { value: 8.5 },
      uTerminatorActive: { value: 0 },
      uBandIntensity: { value: 0 },
      uHallAlpha: { value: 1 },
      uUpperFalloff: { value: 2.4 },
      uSunrise: { value: 0 },
      uFloodFrontY: { value: 3.9 },
      uSurfaceKind: { value: surfaceKind },
    },
    vertexShader: DUSK_HALL_VERT,
    fragmentShader: DUSK_HALL_FRAG,
  });
}

export function CreamHall({ stateRef, onTextSync }: CreamHallProps) {
  const cam = useThree((s) => s.camera);
  const s1GroupRef = useRef<THREE.Group>(null);
  const s2GroupRef = useRef<THREE.Group>(null);
  const s3GroupRef = useRef<THREE.Group>(null);
  const s1SegRefs = useRef<Array<THREE.Mesh | null>>([]);
  const s2BarRefs = useRef<Array<THREE.Mesh | null>>([]);
  const s3ChipRefs = useRef<Array<THREE.Group | null>>([]);
  const s3StatusDotRef = useRef<THREE.Mesh>(null);
  const hairlineRefs = useRef<Array<THREE.Mesh | null>>([]);
  const duskHairlineRefs = useRef<Array<THREE.Mesh | null>>([]);
  const floorHorizonRef = useRef<THREE.Mesh>(null);
  const hallGroupRef = useRef<THREE.Group>(null);

  const wallDuskMats = useMemo(
    () => ({
      wall: createHallDuskMaterial(0),
      floor: createHallDuskMaterial(1),
      ceilAndSide: createHallDuskMaterial(2),
    }),
    [],
  );

  const sectorAssets = useMemo(
    () =>
      RING_SPEC.map((spec) => {
        const geo = createRingSectorGeometry(
          spec.ccwStartAngle,
          spec.cwStartAngle,
          spec.arcRad,
        );
        const colorHex = spec.idx === 0 ? PALETTE.mutedGold : PALETTE.void;
        const opacity =
          spec.idx === 0 ? 1.0 : Math.max(0.24, 0.8 - spec.idx * 0.12);
        const mat = createSectorShaderMaterial(colorHex, opacity);
        return { geo, mat, idx: spec.idx };
      }),
    [],
  );

  const dashedLine = useMemo(() => {
    const geo = createAccelerateDashedOutlineGeo(1.06, 0.42);
    const mat = new THREE.LineDashedMaterial({
      color: PALETTE.missingRed,
      dashSize: 0.07,
      gapSize: 0.045,
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    return line;
  }, []);

  useEffect(() => {
    return () => {
      sectorAssets.forEach((item) => {
        item.geo.dispose();
        item.mat.dispose();
      });
      dashedLine.geometry.dispose();
      (dashedLine.material as THREE.Material).dispose();
      wallDuskMats.wall.dispose();
      wallDuskMats.floor.dispose();
      wallDuskMats.ceilAndSide.dispose();
    };
  }, [sectorAssets, dashedLine, wallDuskMats]);

  const hairlineBaseXs = useMemo(
    () => [
      STATION_ANCHOR_X.station1 - HALL_STATION_PITCH * 0.5,
      STATION_ANCHOR_X.station1 + HALL_STATION_PITCH * 0.5,
      STATION_ANCHOR_X.station2 + HALL_STATION_PITCH * 0.5,
      STATION_ANCHOR_X.station3 + HALL_STATION_PITCH * 0.5,
    ],
    [],
  );

  const duskHairlineXs = useMemo(() => [28.4, 31.8, 35.2, 38.6], []);

  useFrame((rootState) => {
    const state = stateRef.current;
    const perspCam = rootState.camera as THREE.PerspectiveCamera;
    const vpHeight = Math.max(1, rootState.size.height);
    const camX = cam.position.x;

    // 3-layer truck parallax: wall hairlines move at 0.85x speed (+0.15 * camTravel)
    // and fade cleanly out before Stats Bay 4 plateau (so 0 stray hairlines inside Stats grid +24px)
    const hairlineTravel = Math.max(0, camX - STATION_ANCHOR_X.station1) * 0.15;
    if ("fov" in perspCam) {
      const d = Math.abs(HALL_CAMERA_Z - HALL_WALL_Z);
      const visH =
        2 * d * Math.tan(THREE.MathUtils.degToRad(perspCam.fov) * 0.5);
      const onePxWorld = (visH / vpHeight) * 1.15;
      hairlineRefs.current.forEach((m, idx) => {
        if (!m) return;
        m.scale.x = onePxWorld;
        m.position.x = hairlineBaseXs[idx] + hairlineTravel;
        const mat = m.material as THREE.MeshBasicMaterial;
        const statsFade =
          1 -
          THREE.MathUtils.smoothstep(
            state.progress,
            scaleFilmP(0.828),
            scaleFilmP(0.844),
          );
        mat.opacity = 0.16 * statsFade;
        m.visible = mat.opacity > 0.005;
      });
    }

    // Specimens sit centered at their anchor plateau, then glide left under 1.45x exit parallax
    const exitMult = 1.45;
    if (s1GroupRef.current) {
      const exitX = -Math.max(0, camX - STATION_ANCHOR_X.station1) * exitMult;
      s1GroupRef.current.position.x = STATION_ANCHOR_X.station1 + exitX;
      s1GroupRef.current.visible = exitX > -8.5;
    }
    if (s2GroupRef.current) {
      const exitX = -Math.max(0, camX - STATION_ANCHOR_X.station2) * exitMult;
      s2GroupRef.current.position.x = STATION_ANCHOR_X.station2 + exitX;
      s2GroupRef.current.visible = exitX > -8.5;
    }
    if (s3GroupRef.current) {
      const exitX = -Math.max(0, camX - STATION_ANCHOR_X.station3) * exitMult;
      s3GroupRef.current.position.x = STATION_ANCHOR_X.station3 + exitX;
      s3GroupRef.current.visible = exitX > -8.5;
    }

    // Station 1 Optimize ring: clockwise sweep with 0.01-progress stagger & overshoot-free 1.5% radial ease-out
    const p = state.progress;
    const preP = unscalePreDuskP(p);
    sectorAssets.forEach((asset, idx) => {
      const settleP = scaleFilmP(0.658 + idx * 0.01);
      const startP = scaleFilmP(0.658 + idx * 0.01 - 0.018);
      const rawT = THREE.MathUtils.clamp(
        (p - startP) / (settleP - startP),
        0,
        1,
      );
      const easeOut = 1 - Math.pow(1 - rawT, 3);
      asset.mat.uniforms.uDrawT.value = easeOut;

      const mesh = s1SegRefs.current[idx];
      if (mesh) {
        mesh.scale.setScalar(0.985 + 0.015 * easeOut);
      }
    });

    // Station 2 Match bars grow sequentially along +X from left origin
    const s2 = THREE.MathUtils.clamp(state.station2Progress, 0, 1);
    s2BarRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const fullW = Math.max(0.18, MATCH_WEIGHTS[idx].weight * 2.55);
      const fillT = THREE.MathUtils.clamp((s2 - idx * 0.14) / 0.45, 0.04, 1);
      const easeOut = 1 - Math.pow(1 - fillT, 3);
      const currW = fullW * easeOut;
      mesh.scale.x = currW;
      mesh.position.x = -1.25 + currW * 0.5;
    });

    // Station 3 Accelerate chips pop in sequence cleanly
    const s3 = THREE.MathUtils.clamp(state.station3Progress, 0, 1);
    s3ChipRefs.current.forEach((grp, idx) => {
      if (!grp) return;
      const chipT = THREE.MathUtils.clamp((s3 - idx * 0.18) / 0.38, 0, 1);
      const easeOut = 1 - Math.pow(1 - chipT, 3);
      grp.scale.setScalar(0.84 + 0.16 * easeOut);
      grp.position.y = grp.userData.baseY - (1 - easeOut) * 0.12;
    });
    if (s3StatusDotRef.current) {
      s3StatusDotRef.current.position.x = THREE.MathUtils.lerp(-1.05, 1.05, s3);
    }

    // Bay 5 architectural Dusk hairlines + floor horizon seam dissolve smoothly into rising light or dark
    const showDuskHallProps =
      preP >= 0.882 &&
      (CTA_THEME === "gold" ? p <= GOLD_PROGRESS.fullFlood : p <= 0.92);
    const duskLineFade =
      THREE.MathUtils.smoothstep(preP, 0.882, 0.887) *
      (CTA_THEME === "gold"
        ? 1 -
          THREE.MathUtils.smoothstep(
            p,
            GOLD_PROGRESS.lowerThird,
            GOLD_PROGRESS.sunrise50,
          )
        : 1 - THREE.MathUtils.smoothstep(p, 0.912, 0.9175));
    if (floorHorizonRef.current) {
      floorHorizonRef.current.visible =
        showDuskHallProps && duskLineFade > 0.005;
      const mat = floorHorizonRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.36 * duskLineFade;
    }
    duskHairlineRefs.current.forEach((m) => {
      if (!m) return;
      m.visible = showDuskHallProps && duskLineFade > 0.005;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.24 * duskLineFade;
    });

    const dusk = computeDuskShaderState(
      state.progress,
      state.duskGoldenProgress,
      state.duskTerminatorProgress,
    );
    if (hallGroupRef.current) {
      hallGroupRef.current.visible = dusk.hallAlpha > 0.005;
    }
    const duskMatList = [
      wallDuskMats.wall,
      wallDuskMats.floor,
      wallDuskMats.ceilAndSide,
    ];
    const needsAlpha = dusk.hallAlpha < 0.999;
    duskMatList.forEach((mat) => {
      if (mat.transparent !== needsAlpha) {
        mat.transparent = needsAlpha;
        mat.depthWrite = !needsAlpha;
        mat.needsUpdate = true;
      }
      mat.uniforms.uDuskMix.value = dusk.duskMix;
      mat.uniforms.uGoldenHour.value = dusk.goldenHour;
      mat.uniforms.uTerminatorY.value = dusk.terminatorY;
      mat.uniforms.uTerminatorActive.value = dusk.terminatorActive;
      mat.uniforms.uBandIntensity.value = dusk.bandIntensity;
      mat.uniforms.uHallAlpha.value = dusk.hallAlpha;
      mat.uniforms.uUpperFalloff.value = dusk.upperFalloff;
      mat.uniforms.uSunrise.value = dusk.sunriseProgress;
      mat.uniforms.uFloodFrontY.value = dusk.floodFrontY;
    });
  });

  const handleLabelSync = () => {
    onTextSync();
  };

  return (
    <group ref={hallGroupRef}>
      {/* Back specimen wall (extended top coverage cleanly avoids sunrise camera ceiling seam) */}
      <mesh position={[27.5, 5.2, HALL_WALL_Z]} material={wallDuskMats.wall}>
        <planeGeometry args={[50, 17.2]} />
      </mesh>
      {/* Floor */}
      <mesh
        position={[27.5, -3.4, -14.2]}
        rotation={[-Math.PI * 0.5, 0, 0]}
        material={wallDuskMats.floor}
      >
        <planeGeometry args={[52, 16]} />
      </mesh>
      {/* Ceiling covers Stations 1..3 + Bay 4 (keeps Bay 5 Dusk vertical wall open for rising arc) */}
      <mesh
        position={[17.5, 4.4, -14.2]}
        rotation={[Math.PI * 0.5, 0, 0]}
        material={wallDuskMats.ceilAndSide}
      >
        <planeGeometry args={[24, 14]} />
      </mesh>
      {/* Left closing hall return wall */}
      <mesh
        position={[5.8, 0.5, -14.2]}
        rotation={[0, Math.PI * 0.5, 0]}
        material={wallDuskMats.ceilAndSide}
      >
        <planeGeometry args={[14, 7.8]} />
      </mesh>
      {/* Right closing hall return wall beyond Dusk exit */}
      <mesh
        position={[47.5, 3.5, -14.2]}
        rotation={[0, -Math.PI * 0.5, 0]}
        material={wallDuskMats.ceilAndSide}
      >
        <planeGeometry args={[16, 13.8]} />
      </mesh>

      {/* Architectural Dusk floor horizon seam + vertical hairlines (Bay 5, zero Stats overlap) */}
      <mesh
        ref={floorHorizonRef}
        position={[33.0, -3.37, HALL_WALL_Z + 0.05]}
        visible={false}
      >
        <planeGeometry args={[28, 0.032]} />
        <meshBasicMaterial
          color="#4a3510"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
      {duskHairlineXs.map((hx, idx) => (
        <mesh
          key={`dusk-hl-${hx}`}
          ref={(el) => {
            duskHairlineRefs.current[idx] = el;
          }}
          position={[hx, 2.2, HALL_WALL_Z + 0.04]}
          visible={false}
        >
          <planeGeometry args={[0.025, 11.2]} />
          <meshBasicMaterial
            color="#4a3510"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Vertical 1 CSS px hairline station dividers (0.85x truck parallax) */}
      {hairlineBaseXs.map((hx, idx) => (
        <mesh
          key={hx}
          ref={(el) => {
            hairlineRefs.current[idx] = el;
          }}
          position={[hx, 0, HALL_WALL_Z + 0.04]}
        >
          <planeGeometry args={[1, 4.4]} />
          <meshBasicMaterial
            color={PALETTE.void}
            transparent
            opacity={0.16}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* STATION 1 SPECIMEN ONLY (DOM holds title + copy): 6-segment clockwise ring */}
      <group
        ref={s1GroupRef}
        position={[STATION_ANCHOR_X.station1, 0, HALL_WALL_Z + 0.08]}
      >
        {sectorAssets.map((asset) => (
          <mesh
            key={asset.idx}
            ref={(el) => {
              s1SegRefs.current[asset.idx] = el;
            }}
            geometry={asset.geo}
            material={asset.mat}
            position={[0, 0.05, 0.01]}
          />
        ))}

        <Text
          font={PLAYFAIR_BOLD_WOFF}
          fontSize={0.32}
          color={PALETTE.void}
          position={[0, 0.11, 0.02]}
          anchorX="center"
          anchorY="middle"
          material-depthWrite={false}
          onSync={handleLabelSync}
        >
          6
        </Text>
        <Text
          font={PLAYFAIR_BOLD_WOFF}
          fontSize={0.11}
          color={PALETTE.hallMutedGold}
          position={[0, -0.17, 0.02]}
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.14}
          material-depthWrite={false}
          onSync={handleLabelSync}
        >
          CATEGORIES
        </Text>
      </group>

      {/* STATION 2 SPECIMEN ONLY: 4 weighted horizontal bars (50/30/15/5) */}
      <group
        ref={s2GroupRef}
        position={[STATION_ANCHOR_X.station2, 0, HALL_WALL_Z + 0.08]}
      >
        {MATCH_WEIGHTS.map((m, idx) => {
          const y = 0.65 - idx * 0.44;
          return (
            <group key={m.key} position={[0, y, 0]}>
              <Text
                font={PLAYFAIR_BOLD_WOFF}
                fontSize={0.115}
                color={PALETTE.void}
                position={[-1.25, 0.16, 0.01]}
                anchorX="left"
                anchorY="middle"
                material-depthWrite={false}
                onSync={handleLabelSync}
              >
                {`${m.label}  ·  ${m.weightPct}%`}
              </Text>
              <mesh position={[0, 0, 0]}>
                <planeGeometry args={[2.5, 0.09]} />
                <meshBasicMaterial
                  color={PALETTE.void}
                  transparent
                  opacity={0.1}
                />
              </mesh>
              <mesh
                ref={(el) => {
                  s2BarRefs.current[idx] = el;
                }}
                position={[0, 0, 0.01]}
              >
                <planeGeometry args={[1, 0.09]} />
                <meshBasicMaterial
                  color={idx === 0 ? PALETTE.mutedGold : PALETTE.void}
                  transparent
                  opacity={idx === 0 ? 1 : 0.72 - idx * 0.14}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* STATION 3 SPECIMEN ONLY: skill chips + red dashed missing skill + status line */}
      <group
        ref={s3GroupRef}
        position={[STATION_ANCHOR_X.station3, 0, HALL_WALL_Z + 0.08]}
      >
        <group
          ref={(el) => {
            s3ChipRefs.current[0] = el;
            if (el) el.userData.baseY = 0.56;
          }}
          position={[-0.78, 0.56, 0]}
        >
          <mesh>
            <planeGeometry args={[1.18, 0.42]} />
            <meshBasicMaterial
              color={PALETTE.void}
              transparent
              opacity={0.07}
            />
          </mesh>
          <Text
            font={PLAYFAIR_BOLD_WOFF}
            fontSize={0.13}
            color={PALETTE.void}
            position={[0, 0, 0.02]}
            anchorX="center"
            anchorY="middle"
            material-depthWrite={false}
            onSync={handleLabelSync}
          >
            TypeScript
          </Text>
        </group>

        <group
          ref={(el) => {
            s3ChipRefs.current[1] = el;
            if (el) el.userData.baseY = 0.56;
          }}
          position={[0.62, 0.56, 0]}
        >
          <mesh>
            <planeGeometry args={[1.22, 0.42]} />
            <meshBasicMaterial
              color={PALETTE.void}
              transparent
              opacity={0.07}
            />
          </mesh>
          <Text
            font={PLAYFAIR_BOLD_WOFF}
            fontSize={0.13}
            color={PALETTE.void}
            position={[0, 0, 0.02]}
            anchorX="center"
            anchorY="middle"
            material-depthWrite={false}
            onSync={handleLabelSync}
          >
            PostgreSQL
          </Text>
        </group>

        <group
          ref={(el) => {
            s3ChipRefs.current[2] = el;
            if (el) el.userData.baseY = -0.02;
          }}
          position={[0, -0.02, 0]}
        >
          <primitive object={dashedLine} />
          <Text
            font={PLAYFAIR_BOLD_WOFF}
            fontSize={0.13}
            color={PALETTE.missingRed}
            position={[0, 0, 0.02]}
            anchorX="center"
            anchorY="middle"
            material-depthWrite={false}
            onSync={handleLabelSync}
          >
            Missing: Docker
          </Text>
        </group>

        <group position={[0, -0.68, 0]}>
          <mesh position={[0, 0, 0]}>
            <planeGeometry args={[2.1, 0.015]} />
            <meshBasicMaterial
              color={PALETTE.void}
              transparent
              opacity={0.22}
            />
          </mesh>
          <mesh ref={s3StatusDotRef} position={[1.05, 0, 0.02]}>
            <circleGeometry args={[0.06, 16]} />
            <meshBasicMaterial color={PALETTE.mutedGold} />
          </mesh>
          {["Saved", "Pending", "Applied"].map((stLabel, idx) => (
            <Text
              key={stLabel}
              font={PLAYFAIR_BOLD_WOFF}
              fontSize={0.115}
              color={idx === 2 ? PALETTE.hallMutedGold : PALETTE.void}
              position={[-1.05 + idx * 1.05, -0.22, 0.01]}
              anchorX="center"
              anchorY="middle"
              material-depthWrite={false}
              onSync={handleLabelSync}
            >
              {stLabel}
            </Text>
          ))}
        </group>
      </group>
    </group>
  );
}
