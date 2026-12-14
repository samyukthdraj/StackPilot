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

  const cameraSegments: Array<{
    fromP: number;
    toP: number;
    fromU: number;
    toU: number;
    ease: string;
  }> = [
    { fromP: 0.0, toP: 0.02, fromU: u0, toU: uHeroEnd, ease: "none" },
    { fromP: 0.02, toP: 0.085, fromU: uHeroEnd, toU: uLift, ease: "none" },
    { fromP: 0.085, toP: 0.152, fromU: uLift, toU: uLiftEnd, ease: "none" },
    { fromP: 0.152, toP: 0.205, fromU: uLiftEnd, toU: uScore, ease: "none" },
    { fromP: 0.205, toP: 0.258, fromU: uScore, toU: uScoreEnd, ease: "none" },
    { fromP: 0.258, toP: 0.327, fromU: uScoreEnd, toU: uMatch, ease: "none" },
    { fromP: 0.327, toP: 0.41, fromU: uMatch, toU: uDoorApp, ease: "none" },
    { fromP: 0.41, toP: 0.459, fromU: uDoorApp, toU: uDwellStart, ease: "none" },
    {
      fromP: 0.459,
      toP: 0.4712,
      fromU: uDwellStart,
      toU: uThreshold,
      ease: "power1.out",
    },
    {
      fromP: 0.4712,
      toP: 0.483,
      fromU: uThreshold,
      toU: uDwellEnd,
      ease: "power1.in",
    },
    { fromP: 0.483, toP: 0.513, fromU: uDwellEnd, toU: uHallEntry, ease: "none" },
    { fromP: 0.513, toP: 0.538, fromU: uHallEntry, toU: uSt1, ease: "power1.out" },
    // Explicit plateau hold at Station 1 (0.538 - 0.588, width 0.050)
    { fromP: 0.538, toP: 0.588, fromU: uSt1, toU: uSt1, ease: "none" },
    // Truck 1 -> 2
    { fromP: 0.588, toP: 0.618, fromU: uSt1, toU: uSt2, ease: "power1.inOut" },
    // Explicit plateau hold at Station 2 (0.618 - 0.668, width 0.050)
    { fromP: 0.618, toP: 0.668, fromU: uSt2, toU: uSt2, ease: "none" },
    // Truck 2 -> 3
    { fromP: 0.668, toP: 0.696, fromU: uSt2, toU: uSt3, ease: "power1.inOut" },
    // Explicit plateau hold at Station 3 (0.696 - 0.746, width 0.050)
    { fromP: 0.696, toP: 0.746, fromU: uSt3, toU: uSt3, ease: "none" },
    // Truck 3 -> Bay 4 Facts past 4th hairline
    { fromP: 0.746, toP: 0.772, fromU: uSt3, toU: uSt4, ease: "power1.inOut" },
    // Explicit plateau hold at Bay 4 Facts (0.772 - 0.824, width 0.052)
    { fromP: 0.772, toP: 0.824, fromU: uSt4, toU: uSt4, ease: "none" },
    // Dusk C1 arc pull-back + climb out of Hall into dark sky (0.824 - 0.870)
    { fromP: 0.824, toP: 0.87, fromU: uSt4, toU: uCtaDusk, ease: "power1.inOut" },
    // Explicit plateau hold at S7 CTA (0.870 - 0.924, width 0.054) & S8 End Card (0.940 - 1.000, width 0.060)
    { fromP: 0.87, toP: 1.0, fromU: uCtaDusk, toU: uCtaDusk, ease: "none" },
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

  // Scroll cue disappears cleanly by p = 0.016
  tl.fromTo(
    state,
    { scrollCueOpacity: 1 },
    {
      scrollCueOpacity: 0,
      duration: 0.016,
      ease: "none",
      immediateRender: false,
    },
    0.0,
  );

  // S0 Hero starts lifting/fading early (0.003 -> 0.025)
  tl.fromTo(
    state,
    { heroOverlayOpacity: 1 },
    {
      heroOverlayOpacity: 0,
      duration: 0.022,
      ease: "power1.inOut",
      immediateRender: false,
    },
    0.003,
  );

  // Scan line & word lift (0.020 -> 0.152)
  tl.fromTo(
    state,
    { scanProgress: 0 },
    { scanProgress: 1, duration: 0.132, ease: "none", immediateRender: false },
    0.02,
  );
  tl.fromTo(
    state,
    { wordLiftProgress: 0 },
    {
      wordLiftProgress: 1,
      duration: 0.13,
      ease: "power1.out",
      immediateRender: false,
    },
    0.022,
  );

  // S1 -> S2 Score (words fly into 6 columns & condense by 0.258)
  tl.fromTo(
    state,
    { sheetOpacity: 1 },
    {
      sheetOpacity: 0,
      duration: 0.056,
      ease: "power1.inOut",
      immediateRender: false,
    },
    0.156,
  );
  tl.fromTo(
    state,
    { wordFlyProgress: 0 },
    {
      wordFlyProgress: 1,
      duration: 0.084,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.152,
  );
  tl.fromTo(
    state,
    { blockCondense: 0 },
    {
      blockCondense: 1,
      duration: 0.074,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.178,
  );

  // S3 Match (reading rays gone before 0.41; stack docks onto Door before 0.410)
  tl.fromTo(
    state,
    { railProgress: 0 },
    {
      railProgress: 1,
      duration: 0.106,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.258,
  );
  tl.fromTo(
    state,
    { rayProgress: 0 },
    {
      rayProgress: 1,
      duration: 0.064,
      ease: "power1.out",
      immediateRender: false,
    },
    0.278,
  );
  tl.fromTo(
    state,
    { rayProgress: 1 },
    {
      rayProgress: 0,
      duration: 0.046,
      ease: "power1.in",
      immediateRender: false,
    },
    0.346,
  );
  tl.fromTo(
    state,
    { jobReadProgress: 0 },
    {
      jobReadProgress: 1,
      duration: 0.084,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.292,
  );
  tl.fromTo(
    state,
    { stackDockProgress: 0 },
    {
      stackDockProgress: 1,
      duration: 0.044,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.365,
  );

  // S4 Door & Linear Exposure Adaptation (peaks ~2.0 at 0.468, settles 1.000 at 0.502)
  tl.fromTo(
    state,
    { doorAngle: 0 },
    {
      doorAngle: 1.75,
      duration: 0.065,
      ease: "power2.inOut",
      immediateRender: false,
    },
    0.384,
  );
  tl.fromTo(
    state,
    { voidDustOpacity: 1 },
    {
      voidDustOpacity: 0,
      duration: 0.043,
      ease: "none",
      immediateRender: false,
    },
    0.425,
  );
  tl.fromTo(
    state,
    { hallMoteOpacity: 0 },
    {
      hallMoteOpacity: 1,
      duration: 0.034,
      ease: "none",
      immediateRender: false,
    },
    0.468,
  );
  tl.fromTo(
    state,
    { hallMoteOpacity: 1 },
    {
      hallMoteOpacity: 0,
      duration: 0.026,
      ease: "none",
      immediateRender: false,
    },
    0.824,
  );
  tl.fromTo(
    state,
    { duskDustOpacity: 0 },
    {
      duskDustOpacity: 1,
      duration: 0.028,
      ease: "power1.out",
      immediateRender: false,
    },
    0.84,
  );
  tl.fromTo(
    state,
    { duskDustOpacity: 1 },
    {
      duskDustOpacity: 0,
      duration: 0.02,
      ease: "power1.in",
      immediateRender: false,
    },
    0.916,
  );

  // Exposure: S4 threshold adaptation (1 -> 2 -> 1) then gentle S7 dusk dip (1 -> 0.72 -> 1)
  tl.fromTo(
    state,
    { exposure: 1 },
    {
      exposure: 2.0,
      duration: 0.058,
      ease: "power1.in",
      immediateRender: false,
    },
    0.41,
  );
  tl.fromTo(
    state,
    { exposure: 2.0 },
    {
      exposure: 1.0,
      duration: 0.034,
      ease: "power2.out",
      immediateRender: false,
    },
    0.468,
  );
  tl.fromTo(
    state,
    { exposure: 1.0 },
    {
      exposure: 0.72,
      duration: 0.022,
      ease: "power1.inOut",
      immediateRender: false,
    },
    0.824,
  );
  tl.fromTo(
    state,
    { exposure: 0.72 },
    {
      exposure: 1.0,
      duration: 0.022,
      ease: "power1.out",
      immediateRender: false,
    },
    0.846,
  );

  // Background warmth: Void (0) -> Door warmth (0.5) -> Hall Cream (1) -> Dusk Void (0)
  tl.fromTo(
    state,
    { bgWarmth: 0 },
    {
      bgWarmth: 0.5,
      duration: 0.058,
      ease: "power1.in",
      immediateRender: false,
    },
    0.41,
  );
  tl.fromTo(
    state,
    { bgWarmth: 0.5 },
    {
      bgWarmth: 1.0,
      duration: 0.034,
      ease: "power2.out",
      immediateRender: false,
    },
    0.468,
  );
  tl.fromTo(
    state,
    { bgWarmth: 1.0 },
    {
      bgWarmth: 0.5,
      duration: 0.022,
      ease: "power1.in",
      immediateRender: false,
    },
    0.824,
  );
  tl.fromTo(
    state,
    { bgWarmth: 0.5 },
    {
      bgWarmth: 0.0,
      duration: 0.022,
      ease: "power2.out",
      immediateRender: false,
    },
    0.846,
  );

  // S7 Blank "Your resume" Return Sheet (fades in during late dusk, settles right 58%, fades out before S8)
  tl.fromTo(
    state,
    { returnSheetOpacity: 0 },
    {
      returnSheetOpacity: 1,
      duration: 0.024,
      ease: "power2.out",
      immediateRender: false,
    },
    0.844,
  );
  tl.fromTo(
    state,
    { returnSheetOpacity: 1 },
    {
      returnSheetOpacity: 0,
      duration: 0.02,
      ease: "power2.in",
      immediateRender: false,
    },
    0.916,
  );
  tl.fromTo(
    state,
    { returnSheetFloat: 0 },
    {
      returnSheetFloat: 1,
      duration: 0.092,
      ease: "none",
      immediateRender: false,
    },
    0.844,
  );

  // Chapter overlays S1-S3
  tl.fromTo(
    state,
    { chapter01Opacity: 0 },
    {
      chapter01Opacity: 1,
      duration: 0.014,
      ease: "none",
      immediateRender: false,
    },
    0.02,
  );
  tl.fromTo(
    state,
    { chapter01Opacity: 1 },
    {
      chapter01Opacity: 0,
      duration: 0.015,
      ease: "none",
      immediateRender: false,
    },
    0.134,
  );

  tl.fromTo(
    state,
    { chapter02Opacity: 0 },
    {
      chapter02Opacity: 1,
      duration: 0.018,
      ease: "none",
      immediateRender: false,
    },
    0.15,
  );
  tl.fromTo(
    state,
    { chapter02Opacity: 1 },
    {
      chapter02Opacity: 0,
      duration: 0.018,
      ease: "none",
      immediateRender: false,
    },
    0.246,
  );

  tl.fromTo(
    state,
    { chapter03Opacity: 0 },
    {
      chapter03Opacity: 1,
      duration: 0.02,
      ease: "none",
      immediateRender: false,
    },
    0.27,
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
    0.408,
  );

  // Hall Stations 1-3 & Bay 4 Facts & S7 CTA & S8 End Card overlays
  tl.fromTo(
    state,
    { hall01Opacity: 0 },
    {
      hall01Opacity: 1,
      duration: 0.024,
      ease: "none",
      immediateRender: false,
    },
    0.514,
  );
  tl.fromTo(
    state,
    { hall01Opacity: 1 },
    {
      hall01Opacity: 0,
      duration: 0.02,
      ease: "none",
      immediateRender: false,
    },
    0.588,
  );

  tl.fromTo(
    state,
    { hall02Opacity: 0 },
    {
      hall02Opacity: 1,
      duration: 0.02,
      ease: "none",
      immediateRender: false,
    },
    0.598,
  );
  tl.fromTo(
    state,
    { hall02Opacity: 1 },
    {
      hall02Opacity: 0,
      duration: 0.018,
      ease: "none",
      immediateRender: false,
    },
    0.668,
  );

  tl.fromTo(
    state,
    { hall03Opacity: 0 },
    {
      hall03Opacity: 1,
      duration: 0.02,
      ease: "none",
      immediateRender: false,
    },
    0.676,
  );
  tl.fromTo(
    state,
    { hall03Opacity: 1 },
    {
      hall03Opacity: 0,
      duration: 0.018,
      ease: "none",
      immediateRender: false,
    },
    0.746,
  );

  // S6 Facts Bay 4 overlay (1.0 across plateau [0.772..0.822], fades cleanly by 0.836)
  tl.fromTo(
    state,
    { factsOverlayOpacity: 0 },
    {
      factsOverlayOpacity: 1,
      duration: 0.02,
      ease: "none",
      immediateRender: false,
    },
    0.752,
  );
  tl.fromTo(
    state,
    { factsOverlayOpacity: 1 },
    {
      factsOverlayOpacity: 0,
      duration: 0.014,
      ease: "none",
      immediateRender: false,
    },
    0.822,
  );

  // S7 CTA overlay fades in ONLY AFTER dusk settles at 0.868 (0.868 -> 0.880), holds across plateau, fades before S8
  tl.fromTo(
    state,
    { ctaOverlayOpacity: 0 },
    {
      ctaOverlayOpacity: 1,
      duration: 0.012,
      ease: "power1.out",
      immediateRender: false,
    },
    0.868,
  );
  tl.fromTo(
    state,
    { ctaOverlayOpacity: 1 },
    {
      ctaOverlayOpacity: 0,
      duration: 0.012,
      ease: "power1.in",
      immediateRender: false,
    },
    0.916,
  );

  // S8 End Card / Footer fades in 0.926 -> 0.940 and holds final plateau [0.940 .. 1.000] (width 0.060)
  tl.fromTo(
    state,
    { endCardOpacity: 0 },
    {
      endCardOpacity: 1,
      duration: 0.014,
      ease: "power1.out",
      immediateRender: false,
    },
    0.926,
  );
  tl.fromTo(
    state,
    { endCardProgress: 0 },
    {
      endCardProgress: 1,
      duration: 0.06,
      ease: "none",
      immediateRender: false,
    },
    0.926,
  );

  // Continuous active specimen progress inside S5 & S6 so scroll stays responsive
  tl.fromTo(
    state,
    { station1Progress: 0 },
    {
      station1Progress: 1,
      duration: 0.072,
      ease: "none",
      immediateRender: false,
    },
    0.52,
  );
  tl.fromTo(
    state,
    { station2Progress: 0 },
    {
      station2Progress: 1,
      duration: 0.072,
      ease: "none",
      immediateRender: false,
    },
    0.6,
  );
  tl.fromTo(
    state,
    { station3Progress: 0 },
    {
      station3Progress: 1,
      duration: 0.07,
      ease: "none",
      immediateRender: false,
    },
    0.678,
  );
  tl.fromTo(
    state,
    { factsProgress: 0 },
    {
      factsProgress: 1,
      duration: 0.074,
      ease: "none",
      immediateRender: false,
    },
    0.748,
  );
  tl.fromTo(
    state,
    { factsCountProgress: 0 },
    {
      factsCountProgress: 1,
      duration: 0.066,
      ease: "power2.out",
      immediateRender: false,
    },
    0.748,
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
          0.0, 0.02, 0.085, 0.152, 0.258, 0.395, 0.41, 0.45, 0.464, 0.4712,
          0.502, 0.513, 0.562, 0.646, 0.714, 0.746, 0.798, 0.824, 0.85, 0.856,
          0.868, 0.896, 0.92, 0.924, 0.94, 0.97, 1.0,
        ]
      : [0.0, 0.02, 0.085, 0.152, 0.205, 0.258];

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
