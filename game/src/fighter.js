// A fighter in Duel Yard: where it stands, how it moves, and what state its body is in.
// This module holds no rendering and no rules for landing hits (combat.js owns those);
// it only describes a fighter and the box its body occupies, so the match logic and the
// headless tests can both use it.

// Body size in arena pixels. Both fighters share the same frame; their silhouettes
// differ in the drawing, not in the hitbox, so a match-up stays fair.
export const FIGHTER_HALF_WIDTH = 21;
export const FIGHTER_HEIGHT = 104;
export const MAX_HEALTH = 100;

// The two duelists. Names, colours and builds are original to this game.
export const ROSTER = [
  {
    name: 'BRAM',
    epithet: 'the Yard Brawler',
    body: '#c8502e',
    trim: '#f2c14e',
    skin: '#e8b08a',
    build: 'stocky',
  },
  {
    name: 'VESK',
    epithet: 'the Fence Dancer',
    body: '#1f8a80',
    trim: '#f4f1e6',
    skin: '#c98d64',
    build: 'tall',
  },
];

// One fighter's live state. x is the centre of the body, y is the feet (the ground line
// when standing). state is one of: idle, walk, jump, dash, attack, block, blockstun,
// hitstun, ko.
// attack is the move in flight (a MOVE from combat.js) while state is 'attack', else null.
// A jump is an attacking state too: either strike can be thrown in the air, and an air
// strike that runs out while the fighter is still up leaves it in 'jump', not on the ground.
export function createFighter(rosterEntry, x, facing) {
  return {
    name: rosterEntry.name,
    epithet: rosterEntry.epithet,
    palette: rosterEntry,
    x,
    y: 0,
    vx: 0,
    vy: 0,
    facing, // 1 faces right, -1 faces left
    grounded: true,
    health: MAX_HEALTH,
    maxHealth: MAX_HEALTH,
    state: 'idle',
    stateTime: 0, // seconds spent in the current state
    attack: null,
    attackHasHit: false,
    flashTime: 0, // seconds left of the white hit flash
    wins: 0,
  };
}

// The body's box in arena coordinates, used for strike overlap and for keeping the two
// fighters from standing inside each other.
export function fighterBodyBox(fighter) {
  return {
    left: fighter.x - FIGHTER_HALF_WIDTH,
    right: fighter.x + FIGHTER_HALF_WIDTH,
    top: fighter.y - FIGHTER_HEIGHT,
    bottom: fighter.y,
  };
}

// Is this fighter free to act on an intent (move, jump, block, start an attack)?
// Idle, walking and jumping all count: a fighter in the air can still throw a strike.
export function fighterCanAct(fighter) {
  return fighter.state === 'idle' || fighter.state === 'walk' || fighter.state === 'jump';
}

// Is this fighter holding a guard that can turn a strike into chip damage?
// A guard only counts on the ground, facing the striker (checked by the caller).
// Blockstun counts too: a second strike landing while the guard is still reeling
// is guarded as well, it just adds more blockstun.
export function fighterIsBlocking(fighter) {
  return (fighter.state === 'block' || fighter.state === 'blockstun') && fighter.grounded;
}
