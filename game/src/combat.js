// The match itself: the clock, the two fighters, and every rule for moving, striking,
// blocking and winning. Pure logic with no DOM and no drawing (arena.js draws what this
// module decides), so a headless test can step a whole match and check the outcomes.

import { createFighter, fighterBodyBox, fighterCanAct, fighterIsBlocking, ROSTER } from './fighter.js';

// The yard the duel happens in. Fighters keep their feet on GROUND_Y and their bodies
// between the two fences.
export const ARENA = {
  width: 960,
  height: 540,
  groundY: 472,
  fenceLeft: 46,
  fenceRight: 914,
};

const GRAVITY = 2400; // px per second squared
const WALK_SPEED = 235; // px per second
const JUMP_VELOCITY = 860; // px per second, upward
const DASH_SPEED = 640; // px per second during a dash
const DASH_SECONDS = 0.16; // a dash is a short committed burst, not a faster walk
const BODY_PUSH = 2 * 21; // fighters may not overlap: two half-widths

// The move list. The two strikes are the whole game in miniature: the snap punch is
// short, fast and safe; the haymaker reaches much further and hits twice as hard but
// leaves the striker open for a long recovery. Blocking turns a strike into chip damage.
// Either strike can be thrown in the air with the same startup, reach and damage, so a
// jump-in is a real approach: it closes distance and threatens, and it can be guarded
// like any other strike.
export const MOVES = {
  light: {
    id: 'light',
    label: 'Snap Punch',
    startup: 0.1, // seconds before the strike can land
    active: 0.09, // seconds the strike can land in
    recovery: 0.16, // seconds the striker is stuck afterwards
    range: 66, // px the fist reaches past the striker's body edge
    damage: 5,
    chipDamage: 1,
    knockback: 130,
    hitstun: 0.19,
    blockstun: 0.11,
    hitstop: 0.045, // the frozen beat when a strike connects
  },
  heavy: {
    id: 'heavy',
    label: 'Haymaker',
    startup: 0.25,
    active: 0.11,
    recovery: 0.34,
    range: 92,
    damage: 11,
    chipDamage: 2,
    knockback: 320,
    hitstun: 0.3,
    blockstun: 0.18,
    hitstop: 0.08,
  },
};

export const ROUND_SECONDS = 60;
const INTRO_SECONDS = 1.6;

// A fresh match: two fighters at their marks, the clock full, phase 'intro' counting
// down to the fight. phase is one of: intro, fight, over. When phase is 'over', winner
// is the winning fighter (or null for a draw) and winReason is 'KO' or 'TIME'.
export function createMatch() {
  const left = createFighter(ROSTER[0], 300, 1);
  const right = createFighter(ROSTER[1], 660, -1);
  left.y = ARENA.groundY;
  right.y = ARENA.groundY;
  return {
    fighters: [left, right],
    phase: 'intro',
    phaseTime: 0,
    timer: ROUND_SECONDS,
    hitstop: 0,
    sparks: [], // hit sparks for arena.js to draw: {x, y, age, life, blocked}
    winner: null,
    winReason: null,
  };
}

// Restart the round with the same two duelists (rematch): health, places and clock reset,
// the win tally each fighter carries stays.
export function resetRound(match) {
  const wins = match.fighters.map((f) => f.wins);
  const fresh = createMatch();
  match.fighters = fresh.fighters;
  match.fighters.forEach((f, i) => {
    f.wins = wins[i];
  });
  match.phase = 'intro';
  match.phaseTime = 0;
  match.timer = ROUND_SECONDS;
  match.hitstop = 0;
  match.sparks = [];
  match.winner = null;
  match.winReason = null;
}

// One intent per fighter per step, from a keyboard (input.js) or the practice brain
// (ai.js): { move: -1|0|1, dashPressed: -1|0|1, jumpPressed, blockHeld,
// lightPressed, heavyPressed }. dashPressed is a double-tapped direction.
export const IDLE_INTENT = { move: 0, dashPressed: 0, jumpPressed: false, blockHeld: false, lightPressed: false, heavyPressed: false };

// Advance the whole match by dt seconds.
export function stepMatch(match, intents, dt) {
  ageSparks(match, dt);
  if (match.phase === 'intro') {
    match.phaseTime += dt;
    if (match.phaseTime >= INTRO_SECONDS) {
      match.phase = 'fight';
      match.phaseTime = 0;
    }
    return;
  }
  if (match.phase !== 'fight') return;

  // Hitstop: a strike that connected freezes both fighters for a beat. The sparks
  // keep ageing through it, and the round clock pauses with the fighters, so a
  // landed strike never eats round time.
  if (match.hitstop > 0) {
    match.hitstop -= dt;
    return;
  }

  match.timer -= dt;
  if (match.timer <= 0) {
    match.timer = 0;
    endRoundOnTime(match);
    return;
  }

  const [a, b] = match.fighters;
  stepFighter(match, a, b, intents[0], dt);
  stepFighter(match, b, a, intents[1], dt);
  separateFighters(a, b);
  // Both strikes are judged against the state before either lands, then both
  // apply: when two active strikes overlap, the round trades instead of the
  // first fighter checked winning every exchange by sequencing.
  const hitAB = strikeHit(a, b);
  const hitBA = strikeHit(b, a);
  if (hitAB) {
    a.attackHasHit = true;
    applyStrike(match, a, b, hitAB.move, hitAB.hitX, hitAB.hitY);
  }
  if (hitBA) {
    b.attackHasHit = true;
    applyStrike(match, b, a, hitBA.move, hitBA.hitX, hitBA.hitY);
  }
}

// One fighter's half of a step: timers, its intent, gravity and the fences.
function stepFighter(match, self, foe, intent, dt) {
  self.stateTime += dt;
  if (self.flashTime > 0) self.flashTime -= dt;

  if (self.state === 'ko') return;

  if (self.state === 'hitstun' || self.state === 'blockstun') {
    if (self.stateTime >= self.stunDuration) {
      // A guard held through the stun comes straight back up: without this the
      // fighter drops to idle for a frame first, and a strike landing on that
      // frame slips past a guard the player never let go of. That holds for
      // hitstun as well as blockstun: on the first frame after either stun, a
      // held guard is already up.
      if ((self.state === 'blockstun' || self.state === 'hitstun') && intent.blockHeld && self.grounded) {
        self.state = 'block';
      } else {
        self.state = self.grounded ? 'idle' : 'jump';
      }
      self.stateTime = 0;
    }
  } else if (self.state === 'dash') {
    // A dash is committed: it runs its burst out, then hands control back.
    if (self.stateTime >= DASH_SECONDS) {
      self.state = 'idle';
      self.stateTime = 0;
      self.vx = 0;
    }
  } else if (self.state === 'attack') {
    const move = self.attack;
    if (self.stateTime >= move.startup + move.active + move.recovery) {
      self.state = self.grounded ? 'idle' : 'jump';
      self.attack = null;
      self.stateTime = 0;
    }
  } else if (self.state === 'block') {
    // Holding the guard: rooted until the key is released or a strike pushes it
    // into blockstun. The guard never turns: it covers the side it was raised on.
    self.vx = 0;
    if (!intent.blockHeld) {
      self.state = 'idle';
      self.stateTime = 0;
    }
  } else if (fighterCanAct(self)) {
    // Face the opponent whenever free to act; a fighter never moonwalks into a strike.
    self.facing = foe.x >= self.x ? 1 : -1;
    // Either strike works on the ground and in the air; a dash or a guard needs feet
    // on the planks.
    if (intent.lightPressed) startAttack(self, MOVES.light);
    else if (intent.heavyPressed) startAttack(self, MOVES.heavy);
    else if (intent.dashPressed !== 0 && self.grounded) {
      self.state = 'dash';
      self.stateTime = 0;
      self.vx = intent.dashPressed * DASH_SPEED;
    } else if (intent.blockHeld && self.grounded) {
      self.state = 'block';
      self.vx = 0;
    }
    if (self.state !== 'block' && self.state !== 'attack' && self.state !== 'dash') {
      if (intent.jumpPressed && self.grounded) {
        self.vy = -JUMP_VELOCITY;
        self.grounded = false;
        self.state = 'jump';
        self.stateTime = 0;
      }
      self.vx = intent.move * WALK_SPEED;
      if (self.grounded) self.state = intent.move !== 0 ? 'walk' : 'idle';
    }
  }

  // Gravity and ground.
  if (!self.grounded) {
    self.vy += GRAVITY * dt;
    self.y += self.vy * dt;
    if (self.y >= ARENA.groundY) {
      self.y = ARENA.groundY;
      self.vy = 0;
      self.grounded = true;
      if (self.state === 'jump') {
        self.state = 'idle';
        self.stateTime = 0;
      }
    }
  }

  // Horizontal motion (walk, dash, knockback drift, stun slide) and the fences.
  self.x += self.vx * dt;
  if (self.grounded && (self.state === 'hitstun' || self.state === 'blockstun')) {
    self.vx *= Math.pow(0.0001, dt); // knockback slide decays fast
    if (Math.abs(self.vx) < 4) self.vx = 0;
  }
  if (self.x < ARENA.fenceLeft) self.x = ARENA.fenceLeft;
  if (self.x > ARENA.fenceRight) self.x = ARENA.fenceRight;
}

function startAttack(self, move) {
  self.state = 'attack';
  self.stateTime = 0;
  self.attack = move;
  self.attackHasHit = false;
  self.vx = 0;
}

// The two bodies may not share ground: push each half the overlap toward its own side.
function separateFighters(a, b) {
  const overlap = BODY_PUSH - Math.abs(b.x - a.x);
  if (overlap <= 0) return;
  if (a.y < ARENA.groundY - 40 || b.y < ARENA.groundY - 40) return; // one is jumping over
  const dir = b.x >= a.x ? 1 : -1;
  a.x -= (dir * overlap) / 2;
  b.x += (dir * overlap) / 2;
  a.x = Math.min(Math.max(a.x, ARENA.fenceLeft), ARENA.fenceRight);
  b.x = Math.min(Math.max(b.x, ARENA.fenceLeft), ARENA.fenceRight);
}

// Does the striker's fist land on the defender right now? Judges only: it changes
// nothing, so stepMatch can judge both directions before applying either (a trade
// lands both ways instead of the first check winning).
function strikeHit(striker, defender) {
  if (striker.state !== 'attack' || striker.attackHasHit) return null;
  const move = striker.attack;
  const t = striker.stateTime;
  if (t < move.startup || t > move.startup + move.active) return null;

  // The fist's reach: from the striker's front edge toward its facing, move.range long.
  const fistFront = striker.facing > 0
    ? striker.x + 21 + move.range
    : striker.x - 21 - move.range;
  const fistBack = striker.x + striker.facing * 10;
  const fistLeft = Math.min(fistBack, fistFront);
  const fistRight = Math.max(fistBack, fistFront);
  const fistY = striker.grounded
    ? striker.y - 72 // strikes are thrown at chest height
    // An air strike angles down at the defender's legs: a jump-in pressed on the
    // way down lands before the striker touches the planks, instead of sailing
    // over the defender's head during the strike's startup.
    : striker.y - 24;
  const box = fighterBodyBox(defender);
  if (fistRight < box.left || fistLeft > box.right) return null;
  if (fistY < box.top || fistY > box.bottom) return null;

  // The spark bursts where the fist meets the body, not at the move's maximum
  // reach: on a close hit the far end of the fist is past the defender.
  const contactX = Math.min(Math.max(fistFront, box.left), box.right);
  return { move, hitX: contactX, hitY: fistY };
}

// A strike connects: a guard turns it into chip damage and a short blockstun, a clean
// hit takes full damage, knocks the defender back and flashes it white. Either way the
// match freezes for the move's hitstop and a spark bursts where the fist landed.
function applyStrike(match, striker, defender, move, hitX, hitY) {
  const guarded = fighterIsBlocking(defender) && (striker.x - defender.x) * defender.facing > 0;
  match.sparks.push({ x: hitX, y: hitY, age: 0, life: 0.22, blocked: guarded });
  match.hitstop = move.hitstop;
  if (guarded) {
    defender.health = Math.max(0, defender.health - move.chipDamage);
    defender.state = 'blockstun';
    defender.stateTime = 0;
    defender.stunDuration = move.blockstun;
    defender.vx = striker.facing * move.knockback * 0.35;
  } else {
    defender.health = Math.max(0, defender.health - move.damage);
    defender.state = 'hitstun';
    defender.stateTime = 0;
    defender.stunDuration = move.hitstun;
    defender.flashTime = 0.12;
    defender.vx = striker.facing * move.knockback;
    if (move.id === 'heavy') {
      defender.vy = -180; // a haymaker lifts the defender off its feet a little
      defender.grounded = false;
    }
  }
  if (defender.health <= 0) endRoundOnKO(match, striker, defender);
}

function endRoundOnKO(match, winner, loser) {
  loser.state = 'ko';
  loser.stateTime = 0;
  loser.vx = 0;
  // A haymaker can lift the loser off its feet; the fall ends on the planks,
  // not floating where the last hit caught it.
  loser.vy = 0;
  loser.y = ARENA.groundY;
  loser.grounded = true;
  if (match.phase === 'over') {
    // A trade that kills both ways: the second fall turns the round into a
    // draw, and the win the first fall just recorded comes back off.
    match.winner.wins -= 1;
    match.winner = null;
    return;
  }
  winner.wins += 1;
  match.phase = 'over';
  match.phaseTime = 0;
  match.winner = winner;
  match.winReason = 'KO';
  settleFighters(match);
}

// The round is over and stepping stops: nobody hangs mid-air behind the banner,
// the winner included. A KO'd loser stays down where endRoundOnKO put it.
function settleFighters(match) {
  for (const f of match.fighters) {
    if (f.state === 'ko') continue;
    f.y = ARENA.groundY;
    f.vy = 0;
    f.vx = 0;
    f.grounded = true;
  }
}

function endRoundOnTime(match) {
  const [a, b] = match.fighters;
  match.phase = 'over';
  match.phaseTime = 0;
  match.winReason = 'TIME';
  if (a.health === b.health) {
    match.winner = null; // a dead-even round is a draw
  } else {
    match.winner = a.health > b.health ? a : b;
    match.winner.wins += 1;
  }
  settleFighters(match);
}

function ageSparks(match, dt) {
  for (const spark of match.sparks) spark.age += dt;
  match.sparks = match.sparks.filter((s) => s.age < s.life);
}
