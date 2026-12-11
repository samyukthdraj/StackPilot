import * as THREE from "three";

export type WaypointName =
  | "hero"
  | "lift"
  | "liftEnd"
  | "score"
  | "scoreEnd"
  | "match"
  | "doorApproach"
  | "dwellStart"
  | "threshold"
  | "dwellEnd"
  | "hallEntry"
  | "station1"
  | "station2"
  | "station3";

export interface ComputedWaypoint {
  name: WaypointName;
  progress: number;
  u: number;
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
}

export interface SpeedSample {
  p: number;
  u: number;
  speed: number;
}

export const DOOR_THRESHOLD_Z = -9.55;
export const CORNER_RADIUS = 2.5;
export const HALL_CAMERA_Z = -12.4;
export const HALL_WALL_Z = -16.8;
export const STATION_PITCH = 4.4;
export const STATION_ANCHOR_X = {
  station1: 15.0,
  station2: 19.4,
  station3: 23.8,
} as const;

/**
 * Constant-y quarter-circle arc of radius 2.5 connecting the -z threshold line
 * smoothly into the +x Hall lateral track with C1 tangent continuity.
 */
class HallCornerArcCurve extends THREE.Curve<THREE.Vector3> {
  private readonly centerX: number;
  private readonly centerZ: number;
  private readonly radius: number;
  private readonly y: number;

  constructor(centerX: number, centerZ: number, radius: number, y = 0) {
    super();
    this.centerX = centerX;
    this.centerZ = centerZ;
    this.radius = radius;
    this.y = y;
  }

  override getPoint(
    t: number,
    optionalTarget = new THREE.Vector3(),
  ): THREE.Vector3 {
    const phi = THREE.MathUtils.clamp(t, 0, 1) * (Math.PI * 0.5);
    const x = this.centerX - this.radius * Math.cos(phi);
    const z = this.centerZ - this.radius * Math.sin(phi);
    return optionalTarget.set(x, this.y, z);
  }
}

function findBestUOnSubCurve(
  curve: THREE.Curve<THREE.Vector3>,
  target: THREE.Vector3,
  samples = 500,
): number {
  let bestT = 0;
  let bestDistSq = Infinity;
  const candidate = new THREE.Vector3();

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    curve.getPointAt(t, candidate);
    const dSq = candidate.distanceToSquared(target);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestT = t;
    }
  }

  let lo = Math.max(0, bestT - 1 / samples);
  let hi = Math.min(1, bestT + 1 / samples);
  for (let iter = 0; iter < 18; iter++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    const d1 = curve.getPointAt(m1, candidate).distanceToSquared(target);
    const d2 = curve.getPointAt(m2, candidate).distanceToSquared(target);
    if (d1 < d2) {
      hi = m2;
    } else {
      lo = m1;
    }
  }

  return (lo + hi) * 0.5;
}

export interface FilmCameraPath {
  curvePath: THREE.CurvePath<THREE.Vector3>;
  lookCurve: THREE.CatmullRomCurve3;
  waypoints: readonly ComputedWaypoint[];
  waypointMap: Record<WaypointName, ComputedWaypoint>;
  totalLength: number;
  evaluateLookAt: (u: number, out?: THREE.Vector3) => THREE.Vector3;
}

let cachedFilmPath: FilmCameraPath | null = null;

/**
 * Builds the single continuous camera path once and computes arc-length `u`
 * dynamically for every named waypoint.
 */
export function getFilmCameraPath(): FilmCameraPath {
  if (cachedFilmPath) return cachedFilmPath;

  const pHero = new THREE.Vector3(-0.08, 0.12, 6.7);
  const pLift = new THREE.Vector3(0.14, 0.19, 6.78);
  const pLiftEnd = new THREE.Vector3(0.32, 0.25, 6.85);
  const pScore = new THREE.Vector3(4.35, 0.25, 6.4);
  const pScoreEnd = new THREE.Vector3(5.35, 0.28, 6.1);
  const pMatch = new THREE.Vector3(9.6, 0.72, 1.4);
  const pDoorApproach = new THREE.Vector3(12.0, 0.05, -6.2);
  const pDwellStart = new THREE.Vector3(12.0, 0.0, -9.2);
  const pThreshold = new THREE.Vector3(12.0, 0.0, DOOR_THRESHOLD_Z);
  const pCornerStart = new THREE.Vector3(12.0, 0.0, -9.9);
  const pCornerEnd = new THREE.Vector3(
    12.0 + CORNER_RADIUS,
    0.0,
    -9.9 - CORNER_RADIUS,
  );
  const pStation1 = new THREE.Vector3(
    STATION_ANCHOR_X.station1,
    0.0,
    HALL_CAMERA_Z,
  );
  const pStation2 = new THREE.Vector3(
    STATION_ANCHOR_X.station2,
    0.0,
    HALL_CAMERA_Z,
  );
  const pStation3 = new THREE.Vector3(
    STATION_ANCHOR_X.station3,
    0.0,
    HALL_CAMERA_Z,
  );

  // Segment 1: Void approach spline ending strictly collinear along -Z into the corner
  const voidSpline = new THREE.CatmullRomCurve3(
    [
      pHero,
      pLift,
      pLiftEnd,
      pScore,
      pScoreEnd,
      pMatch,
      pDoorApproach,
      pDwellStart,
      pThreshold,
      pCornerStart,
    ],
    false,
    "centripetal",
    0.5,
  );

  // Segment 2: Explicit circular arc (R = 2.50, y = 0) turning -Z -> +X
  const cornerArc = new HallCornerArcCurve(
    12.0 + CORNER_RADIUS,
    -9.9,
    CORNER_RADIUS,
    0.0,
  );

  // Segment 3: Straight lateral truck line through Stations 1, 2, ending at Station 3
  const hallLine = new THREE.LineCurve3(pCornerEnd, pStation3);

  const curvePath = new THREE.CurvePath<THREE.Vector3>();
  curvePath.add(voidSpline);
  curvePath.add(cornerArc);
  curvePath.add(hallLine);

  const lenVoid = voidSpline.getLength();
  const lenArc = cornerArc.getLength();
  const lenHall = hallLine.getLength();
  const totalLength = lenVoid + lenArc + lenHall;

  const toGlobalUVoid = (target: THREE.Vector3) =>
    (findBestUOnSubCurve(voidSpline, target) * lenVoid) / totalLength;

  const toGlobalUHall = (stationX: number) => {
    const hallRatio = (stationX - pCornerEnd.x) / (pStation3.x - pCornerEnd.x);
    return (lenVoid + lenArc + hallRatio * lenHall) / totalLength;
  };

  const rawWaypoints: Array<{
    name: WaypointName;
    progress: number;
    u: number;
    lookAt: THREE.Vector3;
  }> = [
    {
      name: "hero",
      progress: 0.0,
      u: 0,
      lookAt: new THREE.Vector3(0.0, -0.05, 0.0),
    },
    {
      name: "lift",
      progress: 0.13,
      u: toGlobalUVoid(pLift),
      lookAt: new THREE.Vector3(0.02, -0.02, 0.0),
    },
    {
      name: "liftEnd",
      progress: 0.2,
      u: toGlobalUVoid(pLiftEnd),
      lookAt: new THREE.Vector3(0.05, 0.0, 0.0),
    },
    {
      name: "score",
      progress: 0.27,
      u: toGlobalUVoid(pScore),
      lookAt: new THREE.Vector3(4.95, 0.05, -1.2),
    },
    {
      name: "scoreEnd",
      progress: 0.34,
      u: toGlobalUVoid(pScoreEnd),
      lookAt: new THREE.Vector3(5.05, 0.05, -1.25),
    },
    {
      name: "match",
      progress: 0.44,
      u: toGlobalUVoid(pMatch),
      lookAt: new THREE.Vector3(11.8, 0.08, -9.5),
    },
    {
      name: "doorApproach",
      progress: 0.55,
      u: toGlobalUVoid(pDoorApproach),
      lookAt: new THREE.Vector3(12.0, 0.0, -12.0),
    },
    {
      name: "dwellStart",
      progress: 0.605,
      u: toGlobalUVoid(pDwellStart),
      lookAt: new THREE.Vector3(12.0, 0.0, -15.2),
    },
    {
      name: "threshold",
      progress: 0.62,
      u: toGlobalUVoid(pThreshold),
      lookAt: new THREE.Vector3(12.0, 0.0, HALL_WALL_Z),
    },
    {
      name: "dwellEnd",
      progress: 0.635,
      u: lenVoid / totalLength,
      lookAt: new THREE.Vector3(12.4, 0.0, HALL_WALL_Z),
    },
    {
      name: "hallEntry",
      progress: 0.67,
      u: (lenVoid + lenArc) / totalLength,
      lookAt: new THREE.Vector3(14.7, 0.0, HALL_WALL_Z),
    },
    {
      name: "station1",
      progress: 0.70,
      u: toGlobalUHall(pStation1.x),
      lookAt: new THREE.Vector3(pStation1.x + 0.3, 0.0, HALL_WALL_Z),
    },
    {
      name: "station2",
      progress: 0.80,
      u: toGlobalUHall(pStation2.x),
      lookAt: new THREE.Vector3(pStation2.x + 0.3, 0.0, HALL_WALL_Z),
    },
    {
      name: "station3",
      progress: 0.90,
      u: 1.0,
      lookAt: new THREE.Vector3(pStation3.x + 0.3, 0.0, HALL_WALL_Z),
    },
  ];

  const waypoints: ComputedWaypoint[] = rawWaypoints.map((item) => ({
    name: item.name,
    progress: item.progress,
    u: THREE.MathUtils.clamp(item.u, 0, 1),
    position: curvePath.getPointAt(THREE.MathUtils.clamp(item.u, 0, 1)),
    lookAt: item.lookAt,
  }));

  const waypointMap = {} as Record<WaypointName, ComputedWaypoint>;
  waypoints.forEach((wp) => {
    waypointMap[wp.name] = wp;
  });

  const lookCurve = new THREE.CatmullRomCurve3(
    waypoints.map((wp) => wp.lookAt),
    false,
    "centripetal",
    0.5,
  );

  // Piece-wise lookup matching exact computed u values so look targets stay locked to camera u
  const evaluateLookAt = (u: number, out = new THREE.Vector3()): THREE.Vector3 => {
    const clampedU = THREE.MathUtils.clamp(u, 0, 1);
    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      if (clampedU <= b.u || i === waypoints.length - 2) {
        const span = b.u - a.u;
        const localT = span > 1e-6 ? THREE.MathUtils.clamp((clampedU - a.u) / span, 0, 1) : 0;
        const smoothT = localT * localT * (3 - 2 * localT);
        return out.copy(a.lookAt).lerp(b.lookAt, smoothT);
      }
    }
    return out.copy(waypoints[waypoints.length - 1].lookAt);
  };

  cachedFilmPath = {
    curvePath,
    lookCurve,
    waypoints,
    waypointMap,
    totalLength,
    evaluateLookAt,
  };

  return cachedFilmPath;
}

/**
 * Verifies waypoint precision invariants in development.
 */
export function runCameraPathAssertions(
  sampleCameraU: (p: number) => number,
): string[] {
  const { curvePath, waypointMap } = getFilmCameraPath();
  const warnings: string[] = [];

  const uAtThreshold = sampleCameraU(0.62);
  const posThreshold = curvePath.getPointAt(uAtThreshold);
  if (Math.abs(posThreshold.z - DOOR_THRESHOLD_Z) > 0.05) {
    warnings.push(
      `Threshold Z mismatch at p=0.62: got ${posThreshold.z.toFixed(3)}, expected ${DOOR_THRESHOLD_Z}`,
    );
  }

  const speedBefore =
    (sampleCameraU(0.6) - sampleCameraU(0.56)) / (0.6 - 0.56);
  const speedAtDwell =
    (sampleCameraU(0.635) - sampleCameraU(0.605)) / (0.635 - 0.605);
  if (speedAtDwell >= speedBefore) {
    warnings.push(
      `Threshold dwell speed (${speedAtDwell.toFixed(3)}) is not lower than approach speed (${speedBefore.toFixed(3)})`,
    );
  }

  const holdChecks: Array<[string, number, number]> = [
    ["Station 1", 0.73, waypointMap.station1.position.x],
    ["Station 2", 0.83, waypointMap.station2.position.x],
    ["Station 3", 0.94, waypointMap.station3.position.x],
  ];

  holdChecks.forEach(([label, p, expectedX]) => {
    const pos = curvePath.getPointAt(sampleCameraU(p));
    if (Math.abs(pos.x - expectedX) > 1e-2) {
      warnings.push(
        `${label} hold x mismatch at p=${p}: got ${pos.x.toFixed(3)}, expected ${expectedX.toFixed(3)}`,
      );
    }
  });

  if (warnings.length > 0 && process.env.NODE_ENV === "development") {
    console.warn("[WordsMatterFilm] Camera path assertion failure:", warnings);
  }

  return warnings;
}
