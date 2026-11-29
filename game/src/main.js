// Entry point: the fixed-step loop, the keyboard and brain intents, and the
// FIGHT hook the screenshots and any automation drive the game through.

import { makeMatch, startMatch, stepMatch } from './combat.js';
import { createKeyboard, P1_KEYS, P2_KEYS } from './input.js';
import { createBrain, brainStep } from './ai.js';
import { drawScene } from './arena.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const keyboard = createKeyboard();
keyboard.attach();

let match = makeMatch(2);
const brain = createBrain();
let lastPhase = match.phase;

function playerIntents(keys) {
  return {
    left: keyboard.isHeld(keys.left),
    right: keyboard.isHeld(keys.right),
    guard: keyboard.isHeld(keys.guard),
    jump: keyboard.edge(keys.jump),
    light: keyboard.edge(keys.light),
    heavy: keyboard.edge(keys.heavy),
    dash: keyboard.dashDir(keys.left, keys.right),
  };
}

function buildIntents() {
  const p1 = playerIntents(P1_KEYS);
  const p2 = match.mode === 1 ? brainStep(brain, match, 1, STEP, match.hitstop > 0) : playerIntents(P2_KEYS);
  return [p1, p2];
}

/** Menu keys only work on the title screen and the winner banner. */
function handleMenuKeys() {
  if (match.phase === 'title') {
    if (keyboard.edge('Digit1')) startMatch(match, 1);
    else if (keyboard.edge('Digit2')) startMatch(match, 2);
  } else if (match.phase === 'over') {
    if (keyboard.edge('Enter') || keyboard.edge('KeyR')) startMatch(match, match.mode);
  }
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const elapsed = Math.min((now - last) / 1000, 0.25);
  last = now;
  acc += elapsed;
  while (acc >= STEP) {
    handleMenuKeys();
    stepMatch(match, buildIntents(), STEP);
    if (match.phase === 'over' && lastPhase !== 'over') keyboard.clearMenu();
    lastPhase = match.phase;
    acc -= STEP;
  }
  drawScene(ctx, match, now / 1000, elapsed);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.FIGHT = {
  ready() {
    return match.phase !== 'title';
  },
  startMatch(mode) {
    startMatch(match, mode === 1 ? 1 : 2);
  },
  state() {
    return {
      mode: match.mode,
      phase: match.phase,
      timer: match.clock,
      winner: match.winner,
      winReason: match.winReason,
      fighters: match.fighters.map((f) => ({
        name: f.entry.name,
        x: f.x,
        y: f.y,
        health: f.health,
        state: f.state,
        facing: f.facing,
        wins: f.wins,
      })),
    };
  },
};
