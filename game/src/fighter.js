// One duelist: shape, roster and the small state questions the match asks.
// Everything is in world pixels; y is the fighter's feet, x is their centre.

export const VIEW_W = 960;
export const VIEW_H = 540;
export const GROUND_Y = 472;
export const FENCE_LEFT = 46;
export const FENCE_RIGHT = 914;
export const GRAVITY = 2400;
export const WALK_SPEED = 235;
export const JUMP_SPEED = 860;
export const DASH_SPEED = 640;
export const DASH_SECONDS = 0.16;
export const BODY_HALF = 21;
export const BODY_HEIGHT = 104;
export const MAX_HEALTH = 100;

export const ROSTER = [
  {
    name: 'BRAM',
    tag: 'the Yard Brawler',
    body: '#c8502e',
    trim: '#f2c14e',
    skin: '#e8b08a',
    pants: '#5d2a1e',
    build: 'stocky',
  },
  {
    name: 'VESK',
    tag: 'the Fence Dancer',
    body: '#1f8a80',
    trim: '#f4f1e6',
    skin: '#c98d64',
    pants: '#173f3a',
    build: 'tall',
  },
];

/** A fresh fighter standing on the ground, facing the given way. */
export function makeFighter(entry, x, facing) {
  return {
    entry,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    health: MAX_HEALTH,
    ghost: MAX_HEALTH,
    state: 'idle',
    stateTime: 0,
    move: null,
    moveTime: 0,
    struck: false,
    stun: 0,
    flash: 0,
    wins: 0,
    walkPhase: 0,
    dashTime: 0,
    dashDir: 0,
    // Edges that arrived while the action was frozen; the match fires them
    // on the first step that is not frozen.
    queued: { jump: false, light: false, heavy: false },
  };
}

/** The fighter's body in world coordinates. */
export function bodyBox(f) {
  return {
    left: f.x - BODY_HALF,
    right: f.x + BODY_HALF,
    top: f.y - BODY_HEIGHT,
    bottom: f.y,
  };
}

/** True while the fighter's feet have left the ground. */
export function isAirborne(f) {
  return f.y < GROUND_Y - 0.001;
}

/** States in which the fighter may take a new action. */
export function canAct(f) {
  return f.state === 'idle' || f.state === 'walk' || f.state === 'jump' || f.state === 'block';
}

/** True while the fighter is holding a guard. */
export function isBlocking(f) {
  return f.state === 'block';
}

/** States that lock the fighter out of new actions. */
export function isBusy(f) {
  return f.state === 'attack' || f.state === 'dash' || f.state === 'hitstun' || f.state === 'blockstun' || f.state === 'ko';
}
