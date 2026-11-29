// The practice brain: a simple sparring partner for one-player practice mode, so a
// lone player (or a lone reviewer) can still see a whole round. It reads the same
// match state a human sees and answers with the same intents a keyboard gives
// (input.js), deciding a few times a second rather than every frame: it walks in,
// strikes when a move can reach, sometimes guards a strike it sees coming, and
// backs off while its own strike recovers. It is deliberately beatable.

import { MOVES } from './combat.js';
import { fighterCanAct } from './fighter.js';

const DECISION_SECONDS = 0.12; // how often the brain changes its mind

export function createPracticeBrain() {
  let plan = { move: 0, blockHeld: false };
  let sinceDecision = DECISION_SECONDS; // decide on the first step
  // Edge presses the brain decided, held until a step that is not frozen by
  // hitstop delivers them: a strike decided during hitstop is not lost, the
  // way a keyboard press survives it on the input buffer.
  let pending = { jump: false, light: false, heavy: false };

  // match is the whole match, self is the brain's fighter, foe is the human's.
  return function practiceIntent(match, self, foe, dt) {
    sinceDecision += dt;
    if (sinceDecision >= DECISION_SECONDS && match.phase === 'fight') {
      sinceDecision = 0;
      plan = decide(match, self, foe);
    }
    const out = {
      move: plan.move,
      dashPressed: 0, // the yard hand walks its approaches; it never dashes
      jumpPressed: pending.jump,
      blockHeld: plan.blockHeld,
      lightPressed: pending.light,
      heavyPressed: pending.heavy,
    };
    // Each edge goes out once, on the first step the match is not frozen.
    if (match.hitstop <= 0) pending = { jump: false, light: false, heavy: false };
    return out;
  };

  function decide(match, self, foe) {
    const next = { move: 0, blockHeld: false };
    const distance = Math.abs(foe.x - self.x);
    const toward = foe.x >= self.x ? 1 : -1;
    const foeStrikeComing = foe.state === 'attack' && foe.attack && distance < foe.attack.range + 70;

    // A guard held through blockstun comes straight back up in the match rules, and
    // the brain uses it: it keeps holding while the foe's strike is still coming
    // instead of dropping its guard the moment it gets rattled.
    if (self.state === 'blockstun') {
      next.blockHeld = foeStrikeComing;
      return next;
    }
    if (!fighterCanAct(self) && self.state !== 'block') return next;

    // Guard a strike it can see coming, three times out of four.
    if (foeStrikeComing && self.grounded && Math.random() < 0.75) {
      next.blockHeld = true;
      return next;
    }
    if (self.state === 'block') {
      // Stay guarded while the foe is mid-strike, else drop the guard and play on.
      next.blockHeld = foeStrikeComing;
      return next;
    }

    const lightReach = MOVES.light.range + 40;
    const heavyReach = MOVES.heavy.range + 40;
    if (distance <= lightReach && self.grounded) {
      // In range: mostly snap punches, a haymaker when the foe is busy or hurt.
      const foeBusy = foe.state === 'attack' || foe.state === 'hitstun';
      if (Math.random() < (foeBusy ? 0.45 : 0.2)) pending.heavy = true;
      else pending.light = true;
      return next;
    }
    if (distance <= heavyReach && self.grounded && Math.random() < 0.4) {
      pending.heavy = true;
      return next;
    }
    if (distance > heavyReach) {
      next.move = toward;
      // Now and then it hops in instead of walking.
      if (distance < 320 && Math.random() < 0.12 && self.grounded) pending.jump = true;
      return next;
    }
    // Just outside light reach: close the last step.
    next.move = toward;
    return next;
  }
}
