import { useState, useEffect, useRef, useCallback } from 'react';

const THRESHOLD_CM = 15;
const POLL_MS = 200;
const HOLD_MS = 3000;
const CLOSE_MS = 1000;
const TELEMETRY_TICK_MS = 100;
const HISTORY_WINDOW_MS = 30000;
const MAX_LOGS = 120;

function formatTimestamp(msFromStart) {
  const totalSeconds = Math.floor(msFromStart / 1000);
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const secs = String(totalSeconds % 60).padStart(2, '0');
  const millis = String(Math.floor(msFromStart % 1000)).padStart(3, '0');
  return `${mins}:${secs}.${millis}`;
}

export function useParkingSimulation() {
  const [mode, setMode] = useState('current'); // 'current' | 'proposed'
  const [actualDistance, setActualDistance] = useState(120);
  const [scenarioActive, setScenarioActive] = useState(null);
  const [scenarioBanner, setScenarioBanner] = useState(null);

  const [state, setState] = useState({
    phase: 'BOOT', // BOOT | IDLE | BLOCKED_HOLD | BLOCKED_CLOSING | OPEN_HOLD | CLOSING
    phaseRemainingMs: 0,
    measuredDistance: 120,
    echoDurationUs: Math.round((120 * 2) / 0.034),
    gateAngle: 0,
    lcdLine0: 'Smart Parking',
    lcdLine1: '',
    lcdFlickerKey: 0,
    pins: {
      D2: false, // Current: greenLED var -> Physical RED LED | Proposed: redLED var -> Physical RED LED
      D3: false, // Current: redLED var -> Physical GREEN LED | Proposed: greenLED var -> Physical GREEN LED
      D6: 0,     // Servo PWM angle (0 or 90)
      D9: false, // TRIG pulse active
      D10: false, // ECHO pulse active
    },
    firmwareIntent: {
      greenLedCommand: false,
      redLedCommand: false,
    },
    vehiclesPassed: 0,
    missedArrivals: 0,
    loopRateHz: 5.0,
    isBlocked: false,
  });

  const [telemetry, setTelemetry] = useState([]);
  const [logs, setLogs] = useState([]);

  // Mutable refs for accurate real-time loop timing
  const startTimeRef = useRef(Date.now());
  const modeRef = useRef(mode);
  const actualDistanceRef = useRef(actualDistance);
  const stateRef = useRef(state);
  const blockUntilRef = useRef(0);
  const blockStageRef = useRef('IDLE'); // IDLE | BLOCKED_HOLD | BLOCKED_CLOSING | OPEN_HOLD | CLOSING
  const stageStartRef = useRef(0);
  const lastPollTimeRef = useRef(0);
  const pollTimestampsRef = useRef([]);
  const logIdRef = useRef(1);
  const carPresentDuringBlockRef = useRef(false);
  const carClearedAfterTriggerRef = useRef(true);
  const proposedVehicleCountedRef = useRef(false);
  const scenarioTimersRef = useRef([]);
  const missedFlagForTickRef = useRef(false);

  modeRef.current = mode;
  actualDistanceRef.current = actualDistance;
  stateRef.current = state;

  const pushLog = useCallback((level, tag, message) => {
    const now = Date.now();
    const entry = {
      id: logIdRef.current++,
      time: formatTimestamp(now - startTimeRef.current),
      level, // 'info' | 'warn' | 'error' | 'success' | 'system'
      tag,
      message,
    };
    setLogs((prev) => {
      const next = [...prev, entry];
      return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
    });
  }, []);

  const clearScenarioTimers = useCallback(() => {
    scenarioTimersRef.current.forEach((id) => clearTimeout(id));
    scenarioTimersRef.current = [];
    setScenarioActive(null);
  }, []);

  const resetController = useCallback(
    (nextMode) => {
      clearScenarioTimers();
      setScenarioBanner(null);
      const now = Date.now();
      blockUntilRef.current = now + 600; // Brief boot splash
      blockStageRef.current = 'BOOT';
      stageStartRef.current = now;
      lastPollTimeRef.current = now;
      pollTimestampsRef.current = [];
      carPresentDuringBlockRef.current = false;
      carClearedAfterTriggerRef.current = true;
      proposedVehicleCountedRef.current = false;

      setState((prev) => ({
        ...prev,
        phase: 'BOOT',
        phaseRemainingMs: 600,
        gateAngle: 0,
        lcdLine0: 'Smart Parking',
        lcdLine1: '',
        pins: { D2: false, D3: false, D6: 0, D9: false, D10: false },
        firmwareIntent: { greenLedCommand: false, redLedCommand: false },
        isBlocked: false,
        loopRateHz: 5.0,
      }));

      pushLog(
        'system',
        'BOOT',
        nextMode === 'current'
          ? 'MCU reset -> Current Firmware (smart_parking1.ino) loaded. lcd.print("Smart Parking"), gate.write(0)'
          : 'MCU reset -> Proposed Fix (millis() non-blocking, fixed D2/D3, 30ms echo timeout) loaded.'
      );
    },
    [clearScenarioTimers, pushLog]
  );

  const switchMode = useCallback(
    (nextMode) => {
      if (nextMode === modeRef.current) return;
      setMode(nextMode);
      modeRef.current = nextMode;
      resetController(nextMode);
    },
    [resetController]
  );

  // Initial boot log
  useEffect(() => {
    resetController('current');
  }, [resetController]);

  // Core MCU loop + 100ms telemetry sampler
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const activeMode = modeRef.current;
      const distCm = Math.max(2, Math.min(400, Math.round(actualDistanceRef.current)));

      // Handle BOOT splash completion
      if (blockStageRef.current === 'BOOT') {
        if (now >= blockUntilRef.current) {
          blockStageRef.current = 'IDLE';
          lastPollTimeRef.current = now - POLL_MS;
        }
      }

      if (activeMode === 'current') {
        // --- UNMODIFIED FIRMWARE (BLOCKING delay(3000) + delay(1000)) ---
        if (blockStageRef.current === 'BLOCKED_HOLD') {
          const remaining = Math.max(0, blockUntilRef.current - now);

          // Detect if a second vehicle arrives while MCU is blind
          if (distCm >= THRESHOLD_CM + 10) {
            carClearedAfterTriggerRef.current = true;
            carPresentDuringBlockRef.current = false;
          } else if (distCm < THRESHOLD_CM && carClearedAfterTriggerRef.current && !carPresentDuringBlockRef.current) {
            carPresentDuringBlockRef.current = true;
            missedFlagForTickRef.current = true;
            setState((prev) => ({ ...prev, missedArrivals: prev.missedArrivals + 1 }));
            pushLog(
              'error',
              'MISSED',
              `2nd vehicle at ${distCm} cm went UNDETECTED — MCU blocked inside delay(3000) (${(remaining / 1000).toFixed(1)}s left)`
            );
          }

          if (remaining <= 0) {
            // Execute gate.write(0); delay(1000);
            blockStageRef.current = 'BLOCKED_CLOSING';
            stageStartRef.current = now;
            blockUntilRef.current = now + CLOSE_MS;
            pushLog('warn', 'SERVO', 'gate.write(0) -> Gate closing. Blocking in delay(1000)...');
            setState((prev) => ({
              ...prev,
              phase: 'BLOCKED_CLOSING',
              phaseRemainingMs: CLOSE_MS,
              gateAngle: 0,
              pins: { ...prev.pins, D6: 0, D9: false, D10: false },
              isBlocked: true,
              loopRateHz: 0.0,
            }));
          } else {
            setState((prev) => ({
              ...prev,
              phase: 'BLOCKED_HOLD',
              phaseRemainingMs: remaining,
              isBlocked: true,
              loopRateHz: 0.0,
              pins: { ...prev.pins, D9: false, D10: false },
            }));
          }
        } else if (blockStageRef.current === 'BLOCKED_CLOSING') {
          const remaining = Math.max(0, blockUntilRef.current - now);

          if (distCm >= THRESHOLD_CM + 10) {
            carClearedAfterTriggerRef.current = true;
            carPresentDuringBlockRef.current = false;
          } else if (distCm < THRESHOLD_CM && carClearedAfterTriggerRef.current && !carPresentDuringBlockRef.current) {
            carPresentDuringBlockRef.current = true;
            missedFlagForTickRef.current = true;
            setState((prev) => ({ ...prev, missedArrivals: prev.missedArrivals + 1 }));
            pushLog(
              'error',
              'MISSED',
              `2nd vehicle at ${distCm} cm went UNDETECTED — MCU blocked inside delay(1000) (${(remaining / 1000).toFixed(1)}s left)`
            );
          }

          if (remaining <= 0) {
            blockStageRef.current = 'IDLE';
            lastPollTimeRef.current = now; // delay(200) at end of loop
            pushLog('info', 'LOOP', 'Blocking window ended (4.0s elapsed). Resuming 5 Hz ultrasonic polling.');
            setState((prev) => ({
              ...prev,
              phase: 'IDLE',
              phaseRemainingMs: 0,
              isBlocked: false,
            }));
          } else {
            setState((prev) => ({
              ...prev,
              phase: 'BLOCKED_CLOSING',
              phaseRemainingMs: remaining,
              isBlocked: true,
              loopRateHz: 0.0,
              pins: { ...prev.pins, D9: false, D10: false },
            }));
          }
        } else if (blockStageRef.current === 'IDLE' && now - lastPollTimeRef.current >= POLL_MS) {
          lastPollTimeRef.current = now;
          pollTimestampsRef.current = [...pollTimestampsRef.current.filter((t) => now - t <= 2000), now];
          const hz = Math.min(5.0, Number((pollTimestampsRef.current.length / 2).toFixed(1)));

          const durationUs = Math.round((distCm * 2) / 0.034);
          const computedDist = Math.floor((durationUs * 0.034) / 2);

          if (computedDist < THRESHOLD_CM) {
            blockStageRef.current = 'BLOCKED_HOLD';
            stageStartRef.current = now;
            blockUntilRef.current = now + HOLD_MS;
            carClearedAfterTriggerRef.current = false;
            carPresentDuringBlockRef.current = false;

            pushLog(
              'warn',
              'DETECT',
              `ECHO=${durationUs}µs -> ${computedDist} cm (<15). D2=HIGH (Red LED!), D3=LOW, gate.write(90). Blocking delay(3000)...`
            );

            setState((prev) => ({
              ...prev,
              phase: 'BLOCKED_HOLD',
              phaseRemainingMs: HOLD_MS,
              measuredDistance: computedDist,
              echoDurationUs: durationUs,
              gateAngle: 90,
              lcdLine0: 'Vehicle Found',
              lcdLine1: 'Gate Opening',
              lcdFlickerKey: prev.lcdFlickerKey + 1,
              pins: {
                D2: true,  // greenLED=2 -> HIGH (lights physical RED LED!)
                D3: false, // redLED=3 -> LOW (physical GREEN LED off)
                D6: 90,
                D9: true,
                D10: true,
              },
              firmwareIntent: {
                greenLedCommand: true,
                redLedCommand: false,
              },
              vehiclesPassed: prev.vehiclesPassed + 1,
              isBlocked: true,
              loopRateHz: 0.0,
            }));
          } else {
            const wasOpenOrBoot = stateRef.current.lcdLine0 !== 'No Vehicle';
            if (wasOpenOrBoot) {
              pushLog(
                'info',
                'IDLE',
                `ECHO=${durationUs}µs -> ${computedDist} cm. D2=LOW, D3=HIGH (Green LED!), gate=0°.`
              );
            }
            setState((prev) => ({
              ...prev,
              phase: 'IDLE',
              phaseRemainingMs: 0,
              measuredDistance: computedDist,
              echoDurationUs: durationUs,
              gateAngle: 0,
              lcdLine0: 'No Vehicle',
              lcdLine1: 'Gate Closed',
              lcdFlickerKey: prev.lcdFlickerKey + 1, // lcd.clear() every loop
              pins: {
                D2: false,
                D3: true,
                D6: 0,
                D9: true,
                D10: true,
              },
              firmwareIntent: {
                greenLedCommand: false,
                redLedCommand: true,
              },
              isBlocked: false,
              loopRateHz: hz || 5.0,
            }));
          }
        } else if (blockStageRef.current === 'IDLE') {
          // Clear transient trigger/echo pulse indicator between 200ms polls
          setState((prev) =>
            prev.pins.D9 || prev.pins.D10
              ? { ...prev, pins: { ...prev.pins, D9: false, D10: false } }
              : prev
          );
        }
      } else {
        // --- PROPOSED FIX (millis() NON-BLOCKING + FIXED D2/D3 + 30ms TIMEOUT) ---
        if (blockStageRef.current !== 'BOOT' && now - lastPollTimeRef.current >= POLL_MS) {
          lastPollTimeRef.current = now;
          pollTimestampsRef.current = [...pollTimestampsRef.current.filter((t) => now - t <= 2000), now];
          const hz = Math.min(5.0, Number((pollTimestampsRef.current.length / 2).toFixed(1)));

          const rawDurationUs = Math.round((distCm * 2) / 0.034);
          const durationUs = Math.min(30000, rawDurationUs);
          const computedDist = Math.floor((durationUs * 0.034) / 2);

          if (computedDist < THRESHOLD_CM) {
            const wasAlreadyOpen = blockStageRef.current === 'OPEN_HOLD';
            const isNewVehicle = !proposedVehicleCountedRef.current;

            blockStageRef.current = 'OPEN_HOLD';
            stageStartRef.current = now;
            blockUntilRef.current = now + HOLD_MS;

            if (isNewVehicle) {
              proposedVehicleCountedRef.current = true;
              if (wasAlreadyOpen) {
                pushLog(
                  'success',
                  '2ND CAR',
                  `Non-blocking hit! 2nd vehicle detected at ${computedDist} cm during open hold -> timer extended +3.0s.`
                );
              } else {
                pushLog(
                  'success',
                  'DETECT',
                  `ECHO=${durationUs}µs -> ${computedDist} cm (<15). D3=HIGH (Green LED), D2=LOW, gate=90°. Polling stays active at 5 Hz.`
                );
              }
            }

            setState((prev) => ({
              ...prev,
              phase: 'OPEN_HOLD',
              phaseRemainingMs: HOLD_MS,
              measuredDistance: computedDist,
              echoDurationUs: durationUs,
              gateAngle: 90,
              lcdLine0: 'Vehicle Found',
              lcdLine1: 'Gate Opening',
              pins: {
                D2: false, // redLED=2 -> LOW
                D3: true,  // greenLED=3 -> HIGH (Physical GREEN LED ON)
                D6: 90,
                D9: true,
                D10: true,
              },
              firmwareIntent: {
                greenLedCommand: true,
                redLedCommand: false,
              },
              vehiclesPassed: isNewVehicle ? prev.vehiclesPassed + 1 : prev.vehiclesPassed,
              isBlocked: false,
              loopRateHz: hz || 5.0,
            }));
          } else {
            // Lane is clear (>= 15 cm)
            proposedVehicleCountedRef.current = false;

            if (blockStageRef.current === 'OPEN_HOLD') {
              const remaining = Math.max(0, blockUntilRef.current - now);
              if (remaining <= 0) {
                blockStageRef.current = 'CLOSING';
                stageStartRef.current = now;
                blockUntilRef.current = now + CLOSE_MS;
                pushLog('info', 'SERVO', 'Hold timer expired. gate.write(0) -> Closing (non-blocking 1.0s guard).');
                setState((prev) => ({
                  ...prev,
                  phase: 'CLOSING',
                  phaseRemainingMs: CLOSE_MS,
                  measuredDistance: computedDist,
                  echoDurationUs: durationUs,
                  gateAngle: 0,
                  pins: { ...prev.pins, D6: 0, D9: true, D10: true },
                  isBlocked: false,
                  loopRateHz: hz || 5.0,
                }));
              } else {
                setState((prev) => ({
                  ...prev,
                  phase: 'OPEN_HOLD',
                  phaseRemainingMs: remaining,
                  measuredDistance: computedDist,
                  echoDurationUs: durationUs,
                  pins: { ...prev.pins, D9: true, D10: true },
                  isBlocked: false,
                  loopRateHz: hz || 5.0,
                }));
              }
            } else if (blockStageRef.current === 'CLOSING') {
              const remaining = Math.max(0, blockUntilRef.current - now);
              if (remaining <= 0) {
                blockStageRef.current = 'IDLE';
                pushLog('info', 'IDLE', `Gate closed. D2=HIGH (Red LED), D3=LOW. Polling at 5 Hz.`);
                setState((prev) => ({
                  ...prev,
                  phase: 'IDLE',
                  phaseRemainingMs: 0,
                  measuredDistance: computedDist,
                  echoDurationUs: durationUs,
                  gateAngle: 0,
                  lcdLine0: 'No Vehicle',
                  lcdLine1: 'Gate Closed',
                  pins: { D2: true, D3: false, D6: 0, D9: true, D10: true },
                  firmwareIntent: { greenLedCommand: false, redLedCommand: true },
                  isBlocked: false,
                  loopRateHz: hz || 5.0,
                }));
              } else {
                setState((prev) => ({
                  ...prev,
                  phase: 'CLOSING',
                  phaseRemainingMs: remaining,
                  measuredDistance: computedDist,
                  echoDurationUs: durationUs,
                  pins: { ...prev.pins, D9: true, D10: true },
                  isBlocked: false,
                  loopRateHz: hz || 5.0,
                }));
              }
            } else {
              // IDLE
              setState((prev) => ({
                ...prev,
                phase: 'IDLE',
                phaseRemainingMs: 0,
                measuredDistance: computedDist,
                echoDurationUs: durationUs,
                gateAngle: 0,
                lcdLine0: 'No Vehicle',
                lcdLine1: 'Gate Closed',
                pins: { D2: true, D3: false, D6: 0, D9: true, D10: true },
                firmwareIntent: { greenLedCommand: false, redLedCommand: true },
                isBlocked: false,
                loopRateHz: hz || 5.0,
              }));
            }
          }
        } else if (blockStageRef.current !== 'BOOT') {
          setState((prev) =>
            prev.pins.D9 || prev.pins.D10
              ? { ...prev, pins: { ...prev.pins, D9: false, D10: false } }
              : prev
          );
        }
      }

      // Append telemetry sample every 100ms
      const curState = stateRef.current;
      const point = {
        t: now,
        actualDistance: distCm,
        measuredDistance: curState.measuredDistance,
        gateAngle: curState.gateAngle,
        blocked: blockStageRef.current === 'BLOCKED_HOLD' || blockStageRef.current === 'BLOCKED_CLOSING',
        missed: missedFlagForTickRef.current,
      };
      missedFlagForTickRef.current = false;

      setTelemetry((prev) => {
        const cutoff = now - HISTORY_WINDOW_MS;
        const filtered = prev.filter((p) => p.t >= cutoff);
        return [...filtered, point];
      });
    }, TELEMETRY_TICK_MS);

    return () => clearInterval(interval);
  }, [pushLog]);

  // Manual distance control cancels any active scenario
  const handleDistanceChange = useCallback(
    (val) => {
      clearScenarioTimers();
      setScenarioBanner(null);
      setActualDistance(Math.max(2, Math.min(400, Math.round(val))));
    },
    [clearScenarioTimers]
  );

  const runScenarioArrive = useCallback(() => {
    clearScenarioTimers();
    setScenarioBanner(null);
    setActualDistance(10);
    pushLog('info', 'SCENARIO', 'Vehicle Arrives -> positioned at 10 cm (< 15 cm threshold).');
  }, [clearScenarioTimers, pushLog]);

  const runScenarioClear = useCallback(() => {
    clearScenarioTimers();
    setScenarioBanner(null);
    setActualDistance(120);
    pushLog('info', 'SCENARIO', 'Clear Lane -> vehicle moved to 120 cm.');
  }, [clearScenarioTimers, pushLog]);

  const runScenarioSecondCar = useCallback(() => {
    clearScenarioTimers();
    setScenarioActive('second-car');
    const activeMode = modeRef.current;

    pushLog(
      'system',
      'TEST',
      `Starting "2nd Car During 4s Block" test (${activeMode === 'current' ? 'Current Firmware' : 'Proposed Fix'})...`
    );

    // Step 1: Car #1 arrives at 10 cm
    setActualDistance(10);
    setScenarioBanner({
      type: 'info',
      text: 'Car #1 arrives (10 cm) — Gate opening...',
    });

    // Step 2: Car #1 clears lane at t = 750ms
    const t1 = setTimeout(() => {
      setActualDistance(145);
      setScenarioBanner({
        type: 'info',
        text: 'Car #1 passed — Lane clear (145 cm). Preparing Car #2...',
      });
    }, 750);

    // Step 3: Car #2 arrives mid-block at t = 1550ms
    const t2 = setTimeout(() => {
      setActualDistance(9);
      if (modeRef.current === 'current') {
        setScenarioBanner({
          type: 'error',
          text: 'Car #2 arrived (9 cm) during delay(3000) — MISSED! Sensor is blind.',
        });
      } else {
        setScenarioBanner({
          type: 'success',
          text: 'Car #2 arrived (9 cm) — DETECTED immediately! Hold timer extended.',
        });
      }
    }, 1550);

    // Step 4: Car #2 leaves at t = 3100ms
    const t3 = setTimeout(() => {
      setActualDistance(145);
    }, 3100);

    // Step 5: Clear scenario state at t = 5200ms
    const t4 = setTimeout(() => {
      setScenarioActive(null);
      setScenarioBanner(null);
    }, 5200);

    scenarioTimersRef.current = [t1, t2, t3, t4];
  }, [clearScenarioTimers, pushLog]);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  const resetCounters = useCallback(() => {
    setState((prev) => ({
      ...prev,
      vehiclesPassed: 0,
      missedArrivals: 0,
    }));
  }, []);

  return {
    mode,
    switchMode,
    actualDistance,
    setActualDistance: handleDistanceChange,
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
  };
}
