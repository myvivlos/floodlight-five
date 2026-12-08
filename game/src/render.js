// DPR-aware 1280x720 letterboxed canvas renderer: pitch, pass hints, players, rising ball, effects, HUD, and overlays.
import { BALL, COLORS, FIELD, STATE } from './config.js';
import { createPitchAssets, drawGoals, drawPitchAndCrowd } from './pitch.js';
import { drawPlayer } from './players.js';
import { drawHud } from './hud.js';
import { drawOverlayScreen } from './screens.js';

function drawPassHintArrow(ctx, carrier, option) {
  if (!carrier || !option) return;
  const tx = option.leadX;
  const ty = option.leadY;
  const dx = tx - carrier.x;
  const dy = ty - carrier.y;
  const len = Math.hypot(dx, dy);
  if (len < 36) return;

  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 209, 71, 0.86)';
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.moveTo(carrier.x, carrier.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.translate(tx, ty);
  ctx.rotate(angle);
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-7, -6);
  ctx.lineTo(-7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBall(ctx, ball) {
  // Short, bright motion trail for readability at speed
  const trailStart = Math.max(0, ball.trail.length - 5);
  const trailCount = ball.trail.length - trailStart;
  for (let i = trailStart; i < ball.trail.length; i += 1) {
    const pt = ball.trail[i];
    const progress = (i - trailStart + 1) / Math.max(1, trailCount);
    const alpha = progress * (ball.isShot ? 0.55 : 0.36);
    const scale = 1 + pt.z / 150;
    ctx.fillStyle = ball.isShot
      ? `rgba(255, 232, 140, ${alpha.toFixed(3)})`
      : `rgba(248, 251, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y - pt.z * 0.55, BALL.radius * 0.68 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground shadow offset with height `z`
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(
    ball.x + ball.z * 0.25,
    ball.y + 4 + ball.z * 0.45,
    BALL.radius * (1 - Math.min(0.35, ball.z / 260)),
    BALL.radius * 0.72 * (1 - Math.min(0.35, ball.z / 260)),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Rising ball body. Drawn a little larger than its physics radius so the ball stays the
  // clearest small object on the page when the contact sheet shrinks this frame to 768 px wide.
  const r = BALL.radius * (1 + ball.z / 150) * 1.45;
  const by = ball.y - ball.z * 0.55;
  ctx.save();
  ctx.translate(ball.x, by);

  // Soft dark halo so the ball stays unmistakable at thumbnail scale
  ctx.fillStyle = 'rgba(8, 13, 22, 0.5)';
  ctx.beginPath();
  ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(ball.spin);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Classic pentagon patches so ball reads cleanly in motion and at thumbnail size
  ctx.fillStyle = '#141b25';
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = (i * Math.PI * 2) / 5;
    const px = Math.cos(a) * r * 0.46;
    const py = Math.sin(a) * r * 0.46;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 5; i += 1) {
    const a = (i * Math.PI * 2) / 5 + 0.32;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#0c131d';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Crisp 2px near-white outer ring around the ball
  ctx.strokeStyle = 'rgba(248, 250, 255, 0.98)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawEffects(ctx, state) {
  for (let i = 0; i < state.kickRipples.length; i += 1) {
    const rp = state.kickRipples[i];
    ctx.strokeStyle = rp.color;
    ctx.globalAlpha = Math.max(0, rp.life / 0.35);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < state.confetti.length; i += 1) {
    const c = state.confetti[i];
    ctx.fillStyle = c.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillRect(c.x - c.size * 0.5, c.y - c.size * 0.5, c.size, c.size * 0.7);
  }
  ctx.globalAlpha = 1;
}

/**
 * Create the canvas renderer handling window resize, letterbox scaling, and full frame composition.
 * @param {HTMLCanvasElement} canvas
 */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const pitchAssets = createPitchAssets();
  let viewport = { offsetX: 0, offsetY: 0, scale: 1 };

  function syncCanvasSize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(1, Math.round(rect.width || window.innerWidth || FIELD.width));
    const ch = Math.max(1, Math.round(rect.height || window.innerHeight || FIELD.height));
    const targetW = Math.round(cw * dpr);
    const targetH = Math.round(ch * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const scale = Math.min(cw / FIELD.width, ch / FIELD.height);
    const offsetX = (cw - FIELD.width * scale) * 0.5;
    const offsetY = (ch - FIELD.height * scale) * 0.5;
    viewport = { offsetX, offsetY, scale, dpr };
  }

  function getViewport() {
    return viewport;
  }

  function draw(state, shootCharge = 0) {
    syncCanvasSize();
    const { dpr, offsetX, offsetY, scale } = viewport;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    drawPitchAndCrowd(ctx, pitchAssets, state);

    // Tactical pass/shape dashed arrow for the active home player when in possession
    const active = state.players.find((p) => p.id === state.controlledId);
    if (state.phase === STATE.PLAY && active && state.ball.ownerId === active.id && state.passOption) {
      drawPassHintArrow(ctx, active, state.passOption);
    }

    // Sort players top-to-bottom for clean depth overlap
    const sortedPlayers = state.players.slice().sort((a, b) => a.y - b.y);
    for (let i = 0; i < sortedPlayers.length; i += 1) {
      const p = sortedPlayers[i];
      const isControlled = p.id === state.controlledId && state.phase !== STATE.TITLE;
      const isCarrier = p.id === state.ball.ownerId;
      drawPlayer(ctx, p, {
        isControlled,
        isCarrier,
        shootCharge: isControlled ? shootCharge : 0,
      });
    }

    drawBall(ctx, state.ball);
    drawGoals(ctx);
    drawEffects(ctx, state);

    if (state.phase !== STATE.TITLE) {
      drawHud(ctx, state);
    }
    drawOverlayScreen(ctx, state);
    ctx.restore();
  }

  return { draw, getViewport };
}
