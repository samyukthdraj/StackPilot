import gsap from "gsap";
import { NAV_FLIP_PROGRESS } from "./constants";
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

export interface FilmTimelineController {
  timeline: gsap.core.Timeline;
  applyProgress: (p: number) => void;
  speedSamples: readonly SpeedSample[];
  assertionWarnings: readonly string[];
}

export function deriveNavTheme(p: number): "dark" | "light" {
  return p >= NAV_FLIP_PROGRESS_DEFAULT ? "light" : "dark";
}

/**
 * Single paused normalized GSAP timeline (duration = 1) using explicit
 * order-independent fromTo segments (immediateRender: false) so reloading or
 * scrubbing from any progress value in any direction yields the exact frame.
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

  // Camera u progression derived strictly from computed waypoint u values:
  // Immediate responsive start from p=0.00 -> 0.025 (hero -> heroEnd),
  // steady lift/score flight, ~0.03 threshold dwell around p=0.62,
  // rounded corner turn into Hall, and >= 0.05 hold plateaus at all 3 stations.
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

  const cameraSegments: Array<{
    fromP: number;
    toP: number;
    fromU: number;
    toU: number;
    ease: string;
  }> = [
    { fromP: 0.0, toP: 0.025, fromU: u0, toU: uHeroEnd, ease: "none" },
    { fromP: 0.025, toP: 0.105, fromU: uHeroEnd, toU: uLift, ease: "none" },
    { fromP: 0.105, toP: 0.2, fromU: uLift, toU: uLiftEnd, ease: "none" },
    { fromP: 0.2, toP: 0.27, fromU: uLiftEnd, toU: uScore, ease: "none" },
    { fromP: 0.27, toP: 0.34, fromU: uScore, toU: uScoreEnd, ease: "none" },
    { fromP: 0.34, toP: 0.43, fromU: uScoreEnd, toU: uMatch, ease: "none" },
    { fromP: 0.43, toP: 0.54, fromU: uMatch, toU: uDoorApp, ease: "none" },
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
    { fromP: 0.635, toP: 0.675, fromU: uDwellEnd, toU: uHallEntry, ease: "none" },
    { fromP: 0.675, toP: 0.71, fromU: uHallEntry, toU: uSt1, ease: "power1.out" },
    // Explicit plateau hold at Station 1 (0.71 - 0.77, width 0.06)
    { fromP: 0.71, toP: 0.77, fromU: uSt1, toU: uSt1, ease: "none" },
    // Truck 1 -> 2
    { fromP: 0.77, toP: 0.815, fromU: uSt1, toU: uSt2, ease: "power1.inOut" },
    // Explicit plateau hold at Station 2 (0.815 - 0.875, width 0.06)
    { fromP: 0.815, toP: 0.875, fromU: uSt2, toU: uSt2, ease: "none" },
    // Truck 2 -> 3
    { fromP: 0.875, toP: 0.91, fromU: uSt2, toU: uSt3, ease: "power1.inOut" },
    // Explicit plateau hold at Station 3 & S6 exit (0.91 - 1.00, width 0.09)
    { fromP: 0.91, toP: 1.0, fromU: uSt3, toU: uSt3, ease: "none" },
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

  // Scroll cue disappears cleanly by p = 0.02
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

  // S0 Hero starts lifting/fading early (from 0.004 -> 0.032) -> active change by scrollY=100px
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

  // Scan line begins at p = 0.025 (end of shortened S0)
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

  // S1 -> S2 Score (words fly after 0.20 so 0.08..0.20 lifted cloud remains intact)
  tl.fromTo(
    state,
    { sheetOpacity: 1 },
    {
      sheetOpacity: 0,
      duration: 0.075,
      ease: "power1.inOut",
      immediateRender: false,
    },
    0.205,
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
    0.2,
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

  // S3 Match (reading rays gone by 0.52; stack docked before 0.54)
  tl.fromTo(
    state,
    { railProgress: 0 },
    {
      railProgress: 1,
      duration: 0.14,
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
      duration: 0.085,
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
      duration: 0.06,
      ease: "power1.in",
      immediateRender: false,
    },
    0.455,
  );
  tl.fromTo(
    state,
    { jobReadProgress: 0 },
    {
      jobReadProgress: 1,
      duration: 0.11,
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
      duration: 0.055,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.48,
  );

  // S4 Door & Linear Exposure Adaptation (peaks ~2.0 at threshold, exact 1.0 by 0.66)
  tl.fromTo(
    state,
    { doorAngle: 0 },
    {
      doorAngle: 1.75,
      duration: 0.085,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.505,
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

  // Chapter overlays verified 1.0 at F4 checkpoints (0.00, 0.05, 0.13, 0.27, 0.43, 0.75, 0.85, 0.94)
  // Ch01 Parse: 1.0 across [0.042 .. 0.175]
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

  // Ch02 Score: 1.0 across [0.22 .. 0.325]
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

  // Ch03 Match: 1.0 across [0.385 .. 0.538], completely gone by 0.562 (< 0.57)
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

  // Hall01 Optimize: fades in after exposure settles (0.665->0.70), 1.0 inside plateau [0.71..0.77], crossfades during truck
  tl.fromTo(
    state,
    { hall01Opacity: 0 },
    {
      hall01Opacity: 1,
      duration: 0.032,
      ease: "none",
      immediateRender: false,
    },
    0.678,
  );
  tl.fromTo(
    state,
    { hall01Opacity: 1 },
    {
      hall01Opacity: 0,
      duration: 0.025,
      ease: "none",
      immediateRender: false,
    },
    0.77,
  );

  // Hall02 Match: 1.0 across plateau [0.815..0.875]
  tl.fromTo(
    state,
    { hall02Opacity: 0 },
    {
      hall02Opacity: 1,
      duration: 0.025,
      ease: "none",
      immediateRender: false,
    },
    0.79,
  );
  tl.fromTo(
    state,
    { hall02Opacity: 1 },
    {
      hall02Opacity: 0,
      duration: 0.025,
      ease: "none",
      immediateRender: false,
    },
    0.875,
  );

  // Hall03 Accelerate: 1.0 across plateau [0.91..1.00]
  tl.fromTo(
    state,
    { hall03Opacity: 0 },
    {
      hall03Opacity: 1,
      duration: 0.022,
      ease: "none",
      immediateRender: false,
    },
    0.888,
  );

  // Continuous active specimen progress inside stations & exit so no 100px dead zones exist
  tl.fromTo(
    state,
    { station1Progress: 0 },
    {
      station1Progress: 1,
      duration: 0.085,
      ease: "none",
      immediateRender: false,
    },
    0.685,
  );
  tl.fromTo(
    state,
    { station2Progress: 0 },
    {
      station2Progress: 1,
      duration: 0.095,
      ease: "none",
      immediateRender: false,
    },
    0.78,
  );
  tl.fromTo(
    state,
    { station3Progress: 0 },
    {
      station3Progress: 1,
      duration: 0.115,
      ease: "none",
      immediateRender: false,
    },
    0.885,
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
      ? [0.03, 0.1, 0.2, 0.34, 0.5, 0.54, 0.6, 0.62, 0.66, 0.72, 0.85]
      : [0.0, 0.03, 0.1, 0.2, 0.27, 0.34];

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
