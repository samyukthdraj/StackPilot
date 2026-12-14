"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CTA_THEME,
  KEYWORD_SPECS,
  PALETTE,
  RETURN_SHEET_CENTER,
  SHEET_BASE_ROTATION,
  SHEET_CENTER,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  TICK_SPECS,
  TIER_CONFIG,
  unscalePreDuskP,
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

    // Main title ("SAMPLE RESUME") strictly within top header band v <= 0.178
    ctx.fillStyle = PALETTE.void;
    ctx.font = "900 46px Georgia, serif";
    ctx.fillText("SAMPLE RESUME", 80, 124);

    ctx.fillStyle = PALETTE.mutedGold;
    ctx.font = "600 16px sans-serif";
    ctx.fillText("SENIOR SOFTWARE ENGINEER  •  SAN FRANCISCO / REMOTE", 80, 152);

    // Header rule
    ctx.fillStyle = "rgba(13, 13, 13, 0.24)";
    ctx.fillRect(80, 172, BASE_W - 160, 2);

    // Editorial section headers below header band
    const sectionRows = [
      { y: 248, label: "01  CORE STACK & RUNTIMES" },
      { y: 458, label: "02  DISTRIBUTED INFRASTRUCTURE" },
      { y: 670, label: "03  APPLICATION ARCHITECTURE" },
      { y: 960, label: "04  SYSTEMS & COST IMPACT" },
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

function createScanGlowTexture(variant: "gold" | "cream" = "gold"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    if (variant === "cream") {
      grad.addColorStop(0.0, "rgba(255, 242, 194, 0)");
      grad.addColorStop(0.42, "rgba(245, 240, 232, 0.36)");
      grad.addColorStop(0.5, "rgba(255, 255, 255, 0.96)");
      grad.addColorStop(0.58, "rgba(245, 240, 232, 0.36)");
      grad.addColorStop(1.0, "rgba(255, 242, 194, 0)");
    } else {
      grad.addColorStop(0.0, "rgba(245, 200, 66, 0)");
      grad.addColorStop(0.45, "rgba(245, 200, 66, 0.25)");
      grad.addColorStop(0.5, "rgba(255, 242, 194, 0.95)");
      grad.addColorStop(0.55, "rgba(245, 200, 66, 0.25)");
      grad.addColorStop(1.0, "rgba(245, 200, 66, 0)");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 320;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    const layers = 18;
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1);
      const inset = 6 + (1 - t) * 34;
      const alpha = 0.048 * t * t;
      const rw = w - inset * 2;
      const rh = h - inset * 2;
      ctx.fillStyle = `rgba(74, 53, 16, ${alpha.toFixed(4)})`;
      ctx.beginPath();
      ctx.roundRect(inset, inset, rw, rh, 18 + (1 - t) * 18);
      ctx.fill();
    }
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
  const mountStartRef = useRef<number | null>(null);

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

    const lp = unscalePreDuskP(state.progress);
    if (!group || !sheetMat || !scanMesh || !scanMat) return;

    const visible = state.sheetOpacity > 0.005;
    group.visible = visible;
    if (!visible) return;

    const nowSec = clock.elapsedTime;
    if (mountStartRef.current === null) {
      mountStartRef.current = nowSec;
    }
    const introElapsed = nowSec - mountStartRef.current;

    // Time-based 1.2s smooth settle-in entrance on initial mount (ambient only)
    const introRemaining =
      !prefersReducedMotion && lp < 0.02 && introElapsed < 1.2
        ? Math.pow(1 - introElapsed / 1.2, 3) * (1 - lp / 0.02)
        : 0;

    const idleStrength =
      !prefersReducedMotion && lp < 0.08
        ? THREE.MathUtils.clamp(1 - lp / 0.08, 0, 1)
        : 0;
    const driftY = Math.sin(nowSec * 1.15) * 0.032 * idleStrength;
    const driftRotY = Math.sin(nowSec * 0.8) * 0.015 * idleStrength;

    group.position.set(
      SHEET_CENTER[0],
      SHEET_CENTER[1] + driftY - introRemaining * 0.14,
      SHEET_CENTER[2] - introRemaining * 0.12,
    );
    group.rotation.set(
      SHEET_BASE_ROTATION[0],
      SHEET_BASE_ROTATION[1] + driftRotY - introRemaining * 0.08,
      SHEET_BASE_ROTATION[2],
    );

    const needsFade = state.sheetOpacity < 0.995;
    if (sheetMat.transparent !== needsFade || sheetMat.depthWrite === needsFade) {
      sheetMat.transparent = needsFade;
      sheetMat.depthWrite = !needsFade;
      sheetMat.needsUpdate = true;
    }
    sheetMat.opacity = state.sheetOpacity;

    // Scroll scan line starts at p = 0.025; before that, one subtle time-based glint at ~1.6s
    const introGlintWindow =
      !prefersReducedMotion &&
      lp < 0.015 &&
      introElapsed >= 1.25 &&
      introElapsed <= 1.95
        ? (introElapsed - 1.25) / 0.7
        : null;

    const scanActive =
      (state.scanProgress > 0.004 &&
        state.scanProgress < 0.996 &&
        state.sheetOpacity > 0.05) ||
      introGlintWindow !== null;
    scanMesh.visible = scanActive;
    if (scanActive) {
      const scanT = introGlintWindow !== null ? introGlintWindow : state.scanProgress;
      const y = THREE.MathUtils.lerp(
        SHEET_HEIGHT * 0.48,
        -SHEET_HEIGHT * 0.48,
        scanT,
      );
      scanMesh.position.set(0, y, 0.035);
      const edgeFade =
        Math.sin(scanT * Math.PI) ** 0.35 *
        state.sheetOpacity *
        (introGlintWindow !== null ? 0.65 : 1);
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
      <mesh renderOrder={1}>
        <planeGeometry args={[SHEET_WIDTH, SHEET_HEIGHT]} />
        <meshBasicMaterial
          ref={sheetMatRef}
          map={sheetTexture}
          toneMapped={false}
          transparent={false}
        />
      </mesh>

      <mesh ref={scanRef} visible={false} renderOrder={2} position={[0, 0, 0.035]}>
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

function createReturnSheetTexture(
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

    const paperGrad = ctx.createLinearGradient(0, 0, BASE_W, BASE_H);
    if (CTA_THEME === "gold") {
      paperGrad.addColorStop(0.0, PALETTE.cream);
      paperGrad.addColorStop(0.68, "#f3ecdf");
      paperGrad.addColorStop(1.0, "#ede5d4");
    } else {
      paperGrad.addColorStop(0.0, "#f5efe5");
      paperGrad.addColorStop(0.68, "#f2ebde");
      paperGrad.addColorStop(1.0, "#ebe1cd");
    }
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    // Outer edge: crisp thin #8a6a00 rim on Gold CTA so sheet stands cleanly off gold
    if (CTA_THEME === "gold") {
      ctx.strokeStyle = PALETTE.mutedGold;
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, BASE_W - 4, BASE_H - 4);
      ctx.strokeStyle = "rgba(138, 106, 0, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(42, 42, BASE_W - 84, BASE_H - 84);
    } else {
      ctx.strokeStyle = "rgba(13, 13, 13, 0.14)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(42, 42, BASE_W - 84, BASE_H - 84);
    }

    // Dashed upload outline (#a8791c on Gold CTA, #8a6a00 on dark)
    const boxX = 110;
    const boxY = 180;
    const boxW = BASE_W - 220;
    const boxH = BASE_H - 360;

    ctx.save();
    ctx.setLineDash([20, 14]);
    ctx.strokeStyle = CTA_THEME === "gold" ? "#a8791c" : PALETTE.mutedGold;
    ctx.lineWidth = 4;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    if (CTA_THEME !== "gold") {
      ctx.setLineDash([20, 14]);
      ctx.lineDashOffset = 1;
      ctx.strokeStyle = "rgba(245, 200, 66, 0.85)";
      ctx.lineWidth = 2;
      ctx.strokeRect(boxX + 3, boxY + 3, boxW - 6, boxH - 6);
    }
    ctx.restore();

    // Minimal centered label "Your resume" (#0d0d0d at 0.85 on Gold CTA)
    ctx.fillStyle =
      CTA_THEME === "gold" ? "rgba(13, 13, 13, 0.85)" : PALETTE.void;
    ctx.font = "900 54px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Your resume", BASE_W * 0.5, BASE_H * 0.47);

    ctx.fillStyle =
      CTA_THEME === "gold" ? PALETTE.hallMutedGold : PALETTE.mutedGold;
    ctx.font = "600 16px monospace";
    ctx.fillText("DROP PDF UP TO 5MB", BASE_W * 0.5, BASE_H * 0.53);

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

export function ReturnSheet({
  stateRef,
  prefersReducedMotion,
  tier,
}: SampleSheetProps) {
  const gl = useThree((s) => s.gl);
  const groupRef = useRef<THREE.Group>(null);
  const sheetMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const shadowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const scanRef = useRef<THREE.Mesh>(null);
  const scanMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const [rawW, rawH] = TIER_CONFIG[tier].sheetTexture;
  const texW = Math.min(1024, rawW);
  const texH = Math.min(1400, rawH);
  const anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());

  const sheetTexture = useMemo(
    () => createReturnSheetTexture(texW, texH, anisotropy),
    [texW, texH, anisotropy],
  );
  const scanTexture = useMemo(
    () => createScanGlowTexture(CTA_THEME === "gold" ? "cream" : "gold"),
    [],
  );
  const contactShadowTex = useMemo(() => createContactShadowTexture(), []);

  useEffect(() => {
    return () => {
      sheetTexture.dispose();
      scanTexture.dispose();
      contactShadowTex.dispose();
    };
  }, [sheetTexture, scanTexture, contactShadowTex]);

  useFrame(({ clock }) => {
    const state = stateRef.current;
    const group = groupRef.current;
    const sheetMat = sheetMatRef.current;
    const scanMesh = scanRef.current;
    const scanMat = scanMatRef.current;
    if (!group || !sheetMat || !scanMesh || !scanMat) return;

    const visible =
      state.returnSheetOpacity > 0.005 && state.curtainProgress < 0.995;
    group.visible = visible;
    if (!visible) return;

    const t = clock.elapsedTime;
    const idleFloat = prefersReducedMotion ? 0 : Math.sin(t * 1.1) * 0.036;
    const idleRot = prefersReducedMotion ? 0 : Math.sin(t * 0.78) * 0.016;
    // Enters from lower-right (+1.45, -2.35) and settles smoothly
    const enterEase = 1 - Math.pow(1 - state.returnSheetSettle, 3);
    const enterX = (1 - enterEase) * 1.45;
    const enterY = (1 - enterEase) * -2.35;

    const scrollLift = (state.returnSheetFloat - 0.5) * 0.24;
    const scrollYaw = (state.returnSheetFloat - 0.5) * 0.22;

    group.position.set(
      RETURN_SHEET_CENTER[0] + enterX,
      RETURN_SHEET_CENTER[1] + enterY + idleFloat + scrollLift,
      RETURN_SHEET_CENTER[2],
    );
    group.rotation.set(
      SHEET_BASE_ROTATION[0],
      SHEET_BASE_ROTATION[1] + idleRot + scrollYaw,
      SHEET_BASE_ROTATION[2],
    );

    const needsFade = state.returnSheetOpacity < 0.995;
    if (sheetMat.transparent !== needsFade || sheetMat.depthWrite === needsFade) {
      sheetMat.transparent = needsFade;
      sheetMat.depthWrite = !needsFade;
      sheetMat.needsUpdate = true;
    }
    sheetMat.opacity = state.returnSheetOpacity;
    if (shadowMatRef.current) {
      shadowMatRef.current.opacity =
        CTA_THEME === "gold" ? 0.35 * state.returnSheetOpacity : 0;
    }

    // Scan glint starts strictly AFTER ReturnSheet settles into its approved CTA position
    const cyclePos = t % 3.6;
    const ambientGlintT = cyclePos <= 0.85 ? cyclePos / 0.85 : null;
    const scanT =
      ambientGlintT !== null && !prefersReducedMotion
        ? ambientGlintT
        : state.returnSheetFloat;
    const showGlint =
      state.returnSheetSettle >= 0.999 && state.returnSheetOpacity > 0.05;
    scanMesh.visible = showGlint;
    if (showGlint) {
      const y = THREE.MathUtils.lerp(
        SHEET_HEIGHT * 0.36,
        -SHEET_HEIGHT * 0.36,
        scanT,
      );
      scanMesh.position.set(0, y, 0.035);
      scanMat.opacity =
        Math.max(0.32, Math.sin(scanT * Math.PI) ** 0.4) *
        state.returnSheetOpacity *
        (CTA_THEME === "gold" ? 0.85 : 0.72);
    }
  });

  return (
    <group
      ref={groupRef}
      visible={false}
      position={[
        RETURN_SHEET_CENTER[0],
        RETURN_SHEET_CENTER[1],
        RETURN_SHEET_CENTER[2],
      ]}
      rotation={[
        SHEET_BASE_ROTATION[0],
        SHEET_BASE_ROTATION[1],
        SHEET_BASE_ROTATION[2],
      ]}
    >
      {CTA_THEME === "gold" && (
        <mesh renderOrder={1} position={[-0.14, -0.15, -0.03]}>
          <planeGeometry args={[SHEET_WIDTH + 0.56, SHEET_HEIGHT + 0.56]} />
          <meshBasicMaterial
            ref={shadowMatRef}
            map={contactShadowTex}
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
      <mesh renderOrder={2}>
        <planeGeometry args={[SHEET_WIDTH, SHEET_HEIGHT]} />
        <meshBasicMaterial
          ref={sheetMatRef}
          map={sheetTexture}
          toneMapped={false}
          transparent
        />
      </mesh>
      <mesh ref={scanRef} visible={false} renderOrder={3} position={[0, 0, 0.035]}>
        <planeGeometry args={[SHEET_WIDTH * 0.84, 0.24]} />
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
