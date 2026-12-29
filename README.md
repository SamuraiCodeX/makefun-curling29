[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/SamuraiCodeX/makefun-curling29/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/SamuraiCodeX/makefun-curling29/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

# Button & Broom — Harbor Ice Curling

A complete top-down curling game on a lamplit harbor sheet: you skip Coral
against Teal's AI over 4 ends, 8 stones a side, with the hammer, guards,
draws, take-outs, hog-line calls and very enthusiastic sweeping.

## How to play

- **Mouse** — aim (the skip's broom, ghost stone and dotted curl preview)
- **Hold mouse / Enter, release** — charge the weight and deliver; the meter
  marks guard, draw, hit-and-roll and take-out zones
- **A / D** — in-turn or out-turn: the stone bends that way, more as it slows
- **Hold SPACE or waggle the mouse** in front of your sliding stone to sweep:
  sweeping carries it farther and holds it straighter, leaving a shining
  brush trail
- **R** restart · **M** mute · **H** help

Only the closest team scores each end, one point per stone inside the
opponent's best. The team that scores gives up the hammer; a blank end keeps
it. Stones that stop short of the far hog line untouched are hogged and
removed, and early guards are protected in the free-guard zone. Teal's skip
reads the house and calls draws, guards and take-outs — and sometimes misses
like a club curler.

## Run

Serve `game/` with any static HTTP server and open it in a desktop browser —
no build step, no network requests, no libraries. Sound is synthesized with
WebAudio (sliding rumble, granite clicks, brush swishes).

Hand-in program (Node standard library only, deterministic):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the kit's `buildDossier`.

## Layout

- `game/src/config.js` — sheet geometry, teams, rules, ice constants
- `game/src/stones.js` — stones, house membership, end scoring
- `game/src/physics.js` — friction, curl, collisions, hog rule, brush trails
- `game/src/ai.js` — Teal's skip: shot choice, weight solving, sweeping calls
- `game/src/input.js` — mouse/keyboard, charge-and-release, sweep waggle
- `game/src/render-sheet.js` — ice, house, lines, stones, aim, brooms
- `game/src/render-hud.js` — scoreboard, hammer, weight meter, banners
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/shots.js` — staged `?shot=1..4` scenes for screenshots
- `game/src/main.js` — match flow and render loop

MIT licensed. An original game: own name, art, sounds and code.
