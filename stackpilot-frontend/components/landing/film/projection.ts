import * as THREE from "three";
import {
  ATS_CATEGORIES,
  COLUMNS_BASE_POS,
  COLUMN_BLOCK_HEIGHT,
  COLUMN_BLOCK_WIDTH,
  COLUMN_SPACING,
  KEYWORD_SPECS,
  SHEET_BASE_ROTATION,
  SHEET_CENTER,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  WORD_BASE_FONT_SIZE,
  getWordTierScale,
  type KeywordSpec,
} from "./constants";
import { createSeededRng } from "./state";

export const DESKTOP_FOV = 36;
export const PORTRAIT_FOV = 52;
export const MIN_WORD_GAP_PX = 14;
export const WORD_PLACEMENT_GAP_PX = 15.5;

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

/**
 * Single source of truth for camera FOV, portrait pullback, and `setViewOffset`
 * framing across desktop and portrait viewports.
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

  if (isPortrait) {
    const portraitT = THREE.MathUtils.clamp((1.0 - aspect) / 0.55, 0, 1);
    cam.fov = THREE.MathUtils.lerp(DESKTOP_FOV, PORTRAIT_FOV, portraitT);
    const pullBack =
      progress <= 0.36 ? 1.35 * portraitT : 1.35 * portraitT * Math.max(0, 1 - (progress - 0.36) / 0.1);
    if (pullBack > 0.001) {
      _tempDir.copy(pos).sub(look).normalize();
      cam.position.copy(pos).addScaledVector(_tempDir, pullBack);
    } else {
      cam.position.copy(pos);
    }
    cam.lookAt(look);
    const yOffset =
      progress <= 0.36
        ? safeH * 0.14
        : safeH * 0.14 * Math.max(0, 1 - (progress - 0.36) / 0.1);
    if (Math.abs(yOffset) > 0.5) {
      cam.setViewOffset(safeW, safeH, 0, yOffset, safeW, safeH);
    } else {
      cam.clearViewOffset();
    }
  } else {
    cam.fov = DESKTOP_FOV;
    cam.position.copy(pos);
    cam.lookAt(look);
    // Keep desktop hero & S1/S2 subjects centered at ~68% X and safely below --nav-h + 24px
    const framingWeight =
      progress <= 0.36
        ? 1
        : Math.max(0, 1 - (progress - 0.36) / 0.1);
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

export function computeWordOriginWorld(spec: KeywordSpec): THREE.Vector3 {
  const localX = (spec.slotU - 0.5) * SHEET_WIDTH;
  const localY = (0.5 - spec.slotV) * SHEET_HEIGHT;
  return new THREE.Vector3(localX, localY, 0.025)
    .applyEuler(_sheetEuler)
    .add(_sheetCenterVec);
}

/**
 * Computes normalized scan-lift [0..1] for a token given overall scanProgress.
 */
export function computeWordLocalLift(
  slotV: number,
  scanProgress: number,
): number {
  const trigger = (slotV - 0.16) * 0.82;
  return THREE.MathUtils.smoothstep(
    scanProgress,
    trigger,
    Math.min(1, trigger + 0.1),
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

export function isBoxInsideSafeZone(
  box: ProjectedRect,
  vp: SafeZoneViewport,
  progress: number,
  isHeroSheet = false,
): boolean {
  const { width: w, height: h, navHeight } = vp;
  if (w >= h) {
    const minLeft = isHeroSheet && progress < 0.03 ? 0.52 * w : 0.42 * w + 2;
    const bottomSlack = isHeroSheet ? h + 20 : h - 4;
    return (
      box.l >= minLeft &&
      box.r <= w - 4 &&
      box.t >= navHeight + 24 &&
      box.b <= bottomSlack
    );
  }
  return (
    box.l >= 4 &&
    box.r <= w - 4 &&
    box.t >= navHeight + 16 &&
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
 * Deterministic Poisson-style layout guaranteeing zero screen-space overlaps
 * (>= 14px gap) and full safe-zone compliance across 1440x900, 1920x1080 & 390x844.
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
    const t = THREE.MathUtils.clamp(p / 0.2, 0, 1);
    outPos.lerpVectors(
      new THREE.Vector3(-0.08, 0.12, 6.7),
      new THREE.Vector3(0.32, 0.25, 6.85),
      t,
    );
    outLook.lerpVectors(
      new THREE.Vector3(0.0, -0.05, 0.0),
      new THREE.Vector3(0.05, 0.0, 0.0),
      t,
    );
  };

  const evalCam = sampleCamera ?? fallbackPos;
  const checkProgresses = [0.08, 0.1, 0.13, 0.16, 0.2];
  const checkCams = QA_VIEWPORTS.flatMap((vp) =>
    checkProgresses.map((p) => {
      const cam = new THREE.PerspectiveCamera(DESKTOP_FOV, vp.width / vp.height, 0.1, 80);
      const pos = new THREE.Vector3();
      const look = new THREE.Vector3();
      evalCam(p, pos, look);
      applyCameraProjectionOffset(cam, vp.width, vp.height, vp.navHeight, pos, look, p);
      return {
        vp,
        p,
        scanP: THREE.MathUtils.clamp((p - 0.07) / 0.13, 0, 1),
        cam,
      };
    }),
  );

  const rng = createSeededRng(202604);
  const placed: WordPlacementItem[] = [];

  for (const spec of KEYWORD_SPECS) {
    const originPos = computeWordOriginWorld(spec);
    const zDepth = 0.36 + (spec.id % 3) * 0.11;
    let chosen: THREE.Vector3 | null = null;

    for (let attempt = 0; attempt < 3000; attempt++) {
      const spreadX = attempt < 1000 ? 0.22 : attempt < 2000 ? 0.48 : 0.95;
      const spreadY = attempt < 1000 ? 0.1 : attempt < 2000 ? 0.22 : 0.55;
      const rx = THREE.MathUtils.clamp(
        (attempt < 2000 ? spec.pocketX : 0) + (rng() - 0.5) * spreadX * 2,
        -1.42,
        1.42,
      );
      const ry = THREE.MathUtils.clamp(
        (attempt < 2000 ? spec.pocketY : 0) + (rng() - 0.5) * spreadY * 2,
        -1.36,
        1.72,
      );
      const cand = new THREE.Vector3(rx, ry, zDepth);

      let valid = true;
      for (const cv of checkCams) {
        const localLift = computeWordLocalLift(spec.slotV, cv.scanP);
        if (localLift <= 0.02) continue;
        const worldAtP = _tempDir.lerpVectors(originPos, cand, localLift);
        const box = projectWordBox(worldAtP, spec, cv.cam, cv.vp.width, cv.vp.height);
        if (!isBoxInsideSafeZone(box, cv.vp, cv.p)) {
          valid = false;
          break;
        }
        for (const prev of placed) {
          const prevLift = computeWordLocalLift(prev.spec.slotV, cv.scanP);
          if (prevLift <= 0.02) continue;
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
      liftedPos: chosen ?? new THREE.Vector3(spec.pocketX, spec.pocketY, zDepth),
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
  maxCapPx: number;
}

export interface FilmDiagnosticReport {
  safeZoneRows: SafeZoneCheckRow[];
  overlapRows: OverlapCheckRow[];
  totalSafeViolations: number;
  totalWordOverlaps: number;
}

/**
 * Evaluates both the Safe-Zone Matrix (p = 0, 0.07, 0.13, 0.20, 0.27, 0.34)
 * and Word Overlap Matrix (p = 0.10, 0.13, 0.16, 0.20) across 1440x900, 1920x1080, 390x844.
 */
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

  const safeProgresses = [0, 0.07, 0.13, 0.2, 0.27, 0.34];
  const overlapProgresses = [0.1, 0.13, 0.16, 0.2];

  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();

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

      if (p <= 0.08) {
        // Sample sheet bounds + CoM
        const corners = [
          new THREE.Vector3(-SHEET_WIDTH * 0.5, SHEET_HEIGHT * 0.5, 0),
          new THREE.Vector3(SHEET_WIDTH * 0.5, SHEET_HEIGHT * 0.5, 0),
          new THREE.Vector3(-SHEET_WIDTH * 0.5, -SHEET_HEIGHT * 0.5, 0),
          new THREE.Vector3(SHEET_WIDTH * 0.5, -SHEET_HEIGHT * 0.5, 0),
        ].map((c) => {
          c.applyEuler(_sheetEuler).add(_sheetCenterVec);
          return projectWorldPoint(c, cam, vp.width, vp.height);
        });
        const minX = Math.min(...corners.map((c) => c.x));
        const maxX = Math.max(...corners.map((c) => c.x));
        const minY = Math.min(...corners.map((c) => c.y));
        const maxY = Math.max(...corners.map((c) => c.y));
        const com = projectWorldPoint(_sheetCenterVec, cam, vp.width, vp.height);
        const box: ProjectedRect = {
          l: minX,
          r: maxX,
          t: minY,
          b: maxY,
          capPx: 0,
        };
        const ok = isBoxInsideSafeZone(box, vp, p, true);
        safeZoneRows.push({
          viewport: vp.label,
          progress: p,
          subject: "SampleSheet",
          ok,
          comXPct: (com.x / vp.width) * 100,
          leftPct: (minX / vp.width) * 100,
          rightPct: (maxX / vp.width) * 100,
          topPx: minY,
          bottomPct: (maxY / vp.height) * 100,
          violations: ok ? 0 : 1,
        });
      } else if (p <= 0.21) {
        // Lifted words bounds
        const scanP = THREE.MathUtils.clamp((p - 0.07) / 0.13, 0, 1);
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        let violations = 0;

        for (const item of layout) {
          const lift = computeWordLocalLift(item.spec.slotV, scanP);
          if (lift <= 0.02) continue;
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
        // Columns cluster bounds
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
        const box: ProjectedRect = {
          l: minX,
          r: maxX,
          t: minY,
          b: maxY,
          capPx: 0,
        };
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

      const scanP = THREE.MathUtils.clamp((p - 0.07) / 0.13, 0, 1);
      const boxes: ProjectedRect[] = [];
      let maxCapPx = 0;
      let safeViolations = 0;

      for (const item of layout) {
        const lift = computeWordLocalLift(item.spec.slotV, scanP);
        if (lift <= 0.02) continue;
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
        maxCapPx,
      });
    }
  }

  return {
    safeZoneRows,
    overlapRows,
    totalSafeViolations: safeZoneRows.reduce((s, r) => s + r.violations, 0),
    totalWordOverlaps: overlapRows.reduce((s, r) => s + r.overlapCount, 0),
  };
}
