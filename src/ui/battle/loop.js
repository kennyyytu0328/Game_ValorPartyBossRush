// Battle timing only: fixed-step accumulator driven by requestAnimationFrame.
// The scheduler is read from globalThis inside start(), never at module top level.
import { step } from '../../engine/step.js';
import { TICK } from '../../engine/constants.js';

export const MAX_FRAME_MS = 250;
export const MAX_STEPS_PER_FRAME = 5;
export const COACH_SLOW_FACTOR = 0.4;
export const COACH_SLOW_MAX_MS = 4000;

const TICK_MS = TICK * 1000;
const STEP_EPSILON_MS = 1e-6;

function validMs(value) {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function computeSteps(accumulatedMs, frameMs, speed, slowFactor) {
  const frame = Math.min(validMs(frameMs), MAX_FRAME_MS);
  const total = validMs(accumulatedMs) + frame * validMs(speed) * validMs(slowFactor);
  const whole = Math.floor((total + STEP_EPSILON_MS) / TICK_MS);
  return {
    steps: Math.min(whole, MAX_STEPS_PER_FRAME),
    accumulatedMs: Math.max(0, total - whole * TICK_MS),
  };
}

export function createBattleLoop({
  initialState, getCommands, onUpdate, onEnd,
}) {
  let state = initialState;
  let queued = [];
  let speed = 1;
  let slowFactor = 1;
  let accumulated = 0;
  let lastMs = null;
  let handle = null;
  let running = false;
  let paused = false;
  let disposed = false;

  const nowMs = () => globalThis.performance.now();

  function advance(steps) {
    const events = [];
    for (let i = 0; i < steps && state.outcome === null; i += 1) {
      const commands = [...queued, ...getCommands(state)];
      queued = [];
      const result = step(state, TICK, commands);
      state = result.state;
      events.push(...result.events);
    }
    return events;
  }

  function schedule() {
    handle = globalThis.requestAnimationFrame(frame);
  }

  function frame() {
    handle = null;
    if (!running || paused || disposed) return;
    const now = nowMs();
    const frameMs = lastMs === null ? 0 : now - lastMs;
    lastMs = now;
    const next = computeSteps(accumulated, frameMs, speed, slowFactor);
    accumulated = next.accumulatedMs;
    const events = advance(next.steps);
    onUpdate(state, events);
    if (state.outcome !== null) {
      running = false;
      onEnd(state);
      return;
    }
    schedule();
  }

  function cancelFrame() {
    if (handle !== null) globalThis.cancelAnimationFrame(handle);
    handle = null;
  }

  return {
    start() {
      if (running || disposed) return;
      running = true;
      lastMs = null;
      schedule();
    },
    pause() {
      if (!running || paused) return;
      paused = true;
      cancelFrame();
    },
    resume() {
      if (!running || !paused || disposed) return;
      paused = false;
      lastMs = null;
      if (queued.length > 0) accumulated = Math.max(accumulated, TICK_MS);
      schedule();
    },
    setSpeed(n) { speed = validMs(n) || 1; },
    setSlowFactor(n) { slowFactor = validMs(n) || 1; },
    isPaused: () => paused,
    queue(command) { queued = [...queued, command]; },
    dispose() {
      disposed = true;
      running = false;
      cancelFrame();
    },
  };
}
