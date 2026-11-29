# Duel Yard — Two-Player Fighting

[![Duel Yard](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Draklyfg/two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Draklyfg/two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

**Duel Yard** is a two-player fighting game for one keyboard. BRAM (the Yard Brawler) faces VESK (the Fence Dancer) in a fenced yard at dusk: 60-second rounds, health bars, trades, blocks, dashes, jump-ins and a winner banner. Pure vanilla JavaScript on a canvas — no libraries, no network requests, nothing to build.

## Moves

| Move | Reach | Damage | Feel |
| --- | --- | --- | --- |
| Snap Punch | 66 px | 5 (1 chip on block) | Quick, short. Startup 0.10 s. |
| Haymaker | 92 px | 11 (2 chip on block) | Slow, long, launches the foe. Startup 0.25 s. |
| Air strike | below the striker | same as the ground version | Jump, then punch on the way down — a jump-in. |

Both punches work in the air. Blocking only works on the ground while facing the attacker; a blocked hit still chips and pushes you back. Hold guard through a stun and you go straight back to blocking — no gap for the next hit to slip through. If both fighters land a hit on the same step, both take it; knock both out at once and the round is a draw.

## Modes

- **1 · Practice** — you against the yard brain. It walks in, strikes in range, guards most incoming attacks and never dashes. Deliberately beatable.
- **2 · Versus** — two players, one keyboard.

## Controls

| | Player 1 | Player 2 |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Snap Punch | F | K |
| Haymaker | G | L |
| Dash | double-tap A or D | double-tap ← or → |

**1** practice · **2** versus · **Enter** or **R** rematch. A press is buffered briefly, so an input made during a hit freeze still comes out afterwards.

## Run it

```sh
node serve.ts
# open http://localhost:8081
```

Or open `game/index.html` from any static server. The hand-in program is `main.ts` (Node 22, standard library only):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

```
game/
  index.html        page with the 960×540 canvas
  style.css         dark page shell
  src/
    fighter.js      one duelist: shape, roster, state questions
    combat.js       the match: moves, clock, strikes, winning
    input.js        keyboard: held keys, press buffer, double-tap dash
    ai.js           the practice brain
    arena.js        all drawing: yard, fighters, sparks, HUD, screens
    main.js         entry point, fixed-step loop, the FIGHT hook
screenshots/        four renders of the game itself
main.ts             hand-in program (writes dossier.json)
serve.ts            tiny static server for local play
```

Built for the [make.fun "Make the best two-player fighting game" bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200) — $100 in USDC. Play it here: [make.fun/r/5w65hma6](https://make.fun/r/5w65hma6).
