[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/khaliefk/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/khaliefk/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

# Gobble Run: The Great Turkey Escape

Thanksgiving is coming. You are the dinner.

A turkey runs for its life from the farmyard to the forest: jump fences,
hay bales and ovens, duck the carving knives the farmer hurls, hide in a
haystack when he gets too close, grab corn for points and combos, and dash
when the road is clear. Three stages (farmyard, barn, kitchen) that grow
faster and meaner, a live HUD (score, distance, hearts, combo, farmer
danger meter), synthesised sound, and an end screen for caught or escaped.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with
`node serve.ts` and open http://localhost:8080). No network, no build step.

- Jump (press twice for a double jump): Space / ↑ / W / click
- Duck / hide in a haystack: ↓ / S
- Dash: Shift / X
- Pause: P / Esc
- Start / restart: Space / Enter / click

## Layout

- `game/` — the playable game, plain static files
- `game/src/` — one job per file: config, random, input, audio, world,
  render, shots, main
- `main.ts` — hands the game in (copies `game/` + `screenshots/` to
  `/output`, writes `dossier.json`)
- `screenshots/` — real renders of the game's own code
- `vendor/makefun-game.ts` — the kit's copy, unchanged

make.fun bounty: https://make.fun/bounty/turkey-run-game-01
