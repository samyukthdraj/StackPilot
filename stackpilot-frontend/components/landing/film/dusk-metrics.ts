import { CTA_THEME, GOLD_PROGRESS, unscalePreDuskP } from "./constants";

export const FLAT_FIELD_COLS = 24;
export const FLAT_FIELD_ROWS = 14;
export const FLAT_FIELD_THRESHOLD_PCT = 70;
export const FLAT_FIELD_DELTA_E = 4;

export interface LabTuple {
  L: number;
  a: number;
  b: number;
}

export interface HslTuple {
  h: number;
  s: number;
  l: number;
}

export interface FlatFieldSample {
  progress?: number;
  sharePct: number;
  dominantHex: string;
  dominantRgb: readonly [number, number, number];
  avgHex: string;
  avgRgb: readonly [number, number, number];
  avgLab: LabTuple;
  avgHsl: HslTuple;
  flagged: boolean;
  rowEdge?: RowEdgeReport;
}

export interface FlaggedProgressRange {
  startP: number;
  endP: number;
  spanP: number;
  sampleCount: number;
  maxSharePct: number;
  sampleDominantHex: string;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) =>
    Math.min(255, Math.max(0, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function srgbToLab(r: number, g: number, b: number): LabTuple {
  const lin = (u: number) => {
    const v = u / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const rl = lin(r);
  const gl = lin(g);
  const bl = lin(b);

  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

  const f = (t: number) =>
    t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;

  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function deltaE76(c1: LabTuple, c2: LabTuple): number {
  return Math.hypot(c1.L - c2.L, c1.a - c2.a, c1.b - c2.b);
}

export function rgbToHsl(r: number, g: number, b: number): HslTuple {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) * 0.5;
  if (d === 0) return { h: 0, s: 0, l };

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

/**
 * Samples a 24x14 grid from a WebGL RGBA framebuffer and flags when >= 70%
 * of grid cells fall within CIE76 deltaE <= 4 of a single dominant colour.
 */
export function analyzeRgbaBufferFlatField(
  rgba: Uint8Array,
  width: number,
  height: number,
  progress?: number,
): FlatFieldSample {
  const labs: LabTuple[] = [];
  const rgbs: Array<readonly [number, number, number]> = [];
  const candidates = new Map<string, LabTuple>();
  const candidateRgb = new Map<string, readonly [number, number, number]>();

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;

  for (let row = 0; row < FLAT_FIELD_ROWS; row++) {
    const py = Math.min(
      height - 1,
      Math.max(0, Math.floor(((row + 0.5) / FLAT_FIELD_ROWS) * height)),
    );
    for (let col = 0; col < FLAT_FIELD_COLS; col++) {
      const px = Math.min(
        width - 1,
        Math.max(0, Math.floor(((col + 0.5) / FLAT_FIELD_COLS) * width)),
      );
      const idx = (py * width + px) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      sumR += r;
      sumG += g;
      sumB += b;
      const lab = srgbToLab(r, g, b);
      labs.push(lab);
      rgbs.push([r, g, b]);

      const key = `${r >> 2},${g >> 2},${b >> 2}`;
      if (!candidates.has(key)) {
        candidates.set(key, lab);
        candidateRgb.set(key, [r, g, b]);
      }
    }
  }

  const total = labs.length;
  const avgR = Math.round(sumR / total);
  const avgG = Math.round(sumG / total);
  const avgB = Math.round(sumB / total);
  const avgLab = srgbToLab(avgR, avgG, avgB);
  const avgHsl = rgbToHsl(avgR, avgG, avgB);

  let bestCount = 0;
  let bestRgb: readonly [number, number, number] = [avgR, avgG, avgB];

  for (const [key, candLab] of candidates.entries()) {
    let count = 0;
    for (let i = 0; i < total; i++) {
      if (deltaE76(labs[i], candLab) <= FLAT_FIELD_DELTA_E) {
        count += 1;
      }
    }
    if (count > bestCount) {
      bestCount = count;
      bestRgb = candidateRgb.get(key) ?? bestRgb;
    }
  }

  const sharePct = (bestCount / total) * 100;
  return {
    progress,
    sharePct,
    dominantHex: rgbToHex(bestRgb[0], bestRgb[1], bestRgb[2]),
    dominantRgb: bestRgb,
    avgHex: rgbToHex(avgR, avgG, avgB),
    avgRgb: [avgR, avgG, avgB],
    avgLab,
    avgHsl,
    flagged: sharePct >= FLAT_FIELD_THRESHOLD_PCT,
  };
}

export function groupFlaggedRanges(
  samples: readonly FlatFieldSample[],
  maxStepGap = 0.006,
): FlaggedProgressRange[] {
  const ranges: FlaggedProgressRange[] = [];
  let active: FlaggedProgressRange | null = null;

  for (const s of samples) {
    const p = s.progress ?? 0;
    if (!s.flagged) {
      if (active) {
        ranges.push(active);
        active = null;
      }
      continue;
    }

    if (!active || p - active.endP > maxStepGap) {
      if (active) ranges.push(active);
      active = {
        startP: p,
        endP: p,
        spanP: 0,
        sampleCount: 1,
        maxSharePct: s.sharePct,
        sampleDominantHex: s.dominantHex,
      };
    } else {
      active.endP = p;
      active.spanP = Number((active.endP - active.startP).toFixed(4));
      active.sampleCount += 1;
      if (s.sharePct > active.maxSharePct) {
        active.maxSharePct = s.sharePct;
        active.sampleDominantHex = s.dominantHex;
      }
    }
  }

  if (active) ranges.push(active);
  return ranges;
}

interface OkLabColor {
  L: number;
  a: number;
  b: number;
}

function linearSrgbToOklab(r: number, g: number, b: number): OkLabColor {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const l_ = Math.cbrt(Math.max(0, l));
  const m_ = Math.cbrt(Math.max(0, m));
  const s_ = Math.cbrt(Math.max(0, s));
  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

function oklabToLinearSrgb(c: OkLabColor): [number, number, number] {
  const l_ = c.L + 0.3963377774 * c.a + 0.2158037573 * c.b;
  const m_ = c.L - 0.1055613458 * c.a - 0.0638541728 * c.b;
  const s_ = c.L - 0.0894841775 * c.a - 1.291485548 * c.b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return [
    Math.max(0, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

function hexToLinearRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const srgb = [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255,
  ];
  return srgb.map((v) =>
    v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4),
  ) as [number, number, number];
}

const DUSK_STOPS: ReadonlyArray<{ t: number; oklab: OkLabColor }> = [
  { t: 1.0, hex: "#f5f0e8" },
  { t: 0.78, hex: "#f3d27a" },
  { t: 0.56, hex: "#e9b84a" },
  { t: 0.34, hex: "#a8791c" },
  { t: 0.14, hex: "#4a3510" },
  { t: 0.0, hex: "#0d0d0d" },
].map((s) => {
  const [r, g, b] = hexToLinearRgb(s.hex);
  return { t: s.t, oklab: linearSrgbToOklab(r, g, b) };
});

/**
 * Perceptual OKLab keyframed dusk gradient preserving warm gold saturation
 * across mid-lightness without passing through neutral grey.
 */
export function evaluateDuskOklabLinear(skyWarmth: number): [number, number, number] {
  const w = Math.min(1, Math.max(0, skyWarmth));
  if (w >= 1) return hexToLinearRgb("#f5f0e8");
  if (w <= 0) return hexToLinearRgb("#0d0d0d");

  for (let i = 0; i < DUSK_STOPS.length - 1; i++) {
    const hi = DUSK_STOPS[i];
    const lo = DUSK_STOPS[i + 1];
    if (w <= hi.t && w >= lo.t) {
      const alpha = (w - lo.t) / Math.max(1e-5, hi.t - lo.t);
      return oklabToLinearSrgb({
        L: lo.oklab.L + (hi.oklab.L - lo.oklab.L) * alpha,
        a: lo.oklab.a + (hi.oklab.a - lo.oklab.a) * alpha,
        b: lo.oklab.b + (hi.oklab.b - lo.oklab.b) * alpha,
      });
    }
  }
  return hexToLinearRgb("#0d0d0d");
}

export interface DuskShaderState {
  duskMix: number;
  goldenHour: number;
  terminatorY: number;
  terminatorActive: number;
  bandIntensity: number;
  hallAlpha: number;
  shaftCropY: number;
  upperFalloff: number;
  sunriseProgress: number;
  floodFrontY: number;
}

export const GOLD_CTA_STOPS = {
  peakBright: "#f7d774",
  centerGlow: "#f3d27a",
  midGold: "#e9b84a",
  topGold: "#d49f2a",
  edgeGold: "#a8791c",
  bottomBronze: "#8a6a00",
  shadowUmber: "#4a3510",
  sheenCream: "#fff2c2",
  hairlineGold: "#f5c842",
  voidBg: "#0d0d0d",
} as const;

const _goldPeakLin = hexToLinearRgb(GOLD_CTA_STOPS.peakBright);
const _goldCenterLin = hexToLinearRgb(GOLD_CTA_STOPS.centerGlow);
const _goldMidLin = hexToLinearRgb(GOLD_CTA_STOPS.midGold);
const _goldTopLin = hexToLinearRgb(GOLD_CTA_STOPS.topGold);
const _goldEdgeLin = hexToLinearRgb(GOLD_CTA_STOPS.edgeGold);
const _goldBottomLin = hexToLinearRgb(GOLD_CTA_STOPS.bottomBronze);
const _goldSheenLin = hexToLinearRgb(GOLD_CTA_STOPS.sheenCream);
const _goldUmberLin = hexToLinearRgb(GOLD_CTA_STOPS.shadowUmber);
const _goldHairlineLin = hexToLinearRgb(GOLD_CTA_STOPS.hairlineGold);
const _goldVoidLin = hexToLinearRgb(GOLD_CTA_STOPS.voidBg);

function mixLin3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  const k = Math.min(1, Math.max(0, t));
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function smoothRange(a: number, b: number, x: number): number {
  const u = Math.min(1, Math.max(0, (x - a) / Math.max(1e-6, b - a)));
  return u * u * (3 - 2 * u);
}

/**
 * Evaluates full-screen Gold Sunrise -> Rich Gold CTA Backdrop in linear sRGB.
 * Smooth radial + vertical gradient, center glow near sheet, ~18% corner vignette,
 * legible left-column contrast, and faint 6% diagonal sheen (zero grey/blue).
 */
export function evaluateGoldSunriseSkyLinear(
  sunriseT: number,
  goldEaseToRich: number,
  duskSkyWarmth: number,
  uNorm: number,
  vNormBottomToTop: number,
  centerU = 0.68,
  centerV = 0.5,
  sheenPhase = 0.5,
): [number, number, number] {
  const s = Math.min(1, Math.max(0, sunriseT));
  const ease = Math.min(1, Math.max(0, goldEaseToRich));
  const u = Math.min(1, Math.max(0, uNorm));
  const v = Math.min(1, Math.max(0, vNormBottomToTop));

  const floorAnchorLin = mixLin3(_goldBottomLin, _goldEdgeLin, 0.78);
  const vertBase =
    v <= 0.45
      ? mixLin3(floorAnchorLin, _goldMidLin, v / 0.45)
      : mixLin3(_goldMidLin, _goldTopLin, (v - 0.45) / 0.55);

  const distSheet = Math.hypot((u - centerU) * 1.12, v - centerV);
  const centerGlowW = Math.exp(-Math.pow(distSheet / 0.48, 2));
  let richCol = mixLin3(vertBase, _goldCenterLin, centerGlowW * 0.92);

  // Subtle contrast cushion behind left CTA text column so dark ink #1a1405 @ 0.8 stays >= 4.5:1
  const textZoneY = 1 - smoothRange(0.24, 0.44, Math.abs(v - 0.5));
  const textZoneX = 1 - smoothRange(0.32, 0.5, u);
  richCol = mixLin3(richCol, _goldMidLin, textZoneX * textZoneY * 0.42);

  // ~18% corner vignette keeping corners >= 4.5:1 dark ink contrast & >= deltaE 12 span
  const radialEdge = smoothRange(
    0.38,
    0.99,
    Math.hypot(u - 0.52, v - 0.52) * 1.15,
  );
  richCol = mixLin3(richCol, _goldEdgeLin, radialEdge * 0.3);
  richCol = mixLin3(richCol, _goldBottomLin, radialEdge * 0.04);

  // Faint 6% diagonal sheen highlight
  const diag = u * 0.72 + v * 0.68 - sheenPhase;
  const sheen = Math.exp(-Math.pow(diag / 0.14, 2)) * 0.06;
  richCol = mixLin3(richCol, _goldSheenLin, sheen);

  const floodCore = mixLin3(
    _goldCenterLin,
    _goldPeakLin,
    Math.exp(-Math.pow(distSheet / 0.44, 2)),
  );
  const floodOuter = mixLin3(_goldMidLin, _goldEdgeLin, radialEdge * 0.7);
  const peakFloodCol = mixLin3(floodOuter, floodCore, centerGlowW * 0.94);

  if (ease > 0.0001) {
    return mixLin3(peakFloodCol, richCol, ease);
  }

  const sLin = Math.pow(s, 0.78);
  const floodV = -0.02 + 1.46 * sLin;
  const softSpan = 0.36 + 0.54 * sLin;
  const litMask = 1.0 - smoothRange(floodV - softSpan, floodV + softSpan, v);
  const [dr, dg, db] = evaluateDuskOklabLinear(duskSkyWarmth);
  const warmFloorMid = mixLin3(
    _goldUmberLin,
    _goldEdgeLin,
    smoothRange(0.08, 0.92, sLin),
  );
  const darkWarmed = mixLin3(
    [dr, dg, db],
    warmFloorMid,
    smoothRange(0.0, 0.88, sLin),
  );
  return mixLin3(
    darkWarmed,
    peakFloodCol,
    litMask * smoothRange(0.0, 0.92, 0.16 + sLin * 0.84),
  );
}

export function computeCurtainLipY(curtainProgress: number): number {
  const c = Math.min(1, Math.max(0, curtainProgress));
  if (c <= 0.0005) return -1.12;
  if (c >= 0.9995) return 1.0;
  return -1.12 + 2.12 * Math.pow(c, 0.76);
}

export function evaluateCurtainPixelLinear(
  baseLin: readonly [number, number, number],
  curtainProgress: number,
  vNormBottomToTop: number,
  viewportHeightPx: number,
): [number, number, number] {
  const c = Math.min(1, Math.max(0, curtainProgress));
  if (c <= 0.0005) return [baseLin[0], baseLin[1], baseLin[2]];
  if (c >= 0.9995) return [_goldVoidLin[0], _goldVoidLin[1], _goldVoidLin[2]];

  const v = Math.min(1, Math.max(0, vNormBottomToTop));
  const lipV = computeCurtainLipY(c);
  const hairlineH = 2.0 / Math.max(1, viewportHeightPx);
  const shadowH = 1.12;

  if (v <= lipV - hairlineH) {
    return [_goldVoidLin[0], _goldVoidLin[1], _goldVoidLin[2]];
  }
  if (v <= lipV) {
    return [_goldHairlineLin[0], _goldHairlineLin[1], _goldHairlineLin[2]];
  }
  if (v < lipV + shadowH) {
    const t = Math.min(1, Math.max(0, (v - lipV) / shadowH));
    const shadowAlpha = Math.pow(1 - t, 1.2) * 0.96;
    return mixLin3(baseLin, _goldVoidLin, shadowAlpha);
  }
  return [baseLin[0], baseLin[1], baseLin[2]];
}

export const CTA_AMBER_STOPS = {
  top: "#0d0b08",
  mid: "#141009",
  bot: "#261b0b",
  voidBg: "#0d0d0d",
} as const;

export function srgbRelativeLuminance(r: number, g: number, b: number): number {
  const lin = (u: number) => {
    const v = u / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * Single full-screen vertical sky gradient for D2 exit -> CTA amber scene -> End Card #0d0d0d.
 * Always passes through warm dark-amber stops (#14110a, #4a3510, CTA amber), never grey or blue.
 */
export function evaluateDuskVerticalSkyLinear(
  skyWarmth: number,
  ctaGradientMix: number,
  vNormBottomToTop: number,
): [number, number, number] {
  const v = Math.min(1, Math.max(0, vNormBottomToTop));
  const [baseR, baseG, baseB] = evaluateDuskOklabLinear(skyWarmth);

  if (ctaGradientMix <= 0.0001) {
    return [baseR, baseG, baseB];
  }

  const botLin = linearSrgbToOklab(...hexToLinearRgb(CTA_AMBER_STOPS.bot));
  const midLin = linearSrgbToOklab(...hexToLinearRgb(CTA_AMBER_STOPS.mid));
  const topLin = linearSrgbToOklab(...hexToLinearRgb(CTA_AMBER_STOPS.top));

  let ctaLab: OkLabColor;
  if (v <= 0.45) {
    const t = v / 0.45;
    ctaLab = {
      L: botLin.L + (midLin.L - botLin.L) * t,
      a: botLin.a + (midLin.a - botLin.a) * t,
      b: botLin.b + (midLin.b - botLin.b) * t,
    };
  } else {
    const t = (v - 0.45) / 0.55;
    ctaLab = {
      L: midLin.L + (topLin.L - midLin.L) * t,
      a: midLin.a + (topLin.a - midLin.a) * t,
      b: midLin.b + (topLin.b - midLin.b) * t,
    };
  }

  const [cr, cg, cb] = oklabToLinearSrgb(ctaLab);
  const m = Math.min(1, Math.max(0, ctaGradientMix));
  return [
    baseR + (cr - baseR) * m,
    baseG + (cg - baseG) * m,
    baseB + (cb - baseB) * m,
  ];
}

export function computeDuskShaderState(
  progress: number,
  duskGoldenProgress: number,
  duskTerminatorProgress: number,
): DuskShaderState {
  const smooth = (a: number, b: number, x: number) => {
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };

  if (CTA_THEME === "gold") {
    const preP = unscalePreDuskP(progress);
    if (preP <= 0.886) {
      return {
        duskMix: 0,
        goldenHour: 0,
        terminatorY: 8.5,
        terminatorActive: 0,
        bandIntensity: 0,
        hallAlpha: 1,
        shaftCropY: 8.5,
        upperFalloff: 2.4,
        sunriseProgress: 0,
        floodFrontY: 3.9,
      };
    }

    const duskMix = smooth(0.886, 0.892, preP);
    const goldenHour = Math.min(1, Math.max(0, duskGoldenProgress));

    if (progress <= GOLD_PROGRESS.lowerThird) {
      const k = Math.min(1, Math.max(0, duskTerminatorProgress / 0.6));
      const terminatorY = 5.0 + (3.9 - 5.0) * k;
      const terminatorActive = smooth(0.901, 0.9035, preP);
      return {
        duskMix,
        goldenHour,
        terminatorY,
        terminatorActive,
        bandIntensity: terminatorActive,
        hallAlpha: 1,
        shaftCropY: preP >= 0.902 ? terminatorY + 0.35 : 8.5,
        upperFalloff: 2.4,
        sunriseProgress: 0,
        floodFrontY: terminatorY,
      };
    }

    // Sunrise (0.822 -> 0.870): band halts at y=3.9 while upper falloff swells up 2.4 -> 13.0 world units
    const sunriseT = Math.min(
      1,
      Math.max(
        0,
        (progress - GOLD_PROGRESS.sunriseStart) /
          Math.max(1e-6, GOLD_PROGRESS.fullFlood - GOLD_PROGRESS.sunriseStart),
      ),
    );
    const upperFalloff = 2.4 + 10.6 * sunriseT;
    const floodFrontY = 3.9 + 11.6 * sunriseT;
    const hallAlpha =
      1.0 - smooth(GOLD_PROGRESS.lowerThird, GOLD_PROGRESS.sunrise75, progress);

    return {
      duskMix,
      goldenHour,
      terminatorY: 3.9,
      terminatorActive: 1,
      bandIntensity:
        1.0 - smooth(GOLD_PROGRESS.sunrise25, GOLD_PROGRESS.fullFlood, progress) * 0.45,
      hallAlpha,
      shaftCropY: 3.9 + 0.35 + sunriseT * 10.0,
      upperFalloff,
      sunriseProgress: sunriseT,
      floodFrontY,
    };
  }

  if (progress <= 0.886) {
    return {
      duskMix: 0,
      goldenHour: 0,
      terminatorY: 8.5,
      terminatorActive: 0,
      bandIntensity: 0,
      hallAlpha: 1,
      shaftCropY: 8.5,
      upperFalloff: 2.4,
      sunriseProgress: 0,
      floodFrontY: 8.5,
    };
  }

  const duskMix = smooth(0.886, 0.892, progress);
  const goldenHour = Math.min(1, Math.max(0, duskGoldenProgress));

  const termT = Math.min(1, Math.max(0, duskTerminatorProgress));
  let terminatorY: number;
  if (termT <= 0.6) {
    const k = termT / 0.6;
    terminatorY = 5.0 + (3.9 - 5.0) * k;
  } else {
    const k = (termT - 0.6) / 0.4;
    const accel = k * k * (0.45 + 0.55 * k);
    terminatorY = 3.9 + (-4.2 - 3.9) * accel;
  }

  const terminatorActive = smooth(0.901, 0.9035, progress);
  const bandIntensity =
    terminatorActive * (1.0 - smooth(0.9125, 0.9185, progress));
  const hallAlpha = 1.0 - smooth(0.9165, 0.9235, progress);

  return {
    duskMix,
    goldenHour,
    terminatorY,
    terminatorActive,
    bandIntensity,
    hallAlpha,
    shaftCropY: progress >= 0.902 ? terminatorY + 0.35 : 8.5,
    upperFalloff: 2.4,
    sunriseProgress: 0,
    floodFrontY: terminatorY,
  };
}

export interface RowEdgeReport {
  progress: number;
  maxRowEdgeDiff: number;
  fullFrameMaxRowEdgeDiff: number;
  meanFrameLum: number;
  threshold: number;
  bandVisibleInFrame: boolean;
  edgeFlagged: boolean;
  worstDarkBlueExcess: number;
  darkBlueFlagged: boolean;
}

export interface RowEdgeFlaggedRange {
  startP: number;
  endP: number;
  spanP: number;
  maxDiff: number;
  threshold: number;
}

export function analyzeRowEdgesAndWarmDarks(
  rgba: Uint8Array,
  width: number,
  height: number,
  progress: number,
  bandVisibleInFrame: boolean,
  sheetScreenBox?: { lNorm: number; rNorm: number; tNorm: number; bNorm: number },
  bottomUpRgba = true,
): RowEdgeReport {
  const numBands = 20; // each horizontal band = 5% of frame height
  const rowsPerBand = Math.max(1, Math.floor(height / numBands));
  const bandMeans: number[] = [];
  const fullBandMeans: number[] = [];
  let worstDarkBlueExcess = -Infinity;

  for (let band = 0; band < numBands; band++) {
    const y0 = Math.floor((band / numBands) * height);
    const y1 = Math.min(height, y0 + rowsPerBand);
    let lumSum = 0;
    let count = 0;
    let fullLumSum = 0;
    let fullCount = 0;

    for (let y = y0; y < y1; y++) {
      const yNormFromTop = bottomUpRgba
        ? 1 - (y + 0.5) / height
        : (y + 0.5) / height;
      const inSheetY =
        Boolean(sheetScreenBox) &&
        yNormFromTop >= (sheetScreenBox?.tNorm ?? 1) - 0.02 &&
        yNormFromTop <= (sheetScreenBox?.bNorm ?? 0) + 0.02;

      for (let col = 0; col < 24; col++) {
        const xNorm = (col + 0.5) / 24;
        const x = Math.min(width - 1, Math.floor(xNorm * width));
        const idx = (y * width + x) * 4;
        const r = rgba[idx];
        const g = rgba[idx + 1];
        const b = rgba[idx + 2];
        const lum = srgbRelativeLuminance(r, g, b);

        fullLumSum += lum;
        fullCount += 1;

        if (
          inSheetY &&
          sheetScreenBox &&
          xNorm >= sheetScreenBox.lNorm - 0.02 &&
          xNorm <= sheetScreenBox.rNorm + 0.02
        ) {
          continue;
        }
        lumSum += lum;
        count += 1;
        if (lum < 0.12) {
          const excess = b - r;
          if (excess > worstDarkBlueExcess) worstDarkBlueExcess = excess;
        }
      }
    }

    bandMeans.push(count > 0 ? lumSum / count : fullCount > 0 ? fullLumSum / fullCount : 0);
    fullBandMeans.push(fullCount > 0 ? fullLumSum / fullCount : 0);
  }

  let maxRowEdgeDiff = 0;
  let fullFrameMaxRowEdgeDiff = 0;
  for (let i = 0; i < bandMeans.length - 1; i++) {
    const diff = Math.abs(bandMeans[i + 1] - bandMeans[i]);
    if (diff > maxRowEdgeDiff) maxRowEdgeDiff = diff;
    const fDiff = Math.abs(fullBandMeans[i + 1] - fullBandMeans[i]);
    if (fDiff > fullFrameMaxRowEdgeDiff) fullFrameMaxRowEdgeDiff = fDiff;
  }

  const meanFrameLum =
    fullBandMeans.reduce((sum, v) => sum + v, 0) / Math.max(1, fullBandMeans.length);
  const threshold = bandVisibleInFrame ? 0.1 : 0.06;
  return {
    progress,
    maxRowEdgeDiff,
    fullFrameMaxRowEdgeDiff,
    meanFrameLum,
    threshold,
    bandVisibleInFrame,
    edgeFlagged: maxRowEdgeDiff > threshold,
    worstDarkBlueExcess:
      worstDarkBlueExcess === -Infinity ? 0 : worstDarkBlueExcess,
    darkBlueFlagged: worstDarkBlueExcess > 6,
  };
}

export function groupRowEdgeRanges(
  reports: readonly RowEdgeReport[],
  maxStepGap = 0.006,
): RowEdgeFlaggedRange[] {
  const ranges: RowEdgeFlaggedRange[] = [];
  let active: RowEdgeFlaggedRange | null = null;

  for (const r of reports) {
    if (!r.edgeFlagged) {
      if (active) {
        ranges.push(active);
        active = null;
      }
      continue;
    }

    if (!active || r.progress - active.endP > maxStepGap) {
      if (active) ranges.push(active);
      active = {
        startP: r.progress,
        endP: r.progress,
        spanP: 0,
        maxDiff: r.maxRowEdgeDiff,
        threshold: r.threshold,
      };
    } else {
      active.endP = r.progress;
      active.spanP = Number((active.endP - active.startP).toFixed(4));
      if (r.maxRowEdgeDiff > active.maxDiff) {
        active.maxDiff = r.maxRowEdgeDiff;
        active.threshold = r.threshold;
      }
    }
  }

  if (active) ranges.push(active);
  return ranges;
}
