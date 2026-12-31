# Punch Putt
**Play: https://szzcloud.github.io/punch-putt/**

![Punch Putt](preview.jpg)

One player starts a room and sends the invite; everyone else opens it and joins. There is no server: phones connect to each other directly.

## Working on it
Mini golf for up to 6 players in the browser, made for phones. `npm install && node build.mjs` makes `dist/index.html`, one self-contained file, `dist/solo.html`, a copy without rooms, and the `index.html` that GitHub Pages serves.
- `src/maps.js` the eleven maps; `src/course.js` walls, ground and moving obstacles; `src/sim.js` movement, punching, throwing, ball, AI; `src/powers.js` helpers, dogs and taxis from the mystery boxes, plus the tow truck and rush hour that bring a runaway leader back (`runaway()` and `pullBack()` in `src/main.js` decide when); `src/bribe.js` the police mini games; `src/profile.js` player codes and scores; `src/net.js` rooms (PeerJS, host relays), `src/relay.js` the backup route through public message servers for blocked networks
- `src/world.js`, `src/models.js`, `src/characters.js`, `src/gfx.js`, `src/textures.js` graphics; `src/main.js` game flow, controls, screens
- `art/` pictures painted with an image model and a cartoon style LoRA; `python3 textures.py` turns them into `src/tex/`
- Moving obstacles depend only on the match clock, so every phone sees them in the same place.
- Profiles need no server: scores stay on the device, and friends' devices keep copies that are handed back when a player code turns up on a new phone. A full backup moves them at once.
- Maps are drawn 10 metres wide in `src/maps.js` and spread out by `GROW`.
- Everyone in a room must have the same version (`VERSION` in `src/net.js`).

Tests (need Playwright and Chrome; edit the paths at the top): `nettest.mjs` six players, `proftest.mjs` profiles and police, `bottest.mjs` AI in rooms, `relaytest.mjs` the backup route, `pulltest.mjs` tow truck and rush hour between friends, `pullall.mjs` the same on every map, `touch.mjs` phone controls, `ui.mjs` mouse, keyboard and results, `runall.sh <rounds>` AI rounds, `ramp.mjs` ramp jumps and throw aiming, `shot.mjs 0,1`, `face.mjs`, `deal.mjs`, `pose.mjs`, `pw.mjs`, `view.mjs` and `small.mjs` pictures of maps, outfits, moves, powers, landmarks and phone layouts.
