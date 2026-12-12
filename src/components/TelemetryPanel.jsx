import React from 'react';
import { Activity, RotateCcw } from 'lucide-react';

const CHART_W = 680;
const CHART_H = 186;
const PAD = { top: 14, right: 42, bottom: 24, left: 40 };
const INNER_W = CHART_W - PAD.left - PAD.right;
const INNER_H = CHART_H - PAD.top - PAD.bottom;
const WINDOW_MS = 30000;
const MAX_DIST_CHART = 200; // Clamp visual Y-axis at 200 cm so 15 cm threshold is crisp and readable

export function TelemetryPanel({ telemetry, state, onResetCounters }) {
  const now = telemetry.length > 0 ? telemetry[telemetry.length - 1].t : Date.now();
  const minT = now - WINDOW_MS;

  const xOf = (t) => PAD.left + Math.max(0, Math.min(1, (t - minT) / WINDOW_MS)) * INNER_W;
  const yDist = (cm) =>
    PAD.top + INNER_H - (Math.min(MAX_DIST_CHART, Math.max(0, cm)) / MAX_DIST_CHART) * INNER_H;
  const yAngle = (deg) => PAD.top + INNER_H - (Math.min(90, Math.max(0, deg)) / 90) * INNER_H;

  // Build SVG polyline paths
  const measuredPath = telemetry
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.t).toFixed(1)} ${yDist(p.measuredDistance).toFixed(1)}`)
    .join(' ');

  const actualPath = telemetry
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.t).toFixed(1)} ${yDist(p.actualDistance).toFixed(1)}`)
    .join(' ');

  const gatePath = telemetry
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.t).toFixed(1)} ${yAngle(p.gateAngle).toFixed(1)}`)
    .join(' ');

  // Contiguous blocking window bands
  const blockedBands = [];
  let bandStart = null;
  telemetry.forEach((p, idx) => {
    if (p.blocked && bandStart === null) {
      bandStart = p.t;
    } else if (!p.blocked && bandStart !== null) {
      blockedBands.push({ start: bandStart, end: p.t });
      bandStart = null;
    }
    if (idx === telemetry.length - 1 && bandStart !== null) {
      blockedBands.push({ start: bandStart, end: p.t });
    }
  });

  const missedPoints = telemetry.filter((p) => p.missed);
  const thresholdY = yDist(15);

  return (
    <section className="flex flex-col rounded-xl border border-[#1F2A3E] bg-[#121826] p-4 shadow-lg">
      {/* Header & Legend */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-cyan-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Real-Time Telemetry &amp; Timing Analyzer (30s Window)
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[10.5px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3 bg-cyan-400" />
            MCU Dist
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3 border-t border-dashed border-slate-400" />
            True Dist
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3 bg-emerald-400" />
            Gate Angle
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500/35 border border-rose-500/50" />
            4s Block
          </span>
        </div>
      </div>

      {/* Rolling SVG Chart */}
      <div className="overflow-hidden rounded-lg border border-[#1E293B] bg-[#0A0F1A]">
        <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="h-auto w-full">
          {/* Horizontal Grid Lines */}
          {[0, 50, 100, 150, 200].map((cm) => {
            const y = yDist(cm);
            return (
              <g key={cm}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={CHART_W - PAD.right}
                  y2={y}
                  stroke="#172133"
                  strokeWidth="1"
                />
                <text
                  x={PAD.left - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="font-mono text-[9px]"
                  fill="#64748B"
                >
                  {cm === 200 ? '200+' : cm}
                </text>
              </g>
            );
          })}

          {/* Right Axis Labels (Gate Angle 0° / 90°) */}
          <text
            x={CHART_W - PAD.right + 6}
            y={yAngle(90) + 3}
            className="font-mono text-[9px]"
            fill="#34D399"
          >
            90°
          </text>
          <text
            x={CHART_W - PAD.right + 6}
            y={yAngle(0) + 3}
            className="font-mono text-[9px]"
            fill="#64748B"
          >
            0°
          </text>

          {/* Red Shaded Blocking Blind Windows */}
          {blockedBands.map((band, i) => {
            const x1 = xOf(band.start);
            const x2 = Math.max(x1 + 2, xOf(band.end));
            return (
              <rect
                key={i}
                x={x1}
                y={PAD.top}
                width={x2 - x1}
                height={INNER_H}
                fill="rgba(244, 63, 94, 0.18)"
                stroke="rgba(244, 63, 94, 0.35)"
                strokeWidth="0.75"
              />
            );
          })}

          {/* 15 cm Threshold Dashed Line */}
          <line
            x1={PAD.left}
            y1={thresholdY}
            x2={CHART_W - PAD.right}
            y2={thresholdY}
            stroke="#F59E0B"
            strokeWidth="1.1"
            strokeDasharray="4 4"
          />
          <text
            x={PAD.left + 4}
            y={thresholdY - 4}
            className="font-mono text-[8.5px] font-semibold"
            fill="#FBBF24"
          >
            15 cm threshold
          </text>

          {/* True Car Distance (subtle dashed) */}
          {actualPath && (
            <path
              d={actualPath}
              fill="none"
              stroke="#64748B"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
          )}

          {/* Gate Angle Step Line */}
          {gatePath && (
            <path
              d={gatePath}
              fill="none"
              stroke="#34D399"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
          )}

          {/* MCU Ultrasonic Distance Line */}
          {measuredPath && (
            <path
              d={measuredPath}
              fill="none"
              stroke="#38BDF8"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          )}

          {/* Missed Vehicle Markers */}
          {missedPoints.map((p, idx) => (
            <g key={idx} transform={`translate(${xOf(p.t)}, ${yDist(p.actualDistance)})`}>
              <circle r="4.5" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.2" />
              <text
                y="-8"
                textAnchor="middle"
                className="font-mono text-[8px] font-bold"
                fill="#FDA4AF"
              >
                MISSED
              </text>
            </g>
          ))}

          {/* X-Axis Time Markers */}
          {[-30, -20, -10, 0].map((sec) => {
            const x = PAD.left + ((sec + 30) / 30) * INNER_W;
            return (
              <text
                key={sec}
                x={x}
                y={CHART_H - 6}
                textAnchor="middle"
                className="font-mono text-[9px]"
                fill="#64748B"
              >
                {sec === 0 ? 'NOW' : `${sec}s`}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Live Math & KPI Strip */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        {/* Live Echo Formula */}
        <div className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#0B101C] px-3 py-2 lg:col-span-6">
          <div>
            <div className="font-mono text-[9.5px] uppercase tracking-wider text-slate-500">
              HC-SR04 Time-of-Flight Formula (~0.17 mm/µs)
            </div>
            <div className="mt-0.5 font-mono text-xs text-slate-200">
              <span className="text-sky-300">{state.echoDurationUs} µs</span>
              <span className="text-slate-500"> × 0.034 / 2 = </span>
              <span className="font-bold text-cyan-300">{state.measuredDistance} cm</span>
            </div>
          </div>
          {state.isBlocked && (
            <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-rose-300">
              HELD
            </span>
          )}
        </div>

        {/* KPI Counters */}
        <div className="grid grid-cols-3 gap-2 lg:col-span-6">
          <div className="rounded-lg border border-[#1E293B] bg-[#0B101C] px-2.5 py-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9.5px] uppercase text-slate-500">Passed</span>
              <button
                type="button"
                onClick={onResetCounters}
                title="Reset counters"
                className="text-slate-600 transition-colors hover:text-slate-300"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
            <div className="font-mono text-base font-bold text-emerald-300">
              {state.vehiclesPassed}
            </div>
          </div>

          <div
            className={`rounded-lg border px-2.5 py-1.5 transition-colors ${
              state.missedArrivals > 0
                ? 'border-rose-500/40 bg-rose-500/10'
                : 'border-[#1E293B] bg-[#0B101C]'
            }`}
          >
            <div className="font-mono text-[9.5px] uppercase text-slate-500">Missed</div>
            <div
              className={`font-mono text-base font-bold ${
                state.missedArrivals > 0 ? 'text-rose-400' : 'text-slate-300'
              }`}
            >
              {state.missedArrivals}
            </div>
          </div>

          <div className="rounded-lg border border-[#1E293B] bg-[#0B101C] px-2.5 py-1.5">
            <div className="font-mono text-[9.5px] uppercase text-slate-500">Loop Rate</div>
            <div
              className={`font-mono text-base font-bold ${
                state.isBlocked ? 'text-rose-400' : 'text-cyan-300'
              }`}
            >
              {state.loopRateHz.toFixed(1)} <span className="text-[10px] font-normal text-slate-500">Hz</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
