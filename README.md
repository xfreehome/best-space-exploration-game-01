# STARLIGHT SURVEY — Best Space Exploration Game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/xfreehome/best-space-exploration-game-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/xfreehome/best-space-exploration-game-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Pilot a survey ship across the Virellan Reach, a star sector of seven
original worlds. Chart them all to complete the mission.

## How to play

- **WASD / arrow keys** — thrust (the ship drifts: plan your burns)
- **Mouse click** — set an autopilot nav target (click again to clear it)
- **E** — scan a planet when close (5 fuel; first scan surveys it and
  collects mineral samples)
- **F** — harvest minerals at VESKAR and CINDRA (3 fuel, +12 minerals)
- **T / Y** — docked at Haven Ring: trade 2 minerals for 10 fuel / repair
  25 hull for 5 minerals
- **P** — pause, **M** — mute, **R** — restart, **Enter** — launch

Win by surveying all 7 worlds. Lose by running out of fuel away from the
station (stranded) or by letting asteroid impacts destroy your hull.
Fuel makes every route a decision: thrusting, scanning and harvesting all
cost fuel, and only Haven Ring sells more.

## The seven worlds

AURELIA (verdant) · BOREAS (ice) · CINDRA (volcanic) · THALOS (ocean) ·
VESKAR (rocky, mineral-rich) · LUMINA (crystal) · NOCTIS (shadow)

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or hand it in the way the kit does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the page (static, no network)
- `game/src/config.js` — constants: ship, planets, station, costs
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/world.js` — the whole simulation: physics, scan/harvest/trade,
  asteroids, win/lose, discovery log (no DOM, importable in Node for tests)
- `game/src/input.js` — keyboard + mouse, canvas coords to world coords
- `game/src/render.js` — canvas drawing: sector, planets, ship, HUD,
  minimap, log panel, title/end screens
- `game/src/audio.js` — synthesized WebAudio bleeps (no audio files)
- `game/src/shots.js` — staged screenshot scenes, built by playing the
  real world forward with a scripted autopilot
- `game/src/main.js` — game loop and wiring
- `test/test.mjs` — logic tests (`node test/test.mjs`)
- `vendor/makefun-game.ts` — the kit's hand-in library, byte for byte
- `screenshots/` — 4 real renders of the game's own code

## Tests

```sh
node test/test.mjs   # 19 tests, all logic, no browser needed
```

MIT licensed. All names, art, sounds and text are original.
