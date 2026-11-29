// Keyboard: held keys, a short buffer for fresh presses, and double-tap dashes.
// A press stays in the buffer for a little while so it still comes out after
// a hit freeze; menu keys can be wiped in one go when a round ends.

export const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  guard: 'KeyS',
  light: 'KeyF',
  heavy: 'KeyG',
};
export const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  guard: 'ArrowDown',
  light: 'KeyK',
  heavy: 'KeyL',
};
export const MENU_KEYS = ['Enter', 'KeyR', 'Digit1', 'Digit2'];

const BUFFER_SECONDS = 0.12;
const DOUBLE_TAP_SECONDS = 0.28;

export function createKeyboard() {
  const held = new Set();
  const edges = [];
  const lastTap = new Map();
  const dashes = [];
  let attached = false;

  function now() {
    return performance.now() / 1000;
  }

  function sweep(list, maxAge) {
    const t = now();
    while (list.length > 0 && t - list[0].at > maxAge) list.shift();
  }

  function onKeyDown(e) {
    // Stop the page scrolling on arrows and space first, even for repeats.
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Space') {
      e.preventDefault();
    }
    if (e.repeat) return;
    held.add(e.code);
    const t = now();
    edges.push({ code: e.code, at: t });
    const prev = lastTap.get(e.code);
    if (prev !== undefined && t - prev < DOUBLE_TAP_SECONDS) {
      dashes.push({ code: e.code, at: t });
    }
    lastTap.set(e.code, t);
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  return {
    attach() {
      if (attached) return;
      attached = true;
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
    },
    detach() {
      if (!attached) return;
      attached = false;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
    isHeld(code) {
      return held.has(code);
    },
    /** Take a fresh press of this key out of the buffer, if one is waiting. */
    edge(code) {
      sweep(edges, BUFFER_SECONDS);
      const i = edges.findIndex((e) => e.code === code);
      if (i === -1) return false;
      edges.splice(i, 1);
      return true;
    },
    /** Peek at a buffered press without taking it. */
    peekEdge(code) {
      sweep(edges, BUFFER_SECONDS);
      return edges.some((e) => e.code === code);
    },
    /** A double-tap dash for this pair of move keys: -1, 0 or 1. */
    dashDir(leftCode, rightCode) {
      sweep(dashes, DOUBLE_TAP_SECONDS);
      const i = dashes.findIndex((d) => d.code === leftCode || d.code === rightCode);
      if (i === -1) return 0;
      const dir = dashes[i].code === leftCode ? -1 : 1;
      dashes.splice(i, 1);
      return dir;
    },
    /** Drop buffered menu keys, so a key tapped mid-fight cannot skip a banner. */
    clearMenu() {
      for (let i = edges.length - 1; i >= 0; i -= 1) {
        if (MENU_KEYS.includes(edges[i].code)) edges.splice(i, 1);
      }
    },
    /** Drop every buffered press. */
    clearAll() {
      edges.length = 0;
      dashes.length = 0;
    },
  };
}
