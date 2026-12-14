"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import {
  ATS_CATEGORIES,
  COLUMNS_BASE_POS,
  COLUMN_BLOCK_GAP,
  COLUMN_BLOCK_HEIGHT,
  COLUMN_SPACING,
  PALETTE,
  PLAYFAIR_BOLD_WOFF,
  PLAYFAIR_REGULAR_WOFF,
  SHEET_BASE_ROTATION,
  SHEET_CENTER,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  TICK_SPECS,
  TIER_CONFIG,
  WORD_BASE_FONT_SIZE,
  getWordTierOpacity,
  getWordTierScale,
  type KeywordSpec,
  type QualityTier,
  type TickSlotSpec,
} from "./constants";
import {
  computeWordLocalLift,
  getCuratedWordLayout,
  type MeasuredLocalBounds,
} from "./projection";
import { createSeededRng, type FilmState } from "./state";

interface ComputedWordTrajectory {
  spec: KeywordSpec;
  originPos: THREE.Vector3;
  liftedPos: THREE.Vector3;
  arcMidPos: THREE.Vector3;
  columnTargetPos: THREE.Vector3;
  flyStagger: number;
  tierScale: number;
  tierOpacity: number;
}

interface ComputedTickTrajectory {
  spec: TickSlotSpec;
  originPos: THREE.Vector3;
  liftedPos: THREE.Vector3;
  columnTargetPos: THREE.Vector3;
  stagger: number;
}

type TextMesh = THREE.Mesh & {
  fillOpacity?: number;
  outlineOpacity?: number;
  textRenderInfo?: {
    blockBounds?: [number, number, number, number];
  };
};

const _tempPos = new THREE.Vector3();
const _tickPos = new THREE.Vector3();
const _tickQuat = new THREE.Quaternion();
const _tickScale = new THREE.Vector3();
const _tickMat = new THREE.Matrix4();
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
  onMeasureBounds?: (id: number, bounds: MeasuredLocalBounds) => void;
}

function WordMeshItem({
  traj,
  stateRef,
  onFirstSync,
  onMeasureBounds,
}: WordMeshItemProps) {
  const groupRef = useRef<THREE.Group>(null);
  const textRef = useRef<TextMesh | null>(null);
  const invalidate = useThree((s) => s.invalidate);

  useFrame(() => {
    const state = stateRef.current;
    const group = groupRef.current;
    const textObj = textRef.current;
    if (!group || !textObj) return;

    const localLift = computeWordLocalLift(traj.spec.slotV, state.scanProgress);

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
      const oneMinusT = 1 - flyEase;
      _tempPos
        .set(0, 0, 0)
        .addScaledVector(traj.liftedPos, oneMinusT * oneMinusT)
        .addScaledVector(traj.arcMidPos, 2 * oneMinusT * flyEase)
        .addScaledVector(traj.columnTargetPos, flyEase * flyEase);
    }

    group.visible = true;
    group.position.copy(_tempPos);

    const condenseFade =
      localFly > 0.72
        ? 1 - THREE.MathUtils.clamp((localFly - 0.72) / 0.28, 0, 1)
        : 1;
    const globalFade =
      1 - THREE.MathUtils.clamp((state.blockCondense - 0.75) / 0.25, 0, 1);
    const opacity = THREE.MathUtils.clamp(
      liftEase * condenseFade * globalFade * traj.tierOpacity,
      0,
      1,
    );
    const scale = traj.tierScale * THREE.MathUtils.lerp(1.0, 0.58, flyEase);

    group.scale.setScalar(scale);
    textObj.fillOpacity = opacity;
    textObj.outlineOpacity = opacity;
    textObj.renderOrder = 6;
  });

  return (
    <group ref={groupRef} visible={false}>
      <Text
        ref={textRef}
        renderOrder={6}
        font={traj.spec.isMetric ? PLAYFAIR_REGULAR_WOFF : PLAYFAIR_BOLD_WOFF}
        fontSize={WORD_BASE_FONT_SIZE}
        color={PALETTE.gold}
        outlineColor={PALETTE.void}
        outlineWidth="0.05em"
        outlineOpacity={1}
        anchorX="center"
        anchorY="middle"
        letterSpacing={traj.spec.isMetric ? 0.08 : 0.01}
        material-depthWrite={false}
        onSync={() => {
          const textObj = textRef.current;
          if (textObj) {
            textObj.renderOrder = 6;
            const mat = textObj.material;
            if (Array.isArray(mat)) {
              mat.forEach((m) => {
                m.depthWrite = false;
              });
            } else if (mat) {
              mat.depthWrite = false;
            }
            const b = textObj.textRenderInfo?.blockBounds;
            if (b && onMeasureBounds) {
              onMeasureBounds(traj.spec.id, {
                halfW: Math.max(0.01, (b[2] - b[0]) * 0.5 * traj.tierScale),
                halfH: Math.max(0.01, (b[3] - b[1]) * 0.5 * traj.tierScale),
              });
            }
          }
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
  onMeasureBounds?: (id: number, bounds: MeasuredLocalBounds) => void;
}

export function FloatingWords({
  stateRef,
  tier,
  onTextSync,
  onMeasureBounds,
}: FloatingWordsProps) {
  const hasReportedSyncRef = useRef(false);
  const tickMeshRef = useRef<THREE.InstancedMesh>(null);
  const tickMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const tierConfig = TIER_CONFIG[tier];
  const wordCount = tierConfig.wordCount;
  const tickCount = tierConfig.tickCount;

  const trajectories = useMemo<ComputedWordTrajectory[]>(() => {
    const rng = createSeededRng(4207);
    const curatedLayout = getCuratedWordLayout();
    const colWordCounts = [0, 0, 0, 0, 0, 0];
    const stepY = COLUMN_BLOCK_HEIGHT + COLUMN_BLOCK_GAP;

    return curatedLayout.slice(0, wordCount).map((item, idx) => {
      const { spec, originPos, liftedPos } = item;
      const catIdx = spec.categoryIndex;
      const colSlot = colWordCounts[catIdx]++;
      const colX =
        COLUMNS_BASE_POS[0] +
        (catIdx - (ATS_CATEGORIES.length - 1) * 0.5) * COLUMN_SPACING;
      const maxBlocks = ATS_CATEGORIES[catIdx].blocks;
      const colRow = colSlot % maxBlocks;
      const colY = COLUMNS_BASE_POS[1] + 0.14 + colRow * stepY;
      const colZ = COLUMNS_BASE_POS[2];

      const columnTargetPos = new THREE.Vector3(colX, colY, colZ);
      const arcMidPos = new THREE.Vector3(
        (liftedPos.x + columnTargetPos.x) * 0.5 + (rng() - 0.5) * 0.38,
        Math.max(liftedPos.y, columnTargetPos.y) + 0.42 + rng() * 0.45,
        (liftedPos.z + columnTargetPos.z) * 0.5 + 0.5,
      );

      return {
        spec,
        originPos,
        liftedPos,
        arcMidPos,
        columnTargetPos,
        flyStagger: (idx / wordCount) * 0.34,
        tierScale: getWordTierScale(spec.sizeTier),
        tierOpacity: getWordTierOpacity(spec.sizeTier),
      };
    });
  }, [wordCount]);

  const tickTrajectories = useMemo<ComputedTickTrajectory[]>(() => {
    const rng = createSeededRng(9103);
    const stepY = COLUMN_BLOCK_HEIGHT + COLUMN_BLOCK_GAP;

    return TICK_SPECS.slice(0, tickCount).map((spec, idx) => {
      const localX = (spec.slotU - 0.5) * SHEET_WIDTH;
      const localY = (0.5 - spec.slotV) * SHEET_HEIGHT;
      const originPos = new THREE.Vector3(localX, localY, 0.065)
        .applyEuler(_sheetEuler)
        .add(_sheetCenterVec);

      const liftedPos = new THREE.Vector3(
        THREE.MathUtils.clamp(originPos.x * 1.12 + (rng() - 0.5) * 0.18, -1.25, 1.25),
        THREE.MathUtils.clamp(originPos.y + (rng() - 0.5) * 0.14, -1.2, 0.9),
        0.26 + (idx % 3) * 0.06,
      );

      const catIdx = spec.categoryIndex;
      const colX =
        COLUMNS_BASE_POS[0] +
        (catIdx - (ATS_CATEGORIES.length - 1) * 0.5) * COLUMN_SPACING;
      const colY =
        COLUMNS_BASE_POS[1] +
        0.1 +
        (idx % ATS_CATEGORIES[catIdx].blocks) * stepY;

      return {
        spec,
        originPos,
        liftedPos,
        columnTargetPos: new THREE.Vector3(colX, colY, COLUMNS_BASE_POS[2]),
        stagger: (idx / tickCount) * 0.3,
      };
    });
  }, [tickCount]);

  const tickGeometry = useMemo(
    () => new THREE.BoxGeometry(0.14, 0.02, 0.012),
    [],
  );

  useEffect(() => {
    return () => {
      tickGeometry.dispose();
    };
  }, [tickGeometry]);

  useFrame(() => {
    const mesh = tickMeshRef.current;
    const mat = tickMatRef.current;
    if (!mesh || !mat) return;

    const state = stateRef.current;
    const anyVisible = state.scanProgress > 0.01 && state.blockCondense < 0.995;
    mesh.visible = anyVisible;
    if (!anyVisible) return;

    const globalFade =
      1 - THREE.MathUtils.clamp((state.blockCondense - 0.72) / 0.25, 0, 1);
    mat.opacity = 0.52 * globalFade;

    for (let i = 0; i < tickTrajectories.length; i++) {
      const tr = tickTrajectories[i];
      const lift = computeWordLocalLift(tr.spec.slotV, state.scanProgress);
      if (lift <= 0.01) {
        _tickScale.setScalar(0.0001);
        _tickMat.compose(tr.originPos, _tickQuat, _tickScale);
        mesh.setMatrixAt(i, _tickMat);
        continue;
      }

      const fly = THREE.MathUtils.clamp(
        (state.wordFlyProgress - tr.stagger) / 0.58,
        0,
        1,
      );
      if (fly <= 0.001) {
        _tickPos.lerpVectors(tr.originPos, tr.liftedPos, lift);
      } else {
        _tickPos.lerpVectors(tr.liftedPos, tr.columnTargetPos, fly);
      }

      const scaleFactor = lift * (1 - fly * 0.45);
      _tickScale.set(
        tr.spec.widthNorm * 8.5 * scaleFactor,
        scaleFactor,
        scaleFactor,
      );
      _tickMat.compose(_tickPos, _tickQuat, _tickScale);
      mesh.setMatrixAt(i, _tickMat);
    }

    mesh.instanceMatrix.needsUpdate = true;
  });

  const handleFirstSync = () => {
    if (!hasReportedSyncRef.current) {
      hasReportedSyncRef.current = true;
      onTextSync();
    }
  };

  return (
    <group>
      <instancedMesh
        ref={tickMeshRef}
        args={[tickGeometry, undefined, tickTrajectories.length]}
        renderOrder={4}
        visible={false}
        frustumCulled={false}
      >
        <meshBasicMaterial
          ref={tickMatRef}
          color={PALETTE.gold}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>

      {trajectories.map((traj) => (
        <WordMeshItem
          key={`${tier}-${traj.spec.id}`}
          traj={traj}
          stateRef={stateRef}
          onFirstSync={handleFirstSync}
          onMeasureBounds={onMeasureBounds}
        />
      ))}
    </group>
  );
}
