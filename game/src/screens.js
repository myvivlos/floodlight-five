// Canvas-drawn Title, Kickoff, Half-Time, and Full-Time overlay screens.
import { COLORS, FIELD, GAME_TITLE, STATE, TEAMS } from './config.js';
import { formatClock } from './hud.js';

function drawKeycap(ctx, x, y, keyText, actionText) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, 182, 42, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COLORS.gold;
  ctx.font = '800 16px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(keyText, x + 91, y + 21);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 19px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(actionText, x + 196, y + 21);
  ctx.restore();
}

function drawTitleScreen(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(9, 15, 25, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  const px = 240;
  const py = 114;
  const pw = 800;
  const ph = 492;

  ctx.fillStyle = 'rgba(13, 22, 36, 0.94)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 18);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 64px system-ui, -apple-system, sans-serif';
  ctx.fillText(GAME_TITLE, FIELD.centerX, py + 72);

  // Matchup team pills
  ctx.fillStyle = TEAMS.home.primary;
  ctx.beginPath();
  ctx.roundRect(FIELD.centerX - 280, py + 120, 240, 44, 10);
  ctx.fill();
  ctx.fillStyle = TEAMS.away.primary;
  ctx.beginPath();
  ctx.roundRect(FIELD.centerX + 40, py + 120, 240, 44, 10);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(TEAMS.home.name.toUpperCase(), FIELD.centerX - 160, py + 143);
  ctx.fillText('VS', FIELD.centerX, py + 143);
  ctx.fillText(TEAMS.away.name.toUpperCase(), FIELD.centerX + 160, py + 143);

  // 2x2 control legend
  drawKeycap(ctx, px + 44, py + 198, 'WASD / ARROWS', 'Move Player');
  drawKeycap(ctx, px + 416, py + 198, 'SPACE', 'Pass to Open');
  drawKeycap(ctx, px + 44, py + 258, 'J / CLICK', 'Hold & Shoot');
  drawKeycap(ctx, px + 416, py + 258, 'SHIFT', 'Sprint (Stamina)');

  ctx.fillStyle = 'rgba(247,249,252,0.78)';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('5-A-SIDE · TWO 90s HALVES · SHAPE MOVES & TIME RISING SHOTS', FIELD.centerX, py + 344);

  // Bright gold CTA pill
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.roundRect(FIELD.centerX - 245, py + 388, 490, 64, 14);
  ctx.fill();

  ctx.fillStyle = '#0c131d';
  ctx.font = '900 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('PRESS ENTER TO KICK OFF', FIELD.centerX, py + 421);
  ctx.restore();
}

function drawKickoffPill(ctx, state) {
  ctx.save();
  const team = TEAMS[state.kickoffTeam];
  ctx.fillStyle = 'rgba(11, 18, 30, 0.9)';
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(FIELD.centerX - 160, 122, 320, 52, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(`KICK OFF · ${team.abbr}`, FIELD.centerX, 149);
  ctx.restore();
}

function drawHalftimeScreen(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(9, 15, 25, 0.52)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  ctx.fillStyle = 'rgba(13, 22, 36, 0.94)';
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(340, 195, 600, 310, 16);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 48px system-ui, -apple-system, sans-serif';
  ctx.fillText('HALF TIME', FIELD.centerX, 260);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${TEAMS.home.abbr}  ${state.score.home} - ${state.score.away}  ${TEAMS.away.abbr}`, FIELD.centerX, 344);

  ctx.fillStyle = 'rgba(247,249,252,0.84)';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`CLOCK ${formatClock(state.clockMinutes)} · SECOND HALF STARTING...`, FIELD.centerX, 434);
  ctx.restore();
}

function drawStatColumn(ctx, cx, y, label, valueText) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(247, 249, 252, 0.72)';
  ctx.font = '800 13px system-ui, -apple-system, sans-serif';
  ctx.fillText(label, cx, y);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(valueText, cx, y + 25);

  // Team colour ticks flanking below the stat value
  ctx.fillStyle = TEAMS.home.accent;
  ctx.fillRect(cx - 46, y + 41, 42, 4);
  ctx.fillStyle = TEAMS.away.primary;
  ctx.fillRect(cx + 4, y + 41, 42, 4);
}

function drawFulltimeScreen(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  const px = 250;
  const py = 124;
  const pw = 780;
  const ph = 468;

  ctx.fillStyle = 'rgba(13, 22, 36, 0.95)';
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 18);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 54px system-ui, -apple-system, sans-serif';
  ctx.fillText('FULL TIME', FIELD.centerX, py + 62);

  // Final scoreline
  ctx.fillStyle = TEAMS.home.primary;
  ctx.beginPath();
  ctx.roundRect(px + 54, py + 124, 150, 74, 12);
  ctx.fill();
  ctx.fillStyle = TEAMS.away.primary;
  ctx.beginPath();
  ctx.roundRect(px + pw - 204, py + 124, 150, 74, 12);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(TEAMS.home.abbr, px + 129, py + 162);
  ctx.fillText(TEAMS.away.abbr, px + pw - 129, py + 162);

  ctx.font = '900 58px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, FIELD.centerX, py + 162);

  // Result verdict
  let verdict = 'HONOURS EVEN — MATCH DRAWN';
  if (state.score.home > state.score.away) verdict = `${TEAMS.home.name.toUpperCase()} WIN`;
  else if (state.score.away > state.score.home) verdict = `${TEAMS.away.name.toUpperCase()} WIN`;

  ctx.fillStyle = COLORS.gold;
  ctx.font = '800 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(verdict, FIELD.centerX, py + 236);

  // Three labelled stat columns
  const homeAction = state.stats.homePasses + state.stats.homeShots * 3;
  const awayAction = state.stats.awayPasses + state.stats.awayShots * 3;
  const totalAction = homeAction + awayAction;
  const homePoss = totalAction > 0 ? Math.round((homeAction / totalAction) * 100) : 50;
  const awayPoss = 100 - homePoss;

  drawStatColumn(ctx, px + 148, py + 286, 'SHOTS', `${state.stats.homeShots} - ${state.stats.awayShots}`);
  drawStatColumn(ctx, FIELD.centerX, py + 286, 'PASSES', `${state.stats.homePasses} - ${state.stats.awayPasses}`);
  drawStatColumn(ctx, px + pw - 148, py + 286, 'POSSESSION', `${homePoss}% - ${awayPoss}%`);

  // Restart CTA
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.roundRect(FIELD.centerX - 220, py + 374, 440, 62, 14);
  ctx.fill();
  ctx.fillStyle = '#0c131d';
  ctx.font = '900 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('PRESS R TO RESTART', FIELD.centerX, py + 406);
  ctx.restore();
}

/**
 * Draw the active overlay screen for TITLE, KICKOFF, HALFTIME, or FULLTIME.
 */
export function drawOverlayScreen(ctx, state) {
  if (state.phase === STATE.TITLE) drawTitleScreen(ctx);
  else if (state.phase === STATE.KICKOFF) drawKickoffPill(ctx, state);
  else if (state.phase === STATE.HALFTIME) drawHalftimeScreen(ctx, state);
  else if (state.phase === STATE.FULLTIME) drawFulltimeScreen(ctx, state);
}
