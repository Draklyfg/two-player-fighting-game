// The practice brain: a deliberately beatable opponent for mode 1.
// It decides every little while, walks in, strikes in range, guards most
// visible incoming attacks, and never dashes. Its jump and strike presses
// are edges it keeps hold of until a step that is not frozen can take them.

import { BODY_HALF } from './fighter.js';

const DECIDE_SECONDS = 0.12;

export function createBrain() {
  return {
    timer: 0,
    plan: { move: 0, guard: false },
    pending: { jump: false, light: false, heavy: false },
  };
}

function decide(brain, match, me) {
  const self = match.fighters[me];
  const foe = match.fighters[1 - me];
  const plan = brain.plan;
  plan.move = 0;
  plan.guard = false;
  const dx = foe.x - self.x;
  const gap = Math.abs(dx) - 2 * BODY_HALF;

  // A strike on its way in gets guarded three times in four.
  if (foe.state === 'attack' && Math.abs(dx) < 220 && Math.random() < 0.75) {
    plan.guard = true;
    return;
  }
  // Keep the guard up through blockstun while the strike is still coming.
  if (self.state === 'blockstun' && foe.state === 'attack') {
    plan.guard = true;
    return;
  }

  if (gap <= 60) {
    // In reach: strike. A busy opponent earns the heavy one more often.
    const foeBusy = foe.state === 'hitstun' || foe.state === 'blockstun' || foe.state === 'attack';
    if (foeBusy && Math.random() < 0.4) brain.pending.heavy = true;
    else if (Math.random() < 0.75) brain.pending.light = true;
    else brain.pending.heavy = true;
  } else {
    plan.move = dx > 0 ? 1 : -1;
    if (Math.random() < 0.08) brain.pending.jump = true;
  }
}

/**
 * One step of brain output: held keys plus any edges it is offering.
 * While the action is frozen the edges stay pending instead of being spent.
 */
export function brainStep(brain, match, me, dt, frozen) {
  brain.timer -= dt;
  if (brain.timer <= 0) {
    brain.timer = DECIDE_SECONDS;
    decide(brain, match, me);
  }
  const out = {
    left: brain.plan.move < 0,
    right: brain.plan.move > 0,
    guard: brain.plan.guard,
    jump: false,
    light: false,
    heavy: false,
    dash: 0,
  };
  if (!frozen) {
    if (brain.pending.jump) {
      out.jump = true;
      brain.pending.jump = false;
    }
    if (brain.pending.light) {
      out.light = true;
      brain.pending.light = false;
    }
    if (brain.pending.heavy) {
      out.heavy = true;
      brain.pending.heavy = false;
    }
  }
  return out;
}
