// Duel Yard's entry point: owns the canvas, the clock that steps the match at a
// fixed rate, the choice between practice and versus, and the rematch. The rules
// live in combat.js, the keys in input.js, the practice brain in ai.js and every
// pixel in arena.js; this file only wires them together. It also exposes
// window.FIGHT so the game can be driven headlessly for screenshots.

import { createMatch, resetRound, stepMatch } from './combat.js';
import { KeyboardControls, PLAYER_ONE_KEYS, PLAYER_TWO_KEYS } from './input.js';
import { createPracticeBrain } from './ai.js';
import { drawScene } from './arena.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const controls = new KeyboardControls(window);

let mode = null; // null on the start overlay, then 'practice' or 'versus'
let match = createMatch();
let practiceBrain = createPracticeBrain();

const STEP = 1 / 60;
let lastTimestamp = null;
let accumulator = 0;
let lastPhase = 'intro'; // the phase the last stepped frame ended in

function startMatch(nextMode) {
  mode = nextMode;
  match = createMatch();
  practiceBrain = createPracticeBrain();
  lastPhase = 'intro';
}

// The intents for one step: player two is the practice brain in practice mode,
// a second pair of hands on the same keyboard in versus mode.
function currentIntents(dt) {
  const one = controls.intentFor(PLAYER_ONE_KEYS);
  const two = mode === 'practice'
    ? practiceBrain(match, match.fighters[1], match.fighters[0], dt)
    : controls.intentFor(PLAYER_TWO_KEYS);
  return [one, two];
}

// Keys that steer the shell around the match rather than a fighter: mode select
// on the start overlay, rematch and mode switches once a round is over.
function handleShellKeys() {
  if (mode === null) {
    if (controls.wasPressed('Digit1')) startMatch('practice');
    else if (controls.wasPressed('Digit2')) startMatch('versus');
    return;
  }
  if (match.phase === 'over') {
    if (controls.wasPressed('Enter') || controls.wasPressed('KeyR')) resetRound(match);
    else if (controls.wasPressed('Digit1')) startMatch('practice');
    else if (controls.wasPressed('Digit2')) startMatch('versus');
  }
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  if (lastTimestamp === null) lastTimestamp = timestamp;
  let elapsed = (timestamp - lastTimestamp) / 1000;
  lastTimestamp = timestamp;
  if (elapsed > 0.25) elapsed = 0.25; // a stalled tab must not fast-forward the duel

  handleShellKeys();
  if (mode !== null) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepMatch(match, currentIntents(STEP), STEP);
      accumulator -= STEP;
    }
    // A round that just ended clears any buffered menu keys: a 1, 2, Enter or R
    // tapped mid-fight must not fire on the result banner the moment it appears.
    if (match.phase === 'over' && lastPhase !== 'over') controls.clearPresses();
    lastPhase = match.phase;
  }
  controls.consumePresses();
  drawScene(ctx, match, { mode });
}
requestAnimationFrame(frame);

// The screenshot hooks: start a match of either kind, and read the state back.
window.FIGHT = {
  ready: true,
  startMatch,
  state() {
    return {
      mode,
      phase: match.phase,
      timer: Math.round(match.timer * 10) / 10,
      winner: match.winner ? match.winner.name : null,
      winReason: match.winReason,
      fighters: match.fighters.map((f) => ({
        name: f.name,
        health: f.health,
        state: f.state,
        x: Math.round(f.x),
        wins: f.wins,
      })),
    };
  },
};
