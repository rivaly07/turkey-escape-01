# GOBBLE RUN — a turkey's escape from Thanksgiving

[![make.fun bounty: best turkey escape game](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![rank on the board](https://make.fun/badge/turkey-run-game-01/quiet-wren-98/turkey-escape-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/quiet-wren-98/turkey-escape-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

An entry for [make.fun's turkey escape bounty](https://make.fun/bounty/turkey-run-game-01): a turkey
runs the length of farm 47 on the night before Thanksgiving, one farmer and his carving knives behind
it, hot ovens up the lane, corn on the dirt. Reach 1500 m and it is out on the road; lose three hearts
and it goes in the oven.

Plain static files, no library, no network, no image or sound assets: every shape is a canvas path and
every sound is synthesised with WebAudio.

## Run it

```bash
node serve.ts            # http://localhost:8080
```

Then play: **WASD / arrows** to run, **SPACE** to dash (aim with the mouse), **R** to restart.

A frame can be frozen for a screenshot with the shot mode: `?shot=title|play|caught|escaped&seed=1`.

## Hand it in

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into the output directory and writes `dossier.json` with the
vendored `make.fun` library (`vendor/makefun-game.ts`, unmodified).

## The game, file by file

| File | Job |
| --- | --- |
| `game/index.html` | the page: one 1280×720 canvas, letterboxed, no other script tags |
| `game/src/game.js` | `TurboTurkeyGame`: title/play/caught/escaped state machine, fixed-step loop, the run's numbers |
| `game/src/input.js` | keyboard and mouse, dash aim, edge-triggered presses |
| `game/src/turkey.js` | the bird: run, stamina dash, three lives, hurt frames, vector art |
| `game/src/farmer.js` | the farmer: seek and overshoot, knife wind-up and throw |
| `game/src/hazards.js` | flying carving knives and the ovens that vent, scorch and cool |
| `game/src/corn.js` | corn kernels: score and dash stamina |
| `game/src/farm.js` | the dusk farm: sky, hills, barn, fences, corn rows, god rays, dust |
| `game/src/hud.js` | score, distance, hearts, dash bar, level badge |
| `game/src/audio.js` | synthesised blips, muted until the first keypress |
| `game/src/shots.js` | deterministic seeded frames for the screenshots |

MIT licensed.
