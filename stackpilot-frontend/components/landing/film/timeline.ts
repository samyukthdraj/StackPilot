import gsap from "gsap";
import { NAV_FLIP_PROGRESS, NAV_UNFLIP_PROGRESS } from "./constants";
import {
  getFilmCameraPath,
  runCameraPathAssertions,
  type SpeedSample,
} from "./camera-path";
import {
  cloneFilmState,
  createDefaultState,
  type FilmState,
} from "./state";

export const NAV_FLIP_PROGRESS_DEFAULT = NAV_FLIP_PROGRESS;
export const NAV_UNFLIP_PROGRESS_DEFAULT = NAV_UNFLIP_PROGRESS;

export interface FilmTimelineController {
  timeline: gsap.core.Timeline;
  applyProgress: (p: number) => void;
  speedSamples: readonly SpeedSample[];
  assertionWarnings: readonly string[];
}

export function deriveNavTheme(p: number): "dark" | "light" {
  if (p < NAV_FLIP_PROGRESS_DEFAULT) return "dark";
  if (p < NAV_UNFLIP_PROGRESS_DEFAULT) return "light";
  return "dark";
}

/**
 * Single paused normalized GSAP timeline (duration = 1) using explicit
 * order-independent fromTo segments (immediateRender: false) across S0..S8
 * so reloading or scrubbing from any progress value in either direction yields
 * the exact frame.
 */
export function createFilmTimeline(state: FilmState): FilmTimelineController {
  const { waypointMap } = getFilmCameraPath();

  const tl = gsap.timeline({
    paused: true,
    onUpdate: () => {
      state.navTheme = deriveNavTheme(state.progress);
    },
  });

  tl.fromTo(
    state,
    { progress: 0 },
    { progress: 1, duration: 1, ease: "none", immediateRender: false },
    0,
  );

  const u0 = 0;
  const uHeroEnd = waypointMap.heroEnd.u;
  const uLift = waypointMap.lift.u;
  const uLiftEnd = waypointMap.liftEnd.u;
  const uScore = waypointMap.score.u;
  const uScoreEnd = waypointMap.scoreEnd.u;
  const uMatch = waypointMap.match.u;
  const uDoorApp = waypointMap.doorApproach.u;
  const uDwellStart = waypointMap.dwellStart.u;
  const uThreshold = waypointMap.threshold.u;
  const uDwellEnd = waypointMap.dwellEnd.u;
  const uHallEntry = waypointMap.hallEntry.u;
  const uSt1 = waypointMap.station1.u;
  const uSt2 = waypointMap.station2.u;
  const uSt3 = waypointMap.station3.u;
  const uSt4 = waypointMap.station4.u;
  const uCtaDusk = waypointMap.ctaDusk.u;

  const creepHalf = 0.0052;
  const cameraSegments: Array<{
    fromP: number;
    toP: number;
    fromU: number;
    toU: number;
    ease: string;
  }> = [
    { fromP: 0.0, toP: 0.025, fromU: u0, toU: uHeroEnd, ease: "none" },
    { fromP: 0.025, toP: 0.11, fromU: uHeroEnd, toU: uLift, ease: "none" },
    { fromP: 0.11, toP: 0.205, fromU: uLift, toU: uLiftEnd, ease: "none" },
    { fromP: 0.205, toP: 0.275, fromU: uLiftEnd, toU: uScore, ease: "none" },
    { fromP: 0.275, toP: 0.34, fromU: uScore, toU: uScoreEnd, ease: "none" },
    { fromP: 0.34, toP: 0.42, fromU: uScoreEnd, toU: uMatch, ease: "none" },
    { fromP: 0.42, toP: 0.54, fromU: uMatch, toU: uDoorApp, ease: "none" },
    { fromP: 0.54, toP: 0.605, fromU: uDoorApp, toU: uDwellStart, ease: "none" },
    {
      fromP: 0.605,
      toP: 0.62,
      fromU: uDwellStart,
      toU: uThreshold,
      ease: "power1.out",
    },
    {
      fromP: 0.62,
      toP: 0.635,
      fromU: uThreshold,
      toU: uDwellEnd,
      ease: "power1.in",
    },
    { fromP: 0.635, toP: 0.66, fromU: uDwellEnd, toU: uHallEntry, ease: "none" },
    { fromP: 0.66, toP: 0.676, fromU: uHallEntry, toU: uSt1 - creepHalf, ease: "power1.out" },
    // Slow-creep plateau at Station 1 (speed >= 8% cruise; anchor at 0.692)
    { fromP: 0.676, toP: 0.708, fromU: uSt1 - creepHalf, toU: uSt1 + creepHalf, ease: "none" },
    // Truck 1 -> 2
    { fromP: 0.708, toP: 0.734, fromU: uSt1 + creepHalf, toU: uSt2 - creepHalf, ease: "power1.inOut" },
    // Slow-creep plateau at Station 2 (anchor at 0.750)
    { fromP: 0.734, toP: 0.766, fromU: uSt2 - creepHalf, toU: uSt2 + creepHalf, ease: "none" },
    // Truck 2 -> 3
    { fromP: 0.766, toP: 0.792, fromU: uSt2 + creepHalf, toU: uSt3 - creepHalf, ease: "power1.inOut" },
    // Slow-creep plateau at Station 3 (anchor at 0.808)
    { fromP: 0.792, toP: 0.824, fromU: uSt3 - creepHalf, toU: uSt3 + creepHalf, ease: "none" },
    // Truck 3 -> Stats Bay 4 (Accelerate glides off left)
    { fromP: 0.824, toP: 0.85, fromU: uSt3 + creepHalf, toU: uSt4 - creepHalf, ease: "power1.inOut" },
    // Slow-creep plateau at Bay 4 Stats (anchor at 0.868)
    { fromP: 0.85, toP: 0.886, fromU: uSt4 - creepHalf, toU: uSt4 + creepHalf, ease: "none" },
    // Dusk C1 arc pull-back + climb across D1 Golden Hour (0.886..0.903) & D2 Band Exits (0.903..0.926)
    { fromP: 0.886, toP: 0.926, fromU: uSt4 + creepHalf, toU: uCtaDusk, ease: "power1.inOut" },
    // S7 CTA plateau (0.926..0.950) & S8 End Card plateau (0.950..1.000)
    { fromP: 0.926, toP: 1.0, fromU: uCtaDusk, toU: uCtaDusk, ease: "none" },
  ];

  cameraSegments.forEach((seg) => {
    tl.fromTo(
      state,
      { cameraU: seg.fromU },
      {
        cameraU: seg.toU,
        duration: seg.toP - seg.fromP,
        ease: seg.ease,
        immediateRender: false,
      },
      seg.fromP,
    );
  });

  // Scroll cue fades cleanly by p = 0.02
  tl.fromTo(
    state,
    { scrollCueOpacity: 1 },
    {
      scrollCueOpacity: 0,
      duration: 0.02,
      ease: "none",
      immediateRender: false,
    },
    0.0,
  );

  // S0 Hero starts lifting/fading early (0.004 -> 0.032)
  tl.fromTo(
    state,
    { heroOverlayOpacity: 1 },
    {
      heroOverlayOpacity: 0,
      duration: 0.028,
      ease: "power1.inOut",
      immediateRender: false,
    },
    0.004,
  );

  // Scan line & word lift (0.025 -> 0.205, keeping all lifted words visible across 0.10, 0.13, 0.16, 0.20)
  tl.fromTo(
    state,
    { scanProgress: 0 },
    { scanProgress: 1, duration: 0.175, ease: "none", immediateRender: false },
    0.025,
  );
  tl.fromTo(
    state,
    { wordLiftProgress: 0 },
    {
      wordLiftProgress: 1,
      duration: 0.17,
      ease: "power1.out",
      immediateRender: false,
    },
    0.028,
  );

  // S1 -> S2 Score (words fly 0.205..0.315 and condense 0.235..0.335)
  tl.fromTo(
    state,
    { sheetOpacity: 1 },
    {
      sheetOpacity: 0,
      duration: 0.075,
      ease: "power1.inOut",
      immediateRender: false,
    },
    0.208,
  );
  tl.fromTo(
    state,
    { wordFlyProgress: 0 },
    {
      wordFlyProgress: 1,
      duration: 0.11,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.205,
  );
  tl.fromTo(
    state,
    { blockCondense: 0 },
    {
      blockCondense: 1,
      duration: 0.095,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.235,
  );

  // S3 Match (rays gone by 0.50, stack docks into Door ticks by 0.525)
  tl.fromTo(
    state,
    { railProgress: 0 },
    {
      railProgress: 1,
      duration: 0.135,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.34,
  );
  tl.fromTo(
    state,
    { rayProgress: 0 },
    {
      rayProgress: 1,
      duration: 0.08,
      ease: "power1.out",
      immediateRender: false,
    },
    0.365,
  );
  tl.fromTo(
    state,
    { rayProgress: 1 },
    {
      rayProgress: 0,
      duration: 0.055,
      ease: "power1.in",
      immediateRender: false,
    },
    0.445,
  );
  tl.fromTo(
    state,
    { jobReadProgress: 0 },
    {
      jobReadProgress: 1,
      duration: 0.105,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.385,
  );
  tl.fromTo(
    state,
    { stackDockProgress: 0 },
    {
      stackDockProgress: 1,
      duration: 0.05,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.475,
  );

  // S4 Door (0° at 0.50, 0.4° reversible latch settle at 0.500..0.506, full +1.75 rad at 0.600)
  const LATCH_SETTLE_RAD = (0.4 * Math.PI) / 180;
  tl.fromTo(
    state,
    { doorAngle: 0 },
    {
      doorAngle: LATCH_SETTLE_RAD,
      duration: 0.006,
      ease: "power2.in",
      immediateRender: false,
    },
    0.5,
  );
  tl.fromTo(
    state,
    { doorAngle: LATCH_SETTLE_RAD },
    {
      doorAngle: 1.75,
      duration: 0.09,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.506,
  );
  tl.fromTo(
    state,
    { voidDustOpacity: 1 },
    {
      voidDustOpacity: 0,
      duration: 0.055,
      ease: "none",
      immediateRender: false,
    },
    0.56,
  );
  tl.fromTo(
    state,
    { hallMoteOpacity: 0 },
    {
      hallMoteOpacity: 1,
      duration: 0.045,
      ease: "none",
      immediateRender: false,
    },
    0.615,
  );
  // Hall motes glow as sparks through shafts & fade before Hall surfaces dissolve (0.916..0.923)
  tl.fromTo(
    state,
    { hallMoteOpacity: 1 },
    {
      hallMoteOpacity: 0,
      duration: 0.007,
      ease: "none",
      immediateRender: false,
    },
    0.916,
  );
  tl.fromTo(
    state,
    { duskDustOpacity: 0 },
    {
      duskDustOpacity: 1,
      duration: 0.012,
      ease: "power1.out",
      immediateRender: false,
    },
    0.916,
  );
  tl.fromTo(
    state,
    { duskDustOpacity: 1 },
    {
      duskDustOpacity: 0,
      duration: 0.008,
      ease: "power1.in",
      immediateRender: false,
    },
    0.946,
  );

  // D1 Golden Hour [0.886..0.903], D2 Terminator -> Band Exits [0.902..0.922], OKLab Sky -> Approved CTA Amber Gradient [0.919..0.928]
  tl.fromTo(
    state,
    { duskGoldenProgress: 0 },
    {
      duskGoldenProgress: 1,
      duration: 0.017,
      ease: "none",
      immediateRender: false,
    },
    0.886,
  );
  tl.fromTo(
    state,
    { duskTerminatorProgress: 0 },
    {
      duskTerminatorProgress: 1,
      duration: 0.02,
      ease: "none",
      immediateRender: false,
    },
    0.902,
  );
  tl.fromTo(
    state,
    { duskSkyWarmth: 1.0 },
    {
      duskSkyWarmth: 0.56,
      duration: 0.016,
      ease: "none",
      immediateRender: false,
    },
    0.886,
  );
  tl.fromTo(
    state,
    { duskSkyWarmth: 0.56 },
    {
      duskSkyWarmth: 0.0,
      duration: 0.022,
      ease: "power1.inOut",
      immediateRender: false,
    },
    0.902,
  );
  tl.fromTo(
    state,
    { ctaGradientMix: 0 },
    {
      ctaGradientMix: 1,
      duration: 0.011,
      ease: "power1.inOut",
      immediateRender: false,
    },
    0.916,
  );
  tl.fromTo(
    state,
    { ctaGradientMix: 1 },
    {
      ctaGradientMix: 0,
      duration: 0.008,
      ease: "power1.out",
      immediateRender: false,
    },
    0.946,
  );

  // Exposure: S4 threshold adaptation (1 -> 2 -> 1 exact at 0.66) -> stays clean 1.0 through Dusk & CTA
  tl.fromTo(
    state,
    { exposure: 1 },
    {
      exposure: 2.0,
      duration: 0.076,
      ease: "power1.in",
      immediateRender: false,
    },
    0.54,
  );
  tl.fromTo(
    state,
    { exposure: 2.0 },
    {
      exposure: 1.0,
      duration: 0.042,
      ease: "power2.out",
      immediateRender: false,
    },
    0.616,
  );

  // Background warmth: Void (0) -> Door warmth (0.5) -> Hall Cream (1) -> Dusk settles to CTA dark gradient at 0.928
  tl.fromTo(
    state,
    { bgWarmth: 0 },
    {
      bgWarmth: 0.5,
      duration: 0.076,
      ease: "power1.in",
      immediateRender: false,
    },
    0.54,
  );
  tl.fromTo(
    state,
    { bgWarmth: 0.5 },
    {
      bgWarmth: 1.0,
      duration: 0.042,
      ease: "power2.out",
      immediateRender: false,
    },
    0.616,
  );
  tl.fromTo(
    state,
    { bgWarmth: 1.0 },
    {
      bgWarmth: 0.56,
      duration: 0.016,
      ease: "none",
      immediateRender: false,
    },
    0.886,
  );
  tl.fromTo(
    state,
    { bgWarmth: 0.56 },
    {
      bgWarmth: 0.0,
      duration: 0.022,
      ease: "power1.inOut",
      immediateRender: false,
    },
    0.902,
  );

  // S7 Return Sheet ("Your resume"): enters from lower right over final third [0.919..0.928], settles at 0.928
  tl.fromTo(
    state,
    { returnSheetOpacity: 0 },
    {
      returnSheetOpacity: 1,
      duration: 0.0055,
      ease: "power2.out",
      immediateRender: false,
    },
    0.9195,
  );
  tl.fromTo(
    state,
    { returnSheetOpacity: 1 },
    {
      returnSheetOpacity: 0,
      duration: 0.008,
      ease: "power2.in",
      immediateRender: false,
    },
    0.946,
  );
  tl.fromTo(
    state,
    { returnSheetSettle: 0 },
    {
      returnSheetSettle: 1,
      duration: 0.009,
      ease: "power2.out",
      immediateRender: false,
    },
    0.919,
  );
  tl.fromTo(
    state,
    { returnSheetFloat: 0 },
    {
      returnSheetFloat: 1,
      duration: 0.026,
      ease: "none",
      immediateRender: false,
    },
    0.928,
  );

  // Chapter overlays S1-S3
  tl.fromTo(
    state,
    { chapter01Opacity: 0 },
    {
      chapter01Opacity: 1,
      duration: 0.017,
      ease: "none",
      immediateRender: false,
    },
    0.025,
  );
  tl.fromTo(
    state,
    { chapter01Opacity: 1 },
    {
      chapter01Opacity: 0,
      duration: 0.018,
      ease: "none",
      immediateRender: false,
    },
    0.175,
  );

  tl.fromTo(
    state,
    { chapter02Opacity: 0 },
    {
      chapter02Opacity: 1,
      duration: 0.022,
      ease: "none",
      immediateRender: false,
    },
    0.198,
  );
  tl.fromTo(
    state,
    { chapter02Opacity: 1 },
    {
      chapter02Opacity: 0,
      duration: 0.022,
      ease: "none",
      immediateRender: false,
    },
    0.325,
  );

  tl.fromTo(
    state,
    { chapter03Opacity: 0 },
    {
      chapter03Opacity: 1,
      duration: 0.025,
      ease: "none",
      immediateRender: false,
    },
    0.36,
  );
  tl.fromTo(
    state,
    { chapter03Opacity: 1 },
    {
      chapter03Opacity: 0,
      duration: 0.024,
      ease: "none",
      immediateRender: false,
    },
    0.538,
  );

  // Geometry-verified Hall text windows (0.015 fades, strictly clear of text box +16px)
  tl.fromTo(
    state,
    { hall01Opacity: 0 },
    {
      hall01Opacity: 1,
      duration: 0.015,
      ease: "none",
      immediateRender: false,
    },
    0.66,
  );
  tl.fromTo(
    state,
    { hall01Opacity: 1 },
    {
      hall01Opacity: 0,
      duration: 0.015,
      ease: "none",
      immediateRender: false,
    },
    0.695,
  );

  tl.fromTo(
    state,
    { hall02Opacity: 0 },
    {
      hall02Opacity: 1,
      duration: 0.015,
      ease: "none",
      immediateRender: false,
    },
    0.725,
  );
  tl.fromTo(
    state,
    { hall02Opacity: 1 },
    {
      hall02Opacity: 0,
      duration: 0.015,
      ease: "none",
      immediateRender: false,
    },
    0.753,
  );

  tl.fromTo(
    state,
    { hall03Opacity: 0 },
    {
      hall03Opacity: 1,
      duration: 0.015,
      ease: "none",
      immediateRender: false,
    },
    0.785,
  );
  tl.fromTo(
    state,
    { hall03Opacity: 1 },
    {
      hall03Opacity: 0,
      duration: 0.015,
      ease: "none",
      immediateRender: false,
    },
    0.811,
  );

  // S6 Facts Bay 4 overlay (Accelerate specimen completely offscreen left by 0.844)
  tl.fromTo(
    state,
    { factsOverlayOpacity: 0 },
    {
      factsOverlayOpacity: 1,
      duration: 0.015,
      ease: "none",
      immediateRender: false,
    },
    0.846,
  );
  tl.fromTo(
    state,
    { factsOverlayOpacity: 1 },
    {
      factsOverlayOpacity: 0,
      duration: 0.015,
      ease: "none",
      immediateRender: false,
    },
    0.875,
  );

  // S7 CTA fades in AFTER Dusk handoff settles at 0.928 [0.928..0.950]
  tl.fromTo(
    state,
    { ctaOverlayOpacity: 0 },
    {
      ctaOverlayOpacity: 1,
      duration: 0.006,
      ease: "power1.out",
      immediateRender: false,
    },
    0.928,
  );
  tl.fromTo(
    state,
    { ctaOverlayOpacity: 1 },
    {
      ctaOverlayOpacity: 0,
      duration: 0.006,
      ease: "power1.in",
      immediateRender: false,
    },
    0.944,
  );

  // S8 End Card Footer [0.950 .. 1.000] (5% plateau preserved)
  tl.fromTo(
    state,
    { endCardOpacity: 0 },
    {
      endCardOpacity: 1,
      duration: 0.008,
      ease: "power1.out",
      immediateRender: false,
    },
    0.95,
  );
  tl.fromTo(
    state,
    { endCardProgress: 0 },
    {
      endCardProgress: 1,
      duration: 0.04,
      ease: "none",
      immediateRender: false,
    },
    0.95,
  );

  // Station draw-on progress (completes before/inside plateau hold!)
  tl.fromTo(
    state,
    { station1Progress: 0 },
    {
      station1Progress: 1,
      duration: 0.036,
      ease: "none",
      immediateRender: false,
    },
    0.66,
  );
  tl.fromTo(
    state,
    { station2Progress: 0 },
    {
      station2Progress: 1,
      duration: 0.036,
      ease: "none",
      immediateRender: false,
    },
    0.72,
  );
  tl.fromTo(
    state,
    { station3Progress: 0 },
    {
      station3Progress: 1,
      duration: 0.036,
      ease: "none",
      immediateRender: false,
    },
    0.778,
  );
  tl.fromTo(
    state,
    { factsProgress: 0 },
    {
      factsProgress: 1,
      duration: 0.038,
      ease: "none",
      immediateRender: false,
    },
    0.848,
  );
  tl.fromTo(
    state,
    { factsCountProgress: 0 },
    {
      factsCountProgress: 1,
      duration: 0.036,
      ease: "none",
      immediateRender: false,
    },
    0.85,
  );

  const applyProgress = (p: number) => {
    const clamped = Math.min(1, Math.max(0, p));
    tl.progress(clamped);
    state.navTheme = deriveNavTheme(state.progress);
  };

  const speedSamples: SpeedSample[] = [];
  const sampleCount = 50;
  let prevU = 0;
  for (let i = 0; i <= sampleCount; i++) {
    const p = i / sampleCount;
    applyProgress(p);
    const du = i === 0 ? 0 : state.cameraU - prevU;
    const speed = i === 0 ? 0 : du * sampleCount;
    speedSamples.push({ p, u: state.cameraU, speed });
    prevU = state.cameraU;
  }

  const assertionWarnings = runCameraPathAssertions((p) => {
    applyProgress(p);
    return state.cameraU;
  });

  applyProgress(0);

  return {
    timeline: tl,
    applyProgress,
    speedSamples,
    assertionWarnings,
  };
}

export interface ReversibilityStepReport {
  p: number;
  maxDelta: number;
  navMatch: boolean;
  passed: boolean;
}

export interface ReversibilityReport {
  passed: boolean;
  stepsChecked: number;
  maxStateDelta: number;
  failures: ReversibilityStepReport[];
}

export function runReversibilityCheck(maxProgress = 1): ReversibilityReport {
  const state = createDefaultState();
  const { timeline, applyProgress } = createFilmTimeline(state);

  const evenlySpaced = Array.from({ length: 20 }, (_, idx) =>
    Number(((idx / 19) * maxProgress).toFixed(4)),
  );
  const checkpoints =
    maxProgress >= 0.85
      ? [
          0.0, 0.025, 0.1, 0.13, 0.16, 0.2, 0.205, 0.34, 0.5, 0.54, 0.56, 0.58,
          0.6, 0.61, 0.62, 0.66, 0.692, 0.75, 0.808, 0.838, 0.85, 0.868, 0.886,
          0.895, 0.902, 0.912, 0.914, 0.917, 0.92, 0.924, 0.928, 0.939, 0.95,
          0.975, 1.0,
        ]
      : [0.0, 0.025, 0.1, 0.16, 0.205, 0.275, 0.34];

  const uniquePoints = Array.from(
    new Set([...evenlySpaced, ...checkpoints]),
  ).sort((a, b) => a - b);

  const forwardMap = new Map<number, FilmState>();
  for (const p of uniquePoints) {
    applyProgress(p);
    forwardMap.set(p, cloneFilmState(state));
  }

  const failures: ReversibilityStepReport[] = [];
  let maxStateDelta = 0;

  for (let i = uniquePoints.length - 1; i >= 0; i--) {
    const p = uniquePoints[i];
    applyProgress(p);
    const reverseState = cloneFilmState(state);
    const forwardState = forwardMap.get(p)!;

    let stepMaxDelta = 0;
    const numericKeys = Object.keys(forwardState).filter(
      (k) => k !== "navTheme",
    ) as Array<Exclude<keyof FilmState, "navTheme">>;

    for (const key of numericKeys) {
      const delta = Math.abs(forwardState[key] - reverseState[key]);
      if (delta > stepMaxDelta) stepMaxDelta = delta;
    }

    const navMatch = forwardState.navTheme === reverseState.navTheme;
    if (stepMaxDelta > maxStateDelta) maxStateDelta = stepMaxDelta;

    const passed = stepMaxDelta < 1e-6 && navMatch;
    if (!passed) {
      failures.push({ p, maxDelta: stepMaxDelta, navMatch, passed });
    }
  }

  timeline.kill();

  return {
    passed: failures.length === 0,
    stepsChecked: uniquePoints.length,
    maxStateDelta,
    failures,
  };
}
