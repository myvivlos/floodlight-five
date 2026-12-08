// 5-a-side player entities, movement, stamina, selection, pass-target scoring, and kit rendering.
import { COLORS, FIELD, GOALS, PLAYER, TEAMS } from './config.js';

function anchorFor(teamKey, slot) {
  const usableW = FIELD.right - FIELD.left;
  const usableH = FIELD.bottom - FIELD.top;
  return {
    x: FIELD.left + slot.rx * usableW,
    y: FIELD.top + slot.ry * usableH,
    teamKey,
  };
}

/** Build the 10 players (5 Alder United home, 5 Crimson Rovers away). */
export function createPlayers() {
  const players = [];
  for (const teamKey of ['home', 'away']) {
    const team = TEAMS[teamKey];
    const facingX = teamKey === 'home' ? 1 : -1;
    for (let i = 0; i < team.roster.length; i += 1) {
      const slot = team.roster[i];
      const homePos = anchorFor(teamKey, slot);
      players.push({
        id: `${teamKey}-${slot.role}-${slot.number}`,
        team: teamKey,
        role: slot.role,
        number: slot.number,
        name: slot.name,
        anchorX: homePos.x,
        anchorY: homePos.y,
        x: homePos.x,
        y: homePos.y,
        vx: 0,
        vy: 0,
        facingX,
        facingY: 0,
        stamina: PLAYER.staminaMax,
        sprinting: false,
        kickCooldown: 0,
        diveTimer: 0,
        diving: false,
        diveDirY: 0,
      });
    }
  }
  return players;
}

/** Reset every player to formation positions, pulling the kickoff taker to centre. */
export function resetFormation(players, kickoffTeam = 'home') {
  for (let i = 0; i < players.length; i += 1) {
    const p = players[i];
    p.x = p.anchorX;
    p.y = p.anchorY;
    p.vx = 0;
    p.vy = 0;
    p.facingX = p.team === 'home' ? 1 : -1;
    p.facingY = 0;
    p.kickCooldown = 0;
    p.diveTimer = 0;
    p.diving = false;
    p.sprinting = false;
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + 35);
    if (p.role === 'FWD' && p.team === kickoffTeam) {
      p.x = FIELD.centerX + (p.team === 'home' ? -24 : 24);
      p.y = FIELD.centerY;
    }
  }
}

/** Pick the active human-controlled outfielder for the home team. */
export function selectControlledPlayer(players, ball, currentId) {
  let current = null;
  let best = null;
  let bestDist = Infinity;

  for (let i = 0; i < players.length; i += 1) {
    const p = players[i];
    if (p.team !== 'home' || p.role === 'GK') continue;
    if (p.id === ball.ownerId) return p.id;
    const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (p.id === currentId) current = { p, dist };
    if (dist < bestDist) {
      bestDist = dist;
      best = p;
    }
  }

  if (current && current.dist <= bestDist + 24) {
    return current.p.id;
  }
  return best ? best.id : currentId;
}

/**
 * Evaluate the best open teammate for a pass from `carrier`, returning lead target + score.
 */
export function findBestPassTarget(carrier, players) {
  if (!carrier) return null;
  const attackDir = carrier.team === 'home' ? 1 : -1;
  let best = null;

  for (let i = 0; i < players.length; i += 1) {
    const mate = players[i];
    if (mate.team !== carrier.team || mate.id === carrier.id || mate.role === 'GK') continue;
    const leadX = Math.max(FIELD.left + 28, Math.min(FIELD.right - 28, mate.x + mate.vx * 0.32));
    const leadY = Math.max(FIELD.top + 28, Math.min(FIELD.bottom - 28, mate.y + mate.vy * 0.32));
    const dx = leadX - carrier.x;
    const dy = leadY - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 48 || dist > 560) continue;

    // Score lane clearance from opponents
    let minLaneClearance = 140;
    for (let j = 0; j < players.length; j += 1) {
      const opp = players[j];
      if (opp.team === carrier.team) continue;
      const t = Math.max(0, Math.min(1, ((opp.x - carrier.x) * dx + (opp.y - carrier.y) * dy) / (dist * dist)));
      const px = carrier.x + dx * t;
      const py = carrier.y + dy * t;
      const clear = Math.hypot(opp.x - px, opp.y - py);
      if (clear < minLaneClearance) minLaneClearance = clear;
    }

    const forwardGain = (dx * attackDir) * 0.55;
    const distanceFit = dist > 90 && dist < 440 ? 90 : 20;
    const laneBonus = Math.min(95, minLaneClearance) * 1.35;
    const score = forwardGain + distanceFit + laneBonus;

    if (!best || score > best.score) {
      best = { target: mate, leadX, leadY, score, laneClearance: minLaneClearance };
    }
  }
  return best;
}

/** Integrate movement, stamina drain/regen, and pitch bounds for one player. */
export function stepPlayerMovement(player, moveX, moveY, wantSprint, dt) {
  if (player.kickCooldown > 0) player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  if (player.diveTimer > 0) {
    player.diveTimer = Math.max(0, player.diveTimer - dt);
    if (player.diveTimer === 0) player.diving = false;
  }

  const mag = Math.hypot(moveX, moveY);
  const nx = mag > 0.01 ? moveX / mag : 0;
  const ny = mag > 0.01 ? moveY / mag : 0;

  if (player.diving) {
    player.vx = 0;
    player.vy = player.diveDirY * PLAYER.keeperSpeed * 1.45;
    player.sprinting = false;
  } else {
    const canSprint = wantSprint && mag > 0.1 && player.stamina > 4;
    player.sprinting = canSprint;
    if (canSprint) {
      player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrainPerSec * dt);
    } else {
      const regenRate = mag > 0.1 ? PLAYER.staminaRegenPerSec * 0.72 : PLAYER.staminaRegenPerSec * 1.2;
      player.stamina = Math.min(PLAYER.staminaMax, player.stamina + regenRate * dt);
    }

    const base = player.role === 'GK' ? PLAYER.keeperSpeed : PLAYER.baseSpeed;
    const speed = canSprint ? PLAYER.sprintSpeed : base;
    const targetVx = nx * speed;
    const targetVy = ny * speed;
    const blend = Math.min(1, dt * 14);
    player.vx += (targetVx - player.vx) * blend;
    player.vy += (targetVy - player.vy) * blend;

    if (mag > 0.1) {
      player.facingX = nx;
      player.facingY = ny;
    }
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Keep players within playable margins (keepers inside/near penalty box)
  if (player.role === 'GK') {
    const minX = player.team === 'home' ? FIELD.left + PLAYER.radius : FIELD.right - GOALS.sixYardWidth - 18;
    const maxX = player.team === 'home' ? FIELD.left + GOALS.sixYardWidth + 18 : FIELD.right - PLAYER.radius;
    player.x = Math.max(minX, Math.min(maxX, player.x));
    player.y = Math.max(GOALS.top - 10, Math.min(GOALS.bottom + 10, player.y));
  } else {
    player.x = Math.max(FIELD.left + PLAYER.radius, Math.min(FIELD.right - PLAYER.radius, player.x));
    player.y = Math.max(FIELD.top + PLAYER.radius, Math.min(FIELD.bottom - PLAYER.radius, player.y));
  }
}

/** Separate overlapping players softly so discs never stack identically. */
export function resolvePlayerCollisions(players) {
  const minDist = PLAYER.radius * 2;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001 && dist < minDist) {
        const push = (minDist - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/** Draw one player disc with contrasting kit stripes, shirt number, selection ring, and name plate. */
export function drawPlayer(ctx, player, { isControlled, isCarrier, shootCharge }) {
  const team = TEAMS[player.team];
  const kitColor = player.role === 'GK' ? team.keeper : team.primary;
  const trimColor = team.secondary;
  const r = PLAYER.radius;

  ctx.save();
  ctx.translate(player.x, player.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(2, 6, r * 0.96, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  // Selection ring under the human-controlled player
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
    ctx.stroke();

    if (shootCharge > 0.02) {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * shootCharge);
      ctx.stroke();
    }
  }

  // Facing indicator chevron
  const angle = Math.atan2(player.facingY, player.facingX);
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = isControlled ? COLORS.gold : trimColor;
  ctx.beginPath();
  ctx.moveTo(r + 5, 0);
  ctx.lineTo(r - 3, -5);
  ctx.lineTo(r - 3, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Top-down footballer silhouette: shorts (bottom), shoulders, wide shirt/torso, head + hair
  // 1. Shorts (facing-independent rounded rect at bottom of body)
  const shortsW = r * 1.24;
  const shortsH = r * 0.66;
  const shortsY = r * 0.14;
  ctx.fillStyle = trimColor;
  ctx.strokeStyle = '#0c131d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-shortsW * 0.5, shortsY, shortsW, shortsH, 5);
  ctx.fill();
  ctx.stroke();

  // 2. Shoulders (two short thick strokes at the sides in primary/keeper colour)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0c131d';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-r * 0.96, -r * 0.08);
  ctx.lineTo(-r * 0.56, -r * 0.12);
  ctx.moveTo(r * 0.56, -r * 0.12);
  ctx.lineTo(r * 0.96, -r * 0.08);
  ctx.stroke();

  ctx.strokeStyle = kitColor;
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.96, -r * 0.08);
  ctx.lineTo(-r * 0.56, -r * 0.12);
  ctx.moveTo(r * 0.56, -r * 0.12);
  ctx.lineTo(r * 0.96, -r * 0.08);
  ctx.stroke();

  // 3. Shirt / body (wider than tall with 2px dark outline)
  ctx.fillStyle = kitColor;
  ctx.strokeStyle = '#0c131d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.14, r * 0.84, r * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4. Head (smaller circle in warm skin tone, offset slightly toward facing direction)
  const headR = r * 0.42;
  const hx = Math.cos(angle) * (r * 0.16);
  const hy = -r * 0.34 + Math.sin(angle) * (r * 0.12);
  ctx.fillStyle = '#d9a06b';
  ctx.strokeStyle = '#0c131d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(hx, hy, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 5. Hair cap over the back half of the head
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(hx, hy, headR - 0.3, angle + Math.PI * 0.45, angle + Math.PI * 1.55);
  ctx.closePath();
  ctx.fill();

  // 6. Shirt number on the shorts/back area (14px bold white with 3px dark outline)
  ctx.font = '800 14px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0c131d';
  ctx.strokeText(String(player.number), 0, r * 0.44);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(player.number), 0, r * 0.44);

  // Compact name/number plate only on the controlled player or ball carrier
  if (isControlled || isCarrier) {
    const label = `#${player.number} ${player.name}`;
    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    const w = ctx.measureText(label).width + 12;
    const py = -r - 32;
    ctx.beginPath();
    ctx.roundRect(-w / 2, py, w, 16, 4);
    if (isControlled) {
      ctx.fillStyle = 'rgba(12,19,29,0.92)';
      ctx.fill();
    } else {
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = kitColor;
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = isControlled ? COLORS.gold : 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-w / 2 - 0.5, py - 0.5, w + 1, 17, 4.5);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#070b12';
    ctx.strokeText(label, 0, py + 8.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, 0, py + 8.5);
  }

  ctx.restore();
}
