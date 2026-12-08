// Mown-stripe pitch, full white markings, perspective goals & nets, and reactive crowd bands.
import { COLORS, FIELD, GOALS, TEAMS } from './config.js';
import { createRandom } from './random.js';

/**
 * Pre-generate deterministic crowd rows along the top and bottom stadium stands.
 */
export function createPitchAssets() {
  const rng = createRandom(101);
  const spectators = [];
  const homeColors = [TEAMS.home.primary, TEAMS.home.secondary, TEAMS.home.accent];
  const awayColors = [TEAMS.away.primary, TEAMS.away.secondary, TEAMS.away.accent];
  const neutralColors = ['#8c9bb0', '#d9e0ea', '#4a5d75'];

  const bands = [
    { yRows: [30, 52, 74] },
    { yRows: [656, 678, 700] },
  ];

  for (let b = 0; b < bands.length; b += 1) {
    const rows = bands[b].yRows;
    for (let r = 0; r < rows.length; r += 1) {
      const y = rows[r];
      for (let x = 76; x <= FIELD.width - 76; x += 22) {
        const bias = x < FIELD.centerX ? 0.65 : 0.35;
        let shirt = neutralColors[rng.int(0, neutralColors.length - 1)];
        if (rng.chance(0.76)) {
          shirt = rng.chance(bias)
            ? homeColors[rng.int(0, homeColors.length - 1)]
            : awayColors[rng.int(0, awayColors.length - 1)];
        }
        spectators.push({
          x: x + rng.range(-4, 4),
          y,
          shirt,
          phase: rng.range(0, Math.PI * 2),
          hasScarf: rng.chance(0.28),
        });
      }
    }
  }

  return { spectators };
}

/**
 * Draw the stadium stands, reactive crowd, mown grass stripes, and all crisp pitch markings.
 */
export function drawPitchAndCrowd(ctx, assets, state) {
  // Stadium apron
  ctx.fillStyle = COLORS.standBg;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // Subtle floodlight glow corners
  const glow = 0.08 + state.crowdExcitement * 0.14;
  ctx.fillStyle = `rgba(255, 240, 190, ${glow.toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(48, 48, 120, 0, Math.PI * 2);
  ctx.arc(FIELD.width - 48, 48, 120, 0, Math.PI * 2);
  ctx.fill();

  // Crowd stands
  const surging = state.crowdExcitement > 0.35;
  if (surging) {
    const bandAlpha = Math.min(0.32, (state.crowdExcitement - 0.2) * 0.38);
    ctx.fillStyle = `rgba(255, 209, 71, ${bandAlpha.toFixed(3)})`;
    ctx.fillRect(FIELD.left - 24, FIELD.top - 22, FIELD.right - FIELD.left + 48, 10);
    ctx.fillRect(FIELD.left - 24, FIELD.bottom + 12, FIELD.right - FIELD.left + 48, 10);
  }

  const t = state.realTime * (3.2 + state.crowdExcitement * 9.5);
  const jumpAmp = 1.2 + state.crowdExcitement * 8.5 + (surging ? 4 : 0);
  for (let i = 0; i < assets.spectators.length; i += 1) {
    const s = assets.spectators[i];
    const hop = Math.abs(Math.sin(t + s.phase)) * jumpAmp;
    const sy = s.y - hop;

    if (surging) {
      ctx.strokeStyle = s.shirt;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(s.x - 4, sy - 2);
      ctx.lineTo(s.x - 8, sy - 14 - hop * 0.35);
      ctx.moveTo(s.x + 4, sy - 2);
      ctx.lineTo(s.x + 8, sy - 14 - hop * 0.35);
      ctx.stroke();
    }

    ctx.fillStyle = s.shirt;
    ctx.beginPath();
    ctx.arc(s.x, sy, 6.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e7c1a0';
    ctx.beginPath();
    ctx.arc(s.x, sy - 6.5, 3.6, 0, Math.PI * 2);
    ctx.fill();

    if (s.hasScarf && surging) {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(s.x - 6, sy - 12 - hop * 0.3);
      ctx.lineTo(s.x + 6, sy - 17 - hop * 0.45);
      ctx.stroke();
    }
  }

  // Pitch border apron
  const pitchW = FIELD.right - FIELD.left;
  const pitchH = FIELD.bottom - FIELD.top;
  ctx.fillStyle = '#1e5f30';
  ctx.fillRect(FIELD.left - 24, FIELD.top - 14, pitchW + 48, pitchH + 28);

  // Alternating mown grass stripes (10 stripes)
  const stripeCount = 10;
  const stripeW = pitchW / stripeCount;
  for (let i = 0; i < stripeCount; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.turfA : COLORS.turfB;
    ctx.fillRect(FIELD.left + i * stripeW, FIELD.top, stripeW + 0.5, pitchH);
  }

  // Crisp white pitch markings
  ctx.strokeStyle = COLORS.line;
  ctx.fillStyle = COLORS.line;
  ctx.lineWidth = 3;

  // Outer touchlines and goal lines
  ctx.strokeRect(FIELD.left, FIELD.top, pitchW, pitchH);

  // Halfway line + centre circle + spot
  ctx.beginPath();
  ctx.moveTo(FIELD.centerX, FIELD.top);
  ctx.lineTo(FIELD.centerX, FIELD.bottom);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(FIELD.centerX, FIELD.centerY, GOALS.centerCircleRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(FIELD.centerX, FIELD.centerY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Left and right penalty areas, six-yard boxes, penalty spots, and arcs
  const penTop = FIELD.centerY - GOALS.penaltyHeight / 2;
  const sixTop = FIELD.centerY - GOALS.sixYardHeight / 2;

  ctx.strokeRect(FIELD.left, penTop, GOALS.penaltyWidth, GOALS.penaltyHeight);
  ctx.strokeRect(FIELD.left, sixTop, GOALS.sixYardWidth, GOALS.sixYardHeight);
  ctx.beginPath();
  ctx.arc(FIELD.left + GOALS.penaltySpotOffset, FIELD.centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(FIELD.left + GOALS.penaltySpotOffset, FIELD.centerY, 64, -0.68, 0.68);
  ctx.stroke();

  ctx.strokeRect(FIELD.right - GOALS.penaltyWidth, penTop, GOALS.penaltyWidth, GOALS.penaltyHeight);
  ctx.strokeRect(FIELD.right - GOALS.sixYardWidth, sixTop, GOALS.sixYardWidth, GOALS.sixYardHeight);
  ctx.beginPath();
  ctx.arc(FIELD.right - GOALS.penaltySpotOffset, FIELD.centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(FIELD.right - GOALS.penaltySpotOffset, FIELD.centerY, 64, Math.PI - 0.68, Math.PI + 0.68);
  ctx.stroke();

  // Four corner arcs
  const cr = GOALS.cornerArcRadius;
  const corners = [
    [FIELD.left, FIELD.top, 0, Math.PI / 2],
    [FIELD.right, FIELD.top, Math.PI / 2, Math.PI],
    [FIELD.right, FIELD.bottom, Math.PI, Math.PI * 1.5],
    [FIELD.left, FIELD.bottom, Math.PI * 1.5, Math.PI * 2],
  ];
  for (let i = 0; i < corners.length; i += 1) {
    const [cx, cy, a0, a1] = corners[i];
    ctx.beginPath();
    ctx.arc(cx, cy, cr, a0, a1);
    ctx.stroke();
  }
}

function drawSingleGoal(ctx, side) {
  const isLeft = side === 'left';
  const xLine = isLeft ? FIELD.left : FIELD.right;
  const xBack = isLeft ? FIELD.left - GOALS.width : FIELD.right + GOALS.width;
  const slant = isLeft ? -8 : 8;

  ctx.save();
  // Net ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.moveTo(xLine, GOALS.top);
  ctx.lineTo(xBack + slant, GOALS.top + 8);
  ctx.lineTo(xBack + slant, GOALS.bottom + 8);
  ctx.lineTo(xLine, GOALS.bottom);
  ctx.closePath();
  ctx.fill();

  // Translucent net roof + mesh lines
  ctx.fillStyle = 'rgba(235, 245, 255, 0.14)';
  ctx.fillRect(Math.min(xLine, xBack), GOALS.top, GOALS.width, GOALS.height);

  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let y = GOALS.top; y <= GOALS.bottom; y += 13) {
    ctx.moveTo(xLine, y);
    ctx.lineTo(xBack, y);
  }
  const stepX = isLeft ? -10 : 10;
  for (let x = xLine; isLeft ? x >= xBack : x <= xBack; x += stepX) {
    ctx.moveTo(x, GOALS.top);
    ctx.lineTo(x, GOALS.bottom);
  }
  ctx.stroke();

  // Perspective frame & crossbar
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(xLine, GOALS.top);
  ctx.lineTo(xBack, GOALS.top + 4);
  ctx.lineTo(xBack, GOALS.bottom - 4);
  ctx.lineTo(xLine, GOALS.bottom);
  ctx.stroke();

  // Goal posts
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0c131d';
  ctx.lineWidth = 1.8;
  for (const py of [GOALS.top, GOALS.bottom]) {
    ctx.beginPath();
    ctx.arc(xLine, py, GOALS.postRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw both left and right perspective goals with nets and posts. */
export function drawGoals(ctx) {
  drawSingleGoal(ctx, 'left');
  drawSingleGoal(ctx, 'right');
}
