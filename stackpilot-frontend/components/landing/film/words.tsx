"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import {
  ATS_CATEGORIES,
  COLUMNS_BASE_POS,
  COLUMN_SPACING,
  KEYWORD_SPECS,
  PALETTE,
  PLAYFAIR_BOLD_WOFF,
  SHEET_CENTER,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  TIER_CONFIG,
  type KeywordSpec,
  type QualityTier,
} from "./constants";
import { createSeededRng, type FilmState } from "./state";
import { SHEET_BASE_ROTATION } from "./sheet";

interface ComputedWordTrajectory {
  spec: KeywordSpec;
  originPos: THREE.Vector3;
  liftedPos: THREE.Vector3;
  arcMidPos: THREE.Vector3;
  columnTargetPos: THREE.Vector3;
  flyStagger: number;
  baseScale: number;
}

type TextMesh = THREE.Mesh & { fillOpacity?: number };

const _tempPos = new THREE.Vector3();
const _sheetCenterVec = new THREE.Vector3(
  SHEET_CENTER[0],
  SHEET_CENTER[1],
  SHEET_CENTER[2],
);
const _sheetEuler = new THREE.Euler(
  SHEET_BASE_ROTATION[0],
  SHEET_BASE_ROTATION[1],
  SHEET_BASE_ROTATION[2],
);

interface WordMeshItemProps {
  traj: ComputedWordTrajectory;
  stateRef: React.RefObject<FilmState>;
  onFirstSync: () => void;
}

function WordMeshItem({ traj, stateRef, onFirstSync }: WordMeshItemProps) {
  const groupRef = useRef<THREE.Group>(null);
  const textRef = useRef<TextMesh | null>(null);
  const invalidate = useThree((s) => s.invalidate);

  useFrame(() => {
    const state = stateRef.current;
    const group = groupRef.current;
    const textObj = textRef.current;
    if (!group || !textObj) return;

    const scanTrigger = traj.spec.slotV - 0.04;
    const localLift = THREE.MathUtils.clamp(
      (state.scanProgress - scanTrigger) / 0.14,
      0,
      1,
    );

    if (localLift <= 0.005 || state.blockCondense >= 0.995) {
      group.visible = false;
      return;
    }

    const liftEase = 1 - Math.pow(1 - localLift, 3);
    const localFly = THREE.MathUtils.clamp(
      (state.wordFlyProgress - traj.flyStagger) / 0.56,
      0,
      1,
    );
    const flyEase =
      localFly < 0.5
        ? 2 * localFly * localFly
        : 1 - Math.pow(-2 * localFly + 2, 2) / 2;

    if (flyEase <= 0.001) {
      _tempPos.lerpVectors(traj.originPos, traj.liftedPos, liftEase);
    } else {
      // Quadratic Bezier: P0=liftedPos -> P1=arcMidPos -> P2=columnTargetPos
      const oneMinusT = 1 - flyEase;
      _tempPos
        .set(0, 0, 0)
        .addScaledVector(traj.liftedPos, oneMinusT * oneMinusT)
        .addScaledVector(traj.arcMidPos, 2 * oneMinusT * flyEase)
        .addScaledVector(traj.columnTargetPos, flyEase * flyEase);
    }

    group.visible = true;
    group.position.copy(_tempPos);

    // Cross-condense smoothly into gold block at column arrival
    const condenseFade =
      localFly > 0.72
        ? 1 - THREE.MathUtils.clamp((localFly - 0.72) / 0.28, 0, 1)
        : 1;
    const globalFade = 1 - THREE.MathUtils.clamp((state.blockCondense - 0.75) / 0.25, 0, 1);
    const opacity = THREE.MathUtils.clamp(liftEase * condenseFade * globalFade, 0, 1);
    const scale = traj.baseScale * THREE.MathUtils.lerp(1.0, 0.55, flyEase);

    group.scale.setScalar(scale);
    textObj.fillOpacity = opacity;
  });

  return (
    <group ref={groupRef} visible={false}>
      <Text
        ref={textRef}
        font={PLAYFAIR_BOLD_WOFF}
        fontSize={0.145}
        color={PALETTE.gold}
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.01}
        onSync={() => {
          invalidate();
          onFirstSync();
        }}
      >
        {traj.spec.text}
      </Text>
    </group>
  );
}

interface FloatingWordsProps {
  stateRef: React.RefObject<FilmState>;
  tier: QualityTier;
  onTextSync: () => void;
}

export function FloatingWords({
  stateRef,
  tier,
  onTextSync,
}: FloatingWordsProps) {
  const hasReportedSyncRef = useRef(false);
  const wordCount = TIER_CONFIG[tier].wordCount;

  const trajectories = useMemo<ComputedWordTrajectory[]>(() => {
    const rng = createSeededRng(4207);
    const colWordCounts = [0, 0, 0, 0, 0, 0];

    return KEYWORD_SPECS.slice(0, wordCount).map((spec, idx) => {
      const localX = (spec.slotU - 0.5) * SHEET_WIDTH;
      const localY = (0.5 - spec.slotV) * SHEET_HEIGHT;
      const originPos = new THREE.Vector3(localX, localY, 0.025)
        .applyEuler(_sheetEuler)
        .add(_sheetCenterVec);

      const liftDepth = 0.28 + rng() * 0.52;
      const liftDriftX = (rng() - 0.5) * 0.16;
      const liftDriftY = (rng() - 0.5) * 0.1;
      const liftedPos = new THREE.Vector3(
        originPos.x + liftDriftX,
        originPos.y + liftDriftY,
        originPos.z + liftDepth,
      );

      const catIdx = spec.categoryIndex;
      const colSlot = colWordCounts[catIdx]++;
      const colX =
        COLUMNS_BASE_POS[0] +
        (catIdx - (ATS_CATEGORIES.length - 1) * 0.5) * COLUMN_SPACING;
      const maxBlocks = ATS_CATEGORIES[catIdx].blocks;
      const colRow = colSlot % maxBlocks;
      const colY = COLUMNS_BASE_POS[1] + 0.15 + colRow * 0.26;
      const colZ = COLUMNS_BASE_POS[2];

      const columnTargetPos = new THREE.Vector3(colX, colY, colZ);
      const arcMidPos = new THREE.Vector3(
        (liftedPos.x + columnTargetPos.x) * 0.5 + (rng() - 0.5) * 0.45,
        Math.max(liftedPos.y, columnTargetPos.y) + 0.45 + rng() * 0.55,
        (liftedPos.z + columnTargetPos.z) * 0.5 + 0.55,
      );

      return {
        spec,
        originPos,
        liftedPos,
        arcMidPos,
        columnTargetPos,
        flyStagger: (idx / wordCount) * 0.38,
        baseScale: 0.92 + rng() * 0.16,
      };
    });
  }, [wordCount]);

  const handleFirstSync = () => {
    if (!hasReportedSyncRef.current) {
      hasReportedSyncRef.current = true;
      onTextSync();
    }
  };

  return (
    <group>
      {trajectories.map((traj) => (
        <WordMeshItem
          key={`${tier}-${traj.spec.id}`}
          traj={traj}
          stateRef={stateRef}
          onFirstSync={handleFirstSync}
        />
      ))}
    </group>
  );
}
