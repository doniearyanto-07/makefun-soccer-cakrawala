// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const W = 1280;
export const H = 720;

/** The pitch rectangle, centred on the canvas. */
export const PITCH = { x: 100, y: 84, w: 1080, h: 552 };
export const CX = PITCH.x + PITCH.w / 2;
export const CY = PITCH.y + PITCH.h / 2;

/** Goal mouth: half-height 65 (130 tall), net 26 deep, crossbar at height 56. */
export const GOAL = { half: 65, depth: 26, bar: 56 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A 90-minute match lasts 120 real seconds: 0.75 match-minutes per second. */
export const MATCH_MINUTES = 90;
export const CLOCK_RATE = MATCH_MINUTES / 120;

export const PLAYER_R = 13;
export const BALL_R = 7;

export const TEAMS = {
  home: { key: 'home', name: 'CAKRAWALA', short: 'CAK', color: '#e5484d', dark: '#8f1f24', kit: '#ffffff', attack: 1 },
  away: { key: 'away', name: 'SAMUDRA', short: 'SAM', color: '#2f6fed', dark: '#173f8f', kit: '#ffffff', attack: -1 },
};

/** The x of the goal line the team attacks. */
export function attackGoalX(team) {
  return team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}
/** The x of the goal line the team defends. */
export function ownGoalX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

/** Kickoff formation spots, home attacking right; away mirrors across CX. */
export const FORMATION = [
  { role: 'GK', x: 150, y: 360 },
  { role: 'DF', x: 330, y: 250 },
  { role: 'DF', x: 330, y: 470 },
  { role: 'MF', x: 540, y: 360 },
  { role: 'FW', x: 720, y: 360 },
];

export const PLAYER = {
  walk: 215,
  sprint: 305,
  accel: 1500,
  staminaDrain: 0.38,
  staminaRegen: 0.20,
  staminaRegenIdle: 0.32,
};

export const BALL = {
  friction: 1.15,
  shotMin: 380,
  shotMax: 820,
  passSpeed: 520,
  keeperClear: 560,
  gravity: 520,
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const PALETTE = {
  backdrop: '#0d1a12',
  stand: '#12241a',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.92)',
  net: 'rgba(255,255,255,0.55)',
  ball: '#f5f5f0',
  shadow: 'rgba(0,0,0,0.35)',
  active: '#ffd60a',
  text: '#f2f5f0',
  muted: '#9fb3a4',
  panel: 'rgba(8,20,13,0.82)',
  banner: '#ffd60a',
};
