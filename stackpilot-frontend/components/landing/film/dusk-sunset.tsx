"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { HALL_WALL_Z, PALETTE, type QualityTier } from "./constants";
import { computeDuskShaderState } from "./dusk-metrics";
import type { FilmState } from "./state";

const SHAFT_SPECS = [
  { x: 26.8, z: -15.4, width: 2.35, baseOpacity: 0.18, driftMult: 1.1 },
  { x: 30.8, z: -15.9, width: 2.75, baseOpacity: 0.14, driftMult: 0.85 },
  { x: 34.8, z: -15.2, width: 2.2, baseOpacity: 0.11, driftMult: 1.25 },
] as const;

const FLOOR_SHADOW_XS = [28.4, 30.2, 31.8, 35.2] as const;

function createShaftShaderMaterial(baseOpacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uGold: { value: new THREE.Color(PALETTE.gold) },
      uBaseOpacity: { value: baseOpacity },
      uIntensity: { value: 0 },
      uCropY: { value: 8.5 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uGold;
      uniform float uBaseOpacity;
      uniform float uIntensity;
      uniform float uCropY;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        float horiz = sin(vUv.x * 3.14159265);
        horiz = horiz * horiz;
        float vertBottom = smoothstep(0.0, 0.14, vUv.y);
        float vertTop = 1.0 - smoothstep(0.68, 1.0, vUv.y);
        float termCut = 1.0 - smoothstep(uCropY - 0.65, uCropY + 0.25, vWorldPos.y);
        float alpha = uBaseOpacity * uIntensity * horiz * vertBottom * vertTop * termCut;
        if (alpha <= 0.002) discard;
        gl_FragColor = vec4(uGold, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createFloorShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "rgba(74, 53, 16, 0.58)");
    grad.addColorStop(0.55, "rgba(74, 53, 16, 0.28)");
    grad.addColorStop(1.0, "rgba(74, 53, 16, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHorizonGlowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uGold: { value: new THREE.Color(PALETTE.gold) },
      uWarmDoor: { value: new THREE.Color(PALETTE.warmDoor) },
      uUmber: { value: new THREE.Color("#4a3510") },
      uGlow: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uGold;
      uniform vec3 uWarmDoor;
      uniform vec3 uUmber;
      uniform float uGlow;
      varying vec2 vUv;
      void main() {
        float centerX = 1.0 - smoothstep(0.0, 0.55, abs(vUv.x - 0.5));
        float band = exp(-pow((vUv.y - 0.14) / 0.11, 2.0));
        float rise = (1.0 - smoothstep(0.05, 0.82, vUv.y)) * centerX;
        vec3 col = mix(uUmber, uWarmDoor, smoothstep(0.1, 0.65, rise + band * 0.5));
        col = mix(col, uGold, band * 0.85 * centerX);
        float alpha = (band * 0.9 + rise * 0.55) * uGlow;
        if (alpha <= 0.002) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

interface DuskSunsetProps {
  stateRef: React.RefObject<FilmState>;
  tier: QualityTier;
}

export function DuskSunset({ stateRef, tier }: DuskSunsetProps) {
  const groupRef = useRef<THREE.Group>(null);
  const shaftRefs = useRef<Array<THREE.Mesh | null>>([]);
  const shadowRefs = useRef<Array<THREE.Mesh | null>>([]);
  const shadowMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const silhouetteGroupRef = useRef<THREE.Group>(null);
  const horizonMeshRef = useRef<THREE.Mesh>(null);

  const shaftMats = useMemo(
    () => SHAFT_SPECS.map((s) => createShaftShaderMaterial(s.baseOpacity)),
    [],
  );
  const floorShadowTex = useMemo(() => createFloorShadowTexture(), []);
  const horizonMat = useMemo(() => createHorizonGlowMaterial(), []);

  useEffect(() => {
    return () => {
      shaftMats.forEach((m) => m.dispose());
      floorShadowTex.dispose();
      horizonMat.dispose();
    };
  }, [shaftMats, floorShadowTex, horizonMat]);

  const activeShaftCount = tier === "LOW" ? 1 : tier === "MEDIUM" ? 2 : 3;

  useFrame(() => {
    const state = stateRef.current;
    const grp = groupRef.current;
    if (!grp) return;

    const p = state.progress;
    const showDuskStage = p >= 0.882 && p <= 0.928;
    grp.visible = showDuskStage;
    if (!showDuskStage) return;

    const dusk = computeDuskShaderState(
      p,
      state.duskGoldenProgress,
      state.duskTerminatorProgress,
    );

    // D1 -> D2 shafts: slow lateral drift as a function of progress; shorten from top as terminator descends
    const shaftIn = THREE.MathUtils.smoothstep(p, 0.886, 0.893);
    const shaftOut = 1 - THREE.MathUtils.smoothstep(p, 0.914, 0.922);
    const shaftIntensity = shaftIn * shaftOut;

    SHAFT_SPECS.forEach((spec, idx) => {
      const mesh = shaftRefs.current[idx];
      const mat = shaftMats[idx];
      if (!mesh || !mat) return;
      mesh.visible = idx < activeShaftCount && shaftIntensity > 0.005;
      if (mesh.visible) {
        mesh.position.x =
          spec.x + state.duskGoldenProgress * 1.15 * spec.driftMult;
        mat.uniforms.uIntensity.value = shaftIntensity;
        mat.uniforms.uCropY.value = dusk.shaftCropY;
      }
    });

    // Long soft floor shadows of architectural hairlines + silhouette across Bay 4/5 floor
    const shadowFade =
      THREE.MathUtils.smoothstep(p, 0.886, 0.892) *
      (1 - THREE.MathUtils.smoothstep(p, 0.912, 0.92));
    FLOOR_SHADOW_XS.forEach((baseX, idx) => {
      const mesh = shadowRefs.current[idx];
      const mat = shadowMatRefs.current[idx];
      if (!mesh || !mat) return;
      mesh.visible = shadowFade > 0.005;
      if (mesh.visible) {
        const len = 3.6 + state.duskGoldenProgress * 2.8;
        mesh.scale.y = len;
        mesh.position.x = baseX + len * 0.28;
        mesh.position.z = HALL_WALL_Z + len * 0.42;
        mat.opacity = shadowFade * (idx === 1 ? 0.55 : 0.42);
      }
    });

    // Bay 5 specimen silhouette appears only after Stats Bay 4 text fades so Stats box stays spotless
    if (silhouetteGroupRef.current) {
      silhouetteGroupRef.current.visible = p >= 0.882 && p <= 0.924;
    }

    if (horizonMeshRef.current) {
      horizonMeshRef.current.visible = dusk.collapseGlow > 0.005;
      const hMat = horizonMeshRef.current.material as THREE.ShaderMaterial;
      hMat.uniforms.uGlow.value = dusk.collapseGlow;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {/* Bay 5 Architectural Silhouette (distinct form recognizable until terminator sweeps past floor) */}
      <group
        ref={silhouetteGroupRef}
        position={[30.2, -0.35, HALL_WALL_Z + 0.06]}
        visible={false}
      >
        <mesh>
          <ringGeometry args={[0.72, 0.96, 36]} />
          <meshBasicMaterial color="#4a3510" transparent opacity={0.42} />
        </mesh>
        <mesh position={[0, -1.35, 0]}>
          <planeGeometry args={[2.1, 0.025]} />
          <meshBasicMaterial color="#4a3510" transparent opacity={0.38} />
        </mesh>
      </group>

      {/* Projected Soft Floor Shadows (#5c3f0e, no shadow maps) */}
      {FLOOR_SHADOW_XS.map((bx, idx) => (
        <mesh
          key={`fshadow-${bx}`}
          ref={(el) => {
            shadowRefs.current[idx] = el;
          }}
          position={[bx + 1.1, -3.37, HALL_WALL_Z + 1.8]}
          rotation={[-Math.PI * 0.5, 0, -0.52]}
          renderOrder={1}
        >
          <planeGeometry args={[idx === 1 ? 0.85 : 0.22, 1]} />
          <meshBasicMaterial
            ref={(el) => {
              shadowMatRefs.current[idx] = el;
            }}
            map={floorShadowTex}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* D1 Three Slanted Additive Light Shafts (#f5c842, 0.10-0.18) */}
      {SHAFT_SPECS.map((spec, idx) => (
        <mesh
          key={`shaft-${spec.x}`}
          ref={(el) => {
            shaftRefs.current[idx] = el;
          }}
          position={[spec.x, 0.8, spec.z]}
          rotation={[0, 0, -0.42]}
          material={shaftMats[idx]}
          renderOrder={4}
        >
          <planeGeometry args={[spec.width, 15.5]} />
        </mesh>
      ))}

      {/* Low Collapsing Horizon Ridge Glow (bottom edge only so upper twilight stays dark) */}
      <mesh
        ref={horizonMeshRef}
        position={[37.8, 5.1, HALL_WALL_Z + 0.25]}
        material={horizonMat}
        visible={false}
        renderOrder={2}
      >
        <planeGeometry args={[42, 3.2]} />
      </mesh>
    </group>
  );
}
