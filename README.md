[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Robert-Kung/makefun-soccer-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Robert-Kung/makefun-soccer-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Floodlight Pitch: Night Cup

An original, offline 5v5 tactical desktop soccer game built with zero external dependencies (HTML5 Canvas, native ES Modules, Web Audio API) for the [make.fun `best-soccer-game-20261207-1600`](https://make.fun/bounty/best-soccer-game-20261207-1600) competition.

## Features
- **Full 5v5 Match**: `SOLARIS FC` vs `GLACIER XI` under stadium floodlights with marked pitch, 3D-perspective goals, dynamic rippling nets, scoreboard, 90-minute match clock, and full-time statistics summary.
- **Tactical Depth**: Ground passes (`J` / Right-Click), leading through-balls (`K`), charged rising shots with curl (`Space` / Left-Click), stamina management (`Shift`), two-man double-press (`E`), player switching (`Q`), and live tactical shifts (`1` Balanced / `2` High Press / `3` Counter).
- **3D Ball Physics & Crowd Reaction**: True `(x, y, z)` ball flight with rising shots, ground shadow separation, post rebounds, net spring mesh deformation, synthesized Web Audio stadium SFX, and cheering floodlit stands.

## Play Locally
```bash
node serve.ts --port 8080
# Open http://localhost:8080 in desktop Chrome
```

## Build Dossier
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
