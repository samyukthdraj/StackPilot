"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import {
  KEYWORD_SPECS,
  PALETTE,
  SHEET_CENTER,
  SHEET_HEIGHT,
  SHEET_WIDTH,
} from "./constants";
import type { FilmState } from "./state";

export const SHEET_BASE_ROTATION: readonly [number, number, number] = [
  -0.04, -0.2, 0.015,
];

function createSampleSheetTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 1400;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Matte cream paper base
    ctx.fillStyle = PALETTE.cream;
    ctx.fillRect(0, 0, width, height);

    // Subtle paper grain specks (deterministic checker/hash pattern)
    ctx.fillStyle = "rgba(13, 13, 13, 0.025)";
    for (let y = 0; y < height; y += 6) {
      for (let x = (y % 12 === 0 ? 0 : 3); x < width; x += 9) {
        if (((x * 31 + y * 17) & 7) === 0) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }

    // Resume header ("SAMPLE RESUME")
    ctx.fillStyle = PALETTE.void;
    ctx.font = "700 44px Georgia, serif";
    ctx.fillText("SAMPLE RESUME", 88, 134);

    ctx.fillStyle = PALETTE.mutedGold;
    ctx.font = "600 18px sans-serif";
    ctx.fillText("SENIOR SOFTWARE ENGINEER  •  SAN FRANCISCO / REMOTE", 88, 174);

    // Header rule
    ctx.fillStyle = "rgba(13, 13, 13, 0.22)";
    ctx.fillRect(88, 206, width - 176, 2);

    // Subtle section rules matching keyword rows
    const sectionRows = [
      { y: 292, label: "CORE STACK" },
      { y: 520, label: "EXPERIENCE IMPACT" },
      { y: 745, label: "ARCHITECTURE & PROJECTS" },
      { y: 970, label: "SYSTEMS & DELIVERY" },
    ];
    ctx.font = "700 15px sans-serif";
    sectionRows.forEach((sec) => {
      ctx.fillStyle = "rgba(13, 13, 13, 0.48)";
      ctx.fillText(sec.label, 88, sec.y);
      ctx.fillStyle = "rgba(13, 13, 13, 0.14)";
      ctx.fillRect(88, sec.y + 12, width - 176, 1.5);
    });

    // Exact keyword origin slots matching KEYWORD_SPECS (slotU, slotV)
    KEYWORD_SPECS.forEach((spec) => {
      const cx = spec.slotU * width;
      const cy = spec.slotV * height;
      const slotW = spec.chipWidthNorm * width;
      const slotH = 22;

      ctx.fillStyle = "rgba(13, 13, 13, 0.06)";
      ctx.fillRect(cx - slotW * 0.5, cy - slotH * 0.5, slotW, slotH);

      ctx.fillStyle = "rgba(13, 13, 13, 0.34)";
      ctx.fillRect(cx - slotW * 0.44, cy + slotH * 0.34, slotW * 0.88, 2);
    });

    // Subtle page footer rule
    ctx.fillStyle = "rgba(13, 13, 13, 0.16)";
    ctx.fillRect(88, height - 110, width - 176, 1.5);
    ctx.fillStyle = "rgba(13, 13, 13, 0.45)";
    ctx.font = "500 14px monospace";
    ctx.fillText("STACKPILOT SAMPLE DOCUMENT — PDF / 5MB MAX", 88, height - 78);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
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
    grad.addColorStop(0.5, "rgba(255, 242, 194, 0.92)");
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
}

export function SampleSheet({
  stateRef,
  prefersReducedMotion,
}: SampleSheetProps) {
  const groupRef = useRef<THREE.Group>(null);
  const sheetMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const scanRef = useRef<THREE.Mesh>(null);
  const scanMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const sheetTexture = useMemo(() => createSampleSheetTexture(), []);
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
    const driftY = Math.sin(t * 1.15) * 0.045 * idleStrength;
    const driftRotY = Math.sin(t * 0.8) * 0.03 * idleStrength;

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
        <meshStandardMaterial
          ref={sheetMatRef}
          map={sheetTexture}
          roughness={0.94}
          metalness={0.0}
          transparent
        />
      </mesh>

      <mesh ref={scanRef} visible={false} position={[0, 0, 0.025]}>
        <planeGeometry args={[SHEET_WIDTH * 1.08, 0.34]} />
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
