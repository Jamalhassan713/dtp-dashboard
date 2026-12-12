import React, { useEffect, useState } from 'react';
import { X, Copy, Check, Cpu, FileCode2, AlertTriangle } from 'lucide-react';
import { UNMODIFIED_FIRMWARE, PROPOSED_FIRMWARE } from '../data/firmwareSource';

function highlightArduinoLine(line) {
  // Lightweight tokenizer for clean C++/Arduino syntax highlighting
  if (line.trim().startsWith('#')) {
    return <span className="text-fuchsia-400">{line}</span>;
  }

  const commentIdx = line.indexOf('//');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens = codePart.split(/(".*?"|\b(?:void|const|int|long|unsigned|enum|if|else|return|String|char|HIGH|LOW|INPUT|OUTPUT)\b|\b(?:LiquidCrystal|Servo|Serial|GateState)\b|\b\d+(?:\.\d+)?\b)/g);

  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (tok.startsWith('"') && tok.endsWith('"')) {
          return (
            <span key={i} className="text-amber-300">
              {tok}
            </span>
          );
        }
        if (/^(void|const|int|long|unsigned|enum|if|else|return|String|char)$/.test(tok)) {
          return (
            <span key={i} className="text-sky-400">
              {tok}
            </span>
          );
        }
        if (/^(HIGH|LOW|INPUT|OUTPUT)$/.test(tok)) {
          return (
            <span key={i} className="text-emerald-400">
              {tok}
            </span>
          );
        }
        if (/^(LiquidCrystal|Servo|Serial|GateState)$/.test(tok)) {
          return (
            <span key={i} className="text-cyan-300">
              {tok}
            </span>
          );
        }
        if (/^\d+(?:\.\d+)?$/.test(tok)) {
          return (
            <span key={i} className="text-violet-300">
              {tok}
            </span>
          );
        }
        return (
          <span key={i} className="text-slate-200">
            {tok}
          </span>
        );
      })}
      {commentPart && <span className="text-slate-500">{commentPart}</span>}
    </>
  );
}

export function CircuitCodeModal({ isOpen, onClose, initialMode }) {
  const [codeTab, setCodeTab] = useState(initialMode === 'proposed' ? 'proposed' : 'current');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCodeTab(initialMode === 'proposed' ? 'proposed' : 'current');
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeSource = codeTab === 'current' ? UNMODIFIED_FIRMWARE : PROPOSED_FIRMWARE;
  const lines = activeSource.split('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeSource);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#26344E] bg-[#0F1522] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#1F2A3E] bg-[#121826] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              Hardware Schematic &amp; Arduino Firmware Reference
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body: Split Schematic + Code */}
        <div className="grid flex-1 grid-cols-1 gap-0 overflow-y-auto lg:grid-cols-12">
          {/* Left: Tinkercad Circuit Diagram */}
          <div className="flex flex-col border-b border-[#1F2A3E] bg-[#0B0F17] p-5 lg:col-span-6 lg:border-b-0 lg:border-r">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
                Smart Parking.png (Tinkercad Wiring)
              </span>
              <span className="rounded bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                Arduino Uno R3
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#1E293B] bg-white p-2">
              <img
                src="/Smart Parking.png"
                alt="Tinkercad Smart Parking circuit schematic"
                className="h-auto w-full object-contain"
              />
            </div>

            {/* Verified Pinout Table */}
            <div className="mt-4 rounded-lg border border-[#1E293B] bg-[#121826] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
                  Verified Physical Pin Mapping
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-300">
                  <AlertTriangle className="h-3 w-3" />
                  D2/D3 Swapped in Sketch
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[11px] text-slate-300">
                <div><span className="text-cyan-400">D9 / D10</span> → HC-SR04 TRIG / ECHO</div>
                <div><span className="text-cyan-400">D6 (PWM)</span> → SG90 Servo Signal</div>
                <div><span className="text-rose-400">D2</span> → Physical RED LED (220Ω)</div>
                <div><span className="text-emerald-400">D3</span> → Physical GREEN LED (220Ω)</div>
                <div className="col-span-2 text-slate-400">
                  <span className="text-lime-400">D12, D11, D5, D4, D7, D8</span> → 16×2 LCD (RS, E, D4–D7)
                </div>
              </div>
            </div>
          </div>

          {/* Right: Syntax-Highlighted Firmware Code */}
          <div className="flex flex-col bg-[#0D1320] p-5 lg:col-span-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-[#1F2A3E] bg-[#0B0F17] p-0.5">
                <button
                  type="button"
                  onClick={() => setCodeTab('current')}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    codeTab === 'current'
                      ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>smart_parking1.ino</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCodeTab('proposed')}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    codeTab === 'proposed'
                      ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>Proposed Fix (millis)</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#26344E] bg-[#141C2E] px-2.5 py-1 font-mono text-[11px] text-slate-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-200"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex-1 overflow-auto rounded-xl border border-[#1E293B] bg-[#090D16] p-3 font-mono text-[11.5px] leading-5">
              {lines.map((line, idx) => {
                const lineNum = idx + 1;
                const isHighlightBug =
                  codeTab === 'current' &&
                  (lineNum === 10 || lineNum === 11 || lineNum === 59 || lineNum === 62);

                return (
                  <div
                    key={idx}
                    className={`flex px-1.5 ${
                      isHighlightBug ? 'rounded bg-amber-500/10' : ''
                    }`}
                  >
                    <span className="mr-3.5 w-6 shrink-0 select-none text-right text-slate-600">
                      {lineNum}
                    </span>
                    <span className="whitespace-pre">{highlightArduinoLine(line)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
