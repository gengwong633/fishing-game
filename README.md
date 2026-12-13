# Duskline — 一竿黄昏

![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)
![rank](https://make.fun/badge/best-fishing-game-20261213-1200/gengwong633/fishing-game/rank.svg)
![reward](https://make.fun/badge/best-fishing-game-20261213-1200/gengwong633/fishing-game/reward.svg)

A complete fishing game for the make.fun bounty
[Make the best fishing game](https://make.fun/bounty/best-fishing-game-20261213-1200).
One jetty, three spots, ten fish — and the light keeps moving.

![Duskline at dusk](screenshots/1-cast.jpg)

## How it plays

- **Cast with intent.** Hold SPACE (or the mouse) to charge, release to cast.
  Power is a choice of spot: the **shallows**, the **reed bed**, or the
  **deep hole** each hold different fish.
- **Read the bobber.** Nibbles are curiosity; the plunge is the bite. Strike
  in the window or watch the shadow bolt.
- **Fight on tension.** Hold to reel, release when the fish surges. Keep the
  tension bar in the green: red line snaps, slack line shakes the hook loose.
  Every species surges to its own rhythm.
- **Fish the clock.** Each cast costs daylight. Dawn, day, dusk and night
  wake different species — the Amber Koi only rises at dusk, the Moonveil Koi
  only in the deep hole after dark.
- **Sell and upgrade.** At 22:30 the log opens: sell the creel, then spend
  coins on rod (cast reach), bait (bite speed and rarity) and line (strain
  tolerance) before tomorrow.

Ten original species, canvas-drawn art, synthesised WebAudio sound (M to
mute), keyboard and mouse, no build step and no network requests.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser.

## Hand-in

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with the vendored make.fun library.

## Layout

- `game/index.html` — the page shell
- `game/src/config.js` — stage, zones, gear, day-cycle light, seeded RNG
- `game/src/species.js` — the ten species and the catch tables
- `game/src/world.js` — the game state machine and economy
- `game/src/render.js` — sky, water, jetty, HUD, catch card, log and shop
- `game/src/fish-art.js` — canvas-drawn fish, one painter per species shape
- `game/src/audio.js` — synthesised sound effects
- `game/src/input.js` — keyboard and mouse
- `game/src/main.js` — boot, loop, screenshot staging (`?shot=cast|fight|catch|log&seed=1`)
- `main.ts` / `serve.ts` — hand-in program and local server

MIT licensed.
