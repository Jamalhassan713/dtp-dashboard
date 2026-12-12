import React from 'react';
import { Monitor, AlertTriangle, CheckCircle2, Cpu } from 'lucide-react';

function LcdRow({ text }) {
  const padded = (text || '').padEnd(16, ' ').slice(0, 16);
  return (
    <div className="grid grid-cols-16 gap-[2px]">
      {Array.from(padded).map((ch, idx) => (
        <span
          key={idx}
          className="flex h-6 items-center justify-center rounded-[1px] bg-black/[0.06] font-mono text-[13px] font-bold leading-none text-[#142605]"
        >
          {ch === ' ' ? '\u00A0' : ch}
        </span>
      ))}
    </div>
  );
}

function LedBulb({ color, active, label, sublabel }) {
  const glowStyle = active
    ? color === 'red'
      ? 'bg-red-500 shadow-[0_0_16px_rgba(239,68,68,0.9),0_0_5px_rgba(254,202,202,0.8)_inset] border-red-300'
      : 'bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.9),0_0_5px_rgba(209,250,229,0.8)_inset] border-emerald-200'
    : color === 'red'
    ? 'bg-red-950/70 border-red-900/60'
    : 'bg-emerald-950/70 border-emerald-900/60';

  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-[#1E293B] bg-[#0D1320] px-2.5 py-2">
      <div className={`h-4 w-4 shrink-0 rounded-full border transition-all duration-150 ${glowStyle}`} />
      <div className="min-w-0">
        <div className="truncate font-mono text-[11px] font-semibold text-slate-200">{label}</div>
        <div className="truncate font-mono text-[10px] text-slate-400">
          {sublabel} · <span className={active ? 'text-slate-100 font-semibold' : 'text-slate-500'}>{active ? 'HIGH' : 'LOW'}</span>
        </div>
      </div>
    </div>
  );
}

export function HardwareMirrors({ state, mode }) {
  const { lcdLine0, lcdLine1, lcdFlickerKey, pins, firmwareIntent, echoDurationUs } = state;
  const isMismatch = mode === 'current';

  const pinItems = [
    {
      pin: 'D2',
      role: isMismatch ? 'greenLED' : 'redLED',
      value: pins.D2 ? 'HIGH' : 'LOW',
      active: pins.D2,
      tone: 'red',
    },
    {
      pin: 'D3',
      role: isMismatch ? 'redLED' : 'greenLED',
      value: pins.D3 ? 'HIGH' : 'LOW',
      active: pins.D3,
      tone: 'emerald',
    },
    {
      pin: 'D6',
      role: 'PWM SERVO',
      value: `${pins.D6}°`,
      active: pins.D6 > 0,
      tone: 'cyan',
    },
    {
      pin: 'D9',
      role: 'TRIG',
      value: pins.D9 ? '10µs' : 'LOW',
      active: pins.D9,
      tone: 'sky',
    },
    {
      pin: 'D10',
      role: 'ECHO',
      value: state.isBlocked ? 'BLIND' : `${echoDurationUs}µs`,
      active: pins.D10 && !state.isBlocked,
      tone: state.isBlocked ? 'rose' : 'sky',
    },
  ];

  return (
    <aside className="flex flex-col gap-3.5 rounded-xl border border-[#1F2A3E] bg-[#121826] p-4 shadow-lg">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Monitor className="h-4 w-4 text-lime-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Hardware Mirrors &amp; Pin State
          </h2>
        </div>
        <span className="font-mono text-[10px] text-slate-500">LCD(12,11,5,4,7,8)</span>
      </div>

      {/* 16x2 Green Backlit LCD */}
      <div className="rounded-lg border border-[#1E2B1E] bg-[#0B140C] p-2.5 shadow-inner">
        <div className="mb-1.5 flex items-center justify-between px-0.5 font-mono text-[9.5px] text-slate-500">
          <span>16×2 HD44780 LCD</span>
          <span>
            {mode === 'current' ? 'lcd.clear() @ 5 Hz' : 'Diff-buffered (flicker-free)'}
          </span>
        </div>
        <div className="rounded border-2 border-[#1B2A15] bg-[#1F3116] p-2">
          <div
            key={mode === 'current' ? lcdFlickerKey : 'steady'}
            className={`lcd-screen lcd-pixel-grid space-y-1 rounded-sm px-2 py-2 ${
              mode === 'current' ? 'lcd-flicker' : ''
            }`}
          >
            <LcdRow text={lcdLine0} />
            <LcdRow text={lcdLine1} />
          </div>
        </div>
      </div>

      {/* LED Diagnostic Panel */}
      <div className="rounded-lg border border-[#1E293B] bg-[#0B101C] p-3">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            LED Diagnostics (220Ω)
          </span>
          {isMismatch ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-amber-300">
              <AlertTriangle className="h-3 w-3" />
              D2/D3 Mismatch
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              Wiring Fixed
            </span>
          )}
        </div>

        {/* Firmware Intent vs Actual Physical LEDs */}
        <div className="space-y-2.5">
          <div>
            <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">
              Firmware Intent ({isMismatch ? 'greenLED=2, redLED=3' : 'redLED=2, greenLED=3'})
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between rounded border border-[#1E293B] bg-[#101727] px-2.5 py-1.5 font-mono text-[11px]">
                <span className="text-slate-400">greenLED</span>
                <span
                  className={
                    firmwareIntent.greenLedCommand
                      ? 'font-semibold text-emerald-400'
                      : 'text-slate-500'
                  }
                >
                  {firmwareIntent.greenLedCommand ? 'ON' : 'OFF'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded border border-[#1E293B] bg-[#101727] px-2.5 py-1.5 font-mono text-[11px]">
                <span className="text-slate-400">redLED</span>
                <span
                  className={
                    firmwareIntent.redLedCommand
                      ? 'font-semibold text-rose-400'
                      : 'text-slate-500'
                  }
                >
                  {firmwareIntent.redLedCommand ? 'ON' : 'OFF'}
                </span>
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">
              Actual Physical LEDs (Tinkercad Wiring)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <LedBulb
                color="red"
                active={pins.D2}
                label="Physical RED"
                sublabel="Pin D2"
              />
              <LedBulb
                color="green"
                active={pins.D3}
                label="Physical GREEN"
                sublabel="Pin D3"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Live Pin Inspector */}
      <div>
        <div className="mb-2 flex items-center gap-1.5">
          <Cpu className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            Live Pin Inspector
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {pinItems.map((item) => {
            const activeClasses = item.active
              ? item.tone === 'red' || item.tone === 'rose'
                ? 'border-rose-500/45 bg-rose-500/10 text-rose-200'
                : item.tone === 'emerald'
                ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
                : 'border-cyan-500/45 bg-cyan-500/10 text-cyan-200'
              : 'border-[#1E293B] bg-[#0B101C] text-slate-400';

            return (
              <div
                key={item.pin}
                className={`flex flex-col items-center rounded-lg border px-1.5 py-2 text-center transition-colors ${activeClasses}`}
              >
                <span className="font-mono text-[11px] font-bold">{item.pin}</span>
                <span className="mt-0.5 truncate font-mono text-[8.5px] uppercase tracking-tight opacity-75">
                  {item.role}
                </span>
                <span className="mt-1 font-mono text-[10px] font-semibold">{item.value}</span>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
