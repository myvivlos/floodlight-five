// Boot, URL dev-hook routing, fixed 1/60 s simulation loop, audio wiring, and screen-reader status.
import { GAME_TITLE, STATE, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createMatch } from './match.js';
import { createRenderer } from './render.js';
import { formatClock } from './hud.js';
import { parseShotParams, stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

const params = parseShotParams(window.location.search);
const activeSeed = params.shot
  ? params.seed
  : Number.isInteger(Number.parseInt(new URLSearchParams(window.location.search).get('seed') ?? '', 10))
    ? params.seed
    : Math.floor(Date.now() % 2147483647) || 1;

const rng = createRandom(activeSeed);
const match = createMatch(rng);
const renderer = createRenderer(canvas);
const audio = createAudio();

function updateStatus(state) {
  if (!statusEl) return;
  statusEl.textContent =
    `${GAME_TITLE} | phase=${state.phase} | clock=${formatClock(state.clockMinutes)} ` +
    `| score=${state.score.home}-${state.score.away} ` +
    `| shots=${state.stats.homeShots}-${state.stats.awayShots}`;
}

function handleEvents(events) {
  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i];
    if (ev === 'pass') audio.playPass();
    else if (ev === 'shot') audio.playShot();
    else if (ev === 'post') audio.playPost();
    else if (ev === 'goal') audio.playGoalRoar();
    else if (ev === 'whistle_kickoff') audio.playWhistle('kickoff');
    else if (ev === 'whistle_halftime') audio.playWhistle('halftime');
    else if (ev === 'whistle_fulltime') audio.playWhistle('fulltime');
  }
}

function runShotMode() {
  stageShot(match, rng, params);
  updateStatus(match.state);
  let painted = 0;
  function paint() {
    renderer.draw(match.state, 0);
    painted += 1;
    if (painted < 2) {
      requestAnimationFrame(paint);
    } else {
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runInteractiveLoop() {
  const input = createInput(canvas);
  let paused = false;
  let accumulator = 0;
  let lastTime = performance.now();
  let lastStatusKey = '';

  const unlockHandler = () => {
    audio.unlock();
  };
  window.addEventListener('keydown', unlockHandler, { once: true });
  window.addEventListener('pointerdown', unlockHandler, { once: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && match.state.phase === STATE.PLAY) {
      paused = true;
    }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    const snap = input.snapshot(renderer.getViewport());
    if (snap.pausePressed && match.state.phase === STATE.PLAY) {
      paused = !paused;
    }

    if (paused) {
      accumulator = 0;
      input.clearEdges();
      renderer.draw(match.state, 0);
      return;
    }

    accumulator += elapsed;
    let firstStep = true;
    while (accumulator >= STEP) {
      const stepInput = firstStep
        ? snap
        : {
            ...snap,
            passPressed: false,
            shootReleased: false,
            confirmPressed: false,
            restartPressed: false,
            pausePressed: false,
          };
      const events = match.step(STEP, stepInput);
      handleEvents(events);
      firstStep = false;
      accumulator -= STEP;
    }

    input.clearEdges();
    renderer.draw(match.state, snap.shootCharge);

    const statusKey = `${match.state.phase}:${Math.floor(match.state.clockMinutes)}:${match.state.score.home}:${match.state.score.away}:${match.state.stats.homeShots}:${match.state.stats.awayShots}`;
    if (statusKey !== lastStatusKey) {
      lastStatusKey = statusKey;
      updateStatus(match.state);
    }
  }

  updateStatus(match.state);
  requestAnimationFrame(frame);
}

if (params.shot) {
  runShotMode();
} else {
  runInteractiveLoop();
}
