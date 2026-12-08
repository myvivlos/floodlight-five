// Broadcast scoreboard, match clock, stamina/shot bar, and goal celebration banner.
import { COLORS, FIELD, PLAYER, STATE, TEAMS } from './config.js';

/**
 * Format match clock minutes (0..90) as `MM:SS`, clamped to `00:00`..`90:00`.
 * @param {number} clockMinutes
 */
export function formatClock(clockMinutes) {
  const totalSeconds = Math.max(0, Math.min(90 * 60, Math.floor(clockMinutes * 60)));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function drawScoreboard(ctx, state) {
  const bx = 410;
  const by = 12;
  const bw = 460;
  const bh = 66;

  ctx.save();
  ctx.fillStyle = COLORS.hudBg;
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();
  ctx.stroke();

  // Home badge (left)
  ctx.fillStyle = TEAMS.home.primary;
  ctx.beginPath();
  ctx.roundRect(bx + 8, by + 8, 96, bh - 16, 8);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(TEAMS.home.abbr, bx + 56, by + bh / 2 + 1);

  // Home score
  ctx.font = '900 36px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(state.score.home), bx + 138, by + bh / 2 + 1);

  // Centre clock + half pill
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  ctx.beginPath();
  ctx.roundRect(bx + 170, by + 7, 120, bh - 14, 8);
  ctx.fill();

  ctx.fillStyle = COLORS.gold;
  ctx.font = '800 29px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(formatClock(state.clockMinutes), bx + 230, by + 29);

  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '700 12px system-ui, -apple-system, sans-serif';
  const halfLabel = state.phase === STATE.FULLTIME ? 'FULL' : state.phase === STATE.HALFTIME ? 'HT' : state.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(halfLabel, bx + 230, by + 51);

  // Away score
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(state.score.away), bx + 322, by + bh / 2 + 1);

  // Away badge (right)
  ctx.fillStyle = TEAMS.away.primary;
  ctx.beginPath();
  ctx.roundRect(bx + bw - 104, by + 8, 96, bh - 16, 8);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(TEAMS.away.abbr, bx + bw - 56, by + bh / 2 + 1);
  ctx.restore();
}

function drawStaminaStrip(ctx, state) {
  const active = state.players.find((p) => p.id === state.controlledId);
  if (!active) return;

  const x = 24;
  const y = 652;
  const w = 444;
  const h = 54;
  const ratio = Math.max(0, Math.min(1, active.stamina / PLAYER.staminaMax));

  ctx.save();
  ctx.fillStyle = COLORS.hudBg;
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COLORS.text;
  ctx.font = '800 14px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`#${active.number} ${active.name}  STAMINA`, x + 12, y + 15);

  // Stamina bar track
  const barX = x + 12;
  const barY = y + 26;
  const barW = 190;
  const barH = 18;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 5);
  ctx.fill();

  ctx.fillStyle = ratio > 0.55 ? '#3ddc77' : ratio > 0.25 ? '#f5b82e' : '#f04e58';
  ctx.beginPath();
  ctx.roundRect(barX, barY, Math.max(4, barW * ratio), barH, 5);
  ctx.fill();

  // Compact controls hint
  ctx.fillStyle = 'rgba(247,249,252,0.86)';
  ctx.font = '700 13px system-ui, -apple-system, sans-serif';
  ctx.fillText('SPACE PASS · J/CLICK SHOOT', x + 216, y + 20);
  ctx.fillStyle = 'rgba(255,209,71,0.95)';
  ctx.fillText('SHIFT SPRINT · WASD MOVE', x + 216, y + 39);
  ctx.restore();
}

function drawGoalBanner(ctx, state) {
  const scorer = state.lastScorer;
  const team = scorer ? TEAMS[scorer.team] : TEAMS.home;

  ctx.save();
  const rw = 620;
  const rh = 90;
  const rx = FIELD.centerX - rw / 2;
  const ry = 118;

  ctx.fillStyle = 'rgba(11, 18, 30, 0.94)';
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 14);
  ctx.fill();
  ctx.stroke();

  // Team colour accent bar on left and right
  ctx.fillStyle = team.primary;
  ctx.beginPath();
  ctx.roundRect(rx + 8, ry + 8, 16, rh - 16, 6);
  ctx.roundRect(rx + rw - 24, ry + 8, 16, rh - 16, 6);
  ctx.fill();

  // Static celebratory confetti ribbon cues in both team colours behind the text
  const ribbons = [
    [rx + 54, ry + 26, rx + 76, ry + 14, TEAMS.home.accent],
    [rx + 96, ry + 70, rx + 118, ry + 54, TEAMS.away.primary],
    [rx + 148, ry + 32, rx + 168, ry + 18, COLORS.gold],
    [rx + rw - 170, ry + 20, rx + rw - 150, ry + 34, TEAMS.home.accent],
    [rx + rw - 122, ry + 58, rx + rw - 100, ry + 72, TEAMS.away.accent],
    [rx + rw - 78, ry + 16, rx + rw - 56, ry + 30, COLORS.gold],
    [rx + 204, ry + 68, rx + 222, ry + 56, TEAMS.home.primary],
  ];
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.78;
  for (let i = 0; i < ribbons.length; i += 1) {
    const [x1, y1, x2, y2, color] = ribbons[i];
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 54px system-ui, -apple-system, sans-serif';
  ctx.fillText('GOAL!', FIELD.centerX, ry + 36);

  const detail = scorer
    ? `#${scorer.number} ${scorer.name} · ${team.name.toUpperCase()} · ${scorer.minute}'`
    : team.name.toUpperCase();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(detail, FIELD.centerX, ry + 72);
  ctx.restore();
}

/**
 * Draw broadcast HUD: top-centre scoreboard, bottom-left stamina strip, and goal banner.
 */
export function drawHud(ctx, state) {
  drawScoreboard(ctx, state);
  if (state.phase === STATE.PLAY || state.phase === STATE.KICKOFF) {
    drawStaminaStrip(ctx, state);
  }
  if (state.phase === STATE.GOAL) {
    drawGoalBanner(ctx, state);
  }
}
