"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  COLUMNS_BASE_POS,
  JOB_SIBLING_Z,
  PALETTE,
  TIER_CONFIG,
  unscalePreDuskP,
  type QualityTier,
} from "./constants";
import { JOB_WALL_SHEETS, type JobWallSheetSpec } from "./job-wall-data";
import type { FilmState } from "./state";

function drawFittedText(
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
    size -= 0.5;
    ctx.font = buildFont(size);
  }
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  // Fallback 2-line wrap without ever clipping
  const words = text.split(" ");
  let line1 = "";
  let idx = 0;
  for (; idx < words.length; idx++) {
    const cand = line1 ? `${line1} ${words[idx]}` : words[idx];
    if (ctx.measureText(cand).width <= maxWidth) {
      line1 = cand;
    } else {
      break;
    }
  }
  const line2 = words.slice(idx).join(" ");
  ctx.fillText(line1 || text, x, y - size * 0.35);
  if (line2) ctx.fillText(line2, x, y + size * 0.85, maxWidth);
}

const SIBLING_WIDTH = 1.95;
const SIBLING_HEIGHT = 2.85;
const RAIL_TARGET_X = 9.15;
const RAIL_TARGET_Y = -0.72;
const RAIL_TARGET_Z = -8.35;

function createSiblingSheetTexture(
  spec: JobWallSheetSpec,
  texW: number,
  texH: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = texW;
  canvas.height = texH;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.save();
    ctx.scale(texW / 512, texH / 768);

    // Subdued cream paper card
    ctx.fillStyle = "#e8e0d2";
    ctx.fillRect(0, 0, 512, 768);

    ctx.strokeStyle = "rgba(13, 13, 13, 0.22)";
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 472, 728);

    ctx.fillStyle = PALETTE.mutedGold;
    ctx.font = "700 13px monospace";
    ctx.fillText(spec.roleTag, 42, 68);

    ctx.fillStyle = PALETTE.void;
    ctx.font = "900 32px Georgia, serif";
    const words = spec.title.split(" ");
    const line1 = words.slice(0, 2).join(" ");
    const line2 = words.slice(2).join(" ");
    ctx.fillText(line1, 42, 124);
    if (line2) {
      ctx.fillText(line2, 42, 162);
    }

    ctx.fillStyle = "rgba(13, 13, 13, 0.2)";
    ctx.fillRect(42, 186, 428, 1.5);

    ctx.fillStyle = PALETTE.void;
    ctx.font = "900 72px Georgia, serif";
    ctx.fillText(`${spec.matchPct}%`, 42, 286);

    ctx.fillStyle = "rgba(13, 13, 13, 0.6)";
    ctx.font = "600 14px monospace";
    ctx.fillText("EXAMPLE FIT SCORE", 42, 316);

    spec.chips.forEach((chip, idx) => {
      const y = 350 + idx * 48;
      if (chip.matched) {
        ctx.fillStyle = "rgba(245, 200, 66, 0.22)";
        ctx.fillRect(42, y, 428, 38);
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(42, y, 7, 38);
        ctx.fillStyle = PALETTE.void;
      } else {
        ctx.fillStyle = "rgba(212, 83, 59, 0.08)";
        ctx.fillRect(42, y, 428, 38);
        ctx.save();
        ctx.strokeStyle = PALETTE.missingRed;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 5]);
        ctx.strokeRect(43.5, y + 1.5, 425, 35);
        ctx.restore();
        ctx.fillStyle = PALETTE.missingRed;
      }

      if (!chip.matched) {
        ctx.save();
        ctx.font = "700 11px monospace";
        ctx.textAlign = "right";
        ctx.fillText("MISSING", 456, y + 23);
        ctx.restore();
      }
      drawFittedText(
        ctx,
        chip.skill,
        62,
        y + 25,
        chip.matched ? 392 : 318,
        18,
        13,
        (px) => `700 ${px}px sans-serif`,
      );
    });

    spec.lines.forEach((reqLine, idx) => {
      const y = 576 + idx * 48;
      ctx.fillStyle = "rgba(13, 13, 13, 0.32)";
      ctx.beginPath();
      ctx.arc(48, y - 5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(13, 13, 13, 0.84)";
      drawFittedText(
        ctx,
        reqLine,
        60,
        y,
        408,
        16,
        12,
        (px) => `500 ${px}px sans-serif`,
      );
    });

    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

interface JobWallProps {
  stateRef: React.RefObject<FilmState>;
  tier: QualityTier;
}

export function JobWall({ stateRef, tier }: JobWallProps) {
  const gl = useThree((s) => s.gl);
  const wallGroupRef = useRef<THREE.Group>(null);
  const raysGroupRef = useRef<THREE.Group>(null);
  const siblingMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const rayMatRefs = useRef<Array<THREE.LineBasicMaterial | null>>([]);

  const siblings = useMemo(
    () => JOB_WALL_SHEETS.filter((s) => !s.isDoor),
    [],
  );

  const [texW, texH] = TIER_CONFIG[tier].siblingTexture;
  const anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());

  const siblingTextures = useMemo(
    () =>
      siblings.map((spec) =>
        createSiblingSheetTexture(spec, texW, texH, anisotropy),
      ),
    [siblings, texW, texH, anisotropy],
  );

  const rayLines = useMemo(() => {
    return JOB_WALL_SHEETS.map((spec) => {
      const points = [
        new THREE.Vector3(COLUMNS_BASE_POS[0], COLUMNS_BASE_POS[1], COLUMNS_BASE_POS[2]),
        new THREE.Vector3(spec.x, 0.0, JOB_SIBLING_Z + 0.04),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const mat = new THREE.LineBasicMaterial({
        color: spec.isDoor ? PALETTE.highlight : PALETTE.gold,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      return new THREE.Line(geo, mat);
    });
  }, []);

  useEffect(() => {
    return () => {
      siblingTextures.forEach((t) => t.dispose());
      rayLines.forEach((line) => {
        line.geometry.dispose();
        (line.material as THREE.Material).dispose();
      });
    };
  }, [siblingTextures, rayLines]);

  useFrame(() => {
    const state = stateRef.current;
    const lp = unscalePreDuskP(state.progress);
    const wallGroup = wallGroupRef.current;
    const raysGroup = raysGroupRef.current;
    if (!wallGroup || !raysGroup) return;

    // Visible from late S2 through door approach; hidden once deep inside Hall
    const showWall = lp >= 0.25 && lp <= 0.67;
    wallGroup.visible = showWall;

    if (showWall) {
      const appear = THREE.MathUtils.clamp((lp - 0.26) / 0.08, 0, 1);
      const dimOthers = 1 - state.jobReadProgress * 0.58;
      const wallFadeOut = 1 - THREE.MathUtils.clamp((state.bgWarmth - 0.4) / 0.35, 0, 1);
      const opacity = appear * dimOthers * wallFadeOut;

      siblingMatRefs.current.forEach((mat) => {
        if (!mat) return;
        mat.opacity = opacity;
      });
    }

    // Reading rays strictly gone by p = 0.52 (rayProgress === 0)
    const rayActive = lp < 0.518 && state.rayProgress > 0.005;
    raysGroup.visible = rayActive;
    if (rayActive) {
      const railSlide = THREE.MathUtils.clamp(state.railProgress, 0, 1);
      const originX = THREE.MathUtils.lerp(
        COLUMNS_BASE_POS[0],
        RAIL_TARGET_X,
        railSlide,
      );
      const originY = THREE.MathUtils.lerp(
        COLUMNS_BASE_POS[1] + 0.35,
        RAIL_TARGET_Y + 0.35,
        railSlide,
      );
      const originZ = THREE.MathUtils.lerp(
        COLUMNS_BASE_POS[2],
        RAIL_TARGET_Z,
        railSlide,
      );

      JOB_WALL_SHEETS.forEach((spec, idx) => {
        const line = rayLines[idx];
        const posAttr = line.geometry.getAttribute(
          "position",
        ) as THREE.BufferAttribute;
        posAttr.setXYZ(0, originX, originY, originZ);
        posAttr.setXYZ(1, spec.x, 0.05, JOB_SIBLING_Z + 0.05);
        posAttr.needsUpdate = true;

        const mat = rayMatRefs.current[idx] ?? (line.material as THREE.LineBasicMaterial);
        mat.opacity =
          state.rayProgress * (spec.isDoor ? 0.92 : 0.34);
      });
    }
  });

  return (
    <group>
      <group ref={wallGroupRef} visible={false}>
        {siblings.map((spec, idx) => (
          <mesh
            key={spec.id}
            position={[spec.x, 0, JOB_SIBLING_Z]}
            renderOrder={2}
          >
            <planeGeometry args={[SIBLING_WIDTH, SIBLING_HEIGHT]} />
            <meshBasicMaterial
              ref={(el) => {
                siblingMatRefs.current[idx] = el;
              }}
              map={siblingTextures[idx]}
              transparent
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      <group ref={raysGroupRef} visible={false}>
        {rayLines.map((line, idx) => (
          <primitive
            key={JOB_WALL_SHEETS[idx].id}
            object={line}
            ref={(el: THREE.Line | null) => {
              if (el) {
                rayMatRefs.current[idx] = el.material as THREE.LineBasicMaterial;
              }
            }}
          />
        ))}
      </group>
    </group>
  );
}
