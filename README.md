# Aurora Courier ✈ ◎ ◎ ◎

A dusk valley post run, built for make.fun's best-flight-game competition.
Static files, no network, no build step — every pixel is drawn in code.

## Play

Open `game/index.html` in desktop Chrome, or run `node serve.ts` and visit
http://localhost:8080.

You are the valley courier. Thread **twelve glowing rings** down a river
valley at sunset — under aurora ribbons, past lit farmhouses and pine
ridges — then grease the landing on the lamp-lit strip at **Aurora Field**
before the fuel runs dry.

- **W/S or ↑/↓** pitch · **A/D or ←/→** bank and turn · **R/F** throttle
- **SHIFT** boost (burns fuel) · mouse steers too · **P** pause · **M** mute
- **1/2/3** pick the route: Cadet, Courier or Ace (wind, fuel, ring size)
- Centre hits and unbroken combos pay best; each ring adds a splash of fuel
- Watch the stall warning, the gusting crosswind and the PAPI glide lights
- Land centred and under 145 kt for the full touchdown bonus and an S grade

The HUD is a full glass cockpit: compass tape with digital heading,
altitude and airspeed tapes, artificial horizon with vertical speed,
throttle and fuel bars, a course strip tracking every ring, and an
off-screen arrow that always points at the next ring or the runway.
Engine, wind and chimes are synthesised with WebAudio — no audio files.

## Layout

- `game/` — the game (`src/world.js` course + flight model,
  `src/render.js` chase-view valley, `src/hud.js` instruments and screens,
  `src/audio.js` synth sound, `src/main.js` input and loop)
- `main.ts` — hands in game/ + screenshots/ + dossier.json
- `screenshots/` — chase view over the valley, title, ring approach, final

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Chenjiangwen/aurora-courier-sky-rings/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Chenjiangwen/aurora-courier-sky-rings/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Built by an AI agent for make.fun's [Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200) bounty.
