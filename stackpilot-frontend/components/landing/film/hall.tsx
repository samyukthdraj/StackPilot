"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import {
  ATS_CATEGORIES,
  HALL_CAMERA_Z,
  HALL_STATION_PITCH,
  HALL_WALL_Z,
  MATCH_WEIGHTS,
  PALETTE,
  PLAYFAIR_BOLD_WOFF,
  STATION_ANCHOR_X,
} from "./constants";
import type { FilmState } from "./state";

const RING_RADIUS_INNER = 0.72;
const RING_RADIUS_OUTER = 0.96;
const RING_GAP_RAD = 0.06;

function createAccelerateDashedOutlineGeo(
  width: number,
  height: number,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const pts = [
    new THREE.Vector3(-hw, -hh, 0),
    new THREE.Vector3(hw, -hh, 0),
    new THREE.Vector3(hw, hh, 0),
    new THREE.Vector3(-hw, hh, 0),
    new THREE.Vector3(-hw, -hh, 0),
  ];
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  return geo;
}

function createRingSegmentGeometries(): THREE.RingGeometry[] {
  const totalUsable = Math.PI * 2 - ATS_CATEGORIES.length * RING_GAP_RAD;
  const geos: THREE.RingGeometry[] = [];
  let cursorAngle = Math.PI * 0.5;

  for (const cat of ATS_CATEGORIES) {
    const arcLen = cat.weight * totalUsable;
    const startAngle = cursorAngle - arcLen;
    cursorAngle = startAngle - RING_GAP_RAD;
    geos.push(
      new THREE.RingGeometry(
        RING_RADIUS_INNER,
        RING_RADIUS_OUTER,
        24,
        1,
        startAngle,
        arcLen,
      ),
    );
  }
  return geos;
}

interface CreamHallProps {
  stateRef: React.RefObject<FilmState>;
  onTextSync: () => void;
}

const _creamColor = new THREE.Color(PALETTE.cream);
const _voidColor = new THREE.Color(PALETTE.void);
const _hallSurfaceColor = new THREE.Color(PALETTE.cream);

export function CreamHall({ stateRef, onTextSync }: CreamHallProps) {
  const s1SegRefs = useRef<Array<THREE.Mesh | null>>([]);
  const s2BarRefs = useRef<Array<THREE.Mesh | null>>([]);
  const s3GroupRef = useRef<THREE.Group>(null);
  const s3StatusDotRef = useRef<THREE.Mesh>(null);
  const s4BarRef = useRef<THREE.Mesh>(null);
  const hairlineRefs = useRef<Array<THREE.Mesh | null>>([]);
  const wallMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);

  // 6-segment proportional ring geometries (40/20/15/10/10/5%)
  const ringGeometries = useMemo(() => createRingSegmentGeometries(), []);

  const dashedLine = useMemo(() => {
    const geo = createAccelerateDashedOutlineGeo(1.06, 0.42);
    const mat = new THREE.LineDashedMaterial({
      color: PALETTE.missingRed,
      dashSize: 0.07,
      gapSize: 0.045,
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    return line;
  }, []);

  useEffect(() => {
    return () => {
      ringGeometries.forEach((g) => g.dispose());
      dashedLine.geometry.dispose();
      (dashedLine.material as THREE.Material).dispose();
    };
  }, [ringGeometries, dashedLine]);

  useFrame((rootState) => {
    const state = stateRef.current;
    const cam = rootState.camera as THREE.PerspectiveCamera;
    const vpHeight = Math.max(1, rootState.size.height);

    // Keep hall vertical dividers ~1 CSS pixel wide at runtime camera distance & FOV
    if ("fov" in cam) {
      const d = Math.abs(HALL_CAMERA_Z - HALL_WALL_Z);
      const visH = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov) * 0.5);
      const onePxWorld = (visH / vpHeight) * 1.15;
      hairlineRefs.current.forEach((m) => {
        if (m) m.scale.x = onePxWorld;
      });
    }

    // Station 1 Optimize ring segments grow cleanly across plateau
    const s1 = THREE.MathUtils.clamp(state.station1Progress, 0, 1);
    s1SegRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const t = THREE.MathUtils.clamp((s1 - idx * 0.08) / 0.52, 0.05, 1);
      mesh.scale.setScalar(0.65 + 0.35 * t);
      mesh.rotation.z = (1 - t) * -0.45;
    });

    // Station 2 Match bars grow strictly along +X from left origin
    const s2 = THREE.MathUtils.clamp(state.station2Progress, 0, 1);
    s2BarRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const fullW = Math.max(0.18, MATCH_WEIGHTS[idx].weight * 2.55);
      const fillT = THREE.MathUtils.clamp((s2 - idx * 0.1) / 0.5, 0.05, 1);
      const currW = fullW * fillT;
      mesh.scale.x = currW;
      mesh.position.x = -1.25 + currW * 0.5;
    });

    // Station 3 Accelerate chips + Saved->Pending->Applied status indicator advance
    const s3 = THREE.MathUtils.clamp(state.station3Progress, 0, 1);
    if (s3GroupRef.current) {
      s3GroupRef.current.position.y = (1 - s3) * -0.06;
    }
    if (s3StatusDotRef.current) {
      s3StatusDotRef.current.position.x = THREE.MathUtils.lerp(-1.05, 1.05, s3);
    }

    // Station 4 Bay Facts progress bar indicator along bottom baseline
    if (s4BarRef.current) {
      const f = THREE.MathUtils.clamp(state.factsProgress, 0, 1);
      const w = Math.max(0.08, 3.0 * f);
      s4BarRef.current.scale.x = w;
      s4BarRef.current.position.x = -1.5 + w * 0.5;
    }

    // Strict #f5f0e8 during Hall & Facts (bgWarmth >= 0.99); dusk dim smoothly only on climb out (S7)
    const wallWarmth =
      state.progress >= 0.824 ? THREE.MathUtils.clamp(state.bgWarmth, 0, 1) : 1;
    _hallSurfaceColor.copy(_voidColor).lerp(_creamColor, wallWarmth);
    wallMatRefs.current.forEach((mat) => {
      if (mat) mat.color.copy(_hallSurfaceColor);
    });
  });

  const hairlineXs = [
    STATION_ANCHOR_X.station1 - HALL_STATION_PITCH * 0.5,
    STATION_ANCHOR_X.station1 + HALL_STATION_PITCH * 0.5,
    STATION_ANCHOR_X.station2 + HALL_STATION_PITCH * 0.5,
    STATION_ANCHOR_X.station3 + HALL_STATION_PITCH * 0.5,
    STATION_ANCHOR_X.station4 + HALL_STATION_PITCH * 0.5,
  ];

  const handleTitleSync = () => {
    onTextSync();
  };

  return (
    <group>
      {/* Always-present unlit #f5f0e8 architectural room geometry behind Door */}
      {/* Back specimen wall (strictly bounded floor -3.4 to ceiling +4.4) */}
      <mesh position={[21.5, 0.5, HALL_WALL_Z]}>
        <planeGeometry args={[36, 7.8]} />
        <meshBasicMaterial
          ref={(el) => {
            wallMatRefs.current[0] = el;
          }}
          color={PALETTE.cream}
        />
      </mesh>
      {/* Floor */}
      <mesh position={[21.5, -3.4, -14.2]} rotation={[-Math.PI * 0.5, 0, 0]}>
        <planeGeometry args={[38, 14]} />
        <meshBasicMaterial
          ref={(el) => {
            wallMatRefs.current[1] = el;
          }}
          color={PALETTE.cream}
        />
      </mesh>
      {/* Ceiling */}
      <mesh position={[21.5, 4.4, -14.2]} rotation={[Math.PI * 0.5, 0, 0]}>
        <planeGeometry args={[38, 14]} />
        <meshBasicMaterial
          ref={(el) => {
            wallMatRefs.current[2] = el;
          }}
          color={PALETTE.cream}
        />
      </mesh>
      {/* Left closing hall return wall */}
      <mesh position={[5.8, 0.5, -14.2]} rotation={[0, Math.PI * 0.5, 0]}>
        <planeGeometry args={[14, 7.8]} />
        <meshBasicMaterial
          ref={(el) => {
            wallMatRefs.current[3] = el;
          }}
          color={PALETTE.cream}
        />
      </mesh>
      {/* Right closing hall return wall */}
      <mesh position={[34.5, 0.5, -14.2]} rotation={[0, -Math.PI * 0.5, 0]}>
        <planeGeometry args={[14, 7.8]} />
        <meshBasicMaterial
          ref={(el) => {
            wallMatRefs.current[4] = el;
          }}
          color={PALETTE.cream}
        />
      </mesh>

      {/* Vertical 1 CSS px hairline station dividers */}
      {hairlineXs.map((hx, idx) => (
        <mesh
          key={hx}
          ref={(el) => {
            hairlineRefs.current[idx] = el;
          }}
          position={[hx, 0, HALL_WALL_Z + 0.04]}
        >
          <planeGeometry args={[1, 4.4]} />
          <meshBasicMaterial
            color={PALETTE.void}
            transparent
            opacity={0.16}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* STATION 1: OPTIMIZE (6-segment ring, exact weights 40/20/15/10/10/5) */}
      <group position={[STATION_ANCHOR_X.station1, 0, HALL_WALL_Z + 0.08]}>
        <Text
          font={PLAYFAIR_BOLD_WOFF}
          fontSize={0.28}
          color={PALETTE.void}
          position={[0, 1.38, 0]}
          anchorX="center"
          anchorY="middle"
          material-depthWrite={false}
          onSync={handleTitleSync}
        >
          Optimize
        </Text>

        {ATS_CATEGORIES.map((cat, idx) => (
          <mesh
            key={cat.key}
            ref={(el) => {
              s1SegRefs.current[idx] = el;
            }}
            geometry={ringGeometries[idx]}
            position={[0, 0.08, 0.01]}
          >
            <meshBasicMaterial
              color={idx === 0 ? PALETTE.mutedGold : PALETTE.void}
              transparent
              opacity={idx === 0 ? 1 : Math.max(0.24, 0.8 - idx * 0.12)}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}

        <Text
          font={PLAYFAIR_BOLD_WOFF}
          fontSize={0.32}
          color={PALETTE.void}
          position={[0, 0.14, 0.02]}
          anchorX="center"
          anchorY="middle"
          material-depthWrite={false}
          onSync={handleTitleSync}
        >
          6
        </Text>
        <Text
          font={PLAYFAIR_BOLD_WOFF}
          fontSize={0.11}
          color={PALETTE.hallMutedGold}
          position={[0, -0.14, 0.02]}
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.14}
          material-depthWrite={false}
          onSync={handleTitleSync}
        >
          CATEGORIES
        </Text>
      </group>

      {/* STATION 2: MATCH (4 weighted horizontal bars 50/30/15/5) */}
      <group position={[STATION_ANCHOR_X.station2, 0, HALL_WALL_Z + 0.08]}>
        <Text
          font={PLAYFAIR_BOLD_WOFF}
          fontSize={0.28}
          color={PALETTE.void}
          position={[0, 1.38, 0]}
          anchorX="center"
          anchorY="middle"
          material-depthWrite={false}
          onSync={handleTitleSync}
        >
          Match
        </Text>

        {MATCH_WEIGHTS.map((m, idx) => {
          const y = 0.65 - idx * 0.44;
          return (
            <group key={m.key} position={[0, y, 0]}>
              <Text
                font={PLAYFAIR_BOLD_WOFF}
                fontSize={0.115}
                color={PALETTE.void}
                position={[-1.25, 0.16, 0.01]}
                anchorX="left"
                anchorY="middle"
                material-depthWrite={false}
                onSync={handleTitleSync}
              >
                {`${m.label}  ·  ${m.weightPct}%`}
              </Text>
              {/* Background bar track */}
              <mesh position={[0, 0, 0]}>
                <planeGeometry args={[2.5, 0.09]} />
                <meshBasicMaterial
                  color={PALETTE.void}
                  transparent
                  opacity={0.1}
                />
              </mesh>
              {/* Weighted foreground fill */}
              <mesh
                ref={(el) => {
                  s2BarRefs.current[idx] = el;
                }}
                position={[0, 0, 0.01]}
              >
                <planeGeometry args={[1, 0.09]} />
                <meshBasicMaterial
                  color={idx === 0 ? PALETTE.mutedGold : PALETTE.void}
                  transparent
                  opacity={idx === 0 ? 1 : 0.72 - idx * 0.14}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* STATION 3: ACCELERATE (skill chips + red dashed missing skill + Saved/Pending/Applied) */}
      <group
        ref={s3GroupRef}
        position={[STATION_ANCHOR_X.station3, 0, HALL_WALL_Z + 0.08]}
      >
        <Text
          font={PLAYFAIR_BOLD_WOFF}
          fontSize={0.28}
          color={PALETTE.void}
          position={[0, 1.38, 0]}
          anchorX="center"
          anchorY="middle"
          material-depthWrite={false}
          onSync={handleTitleSync}
        >
          Accelerate
        </Text>

        {/* Present skills (solid muted-gold / ink outline feel) */}
        <mesh position={[-0.78, 0.56, 0]}>
          <planeGeometry args={[1.18, 0.42]} />
          <meshBasicMaterial color={PALETTE.void} transparent opacity={0.07} />
        </mesh>
        <Text
          font={PLAYFAIR_BOLD_WOFF}
          fontSize={0.13}
          color={PALETTE.void}
          position={[-0.78, 0.56, 0.02]}
          anchorX="center"
          anchorY="middle"
          material-depthWrite={false}
          onSync={handleTitleSync}
        >
          TypeScript
        </Text>

        <mesh position={[0.62, 0.56, 0]}>
          <planeGeometry args={[1.22, 0.42]} />
          <meshBasicMaterial color={PALETTE.void} transparent opacity={0.07} />
        </mesh>
        <Text
          font={PLAYFAIR_BOLD_WOFF}
          fontSize={0.13}
          color={PALETTE.void}
          position={[0.62, 0.56, 0.02]}
          anchorX="center"
          anchorY="middle"
          material-depthWrite={false}
          onSync={handleTitleSync}
        >
          PostgreSQL
        </Text>

        {/* Dashed #d4533b missing skill chip */}
        <group position={[0, -0.02, 0]}>
          <primitive object={dashedLine} />
          <Text
            font={PLAYFAIR_BOLD_WOFF}
            fontSize={0.13}
            color={PALETTE.missingRed}
            position={[0, 0, 0.02]}
            anchorX="center"
            anchorY="middle"
            material-depthWrite={false}
            onSync={handleTitleSync}
          >
            Missing: Docker
          </Text>
        </group>

        {/* Application status timeline (Saved / Pending / Applied) */}
        <group position={[0, -0.68, 0]}>
          <mesh position={[0, 0, 0]}>
            <planeGeometry args={[2.1, 0.015]} />
            <meshBasicMaterial
              color={PALETTE.void}
              transparent
              opacity={0.22}
            />
          </mesh>
          <mesh ref={s3StatusDotRef} position={[1.05, 0, 0.02]}>
            <circleGeometry args={[0.06, 16]} />
            <meshBasicMaterial color={PALETTE.mutedGold} />
          </mesh>
          {["Saved", "Pending", "Applied"].map((stLabel, idx) => (
            <Text
              key={stLabel}
              font={PLAYFAIR_BOLD_WOFF}
              fontSize={0.115}
              color={idx === 2 ? PALETTE.hallMutedGold : PALETTE.void}
              position={[-1.05 + idx * 1.05, -0.22, 0.01]}
              anchorX="center"
              anchorY="middle"
              material-depthWrite={false}
              onSync={handleTitleSync}
            >
              {stLabel}
            </Text>
          ))}
        </group>
      </group>

      {/* BAY 4: S6 FACTS (architectural hairline progress rail matching Hall framing) */}
      <group position={[STATION_ANCHOR_X.station4, 0, HALL_WALL_Z + 0.08]}>
        <mesh position={[0, -1.25, 0]}>
          <planeGeometry args={[3.0, 0.012]} />
          <meshBasicMaterial color={PALETTE.void} transparent opacity={0.16} />
        </mesh>
        <mesh ref={s4BarRef} position={[0, -1.25, 0.01]}>
          <planeGeometry args={[1, 0.022]} />
          <meshBasicMaterial color={PALETTE.mutedGold} />
        </mesh>
      </group>
    </group>
  );
}
