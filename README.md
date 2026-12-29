# curling-3d

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/xxumi0700-coder/curling-3d/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/xxumi0700-coder/curling-3d/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Granite & Ice — a complete 3D curling match in the browser: 4 ends against a searching AI skip, hammer, guards, draws, freezes and take-outs, sweeping that bends the line, and a broadcast scoreboard. Offline, keyboard and mouse, no network requests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in / build the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- Mouse aims, drag back and release to throw with weight; Q/E picks in-turn or out-turn curl.
- Hold Space or the mouse while your stone slides to sweep: sweeping makes it run farther and straighter.
- Arrow keys fine-tune aim and weight; Space throws.
- Only the team with the stone closest to the button scores each end. The team that does not score gets the hammer next end.

## Layout

- `game/index.html` + `game/src/` — the game (`physics.js`, `render.js`, `ai.js`, `audio.js`, `main.js`)
- `main.ts` — Node 22 entry program that writes `game/`, `screenshots/` and `dossier.json` to `/output`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four renders of the game itself

---

<sub>Entered on [make.fun](https://make.fun/?ref=kvqrds6w&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
