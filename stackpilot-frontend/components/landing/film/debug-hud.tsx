"use client";

import { useMemo, useState } from "react";
import * as THREE from "three";
import { M1_MAX_PROGRESS, type QualityTier } from "./constants";
import { getFilmCameraPath, type SpeedSample } from "./camera-path";
import type {
  FlaggedProgressRange,
  FlatFieldSample,
  RowEdgeFlaggedRange,
  RowEdgeReport,
} from "./dusk-metrics";
import {
  evaluateDoorLeafClearance,
  runProjectedDiagnostics,
  type MeasuredLocalBounds,
} from "./projection";
import { createDefaultState, getShotIdForProgress, getShotLabel } from "./state";
import { createFilmTimeline, runReversibilityCheck, type ReversibilityReport } from "./timeline";

export interface SheetBrightnessSample {
  r: number;
  g: number;
  b: number;
  luminanceRatioPct: number;
}

export interface HallSurfaceSample {
  r: number;
  g: number;
  b: number;
  maxDiff: number;
}

export interface NavContrastSample {
  avgCanvasLuminance: number;
  contrastRatio: number;
  theme: "dark" | "light";
}

export interface FramePerfTelemetry {
  fps: number;
  avgFrameMs: number;
  p95FrameMs: number;
  inputToRenderLatencyMs: number | null;
  renderMode: string;
}

export interface DuskSweepReport {
  samples: FlatFieldSample[];
  flaggedRanges: FlaggedProgressRange[];
  maxFlaggedSpan: number;
  rowEdgeReports: RowEdgeReport[];
  rowEdgeFlaggedRanges: RowEdgeFlaggedRange[];
  rowEdgeFlaggedCount: number;
  maxRowEdgeDiff: number;
  maxLumStep: number;
  lumStepFlagged: boolean;
  worstDarkBlueExcess: number;
  sweepStartP: number;
  passed: boolean;
}

interface DebugHudProps {
  progress: number;
  maxRange: number;
  fullUnlocked: boolean;
  onToggleFullUnlock: () => void;
  telemetry: FramePerfTelemetry;
  probeFps: number | null;
  tier: QualityTier;
  onTierChange: (tier: QualityTier) => void;
  pingPong: boolean;
  onTogglePingPong: () => void;
  onScrubProgress: (p: number) => void;
  speedSamples: readonly SpeedSample[];
  assertionWarnings: readonly string[];
  currentCameraPos: readonly [number, number, number];
  sheetBrightness: SheetBrightnessSample | null;
  hallSurfaceSample: HallSurfaceSample | null;
  navContrastSample: NavContrastSample | null;
  flatFieldSample: FlatFieldSample | null;
  duskSweepReport: DuskSweepReport | null;
  duskSweepRunning: boolean;
  onRunDuskSweep: () => void;
  navHeightPx: number;
  measuredBounds: ReadonlyMap<number, MeasuredLocalBounds>;
  timelineSampleU?: (p: number) => number;
}

export function FilmDebugHud({
  progress,
  maxRange,
  fullUnlocked,
  onToggleFullUnlock,
  telemetry,
  probeFps,
  tier,
  onTierChange,
  pingPong,
  onTogglePingPong,
  onScrubProgress,
  speedSamples,
  assertionWarnings,
  currentCameraPos,
  sheetBrightness,
  hallSurfaceSample,
  navContrastSample,
  flatFieldSample,
  duskSweepReport,
  duskSweepRunning,
  onRunDuskSweep,
  navHeightPx,
  measuredBounds,
}: DebugHudProps) {
  const [expanded, setExpanded] = useState(true);
  const [showLayoutCheck, setShowLayoutCheck] = useState(false);
  const [revReport, setRevReport] = useState<ReversibilityReport | null>(null);

  const { waypoints } = getFilmCameraPath();
  const shotLabel = getShotLabel(getShotIdForProgress(progress));
  const maxSpeed = Math.max(
    0.001,
    ...speedSamples.map((s) => Math.abs(s.speed)),
  );

  const diagnostics = useMemo(() => {
    if (!showLayoutCheck) return null;
    const path = getFilmCameraPath();
    const { curvePath, evaluateLookAt } = path;
    const tempState = createDefaultState();
    const ctrl = createFilmTimeline(tempState);

    const proj = runProjectedDiagnostics((p, outPos, outLook) => {
      ctrl.applyProgress(p);
      curvePath.getPointAt(tempState.cameraU, outPos);
      evaluateLookAt(tempState.cameraU, outLook);
    }, measuredBounds);

    const doorClear = evaluateDoorLeafClearance((p) => {
      ctrl.applyProgress(p);
      const pt = new THREE.Vector3();
      curvePath.getPointAt(tempState.cameraU, pt);
      return { pos: pt, doorAngle: tempState.doorAngle };
    });

    ctrl.timeline.kill();
    return { proj, doorClear };
  }, [showLayoutCheck, measuredBounds]);

  const speedPolyline = speedSamples
    .map((s, idx) => {
      const x = (idx / Math.max(1, speedSamples.length - 1)) * 220;
      const y = 44 - (Math.max(0, s.speed) / maxSpeed) * 38;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const cursorX = (progress * 220).toFixed(1);

  return (
    <aside
      className="film-debug-hud"
      data-lenis-prevent
      aria-label="Film debug telemetry"
    >
      <div className="film-debug-top">
        <div className="film-debug-badges">
          <span className="film-debug-badge">p={progress.toFixed(3)}</span>
          <span className="film-debug-badge">{shotLabel}</span>
          <span className="film-debug-badge">{telemetry.fps} FPS</span>
          <span className="film-debug-badge">Tier: {tier}</span>
          {probeFps !== null && (
            <span className="film-debug-badge">Probe: {probeFps} FPS</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="film-debug-btn"
        >
          {expanded ? "Hide Details" : "Show Details"}
        </button>
      </div>

      <div className="film-debug-badges" style={{ marginBottom: 8 }}>
        <span className="film-debug-badge">
          avg {telemetry.avgFrameMs.toFixed(2)}ms · p95{" "}
          {telemetry.p95FrameMs.toFixed(2)}ms
        </span>
        <span className="film-debug-badge">
          90% Lat:{" "}
          {telemetry.inputToRenderLatencyMs !== null
            ? `${telemetry.inputToRenderLatencyMs.toFixed(0)}ms`
            : "scroll to sample"}
        </span>
        <span className="film-debug-badge">{telemetry.renderMode}</span>
        <span className="film-debug-badge">--nav-h: {navHeightPx}px</span>
        {sheetBrightness && (
          <span className="film-debug-badge">
            Sheet Lum: {sheetBrightness.luminanceRatioPct.toFixed(1)}% (rgb{" "}
            {sheetBrightness.r},{sheetBrightness.g},{sheetBrightness.b})
          </span>
        )}
        {hallSurfaceSample && (
          <span className="film-debug-badge">
            Hall RGB: {hallSurfaceSample.r},{hallSurfaceSample.g},
            {hallSurfaceSample.b} (±{hallSurfaceSample.maxDiff})
          </span>
        )}
        {navContrastSample && (
          <span className="film-debug-badge">
            Nav ({navContrastSample.theme}): {navContrastSample.contrastRatio.toFixed(1)}
            :1 (bgY {navContrastSample.avgCanvasLuminance.toFixed(2)})
          </span>
        )}
        {flatFieldSample && (
          <>
            <span
              className="film-debug-badge"
              style={{
                color: flatFieldSample.flagged ? "#fca5a5" : "#86efac",
              }}
            >
              FlatField: {flatFieldSample.sharePct.toFixed(0)}%{" "}
              {flatFieldSample.dominantHex} · S=
              {flatFieldSample.avgHsl.s.toFixed(2)} L=
              {flatFieldSample.avgHsl.l.toFixed(2)}
              {flatFieldSample.flagged ? " FLAGGED" : ""}
            </span>
            {flatFieldSample.rowEdge && (
              <span
                className="film-debug-badge"
                style={{
                  color:
                    flatFieldSample.rowEdge.edgeFlagged ||
                    flatFieldSample.rowEdge.darkBlueFlagged
                      ? "#fca5a5"
                      : "#86efac",
                }}
              >
                RowEdge: {flatFieldSample.rowEdge.maxRowEdgeDiff.toFixed(3)} /{" "}
                {flatFieldSample.rowEdge.threshold.toFixed(2)} · B-R=
                {flatFieldSample.rowEdge.worstDarkBlueExcess}
                {flatFieldSample.rowEdge.edgeFlagged ? " EDGE-FAIL" : ""}
                {flatFieldSample.rowEdge.darkBlueFlagged ? " BLUE-FAIL" : ""}
              </span>
            )}
          </>
        )}
      </div>

      <div className="film-debug-controls">
        <label className="film-debug-slider-label">
          <span>
            Scrub (0 → {maxRange.toFixed(2)}) · cam=(
            {currentCameraPos.map((n) => n.toFixed(2)).join(", ")})
          </span>
          <input
            type="range"
            min={0}
            max={maxRange}
            step={0.002}
            value={progress}
            onChange={(e) => onScrubProgress(Number(e.target.value))}
            className="film-debug-slider"
          />
        </label>

        <div className="film-debug-btn-row">
          <button
            type="button"
            onClick={onTogglePingPong}
            className={`film-debug-btn ${pingPong ? "is-active" : ""}`}
          >
            {pingPong ? "Stop Ping-Pong" : "Ping-Pong"}
          </button>
          <button
            type="button"
            onClick={onToggleFullUnlock}
            className={`film-debug-btn ${fullUnlocked ? "is-active" : ""}`}
          >
            {fullUnlocked
              ? `Lock M1 (0–${M1_MAX_PROGRESS})`
              : "Unlock Path (0–1)"}
          </button>
          {(["HIGH", "MEDIUM", "LOW"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onTierChange(t)}
              className={`film-debug-btn ${tier === t ? "is-active" : ""}`}
            >
              {t}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setRevReport(runReversibilityCheck(1))}
            className="film-debug-btn"
          >
            Test Reversibility
          </button>
          <button
            type="button"
            onClick={() => setShowLayoutCheck((v) => !v)}
            className={`film-debug-btn ${showLayoutCheck ? "is-active" : ""}`}
          >
            Safe Zones / Overlaps
          </button>
          <button
            type="button"
            onClick={onRunDuskSweep}
            disabled={duskSweepRunning}
            className={`film-debug-btn ${duskSweepRunning ? "is-active" : ""}`}
          >
            {duskSweepRunning ? "Sweeping Dusk..." : "Sweep Dusk (24x14)"}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="film-debug-details">
          <div className="film-debug-panel">
            <div className="film-debug-sub">Speed Profile (du/dp)</div>
            <svg viewBox="0 0 220 48" className="film-debug-graph">
              <line
                x1="0"
                y1="44"
                x2="220"
                y2="44"
                stroke="rgba(245,240,232,0.2)"
                strokeWidth="1"
              />
              <polyline
                fill="none"
                stroke="#f5c842"
                strokeWidth="1.5"
                points={speedPolyline}
              />
              <line
                x1={cursorX}
                y1="2"
                x2={cursorX}
                y2="46"
                stroke="#fff2c2"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
            </svg>
          </div>

          {assertionWarnings.length > 0 && (
            <div className="film-debug-warn">
              Assertions: {assertionWarnings.join(" | ")}
            </div>
          )}

          {revReport && (
            <div
              className={`film-debug-rev ${revReport.passed ? "is-pass" : "is-fail"}`}
            >
              Reversibility ({revReport.stepsChecked} pts fwd/rev):{" "}
              {revReport.passed ? "PASS" : "FAIL"} · maxDelta=
              {revReport.maxStateDelta.toExponential(1)}
            </div>
          )}

          {duskSweepReport && (
            <div
              className={`film-debug-rev ${duskSweepReport.passed ? "is-pass" : "is-fail"}`}
              data-testid="dusk-sweep-summary"
            >
              <div>
                Dusk 24x14 Detector ({duskSweepReport.samples.length} pts):{" "}
                {duskSweepReport.passed ? "PASS" : "FAIL"} · maxFlaggedSpan=
                {duskSweepReport.maxFlaggedSpan.toFixed(3)} (limit 0.008)
              </div>
              <div style={{ fontSize: 10, marginTop: 3 }}>
                RowEdge ({duskSweepReport.sweepStartP.toFixed(3)}..1.0): maxDiff=
                {duskSweepReport.maxRowEdgeDiff.toFixed(3)} · maxStepLum=
                {duskSweepReport.maxLumStep.toFixed(3)} · flaggedSteps=
                {duskSweepReport.rowEdgeFlaggedCount} · worst B-R=
                {duskSweepReport.worstDarkBlueExcess} (limit 6)
              </div>
              {duskSweepReport.flaggedRanges.length > 0 && (
                <div style={{ fontSize: 10, marginTop: 4 }}>
                  Flat Flagged:{" "}
                  {duskSweepReport.flaggedRanges
                    .map(
                      (r) =>
                        `[${r.startP.toFixed(3)}..${r.endP.toFixed(3)}] (${r.maxSharePct.toFixed(0)}% ${r.sampleDominantHex})`,
                    )
                    .join(" | ")}
                </div>
              )}
              {duskSweepReport.rowEdgeFlaggedRanges.length > 0 && (
                <div style={{ fontSize: 10, marginTop: 3 }}>
                  Edge Flagged:{" "}
                  {duskSweepReport.rowEdgeFlaggedRanges
                    .map(
                      (r) =>
                        `[${r.startP.toFixed(3)}..${r.endP.toFixed(3)}] (diff=${r.maxDiff.toFixed(3)} > ${r.threshold.toFixed(2)})`,
                    )
                    .join(" | ")}
                </div>
              )}
            </div>
          )}

          {diagnostics && (
            <div className="film-debug-table-wrap">
              <div className="film-debug-sub">
                Live Check: SafeErr={diagnostics.proj.totalSafeViolations} ·
                Overlaps={diagnostics.proj.totalWordOverlaps} · Occl=
                {diagnostics.proj.totalOccludedWords} · DoorClear=
                {diagnostics.doorClear.minCameraToLeafDistance.toFixed(2)}u
              </div>
              <table className="film-debug-table">
                <thead>
                  <tr>
                    <th>VP</th>
                    <th>p</th>
                    <th>Ovl</th>
                    <th>Occl</th>
                    <th>MaxCap</th>
                  </tr>
                </thead>
                <tbody>
                  {diagnostics.proj.overlapRows.map((r) => (
                    <tr key={`${r.viewport}-${r.progress}`}>
                      <td>{r.viewport}</td>
                      <td>{r.progress.toFixed(2)}</td>
                      <td>{r.overlapCount}</td>
                      <td>{r.occludedCount}</td>
                      <td>{r.maxCapPx.toFixed(1)}px</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="film-debug-sub" style={{ marginTop: 6 }}>
                Hall Framing (Fill% / NextPeek%):
              </div>
              <table className="film-debug-table">
                <thead>
                  <tr>
                    <th>VP</th>
                    <th>Station</th>
                    <th>Fill</th>
                    <th>NextPeek</th>
                  </tr>
                </thead>
                <tbody>
                  {diagnostics.proj.hallFramingRows.map((hr) => (
                    <tr key={`${hr.viewport}-${hr.station}`}>
                      <td>{hr.viewport}</td>
                      <td>{hr.station}</td>
                      <td>{hr.activeFillPct.toFixed(1)}%</td>
                      <td>
                        {hr.nextEdgePeekPct !== null
                          ? `${hr.nextEdgePeekPct.toFixed(1)}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="film-debug-table-wrap">
            <table className="film-debug-table">
              <thead>
                <tr>
                  <th>Waypoint</th>
                  <th>p</th>
                  <th>u</th>
                  <th>pos (x, y, z)</th>
                </tr>
              </thead>
              <tbody>
                {waypoints.map((wp) => (
                  <tr
                    key={wp.name}
                    onClick={() =>
                      onScrubProgress(
                        fullUnlocked
                          ? wp.progress
                          : Math.min(M1_MAX_PROGRESS, wp.progress),
                      )
                    }
                    className="film-debug-wp-row"
                  >
                    <td>{wp.name}</td>
                    <td>{wp.progress.toFixed(3)}</td>
                    <td>{wp.u.toFixed(4)}</td>
                    <td>
                      ({wp.position.x.toFixed(2)}, {wp.position.y.toFixed(2)},{" "}
                      {wp.position.z.toFixed(2)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </aside>
  );
}
