# makefun-soccer-cakrawala

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/doniearyanto-07/makefun-soccer-cakrawala/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/doniearyanto-07/makefun-soccer-cakrawala/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Cakrawala vs Samudra: a 5v5 arcade soccer game. FC Cakrawala (red) hosts PS Samudra (blue) for a full 90-minute match in 2 real minutes. Pass to shape the attack, sprint on stamina, charge a shot and watch it rise, and hear the crowd stand up when the ball crosses the line.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

## How to play

- WASD / arrow keys: move the active player (yellow ring)
- Hold Space, release to shoot: the longer you hold, the harder the shot
- Click the mouse: shoot toward that spot
- X: pass to the best-placed teammate (a lead pass)
- Shift: sprint (drains stamina, walk to recover)
- Q / Tab: switch to another player
- P / Esc: pause, M: mute, R: restart after full time, Enter / click: kick off

## Design notes

- 5v5: 4 outfield players plus a keeper per team. The keeper is always AI: he shades toward the ball and dives at shots.
- The AI presses the ball carrier, holds its shape goal-side, dribbles at goal, lays the ball off when pressed, and shoots inside range. Your teammates hold shape, make runs, and open passing lanes.
- The ball has height: a hard shot rises, casts its shadow on the grass, and can clear the crossbar. The boards keep the ball in play (arcade rules), so there are no throw-ins or corners.
- A 90-minute match runs in 120 real seconds. After a goal the crowd stands, confetti falls, and the conceding team kicks off again.

---

<sub>Entered on [make.fun](https://make.fun/?ref=aryanto&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
