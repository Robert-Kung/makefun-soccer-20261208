[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Robert-Kung/makefun-soccer-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Robert-Kung/makefun-soccer-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# THE RISO CUP — Risograph Tactical Soccer (v5.1)

An original, offline 6-a-side tactical desktop soccer game printed like a Japanese risograph poster, built with zero external dependencies (HTML5 Canvas, native ES Modules, Web Audio API) for the [make.fun `best-soccer-game-20261207-1600`](https://make.fun/bounty/best-soccer-game-20261207-1600) competition.

## Features
- **Risograph poster look**: warm paper stock with generated fibre grain, indigo halftone sky and halftone corner shadows on the paper margins, a geometric print crowd, a yellow poster sun, ink lines pulled with a slight colour-drum misregistration — while the turf stays calm: two flat peacock-teal mowing bands with paper-white markings.
- **6v6 match on a full-width pitch**: `AKANE SC` (hot vermilion `#FF3B28` + white pinstripes) vs `AIRO FC` (lemon yellow `#FFE033` + cobalt hoops): red, yellow and teal turf split apart instantly, even in a thumbnail. Fine 1.4 px ink contours, high-contrast keepers with white gloves. The 1.35× ball has a pure white core, crisp ink panels, a separated ground shadow and a single lemon hint ring.
- **Poster HUD deck**: a fat gold stamina bar on the player card, a paper possession plate with large key hints, and a bottom-right card with four tactic tabs (`1 BAL` · `2 PRESS` · `3 CTR` · `4 LOW`, clickable, the active one in yellow with a red `ON` tag) beside a live risograph **minimap** (teal turf, white lines, red/yellow player dots, white ball). HI-PRESS / `E` double press draws a vermilion pinch circle, a cut-lane ✕ and splatters ink on slide tackles.
- **Smarter opponents**: AIRO team-mates move into open 8–18 m support angles, pass quickly and short, and shoot decisively in the final third.
- **Impact**: power and sweet-spot strikes leave a glowing yellow-and-white dry-brush (飛白) trail with radial speed lines and a `ZUBAN!` sound word; goals bulge the ink net, send the keeper across at full stretch and roll a vermilion/yellow tide with paper confetti through the stand.
- **Perfect Charge**: hold `Space` / Left-Click — the ring fills in 0.6 s; release inside the yellow 70–90% window for a rising, curling strike (+18% speed). Without a steer, shots go across the keeper to the open side.
- **Momentum & Pass Chains**, Clutch Time after 85', and a full-time poster card with a **GRADE S/A/B/C** stamp and data-backed medals.
- Controls: `WASD` move, `Space` shoot, `J` pass, `K` through ball, `Shift` sprint, `E` double press, `Q` switch, `1–4` tactics, `M` mute, `R` restart.

## Play Locally
```bash
node serve.ts --port 8080
# Open http://localhost:8080 in desktop Chrome
```

## Build Dossier
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
