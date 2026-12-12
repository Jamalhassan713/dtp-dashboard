import React from 'react';
import { Cpu, Code2, ShieldAlert, CheckCircle2, Radio } from 'lucide-react';

export function HeaderBar({ mode, onSwitchMode, state, onOpenModal }) {
  const { phase, phaseRemainingMs, loopRateHz } = state;

  const getStatusPill = () => {
    const secs = (phaseRemainingMs / 1000).toFixed(1);
    switch (phase) {
      case 'BOOT':
        return {
          label: 'BOOT · INIT',
          classes: 'bg-slate-800/90 text-slate-300 border-slate-700',
          dot: 'bg-slate-400',
        };
      case 'BLOCKED_HOLD':
        return {
          label: `BLOCKED · HOLD ${secs}s`,
          classes: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
          dot: 'bg-rose-500 animate-ping',
        };
      case 'BLOCKED_CLOSING':
        return {
          label: `BLOCKED · CLOSING ${secs}s`,
          classes: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
          dot: 'bg-amber-400 animate-ping',
        };
      case 'OPEN_HOLD':
        return {
          label: `OPEN · POLLING ${loopRateHz.toFixed(0)} Hz (${secs}s)`,
          classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
          dot: 'bg-emerald-400 animate-pulse',
        };
      case 'CLOSING':
        return {
          label: `CLOSING · POLLING ${loopRateHz.toFixed(0)} Hz (${secs}s)`,
          classes: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
          dot: 'bg-cyan-400 animate-pulse',
        };
      default:
        return {
          label: `IDLE · ${loopRateHz.toFixed(0)} Hz`,
          classes: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30',
          dot: 'bg-cyan-400 animate-pulse',
        };
    }
  };

  const pill = getStatusPill();

  return (
    <header className="sticky top-0 z-30 border-b border-[#1F2A3E] bg-[#0B0F17]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 lg:px-6">
        {/* Left: Brand & Status */}
        <div className="flex items-center gap-3.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.12)]">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-sm font-semibold tracking-tight text-slate-100 sm:text-base">
                Smart Parking Entry Gate
              </h1>
              <span className="hidden rounded border border-slate-700/80 bg-slate-800/70 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-slate-400 sm:inline-block">
                Device-Level Digital Twin
              </span>
            </div>
            <p className="font-mono text-[11px] text-slate-400">
              Arduino Uno R3 · HC-SR04 · SG90 · 16×2 LCD
            </p>
          </div>

          <div
            className={`ml-1 inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-medium transition-colors ${pill.classes}`}
          >
            <span className="relative flex h-2 w-2">
              <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${pill.dot}`} />
              <span className={`relative inline-flex h-2 w-2 rounded-full ${pill.dot.split(' ')[0]}`} />
            </span>
            <span>{pill.label}</span>
          </div>
        </div>

        {/* Right: Mode Switcher + Circuit & Code Modal */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex rounded-lg border border-[#1F2A3E] bg-[#121826] p-0.5"
            role="group"
            aria-label="Firmware Mode Switcher"
          >
            <button
              type="button"
              onClick={() => onSwitchMode('current')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                mode === 'current'
                  ? 'bg-amber-500/15 text-amber-300 shadow-sm ring-1 ring-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Current Firmware (Unmodified)</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('proposed')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                mode === 'proposed'
                  ? 'bg-emerald-500/15 text-emerald-300 shadow-sm ring-1 ring-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Proposed Fix (millis() Non-Blocking)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#28354D] bg-[#141C2E] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/40 hover:bg-[#1A253D] hover:text-cyan-200"
          >
            <Code2 className="h-3.5 w-3.5 text-cyan-400" />
            <span>Circuit &amp; Code</span>
          </button>
        </div>
      </div>
    </header>
  );
}
