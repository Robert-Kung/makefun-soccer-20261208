[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Robert-Kung/makefun-soccer-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Robert-Kung/makefun-soccer-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Floodlight Pitch: Night Cup

An original, offline 5v5 tactical desktop soccer game built with zero external dependencies (HTML5 Canvas, native ES Modules, Web Audio API) for the [make.fun `best-soccer-game-20261207-1600`](https://make.fun/bounty/best-soccer-game-20261207-1600) competition.

## Features (v3 · Spotlight)
- **Full 5v5 Match**: `SOLARIS FC` vs `GLACIER XI` under moving spotlight cones, 3D goals with deforming nets, a broadcast camera that pushes in on goals, a 90-minute clock and a post-match **S/A/B/C grade** with data-backed medals.
- **Perfect Charge**: hold `Space` / Left-Click — release inside the gold 72–88% window for a rising, curling sweet-spot strike (+18% speed).
- **Momentum & Pass Chains**: 3+ straight passes, press recoveries and shots fill the momentum bar; a full bar sets your team **ON FIRE**. After 85' it is **Clutch Time**.
- **Tactical Depth**: passes (`J`), through-balls (`K`), sprint (`Shift`), two-man double-press (`E`), switch (`Q`), tactics (`1` Balanced / `2` High Press / `3` Counter), mute (`M`), restart (`R`).
- **Readable Pitch**: 2.5-head players with sprint/strike/dive/slide poses, stamina arcs, pinch rings, lane cuts, pass corridors, a white-core ball with a detached shadow, and a silhouette crowd that erupts in a golden tide.

## Play Locally
```bash
node serve.ts --port 8080
# Open http://localhost:8080 in desktop Chrome
```

## Build Dossier
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
