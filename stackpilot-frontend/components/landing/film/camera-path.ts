import * as THREE from "three";
import {
  CTA_CAMERA_Z,
  CTA_THEME,
  GOLD_PROGRESS,
  HALL_CAMERA_Z,
  HALL_WALL_Z,
  JOB_WALL_CENTER_X,
  M1_MAX_PROGRESS,
  RETURN_SHEET_CENTER,
  STATION_ANCHOR_X,
  scaleFilmP,
} from "./constants";

export type WaypointName =
  | "hero"
  | "heroEnd"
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
  | "station3"
  | "station4"
  | "ctaDusk";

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
export { HALL_CAMERA_Z, HALL_WALL_Z, STATION_ANCHOR_X };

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
 * Single continuous C1 camera path across Void, Door threshold, rounded corner (R=2.5),
 * and three Hall stations ending at Station 3 anchor.
 */
export function getFilmCameraPath(): FilmCameraPath {
  if (cachedFilmPath) return cachedFilmPath;

  const pHero = new THREE.Vector3(-0.38, 0.1, 6.95);
  const pHeroEnd = new THREE.Vector3(0.32, 0.16, 6.65);
  const pLift = new THREE.Vector3(0.72, 0.22, 7.15);
  const pLiftEnd = new THREE.Vector3(1.15, 0.26, 7.25);
  const pScore = new THREE.Vector3(3.85, 0.2, 6.65);
  const pScoreEnd = new THREE.Vector3(6.25, 0.42, 5.1);
  const pMatch = new THREE.Vector3(9.8, 0.45, 0.8);
  const pDoorApproach = new THREE.Vector3(JOB_WALL_CENTER_X, 0.04, -5.8);
  const pDwellStart = new THREE.Vector3(JOB_WALL_CENTER_X, 0.0, -9.2);
  const pThreshold = new THREE.Vector3(JOB_WALL_CENTER_X, 0.0, DOOR_THRESHOLD_Z);
  const pCornerStart = new THREE.Vector3(JOB_WALL_CENTER_X, 0.0, -9.9);
  const pCornerEnd = new THREE.Vector3(
    JOB_WALL_CENTER_X + CORNER_RADIUS,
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
  const pStation4 = new THREE.Vector3(
    STATION_ANCHOR_X.station4,
    0.0,
    HALL_CAMERA_Z,
  );
  const pCtaDusk = new THREE.Vector3(
    RETURN_SHEET_CENTER[0],
    RETURN_SHEET_CENTER[1],
    CTA_CAMERA_Z,
  );

  // Segment 1: Void approach spline collinear along -Z into the corner
  const voidSpline = new THREE.CatmullRomCurve3(
    [
      pHero,
      pHeroEnd,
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
    JOB_WALL_CENTER_X + CORNER_RADIUS,
    -9.9,
    CORNER_RADIUS,
    0.0,
  );

  // Segment 3: Straight lateral truck line through Stations 1, 2, 3 and Bay 4 Facts
  const hallLine = new THREE.LineCurve3(pCornerEnd, pStation4);

  // Segment 4: Smooth C1 cubic Bezier arc climbing out of Hall above ceiling before pulling back into Dusk CTA
  const duskArc = new THREE.CubicBezierCurve3(
    pStation4,
    new THREE.Vector3(STATION_ANCHOR_X.station4 + 4.8, 0.0, HALL_CAMERA_Z),
    new THREE.Vector3(37.2, 5.4, -11.2),
    pCtaDusk,
  );

  const curvePath = new THREE.CurvePath<THREE.Vector3>();
  curvePath.add(voidSpline);
  curvePath.add(cornerArc);
  curvePath.add(hallLine);
  curvePath.add(duskArc);

  const lenVoid = voidSpline.getLength();
  const lenArc = cornerArc.getLength();
  const lenHall = hallLine.getLength();
  const lenDusk = duskArc.getLength();
  const totalLength = lenVoid + lenArc + lenHall + lenDusk;

  const toGlobalUVoid = (target: THREE.Vector3) =>
    (findBestUOnSubCurve(voidSpline, target) * lenVoid) / totalLength;

  const toGlobalUHall = (stationX: number) => {
    const hallRatio = (stationX - pCornerEnd.x) / (pStation4.x - pCornerEnd.x);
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
      lookAt: new THREE.Vector3(0.02, -0.05, 0.0),
    },
    {
      name: "heroEnd",
      progress: scaleFilmP(0.025),
      u: toGlobalUVoid(pHeroEnd),
      lookAt: new THREE.Vector3(-0.2, -0.03, 0.0),
    },
    {
      name: "lift",
      progress: scaleFilmP(0.11),
      u: toGlobalUVoid(pLift),
      lookAt: new THREE.Vector3(-0.08, 0.0, 0.0),
    },
    {
      name: "liftEnd",
      progress: scaleFilmP(0.205),
      u: toGlobalUVoid(pLiftEnd),
      lookAt: new THREE.Vector3(0.05, 0.02, 0.0),
    },
    {
      name: "score",
      progress: scaleFilmP(0.275),
      u: toGlobalUVoid(pScore),
      lookAt: new THREE.Vector3(4.95, 0.0, -1.2),
    },
    {
      name: "scoreEnd",
      progress: M1_MAX_PROGRESS,
      u: toGlobalUVoid(pScoreEnd),
      lookAt: new THREE.Vector3(5.1, -0.02, -1.2),
    },
    {
      name: "match",
      progress: scaleFilmP(0.42),
      u: toGlobalUVoid(pMatch),
      lookAt: new THREE.Vector3(JOB_WALL_CENTER_X, 0.05, -10.45),
    },
    {
      name: "doorApproach",
      progress: scaleFilmP(0.54),
      u: toGlobalUVoid(pDoorApproach),
      lookAt: new THREE.Vector3(JOB_WALL_CENTER_X, 0.0, -12.8),
    },
    {
      name: "dwellStart",
      progress: scaleFilmP(0.605),
      u: toGlobalUVoid(pDwellStart),
      lookAt: new THREE.Vector3(JOB_WALL_CENTER_X, 0.0, -15.4),
    },
    {
      name: "threshold",
      progress: scaleFilmP(0.62),
      u: toGlobalUVoid(pThreshold),
      lookAt: new THREE.Vector3(JOB_WALL_CENTER_X, 0.0, HALL_WALL_Z),
    },
    {
      name: "dwellEnd",
      progress: scaleFilmP(0.635),
      u: lenVoid / totalLength,
      lookAt: new THREE.Vector3(JOB_WALL_CENTER_X + 0.5, 0.0, HALL_WALL_Z),
    },
    {
      name: "hallEntry",
      progress: scaleFilmP(0.66),
      u: (lenVoid + lenArc) / totalLength,
      lookAt: new THREE.Vector3(pStation1.x, 0.0, HALL_WALL_Z),
    },
    {
      name: "station1",
      progress: scaleFilmP(0.692),
      u: toGlobalUHall(pStation1.x),
      lookAt: new THREE.Vector3(pStation1.x, 0.0, HALL_WALL_Z),
    },
    {
      name: "station2",
      progress: scaleFilmP(0.75),
      u: toGlobalUHall(pStation2.x),
      lookAt: new THREE.Vector3(pStation2.x, 0.0, HALL_WALL_Z),
    },
    {
      name: "station3",
      progress: scaleFilmP(0.808),
      u: toGlobalUHall(pStation3.x),
      lookAt: new THREE.Vector3(pStation3.x, 0.0, HALL_WALL_Z),
    },
    {
      name: "station4",
      progress: scaleFilmP(0.868),
      u: (lenVoid + lenArc + lenHall) / totalLength,
      lookAt: new THREE.Vector3(pStation4.x, 0.0, HALL_WALL_Z),
    },
    {
      name: "ctaDusk",
      progress: CTA_THEME === "gold" ? GOLD_PROGRESS.goldPlateauStart : 0.939,
      u: (lenVoid + lenArc + lenHall + lenDusk) / totalLength,
      lookAt: new THREE.Vector3(
        RETURN_SHEET_CENTER[0],
        RETURN_SHEET_CENTER[1],
        RETURN_SHEET_CENTER[2],
      ),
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

  const duskMidU = (lenVoid + lenArc + lenHall + lenDusk * 0.62) / totalLength;
  const duskMidLook = new THREE.Vector3(34.2, 2.2, -17.2);
  const st4Waypoint = waypoints[waypoints.length - 2];
  const ctaWaypoint = waypoints[waypoints.length - 1];

  const evaluateLookAt = (u: number, out = new THREE.Vector3()): THREE.Vector3 => {
    const clampedU = THREE.MathUtils.clamp(u, 0, 1);
    if (clampedU > st4Waypoint.u) {
      if (clampedU <= duskMidU) {
        const span = Math.max(1e-6, duskMidU - st4Waypoint.u);
        const t = THREE.MathUtils.clamp((clampedU - st4Waypoint.u) / span, 0, 1);
        const smoothT = t * t * (3 - 2 * t);
        return out.copy(st4Waypoint.lookAt).lerp(duskMidLook, smoothT);
      }
      const span = Math.max(1e-6, ctaWaypoint.u - duskMidU);
      const t = THREE.MathUtils.clamp((clampedU - duskMidU) / span, 0, 1);
      const smoothT = t * t * (3 - 2 * t);
      return out.copy(duskMidLook).lerp(ctaWaypoint.lookAt, smoothT);
    }

    for (let i = 0; i < waypoints.length - 2; i++) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      if (clampedU <= b.u || i === waypoints.length - 3) {
        const span = b.u - a.u;
        const localT = span > 1e-6 ? THREE.MathUtils.clamp((clampedU - a.u) / span, 0, 1) : 0;
        const smoothT = localT * localT * (3 - 2 * localT);
        return out.copy(a.lookAt).lerp(b.lookAt, smoothT);
      }
    }
    return out.copy(ctaWaypoint.lookAt);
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

export function runCameraPathAssertions(
  sampleCameraU: (p: number) => number,
): string[] {
  const { curvePath, waypointMap } = getFilmCameraPath();
  const warnings: string[] = [];

  const pThreshold = scaleFilmP(0.62);
  const uAtThreshold = sampleCameraU(pThreshold);
  const posThreshold = curvePath.getPointAt(uAtThreshold);
  if (Math.abs(posThreshold.z - DOOR_THRESHOLD_Z) > 0.05) {
    warnings.push(
      `Threshold Z mismatch at p=${pThreshold.toFixed(3)}: got ${posThreshold.z.toFixed(3)}, expected ${DOOR_THRESHOLD_Z}`,
    );
  }

  const pSpeedA = scaleFilmP(0.56);
  const pSpeedB = scaleFilmP(0.6);
  const pDwellA = scaleFilmP(0.605);
  const pDwellB = scaleFilmP(0.635);
  const speedBefore =
    (sampleCameraU(pSpeedB) - sampleCameraU(pSpeedA)) / (pSpeedB - pSpeedA);
  const speedAtDwell =
    (sampleCameraU(pDwellB) - sampleCameraU(pDwellA)) / (pDwellB - pDwellA);
  if (speedAtDwell >= speedBefore) {
    warnings.push(
      `Threshold dwell speed (${speedAtDwell.toFixed(3)}) is not lower than approach speed (${speedBefore.toFixed(3)})`,
    );
  }

  const holdChecks: Array<[string, number, number]> = [
    ["Station 1", scaleFilmP(0.692), waypointMap.station1.position.x],
    ["Station 2", scaleFilmP(0.75), waypointMap.station2.position.x],
    ["Station 3", scaleFilmP(0.808), waypointMap.station3.position.x],
    ["Station 4 Stats", scaleFilmP(0.868), waypointMap.station4.position.x],
    [
      "CTA Dusk",
      CTA_THEME === "gold" ? GOLD_PROGRESS.goldPlateauStart : 0.939,
      waypointMap.ctaDusk.position.x,
    ],
    [
      "End Card",
      CTA_THEME === "gold" ? 0.97 : 0.975,
      waypointMap.ctaDusk.position.x,
    ],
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
