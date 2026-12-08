// Tuning constants, field geometry, team rosters, kits, and match states for Floodlight Five.

export const GAME_TITLE = 'FLOODLIGHT FIVE';
export const STEP = 1 / 60;

export const FIELD = {
  width: 1280,
  height: 720,
  left: 96,
  right: 1184,
  top: 104,
  bottom: 636,
  centerX: 640,
  centerY: 370,
};

export const GOALS = {
  width: 38,
  height: 156,
  top: 292,
  bottom: 448,
  postRadius: 6,
  penaltyWidth: 168,
  penaltyHeight: 316,
  sixYardWidth: 64,
  sixYardHeight: 196,
  penaltySpotOffset: 118,
  centerCircleRadius: 78,
  cornerArcRadius: 20,
};

export const MATCH = {
  halfRealSeconds: 90,
  halfGameMinutes: 45,
  kickoffHoldSeconds: 1.2,
  goalHoldSeconds: 2.5,
  halftimeHoldSeconds: 2.2,
};

export const BALL = {
  radius: 10,
  groundFriction: 0.984,
  airFriction: 0.994,
  gravity: 760,
  bounceRestitution: 0.58,
  boardRestitution: 0.78,
  postRestitution: 0.82,
  passSpeed: 540,
  minShotSpeed: 620,
  maxShotSpeed: 960,
  shotLiftMin: 180,
  shotLiftMax: 330,
  trailLength: 10,
};

export const PLAYER = {
  radius: 18,
  baseSpeed: 205,
  sprintSpeed: 295,
  keeperSpeed: 235,
  staminaMax: 100,
  staminaDrainPerSec: 34,
  staminaRegenPerSec: 20,
  controlRadius: 26,
  kickCooldown: 0.24,
  tackleCooldown: 0.45,
};

export const STATE = {
  TITLE: 'TITLE',
  KICKOFF: 'KICKOFF',
  PLAY: 'PLAY',
  GOAL: 'GOAL',
  HALFTIME: 'HALFTIME',
  FULLTIME: 'FULLTIME',
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Alder United',
    abbr: 'ALD',
    primary: '#183568',
    secondary: '#f5f7fa',
    accent: '#62a8ff',
    keeper: '#e5b222',
    roster: [
      { role: 'GK', number: 1, name: 'WARD', rx: 0.05, ry: 0.50 },
      { role: 'DEF', number: 4, name: 'COLE', rx: 0.24, ry: 0.50 },
      { role: 'MID', number: 7, name: 'SATO', rx: 0.41, ry: 0.24 },
      { role: 'MID', number: 8, name: 'DIAZ', rx: 0.41, ry: 0.76 },
      { role: 'FWD', number: 9, name: 'KERR', rx: 0.48, ry: 0.50 },
    ],
  },
  away: {
    key: 'away',
    name: 'Crimson Rovers',
    abbr: 'CRM',
    primary: '#b81d33',
    secondary: '#f6ecd9',
    accent: '#ff7a8a',
    keeper: '#149e96',
    roster: [
      { role: 'GK', number: 1, name: 'NOVA', rx: 0.95, ry: 0.50 },
      { role: 'DEF', number: 5, name: 'HALE', rx: 0.76, ry: 0.50 },
      { role: 'MID', number: 6, name: 'BORG', rx: 0.59, ry: 0.24 },
      { role: 'MID', number: 10, name: 'CHEN', rx: 0.59, ry: 0.76 },
      { role: 'FWD', number: 11, name: 'VANCE', rx: 0.52, ry: 0.50 },
    ],
  },
};

export const COLORS = {
  bg: '#0c131d',
  standBg: '#16202e',
  turfA: '#26783c',
  turfB: '#2d8645',
  line: 'rgba(255,255,255,0.92)',
  hudBg: 'rgba(11,18,30,0.92)',
  hudBorder: 'rgba(255,255,255,0.22)',
  text: '#f7f9fc',
  gold: '#ffd147',
};
