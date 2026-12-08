// Teammate runs, opponent pressing & lane marking, goalkeeper dives, and autopilot for dev hooks.
import { FIELD, GOALS } from './config.js';
import { findBestPassTarget } from './players.js';

function steerToward(px, py, tx, ty, deadzone = 8) {
  const dx = tx - px;
  const dy = ty - py;
  const dist = Math.hypot(dx, dy);
  if (dist <= deadzone) return { moveX: 0, moveY: 0, dist };
  return { moveX: dx / dist, moveY: dy / dist, dist };
}

function teamPossesses(ball, players, teamKey) {
  if (ball.ownerId) {
    const owner = players.find((p) => p.id === ball.ownerId);
    return owner ? owner.team === teamKey : false;
  }
  return ball.lastTouchTeam === teamKey;
}

/**
 * Compute support runs and defensive shape for non-controlled home outfield players.
 */
export function computeTeammateAction(player, state) {
  const { ball, players } = state;
  const attacking = teamPossesses(ball, players, 'home');
  const ballShift = ((ball.x - FIELD.centerX) / (FIELD.right - FIELD.left)) * 220;

  let targetX = player.anchorX + ballShift + (attacking ? 95 : -45);
  let targetY = player.anchorY + (ball.y - FIELD.centerY) * 0.25;

  if (attacking && player.role === 'FWD') {
    targetX = Math.min(FIELD.right - 135, Math.max(ball.x + 115, targetX + 70));
    targetY = player.y < FIELD.centerY ? FIELD.centerY - 125 : FIELD.centerY + 125;
  } else if (attacking && player.role === 'MID') {
    targetX = Math.min(FIELD.right - 220, Math.max(FIELD.centerX - 40, targetX));
  }

  targetX = Math.max(FIELD.left + 60, Math.min(FIELD.right - 85, targetX));
  targetY = Math.max(FIELD.top + 48, Math.min(FIELD.bottom - 48, targetY));

  const steer = steerToward(player.x, player.y, targetX, targetY, 12);
  return {
    moveX: steer.moveX,
    moveY: steer.moveY,
    sprint: attacking && steer.dist > 140 && player.stamina > 45,
  };
}

/**
 * Compute pressing, lane-marking, and attacking decisions for away outfielders.
 */
export function computeOpponentAction(player, state, rng) {
  const { ball, players } = state;
  const action = { moveX: 0, moveY: 0, sprint: false, pass: false, shoot: false, aimX: FIELD.left, aimY: FIELD.centerY };

  // Away player currently has the ball
  if (ball.ownerId === player.id) {
    const distToGoal = Math.hypot(player.x - FIELD.left, player.y - FIELD.centerY);
    if (distToGoal < 330 && rng.chance(0.065)) {
      action.shoot = true;
      action.aimX = FIELD.left - 8;
      action.aimY = FIELD.centerY + rng.range(-56, 56);
      return action;
    }

    const passTarget = findBestPassTarget(player, players);
    if (passTarget && (passTarget.target.x < player.x - 45 || rng.chance(0.025))) {
      // Check if pressured closely by a home defender
      const pressured = players.some(
        (h) => h.team === 'home' && Math.hypot(h.x - player.x, h.y - player.y) < 76
      );
      if (pressured || rng.chance(0.03)) {
        action.pass = true;
        return action;
      }
    }

    // Dribble toward left goal with mild vertical weave away from closest defender
    const aimY = FIELD.centerY + Math.sin(state.realTime * 1.9 + player.number) * 75;
    const steer = steerToward(player.x, player.y, FIELD.left + 95, aimY, 8);
    action.moveX = steer.moveX;
    action.moveY = steer.moveY;
    action.sprint = player.stamina > 52 && player.x > FIELD.centerX - 60;
    return action;
  }

  // Rank away outfielders by distance to ball
  const awayOut = players
    .filter((p) => p.team === 'away' && p.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));

  const rank = awayOut.findIndex((p) => p.id === player.id);

  if (rank === 0) {
    // Press the ball carrier or loose ball
    const steer = steerToward(player.x, player.y, ball.x, ball.y, 4);
    action.moveX = steer.moveX;
    action.moveY = steer.moveY;
    action.sprint = steer.dist > 55 && player.stamina > 34;
    return action;
  }

  if (rank === 1) {
    // Mark passing lane toward best home target
    const homeCarrier = players.find((p) => p.id === ball.ownerId && p.team === 'home');
    const bestHomePass = homeCarrier ? findBestPassTarget(homeCarrier, players) : null;
    if (bestHomePass) {
      const markX = (ball.x + bestHomePass.target.x) * 0.5;
      const markY = (ball.y + bestHomePass.target.y) * 0.5;
      const steer = steerToward(player.x, player.y, markX, markY, 10);
      action.moveX = steer.moveX;
      action.moveY = steer.moveY;
      action.sprint = steer.dist > 120 && player.stamina > 50;
      return action;
    }
  }

  // Hold compact defensive/counter shape
  const ballShift = ((ball.x - FIELD.centerX) / (FIELD.right - FIELD.left)) * 180;
  const targetX = Math.max(FIELD.left + 110, Math.min(FIELD.right - 70, player.anchorX + ballShift));
  const targetY = Math.max(FIELD.top + 50, Math.min(FIELD.bottom - 50, player.anchorY + (ball.y - FIELD.centerY) * 0.35));
  const steer = steerToward(player.x, player.y, targetX, targetY, 12);
  action.moveX = steer.moveX;
  action.moveY = steer.moveY;
  return action;
}

/**
 * Compute goalkeeper positioning, shot diving, and immediate clearance passes.
 */
export function computeKeeperAction(keeper, state) {
  const { ball, players } = state;
  const isHome = keeper.team === 'home';
  const lineX = isHome ? FIELD.left + 26 : FIELD.right - 26;

  if (ball.ownerId === keeper.id) {
    const passOption = findBestPassTarget(keeper, players);
    return {
      moveX: 0,
      moveY: 0,
      sprint: false,
      clearPass: true,
      target: passOption ? { x: passOption.leadX, y: passOption.leadY } : { x: FIELD.centerX, y: FIELD.centerY },
    };
  }

  // Trigger lateral dive if a shot is heading into our goal mouth
  const incoming = isHome ? ball.vx < -220 : ball.vx > 220;
  const nearBox = isHome ? ball.x < FIELD.left + 240 : ball.x > FIELD.right - 240;
  if (!keeper.diving && keeper.diveTimer === 0 && ball.isShot && incoming && nearBox) {
    const dtEst = Math.abs((lineX - ball.x) / ball.vx);
    const predY = ball.y + ball.vy * Math.min(0.45, dtEst);
    if (predY > GOALS.top - 16 && predY < GOALS.bottom + 16 && Math.abs(predY - keeper.y) > 22) {
      keeper.diving = true;
      keeper.diveTimer = 0.28;
      keeper.diveDirY = predY > keeper.y ? 1 : -1;
    }
  }

  const desiredY = Math.max(GOALS.top + 18, Math.min(GOALS.bottom - 18, ball.y));
  const desiredX = isHome
    ? Math.min(FIELD.left + 52, lineX + Math.max(0, FIELD.centerX - ball.x) * 0.04)
    : Math.max(FIELD.right - 52, lineX - Math.max(0, ball.x - FIELD.centerX) * 0.04);

  const steer = steerToward(keeper.x, keeper.y, desiredX, desiredY, 5);
  return {
    moveX: steer.moveX,
    moveY: steer.moveY,
    sprint: steer.dist > 45,
    clearPass: false,
    target: null,
  };
}

/**
 * Deterministic human-team autopilot driving the real input contract for TITLE preview & dev hooks.
 */
export function computeAutopilotInput(state, rng) {
  const { ball, players, controlledId } = state;
  const active = players.find((p) => p.id === controlledId);
  const input = {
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
    hasAim: true,
    confirmPressed: false,
    restartPressed: false,
    pausePressed: false,
  };
  if (!active) return input;

  if (ball.ownerId === active.id) {
    const distToGoal = Math.hypot(FIELD.right - active.x, FIELD.centerY - active.y);
    if (distToGoal < 345 && active.x > FIELD.centerX + 40 && rng.chance(0.08)) {
      input.shootReleased = true;
      input.shootPower = rng.range(0.58, 0.94);
      input.aimX = FIELD.right + 10;
      input.aimY = FIELD.centerY + rng.range(-54, 54);
      return input;
    }

    const passTarget = findBestPassTarget(active, players);
    const pressured = players.some(
      (o) => o.team === 'away' && Math.hypot(o.x - active.x, o.y - active.y) < 74
    );
    if (passTarget && ((passTarget.target.x > active.x + 55 && passTarget.laneClearance > 36) || pressured) && rng.chance(0.14)) {
      input.passPressed = true;
      return input;
    }

    const attackY = FIELD.centerY + Math.cos(state.realTime * 1.6 + active.number) * 85;
    const steer = steerToward(active.x, active.y, FIELD.right - 95, attackY, 6);
    input.moveX = steer.moveX;
    input.moveY = steer.moveY;
    input.sprint = active.stamina > 36;
    return input;
  }

  // Chase loose ball or press opponent carrier
  const steer = steerToward(active.x, active.y, ball.x, ball.y, 4);
  input.moveX = steer.moveX;
  input.moveY = steer.moveY;
  input.sprint = steer.dist > 55 && active.stamina > 30;
  return input;
}
