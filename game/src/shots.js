// Dev hook: stages ?shot=match|title|goal|fulltime|half&seed=<int>&t=<seconds> through the real state machine.
import { FIELD, STATE, STEP } from './config.js';
import { computeAutopilotInput } from './ai.js';

const IDLE_INPUT = {
  moveX: 0,
  moveY: 0,
  sprint: false,
  passPressed: false,
  shootHeld: false,
  shootCharge: 0,
  shootReleased: false,
  shootPower: 0,
  aimX: FIELD.right,
  aimY: FIELD.centerY,
  hasAim: false,
  confirmPressed: false,
  restartPressed: false,
  pausePressed: false,
};

/**
 * Parse `?shot=...&seed=...&t=...` query parameters for deterministic screenshot staging.
 * @param {string} search
 */
export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  const seedRaw = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isInteger(seedRaw) ? seedRaw : 3;
  const tRaw = params.get('t');
  const tParsed = tRaw !== null ? Number.parseFloat(tRaw) : NaN;
  const t = Number.isFinite(tParsed) && tParsed >= 0 ? tParsed : null;
  return { shot, seed, t };
}

/**
 * Advance `match` deterministically using its real update loop to stage the requested scene.
 */
export function stageShot(match, rng, { shot, t }) {
  match.reset();

  if (shot === 'title') {
    for (let i = 0; i < 150; i += 1) {
      match.step(STEP, IDLE_INPUT);
    }
    return;
  }

  match.startMatch();

  if (shot === 'goal') {
    const minT = t ?? 0;
    for (let i = 0; i < 12000; i += 1) {
      match.step(STEP, computeAutopilotInput(match.state, rng));
      if (match.state.realTime >= minT && match.state.phase === STATE.GOAL) {
        for (let k = 0; k < 20; k += 1) {
          match.step(STEP, IDLE_INPUT);
        }
        return;
      }
    }
    return;
  }

  if (shot === 'half') {
    for (let i = 0; i < 8000; i += 1) {
      match.step(STEP, computeAutopilotInput(match.state, rng));
      if (match.state.phase === STATE.HALFTIME) {
        for (let k = 0; k < 12; k += 1) {
          match.step(STEP, IDLE_INPUT);
        }
        return;
      }
    }
    return;
  }

  if (shot === 'fulltime') {
    for (let i = 0; i < 16000; i += 1) {
      match.step(STEP, computeAutopilotInput(match.state, rng));
      if (match.state.phase === STATE.FULLTIME) {
        return;
      }
    }
    return;
  }

  // Default: 'match' live play at target realTime (default 126 s -> 63:00 on match clock)
  const targetT = t ?? 126;
  const maxT = targetT + 6;
  for (let i = 0; i < 16000; i += 1) {
    match.step(STEP, computeAutopilotInput(match.state, rng));
    if (match.state.realTime >= targetT && match.state.phase === STATE.PLAY) {
      return;
    }
    if (match.state.realTime >= maxT) {
      return;
    }
  }
}
