"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import {
  ATS_CATEGORIES,
  COLUMNS_BASE_POS,
  COLUMN_BLOCK_GAP,
  COLUMN_BLOCK_HEIGHT,
  COLUMN_BLOCK_WIDTH,
  COLUMN_SPACING,
  DOOR_HINGE_X,
  JOB_DOOR_Z,
  PALETTE,
} from "./constants";
import type { FilmState } from "./state";

const TOTAL_BLOCKS = 20;
const BLOCK_DEPTH = 0.28;
const STEP_Y = COLUMN_BLOCK_HEIGHT + COLUMN_BLOCK_GAP;

interface BlockSlot {
  instanceIndex: number;
  categoryIndex: number;
  x: number;
  y: number;
  z: number;
  isTop: boolean;
  staggerThreshold: number;
}

export const COLUMN_BLOCK_SLOTS: readonly BlockSlot[] = (() => {
  const slots: BlockSlot[] = [];
  let instanceIndex = 0;

  ATS_CATEGORIES.forEach((cat, catIdx) => {
    const colX = (catIdx - (ATS_CATEGORIES.length - 1) * 0.5) * COLUMN_SPACING;
    for (let row = 0; row < cat.blocks; row++) {
      const y = COLUMN_BLOCK_HEIGHT * 0.5 + 0.04 + row * STEP_Y;
      const isTop = row === cat.blocks - 1;
      slots.push({
        instanceIndex,
        categoryIndex: catIdx,
        x: colX,
        y,
        z: 0,
        isTop,
        staggerThreshold: Math.min(0.65, row * 0.075 + catIdx * 0.03),
      });
      instanceIndex += 1;
    }
  });

  return slots;
})();

function createRoundedBlockGeometry(): THREE.ExtrudeGeometry {
  const w = COLUMN_BLOCK_WIDTH * 0.5 - 0.02;
  const h = COLUMN_BLOCK_HEIGHT * 0.5 - 0.02;
  const r = 0.04;

  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: BLOCK_DEPTH,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.015,
    bevelThickness: 0.015,
  });
  geo.center();
  return geo;
}

function createWeightPlateTexture(pct: number, label: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = "700 42px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(`${pct}%`, 128, 56);

    ctx.fillStyle = "rgba(245, 240, 232, 0.78)";
    ctx.font = "600 20px sans-serif";
    ctx.fillText(label.toUpperCase(), 128, 94);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3();
const _dummyMatrix = new THREE.Matrix4();
const _goldColor = new THREE.Color(PALETTE.gold);
const _highlightColor = new THREE.Color(PALETTE.highlight);

interface WeightedColumnsProps {
  stateRef: React.RefObject<FilmState>;
}

export function WeightedColumns({ stateRef }: WeightedColumnsProps) {
  const groupRef = useRef<THREE.Group>(null);
  const instancedRef = useRef<THREE.InstancedMesh>(null);
  const blockMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const railMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const labelMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const colorsInitializedRef = useRef(false);

  const blockGeometry = useMemo(() => createRoundedBlockGeometry(), []);
  const plateTextures = useMemo(
    () =>
      ATS_CATEGORIES.map((c) =>
        createWeightPlateTexture(c.weightPct, c.shortLabel),
      ),
    [],
  );

  useEffect(() => {
    return () => {
      blockGeometry.dispose();
      plateTextures.forEach((tex) => tex.dispose());
    };
  }, [blockGeometry, plateTextures]);

  useFrame(() => {
    const state = stateRef.current;
    const group = groupRef.current;
    const mesh = instancedRef.current;
    const blockMat = blockMatRef.current;
    const railMat = railMatRef.current;
    if (!group || !mesh || !blockMat || !railMat) return;

    const visible = state.blockCondense > 0.004 && state.stackDockProgress < 0.995;
    group.visible = visible;
    if (!visible) return;

    if (!colorsInitializedRef.current) {
      COLUMN_BLOCK_SLOTS.forEach((slot) => {
        mesh.setColorAt(
          slot.instanceIndex,
          slot.isTop ? _highlightColor : _goldColor,
        );
      });
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
      colorsInitializedRef.current = true;
    }

    // Stack slides along rail to (9.15, -0.72, -8.35) then docks tightly onto Door rim (10.7, -10.45) by p=0.54
    const railSlide = THREE.MathUtils.clamp(state.railProgress, 0, 1);
    const dock = THREE.MathUtils.clamp(state.stackDockProgress, 0, 1);
    const dockShrink = 1 - dock;

    const railX = THREE.MathUtils.lerp(COLUMNS_BASE_POS[0], 9.15, railSlide);
    const railY = THREE.MathUtils.lerp(COLUMNS_BASE_POS[1], -0.72, railSlide);
    const railZ = THREE.MathUtils.lerp(COLUMNS_BASE_POS[2], -8.35, railSlide);

    group.position.set(
      THREE.MathUtils.lerp(railX, DOOR_HINGE_X + 0.08, dock),
      THREE.MathUtils.lerp(railY, -0.45, dock),
      THREE.MathUtils.lerp(railZ, JOB_DOOR_Z + 0.04, dock),
    );
    group.scale.setScalar(Math.max(0.001, dockShrink));

    blockMat.opacity = THREE.MathUtils.clamp(
      state.blockCondense * 1.4,
      0,
      1,
    ) * dockShrink;
    railMat.opacity = THREE.MathUtils.clamp(state.blockCondense, 0, 0.9) * dockShrink;

    COLUMN_BLOCK_SLOTS.forEach((slot) => {
      const localT = THREE.MathUtils.clamp(
        (state.blockCondense - slot.staggerThreshold) / 0.35,
        0,
        1,
      );
      const easeOut = 1 - Math.pow(1 - localT, 3);
      _dummyPos.set(slot.x, slot.y - (1 - easeOut) * 0.08, slot.z);
      _dummyScale.setScalar(easeOut);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      mesh.setMatrixAt(slot.instanceIndex, _dummyMatrix);
    });
    mesh.instanceMatrix.needsUpdate = true;

    const labelOpacity =
      THREE.MathUtils.clamp((state.blockCondense - 0.5) / 0.45, 0, 1) *
      dockShrink;
    labelMatRefs.current.forEach((mat) => {
      if (mat) mat.opacity = labelOpacity;
    });
  });

  return (
    <group
      ref={groupRef}
      position={[COLUMNS_BASE_POS[0], COLUMNS_BASE_POS[1], COLUMNS_BASE_POS[2]]}
      visible={false}
    >
      {/* Gold baseline rail */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[ATS_CATEGORIES.length * COLUMN_SPACING + 0.35, 0.02, 0.1]} />
        <meshBasicMaterial ref={railMatRef} color={PALETTE.gold} transparent />
      </mesh>

      {/* Instanced ATS weight blocks */}
      <instancedMesh
        ref={instancedRef}
        args={[blockGeometry, undefined, TOTAL_BLOCKS]}
      >
        <meshStandardMaterial
          ref={blockMatRef}
          roughness={0.78}
          metalness={0.08}
          transparent
        />
      </instancedMesh>

      {/* Weight percentage labels beneath each column */}
      {ATS_CATEGORIES.map((cat, idx) => {
        const colX = (idx - (ATS_CATEGORIES.length - 1) * 0.5) * COLUMN_SPACING;
        return (
          <mesh key={cat.key} position={[colX, -0.23, 0]}>
            <planeGeometry args={[0.5, 0.25]} />
            <meshBasicMaterial
              ref={(el) => {
                labelMatRefs.current[idx] = el;
              }}
              map={plateTextures[idx]}
              transparent
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}
