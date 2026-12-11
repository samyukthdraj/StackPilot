import gsap from "gsap";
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

export const NAV_FLIP_PROGRESS_DEFAULT = 0.615;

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
  // Linear immediate response from p=0 (no slow start ease; >=25% S0->S1 travel in S0);
  // steady cruise; ~0.02 threshold dwell centered on 0.62;
  // rounded corner turn into Hall; hold plateaus >= 0.05 at stations 1, 2, and 3.
  const u0 = 0;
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
    { fromP: 0.0, toP: 0.07, fromU: u0, toU: uLift * 0.54, ease: "none" },
    { fromP: 0.07, toP: 0.13, fromU: uLift * 0.54, toU: uLift, ease: "none" },
    { fromP: 0.13, toP: 0.2, fromU: uLift, toU: uLiftEnd, ease: "none" },
    { fromP: 0.2, toP: 0.27, fromU: uLiftEnd, toU: uScore, ease: "none" },
    { fromP: 0.27, toP: 0.34, fromU: uScore, toU: uScoreEnd, ease: "none" },
    { fromP: 0.34, toP: 0.44, fromU: uScoreEnd, toU: uMatch, ease: "none" },
    { fromP: 0.44, toP: 0.55, fromU: uMatch, toU: uDoorApp, ease: "none" },
    { fromP: 0.55, toP: 0.605, fromU: uDoorApp, toU: uDwellStart, ease: "none" },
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
    { fromP: 0.635, toP: 0.67, fromU: uDwellEnd, toU: uHallEntry, ease: "none" },
    { fromP: 0.67, toP: 0.7, fromU: uHallEntry, toU: uSt1, ease: "power1.out" },
    // Explicit plateau hold at Station 1 (0.70 - 0.76, width 0.06)
    { fromP: 0.7, toP: 0.76, fromU: uSt1, toU: uSt1, ease: "none" },
    // Truck 1 -> 2
    { fromP: 0.76, toP: 0.8, fromU: uSt1, toU: uSt2, ease: "power1.inOut" },
    // Explicit plateau hold at Station 2 (0.80 - 0.86, width 0.06)
    { fromP: 0.8, toP: 0.86, fromU: uSt2, toU: uSt2, ease: "none" },
    // Truck 2 -> 3
    { fromP: 0.86, toP: 0.9, fromU: uSt2, toU: uSt3, ease: "power1.inOut" },
    // Explicit plateau hold at Station 3 & S6 exit (0.90 - 1.00, width 0.10)
    { fromP: 0.9, toP: 1.0, fromU: uSt3, toU: uSt3, ease: "none" },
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

  // S0 Hero -> S1 Lift
  tl.fromTo(
    state,
    { heroOverlayOpacity: 1 },
    {
      heroOverlayOpacity: 0,
      duration: 0.035,
      ease: "power1.inOut",
      immediateRender: false,
    },
    0.055,
  );
  tl.fromTo(
    state,
    { scanProgress: 0 },
    { scanProgress: 1, duration: 0.13, ease: "none", immediateRender: false },
    0.07,
  );
  tl.fromTo(
    state,
    { wordLiftProgress: 0 },
    {
      wordLiftProgress: 1,
      duration: 0.125,
      ease: "power1.out",
      immediateRender: false,
    },
    0.075,
  );

  // S1 -> S2 Score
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
      duration: 0.12,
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
      duration: 0.1,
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
      duration: 0.09,
      ease: "power1.out",
      immediateRender: false,
    },
    0.37,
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
    0.46,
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
    0.39,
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

  // S4 Door & Linear Exposure Adaptation (peaks at 2.0, settles to exact 1.0 by 0.66)
  tl.fromTo(
    state,
    { doorAngle: 0 },
    {
      doorAngle: 1.75,
      duration: 0.08,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.52,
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
      duration: 0.05,
      ease: "none",
      immediateRender: false,
    },
    0.62,
  );
  tl.fromTo(
    state,
    { exposure: 1 },
    {
      exposure: 2.0,
      duration: 0.075,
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
      duration: 0.045,
      ease: "power2.out",
      immediateRender: false,
    },
    0.615,
  );
  tl.fromTo(
    state,
    { bgWarmth: 0 },
    {
      bgWarmth: 0.5,
      duration: 0.075,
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
      duration: 0.045,
      ease: "power2.out",
      immediateRender: false,
    },
    0.615,
  );

  // Chapter overlays
  tl.fromTo(
    state,
    { chapter01Opacity: 0 },
    {
      chapter01Opacity: 1,
      duration: 0.025,
      ease: "none",
      immediateRender: false,
    },
    0.08,
  );
  tl.fromTo(
    state,
    { chapter01Opacity: 1 },
    {
      chapter01Opacity: 0,
      duration: 0.02,
      ease: "none",
      immediateRender: false,
    },
    0.18,
  );

  tl.fromTo(
    state,
    { chapter02Opacity: 0 },
    {
      chapter02Opacity: 1,
      duration: 0.025,
      ease: "none",
      immediateRender: false,
    },
    0.215,
  );
  tl.fromTo(
    state,
    { chapter02Opacity: 1 },
    {
      chapter02Opacity: 0,
      duration: 0.025,
      ease: "none",
      immediateRender: false,
    },
    0.345,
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
    0.375,
  );
  tl.fromTo(
    state,
    { chapter03Opacity: 1 },
    {
      chapter03Opacity: 0,
      duration: 0.025,
      ease: "none",
      immediateRender: false,
    },
    0.545,
  );

  tl.fromTo(
    state,
    { hall01Opacity: 0 },
    {
      hall01Opacity: 1,
      duration: 0.035,
      ease: "none",
      immediateRender: false,
    },
    0.665,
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
    0.76,
  );

  tl.fromTo(
    state,
    { hall02Opacity: 0 },
    {
      hall02Opacity: 1,
      duration: 0.025,
      ease: "none",
      immediateRender: false,
    },
    0.775,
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
    0.86,
  );

  tl.fromTo(
    state,
    { hall03Opacity: 0 },
    {
      hall03Opacity: 1,
      duration: 0.025,
      ease: "none",
      immediateRender: false,
    },
    0.875,
  );

  tl.fromTo(
    state,
    { station1Progress: 0 },
    {
      station1Progress: 1,
      duration: 0.05,
      ease: "power2.out",
      immediateRender: false,
    },
    0.68,
  );
  tl.fromTo(
    state,
    { station2Progress: 0 },
    {
      station2Progress: 1,
      duration: 0.05,
      ease: "power2.out",
      immediateRender: false,
    },
    0.78,
  );
  tl.fromTo(
    state,
    { station3Progress: 0 },
    {
      station3Progress: 1,
      duration: 0.05,
      ease: "power2.out",
      immediateRender: false,
    },
    0.88,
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
    maxProgress >= 0.72
      ? [0.5, 0.6, 0.62, 0.66, 0.72]
      : [0.0, 0.07, 0.13, 0.2, 0.27, 0.34];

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
