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
| The pets | `critters.js` (first 54), `pets2.js` (the rest) | add new ones at the END of `pets2.js`, saves remember a pet by its number |
| Golden bananas: how to earn them, packs, buying on or off | `gold.js` | `GOLD` |
| Base skins | `house.js` | `cost` |
| Bags (the models) | `bags.js` | |
| Monsters: models, eyes, how they move, what they say | `monsters.js` (the ant queen: `nest.js`) | `ACT`, `LID` |
| Monster tricks | `tricks.js` | |
| Crazy rounds: how often, which ones, how strong | `rounds.js` | `EVERY`, `CRAZY` |
| The camera: photos, videos, selfie, chest | `camera.js` (where its stands are: `mines.js`, `addHook`) | `MODES`, `TIMES` |
| Pets with moving effects (bats, flames, rain) | `moves.js` | |
| Maps | `colony.js` (caves), `open.js` (shop, sky, bedroom) | |
| How it looks: light, colors, glow | `shine.js` | |
| How moving feels in VR: walking with the left thumbstick, push strength, top speed, sliding, arm length | `mines.js`, `loco.js` | `LEGS`, `jumpMultiplier`, `maxJumpSpeed`, `fade`, `flat`, `ARMS` |
| How big your hands are, and the hand itself | `mines.js`, `sculpt.js` | `HAND`, `sculptHand` |
| Sounds and how loud each one is | `audio.js`, `sounds.js` | |
| Computer monkeys on or off | `index.html` | `MINES_BOTS` |

`shapes.bin`, `pics.webp` and `film.webp` are ready made shapes and pictures, so the game starts fast. If you change a pet, hat, base or monster, the game still works, it just loads slower until you make them again: `node tools/bake.js` (needs Playwright and the game running on port 8102).

If you add or rename a file, also put it in the list in `sw.js`.

Who made the parts that are not ours: `LICENSES.txt`.
