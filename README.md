# makefun-gardening-game-20261201

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/daiyang11/makefun-gardening-game-20261201/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/daiyang11/makefun-gardening-game-20261201/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

**Sunny Patch** — a complete gardening game that plays offline in a desktop browser from its own files. Plant carrots, tomatoes and pumpkins in eighteen beds, keep the soil watered, shoo the aphids, and harvest before dusk. Each season crowns a star crop that pays double; reach 150 coins by the end of Day 12 to win the Harvest Festival.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network, no dependencies: `game/` is plain HTML and ES modules, and `main.ts` (Node 22, standard library only) hands the entry in with `MAKEFUN_OUTPUT_DIR=out node main.ts`.

## How to play

- **WASD / arrow keys** — walk the gardener around the beds. **Click a bed** — plant, water or harvest, depending on the tool in hand (a ripe crop is always harvested, an aphid always shooed).
- **1 / 2 / 3** — pick carrot, tomato or pumpkin seed. **4** — pick the watering can. **E** — use the tool on the nearest bed. **B** — buy one seed of the selected kind.
- **P** — pause.
- Crops only grow while their soil is wet, and wet soil dries out — water often. Carrots ripen fast and pay little, tomatoes take longer and pay more, pumpkins take longest and pay best. Each dawn restocks a few seeds; each season's star crop sells for double. Aphids eat a crop's growth until you click them away. A day lasts 40 seconds; the season ends after Day 12.

## Screenshots

Four real renders of the game, taken in a browser from `?shot=` scenes (`shots.json`): the title over a fresh spring garden, midday on Day 3 with crops at several stages of growth, a summer harvest with ripe tomatoes and pumpkins, and the season-end festival summary.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
