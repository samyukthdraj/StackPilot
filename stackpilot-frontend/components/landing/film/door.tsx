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
  JOB_WALL_Z,
  PALETTE,
  TIER_CONFIG,
  type QualityTier,
} from "./constants";
import { JOB_WALL_SHEETS } from "./job-wall-data";
import type { FilmState } from "./state";

function drawFittedLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  maxPx: number,
  minPx: number,
  buildFont: (px: number) => string,
): void {
  let size = maxPx;
  ctx.font = buildFont(size);
  while (size > minPx && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = buildFont(size);
  }
  ctx.fillText(text, x, y, maxWidth);
}

const DOOR_THICKNESS = 0.14;
const RAIL_W = 0.085;
const RAIL_D = 0.016;
const LIGHT_LEAK_THRESHOLD_RAD = (0.5 * Math.PI) / 180;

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

    // 4 Required skill chips (matched = gold left bar; missing = dashed #d4533b outline)
    doorSpec.chips.forEach((chip, idx) => {
      const y = 706 + idx * 122;
      if (chip.matched) {
        ctx.fillStyle = "rgba(245, 200, 66, 0.22)";
        ctx.fillRect(84, y, 856, 84);
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(84, y, 10, 84);
        ctx.fillStyle = PALETTE.void;
      } else {
        ctx.fillStyle = "rgba(212, 83, 59, 0.08)";
        ctx.fillRect(84, y, 856, 84);
        ctx.save();
        ctx.strokeStyle = PALETTE.missingRed;
        ctx.lineWidth = 4;
        ctx.setLineDash([16, 10]);
        ctx.strokeRect(86, y + 2, 852, 80);
        ctx.restore();
        ctx.fillStyle = PALETTE.missingRed;
      }

      if (!chip.matched) {
        ctx.save();
        ctx.font = "700 22px monospace";
        ctx.textAlign = "right";
        ctx.fillText("MISSING", 912, y + 51);
        ctx.restore();
      }
      drawFittedLine(
        ctx,
        chip.skill,
        124,
        y + 54,
        chip.matched ? 786 : 640,
        38,
        24,
        (px) => `700 ${px}px Georgia, serif`,
      );
    });

    // Three explicit role requirement lines (replaces grey filler bars)
    doorSpec.lines.forEach((reqLine, idx) => {
      const y = 1246 + idx * 108;
      ctx.fillStyle = "rgba(13, 13, 13, 0.35)";
      ctx.beginPath();
      ctx.arc(96, y - 10, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(13, 13, 13, 0.86)";
      drawFittedLine(
        ctx,
        reqLine,
        122,
        y,
        812,
        32,
        22,
        (px) => `500 ${px}px sans-serif`,
      );
    });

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

function createFloorWedgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "rgba(233, 184, 74, 0.86)");
    grad.addColorStop(0.45, "rgba(233, 184, 74, 0.34)");
    grad.addColorStop(1.0, "rgba(233, 184, 74, 0.0)");

    // Trapezoidal wedge spilling from the right jamb opening forward onto void floor
    ctx.beginPath();
    ctx.moveTo(116, 0);
    ctx.lineTo(244, 0);
    ctx.lineTo(256, 256);
    ctx.lineTo(12, 256);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createLeafShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 64, 16, 128, 64, 124);
    grad.addColorStop(0.0, "rgba(13, 13, 13, 0.52)");
    grad.addColorStop(0.65, "rgba(13, 13, 13, 0.2)");
    grad.addColorStop(1.0, "rgba(13, 13, 13, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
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
  const gapStripMeshRef = useRef<THREE.Mesh>(null);
  const gapStripMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const floorWedgeMeshRef = useRef<THREE.Mesh>(null);
  const floorWedgeMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const leafShadowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const tickMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const wallVoidRef = useRef<THREE.Mesh>(null);
  const wallCreamRef = useRef<THREE.Mesh>(null);
  const hallDirLightRef = useRef<THREE.DirectionalLight>(null);
  const doorAmbientRef = useRef<THREE.AmbientLight>(null);

  const [texW, texH] = TIER_CONFIG[tier].doorTexture;
  const anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());

  const doorTexture = useMemo(
    () => createDoorFrontTexture(texW, texH, anisotropy),
    [texW, texH, anisotropy],
  );
  const wallGeometry = useMemo(() => createWallApertureGeometry(), []);
  const washTexture = useMemo(() => createThresholdWashTexture(), []);
  const floorWedgeTexture = useMemo(() => createFloorWedgeTexture(), []);
  const leafShadowTexture = useMemo(() => createLeafShadowTexture(), []);

  const hallLightTarget = useMemo(() => {
    const obj = new THREE.Object3D();
    obj.position.set(DOOR_HINGE_X + 0.55, -0.1, JOB_DOOR_Z - 0.35);
    return obj;
  }, []);

  useEffect(() => {
    return () => {
      doorTexture.dispose();
      wallGeometry.dispose();
      washTexture.dispose();
      floorWedgeTexture.dispose();
      leafShadowTexture.dispose();
    };
  }, [
    doorTexture,
    wallGeometry,
    washTexture,
    floorWedgeTexture,
    leafShadowTexture,
  ]);

  useFrame(() => {
    const state = stateRef.current;
    const pivot = doorPivotRef.current;
    const washMat = washMatRef.current;
    const edgeGlowMat = edgeGlowMatRef.current;
    if (!pivot || !washMat || !edgeGlowMat) return;

    // Swings +1.75 rad on left hinge (+Y rotation -> moves right edge into -Z Hall, AWAY from camera)
    pivot.rotation.y = state.doorAngle;

    const rimOpacity = THREE.MathUtils.clamp(state.jobReadProgress * 1.2, 0, 1);
    edgeGlowMat.opacity = rimOpacity;

    const tickOpacity = THREE.MathUtils.clamp(state.stackDockProgress, 0, 1);
    tickMatRefs.current.forEach((mat) => {
      if (mat) mat.opacity = tickOpacity;
    });

    // Flat unlit threshold wash peaks around aperture crossing then settles cleanly
    const washFactor =
      THREE.MathUtils.clamp((state.doorAngle - 0.08) / 1.35, 0, 1) *
      (1 - THREE.MathUtils.clamp((state.bgWarmth - 0.65) / 0.35, 0, 1));
    washMat.opacity = washFactor * 0.85;

    // Warm vertical gap strip (#e9b84a) & void floor light wedge engage strictly past 0.5 degrees
    const pastLeakThreshold = state.doorAngle > LIGHT_LEAK_THRESHOLD_RAD;
    const beforeCreamSettle = state.progress < 0.655;
    const voidFade =
      1 - THREE.MathUtils.clamp((state.bgWarmth - 0.55) / 0.38, 0, 1);
    const sinAngle = Math.sin(Math.min(Math.PI * 0.5, state.doorAngle));

    if (gapStripMeshRef.current && gapStripMatRef.current) {
      const showGap = pastLeakThreshold && beforeCreamSettle;
      gapStripMeshRef.current.visible = showGap;
      if (showGap) {
        const leakW = 0.028 + THREE.MathUtils.clamp(state.doorAngle * 0.42, 0, 0.58);
        gapStripMeshRef.current.scale.x = leakW;
        gapStripMeshRef.current.position.x =
          DOOR_HINGE_X + DOOR_WIDTH - leakW * 0.45;
        gapStripMatRef.current.opacity =
          THREE.MathUtils.clamp((state.doorAngle - LIGHT_LEAK_THRESHOLD_RAD) * 4.5, 0.18, 0.92) *
          voidFade;
      }
    }

    if (floorWedgeMeshRef.current && floorWedgeMatRef.current) {
      const showWedge = pastLeakThreshold && beforeCreamSettle;
      floorWedgeMeshRef.current.visible = showWedge;
      if (showWedge) {
        const reach = 0.35 + sinAngle * 4.15;
        floorWedgeMeshRef.current.scale.set(1, reach, 1);
        floorWedgeMeshRef.current.position.z = JOB_WALL_Z + reach * 0.5;
        floorWedgeMatRef.current.opacity = sinAngle * 0.78 * voidFade;
      }
    }

    if (leafShadowMatRef.current) {
      leafShadowMatRef.current.opacity =
        THREE.MathUtils.clamp(state.progress / 0.35, 0, 1) * 0.55 * voidFade;
    }

    // Wall visibility (keep cream side unflipped without x-reflection so aperture never clips!)
    if (wallVoidRef.current) {
      wallVoidRef.current.visible = state.progress < 0.65;
    }
    if (wallCreamRef.current) {
      wallCreamRef.current.visible = state.progress < 0.72;
    }

    // Scoped lighting for Door/Frame/Sill only (Zero impact on WeightedColumns <0.50 or CreamHall)
    const doorLightGate =
      THREE.MathUtils.smoothstep(state.progress, 0.48, 0.53) *
      (1 - THREE.MathUtils.smoothstep(state.progress, 0.67, 0.72));
    if (doorAmbientRef.current) {
      doorAmbientRef.current.intensity = 0.24 * doorLightGate;
    }
    if (hallDirLightRef.current) {
      const openRamp = THREE.MathUtils.smoothstep(
        state.doorAngle,
        LIGHT_LEAK_THRESHOLD_RAD,
        0.55,
      );
      hallDirLightRef.current.intensity =
        (0.25 + 1.85 * openRamp) * doorLightGate;
    }
  });

  const leafW = DOOR_WIDTH - 0.012;
  const leafH = DOOR_HEIGHT - 0.012;
  const insetW = leafW - RAIL_W * 2;
  const insetH = leafH - RAIL_W * 2;
  const knobY = -DOOR_HEIGHT * 0.5 + 1.0;

  return (
    <group>
      {/* Door-scoped Hall directional + low ambient lighting (Hall meshes use unlit MeshBasicMaterial) */}
      <primitive object={hallLightTarget} />
      <ambientLight ref={doorAmbientRef} intensity={0} color={PALETTE.cream} />
      <directionalLight
        ref={hallDirLightRef}
        position={[JOB_WALL_CENTER_X - 1.6, 1.4, JOB_WALL_Z - 5.2]}
        target={hallLightTarget}
        intensity={0}
        color={PALETTE.highlight}
      />

      {/* Dividing wall with real rectangular cutout [10.7..13.3] facing BOTH sides without mirroring */}
      <mesh
        ref={wallVoidRef}
        geometry={wallGeometry}
        position={[0, 0, JOB_WALL_Z]}
      >
        <meshBasicMaterial
          color={PALETTE.void}
          side={THREE.FrontSide}
          toneMapped={false}
        />
      </mesh>
      <mesh
        ref={wallCreamRef}
        geometry={wallGeometry}
        position={[0, 0, JOB_WALL_Z - 0.04]}
      >
        <meshBasicMaterial color={PALETTE.cream} side={THREE.BackSide} />
      </mesh>

      {/* Architectural Doorway Frame (jambs + lintel depth 0.12) & Gold Trim (#8a6a00) */}
      <group>
        {/* Left Jamb */}
        <mesh position={[DOOR_HINGE_X - 0.055, 0, JOB_WALL_Z]}>
          <boxGeometry args={[0.11, DOOR_HEIGHT + 0.14, 0.12]} />
          <meshStandardMaterial color="#1d1914" roughness={0.62} metalness={0.22} />
        </mesh>
        {/* Left Gold Trim */}
        <mesh position={[DOOR_HINGE_X - 0.014, 0, JOB_WALL_Z]}>
          <boxGeometry args={[0.028, DOOR_HEIGHT + 0.02, 0.132]} />
          <meshStandardMaterial
            color={PALETTE.mutedGold}
            roughness={0.35}
            metalness={0.5}
          />
        </mesh>

        {/* Right Jamb */}
        <mesh position={[DOOR_HINGE_X + DOOR_WIDTH + 0.055, 0, JOB_WALL_Z]}>
          <boxGeometry args={[0.11, DOOR_HEIGHT + 0.14, 0.12]} />
          <meshStandardMaterial color="#1d1914" roughness={0.62} metalness={0.22} />
        </mesh>
        {/* Right Gold Trim */}
        <mesh position={[DOOR_HINGE_X + DOOR_WIDTH + 0.014, 0, JOB_WALL_Z]}>
          <boxGeometry args={[0.028, DOOR_HEIGHT + 0.02, 0.132]} />
          <meshStandardMaterial
            color={PALETTE.mutedGold}
            roughness={0.35}
            metalness={0.5}
          />
        </mesh>

        {/* Lintel */}
        <mesh position={[JOB_WALL_CENTER_X, DOOR_HEIGHT * 0.5 + 0.06, JOB_WALL_Z]}>
          <boxGeometry args={[DOOR_WIDTH + 0.22, 0.12, 0.12]} />
          <meshStandardMaterial color="#1d1914" roughness={0.62} metalness={0.22} />
        </mesh>
        {/* Lintel Gold Trim */}
        <mesh position={[JOB_WALL_CENTER_X, DOOR_HEIGHT * 0.5 + 0.014, JOB_WALL_Z]}>
          <boxGeometry args={[DOOR_WIDTH + 0.056, 0.028, 0.132]} />
          <meshStandardMaterial
            color={PALETTE.mutedGold}
            roughness={0.35}
            metalness={0.5}
          />
        </mesh>

        {/* Threshold Sill + Gold Nosing */}
        <mesh
          position={[
            JOB_WALL_CENTER_X,
            -DOOR_HEIGHT * 0.5 - 0.035,
            JOB_WALL_Z + 0.02,
          ]}
        >
          <boxGeometry args={[DOOR_WIDTH + 0.28, 0.07, 0.22]} />
          <meshStandardMaterial color="#252017" roughness={0.48} metalness={0.28} />
        </mesh>
        <mesh
          position={[
            JOB_WALL_CENTER_X,
            -DOOR_HEIGHT * 0.5 - 0.012,
            JOB_WALL_Z + 0.02,
          ]}
        >
          <boxGeometry args={[DOOR_WIDTH + 0.28, 0.022, 0.23]} />
          <meshStandardMaterial
            color={PALETTE.mutedGold}
            roughness={0.32}
            metalness={0.58}
          />
        </mesh>
      </group>

      {/* Warm Vertical Gap Light Leak (#e9b84a, engages > 0.5 deg) */}
      <mesh
        ref={gapStripMeshRef}
        position={[DOOR_HINGE_X + DOOR_WIDTH - 0.02, 0, JOB_WALL_Z - 0.015]}
        visible={false}
        renderOrder={2}
      >
        <planeGeometry args={[1, DOOR_HEIGHT - 0.02]} />
        <meshBasicMaterial
          ref={gapStripMatRef}
          color={PALETTE.warmDoor}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Warm Void Floor Light Wedge (#e9b84a, grows with sin(angle)) */}
      <mesh
        ref={floorWedgeMeshRef}
        position={[JOB_WALL_CENTER_X, -DOOR_HEIGHT * 0.5 + 0.005, JOB_WALL_Z]}
        rotation={[-Math.PI * 0.5, 0, 0]}
        visible={false}
        renderOrder={1}
      >
        <planeGeometry args={[DOOR_WIDTH * 1.16, 1]} />
        <meshBasicMaterial
          ref={floorWedgeMatRef}
          map={floorWedgeTexture}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
        />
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

      {/* Hinged Solid 0.14-Thick Door Leaf (pivot strictly at DOOR_HINGE_X = 10.7) */}
      <group ref={doorPivotRef} position={[DOOR_HINGE_X, 0, JOB_DOOR_Z]}>
        {/* Core 0.14 Slab with real edge faces */}
        <mesh position={[DOOR_WIDTH * 0.5, 0, DOOR_THICKNESS * 0.5]} renderOrder={3}>
          <boxGeometry args={[leafW, leafH, DOOR_THICKNESS]} />
          <meshStandardMaterial
            color="#e7dfc9"
            roughness={0.56}
            metalness={0.08}
          />
        </mesh>

        {/* Full Non-Clipped Front Job Sheet inset cleanly inside raised border */}
        <mesh position={[DOOR_WIDTH * 0.5, 0, DOOR_THICKNESS + 0.004]} renderOrder={4}>
          <planeGeometry args={[insetW, insetH]} />
          <meshStandardMaterial
            map={doorTexture}
            roughness={0.78}
            metalness={0.02}
          />
        </mesh>

        {/* Front Raised Border Rails */}
        {[
          { p: [DOOR_WIDTH * 0.5, leafH * 0.5 - RAIL_W * 0.5, DOOR_THICKNESS + RAIL_D * 0.5] as const, s: [leafW, RAIL_W, RAIL_D] as const },
          { p: [DOOR_WIDTH * 0.5, -leafH * 0.5 + RAIL_W * 0.5, DOOR_THICKNESS + RAIL_D * 0.5] as const, s: [leafW, RAIL_W, RAIL_D] as const },
          { p: [0.006 + RAIL_W * 0.5, 0, DOOR_THICKNESS + RAIL_D * 0.5] as const, s: [RAIL_W, insetH, RAIL_D] as const },
          { p: [DOOR_WIDTH - 0.006 - RAIL_W * 0.5, 0, DOOR_THICKNESS + RAIL_D * 0.5] as const, s: [RAIL_W, insetH, RAIL_D] as const },
        ].map((rail, i) => (
          <mesh key={`f-rail-${i}`} position={rail.p} renderOrder={4}>
            <boxGeometry args={rail.s} />
            <meshStandardMaterial color="#f0eadb" roughness={0.62} metalness={0.05} />
          </mesh>
        ))}

        {/* Matching Cream Back Panel (visible when open) */}
        <mesh
          position={[DOOR_WIDTH * 0.5, 0, -0.004]}
          rotation={[0, Math.PI, 0]}
          renderOrder={3}
        >
          <planeGeometry args={[insetW, insetH]} />
          <meshStandardMaterial
            color={PALETTE.cream}
            roughness={0.8}
            metalness={0.02}
          />
        </mesh>

        {/* Back Raised Border Rails */}
        {[
          { p: [DOOR_WIDTH * 0.5, leafH * 0.5 - RAIL_W * 0.5, -RAIL_D * 0.5] as const, s: [leafW, RAIL_W, RAIL_D] as const },
          { p: [DOOR_WIDTH * 0.5, -leafH * 0.5 + RAIL_W * 0.5, -RAIL_D * 0.5] as const, s: [leafW, RAIL_W, RAIL_D] as const },
          { p: [0.006 + RAIL_W * 0.5, 0, -RAIL_D * 0.5] as const, s: [RAIL_W, insetH, RAIL_D] as const },
          { p: [DOOR_WIDTH - 0.006 - RAIL_W * 0.5, 0, -RAIL_D * 0.5] as const, s: [RAIL_W, insetH, RAIL_D] as const },
        ].map((rail, i) => (
          <mesh key={`b-rail-${i}`} position={rail.p} renderOrder={3}>
            <boxGeometry args={rail.s} />
            <meshStandardMaterial color="#efe9da" roughness={0.62} metalness={0.05} />
          </mesh>
        ))}

        {/* Two Gold Hinge Pins on Left Edge */}
        {[DOOR_HEIGHT * 0.28, -DOOR_HEIGHT * 0.28].map((hy, idx) => (
          <group key={`hinge-${idx}`} position={[0.008, hy, 0.008]}>
            <mesh renderOrder={5}>
              <cylinderGeometry args={[0.028, 0.028, 0.19, 12]} />
              <meshStandardMaterial
                color={PALETTE.mutedGold}
                roughness={0.28}
                metalness={0.76}
              />
            </mesh>
            <mesh position={[0, 0.105, 0]} renderOrder={5}>
              <sphereGeometry args={[0.032, 10, 10]} />
              <meshStandardMaterial
                color={PALETTE.gold}
                roughness={0.25}
                metalness={0.78}
              />
            </mesh>
          </group>
        ))}

        {/* Gold Knob Set on Right Edge (~1.0u above threshold sill) */}
        <group position={[DOOR_WIDTH - 0.16, knobY, 0]}>
          {/* Front Escutcheon + Knob */}
          <mesh
            position={[0, 0, DOOR_THICKNESS + 0.02]}
            rotation={[Math.PI * 0.5, 0, 0]}
            renderOrder={5}
          >
            <cylinderGeometry args={[0.065, 0.068, 0.016, 16]} />
            <meshStandardMaterial
              color={PALETTE.mutedGold}
              roughness={0.26}
              metalness={0.78}
            />
          </mesh>
          <mesh
            position={[0, 0, DOOR_THICKNESS + 0.048]}
            rotation={[Math.PI * 0.5, 0, 0]}
            renderOrder={5}
          >
            <cylinderGeometry args={[0.022, 0.026, 0.05, 12]} />
            <meshStandardMaterial
              color={PALETTE.mutedGold}
              roughness={0.26}
              metalness={0.78}
            />
          </mesh>
          <mesh position={[0, 0, DOOR_THICKNESS + 0.088]} renderOrder={5}>
            <sphereGeometry args={[0.052, 16, 16]} />
            <meshStandardMaterial
              color={PALETTE.gold}
              roughness={0.22}
              metalness={0.82}
            />
          </mesh>

          {/* Back Escutcheon + Knob (seen when swung open) */}
          <mesh
            position={[0, 0, -0.02]}
            rotation={[Math.PI * 0.5, 0, 0]}
            renderOrder={5}
          >
            <cylinderGeometry args={[0.065, 0.068, 0.016, 16]} />
            <meshStandardMaterial
              color={PALETTE.mutedGold}
              roughness={0.26}
              metalness={0.78}
            />
          </mesh>
          <mesh position={[0, 0, -0.072]} renderOrder={5}>
            <sphereGeometry args={[0.05, 16, 16]} />
            <meshStandardMaterial
              color={PALETTE.gold}
              roughness={0.22}
              metalness={0.82}
            />
          </mesh>
        </group>

        {/* Lit Gold Right/Perimeter Rim Highlight */}
        <mesh position={[DOOR_WIDTH - 0.016, 0, DOOR_THICKNESS + 0.016]} renderOrder={5}>
          <boxGeometry args={[0.036, leafH, 0.024]} />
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
              position={[0.095 + tickW * 0.5, tickY, DOOR_THICKNESS + 0.024]}
              renderOrder={6}
            >
              <boxGeometry args={[tickW, 0.045, 0.022]} />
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

        {/* Soft Floor Contact Shadow Rotating With Leaf */}
        <mesh
          position={[DOOR_WIDTH * 0.5, -DOOR_HEIGHT * 0.5 + 0.008, DOOR_THICKNESS * 0.5]}
          rotation={[-Math.PI * 0.5, 0, 0]}
          renderOrder={2}
        >
          <planeGeometry args={[DOOR_WIDTH * 1.06, 0.85]} />
          <meshBasicMaterial
            ref={leafShadowMatRef}
            map={leafShadowTexture}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}
