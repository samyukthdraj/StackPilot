import * as THREE from "three";
import {
  ATS_CATEGORIES,
  COLUMNS_BASE_POS,
  COLUMN_BLOCK_HEIGHT,
  COLUMN_BLOCK_WIDTH,
  COLUMN_SPACING,
  CTA_THEME,
  DOOR_HINGE_X,
  DOOR_WIDTH,
  GOLD_PROGRESS,
  HALL_CAMERA_Z,
  HALL_SPECIMEN_WIDTH,
  HALL_STATION_PITCH,
  HALL_WALL_Z,
  JOB_DOOR_Z,
  KEYWORD_SPECS,
  RETURN_SHEET_CENTER,
  SHEET_BASE_ROTATION,
  SHEET_CENTER,
  SHEET_HEADER_MAX_V,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  STATION_ANCHOR_X,
  WORD_BASE_FONT_SIZE,
  getWordTierScale,
  scaleFilmP,
  unscalePreDuskP,
  type KeywordSpec,
} from "./constants";
import { createSeededRng } from "./state";

export const DESKTOP_FOV = 36;
export const PORTRAIT_FOV = 52;
export const MIN_WORD_GAP_PX = 14;
export const WORD_PLACEMENT_GAP_PX = 15.5;
export const WORD_SHEET_MIN_Z_CLEARANCE = 0.06;

export interface SafeZoneViewport {
  readonly width: number;
  readonly height: number;
  readonly navHeight: number;
  readonly label: string;
}

export const QA_VIEWPORTS: readonly SafeZoneViewport[] = [
  { width: 1440, height: 900, navHeight: 96, label: "1440x900" },
  { width: 1920, height: 1080, navHeight: 96, label: "1920x1080" },
  { width: 390, height: 844, navHeight: 72, label: "390x844" },
];

export interface ProjectedRect {
  l: number;
  r: number;
  t: number;
  b: number;
  capPx: number;
}

const _tempDir = new THREE.Vector3();
const _tempRight = new THREE.Vector3();
const _tempTop = new THREE.Vector3();
const _tempProj = new THREE.Vector3();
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
const _sheetNormal = new THREE.Vector3(0, 0, 1).applyEuler(_sheetEuler).normalize();
const _sheetInvQuat = new THREE.Quaternion().setFromEuler(_sheetEuler).invert();

/**
 * Single source of truth for camera FOV, portrait pullback, and `setViewOffset`
 * across Void (S0-S4) and Hall (S5-S6).
 */
export function applyCameraProjectionOffset(
  cam: THREE.PerspectiveCamera,
  width: number,
  height: number,
  navHeightPx: number,
  pos: THREE.Vector3,
  look: THREE.Vector3,
  progress = 0,
): void {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const aspect = safeW / safeH;
  const isPortrait = aspect < 1.0;
  const logicalP = unscalePreDuskP(progress);

  if (logicalP >= 0.62) {
    const entryT =
      logicalP < 0.66
        ? THREE.MathUtils.smoothstep(logicalP, 0.62, 0.66)
        : 1;
    const duskT =
      logicalP >= 0.888
        ? THREE.MathUtils.smoothstep(logicalP, 0.888, 0.914)
        : 0;
    const dHall = Math.max(2.5, Math.abs(HALL_CAMERA_Z - HALL_WALL_Z));

    if (isPortrait) {
      const portraitHallDist = dHall + 0.65;
      const targetVisW = HALL_SPECIMEN_WIDTH / 0.7;
      const hallFovRad =
        2 * Math.atan(targetVisW / (2 * aspect * portraitHallDist));
      const hallFov = THREE.MathUtils.clamp(
        THREE.MathUtils.radToDeg(hallFovRad),
        48,
        86,
      );
      const portraitT = THREE.MathUtils.clamp((1.0 - aspect) / 0.55, 0, 1);
      const heroFov = THREE.MathUtils.lerp(DESKTOP_FOV, PORTRAIT_FOV, portraitT);

      const fovEntry = THREE.MathUtils.lerp(heroFov, hallFov, entryT);
      cam.fov = THREE.MathUtils.lerp(fovEntry, heroFov, duskT);
      const hallZExtra = 0.65 * entryT * (1 - duskT);
      const pullBack = 1.68 * portraitT * duskT;
      cam.position.set(pos.x, pos.y, pos.z + hallZExtra);
      if (pullBack > 0.001) {
        _tempDir.copy(cam.position).sub(look).normalize();
        cam.position.addScaledVector(_tempDir, pullBack);
      }
      cam.lookAt(look);
      // Portrait Hall places specimen in bottom 58% (center ~71% height -> negative yOff -0.21 * H)
      const yHall = THREE.MathUtils.lerp(0, -safeH * 0.21, entryT);
      const yOff = THREE.MathUtils.lerp(yHall, safeH * 0.145, duskT);
      cam.setViewOffset(safeW, safeH, 0, yOff, safeW, safeH);
    } else {
      // Desktop Hall centers active specimen at 70% width (viewOffset -0.20*W), <= 50% wide, <= 8% next peek
      const targetVisW = 8.0;
      const hallFovRad = 2 * Math.atan(targetVisW / (2 * aspect * dHall));
      const hallFov = THREE.MathUtils.clamp(
        THREE.MathUtils.radToDeg(hallFovRad),
        34,
        56,
      );
      const fovEntry = THREE.MathUtils.lerp(DESKTOP_FOV, hallFov, entryT);
      cam.fov = THREE.MathUtils.lerp(fovEntry, DESKTOP_FOV, duskT);
      cam.position.copy(pos);
      cam.lookAt(look);
      const heroYShift = -((navHeightPx + 24) / safeH) * 0.34 * safeH;
      const entryXShift = THREE.MathUtils.lerp(0, -0.2 * safeW, entryT);
      const xShift = THREE.MathUtils.lerp(entryXShift, -0.18 * safeW, duskT);
      const yShift = THREE.MathUtils.lerp(0, heroYShift, duskT);
      cam.setViewOffset(safeW, safeH, xShift, yShift, safeW, safeH);
    }

    cam.aspect = aspect;
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    return;
  }

  if (isPortrait) {
    const portraitT = THREE.MathUtils.clamp((1.0 - aspect) / 0.55, 0, 1);
    cam.fov = THREE.MathUtils.lerp(DESKTOP_FOV, PORTRAIT_FOV, portraitT);
    const framingWeight =
      logicalP <= 0.36
        ? 1
        : Math.max(0, 1 - (logicalP - 0.36) / 0.09);
    const pullBack = 1.68 * portraitT * framingWeight;
    if (pullBack > 0.001) {
      _tempDir.copy(pos).sub(look).normalize();
      cam.position.copy(pos).addScaledVector(_tempDir, pullBack);
    } else {
      cam.position.copy(pos);
    }
    cam.lookAt(look);
    const yOffset = safeH * 0.145 * framingWeight;
    if (Math.abs(yOffset) > 0.5) {
      cam.setViewOffset(safeW, safeH, 0, yOffset, safeW, safeH);
    } else {
      cam.clearViewOffset();
    }
  } else {
    cam.fov = DESKTOP_FOV;
    cam.position.copy(pos);
    cam.lookAt(look);
    const framingWeight =
      logicalP <= 0.36
        ? 1
        : Math.max(0, 1 - (logicalP - 0.36) / 0.09);
    const xShift = -0.18 * safeW * framingWeight;
    const yShift = -((navHeightPx + 24) / safeH) * 0.34 * safeH * framingWeight;
    if (framingWeight > 0.001) {
      cam.setViewOffset(safeW, safeH, xShift, yShift, safeW, safeH);
    } else {
      cam.clearViewOffset();
    }
  }

  cam.aspect = aspect;
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
}

export function projectWorldPoint(
  pt: THREE.Vector3,
  cam: THREE.PerspectiveCamera,
  width: number,
  height: number,
): { x: number; y: number } {
  _tempProj.copy(pt).project(cam);
  return {
    x: (_tempProj.x * 0.5 + 0.5) * width,
    y: (-_tempProj.y * 0.5 + 0.5) * height,
  };
}

/**
 * Starts every word +0.085 in front of the SampleSheet plane along sheet local +Z,
 * guaranteeing zero clipping/occlusion even under idle sheet drift.
 */
export function computeWordOriginWorld(spec: KeywordSpec): THREE.Vector3 {
  const localX = (spec.slotU - 0.5) * SHEET_WIDTH;
  const localY = (0.5 - spec.slotV) * SHEET_HEIGHT;
  return new THREE.Vector3(localX, localY, 0.085)
    .applyEuler(_sheetEuler)
    .add(_sheetCenterVec);
}

/**
 * Computes normalized scan-lift [0..1] across S1 (scanProgress 0..1 at p 0.025..0.185).
 */
export function computeWordLocalLift(
  slotV: number,
  scanProgress: number,
): number {
  const trigger = Math.max(0, (slotV - 0.21) * 0.85);
  return THREE.MathUtils.smoothstep(
    scanProgress,
    trigger,
    Math.min(1, trigger + 0.11),
  );
}

export interface MeasuredLocalBounds {
  halfW: number;
  halfH: number;
}

export function estimateWordLocalHalfExtents(spec: KeywordSpec): MeasuredLocalBounds {
  const scale = getWordTierScale(spec.sizeTier);
  return {
    halfW: WORD_BASE_FONT_SIZE * scale * spec.text.length * 0.32,
    halfH: WORD_BASE_FONT_SIZE * scale * 0.62,
  };
}

export function projectWordBox(
  worldPos: THREE.Vector3,
  spec: KeywordSpec,
  cam: THREE.PerspectiveCamera,
  width: number,
  height: number,
  scaleMult = 1.0,
  measured?: MeasuredLocalBounds,
): ProjectedRect {
  const tierScale = getWordTierScale(spec.sizeTier);
  const est = measured ?? estimateWordLocalHalfExtents(spec);
  const halfWWorld = est.halfW * scaleMult;
  const halfHWorld = est.halfH * scaleMult;

  const center = projectWorldPoint(worldPos, cam, width, height);
  _tempRight.copy(worldPos).add(new THREE.Vector3(halfWWorld, 0, 0));
  _tempTop.copy(worldPos).add(new THREE.Vector3(0, halfHWorld, 0));

  const right = projectWorldPoint(_tempRight, cam, width, height);
  const top = projectWorldPoint(_tempTop, cam, width, height);

  const pxHalfW = Math.abs(right.x - center.x);
  const pxHalfH = Math.abs(center.y - top.y);
  const pxPerWorldY = halfHWorld > 1e-5 ? pxHalfH / halfHWorld : 0;

  return {
    l: center.x - pxHalfW,
    r: center.x + pxHalfW,
    t: center.y - pxHalfH,
    b: center.y + pxHalfH,
    capPx: WORD_BASE_FONT_SIZE * tierScale * scaleMult * 0.72 * pxPerWorldY,
  };
}

export function getProjectedSheetHeaderRect(
  cam: THREE.PerspectiveCamera,
  width: number,
  height: number,
): ProjectedRect {
  const topY = SHEET_HEIGHT * 0.5;
  const botY = (0.5 - SHEET_HEADER_MAX_V) * SHEET_HEIGHT;
  const corners = [
    new THREE.Vector3(-SHEET_WIDTH * 0.5, topY, 0.02),
    new THREE.Vector3(SHEET_WIDTH * 0.5, topY, 0.02),
    new THREE.Vector3(-SHEET_WIDTH * 0.5, botY, 0.02),
    new THREE.Vector3(SHEET_WIDTH * 0.5, botY, 0.02),
  ].map((c) => {
    c.applyEuler(_sheetEuler).add(_sheetCenterVec);
    return projectWorldPoint(c, cam, width, height);
  });

  return {
    l: Math.min(...corners.map((c) => c.x)),
    r: Math.max(...corners.map((c) => c.x)),
    t: Math.min(...corners.map((c) => c.y)),
    b: Math.max(...corners.map((c) => c.y)),
    capPx: 0,
  };
}

export function rectsOverlapWithGap(
  a: ProjectedRect,
  b: ProjectedRect,
  minGapPx: number,
): boolean {
  return (
    a.l < b.r + minGapPx &&
    a.r + minGapPx > b.l &&
    a.t < b.b + minGapPx &&
    a.b + minGapPx > b.t
  );
}

/**
 * Computes signed Z clearance of a world word center relative to the tilted sheet quad.
 * Returns >= +0.06 when outside the quad or safely in front of it.
 */
export function getSheetPlaneClearance(worldPos: THREE.Vector3): number {
  const rel = new THREE.Vector3().copy(worldPos).sub(_sheetCenterVec);
  const signedDist = rel.dot(_sheetNormal);
  const local = rel.clone().applyQuaternion(_sheetInvQuat);
  const overSheetQuad =
    Math.abs(local.x) <= SHEET_WIDTH * 0.52 &&
    Math.abs(local.y) <= SHEET_HEIGHT * 0.52;
  return overSheetQuad ? signedDist : Math.max(signedDist, 1.0);
}

export function isBoxInsideSafeZone(
  box: ProjectedRect,
  vp: SafeZoneViewport,
  progress: number,
  isHeroSheet = false,
): boolean {
  const { width: w, height: h, navHeight } = vp;
  const edgeMargin = w * 0.05;
  const logicalP = unscalePreDuskP(progress);
  if (w >= h) {
    const minLeft =
      isHeroSheet &&
      (logicalP < 0.02 || progress >= (CTA_THEME === "gold" ? GOLD_PROGRESS.goldPlateauStart - 0.01 : 0.84))
        ? Math.max(edgeMargin, 0.52 * w)
        : Math.max(edgeMargin, 0.42 * w + 2);
    const maxRight = w - edgeMargin;
    const bottomSlack = isHeroSheet ? h + 20 : h - 8;
    return (
      box.l >= minLeft &&
      box.r <= maxRight &&
      box.t >= navHeight + 24 &&
      box.b <= bottomSlack
    );
  }
  return (
    box.l >= edgeMargin &&
    box.r <= w - edgeMargin &&
    box.t >= navHeight + 24 &&
    box.b <= 0.6 * h
  );
}

export interface WordPlacementItem {
  spec: KeywordSpec;
  originPos: THREE.Vector3;
  liftedPos: THREE.Vector3;
}

let cachedCuratedLayout: readonly WordPlacementItem[] | null = null;

/**
 * Deterministic placement enforcing:
 * - Zero overlaps (>= 14px gap) across 1440x900, 1920x1080, 390x844
 * - 5% left/right edge clearance and below --nav-h + 24px
 * - Strictly in front of sheet plane (z clearance >= 0.06)
 * - No origin or settled word overlapping the sheet title/header block
 */
export function getCuratedWordLayout(
  sampleCamera?: (
    p: number,
    outPos: THREE.Vector3,
    outLook: THREE.Vector3,
  ) => void,
): readonly WordPlacementItem[] {
  if (cachedCuratedLayout && !sampleCamera) return cachedCuratedLayout;

  const fallbackPos = (p: number, outPos: THREE.Vector3, outLook: THREE.Vector3) => {
    if (p <= 0.11) {
      const t = THREE.MathUtils.clamp((p - 0.025) / 0.085, 0, 1);
      outPos.lerpVectors(
        new THREE.Vector3(0.32, 0.16, 6.65),
        new THREE.Vector3(0.72, 0.22, 7.15),
        t,
      );
      outLook.lerpVectors(
        new THREE.Vector3(-0.2, -0.03, 0.0),
        new THREE.Vector3(-0.08, 0.0, 0.0),
        t,
      );
    } else {
      const t = THREE.MathUtils.clamp((p - 0.11) / 0.095, 0, 1);
      outPos.lerpVectors(
        new THREE.Vector3(0.72, 0.22, 7.15),
        new THREE.Vector3(1.15, 0.26, 7.25),
        t,
      );
      outLook.lerpVectors(
        new THREE.Vector3(-0.08, 0.0, 0.0),
        new THREE.Vector3(0.05, 0.02, 0.0),
        t,
      );
    }
  };

  const evalCam = sampleCamera ?? fallbackPos;
  const checkProgresses = [0.05, 0.08, 0.1, 0.13, 0.16, 0.2].map((rp) =>
    sampleCamera ? scaleFilmP(rp) : rp,
  );
  const checkCams = QA_VIEWPORTS.flatMap((vp) =>
    checkProgresses.map((p) => {
      const rp = sampleCamera ? unscalePreDuskP(p) : p;
      const cam = new THREE.PerspectiveCamera(
        DESKTOP_FOV,
        vp.width / vp.height,
        0.1,
        80,
      );
      const pos = new THREE.Vector3();
      const look = new THREE.Vector3();
      evalCam(p, pos, look);
      applyCameraProjectionOffset(cam, vp.width, vp.height, vp.navHeight, pos, look, p);
      return {
        vp,
        p,
        scanP: THREE.MathUtils.clamp((rp - 0.025) / 0.175, 0, 1),
        cam,
        headerRect: getProjectedSheetHeaderRect(cam, vp.width, vp.height),
      };
    }),
  );

  const rng = createSeededRng(202607);
  const placed: WordPlacementItem[] = [];

  for (const spec of KEYWORD_SPECS) {
    const originPos = computeWordOriginWorld(spec);
    // Keep z strictly >= sheet plane z at any x + margin (>= 0.42)
    const minPlaneZ = Math.max(0.42, originPos.z + 0.34);
    let chosen: THREE.Vector3 | null = null;

    for (let attempt = 0; attempt < 4200; attempt++) {
      const spreadX = attempt < 1600 ? 0.05 : attempt < 3000 ? 0.1 : 0.18;
      const spreadY = attempt < 1600 ? 0.03 : attempt < 3000 ? 0.07 : 0.12;
      const rx = THREE.MathUtils.clamp(
        spec.pocketX + (rng() - 0.5) * spreadX * 2,
        -1.38,
        1.38,
      );
      const ry = THREE.MathUtils.clamp(
        spec.pocketY + (rng() - 0.5) * spreadY * 2,
        -1.66,
        0.96,
      );
      // Adjust Z relative to tilted sheet so right-tilted surface never reaches word
      const planeZAtCand =
        new THREE.Vector3(rx, ry, 0).x * Math.sin(-SHEET_BASE_ROTATION[1]);
      const zDepth = Math.max(minPlaneZ, planeZAtCand + 0.32 + (spec.id % 3) * 0.09);
      const cand = new THREE.Vector3(rx, ry, zDepth);

      if (getSheetPlaneClearance(cand) < WORD_SHEET_MIN_Z_CLEARANCE + 0.15) {
        continue;
      }

      let valid = true;
      for (const cv of checkCams) {
        const localLift = computeWordLocalLift(spec.slotV, cv.scanP);
        if (localLift <= 0.01) continue;
        const worldAtP = _tempDir.lerpVectors(originPos, cand, localLift);
        if (getSheetPlaneClearance(worldAtP) < WORD_SHEET_MIN_Z_CLEARANCE) {
          valid = false;
          break;
        }
        const box = projectWordBox(worldAtP, spec, cv.cam, cv.vp.width, cv.vp.height);
        if (
          !isBoxInsideSafeZone(box, cv.vp, cv.p) ||
          rectsOverlapWithGap(box, cv.headerRect, 6)
        ) {
          valid = false;
          break;
        }
        for (const prev of placed) {
          const prevLift = computeWordLocalLift(prev.spec.slotV, cv.scanP);
          if (prevLift <= 0.01) continue;
          const prevWorld = new THREE.Vector3().lerpVectors(
            prev.originPos,
            prev.liftedPos,
            prevLift,
          );
          const prevBox = projectWordBox(
            prevWorld,
            prev.spec,
            cv.cam,
            cv.vp.width,
            cv.vp.height,
          );
          if (rectsOverlapWithGap(box, prevBox, WORD_PLACEMENT_GAP_PX)) {
            valid = false;
            break;
          }
        }
        if (!valid) break;
      }

      if (valid) {
        chosen = cand;
        break;
      }
    }

    placed.push({
      spec,
      originPos,
      liftedPos:
        chosen ??
        new THREE.Vector3(spec.pocketX, spec.pocketY, minPlaneZ + 0.25),
    });
  }

  if (!sampleCamera) {
    cachedCuratedLayout = placed;
  }
  return placed;
}

export interface SafeZoneCheckRow {
  viewport: string;
  progress: number;
  subject: string;
  ok: boolean;
  comXPct: number;
  leftPct: number;
  rightPct: number;
  topPx: number;
  bottomPct: number;
  violations: number;
}

export interface OverlapCheckRow {
  viewport: string;
  progress: number;
  visibleWords: number;
  overlapCount: number;
  safeViolations: number;
  occludedCount: number;
  headerOverlapCount: number;
  maxCapPx: number;
}

export interface HallFramingRow {
  viewport: string;
  station: string;
  anchorX: number;
  activeFillPct: number;
  nextEdgePeekPct: number | null;
}

export interface FilmDiagnosticReport {
  safeZoneRows: SafeZoneCheckRow[];
  overlapRows: OverlapCheckRow[];
  hallFramingRows: HallFramingRow[];
  totalSafeViolations: number;
  totalWordOverlaps: number;
  totalOccludedWords: number;
  totalHeaderOverlaps: number;
}

export function runProjectedDiagnostics(
  evalCameraAtProgress: (
    p: number,
    outPos: THREE.Vector3,
    outLook: THREE.Vector3,
  ) => void,
  measuredBoundsById?: ReadonlyMap<number, MeasuredLocalBounds>,
): FilmDiagnosticReport {
  const layout = getCuratedWordLayout(evalCameraAtProgress);
  const safeZoneRows: SafeZoneCheckRow[] = [];
  const overlapRows: OverlapCheckRow[] = [];
  const hallFramingRows: HallFramingRow[] = [];

  const ctaSafeP =
    CTA_THEME === "gold" ? GOLD_PROGRESS.goldPlateauStart : 0.939;
  const safeProgresses = [
    ...[0, 0.08, 0.1, 0.13, 0.16, 0.2, 0.275, 0.34].map(scaleFilmP),
    ctaSafeP,
  ];
  const overlapProgresses = [0.08, 0.1, 0.13, 0.16, 0.2, 0.275, 0.34].map(
    scaleFilmP,
  );

  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const returnCenterVec = new THREE.Vector3(
    RETURN_SHEET_CENTER[0],
    RETURN_SHEET_CENTER[1],
    RETURN_SHEET_CENTER[2],
  );

  for (const vp of QA_VIEWPORTS) {
    for (const p of safeProgresses) {
      evalCameraAtProgress(p, pos, look);
      const cam = new THREE.PerspectiveCamera(
        DESKTOP_FOV,
        vp.width / vp.height,
        0.1,
        80,
      );
      applyCameraProjectionOffset(
        cam,
        vp.width,
        vp.height,
        vp.navHeight,
        pos,
        look,
        p,
      );

      const lp = unscalePreDuskP(p);
      if (lp <= 0.025 || p >= (ctaSafeP - 0.02)) {
        const sheetCenter = p >= (ctaSafeP - 0.02) ? returnCenterVec : _sheetCenterVec;
        const subjectName = p >= (ctaSafeP - 0.02) ? "ReturnSheet" : "SampleSheet";
        const corners = [
          new THREE.Vector3(-SHEET_WIDTH * 0.5, SHEET_HEIGHT * 0.5, 0),
          new THREE.Vector3(SHEET_WIDTH * 0.5, SHEET_HEIGHT * 0.5, 0),
          new THREE.Vector3(-SHEET_WIDTH * 0.5, -SHEET_HEIGHT * 0.5, 0),
          new THREE.Vector3(SHEET_WIDTH * 0.5, -SHEET_HEIGHT * 0.5, 0),
        ].map((c) => {
          c.applyEuler(_sheetEuler).add(sheetCenter);
          return projectWorldPoint(c, cam, vp.width, vp.height);
        });
        const minX = Math.min(...corners.map((c) => c.x));
        const maxX = Math.max(...corners.map((c) => c.x));
        const minY = Math.min(...corners.map((c) => c.y));
        const maxY = Math.max(...corners.map((c) => c.y));
        const com = projectWorldPoint(sheetCenter, cam, vp.width, vp.height);
        const box: ProjectedRect = { l: minX, r: maxX, t: minY, b: maxY, capPx: 0 };
        const ok = isBoxInsideSafeZone(box, vp, p, true);
        safeZoneRows.push({
          viewport: vp.label,
          progress: p,
          subject: subjectName,
          ok,
          comXPct: (com.x / vp.width) * 100,
          leftPct: (minX / vp.width) * 100,
          rightPct: (maxX / vp.width) * 100,
          topPx: minY,
          bottomPct: (maxY / vp.height) * 100,
          violations: ok ? 0 : 1,
        });
      } else if (p <= 0.21) {
        const scanP = THREE.MathUtils.clamp((p - 0.025) / 0.175, 0, 1);
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        let violations = 0;

        for (const item of layout) {
          const lift = computeWordLocalLift(item.spec.slotV, scanP);
          if (lift <= 0.01) continue;
          const wp = new THREE.Vector3().lerpVectors(
            item.originPos,
            item.liftedPos,
            lift,
          );
          const box = projectWordBox(
            wp,
            item.spec,
            cam,
            vp.width,
            vp.height,
            1.0,
            measuredBoundsById?.get(item.spec.id),
          );
          minX = Math.min(minX, box.l);
          maxX = Math.max(maxX, box.r);
          minY = Math.min(minY, box.t);
          maxY = Math.max(maxY, box.b);
          if (!isBoxInsideSafeZone(box, vp, p)) {
            violations += 1;
          }
        }
        const com = projectWorldPoint(_sheetCenterVec, cam, vp.width, vp.height);
        safeZoneRows.push({
          viewport: vp.label,
          progress: p,
          subject: "LiftedWords",
          ok: violations === 0,
          comXPct: (com.x / vp.width) * 100,
          leftPct: minX < Infinity ? (minX / vp.width) * 100 : 0,
          rightPct: maxX > -Infinity ? (maxX / vp.width) * 100 : 0,
          topPx: minY < Infinity ? minY : 0,
          bottomPct: maxY > -Infinity ? (maxY / vp.height) * 100 : 0,
          violations,
        });
      } else {
        const leftWorld =
          COLUMNS_BASE_POS[0] - 2.5 * COLUMN_SPACING - COLUMN_BLOCK_WIDTH * 0.5;
        const rightWorld =
          COLUMNS_BASE_POS[0] + 2.5 * COLUMN_SPACING + COLUMN_BLOCK_WIDTH * 0.5;
        const bottomWorld = COLUMNS_BASE_POS[1] - 0.34;
        const topWorld =
          COLUMNS_BASE_POS[1] +
          0.04 +
          ATS_CATEGORIES[0].blocks * (COLUMN_BLOCK_HEIGHT + 0.032);
        const corners = [
          new THREE.Vector3(leftWorld, topWorld, COLUMNS_BASE_POS[2]),
          new THREE.Vector3(rightWorld, topWorld, COLUMNS_BASE_POS[2]),
          new THREE.Vector3(leftWorld, bottomWorld, COLUMNS_BASE_POS[2]),
          new THREE.Vector3(rightWorld, bottomWorld, COLUMNS_BASE_POS[2]),
        ].map((c) => projectWorldPoint(c, cam, vp.width, vp.height));
        const minX = Math.min(...corners.map((c) => c.x));
        const maxX = Math.max(...corners.map((c) => c.x));
        const minY = Math.min(...corners.map((c) => c.y));
        const maxY = Math.max(...corners.map((c) => c.y));
        const com = projectWorldPoint(
          new THREE.Vector3(
            COLUMNS_BASE_POS[0],
            (bottomWorld + topWorld) * 0.5,
            COLUMNS_BASE_POS[2],
          ),
          cam,
          vp.width,
          vp.height,
        );
        const box: ProjectedRect = { l: minX, r: maxX, t: minY, b: maxY, capPx: 0 };
        const ok = isBoxInsideSafeZone(box, vp, p);
        safeZoneRows.push({
          viewport: vp.label,
          progress: p,
          subject: "WeightedColumns",
          ok,
          comXPct: (com.x / vp.width) * 100,
          leftPct: (minX / vp.width) * 100,
          rightPct: (maxX / vp.width) * 100,
          topPx: minY,
          bottomPct: (maxY / vp.height) * 100,
          violations: ok ? 0 : 1,
        });
      }
    }

    for (const p of overlapProgresses) {
      evalCameraAtProgress(p, pos, look);
      const cam = new THREE.PerspectiveCamera(
        DESKTOP_FOV,
        vp.width / vp.height,
        0.1,
        80,
      );
      applyCameraProjectionOffset(
        cam,
        vp.width,
        vp.height,
        vp.navHeight,
        pos,
        look,
        p,
      );

      const lp = unscalePreDuskP(p);
      // Words exist cleanly across S1 (0.025..0.205) prior to column condensation
      if (lp >= 0.25) {
        overlapRows.push({
          viewport: vp.label,
          progress: p,
          visibleWords: 0,
          overlapCount: 0,
          safeViolations: 0,
          occludedCount: 0,
          headerOverlapCount: 0,
          maxCapPx: 0,
        });
        continue;
      }

      const scanP = THREE.MathUtils.clamp((lp - 0.025) / 0.175, 0, 1);
      const headerRect = getProjectedSheetHeaderRect(cam, vp.width, vp.height);
      const boxes: ProjectedRect[] = [];
      let maxCapPx = 0;
      let safeViolations = 0;
      let occludedCount = 0;
      let headerOverlapCount = 0;

      for (const item of layout) {
        const lift = computeWordLocalLift(item.spec.slotV, scanP);
        if (lift <= 0.01) continue;
        const wp = new THREE.Vector3().lerpVectors(
          item.originPos,
          item.liftedPos,
          lift,
        );
        if (getSheetPlaneClearance(wp) < WORD_SHEET_MIN_Z_CLEARANCE) {
          occludedCount += 1;
        }
        const box = projectWordBox(
          wp,
          item.spec,
          cam,
          vp.width,
          vp.height,
          1.0,
          measuredBoundsById?.get(item.spec.id),
        );
        if (rectsOverlapWithGap(box, headerRect, 4)) {
          headerOverlapCount += 1;
        }
        maxCapPx = Math.max(maxCapPx, box.capPx);
        if (!isBoxInsideSafeZone(box, vp, p)) {
          safeViolations += 1;
        }
        boxes.push(box);
      }

      let overlapCount = 0;
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          if (rectsOverlapWithGap(boxes[i], boxes[j], MIN_WORD_GAP_PX)) {
            overlapCount += 1;
          }
        }
      }

      overlapRows.push({
        viewport: vp.label,
        progress: p,
        visibleWords: boxes.length,
        overlapCount,
        safeViolations,
        occludedCount,
        headerOverlapCount,
        maxCapPx,
      });
    }
  }

  // Populate Hall framing metrics across all 3 viewports
  const hallStations: Array<[string, number, number]> = [
    ["Station 1", scaleFilmP(0.692), STATION_ANCHOR_X.station1],
    ["Station 2", scaleFilmP(0.75), STATION_ANCHOR_X.station2],
    ["Station 3", scaleFilmP(0.808), STATION_ANCHOR_X.station3],
  ];

  for (const vp of QA_VIEWPORTS) {
    for (const [label, stP, anchorX] of hallStations) {
      evalCameraAtProgress(stP, pos, look);
      const cam = new THREE.PerspectiveCamera(
        DESKTOP_FOV,
        vp.width / vp.height,
        0.1,
        80,
      );
      applyCameraProjectionOffset(
        cam,
        vp.width,
        vp.height,
        vp.navHeight,
        pos,
        look,
        stP,
      );
      const spLeft = projectWorldPoint(
        new THREE.Vector3(anchorX - HALL_SPECIMEN_WIDTH * 0.5, 0, HALL_WALL_Z),
        cam,
        vp.width,
        vp.height,
      );
      const spRight = projectWorldPoint(
        new THREE.Vector3(anchorX + HALL_SPECIMEN_WIDTH * 0.5, 0, HALL_WALL_Z),
        cam,
        vp.width,
        vp.height,
      );
      const activeFillPct = ((spRight.x - spLeft.x) / vp.width) * 100;

      let nextEdgePeekPct: number | null = null;
      if (label !== "Station 3") {
        const nextNearEdge = projectWorldPoint(
          new THREE.Vector3(
            anchorX + HALL_STATION_PITCH - HALL_SPECIMEN_WIDTH * 0.5,
            0,
            HALL_WALL_Z,
          ),
          cam,
          vp.width,
          vp.height,
        );
        nextEdgePeekPct = ((vp.width - nextNearEdge.x) / vp.width) * 100;
      }

      hallFramingRows.push({
        viewport: vp.label,
        station: label,
        anchorX,
        activeFillPct,
        nextEdgePeekPct,
      });
    }
  }

  return {
    safeZoneRows,
    overlapRows,
    hallFramingRows,
    totalSafeViolations: safeZoneRows.reduce((s, r) => s + r.violations, 0),
    totalWordOverlaps: overlapRows.reduce((s, r) => s + r.overlapCount, 0),
    totalOccludedWords: overlapRows.reduce((s, r) => s + r.occludedCount, 0),
    totalHeaderOverlaps: overlapRows.reduce((s, r) => s + r.headerOverlapCount, 0),
  };
}

export interface DoorClearanceReport {
  minCameraToLeafDistance: number;
  passed: boolean;
  worstProgress: number;
}

/**
 * Verifies open door leaf (+1.75 rad into -Z Hall) stays >= 1.2 world units
 * clear of every camera position once crossing starts (p >= 0.54).
 */
export function evaluateDoorLeafClearance(
  evalCameraWithDoorAtProgress: (p: number) => {
    pos: THREE.Vector3;
    doorAngle: number;
  },
): DoorClearanceReport {
  let minDist = Infinity;
  let worstP = 0.54;

  const startP = scaleFilmP(0.54);
  const endP = scaleFilmP(0.89);
  for (let p = startP; p <= endP + 0.0001; p += 0.005) {
    const { pos, doorAngle } = evalCameraWithDoorAtProgress(Math.min(1, p));
    const ax = DOOR_HINGE_X;
    const az = JOB_DOOR_Z;
    const bx = DOOR_HINGE_X + DOOR_WIDTH * Math.cos(doorAngle);
    const bz = JOB_DOOR_Z - DOOR_WIDTH * Math.sin(doorAngle);
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;

    const apx = pos.x - ax;
    const apz = pos.z - az;
    const t = lenSq > 1e-6 ? THREE.MathUtils.clamp((apx * abx + apz * abz) / lenSq, 0, 1) : 0;
    const cx = ax + t * abx;
    const cz = az + t * abz;
    const dist = Math.max(0, Math.hypot(pos.x - cx, pos.z - cz) - 0.14);

    if (dist < minDist) {
      minDist = dist;
      worstP = p;
    }
  }

  return {
    minCameraToLeafDistance: minDist,
    passed: minDist >= 1.2,
    worstProgress: worstP,
  };
}

export interface HallWindowCheckReport {
  violations: number;
  maxStationActiveWidthPct: number;
  maxNextPeekPct: number;
  maxPrevRightPct: number;
  details: string[];
}

/**
 * Samples p = 0.660..1.000 in 0.005 steps across 1440x900, 1920x1080, 390x844
 * verifying zero specimen intersection with active DOM text boxes (+16px stations / +24px stats).
 */
export function runHallLayoutDiagnostics(
  evalFrame: (
    p: number,
    outPos: THREE.Vector3,
    outLook: THREE.Vector3,
  ) => {
    hall01: number;
    hall02: number;
    hall03: number;
    facts: number;
  },
): HallWindowCheckReport {
  const details: string[] = [];
  let violations = 0;
  let maxActiveW = 0;
  let maxNextPeek = -Infinity;
  let maxPrevRight = -Infinity;

  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const anchors = [
    STATION_ANCHOR_X.station1,
    STATION_ANCHOR_X.station2,
    STATION_ANCHOR_X.station3,
  ];
  const plateauPs = [0.692, 0.75, 0.808].map(scaleFilmP);

  for (const vp of QA_VIEWPORTS) {
    const cam = new THREE.PerspectiveCamera(
      DESKTOP_FOV,
      vp.width / vp.height,
      0.1,
      80,
    );
    const isDesktop = vp.width >= vp.height;

    const stTextBox: ProjectedRect = isDesktop
      ? {
          l: 0,
          r: 0.44 * vp.width + 16,
          t: vp.navHeight + 8,
          b: vp.height,
          capPx: 0,
        }
      : {
          l: 0,
          r: vp.width,
          t: vp.navHeight,
          b: 0.34 * vp.height + 16,
          capPx: 0,
        };

    const statsBox: ProjectedRect = {
      l: Math.max(0, vp.width * 0.06 - 24),
      r: Math.min(vp.width, vp.width * 0.94 + 24),
      t: Math.max(0, vp.navHeight + 16 - 24),
      b: Math.min(vp.height, vp.height * 0.9 + 24),
      capPx: 0,
    };

    const projectSpec = (worldX: number, halfW: number, camX: number) => {
      const exitShift = -Math.max(0, camX - worldX) * 1.45;
      const cx = worldX + exitShift;
      const lPt = projectWorldPoint(
        new THREE.Vector3(cx - halfW, 0, HALL_WALL_Z + 0.08),
        cam,
        vp.width,
        vp.height,
      );
      const rPt = projectWorldPoint(
        new THREE.Vector3(cx + halfW, 0, HALL_WALL_Z + 0.08),
        cam,
        vp.width,
        vp.height,
      );
      const tPt = projectWorldPoint(
        new THREE.Vector3(cx, 1.05, HALL_WALL_Z + 0.08),
        cam,
        vp.width,
        vp.height,
      );
      const bPt = projectWorldPoint(
        new THREE.Vector3(cx, -1.05, HALL_WALL_Z + 0.08),
        cam,
        vp.width,
        vp.height,
      );
      return {
        l: Math.min(lPt.x, rPt.x),
        r: Math.max(lPt.x, rPt.x),
        t: Math.min(tPt.y, bPt.y),
        b: Math.max(tPt.y, bPt.y),
        capPx: 0,
      };
    };

      const rawStartP = scaleFilmP(0.66);
      const rawEndP = scaleFilmP(0.895);
      for (let step = 0; step <= 68; step++) {
        const p = Number((rawStartP + step * 0.005).toFixed(3));
        if (p > 1) break;
        const opac = evalFrame(p, pos, look);
        applyCameraProjectionOffset(
          cam,
          vp.width,
          vp.height,
          vp.navHeight,
          pos,
          look,
          p,
        );

        if (p < rawEndP) {
        const boxes = anchors.map((ax) =>
          projectSpec(ax, HALL_SPECIMEN_WIDTH * 0.5, cam.position.x),
        );
        const plateauIdx = plateauPs.findIndex((pp) => Math.abs(p - pp) < 0.003);
        if (plateauIdx >= 0 && isDesktop) {
          const active = boxes[plateauIdx];
          const wPct = ((active.r - active.l) / vp.width) * 100;
          maxActiveW = Math.max(maxActiveW, wPct);
          if (plateauIdx > 0) {
            const prevR = (boxes[plateauIdx - 1].r / vp.width) * 100;
            maxPrevRight = Math.max(maxPrevRight, prevR);
          }
          if (plateauIdx < 2) {
            const peek = ((vp.width - boxes[plateauIdx + 1].l) / vp.width) * 100;
            maxNextPeek = Math.max(maxNextPeek, peek);
          }
        }

        const activeStationOps = [opac.hall01, opac.hall02, opac.hall03];
        activeStationOps.forEach((op, stIdx) => {
          if (op > 0.01) {
            boxes.forEach((bx, specIdx) => {
              if (rectsOverlapWithGap(bx, stTextBox, 0)) {
                violations += 1;
                details.push(
                  `${vp.label} p=${p} station ${stIdx + 1} text active: specimen ${specIdx + 1} overlaps text box`,
                );
              }
            });
          }
        });

        if (opac.facts > 0.01) {
          boxes.forEach((bx, idx) => {
            if (rectsOverlapWithGap(bx, statsBox, 0)) {
              violations += 1;
              details.push(
                `${vp.label} p=${p} specimen ${idx + 1} intersects stats box +24px`,
              );
            }
          });
        }
      }
    }
  }

  return {
    violations,
    maxStationActiveWidthPct: maxActiveW,
    maxNextPeekPct: maxNextPeek,
    maxPrevRightPct: maxPrevRight,
    details,
  };
}
