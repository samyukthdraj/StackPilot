"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  ATS_CATEGORIES,
  DOOR_HEIGHT,
  DOOR_HINGE_X,
  DOOR_WIDTH,
  JOB_DOOR_Z,
  JOB_WALL_CENTER_X,
  JOB_WALL_SHEETS,
  JOB_WALL_Z,
  PALETTE,
  TIER_CONFIG,
  type QualityTier,
} from "./constants";
import type { FilmState } from "./state";

function createDoorFrontTexture(
  texW: number,
  texH: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const doorSpec = JOB_WALL_SHEETS.find((s) => s.isDoor)!;
  const canvas = document.createElement("canvas");
  canvas.width = texW;
  canvas.height = texH;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.save();
    ctx.scale(texW / 1024, texH / 1792);

    ctx.fillStyle = PALETTE.cream;
    ctx.fillRect(0, 0, 1024, 1792);

    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, 984, 1752);

    ctx.strokeStyle = "rgba(13, 13, 13, 0.2)";
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, 928, 1696);

    ctx.fillStyle = PALETTE.mutedGold;
    ctx.font = "700 24px monospace";
    ctx.fillText(doorSpec.roleTag, 84, 132);

    ctx.fillStyle = PALETTE.void;
    ctx.font = "900 66px Georgia, serif";
    ctx.fillText("Senior Platform", 84, 240);
    ctx.fillText("Engineer", 84, 316);

    ctx.fillStyle = "rgba(13, 13, 13, 0.22)";
    ctx.fillRect(84, 356, 856, 3);

    // Big Match % readout
    ctx.fillStyle = PALETTE.void;
    ctx.font = "900 164px Georgia, serif";
    ctx.fillText(`${doorSpec.matchPct}%`, 84, 560);

    ctx.fillStyle = PALETTE.mutedGold;
    ctx.font = "700 26px monospace";
    ctx.fillText("EXAMPLE FIT SCORE  •  EXPERIENCE / SKILLS / KEYWORDS", 84, 616);

    // Matched signal badges
    doorSpec.highlights.forEach((skill, idx) => {
      const y = 706 + idx * 122;
      ctx.fillStyle = "rgba(245, 200, 66, 0.22)";
      ctx.fillRect(84, y, 856, 84);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(84, y, 10, 84);
      ctx.fillStyle = PALETTE.void;
      ctx.font = "700 38px Georgia, serif";
      ctx.fillText(skill, 124, y + 54);
    });

    // Subtle body bars
    for (let i = 0; i < 6; i++) {
      const y = 1260 + i * 54;
      ctx.fillStyle = "rgba(13, 13, 13, 0.14)";
      ctx.fillRect(84, y, i % 2 === 0 ? 820 : 620, 12);
    }

    ctx.fillStyle = PALETTE.mutedGold;
    ctx.font = "600 22px monospace";
    ctx.fillText("STACKPILOT JOB WALL  //  OPEN BEST MATCH", 84, 1690);

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createWallApertureGeometry(): THREE.ShapeGeometry {
  // Wall covers [-20..44] x [-10..10] centered around JOB_WALL_CENTER_X (12.0)
  const outer = new THREE.Shape();
  const left = -24;
  const right = 44;
  const bot = -10;
  const top = 10;
  outer.moveTo(left, bot);
  outer.lineTo(right, bot);
  outer.lineTo(right, top);
  outer.lineTo(left, top);
  outer.closePath();

  const hole = new THREE.Path();
  const hL = DOOR_HINGE_X;
  const hR = DOOR_HINGE_X + DOOR_WIDTH;
  const hB = -DOOR_HEIGHT * 0.5;
  const hT = DOOR_HEIGHT * 0.5;
  hole.moveTo(hL, hB);
  hole.lineTo(hR, hB);
  hole.lineTo(hR, hT);
  hole.lineTo(hL, hT);
  hole.closePath();
  outer.holes.push(hole);

  return new THREE.ShapeGeometry(outer);
}

function createThresholdWashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 128);
    grad.addColorStop(0.0, "rgba(245, 240, 232, 0.92)");
    grad.addColorStop(0.55, "rgba(233, 184, 74, 0.42)");
    grad.addColorStop(1.0, "rgba(233, 184, 74, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface DoorPortalProps {
  stateRef: React.RefObject<FilmState>;
  tier: QualityTier;
}

export function DoorPortal({ stateRef, tier }: DoorPortalProps) {
  const gl = useThree((s) => s.gl);
  const doorPivotRef = useRef<THREE.Group>(null);
  const washMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const edgeGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const tickMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const wallVoidRef = useRef<THREE.Mesh>(null);

  const [texW, texH] = TIER_CONFIG[tier].doorTexture;
  const anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());

  const doorTexture = useMemo(
    () => createDoorFrontTexture(texW, texH, anisotropy),
    [texW, texH, anisotropy],
  );
  const wallGeometry = useMemo(() => createWallApertureGeometry(), []);
  const washTexture = useMemo(() => createThresholdWashTexture(), []);

  useEffect(() => {
    return () => {
      doorTexture.dispose();
      wallGeometry.dispose();
      washTexture.dispose();
    };
  }, [doorTexture, wallGeometry, washTexture]);

  useFrame(() => {
    const state = stateRef.current;
    const pivot = doorPivotRef.current;
    const washMat = washMatRef.current;
    const edgeGlowMat = edgeGlowMatRef.current;
    if (!pivot || !washMat || !edgeGlowMat) return;

    // Swings +1.75 rad on left hinge (+Y rotation -> moves free right edge into -Z Hall, AWAY from camera)
    pivot.rotation.y = state.doorAngle;

    const rimOpacity = THREE.MathUtils.clamp(state.jobReadProgress * 1.2, 0, 1);
    edgeGlowMat.opacity = rimOpacity;

    const tickOpacity = THREE.MathUtils.clamp(state.stackDockProgress, 0, 1);
    tickMatRefs.current.forEach((mat) => {
      if (mat) mat.opacity = tickOpacity;
    });

    // Flat unlit threshold wash peaks around aperture crossing then settles clean
    const washFactor =
      THREE.MathUtils.clamp((state.doorAngle - 0.1) / 1.4, 0, 1) *
      (1 - THREE.MathUtils.clamp((state.bgWarmth - 0.65) / 0.35, 0, 1));
    washMat.opacity = washFactor * 0.85;

    if (wallVoidRef.current) {
      wallVoidRef.current.visible = state.progress < 0.65;
    }
  });

  return (
    <group>
      {/* Dividing wall with real rectangular door cutout (void face dark, hall face exact #f5f0e8) */}
      <mesh ref={wallVoidRef} geometry={wallGeometry} position={[0, 0, JOB_WALL_Z]}>
        <meshBasicMaterial color={PALETTE.void} toneMapped={false} />
      </mesh>
      <mesh
        geometry={wallGeometry}
        position={[0, 0, JOB_WALL_Z - 0.04]}
        rotation={[0, Math.PI, 0]}
      >
        <meshBasicMaterial color={PALETTE.cream} side={THREE.DoubleSide} />
      </mesh>

      {/* Subtle gold architectural frame around door aperture */}
      <mesh position={[JOB_WALL_CENTER_X, DOOR_HEIGHT * 0.5 + 0.015, JOB_DOOR_Z]}>
        <boxGeometry args={[DOOR_WIDTH + 0.04, 0.03, 0.06]} />
        <meshBasicMaterial color={PALETTE.gold} />
      </mesh>
      <mesh position={[JOB_WALL_CENTER_X, -DOOR_HEIGHT * 0.5 - 0.015, JOB_DOOR_Z]}>
        <boxGeometry args={[DOOR_WIDTH + 0.04, 0.03, 0.06]} />
        <meshBasicMaterial color={PALETTE.gold} />
      </mesh>

      {/* Flat unlit threshold wash plane */}
      <mesh
        position={[JOB_WALL_CENTER_X, 0, JOB_WALL_Z - 0.25]}
        renderOrder={1}
      >
        <planeGeometry args={[DOOR_WIDTH * 1.9, DOOR_HEIGHT * 1.5]} />
        <meshBasicMaterial
          ref={washMatRef}
          map={washTexture}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Hinged Door Leaf (left edge strictly at DOOR_HINGE_X = 10.7, extends +DOOR_WIDTH) */}
      <group ref={doorPivotRef} position={[DOOR_HINGE_X, 0, JOB_DOOR_Z]}>
        {/* Front matched job sheet */}
        <mesh position={[DOOR_WIDTH * 0.5, 0, 0.01]} renderOrder={3}>
          <planeGeometry args={[DOOR_WIDTH, DOOR_HEIGHT]} />
          <meshBasicMaterial map={doorTexture} toneMapped={false} />
        </mesh>

        {/* Cream hall back face of door */}
        <mesh
          position={[DOOR_WIDTH * 0.5, 0, -0.01]}
          rotation={[0, Math.PI, 0]}
          renderOrder={3}
        >
          <planeGeometry args={[DOOR_WIDTH, DOOR_HEIGHT]} />
          <meshBasicMaterial color={PALETTE.cream} />
        </mesh>

        {/* Lit gold right/perimeter rim */}
        <mesh position={[DOOR_WIDTH - 0.025, 0, 0.02]} renderOrder={4}>
          <boxGeometry args={[0.05, DOOR_HEIGHT, 0.04]} />
          <meshBasicMaterial
            ref={edgeGlowMatRef}
            color={PALETTE.gold}
            transparent
            opacity={0}
            toneMapped={false}
          />
        </mesh>

        {/* 6 Docked Gold Ticks (stack finishes docking here by p = 0.54) */}
        {ATS_CATEGORIES.map((cat, idx) => {
          const tickY = -0.8 + idx * 0.32;
          const tickW = 0.08 + cat.weight * 0.34;
          return (
            <mesh
              key={cat.key}
              position={[0.06 + tickW * 0.5, tickY, 0.025]}
              renderOrder={5}
            >
              <boxGeometry args={[tickW, 0.045, 0.03]} />
              <meshBasicMaterial
                ref={(el) => {
                  tickMatRefs.current[idx] = el;
                }}
                color={idx === 0 ? PALETTE.highlight : PALETTE.gold}
                transparent
                opacity={0}
                toneMapped={false}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}
