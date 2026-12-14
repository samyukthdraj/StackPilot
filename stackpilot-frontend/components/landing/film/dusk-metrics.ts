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
  collapseGlow: number;
  shaftCropY: number;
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

  if (progress <= 0.886) {
    return {
      duskMix: 0,
      goldenHour: 0,
      terminatorY: 8.5,
      terminatorActive: 0,
      collapseGlow: 0,
      shaftCropY: 8.5,
    };
  }

  const duskMix = smooth(0.886, 0.892, progress);
  const goldenHour = Math.min(1, Math.max(0, duskGoldenProgress));

  // Quadratic ease-in sweep keeps the terminator + 0.5u gold band centered inside camera sightline
  // at 25% (0.907) and 50% (0.912) before sweeping down past the floor at 0.9185
  const sweepT = Math.min(1, Math.max(0, duskTerminatorProgress / 0.84));
  const curvedSweep = 0.55 * sweepT + 0.45 * sweepT * sweepT;
  const terminatorY = 6.6 + (-3.4 - 6.6) * curvedSweep;
  const termIn = smooth(0.901, 0.9035, progress);

  // Horizon collapse + deterministic flicker-out over [0.918 .. 0.9225] -> clean 0 at handoff 0.924
  const tailT = Math.min(1, Math.max(0, (progress - 0.918) / 0.0045));
  const flickerPulse =
    1.0 + 0.14 * Math.sin(progress * 1150.0) * (1.0 - tailT);
  const termFade = (1.0 - smooth(0.9185, 0.9225, progress)) * flickerPulse;
  const terminatorActive = Math.max(0, termIn * termFade);

  // Low collapsing horizon ridge glow peaks around floor collapse [0.912..0.920] and exits by 0.9215
  const collapseGlow =
    smooth(0.907, 0.912, progress) *
    (1.0 - smooth(0.9175, 0.9212, progress)) *
    Math.max(0, 1.0 + 0.12 * Math.sin(progress * 980.0));

  return {
    duskMix,
    goldenHour,
    terminatorY,
    terminatorActive,
    collapseGlow,
    shaftCropY: progress >= 0.902 ? terminatorY + 0.35 : 8.5,
  };
}
