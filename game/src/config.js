// Gobble Run: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Metres shown per pixel travelled. */
export const METRES_PER_PX = 0.06;

export const TURKEY = {
  x: 280,
  width: 64,
  height: 58,
  duckHeight: 34,
  /** Gravity and jump: a long, floaty jump; a second jump mid-air saves a late one. */
  gravity: 1800,
  jumpSpeed: 950,
  doubleJumpSpeed: 880,
  /** Dash: a short burst, then a cooldown. */
  dashSpeed: 1.65,
  dashTime: 0.35,
  dashCooldown: 3,
  invulnerable: 1.4,
  hideTime: 1.6,
  hideCooldown: 6,
};

export const RUN = {
  startSpeed: 270,
  speedPerMetre: 0.16,
  maxSpeed: 540,
  /** The farmer closes in this fast while the turkey runs. */
  farmerCreep: 1.6,
  farmerStartGap: 230,
  farmerMaxGap: 260,
  stumbleGapLoss: 62,
  cornGapGain: 9,
  hideGapGain: 90,
  dashGapGain: 14,
};

export const LIVES = 3;

/** One heart lost per hit; the farmer grabs the turkey at zero. */
export const STAGES = [
  { name: 'The Farmyard', from: 0, sky: ['#f7b267', '#f4845f'], far: '#c97b4a', ground: '#7a5a34' },
  { name: 'The Barn', from: 400, sky: ['#e07856', '#8a4b6d'], far: '#7c4a3a', ground: '#5f4630' },
  { name: 'The Kitchen', from: 900, sky: ['#d95f43', '#5d2a4a'], far: '#5a3540', ground: '#4a3226' },
  { name: 'The Forest Edge', from: 1400, sky: ['#7fb069', '#2d6a4f'], far: '#2f5d3a', ground: '#3a5a34' },
];

/** How far the turkey must run to escape. */
export const ESCAPE_METRES = 1400;

export const OBSTACLE = {
  fence: { width: 34, height: 74 },
  bale: { width: 96, height: 62 },
  oven: { width: 96, height: 118 },
  /** A thrown knife flies at one of two heights: high (duck) or low (jump). */
  knifeHighY: 96,
  knifeLowY: 22,
  knifeWidth: 46,
  knifeHeight: 16,
  knifeSpeed: 620,
};

export const CORN = {
  size: 26,
  points: 10,
  goldenPoints: 25,
  goldenChance: 0.14,
};

/** Spawn pacing, in pixels of road travelled between spawns; it tightens with distance. */
export const SPAWN = {
  firstGap: 520,
  baseGap: 470,
  minGap: 300,
  tightenPerMetre: 0.11,
  knifeFromMetre: 380,
  ovenFromMetre: 400,
  haystackChance: 0.16,
};

/** How many world objects can exist at once; pools are allocated once. */
export const POOL_SIZE = 96;

export const PALETTE = {
  backdrop: '#1c1410',
  cloud: '#fff3e0',
  hill: '#8a6a44',
  fence: '#6b4423',
  hay: '#e9c46a',
  hayDark: '#c9a227',
  pumpkin: '#e76f1e',
  corn: '#f2c94c',
  cornHusk: '#7fb069',
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c0392b'],
  head: '#e8e0d0',
  beak: '#e8a33c',
  wattle: '#e5534b',
  farmerShirt: '#3a6ea5',
  farmerPants: '#2f4858',
  farmerSkin: '#e8b98a',
  farmerHat: '#7a5a34',
  ovenBody: '#4a4a55',
  ovenDoor: '#2b2b33',
  fire: ['#ffdd55', '#ff9e2c', '#ff5e1f'],
  knife: '#d7dce3',
  knifeHandle: '#7a4a26',
  panel: '#241a12',
  panelEdge: '#e8a33c',
  text: '#fff6e6',
  muted: '#d8c3a5',
  danger: '#ff5e1f',
  heart: '#e5534b',
  heartEmpty: '#5a4030',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-run.best';
