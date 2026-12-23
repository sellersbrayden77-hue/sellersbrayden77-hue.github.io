# Monkey Mines

A VR game that runs in the browser. No build step: change a file, reload the page.

To try it on a computer, start any small web server in this folder and open it, for example:

```bash
npx serve .
```

## Where to change things

| What | File | Look for |
|---|---|---|
| Prices of stands and bags, what you get when you sell a pet (`SELL`), how heavy and fast pets are, how hard monsters are, how long a flop is, how many hits until they drop | `mines.js` | the settings at the top |
| Chances of the rarities, and how much money each rarity makes | `pets2.js` | `chance`, `PAY` |
| The pets | `critters.js` (first 54), `pets2.js`, `pets3.js` (Christmas and the new IMPOSSIBLE ones) | add new ones at the END of `pets3.js`, saves remember a pet by its number |
| Golden bananas: how to earn them, packs, buying on or off | `gold.js` | `GOLD` |
| Base skins | `house.js` | `cost` |
| Bags (the models) | `bags.js` | |
| Monsters: models, eyes, how they move, what they say | `monsters.js` (the ant queen: `nest.js`) | `ACT`, `LID` |
| Monster tricks | `tricks.js` | |
| Crazy rounds: how often, which ones, how strong | `rounds.js` | `EVERY`, `CRAZY` |
| The camera: photos, videos, selfie, chest | `camera.js` (where its stands are: `mines.js`, `addHook`) | `MODES`, `TIMES` |
| Pets with moving effects (bats, flames, rain) | `moves.js` | |
| Maps | `colony.js` (caves), `open.js` (shop, sky, bedroom), `xmas.js` (snow globe) | |
| How it looks: light, colors, glow | `shine.js` | |
| How moving feels in VR: walking with the left thumbstick (off at the start), push strength, top speed, sliding, arm length | `mines.js`, `loco.js` | `PUSH`, `LEGS`, `ARMS`, and `fade`, `flat` in `loco.js` |
| How big your hands are, and the hand itself | `mines.js`, `sculpt.js` | `HAND`, `sculptHand` |
| Sounds and how loud each one is | `audio.js`, `sounds.js` | |
| Public servers, rooms with a code | `crew.js` | `LOOK`, `MOST` |
| Voice chat | `voice.js` | |
| Trading and gifts | `trade.js` | |
| Shop prices (cyborg, next map, plungers), how long pets stay dizzy, how long an arm takes to grow back | `mines.js` | `PAID`, `PLUNGERS`, `STUN`, `ARM` |
| Plungers: reach, how far one pull goes, how hard you fly off | `mines.js` | `PLUG` |
| Inventory: what you can hold | `mines.js`, `menu.js` | `items`, page `bag` |
| Limited Christmas clothes in the winter room | `xgear.js` | |
| Dev code and dev menu (take it out before real money is on) | `mines.js`, `menu.js` | `dev`, `DEVMARK` |
| The cyborg set, the bat, the plungers (models) | `cyborg.js` | |
| Christmas gadgets and how many candy canes there are | `gadgets.js`, `mines.js` | `GADGETS`, `CANES` |
| The Christmas map | `xmas.js` | |
| The rooms of the lobby | `hub.js`, `rooms.js` | |

`shapes.bin`, `pics.webp` and `film.webp` are ready made shapes and pictures, so the game starts fast. If you change a pet, hat, base or monster, the game still works, it just loads slower until you make them again: `node tools/bake.js` (needs Playwright and the game running on port 8102).

If you add or rename a file, also put it in the list in `sw.js`.

Who made the parts that are not ours: `LICENSES.txt`.
