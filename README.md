# TERASERING TURBO — Nusantara Kart GP

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/RenaldiRenaldi/best-kart-racer-20261222/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/RenaldiRenaldi/best-kart-racer-20261222/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

A pseudo-3D chase-camera kart racer set on a miniature Indonesian
archipelago in bright daylight: terraced rice paddies step down to the
road on both sides, turquoise water in every direction, tiny islands with
split candi-bentar gates, bamboo watch towers and palms, and an asphalt
circuit with red-white kerbs crossing bridges between the islands.

You start at the back of an 8-kart grid and hunt down 7 AI rivals over
3 laps. Drift through bends to charge blue, orange and violet sparks and
release for a mini-turbo. Grab floating item boxes for a homing rocket, an
oil slick, a shield or nitro. Hit blue boost pads, draft rivals for a
slipstream boost, keep off the grass and sand (they cost 40% of your
speed), and find the bamboo-plank shortcut inside the big hairpin. Fall in
the sea and you splash back onto the racing line — no soft-locks, ever.

## Play

Static files, no build step, no network. Serve `game/` with any static
server, or from this repository:

```sh
node serve.ts
# open http://localhost:8080/
```

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Accelerate (press in the last countdown second for a rocket start) |
| S / ↓ | Brake |
| A D / ← → | Steer |
| Shift / Space | Drift (release to fire the mini-turbo) |
| E | Use item |
| Esc / P | Pause |
| M | Mute |
| R | Restart from pause / podium |

Mouse works for every menu button.

## What is inside

- `game/index.html` — page, menus, podium.
- `game/src/config.js` — tuning numbers and the racer roster.
- `game/src/track.js` — the island circuit: segments, curves, hills,
  bridges, scenery, item boxes, boost pads, the shortcut, minimap outline.
- `game/src/race.js` — player physics, rubber-band AI, drift tiers,
  items and weapons, slipstream, laps, positions, finishes.
- `game/src/render.js` — pseudo-3D renderer and the big readable HUD
  (position, lap counter, minimap, item slot, speedometer).
- `game/src/kart-art.js` — procedural karts and roadside scenery.
- `game/src/audio.js` — gamelan-funk music and synthesized SFX (WebAudio).
- `game/src/shots.js` — screenshot staging states reachable in normal play.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.

Music is an original gamelan-funk loop (metallophone plucks over a funk
bass and kendang-style drums); every sound is synthesized in WebAudio.
All names, art and music are original.

The seven rivals each have their own pace and racing line, brake for bends,
dodge oil, use nitro and drop slicks of their own, and rubber-band within
plus or minus 8% so a race stays contested to the last lap — items and
drift mini-turbos are how you break away.

## License

MIT — see [LICENSE](LICENSE).
