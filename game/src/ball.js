// Ball physics: ground/air friction, rising shot arc, post/board bounces, touches, and goal detection.
import { BALL, FIELD, GOALS, PLAYER } from './config.js';

const GOAL_POSTS = [
  { x: FIELD.left, y: GOALS.top },
  { x: FIELD.left, y: GOALS.bottom },
  { x: FIELD.right, y: GOALS.top },
  { x: FIELD.right, y: GOALS.bottom },
];

/** Create a fresh ball state centred on the pitch. */
export function createBall() {
  return {
    x: FIELD.centerX,
    y: FIELD.centerY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    ownerId: null,
    lastTouchTeam: null,
    lastTouchPlayer: null,
    isShot: false,
    trail: [],
  };
}

/** Place the ball stationary at `(x, y)` and clear motion trail/ownership. */
export function resetBall(ball, x = FIELD.centerX, y = FIELD.centerY) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
  ball.ownerId = null;
  ball.isShot = false;
  ball.trail.length = 0;
}

/** Apply an impulse to the ball from a pass, shot, or clearance. */
export function kickBall(ball, vx, vy, vz, kicker, isShot = false) {
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.ownerId = null;
  ball.isShot = isShot;
  if (kicker) {
    ball.lastTouchTeam = kicker.team;
    ball.lastTouchPlayer = kicker;
    kicker.kickCooldown = PLAYER.kickCooldown;
  }
}

function clampInsideGoalNet(ball, side) {
  const minY = GOALS.top + BALL.radius + 2;
  const maxY = GOALS.bottom - BALL.radius - 2;
  if (ball.y < minY) {
    ball.y = minY;
    ball.vy = Math.abs(ball.vy) * 0.35;
  } else if (ball.y > maxY) {
    ball.y = maxY;
    ball.vy = -Math.abs(ball.vy) * 0.35;
  }
  if (side === 'left') {
    const netBack = FIELD.left - GOALS.width + BALL.radius;
    ball.vx *= 0.88;
    ball.vy *= 0.88;
    if (ball.x < netBack) {
      ball.x = netBack;
      ball.vx = 0;
      ball.vy *= 0.4;
    }
  } else {
    const netBack = FIELD.right + GOALS.width - BALL.radius;
    ball.vx *= 0.88;
    ball.vy *= 0.88;
    if (ball.x > netBack) {
      ball.x = netBack;
      ball.vx = 0;
      ball.vy *= 0.4;
    }
  }
}

/**
 * Advance ball physics by `dt` seconds, checking boundaries, posts, player touches, and goals.
 * @param {ReturnType<createBall>} ball
 * @param {number} dt
 * @param {Array} players
 * @param {boolean} allowGoalDetection
 */
export function stepBall(ball, dt, players, allowGoalDetection = true) {
  let hitPost = false;
  let touched = false;
  let scoredTeam = null;

  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > BALL.trailLength) {
    ball.trail.shift();
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 85) {
        ball.vz = -ball.vz * BALL.bounceRestitution;
      } else {
        ball.vz = 0;
        ball.isShot = false;
      }
    }
  }

  const damping = ball.z > 1 ? BALL.airFriction : BALL.groundFriction;
  const scale = Math.pow(damping, dt * 60);
  ball.vx *= scale;
  ball.vy *= scale;
  const speed = Math.hypot(ball.vx, ball.vy);
  ball.spin += (speed * dt) / BALL.radius;
  if (speed < 4 && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
    ball.isShot = false;
  }

  // Goalposts collision
  const postMinDist = BALL.radius + GOALS.postRadius;
  for (let i = 0; i < GOAL_POSTS.length; i += 1) {
    const post = GOAL_POSTS[i];
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.001 && dist < postMinDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = post.x + nx * postMinDist;
      ball.y = post.y + ny * postMinDist;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx = (ball.vx - 2 * dot * nx) * BALL.postRestitution;
        ball.vy = (ball.vy - 2 * dot * ny) * BALL.postRestitution;
        hitPost = true;
      }
    }
  }

  // Touchline bounces
  if (ball.y - BALL.radius < FIELD.top) {
    ball.y = FIELD.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * BALL.boardRestitution;
  } else if (ball.y + BALL.radius > FIELD.bottom) {
    ball.y = FIELD.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * BALL.boardRestitution;
  }

  const inGoalMouth = ball.y > GOALS.top + BALL.radius * 0.5 && ball.y < GOALS.bottom - BALL.radius * 0.5;

  // Left and right endlines / goal lines
  if (ball.x - BALL.radius < FIELD.left) {
    if (inGoalMouth && (allowGoalDetection || ball.x < FIELD.left)) {
      clampInsideGoalNet(ball, 'left');
      if (allowGoalDetection && ball.x < FIELD.left - BALL.radius * 0.4) {
        scoredTeam = 'away';
      }
    } else {
      ball.x = FIELD.left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * BALL.boardRestitution;
    }
  } else if (ball.x + BALL.radius > FIELD.right) {
    if (inGoalMouth && (allowGoalDetection || ball.x > FIELD.right)) {
      clampInsideGoalNet(ball, 'right');
      if (allowGoalDetection && ball.x > FIELD.right + BALL.radius * 0.4) {
        scoredTeam = 'home';
      }
    } else {
      ball.x = FIELD.right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * BALL.boardRestitution;
    }
  }

  // Player dribbling / interception (only during active play)
  ball.ownerId = null;
  if (allowGoalDetection && !scoredTeam) {
    let bestOwner = null;
    let bestDist = Infinity;
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (p.kickCooldown > 0) continue;
      const reachZ = p.role === 'GK' && p.diving ? 48 : 28;
      if (ball.z > reachZ) continue;
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const dist = Math.hypot(dx, dy);
      const touchRadius = p.role === 'GK' && p.diving ? PLAYER.controlRadius + 8 : PLAYER.controlRadius;
      if (dist <= touchRadius && dist < bestDist) {
        bestDist = dist;
        bestOwner = p;
      }
    }

    if (bestOwner) {
      touched = true;
      ball.ownerId = bestOwner.id;
      ball.lastTouchTeam = bestOwner.team;
      ball.lastTouchPlayer = bestOwner;
      ball.isShot = false;
      const pSpeed = Math.hypot(bestOwner.vx, bestOwner.vy);
      const dirX = pSpeed > 15 ? bestOwner.vx / pSpeed : bestOwner.facingX;
      const dirY = pSpeed > 15 ? bestOwner.vy / pSpeed : bestOwner.facingY;
      const targetX = bestOwner.x + dirX * (PLAYER.radius + BALL.radius - 1);
      const targetY = bestOwner.y + dirY * (PLAYER.radius + BALL.radius - 1);
      ball.x += (targetX - ball.x) * 0.55;
      ball.y += (targetY - ball.y) * 0.55;
      ball.vx = bestOwner.vx * 0.92 + dirX * 42;
      ball.vy = bestOwner.vy * 0.92 + dirY * 42;
      if (ball.z > 0) {
        ball.z *= 0.4;
        ball.vz = 0;
      }
    }
  }

  return { scoredTeam, hitPost, touched };
}
