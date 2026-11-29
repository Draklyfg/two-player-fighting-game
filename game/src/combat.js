// The match: moves, the clock, strike resolution and winning.
// A match steps at a fixed rate; each step takes one intent per fighter.
// Intents carry held keys (left, right, guard) and one-shot edges
// (jump, light, heavy, dash), where dash is -1, 0 or 1.

import {
  BODY_HALF,
  BODY_HEIGHT,
  GRAVITY,
  GROUND_Y,
  FENCE_LEFT,
  FENCE_RIGHT,
  WALK_SPEED,
  JUMP_SPEED,
  DASH_SPEED,
  DASH_SECONDS,
  MAX_HEALTH,
  ROSTER,
  makeFighter,
  bodyBox,
  isAirborne,
  canAct,
} from './fighter.js';

export const ROUND_SECONDS = 60;
export const INTRO_SECONDS = 1.6;

/** The two moves. Times are seconds; ranges and speeds are pixels. */
export const MOVES = {
  light: {
    label: 'Snap Punch',
    startup: 0.1,
    active: 0.09,
    recovery: 0.16,
    range: 66,
    damage: 5,
    chip: 1,
    push: 130,
    hitstun: 0.19,
    blockstun: 0.11,
    hitstop: 0.045,
    launch: 0,
  },
  heavy: {
    label: 'Haymaker',
    startup: 0.25,
    active: 0.11,
    recovery: 0.34,
    range: 92,
    damage: 11,
    chip: 2,
    push: 320,
    hitstun: 0.3,
    blockstun: 0.18,
    hitstop: 0.08,
    launch: 180,
  },
};

/** A fresh match on the title screen. */
export function makeMatch(mode) {
  return {
    mode,
    phase: 'title',
    intro: INTRO_SECONDS,
    clock: ROUND_SECONDS,
    hitstop: 0,
    winner: null,
    winReason: null,
    sparks: [],
    fighters: [makeFighter(ROSTER[0], 300, 1), makeFighter(ROSTER[1], 660, -1)],
  };
}

/** Reset a match in place and run its intro. */
export function startMatch(match, mode) {
  match.mode = mode;
  match.phase = 'intro';
  match.intro = INTRO_SECONDS;
  match.clock = ROUND_SECONDS;
  match.hitstop = 0;
  match.winner = null;
  match.winReason = null;
  match.sparks = [];
  match.fighters = [makeFighter(ROSTER[0], 300, 1), makeFighter(ROSTER[1], 660, -1)];
}

/** A blank intent: nothing held, nothing pressed. */
export function blankIntents() {
  const one = () => ({ left: false, right: false, guard: false, jump: false, light: false, heavy: false, dash: 0 });
  return [one(), one()];
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** The point a strike reaches for: chest height on the ground, low in the air. */
export function fistPoint(f) {
  return {
    x: f.x + f.facing * (BODY_HALF + (f.move ? MOVES[f.move].range : 0)),
    y: f.y - (isAirborne(f) ? 24 : 72),
  };
}

function holdEdges(f, it) {
  if (it.jump) f.queued.jump = true;
  if (it.light) f.queued.light = true;
  if (it.heavy) f.queued.heavy = true;
}

function mergeEdges(f, it) {
  const merged = {
    left: it.left,
    right: it.right,
    guard: it.guard,
    jump: it.jump || f.queued.jump,
    light: it.light || f.queued.light,
    heavy: it.heavy || f.queued.heavy,
    dash: it.dash || 0,
  };
  f.queued.jump = false;
  f.queued.light = false;
  f.queued.heavy = false;
  return merged;
}

function ageSparks(match, dt) {
  for (const s of match.sparks) s.life -= dt;
  match.sparks = match.sparks.filter((s) => s.life > 0);
}

function settleToGround(f) {
  f.y = GROUND_Y;
  f.vy = 0;
  f.vx = 0;
}

/** End the round: record the winner (null for a draw) and settle everyone. */
function endRound(match, winnerIndex, reason) {
  match.phase = 'over';
  match.winner = winnerIndex;
  match.winReason = reason;
  if (winnerIndex !== null) match.fighters[winnerIndex].wins += 1;
  for (const f of match.fighters) {
    settleToGround(f);
    f.move = null;
    if (reason === 'ko') {
      if (f.health <= 0) f.state = 'ko';
      else f.state = 'idle';
    } else if (f.state !== 'ko') {
      f.state = 'idle';
    }
  }
}

/** Would this strike connect, judged against the fighters as they stand now? */
function strikeConnects(att, def, move) {
  if (def.state === 'ko') return false;
  const dx = def.x - att.x;
  if (dx * att.facing <= 0) return false;
  const gap = Math.abs(dx) - 2 * BODY_HALF;
  if (gap > move.range) return false;
  const fist = fistPoint(att);
  const box = bodyBox(def);
  return fist.y >= box.top && fist.y <= box.bottom;
}

/** Is the defender's guard up against this attacker? */
function strikeIsBlocked(att, def) {
  return def.state === 'block' && !isAirborne(def) && def.facing * (att.x - def.x) > 0;
}

/** Land one strike: damage, stun, knockback, spark and the freeze. */
function applyStrike(match, att, def, move, blocked) {
  const away = Math.sign(def.x - att.x) || att.facing;
  if (blocked) {
    def.health -= move.chip;
    def.state = 'blockstun';
    def.stun = move.blockstun;
    def.vx = away * move.push * 0.35;
  } else {
    def.health -= move.damage;
    def.state = 'hitstun';
    def.stun = move.hitstun;
    def.vx = away * move.push;
    if (move.launch > 0) def.vy = -move.launch;
    def.flash = 0.12;
  }
  att.struck = true;
  if (move.hitstop > match.hitstop) match.hitstop = move.hitstop;
  const fist = fistPoint(att);
  const box = bodyBox(def);
  match.sparks.push({
    x: clamp(fist.x, box.left, box.right),
    y: clamp(fist.y, box.top, box.bottom),
    life: 0.25,
    max: 0.25,
    blocked,
  });
}

/** One fighter's step: timers, intents, the attack timeline and physics. */
function updateFighter(match, f, foe, it, dt) {
  f.stateTime += dt;
  if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);

  // Stun runs down; when it ends a held guard goes straight back to block.
  if (f.state === 'hitstun' || f.state === 'blockstun') {
    f.stun -= dt;
    f.vx *= Math.max(0, 1 - dt * 6);
    if (Math.abs(f.vx) < 5) f.vx = 0;
    if (f.stun <= 0) {
      f.state = it.guard && !isAirborne(f) ? 'block' : 'idle';
    }
  } else if (f.state === 'attack') {
    f.moveTime += dt;
    const move = MOVES[f.move];
    const total = move.startup + move.active + move.recovery;
    if (f.moveTime >= total) {
      f.move = null;
      f.state = isAirborne(f) ? 'jump' : 'idle';
    }
  } else if (f.state === 'dash') {
    f.dashTime -= dt;
    f.vx = f.dashDir * DASH_SPEED;
    if (f.dashTime <= 0) {
      f.state = isAirborne(f) ? 'jump' : 'idle';
      f.vx = 0;
    }
  }

  // New actions, only from a state that allows them.
  if (canAct(f)) {
    if (it.light || it.heavy) {
      const key = it.light ? 'light' : 'heavy';
      f.state = 'attack';
      f.move = key;
      f.moveTime = 0;
      f.struck = false;
      f.stateTime = 0;
    } else if (it.jump && !isAirborne(f)) {
      f.vy = -JUMP_SPEED;
      f.state = 'jump';
      f.stateTime = 0;
    } else if (it.dash !== 0 && !isAirborne(f)) {
      f.state = 'dash';
      f.dashDir = it.dash;
      f.dashTime = DASH_SECONDS;
      f.stateTime = 0;
    } else if (it.guard && !isAirborne(f)) {
      f.state = 'block';
    } else if (f.state === 'block' && !it.guard) {
      f.state = 'idle';
    } else if (!isAirborne(f)) {
      const dir = (it.right ? 1 : 0) - (it.left ? 1 : 0);
      if (dir !== 0) {
        f.state = 'walk';
        f.vx = dir * WALK_SPEED;
        f.walkPhase += dt * 10;
      } else if (f.state === 'walk') {
        f.state = 'idle';
        f.vx = 0;
      }
    }
    // Air drift while jumping.
    if (isAirborne(f) && f.state === 'jump') {
      const dir = (it.right ? 1 : 0) - (it.left ? 1 : 0);
      if (dir !== 0) f.vx = dir * WALK_SPEED * 0.7;
    }
  }

  if (f.state === 'idle' || f.state === 'block') f.vx = 0;
  if (f.state === 'attack' && !isAirborne(f)) f.vx = 0;

  // Physics.
  if (isAirborne(f) || f.vy < 0) f.vy += GRAVITY * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  if (f.y >= GROUND_Y) {
    f.y = GROUND_Y;
    f.vy = 0;
    if (f.state === 'jump') f.state = 'idle';
  }
  f.x = clamp(f.x, FENCE_LEFT + BODY_HALF, FENCE_RIGHT - BODY_HALF);

  // Face the opponent whenever free to act.
  if (canAct(f)) f.facing = foe.x >= f.x ? 1 : -1;
}

/** Keep grounded bodies from overlapping; a jumper may pass overhead. */
function separateBodies(a, b) {
  if (isAirborne(a) || isAirborne(b)) return;
  const overlap = 2 * BODY_HALF - Math.abs(b.x - a.x);
  if (overlap <= 0) return;
  const push = overlap / 2;
  const dir = b.x >= a.x ? 1 : -1;
  a.x = clamp(a.x - dir * push, FENCE_LEFT + BODY_HALF, FENCE_RIGHT - BODY_HALF);
  b.x = clamp(b.x + dir * push, FENCE_LEFT + BODY_HALF, FENCE_RIGHT - BODY_HALF);
}

/** Advance the match one fixed step. */
export function stepMatch(match, intents, dt) {
  if (match.phase === 'over') {
    ageSparks(match, dt);
    return;
  }
  if (match.phase === 'intro') {
    match.intro -= dt;
    ageSparks(match, dt);
    if (match.intro <= 0) match.phase = 'fight';
    return;
  }
  if (match.phase !== 'fight') return;

  const [a, b] = match.fighters;

  // Hitstop freezes both fighters and the clock; edges wait in the queue.
  if (match.hitstop > 0) {
    holdEdges(a, intents[0]);
    holdEdges(b, intents[1]);
    match.hitstop -= dt;
    ageSparks(match, dt);
    return;
  }
  const ea = mergeEdges(a, intents[0]);
  const eb = mergeEdges(b, intents[1]);

  updateFighter(match, a, b, ea, dt);
  updateFighter(match, b, a, eb, dt);
  separateBodies(a, b);

  // Judge both strikes against the state before either lands, then apply both,
  // so a trade can hurt both fighters and a double knockout is a draw.
  const hits = [];
  for (const [att, def] of [[a, b], [b, a]]) {
    if (att.state !== 'attack' || att.struck || !att.move) continue;
    const move = MOVES[att.move];
    if (att.moveTime < move.startup || att.moveTime >= move.startup + move.active) continue;
    if (strikeConnects(att, def, move)) {
      hits.push({ att, def, move, blocked: strikeIsBlocked(att, def) });
    }
  }
  for (const h of hits) applyStrike(match, h.att, h.def, h.move, h.blocked);

  // Knockouts, then the clock.
  if (a.health <= 0 || b.health <= 0) {
    if (a.health <= 0 && b.health <= 0) endRound(match, null, 'draw');
    else endRound(match, a.health > 0 ? 0 : 1, 'ko');
    return;
  }
  match.clock -= dt;
  if (match.clock <= 0) {
    match.clock = 0;
    if (a.health === b.health) endRound(match, null, 'draw');
    else endRound(match, a.health > b.health ? 0 : 1, 'time');
  }
}
