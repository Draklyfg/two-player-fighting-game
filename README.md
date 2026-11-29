# Duel Yard — Two-Player Fighting

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Draklyfg/two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Draklyfg/two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game in vanilla JavaScript and canvas — no dependencies, no build step, no network. Two original duelists, BRAM the Yard Brawler and VESK the Fence Dancer, meet in a fenced yard at dusk: health bars with names, a round clock, hit sparks and hitstop, and a round that ends with a K.O. or a time-out decision and a winner banner.

Two strikes carry the whole match-up:

- **Snap Punch** — short reach, quick out and quick back, light damage. The safe poke.
- **Haymaker** — much longer reach and heavy damage, but slow to start and slower to recover. The read.

Either strike can be thrown in the air, so a jump-in closes distance and threatens from above. Blocking turns either strike into chip damage, and a guard held through blockstun comes straight back up — there is no one-frame gap for the next hit to slip through. A double-tapped direction dashes — a short committed burst for closing distance or slipping out of the corner. If the clock runs out, the fighter with more health left takes the round.

## Modes

- **Practice (press 1)** — one player against a built-in sparring partner that walks in, strikes in range, guards strikes it sees coming, and backs off while it recovers.
- **Versus (press 2)** — two players on one keyboard.

## Controls

| Action | Player 1 (BRAM) | Player 2 (VESK) |
| --- | --- | --- |
| Move | A / D | ← / → |
| Dash | double-tap A or D | double-tap ← or → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Snap Punch (light) | F | K |
| Haymaker (heavy) | G | L |
| Air strike (jump-in) | W, then F / G in the air | ↑, then K / L in the air |
| Rematch | Enter | Enter |

## Run it

```sh
node serve.ts
```

then open http://localhost:8081 in a desktop browser. Any static file server pointed at `game/` works just as well; `game/index.html` is the page.

## Layout

- `game/src/fighter.js` — a fighter's state and body box, and the roster
- `game/src/combat.js` — the match: movement, strikes, blocking, hitstop, the clock, winning
- `game/src/input.js` — the two keyboard maps, read as per-fighter intents, with a short press buffer
- `game/src/ai.js` — the practice sparring partner's brain
- `game/src/arena.js` — all drawing: the yard, the fighters, sparks, health bars, overlays
- `game/src/main.js` — the entry point: fixed-step loop, mode select, rematch, screenshot hooks
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output and writes the dossier

Entered via referral: https://make.fun/r/5w65hma6
