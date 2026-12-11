"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  KEYWORD_SPECS,
  PALETTE,
  SHEET_BASE_ROTATION,
  SHEET_CENTER,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  TICK_SPECS,
  TIER_CONFIG,
  type QualityTier,
} from "./constants";
import type { FilmState } from "./state";

export { SHEET_BASE_ROTATION };

const BASE_W = 1024;
const BASE_H = 1400;

function createSampleSheetTexture(
  width: number,
  height: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.save();
    ctx.scale(width / BASE_W, height / BASE_H);

    // Baked matte directional paper gradient keeping brightest zone at true #f5f0e8
    const paperGrad = ctx.createLinearGradient(0, 0, BASE_W, BASE_H);
    paperGrad.addColorStop(0.0, "#f5f0e8");
    paperGrad.addColorStop(0.62, "#f5f0e8");
    paperGrad.addColorStop(1.0, "#ece4d6");
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    // Subtle crisp paper border inset
    ctx.strokeStyle = "rgba(13, 13, 13, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(42, 42, BASE_W - 84, BASE_H - 84);

    // Top document metadata micro-header
    ctx.fillStyle = PALETTE.mutedGold;
    ctx.font = "600 13px monospace";
    ctx.fillText("STACKPILOT  //  SPECIMEN CV-01", 80, 78);
    ctx.textAlign = "right";
    ctx.fillText("ATS PARSE READY", BASE_W - 80, 78);
    ctx.textAlign = "left";

    // Main title ("SAMPLE RESUME")
    ctx.fillStyle = PALETTE.void;
    ctx.font = "900 46px Georgia, serif";
    ctx.fillText("SAMPLE RESUME", 80, 128);

    ctx.fillStyle = PALETTE.mutedGold;
    ctx.font = "600 16px sans-serif";
    ctx.fillText("SENIOR SOFTWARE ENGINEER  •  SAN FRANCISCO / REMOTE", 80, 158);

    // Header rule
    ctx.fillStyle = "rgba(13, 13, 13, 0.24)";
    ctx.fillRect(80, 174, BASE_W - 160, 2);

    // Editorial section headers on a regular vertical grid aligned with word bands
    const sectionRows = [
      { y: 186, label: "01  CORE STACK & RUNTIMES" },
      { y: 400, label: "02  DISTRIBUTED INFRASTRUCTURE" },
      { y: 616, label: "03  APPLICATION ARCHITECTURE" },
      { y: 928, label: "04  SYSTEMS & COST IMPACT" },
    ];
    ctx.font = "700 13px sans-serif";
    sectionRows.forEach((sec) => {
      ctx.fillStyle = "rgba(13, 13, 13, 0.62)";
      ctx.fillText(sec.label, 80, sec.y);
      ctx.fillStyle = "rgba(13, 13, 13, 0.16)";
      ctx.fillRect(80, sec.y + 8, BASE_W - 160, 1.5);
    });

    // Regular grid helper guide hairlines
    ctx.fillStyle = "rgba(13, 13, 13, 0.05)";
    [0.24, 0.5, 0.76].forEach((u) => {
      ctx.fillRect(Math.round(u * BASE_W), 196, 1, BASE_H - 290);
    });

    // Crisp subtle bars on a regular grid for secondary tick origins
    TICK_SPECS.forEach((tick) => {
      const cx = tick.slotU * BASE_W;
      const cy = tick.slotV * BASE_H;
      const barW = tick.widthNorm * BASE_W;
      ctx.fillStyle = "rgba(13, 13, 13, 0.12)";
      ctx.fillRect(cx - barW * 0.5, cy - 2, barW, 4);
    });

    // Crisp slot frames and underlines aligned cleanly to KEYWORD_SPECS origins
    KEYWORD_SPECS.forEach((spec) => {
      const cx = spec.slotU * BASE_W;
      const cy = spec.slotV * BASE_H;
      const slotW = spec.chipWidthNorm * BASE_W;
      const slotH = spec.sizeTier === 0 ? 28 : spec.sizeTier === 1 ? 22 : 18;

      ctx.fillStyle =
        spec.isMetric ? "rgba(138, 106, 0, 0.1)" : "rgba(13, 13, 13, 0.055)";
      ctx.fillRect(cx - slotW * 0.5, cy - slotH * 0.5, slotW, slotH);

      ctx.fillStyle =
        spec.isMetric ? "rgba(138, 106, 0, 0.55)" : "rgba(13, 13, 13, 0.36)";
      ctx.fillRect(cx - slotW * 0.45, cy + slotH * 0.38, slotW * 0.9, 2);

      // Clean gold origin tick dot on left edge of slot
      ctx.fillStyle = PALETTE.mutedGold;
      ctx.fillRect(cx - slotW * 0.5, cy - slotH * 0.5, 3, slotH);
    });

    // Subtle footer rule
    ctx.fillStyle = "rgba(13, 13, 13, 0.18)";
    ctx.fillRect(80, BASE_H - 94, BASE_W - 160, 1.5);
    ctx.fillStyle = "rgba(13, 13, 13, 0.52)";
    ctx.font = "500 13px monospace";
    ctx.fillText(
      "STACKPILOT SAMPLE DOCUMENT  •  PDF RESUME SPECIMEN (UP TO 5MB)",
      80,
      BASE_H - 68,
    );

    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createScanGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, "rgba(245, 200, 66, 0)");
    grad.addColorStop(0.45, "rgba(245, 200, 66, 0.25)");
    grad.addColorStop(0.5, "rgba(255, 242, 194, 0.95)");
    grad.addColorStop(0.55, "rgba(245, 200, 66, 0.25)");
    grad.addColorStop(1.0, "rgba(245, 200, 66, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface SampleSheetProps {
  stateRef: React.RefObject<FilmState>;
  prefersReducedMotion: boolean;
  tier: QualityTier;
}

export function SampleSheet({
  stateRef,
  prefersReducedMotion,
  tier,
}: SampleSheetProps) {
  const gl = useThree((s) => s.gl);
  const groupRef = useRef<THREE.Group>(null);
  const sheetMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const scanRef = useRef<THREE.Mesh>(null);
  const scanMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const [texW, texH] = TIER_CONFIG[tier].sheetTexture;
  const anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());

  const sheetTexture = useMemo(
    () => createSampleSheetTexture(texW, texH, anisotropy),
    [texW, texH, anisotropy],
  );
  const scanTexture = useMemo(() => createScanGlowTexture(), []);

  useEffect(() => {
    return () => {
      sheetTexture.dispose();
      scanTexture.dispose();
    };
  }, [sheetTexture, scanTexture]);

  useFrame(({ clock }) => {
    const state = stateRef.current;
    const group = groupRef.current;
    const sheetMat = sheetMatRef.current;
    const scanMesh = scanRef.current;
    const scanMat = scanMatRef.current;

    if (!group || !sheetMat || !scanMesh || !scanMat) return;

    const visible = state.sheetOpacity > 0.005;
    group.visible = visible;
    if (!visible) return;

    const idleStrength =
      !prefersReducedMotion && state.progress < 0.1
        ? THREE.MathUtils.clamp(1 - state.progress / 0.1, 0, 1)
        : 0;
    const t = clock.elapsedTime;
    const driftY = Math.sin(t * 1.15) * 0.04 * idleStrength;
    const driftRotY = Math.sin(t * 0.8) * 0.025 * idleStrength;

    group.position.set(
      SHEET_CENTER[0],
      SHEET_CENTER[1] + driftY,
      SHEET_CENTER[2],
    );
    group.rotation.set(
      SHEET_BASE_ROTATION[0],
      SHEET_BASE_ROTATION[1] + driftRotY,
      SHEET_BASE_ROTATION[2],
    );

    const needsFade = state.sheetOpacity < 0.995;
    if (sheetMat.transparent !== needsFade) {
      sheetMat.transparent = needsFade;
      sheetMat.needsUpdate = true;
    }
    sheetMat.opacity = state.sheetOpacity;

    const scanActive =
      state.scanProgress > 0.004 &&
      state.scanProgress < 0.996 &&
      state.sheetOpacity > 0.05;
    scanMesh.visible = scanActive;
    if (scanActive) {
      const y = THREE.MathUtils.lerp(
        SHEET_HEIGHT * 0.48,
        -SHEET_HEIGHT * 0.48,
        state.scanProgress,
      );
      scanMesh.position.set(0, y, 0.025);
      const edgeFade =
        Math.sin(state.scanProgress * Math.PI) ** 0.35 * state.sheetOpacity;
      scanMat.opacity = THREE.MathUtils.clamp(edgeFade, 0, 1);
    }
  });

  return (
    <group
      ref={groupRef}
      position={[SHEET_CENTER[0], SHEET_CENTER[1], SHEET_CENTER[2]]}
      rotation={[
        SHEET_BASE_ROTATION[0],
        SHEET_BASE_ROTATION[1],
        SHEET_BASE_ROTATION[2],
      ]}
    >
      <mesh>
        <planeGeometry args={[SHEET_WIDTH, SHEET_HEIGHT]} />
        <meshBasicMaterial
          ref={sheetMatRef}
          map={sheetTexture}
          toneMapped={false}
          transparent={false}
        />
      </mesh>

      <mesh ref={scanRef} visible={false} position={[0, 0, 0.025]}>
        <planeGeometry args={[SHEET_WIDTH * 1.08, 0.3]} />
        <meshBasicMaterial
          ref={scanMatRef}
          map={scanTexture}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
