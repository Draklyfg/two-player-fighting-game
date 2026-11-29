// The keyboard: two key maps on one keyboard, read as per-fighter intents for
// combat.js. Held keys give movement, block and jumping context; attacks, jumps and
// dashes are edge-triggered (a press counts once, on the frame it lands) so a held key
// never machine-guns strikes. A press stays live for a short buffer after it lands,
// so one tapped during hitstop still comes out the moment its fighter is free again
// instead of being eaten by the freeze.

export const PLAYER_ONE_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  light: 'KeyF',
  heavy: 'KeyG',
};

export const PLAYER_TWO_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  light: 'KeyK',
  heavy: 'KeyL',
};

const DOUBLE_TAP_SECONDS = 0.25; // two taps of a direction inside this window are a dash
const PRESS_BUFFER_SECONDS = 0.12; // how long a press stays live after it lands
const DIRECTION_CODES = new Set([PLAYER_ONE_KEYS.left, PLAYER_ONE_KEYS.right, PLAYER_TWO_KEYS.left, PLAYER_TWO_KEYS.right]);

export class KeyboardControls {
  constructor(window) {
    this.held = new Set(); // codes currently down
    this.pressed = new Map(); // code -> seconds (performance clock) it went down
    this.lastTapAt = new Map(); // code -> seconds (performance clock) of its last press
    this.dashFor = new Map(); // key-map code -> { dir: -1|1, at: seconds }, a dash waiting to be read
    window.addEventListener('keydown', (event) => {
      // The arrows and space would scroll the page mid-duel; the game owns them.
      // This runs before the repeat early-return, so holding an arrow never
      // scrolls on its auto-repeated keydowns either.
      if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
      if (event.repeat) return;
      const now = performance.now() / 1000;
      this.held.add(event.code);
      this.pressed.set(event.code, now);
      // A direction tapped twice in quick succession is a dash in that direction.
      if (DIRECTION_CODES.has(event.code)) {
        const last = this.lastTapAt.get(event.code);
        if (last !== undefined && now - last <= DOUBLE_TAP_SECONDS) {
          const isLeft = event.code === PLAYER_ONE_KEYS.left || event.code === PLAYER_TWO_KEYS.left;
          this.dashFor.set(event.code, { dir: isLeft ? -1 : 1, at: now });
          this.lastTapAt.delete(event.code);
        } else {
          this.lastTapAt.set(event.code, now);
        }
      }
    });
    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
      this.pressed.clear();
      this.dashFor.clear();
    });
  }

  // The intent one fighter's keys describe right now.
  intentFor(keyMap) {
    const now = performance.now() / 1000;
    const dash = this.dashFor.get(keyMap.left) ?? this.dashFor.get(keyMap.right);
    const dashPressed = dash && now - dash.at <= PRESS_BUFFER_SECONDS ? dash.dir : 0;
    return {
      move: (this.held.has(keyMap.left) ? -1 : 0) + (this.held.has(keyMap.right) ? 1 : 0),
      dashPressed,
      jumpPressed: this.pressed.has(keyMap.jump),
      blockHeld: this.held.has(keyMap.block),
      lightPressed: this.pressed.has(keyMap.light),
      heavyPressed: this.pressed.has(keyMap.heavy),
    };
  }

  // Was this code pressed since the last consumePresses()? For menu keys (mode
  // select, rematch) that main.js polls once a frame.
  wasPressed(code) {
    return this.pressed.has(code);
  }

  // A press lives for the buffer, then drops: called once a frame, after the
  // match has stepped and read its intents.
  consumePresses() {
    const now = performance.now() / 1000;
    for (const [code, at] of this.pressed) {
      if (now - at > PRESS_BUFFER_SECONDS) this.pressed.delete(code);
    }
    for (const [code, dash] of this.dashFor) {
      if (now - dash.at > PRESS_BUFFER_SECONDS) this.dashFor.delete(code);
    }
  }

  // Drop every buffered press at once. The shell calls this the moment a round
  // ends, so a menu key tapped mid-fight cannot fire on the result banner.
  clearPresses() {
    this.pressed.clear();
    this.dashFor.clear();
  }
}
