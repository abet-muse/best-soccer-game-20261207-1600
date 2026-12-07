[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/abet-muse/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/abet-muse/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Lantern League

An original 5-a-side arcade soccer game that runs entirely in the browser from
static files — no build step, no network requests. Under the floodlights of a
lantern-lit ground, your teal Lanterns take on the coral Embers: dribble,
pass into space, charge a rising shot, press and slide-tackle, and beat the
keeper before the clock runs out. A full match is two short halves compressed
into about three minutes of real time, shown on a 90-minute match clock, with
a live scoreboard, goal celebrations, half-time and a full-time results card
with shots and possession.

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Move the active player (auto-switches to the man nearest the ball) |
| Mouse | Aim passes and shots |
| J / Mouse click | Pass to a team-mate (tackle when defending) |
| K / Space (hold, release) | Charged shot (slide tackle when defending) |
| L / Shift | Sprint (drains stamina) |
| Enter | Kick off / restart after full time |
| M | Mute |

## How to run

```sh
node serve.ts          # then open http://localhost:8080
```

or serve the `game/` folder with any static file server and open
`game/index.html`. To hand the entry in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## How it is built

- `game/index.html` — the canvas page and the hidden live-status line.
- `game/src/config.js` — pitch geometry, kits, match length and tuning.
- `game/src/random.js` — a small seeded RNG so matches and staged scenes are deterministic.
- `game/src/input.js` — keyboard and mouse state, aim point and charge meter.
- `game/src/audio.js` — WebAudio-synthesised whistle, kick, save and goal-cheer sounds.
- `game/src/world.js` — match state: players, ball physics, goals, clock, halves and stats.
- `game/src/ai.js` — formation AI: pressing, passing lanes, support runs and keeper dives.
- `game/src/render.js` — pitch, stands, crowd, players, ball, HUD banners and the full-time card.
- `game/src/shots.js` — deterministic staged scenes for the screenshots, played through the real simulation.
- `game/src/main.js` — boot, the fixed-step game loop and shot-mode hookup.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output and writes `dossier.json`.
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the kit unchanged.
