[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Robert-Kung/makefun-soccer-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Robert-Kung/makefun-soccer-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Floodlight Pitch: Night Cup

An original, offline 7-a-side tactical desktop soccer game built with zero external dependencies (HTML5 Canvas, native ES Modules, Web Audio API) for the [make.fun `best-soccer-game-20261207-1600`](https://make.fun/bounty/best-soccer-game-20261207-1600) competition.

## Features (v4 · Spotlight Edition)
- **Full 7v7 Match**: `SOLARIS FC` vs `GLACIER XI` (GK + 2 centre backs + 2 wide mids + striker + second striker) in three formations — `BALANCED 2-2-2`, `HIGH PRESS 2-3-1`, `COUNTER 3-1-2` — with overlapping wide runs, one-marker-per-attacker defending and two-man press traps.
- **2.5D Arcade Players**: layered vector footballers with striped / sashed kits, bold shirt numbers, seven original hair styles, two-joint limbs, contrast socks and boots, bright keeper gloves and five poses (sprint, strike, dive, slide, celebration).
- **Live Commentary Ticker**: a broadcast line under the scoreboard calls pass chains, press traps, saves, sweet-spot goals and the full-time result, minute by minute.
- **Impact**: turf spray from power strikes and slide tackles, a net pocket that bellies out and flashes on impact, a broadcast camera that pushes in on goals, a 90-minute clock and a post-match **S/A/B/C grade** with data-backed medals.
- **Perfect Charge**: hold `Space` / Left-Click — release inside the gold 72–88% window for a rising, curling sweet-spot strike (+18% speed).
- **Momentum & Pass Chains**: 3+ straight passes, press recoveries and shots fill the momentum bar; a full bar sets your team **ON FIRE**. After 85' it is **Clutch Time**.
- **Tactical Depth**: passes (`J`), through-balls (`K`), sprint (`Shift`), two-man double-press (`E`), switch (`Q`), tactics (`1` Balanced / `2` High Press / `3` Counter), mute (`M`), restart (`R`).
- **Readable Pitch**: a dark, low-contrast stage (mower grain, worn boxes, dim dugouts, soft flag shadows) so colour belongs to the ball, players, pass lines, stamina arcs and the sweet-spot ring; a silhouette crowd erupts in a golden tide.

## Play Locally
```bash
node serve.ts --port 8080
# Open http://localhost:8080 in desktop Chrome
```

## Build Dossier
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
