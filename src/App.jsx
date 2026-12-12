import React, { useState } from 'react';
import { useParkingSimulation } from './hooks/useParkingSimulation';
import { HeaderBar } from './components/HeaderBar';
import { DigitalTwinStage } from './components/DigitalTwinStage';
import { HardwareMirrors } from './components/HardwareMirrors';
import { TelemetryPanel } from './components/TelemetryPanel';
import { EventLogPanel } from './components/EventLogPanel';
import { CircuitCodeModal } from './components/CircuitCodeModal';

export default function App() {
  const [modalOpen, setModalOpen] = useState(false);

  const {
    mode,
    switchMode,
    actualDistance,
    setActualDistance,
    state,
    telemetry,
    logs,
    clearLogs,
    resetCounters,
    scenarioActive,
    scenarioBanner,
    runScenarioArrive,
    runScenarioClear,
    runScenarioSecondCar,
  } = useParkingSimulation();

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100">
      <HeaderBar
        mode={mode}
        onSwitchMode={switchMode}
        state={state}
        onOpenModal={() => setModalOpen(true)}
      />

      <main className="mx-auto max-w-[1600px] px-4 py-4 lg:px-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Top-Left Hero: 2D Digital Twin Stage */}
          <div className="lg:col-span-7 xl:col-span-8">
            <DigitalTwinStage
              actualDistance={actualDistance}
              onDistanceChange={setActualDistance}
              state={state}
              mode={mode}
              scenarioActive={scenarioActive}
              scenarioBanner={scenarioBanner}
              onScenarioArrive={runScenarioArrive}
              onScenarioClear={runScenarioClear}
              onScenarioSecondCar={runScenarioSecondCar}
            />
          </div>

          {/* Top-Right: Hardware Mirrors (16x2 LCD, LED Diagnostics, Pin Inspector) */}
          <div className="lg:col-span-5 xl:col-span-4">
            <HardwareMirrors state={state} mode={mode} />
          </div>

          {/* Bottom-Left: Real-Time Telemetry & Timing Analyzer */}
          <div className="lg:col-span-7 xl:col-span-8">
            <TelemetryPanel
              telemetry={telemetry}
              state={state}
              onResetCounters={resetCounters}
            />
          </div>

          {/* Bottom-Right: Timestamped Serial / Event Log */}
          <div className="lg:col-span-5 xl:col-span-4">
            <EventLogPanel logs={logs} onClear={clearLogs} />
          </div>
        </div>
      </main>

      <CircuitCodeModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialMode={mode}
      />
    </div>
  );
}
