[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/SamuraiCodeX/makefun-curling29/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/SamuraiCodeX/makefun-curling29/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

# Button & Broom — Harbor Ice Curling

A complete curling game with a broadcast heart: you skip Coral against Teal's
AI over 4 or 8 ends, 8 stones a side, with the hammer, guards, draws,
take-outs, hog-line calls and very enthusiastic sweeping. Two animated
sweepers per team run alongside every sliding stone and scrub in front of it
while each skip stands in the house calling the line.

## What's in the rink

- **Four arenas (T)** — Harbor Night, Aurora Fjord, Glasshouse and Granite
  Hall, each with its own ice tint, house rings, in-ice sponsor boards,
  lantern-lit crowd behind the far board and an emblem frozen under the
  sheet. Stones carry painted numbers, lamp reflections pool on the pebble,
  and sweeping kicks snow off the broom heads.
- **Match length (E on the menu)** — a quick 4 ends or a full 8-end match.
- **Three AI levels (D on the menu, Shift+D anytime)** — Club misses like a
  club curler, Pro is steady, Champion is metronomic, calls the take-out
  ruthlessly and freezes onto shot stone when the hit is blocked.
- **Called shots (1–4)** — declare Draw, Guard, Take-out or Freeze before
  delivery; after the stone settles you get a made/missed verdict, and your
  called-shot percentage is tracked all match.
- **House cam + shot chart** — a magnified house inset plots every stone's
  final position, beside live stats: called shots, take-outs made, best draw
  and drills best. Distances are measured in centimetres, broadcast-style.
- **Practice drills (P)** — six scored drills (draw to the button, guard the
  port, clean take-out, freeze, hit-and-roll, double take-out) with glowing
  target zones and a best score out of 10 each. N for the next drill.
- **Broadcast readouts** — live stone speed in m/s, a sweep-intensity meter,
  and a scrolling commentary ticker calling the game as it happens.

## How to play

- **Menu** — pick arena, ends and AI level, or jump into drills; Enter starts
- **1–4** — call your shot before delivering (chips are clickable too)
- **Mouse** — aim (the skip's broom, ghost stone and dotted curl preview)
- **Hold mouse / Enter, release** — charge the weight and deliver; the meter
  marks guard, draw, hit-and-roll and take-out zones
- **A / D** — in-turn or out-turn: the stone bends that way, more as it slows
- **Hold SPACE or waggle the mouse** in front of your sliding stone to sweep:
  your sweepers scrub harder, the stone carries farther and holds straighter,
  leaving a shining brush trail
- **T** arena · **P** drills · **N** next drill · **Esc** menu ·
  **R** restart · **M** mute · **H** help

Only the closest team scores each end, one point per stone inside the
opponent's best. The team that scores gives up the hammer; a blank end keeps
it. Stones that stop short of the far hog line untouched are hogged and
removed, and early guards are protected in the free-guard zone.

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

- `game/src/config.js` — sheet geometry, teams, arenas, AI levels, called shots
- `game/src/stones.js` — stones, house membership, end scoring
- `game/src/physics.js` — friction, curl, collisions, hog rule, brush trails
- `game/src/ai.js` — Teal's skip: shot choice by level, weight solving, sweeping
- `game/src/features.js` — called-shot judging, statistics, shot chart, drills
- `game/src/input.js` — mouse/keyboard, charge-and-release, sweep waggle, menus
- `game/src/render-sheet.js` — arenas, ice, house, lines, stones, aim, targets
- `game/src/render-people.js` — animated sweepers and skips with brooms
- `game/src/render-hud.js` — scoreboard, chips, house-cam inset, meters, ticker
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/shots.js` — staged `?shot=1..4` scenes for screenshots
- `game/src/main.js` — menu, match and drill flow, render loop

MIT licensed. An original game: own name, art, sounds and code.
