// Match rules and state machine: TITLE, KICKOFF, PLAY, GOAL, HALFTIME, FULLTIME.
import { BALL, FIELD, GOALS, MATCH, STATE, TEAMS } from './config.js';
import { createBall, kickBall, resetBall, stepBall } from './ball.js';
import {
  createPlayers,
  findBestPassTarget,
  resetFormation,
  resolvePlayerCollisions,
  selectControlledPlayer,
  stepPlayerMovement,
} from './players.js';
import { computeAutopilotInput, computeKeeperAction, computeOpponentAction, computeTeammateAction } from './ai.js';

/**
 * Create the complete match simulation controller backed by a seeded PRNG `rng`.
 */
export function createMatch(rng) {
  const players = createPlayers();
  const ball = createBall();

  const state = {
    phase: STATE.TITLE,
    half: 1,
    realTime: 0,
    clockMinutes: 0,
    phaseTimer: 0,
    score: { home: 0, away: 0 },
    stats: { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0 },
    players,
    controlledId: 'home-FWD-9',
    ball,
    passOption: null,
    lastScorer: null,
    crowdExcitement: 0.12,
    confetti: [],
    kickRipples: [],
    kickoffTeam: 'home',
  };

  function spawnConfetti(teamKey) {
    const team = TEAMS[teamKey];
    const palette = [team.primary, team.secondary, team.accent, '#ffd147', '#ffffff'];
    for (let i = 0; i < 48; i += 1) {
      const fromTop = i % 2 === 0;
      state.confetti.push({
        x: rng.range(FIELD.left, FIELD.right),
        y: fromTop ? rng.range(24, 96) : rng.range(642, 706),
        vx: rng.range(-95, 95),
        vy: fromTop ? rng.range(35, 160) : rng.range(-170, -45),
        size: rng.range(6, 11),
        color: palette[i % palette.length],
        life: rng.range(1.6, 2.6),
      });
    }
  }

  function addRipple(x, y, color = 'rgba(255,255,255,0.65)') {
    state.kickRipples.push({ x, y, r: 8, life: 0.35, color });
  }

  function updateEffects(dt) {
    state.crowdExcitement = Math.max(0.12, state.crowdExcitement - dt * 0.42);
    for (let i = state.confetti.length - 1; i >= 0; i -= 1) {
      const c = state.confetti[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 65 * dt;
      c.life -= dt;
      if (c.life <= 0) state.confetti.splice(i, 1);
    }
    for (let i = state.kickRipples.length - 1; i >= 0; i -= 1) {
      const r = state.kickRipples[i];
      r.r += 110 * dt;
      r.life -= dt;
      if (r.life <= 0) state.kickRipples.splice(i, 1);
    }
  }

  function performPass(carrier, targetPos) {
    const dx = targetPos.x - state.ball.x;
    const dy = targetPos.y - state.ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = Math.max(360, Math.min(BALL.passSpeed + 80, dist * 1.9 + 180));
    kickBall(state.ball, (dx / dist) * speed, (dy / dist) * speed, 36, carrier, false);
    addRipple(state.ball.x, state.ball.y, 'rgba(255,255,255,0.65)');
    if (carrier.team === 'home') state.stats.homePasses += 1;
    else state.stats.awayPasses += 1;
  }

  function performShot(carrier, aimX, aimY, power) {
    const dx = aimX - state.ball.x;
    const dy = aimY - state.ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    const clampedPower = Math.max(0.22, Math.min(1, power));
    const speed = BALL.minShotSpeed + (BALL.maxShotSpeed - BALL.minShotSpeed) * clampedPower;
    const vz = BALL.shotLiftMin + (BALL.shotLiftMax - BALL.shotLiftMin) * clampedPower;
    kickBall(state.ball, (dx / dist) * speed, (dy / dist) * speed, vz, carrier, true);
    addRipple(state.ball.x, state.ball.y, 'rgba(255,209,71,0.85)');
    state.crowdExcitement = Math.min(0.75, state.crowdExcitement + 0.25);
    if (carrier.team === 'home') state.stats.homeShots += 1;
    else state.stats.awayShots += 1;
  }

  function reset() {
    state.phase = STATE.TITLE;
    state.half = 1;
    state.realTime = 0;
    state.clockMinutes = 0;
    state.phaseTimer = 0;
    state.score.home = 0;
    state.score.away = 0;
    state.stats.homeShots = 0;
    state.stats.awayShots = 0;
    state.stats.homePasses = 0;
    state.stats.awayPasses = 0;
    state.kickoffTeam = 'home';
    state.lastScorer = null;
    state.crowdExcitement = 0.14;
    state.confetti.length = 0;
    state.kickRipples.length = 0;
    for (let i = 0; i < players.length; i += 1) {
      players[i].stamina = 100;
    }
    resetFormation(players, 'home');
    resetBall(ball);
    state.controlledId = selectControlledPlayer(players, ball, state.controlledId);
    state.passOption = null;
  }

  function startMatch() {
    reset();
    state.phase = STATE.KICKOFF;
    state.phaseTimer = MATCH.kickoffHoldSeconds;
  }

  function restart() {
    startMatch();
  }

  function stepLivePlay(dt, humanInput, events) {
    state.controlledId = selectControlledPlayer(players, ball, state.controlledId);

    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (p.role === 'GK') {
        const gk = computeKeeperAction(p, state);
        if (gk.clearPass && ball.ownerId === p.id) {
          performPass(p, gk.target);
          events.push('pass');
        }
        stepPlayerMovement(p, gk.moveX, gk.moveY, gk.sprint, dt);
        continue;
      }

      if (p.id === state.controlledId) {
        stepPlayerMovement(p, humanInput.moveX, humanInput.moveY, humanInput.sprint, dt);
        if (ball.ownerId === p.id) {
          if (humanInput.passPressed) {
            const option = findBestPassTarget(p, players);
            if (option) {
              performPass(p, { x: option.leadX, y: option.leadY });
            } else {
              performPass(p, { x: p.x + p.facingX * 220, y: p.y + p.facingY * 220 });
            }
            events.push('pass');
          } else if (humanInput.shootReleased) {
            let aimX = FIELD.right + 8;
            let aimY = FIELD.centerY + humanInput.moveY * 56;
            if (humanInput.hasAim && humanInput.aimX > p.x + 25) {
              aimX = humanInput.aimX;
              aimY = humanInput.aimY;
            }
            performShot(p, aimX, aimY, humanInput.shootPower);
            events.push('shot');
          }
        }
        continue;
      }

      if (p.team === 'home') {
        const mate = computeTeammateAction(p, state);
        stepPlayerMovement(p, mate.moveX, mate.moveY, mate.sprint, dt);
      } else {
        const opp = computeOpponentAction(p, state, rng);
        stepPlayerMovement(p, opp.moveX, opp.moveY, opp.sprint, dt);
        if (ball.ownerId === p.id) {
          if (opp.shoot) {
            performShot(p, opp.aimX, opp.aimY, 0.72);
            events.push('shot');
          } else if (opp.pass) {
            const option = findBestPassTarget(p, players);
            if (option) {
              performPass(p, { x: option.leadX, y: option.leadY });
              events.push('pass');
            }
          }
        }
      }
    }

    resolvePlayerCollisions(players);
    const ballResult = stepBall(ball, dt, players, true);
    if (ballResult.hitPost) events.push('post');

    const activeCarrier = players.find((p) => p.id === state.controlledId && p.team === 'home');
    state.passOption = activeCarrier ? findBestPassTarget(activeCarrier, players) : null;

    if (ballResult.scoredTeam) {
      const teamKey = ballResult.scoredTeam;
      state.score[teamKey] += 1;
      const scorer =
        ball.lastTouchPlayer && ball.lastTouchPlayer.team === teamKey
          ? ball.lastTouchPlayer
          : players.find((p) => p.team === teamKey && p.role === 'FWD');
      state.lastScorer = {
        team: teamKey,
        name: scorer ? scorer.name : TEAMS[teamKey].abbr,
        number: scorer ? scorer.number : 9,
        minute: Math.max(1, Math.min(90, Math.ceil(state.clockMinutes))),
      };
      state.crowdExcitement = 1.0;
      spawnConfetti(teamKey);
      state.phase = STATE.GOAL;
      state.phaseTimer = MATCH.goalHoldSeconds;
      events.push('goal');
    }
  }

  function step(dt, humanInput) {
    const events = [];
    updateEffects(dt);

    if (state.phase === STATE.TITLE) {
      if (humanInput.confirmPressed) {
        startMatch();
        return events;
      }
      const previewInput = computeAutopilotInput(state, rng);
      stepLivePlay(dt, previewInput, []);
      return events;
    }

    if (state.phase === STATE.KICKOFF) {
      state.phaseTimer = Math.max(0, state.phaseTimer - dt);
      if (state.phaseTimer === 0) {
        state.phase = STATE.PLAY;
        events.push('whistle_kickoff');
      }
      return events;
    }

    if (state.phase === STATE.GOAL) {
      stepBall(ball, dt, players, false);
      state.phaseTimer = Math.max(0, state.phaseTimer - dt);
      if (state.phaseTimer === 0) {
        const conceding = state.lastScorer && state.lastScorer.team === 'home' ? 'away' : 'home';
        state.kickoffTeam = conceding;
        resetFormation(players, conceding);
        resetBall(ball);
        state.controlledId = selectControlledPlayer(players, ball, state.controlledId);
        state.phase = STATE.KICKOFF;
        state.phaseTimer = MATCH.kickoffHoldSeconds;
      }
      return events;
    }

    if (state.phase === STATE.HALFTIME) {
      state.phaseTimer = Math.max(0, state.phaseTimer - dt);
      if (state.phaseTimer === 0 || humanInput.confirmPressed) {
        state.half = 2;
        state.kickoffTeam = 'away';
        resetFormation(players, 'away');
        resetBall(ball);
        state.controlledId = selectControlledPlayer(players, ball, state.controlledId);
        state.phase = STATE.KICKOFF;
        state.phaseTimer = MATCH.kickoffHoldSeconds;
      }
      return events;
    }

    if (state.phase === STATE.FULLTIME) {
      if (humanInput.restartPressed || humanInput.confirmPressed) {
        restart();
      }
      return events;
    }

    // STATE.PLAY
    state.realTime += dt;
    const totalReal = MATCH.halfRealSeconds * 2;
    state.clockMinutes = Math.min(90, (state.realTime / totalReal) * 90);

    stepLivePlay(dt, humanInput, events);
    if (state.phase === STATE.GOAL) {
      return events;
    }

    if (state.half === 1 && state.realTime >= MATCH.halfRealSeconds) {
      state.realTime = MATCH.halfRealSeconds;
      state.clockMinutes = 45;
      state.phase = STATE.HALFTIME;
      state.phaseTimer = MATCH.halftimeHoldSeconds;
      events.push('whistle_halftime');
    } else if (state.half === 2 && state.realTime >= totalReal) {
      state.realTime = totalReal;
      state.clockMinutes = 90;
      state.phase = STATE.FULLTIME;
      events.push('whistle_fulltime');
    }

    return events;
  }

  reset();
  return { state, reset, startMatch, restart, step };
}
