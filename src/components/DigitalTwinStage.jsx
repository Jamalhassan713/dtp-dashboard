import React, { useRef, useState } from 'react';
import { Car, Eraser, Zap, AlertTriangle, CheckCircle2, Radio } from 'lucide-react';

// Piecewise linear scale so 2..50 cm has generous visual precision near the 15 cm threshold
const SENSOR_X = 112;
const LANE_MIN_X = 136; // 2 cm
const LANE_MID_X = 360; // 50 cm
const LANE_MAX_X = 690; // 400 cm

function distanceToX(cm) {
  const clamped = Math.max(2, Math.min(400, cm));
  if (clamped <= 50) {
    return LANE_MIN_X + ((clamped - 2) / (50 - 2)) * (LANE_MID_X - LANE_MIN_X);
  }
  return LANE_MID_X + ((clamped - 50) / (400 - 50)) * (LANE_MAX_X - LANE_MID_X);
}

function xToDistance(x) {
  const clamped = Math.max(LANE_MIN_X, Math.min(LANE_MAX_X, x));
  if (clamped <= LANE_MID_X) {
    return Math.round(2 + ((clamped - LANE_MIN_X) / (LANE_MID_X - LANE_MIN_X)) * (50 - 2));
  }
  return Math.round(50 + ((clamped - LANE_MID_X) / (LANE_MAX_X - LANE_MID_X)) * (400 - 50));
}

const THRESHOLD_X = distanceToX(15);

export function DigitalTwinStage({
  actualDistance,
  onDistanceChange,
  state,
  mode,
  scenarioActive,
  scenarioBanner,
  onScenarioArrive,
  onScenarioClear,
  onScenarioSecondCar,
}) {
  const svgRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const carFrontX = distanceToX(actualDistance);
  const isInZone = actualDistance < 15;
  const isGateOpen = state.gateAngle >= 45;
  const isBlocked = state.isBlocked;

  const updateFromClientX = (clientX) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const viewBoxX = ((clientX - rect.left) / rect.width) * 760;
    onDistanceChange(xToDistance(viewBoxX));
  };

  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  // Physical LED colors (D2 is always physical Red, D3 is always physical Green)
  const physRedOn = state.pins.D2;
  const physGreenOn = state.pins.D3;

  return (
    <section className="flex flex-col rounded-xl border border-[#1F2A3E] bg-[#121826] p-4 shadow-lg">
      {/* Panel Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-cyan-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            2D Digital Twin — Entry Lane &amp; Barrier Actuator
          </h2>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="text-slate-400">
            True Distance:{' '}
            <strong className={isInZone ? 'text-cyan-300' : 'text-slate-100'}>
              {actualDistance} cm
            </strong>
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-400">
            MCU Reading:{' '}
            <strong className={isBlocked ? 'text-rose-400' : 'text-emerald-300'}>
              {state.measuredDistance} cm{isBlocked ? ' (FROZEN)' : ''}
            </strong>
          </span>
        </div>
      </div>

      {/* Interactive SVG Stage */}
      <div className="relative overflow-hidden rounded-lg border border-[#1E293B] bg-[#0A0F1A]">
        {/* Scenario Status Overlay Banner */}
        {scenarioBanner && (
          <div
            className={`absolute left-3 top-3 z-10 flex items-center gap-2 rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium backdrop-blur-md ${
              scenarioBanner.type === 'error'
                ? 'border-rose-500/50 bg-rose-950/85 text-rose-200'
                : scenarioBanner.type === 'success'
                ? 'border-emerald-500/50 bg-emerald-950/85 text-emerald-200'
                : 'border-cyan-500/40 bg-slate-900/85 text-cyan-200'
            }`}
          >
            {scenarioBanner.type === 'error' ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
            ) : scenarioBanner.type === 'success' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <Zap className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
            )}
            <span>{scenarioBanner.text}</span>
          </div>
        )}

        {/* Sensor Blind Overlay Pill */}
        {isBlocked && (
          <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-md border border-rose-500/50 bg-rose-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-rose-300">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-ping" />
            SENSOR BLIND · {(state.phaseRemainingMs / 1000).toFixed(1)}s
          </div>
        )}

        <svg
          ref={svgRef}
          viewBox="0 0 760 250"
          className="h-auto w-full select-none touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <defs>
            <pattern id="twinGrid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#151F33"
                strokeWidth="0.8"
              />
            </pattern>
            <linearGradient id="asphalt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#121826" />
              <stop offset="50%" stopColor="#171F30" />
              <stop offset="100%" stopColor="#111724" />
            </linearGradient>
            <linearGradient id="carBody" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0EA5E9" />
              <stop offset="50%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#0369A1" />
            </linearGradient>
            <pattern id="barrierStripes" width="16" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="10" fill="#EF4444" />
              <rect x="8" width="8" height="10" fill="#F8FAFC" />
            </pattern>
            <filter id="glowCyan" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Engineering Blueprint Background */}
          <rect width="760" height="250" fill="url(#twinGrid)" />

          {/* Road Lane Surface */}
          <rect x="0" y="64" width="760" height="122" fill="url(#asphalt)" />
          <line x1="0" y1="64" x2="760" y2="64" stroke="#28354D" strokeWidth="2" />
          <line x1="0" y1="186" x2="760" y2="186" stroke="#28354D" strokeWidth="2" />
          {/* Dashed center lane markings */}
          <line
            x1="145"
            y1="125"
            x2="740"
            y2="125"
            stroke="#334155"
            strokeWidth="2"
            strokeDasharray="16 14"
          />

          {/* Detection Zone Highlight (< 15 cm) */}
          <rect
            x={SENSOR_X}
            y="65"
            width={THRESHOLD_X - SENSOR_X}
            height="120"
            fill={isInZone ? 'rgba(56, 189, 248, 0.14)' : 'rgba(56, 189, 248, 0.05)'}
          />

          {/* 15 cm Threshold Dashed Line */}
          <line
            x1={THRESHOLD_X}
            y1="52"
            x2={THRESHOLD_X}
            y2="196"
            stroke={isInZone ? '#38BDF8' : '#F59E0B'}
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
          <rect
            x={THRESHOLD_X - 36}
            y="34"
            width="72"
            height="17"
            rx="4"
            fill="#0F172A"
            stroke={isInZone ? '#38BDF8' : '#F59E0B'}
            strokeWidth="1"
          />
          <text
            x={THRESHOLD_X}
            y="45.5"
            textAnchor="middle"
            className="font-mono text-[9px] font-semibold"
            fill={isInZone ? '#7DD3FC' : '#FCD34D'}
          >
            15 cm LIMIT
          </text>

          {/* HC-SR04 Ultrasonic Sensor Module */}
          <g transform={`translate(${SENSOR_X - 32}, 98)`}>
            <rect
              x="0"
              y="0"
              width="30"
              height="54"
              rx="4"
              fill="#0F2942"
              stroke="#38BDF8"
              strokeWidth="1.2"
            />
            {/* Dual Transducer Rings */}
            <circle cx="24" cy="15" r="7" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="24" cy="15" r="3" fill="#0F172A" />
            <circle cx="24" cy="39" r="7" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="24" cy="39" r="3" fill="#0F172A" />
            <text
              x="9"
              y="30"
              textAnchor="middle"
              transform="rotate(-90 9 30)"
              className="font-mono text-[7px] font-bold"
              fill="#7DD3FC"
            >
              HC-SR04
            </text>
          </g>

          {/* Animated Ultrasonic Wave Arcs (disabled when MCU is blocked) */}
          {!isBlocked && (
            <g transform={`translate(${SENSOR_X + 2}, 125)`}>
              <path
                d="M 4 -14 Q 14 0 4 14"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2"
                strokeLinecap="round"
                className="animate-wave-1"
              />
              <path
                d="M 4 -14 Q 14 0 4 14"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="animate-wave-2"
              />
              <path
                d="M 4 -14 Q 14 0 4 14"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="1.5"
                strokeLinecap="round"
                className="animate-wave-3"
              />
            </g>
          )}

          {/* Distance Measurement Callout Line from Sensor to Car Front */}
          <g>
            <line
              x1={SENSOR_X + 2}
              y1="176"
              x2={carFrontX}
              y2="176"
              stroke={isBlocked ? '#F43F5E' : '#38BDF8'}
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.7"
            />
            <line x1={SENSOR_X + 2} y1="172" x2={SENSOR_X + 2} y2="180" stroke={isBlocked ? '#F43F5E' : '#38BDF8'} strokeWidth="1.2" />
            <line x1={carFrontX} y1="172" x2={carFrontX} y2="180" stroke={isBlocked ? '#F43F5E' : '#38BDF8'} strokeWidth="1.2" />
            <text
              x={(SENSOR_X + carFrontX) / 2}
              y="172"
              textAnchor="middle"
              className="font-mono text-[9.5px] font-semibold"
              fill={isBlocked ? '#FDA4AF' : '#7DD3FC'}
            >
              {actualDistance} cm
            </text>
          </g>

          {/* SG90 Servo Barrier Assembly */}
          <g transform="translate(122, 48)">
            {/* Pivot Housing Post */}
            <rect
              x="-14"
              y="-12"
              width="28"
              height="26"
              rx="4"
              fill="#1E293B"
              stroke="#475569"
              strokeWidth="1.5"
            />
            {/* Physical LED indicators on the barrier kiosk */}
            <circle
              cx="-5"
              cy="-3"
              r="3.2"
              fill={physRedOn ? '#EF4444' : '#3F1D24'}
              stroke="#0F172A"
              strokeWidth="0.8"
            />
            <circle
              cx="5"
              cy="-3"
              r="3.2"
              fill={physGreenOn ? '#22C55E' : '#143322'}
              stroke="#0F172A"
              strokeWidth="0.8"
            />

            {/* Animated Rotating Barrier Arm (0 deg = vertical blocking lane, 90 deg = rotated open) */}
            <g
              style={{
                transformOrigin: '0px 6px',
                transform: `rotate(${isGateOpen ? -90 : 0}deg)`,
                transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <rect
                x="-4.5"
                y="6"
                width="9"
                height="122"
                rx="3"
                fill="url(#barrierStripes)"
                stroke="#0F172A"
                strokeWidth="1"
              />
              <circle cx="0" cy="6" r="5" fill="#94A3B8" stroke="#0F172A" strokeWidth="1.5" />
            </g>

            {/* Live Servo Angle Readout */}
            <rect
              x="-34"
              y="-34"
              width="68"
              height="17"
              rx="4"
              fill="#0F172A"
              stroke={isGateOpen ? '#22C55E' : '#475569'}
              strokeWidth="1"
            />
            <text
              x="0"
              y="-22.5"
              textAnchor="middle"
              className="font-mono text-[9px] font-semibold"
              fill={isGateOpen ? '#86EFAC' : '#CBD5E1'}
            >
              SG90 · {state.gateAngle}°
            </text>
          </g>

          {/* Draggable Vehicle */}
          <g
            transform={`translate(${carFrontX}, 93)`}
            className={dragging ? 'cursor-grabbing' : 'cursor-grab'}
          >
            {/* Headlight Beams */}
            <polygon
              points="0,12 -34,2 -34,24"
              fill="rgba(250, 204, 21, 0.14)"
            />
            <polygon
              points="0,52 -34,40 -34,62"
              fill="rgba(250, 204, 21, 0.14)"
            />
            {/* Shadow */}
            <rect x="4" y="6" width="114" height="58" rx="14" fill="rgba(0,0,0,0.45)" />
            {/* Wheels */}
            <rect x="16" y="0" width="22" height="7" rx="2" fill="#0F172A" />
            <rect x="78" y="0" width="22" height="7" rx="2" fill="#0F172A" />
            <rect x="16" y="57" width="22" height="7" rx="2" fill="#0F172A" />
            <rect x="78" y="57" width="22" height="7" rx="2" fill="#0F172A" />
            {/* Main Chassis */}
            <rect
              x="0"
              y="4"
              width="116"
              height="56"
              rx="14"
              fill="url(#carBody)"
              stroke={dragging ? '#7DD3FC' : '#38BDF8'}
              strokeWidth={dragging ? '2' : '1.2'}
            />
            {/* Windshield & Cabin */}
            <path
              d="M 28 11 L 46 13 L 46 51 L 28 53 Q 22 32 28 11 Z"
              fill="#0B1324"
              opacity="0.88"
            />
            <rect x="48" y="13" width="38" height="38" rx="6" fill="#0369A1" stroke="#38BDF8" strokeOpacity="0.35" />
            <path
              d="M 88 15 L 98 13 Q 103 32 98 51 L 88 49 Z"
              fill="#0B1324"
              opacity="0.78"
            />
            {/* Headlights & Taillights */}
            <rect x="1" y="10" width="4" height="10" rx="2" fill="#FEF08A" />
            <rect x="1" y="44" width="4" height="10" rx="2" fill="#FEF08A" />
            <rect x="111" y="11" width="4" height="10" rx="1.5" fill="#F87171" />
            <rect x="111" y="43" width="4" height="10" rx="1.5" fill="#F87171" />
            {/* Drag Handle Hint */}
            <text
              x="67"
              y="35"
              textAnchor="middle"
              className="font-mono text-[8px] font-semibold tracking-wider"
              fill="#E0F2FE"
            >
              DRAG CAR
            </text>
          </g>

          {/* Bottom Distance Scale Ruler */}
          <g transform="translate(0, 212)">
            <line x1={LANE_MIN_X} y1="0" x2={LANE_MAX_X} y2="0" stroke="#334155" strokeWidth="1" />
            {[2, 15, 30, 50, 120, 250, 400].map((cm) => {
              const tx = distanceToX(cm);
              const isTrig = cm === 15;
              return (
                <g key={cm} transform={`translate(${tx}, 0)`}>
                  <line
                    x1="0"
                    y1="-4"
                    x2="0"
                    y2="5"
                    stroke={isTrig ? '#F59E0B' : '#475569'}
                    strokeWidth={isTrig ? '1.5' : '1'}
                  />
                  <text
                    x="0"
                    y="17"
                    textAnchor="middle"
                    className="font-mono text-[9.5px]"
                    fill={isTrig ? '#FCD34D' : '#64748B'}
                  >
                    {cm}cm
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Precision Slider + One-Click Evaluation Scenarios */}
      <div className="mt-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-3">
          <span className="shrink-0 font-mono text-[11px] text-slate-400">2 cm</span>
          <input
            type="range"
            min={2}
            max={400}
            value={actualDistance}
            onChange={(e) => onDistanceChange(Number(e.target.value))}
            aria-label="Vehicle distance from HC-SR04 sensor in centimeters"
            className="telemetry-slider w-full"
          />
          <span className="shrink-0 font-mono text-[11px] text-slate-400">400 cm</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onScenarioArrive}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-medium text-cyan-200 transition-colors hover:bg-cyan-500/20"
          >
            <Car className="h-3.5 w-3.5" />
            <span>Vehicle Arrives (10 cm)</span>
          </button>

          <button
            type="button"
            onClick={onScenarioClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700/80"
          >
            <Eraser className="h-3.5 w-3.5 text-slate-400" />
            <span>Clear Lane (120 cm)</span>
          </button>

          <button
            type="button"
            onClick={onScenarioSecondCar}
            disabled={scenarioActive === 'second-car'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all ${
              scenarioActive === 'second-car'
                ? 'cursor-wait border-amber-500/50 bg-amber-500/20 text-amber-200'
                : mode === 'current'
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            <span>
              {scenarioActive === 'second-car'
                ? 'Running 2nd Car Test...'
                : 'Test 2nd Car During 4s Block'}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
