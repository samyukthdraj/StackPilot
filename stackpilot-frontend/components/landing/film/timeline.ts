import gsap from "gsap";
import {
  CTA_THEME,
  GOLD_PROGRESS,
  NAV_FLIP_PROGRESS,
  NAV_GOLD_FLIP_PROGRESS,
  NAV_GOLD_UNFLIP_PROGRESS,
  NAV_UNFLIP_PROGRESS,
  PRE_DUSK_SCALE,
  scaleFilmP,
} from "./constants";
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
  if (CTA_THEME === "gold") {
    if (p < NAV_FLIP_PROGRESS) return "dark";
    if (p < NAV_UNFLIP_PROGRESS) return "light";
    if (p < NAV_GOLD_FLIP_PROGRESS) return "dark";
    if (p < NAV_GOLD_UNFLIP_PROGRESS) return "light";
    return "dark";
  }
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
  const sp = scaleFilmP;
  const spDur = (d: number) => d * PRE_DUSK_SCALE;
  const uDuskLowerThird =
    uSt4 + creepHalf + (uCtaDusk - (uSt4 + creepHalf)) * 0.7;

  const cameraSegments: Array<{
    fromP: number;
    toP: number;
    fromU: number;
    toU: number;
    ease: string;
  }> = [
    { fromP: 0.0, toP: sp(0.025), fromU: u0, toU: uHeroEnd, ease: "none" },
    { fromP: sp(0.025), toP: sp(0.11), fromU: uHeroEnd, toU: uLift, ease: "none" },
    { fromP: sp(0.11), toP: sp(0.205), fromU: uLift, toU: uLiftEnd, ease: "none" },
    { fromP: sp(0.205), toP: sp(0.275), fromU: uLiftEnd, toU: uScore, ease: "none" },
    { fromP: sp(0.275), toP: sp(0.34), fromU: uScore, toU: uScoreEnd, ease: "none" },
    { fromP: sp(0.34), toP: sp(0.42), fromU: uScoreEnd, toU: uMatch, ease: "none" },
    { fromP: sp(0.42), toP: sp(0.54), fromU: uMatch, toU: uDoorApp, ease: "none" },
    { fromP: sp(0.54), toP: sp(0.605), fromU: uDoorApp, toU: uDwellStart, ease: "none" },
    {
      fromP: sp(0.605),
      toP: sp(0.62),
      fromU: uDwellStart,
      toU: uThreshold,
      ease: "power1.out",
    },
    {
      fromP: sp(0.62),
      toP: sp(0.635),
      fromU: uThreshold,
      toU: uDwellEnd,
      ease: "power1.in",
    },
    { fromP: sp(0.635), toP: sp(0.66), fromU: uDwellEnd, toU: uHallEntry, ease: "none" },
    { fromP: sp(0.66), toP: sp(0.676), fromU: uHallEntry, toU: uSt1 - creepHalf, ease: "power1.out" },
    { fromP: sp(0.676), toP: sp(0.708), fromU: uSt1 - creepHalf, toU: uSt1 + creepHalf, ease: "none" },
    { fromP: sp(0.708), toP: sp(0.734), fromU: uSt1 + creepHalf, toU: uSt2 - creepHalf, ease: "power1.inOut" },
    { fromP: sp(0.734), toP: sp(0.766), fromU: uSt2 - creepHalf, toU: uSt2 + creepHalf, ease: "none" },
    { fromP: sp(0.766), toP: sp(0.792), fromU: uSt2 + creepHalf, toU: uSt3 - creepHalf, ease: "power1.inOut" },
    { fromP: sp(0.792), toP: sp(0.824), fromU: uSt3 - creepHalf, toU: uSt3 + creepHalf, ease: "none" },
    { fromP: sp(0.824), toP: sp(0.85), fromU: uSt3 + creepHalf, toU: uSt4 - creepHalf, ease: "power1.inOut" },
    { fromP: sp(0.85), toP: sp(0.886), fromU: uSt4 - creepHalf, toU: uSt4 + creepHalf, ease: "none" },
    ...(CTA_THEME === "gold"
      ? [
          {
            fromP: sp(0.886),
            toP: GOLD_PROGRESS.lowerThird,
            fromU: uSt4 + creepHalf,
            toU: uDuskLowerThird,
            ease: "power1.inOut",
          },
          {
            fromP: GOLD_PROGRESS.lowerThird,
            toP: GOLD_PROGRESS.goldPlateauStart,
            fromU: uDuskLowerThird,
            toU: uCtaDusk,
            ease: "power1.out",
          },
          {
            fromP: GOLD_PROGRESS.goldPlateauStart,
            toP: 1.0,
            fromU: uCtaDusk,
            toU: uCtaDusk,
            ease: "none",
          },
        ]
      : [
          {
            fromP: 0.886,
            toP: 0.926,
            fromU: uSt4 + creepHalf,
            toU: uCtaDusk,
            ease: "power1.inOut",
          },
          { fromP: 0.926, toP: 1.0, fromU: uCtaDusk, toU: uCtaDusk, ease: "none" },
        ]),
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

  // Scroll cue fades cleanly
  tl.fromTo(
    state,
    { scrollCueOpacity: 1 },
    {
      scrollCueOpacity: 0,
      duration: spDur(0.02),
      ease: "none",
      immediateRender: false,
    },
    0.0,
  );

  // S0 Hero starts lifting/fading early
  tl.fromTo(
    state,
    { heroOverlayOpacity: 1 },
    {
      heroOverlayOpacity: 0,
      duration: spDur(0.028),
      ease: "power1.inOut",
      immediateRender: false,
    },
    sp(0.004),
  );

  // Scan line & word lift
  tl.fromTo(
    state,
    { scanProgress: 0 },
    {
      scanProgress: 1,
      duration: spDur(0.175),
      ease: "none",
      immediateRender: false,
    },
    sp(0.025),
  );
  tl.fromTo(
    state,
    { wordLiftProgress: 0 },
    {
      wordLiftProgress: 1,
      duration: spDur(0.17),
      ease: "power1.out",
      immediateRender: false,
    },
    sp(0.028),
  );

  // S1 -> S2 Score
  tl.fromTo(
    state,
    { sheetOpacity: 1 },
    {
      sheetOpacity: 0,
      duration: spDur(0.075),
      ease: "power1.inOut",
      immediateRender: false,
    },
    sp(0.208),
  );
  tl.fromTo(
    state,
    { wordFlyProgress: 0 },
    {
      wordFlyProgress: 1,
      duration: spDur(0.11),
      ease: "power2.inOut",
      immediateRender: false,
    },
    sp(0.205),
  );
  tl.fromTo(
    state,
    { blockCondense: 0 },
    {
      blockCondense: 1,
      duration: spDur(0.095),
      ease: "power2.inOut",
      immediateRender: false,
    },
    sp(0.235),
  );

  // S3 Match
  tl.fromTo(
    state,
    { railProgress: 0 },
    {
      railProgress: 1,
      duration: spDur(0.135),
      ease: "power2.inOut",
      immediateRender: false,
    },
    sp(0.34),
  );
  tl.fromTo(
    state,
    { rayProgress: 0 },
    {
      rayProgress: 1,
      duration: spDur(0.08),
      ease: "power1.out",
      immediateRender: false,
    },
    sp(0.365),
  );
  tl.fromTo(
    state,
    { rayProgress: 1 },
    {
      rayProgress: 0,
      duration: spDur(0.055),
      ease: "power1.in",
      immediateRender: false,
    },
    sp(0.445),
  );
  tl.fromTo(
    state,
    { jobReadProgress: 0 },
    {
      jobReadProgress: 1,
      duration: spDur(0.105),
      ease: "power2.inOut",
      immediateRender: false,
    },
    sp(0.385),
  );
  tl.fromTo(
    state,
    { stackDockProgress: 0 },
    {
      stackDockProgress: 1,
      duration: spDur(0.05),
      ease: "power2.inOut",
      immediateRender: false,
    },
    sp(0.475),
  );

  // S4 Door
  const LATCH_SETTLE_RAD = (0.4 * Math.PI) / 180;
  tl.fromTo(
    state,
    { doorAngle: 0 },
    {
      doorAngle: LATCH_SETTLE_RAD,
      duration: spDur(0.006),
      ease: "power2.in",
      immediateRender: false,
    },
    sp(0.5),
  );
  tl.fromTo(
    state,
    { doorAngle: LATCH_SETTLE_RAD },
    {
      doorAngle: 1.75,
      duration: spDur(0.09),
      ease: "power2.inOut",
      immediateRender: false,
    },
    sp(0.506),
  );
  tl.fromTo(
    state,
    { voidDustOpacity: 1 },
    {
      voidDustOpacity: 0,
      duration: spDur(0.055),
      ease: "none",
      immediateRender: false,
    },
    sp(0.56),
  );
  tl.fromTo(
    state,
    { hallMoteOpacity: 0 },
    {
      hallMoteOpacity: 1,
      duration: spDur(0.045),
      ease: "none",
      immediateRender: false,
    },
    sp(0.615),
  );

  if (CTA_THEME === "gold") {
    // Hall motes shift gold->cream in light during sunrise, then hand over to dusk cream/bronze motes
    tl.fromTo(
      state,
      { hallMoteOpacity: 1 },
      {
        hallMoteOpacity: 0,
        duration: 0.02,
        ease: "none",
        immediateRender: false,
      },
      GOLD_PROGRESS.sunrise50,
    );
    tl.fromTo(
      state,
      { duskDustOpacity: 0 },
      {
        duskDustOpacity: 1,
        duration: 0.032,
        ease: "power1.out",
        immediateRender: false,
      },
      GOLD_PROGRESS.sunrise25,
    );
    tl.fromTo(
      state,
      { duskDustOpacity: 1 },
      {
        duskDustOpacity: 0,
        duration: 0.004,
        ease: "none",
        immediateRender: false,
      },
      GOLD_PROGRESS.endCardStart,
    );

    // D1 Golden Hour + D2 Terminator up to lower third (exact pre-dusk shape, frozen at 0.60 at 0.822)
    tl.fromTo(
      state,
      { duskGoldenProgress: 0 },
      {
        duskGoldenProgress: 1,
        duration: spDur(0.017),
        ease: "none",
        immediateRender: false,
      },
      sp(0.886),
    );
    tl.fromTo(
      state,
      { duskTerminatorProgress: 0 },
      {
        duskTerminatorProgress: 0.6,
        duration: GOLD_PROGRESS.lowerThird - sp(0.902),
        ease: "none",
        immediateRender: false,
      },
      sp(0.902),
    );

    // Dusk upper sky mirrors hall darkening up to lower third
    tl.fromTo(
      state,
      { duskSkyWarmth: 1.0 },
      {
        duskSkyWarmth: 0.56,
        duration: spDur(0.016),
        ease: "none",
        immediateRender: false,
      },
      sp(0.886),
    );
    tl.fromTo(
      state,
      { duskSkyWarmth: 0.56 },
      {
        duskSkyWarmth: 0.0,
        duration: GOLD_PROGRESS.lowerThird - sp(0.902),
        ease: "power1.inOut",
        immediateRender: false,
      },
      sp(0.902),
    );

    // Sunrise Flood (0.796 -> 0.848): swells upward smoothly at uniform luminance pace
    tl.fromTo(
      state,
      { sunriseProgress: 0 },
      {
        sunriseProgress: 1,
        duration: GOLD_PROGRESS.fullFlood - GOLD_PROGRESS.sunriseStart,
        ease: "none",
        immediateRender: false,
      },
      GOLD_PROGRESS.sunriseStart,
    );
    tl.fromTo(
      state,
      { goldBackdropMix: 0 },
      {
        goldBackdropMix: 1,
        duration: GOLD_PROGRESS.sunrise75 - GOLD_PROGRESS.sunriseStart,
        ease: "none",
        immediateRender: false,
      },
      GOLD_PROGRESS.sunriseStart,
    );
    tl.fromTo(
      state,
      { goldEaseToRich: 0 },
      {
        goldEaseToRich: 1,
        duration: GOLD_PROGRESS.goldPlateauStart - GOLD_PROGRESS.fullFlood,
        ease: "power1.inOut",
        immediateRender: false,
      },
      GOLD_PROGRESS.fullFlood,
    );

    // Exposure: S4 threshold adaptation (1 -> 2 -> 1 exact at sp(0.66))
    tl.fromTo(
      state,
      { exposure: 1 },
      {
        exposure: 2.0,
        duration: spDur(0.076),
        ease: "power1.in",
        immediateRender: false,
      },
      sp(0.54),
    );
    tl.fromTo(
      state,
      { exposure: 2.0 },
      {
        exposure: 1.0,
        duration: spDur(0.042),
        ease: "power2.out",
        immediateRender: false,
      },
      sp(0.616),
    );

    // Background warmth through door/hall -> stays 0 in gold mode since GoldBackdrop drives scene
    tl.fromTo(
      state,
      { bgWarmth: 0 },
      {
        bgWarmth: 0.5,
        duration: spDur(0.076),
        ease: "power1.in",
        immediateRender: false,
      },
      sp(0.54),
    );
    tl.fromTo(
      state,
      { bgWarmth: 0.5 },
      {
        bgWarmth: 1.0,
        duration: spDur(0.042),
        ease: "power2.out",
        immediateRender: false,
      },
      sp(0.616),
    );
    tl.fromTo(
      state,
      { bgWarmth: 1.0 },
      {
        bgWarmth: 0.56,
        duration: spDur(0.016),
        ease: "none",
        immediateRender: false,
      },
      sp(0.886),
    );
    tl.fromTo(
      state,
      { bgWarmth: 0.56 },
      {
        bgWarmth: 0.0,
        duration: GOLD_PROGRESS.lowerThird - sp(0.902),
        ease: "power1.inOut",
        immediateRender: false,
      },
      sp(0.902),
    );

    // Smooth ease -> Rich Gold [0.840..0.860], ReturnSheet settled cleanly for gold plateau [0.860..0.870]
    tl.fromTo(
      state,
      { returnSheetOpacity: 0 },
      {
        returnSheetOpacity: 1,
        duration: 0.014,
        ease: "power2.out",
        immediateRender: false,
      },
      0.842,
    );
    tl.fromTo(
      state,
      { returnSheetOpacity: 1 },
      {
        returnSheetOpacity: 0,
        duration: 0.002,
        ease: "none",
        immediateRender: false,
      },
      GOLD_PROGRESS.endCardStart,
    );
    tl.fromTo(
      state,
      { returnSheetSettle: 0 },
      {
        returnSheetSettle: 1,
        duration: 0.015,
        ease: "power2.out",
        immediateRender: false,
      },
      0.842,
    );
    tl.fromTo(
      state,
      { returnSheetFloat: 0 },
      {
        returnSheetFloat: 1,
        duration: 0.024,
        ease: "none",
        immediateRender: false,
      },
      GOLD_PROGRESS.goldPlateauStart,
    );

    // Rising #0d0d0d Curtain [0.870 .. 0.940] (0.070 smooth sweep -> 25/50/75% lip @ 0.9077/0.9179/0.9287, 100% @ 0.940)
    tl.fromTo(
      state,
      { curtainProgress: 0 },
      {
        curtainProgress: 1,
        duration: GOLD_PROGRESS.endCardStart - GOLD_PROGRESS.curtainStart,
        ease: "none",
        immediateRender: false,
      },
      GOLD_PROGRESS.curtainStart,
    );
  } else {
    // CTA_THEME === "dark" kill switch restores exact dark-amber dusk ending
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
  }

  // Chapter overlays S1-S3
  tl.fromTo(
    state,
    { chapter01Opacity: 0 },
    {
      chapter01Opacity: 1,
      duration: spDur(0.017),
      ease: "none",
      immediateRender: false,
    },
    sp(0.025),
  );
  tl.fromTo(
    state,
    { chapter01Opacity: 1 },
    {
      chapter01Opacity: 0,
      duration: spDur(0.018),
      ease: "none",
      immediateRender: false,
    },
    sp(0.175),
  );

  tl.fromTo(
    state,
    { chapter02Opacity: 0 },
    {
      chapter02Opacity: 1,
      duration: spDur(0.022),
      ease: "none",
      immediateRender: false,
    },
    sp(0.198),
  );
  tl.fromTo(
    state,
    { chapter02Opacity: 1 },
    {
      chapter02Opacity: 0,
      duration: spDur(0.022),
      ease: "none",
      immediateRender: false,
    },
    sp(0.325),
  );

  tl.fromTo(
    state,
    { chapter03Opacity: 0 },
    {
      chapter03Opacity: 1,
      duration: spDur(0.025),
      ease: "none",
      immediateRender: false,
    },
    sp(0.36),
  );
  tl.fromTo(
    state,
    { chapter03Opacity: 1 },
    {
      chapter03Opacity: 0,
      duration: spDur(0.024),
      ease: "none",
      immediateRender: false,
    },
    sp(0.538),
  );

  // Geometry-verified Hall text windows
  tl.fromTo(
    state,
    { hall01Opacity: 0 },
    {
      hall01Opacity: 1,
      duration: spDur(0.015),
      ease: "none",
      immediateRender: false,
    },
    sp(0.66),
  );
  tl.fromTo(
    state,
    { hall01Opacity: 1 },
    {
      hall01Opacity: 0,
      duration: spDur(0.015),
      ease: "none",
      immediateRender: false,
    },
    sp(0.695),
  );

  tl.fromTo(
    state,
    { hall02Opacity: 0 },
    {
      hall02Opacity: 1,
      duration: spDur(0.015),
      ease: "none",
      immediateRender: false,
    },
    sp(0.725),
  );
  tl.fromTo(
    state,
    { hall02Opacity: 1 },
    {
      hall02Opacity: 0,
      duration: spDur(0.015),
      ease: "none",
      immediateRender: false,
    },
    sp(0.753),
  );

  tl.fromTo(
    state,
    { hall03Opacity: 0 },
    {
      hall03Opacity: 1,
      duration: spDur(0.015),
      ease: "none",
      immediateRender: false,
    },
    sp(0.785),
  );
  tl.fromTo(
    state,
    { hall03Opacity: 1 },
    {
      hall03Opacity: 0,
      duration: spDur(0.015),
      ease: "none",
      immediateRender: false,
    },
    sp(0.811),
  );

  // S6 Facts Bay 4 overlay
  tl.fromTo(
    state,
    { factsOverlayOpacity: 0 },
    {
      factsOverlayOpacity: 1,
      duration: spDur(0.015),
      ease: "none",
      immediateRender: false,
    },
    sp(0.846),
  );
  tl.fromTo(
    state,
    { factsOverlayOpacity: 1 },
    {
      factsOverlayOpacity: 0,
      duration: spDur(0.015),
      ease: "none",
      immediateRender: false,
    },
    sp(0.875),
  );

  if (CTA_THEME === "gold") {
    // CTA overlay fades in smoothly before plateau, then gently clears ahead of rising curtain
    tl.fromTo(
      state,
      { ctaOverlayOpacity: 0 },
      {
        ctaOverlayOpacity: 1,
        duration: 0.007,
        ease: "power1.out",
        immediateRender: false,
      },
      0.853,
    );
    tl.fromTo(
      state,
      { ctaOverlayOpacity: 1 },
      {
        ctaOverlayOpacity: 0,
        duration: 0.014,
        ease: "power1.in",
        immediateRender: false,
      },
      0.872,
    );

    // S8 End Card is revealed upward inside rising curtain [0.906..0.940], settled 1.0 across [0.940..1.000] (0.06 plateau)
    tl.fromTo(
      state,
      { endCardOpacity: 0 },
      {
        endCardOpacity: 1,
        duration: 0.004,
        ease: "none",
        immediateRender: false,
      },
      GOLD_PROGRESS.curtainStart,
    );
    tl.fromTo(
      state,
      { endCardProgress: 0 },
      {
        endCardProgress: 1,
        duration: 0.044,
        ease: "none",
        immediateRender: false,
      },
      0.906,
    );
  } else {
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
  }

  // Station & Facts draw-on progress
  tl.fromTo(
    state,
    { station1Progress: 0 },
    {
      station1Progress: 1,
      duration: spDur(0.036),
      ease: "none",
      immediateRender: false,
    },
    sp(0.66),
  );
  tl.fromTo(
    state,
    { station2Progress: 0 },
    {
      station2Progress: 1,
      duration: spDur(0.036),
      ease: "none",
      immediateRender: false,
    },
    sp(0.72),
  );
  tl.fromTo(
    state,
    { station3Progress: 0 },
    {
      station3Progress: 1,
      duration: spDur(0.036),
      ease: "none",
      immediateRender: false,
    },
    sp(0.778),
  );
  tl.fromTo(
    state,
    { factsProgress: 0 },
    {
      factsProgress: 1,
      duration: spDur(0.038),
      ease: "none",
      immediateRender: false,
    },
    sp(0.848),
  );
  tl.fromTo(
    state,
    { factsCountProgress: 0 },
    {
      factsCountProgress: 1,
      duration: spDur(0.036),
      ease: "none",
      immediateRender: false,
    },
    sp(0.85),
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
    maxProgress >= 0.8
      ? CTA_THEME === "gold"
        ? [
            0.0,
            scaleFilmP(0.025),
            scaleFilmP(0.1),
            scaleFilmP(0.205),
            scaleFilmP(0.34),
            scaleFilmP(0.5),
            scaleFilmP(0.6),
            scaleFilmP(0.62),
            scaleFilmP(0.66),
            scaleFilmP(0.692),
            scaleFilmP(0.75),
            scaleFilmP(0.808),
            scaleFilmP(0.868),
            scaleFilmP(0.895),
            GOLD_PROGRESS.lowerThird,
            GOLD_PROGRESS.sunrise25,
            GOLD_PROGRESS.sunrise50,
            GOLD_PROGRESS.sunrise75,
            GOLD_PROGRESS.fullFlood,
            GOLD_PROGRESS.goldPlateauStart,
            GOLD_PROGRESS.goldPlateauEnd,
            GOLD_PROGRESS.curtain25,
            GOLD_PROGRESS.curtain50,
            GOLD_PROGRESS.curtain75,
            GOLD_PROGRESS.endCardStart,
            0.97,
            1.0,
          ]
        : [
            0.0, 0.025, 0.1, 0.13, 0.16, 0.2, 0.205, 0.34, 0.5, 0.54, 0.56, 0.58,
            0.6, 0.61, 0.62, 0.66, 0.692, 0.75, 0.808, 0.838, 0.85, 0.868, 0.886,
            0.895, 0.902, 0.912, 0.914, 0.917, 0.92, 0.924, 0.928, 0.939, 0.95,
            0.975, 1.0,
          ]
      : [0.0, 0.025, 0.1, 0.16, 0.205, 0.275, 0.34].map(scaleFilmP);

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
