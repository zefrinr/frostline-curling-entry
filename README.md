[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/zefrinr/frostline-curling-entry/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/zefrinr/frostline-curling-entry/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

# Frostline — Button & Broom Curling

A complete, original curling game for the desktop browser. You are
**Ember** (red handles); the CPU is **Glacier** (blue). Six ends, six
stones a side per end, hammer to the team that did not score last —
blank an end and the hammer stays put.

Static files only, no build step, no network: open `game/index.html`
through any static server (or `node serve.ts`, then
http://localhost:8080) and play.

## How to play

- **Aim** — move the mouse; the dotted line previews the stone's path,
  including its curl, and a dashed ring shows where it would stop.
  Arrow keys / A / D fine-tune.
- **Power** — hold the mouse button (or SPACE) to charge the meter,
  release to deliver. GUARD / DRAW / TAKEOUT presets and the meter
  markers call the shot; wheel or ↑ / ↓ trims power.
- **Curl** — Q / E sets spin before delivery. The stone bends sideways
  as it slows, so aim wide and let it come back.
- **Sweep** — while your stone runs, wiggle the mouse fast or hold
  SHIFT. Sweeping melts friction: the stone travels farther and curls
  less. The broom leaves a bright brush trail on the ice, and the
  SWEEPING meter shows how hard the brooms are working.
- **Scoring** — after 12 stones, the team with a stone closest to the
  button scores one point for each of its stones nearer than the
  rival's best. Counting stones wear a dashed gold ring. A delivered
  stone that stops short of the hog line untouched is removed.
- **Glacier** draws, guards and takes out, sweeps its own stones, and
  comes in Casual / Club / Pro (keys 1 / 2 / 3 or the CPU button).
- P pause · M mute · R restart · H help.
- Turns, deliveries and scores are announced to screen readers via an
  aria-live status line; losing focus mid-charge cancels the charge
  safely instead of delivering on return.

## What's inside

- `game/` — the game: canvas rendering, ice physics with curl,
  friction and stone-on-stone collisions, the Glacier AI, and fully
  synthesised WebAudio sound (granite rumble, broom swish, clacks,
  chimes). All art is procedural; there are no image or audio files.
- `screenshots/` — four real renders: a swept stone chasing the
  button, aiming around a guard, an end scored, and the final.
- `main.ts` — the hand-in program (Node 22): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` with the
  vendored make.fun library in `vendor/`.
- `serve.ts` — tiny static server for local play.
- `TESTLOG.md` — how it was play-tested.

MIT licensed; see `LICENSE`.
