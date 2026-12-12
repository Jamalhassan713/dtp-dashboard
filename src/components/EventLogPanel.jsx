import React, { useEffect, useRef } from 'react';
import { Terminal, Trash2 } from 'lucide-react';

const LEVEL_STYLES = {
  error: {
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    text: 'text-rose-200',
  },
  warn: {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    text: 'text-amber-100',
  },
  success: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    text: 'text-emerald-200',
  },
  system: {
    badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
    text: 'text-indigo-200',
  },
  info: {
    badge: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30',
    text: 'text-slate-300',
  },
};

export function EventLogPanel({ logs, onClear }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [logs]);

  return (
    <section className="flex h-full min-h-[260px] flex-col rounded-xl border border-[#1F2A3E] bg-[#121826] p-4 shadow-lg">
      {/* Header */}
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-cyan-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Serial / Event Telemetry Log
          </h2>
          <span className="rounded bg-[#0B101C] px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
            9600 baud
          </span>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 rounded-md border border-[#1F2A3E] bg-[#0B101C] px-2 py-1 font-mono text-[10.5px] text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-200"
        >
          <Trash2 className="h-3 w-3" />
          <span>Clear</span>
        </button>
      </div>

      {/* Auto-scrolling Terminal Area */}
      <div
        ref={scrollRef}
        className="flex-1 space-y-1.5 overflow-y-auto rounded-lg border border-[#1E293B] bg-[#090D16] p-2.5 font-mono text-[11px] leading-relaxed"
        style={{ maxHeight: '225px' }}
      >
        {logs.length === 0 ? (
          <div className="flex h-full items-center justify-center text-slate-600">
            Waiting for serial telemetry events...
          </div>
        ) : (
          logs.map((entry) => {
            const style = LEVEL_STYLES[entry.level] || LEVEL_STYLES.info;
            return (
              <div key={entry.id} className="flex items-start gap-2">
                <span className="shrink-0 text-slate-500">[{entry.time}]</span>
                <span
                  className={`shrink-0 rounded border px-1.5 py-0 text-[9.5px] font-semibold leading-4 ${style.badge}`}
                >
                  {entry.tag}
                </span>
                <span className={`break-words ${style.text}`}>{entry.message}</span>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
