# 🔥 Ember Banner — Turn-Based Tactics

**12 maps · 10 classes · 16 foes + 5 bosses · 52 skills · 10 terrains**

![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kansudo/best-turn-based-tactics-game-20261213-1600/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kansudo/best-turn-based-tactics-game-20261213-1600/reward.svg)

Entry for the make.fun bounty [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Lead the Ember Banner across the Ashen Vale: a complete, original turn-based
tactics game that plays offline in a desktop browser from its own files.

## Play

Open `game/index.html` in Chrome — the battle starts immediately.
**Click a blue hero → move on blue tiles → attack red foes** (combat forecast
shows damage / hit / crit / counter before you commit), then **End Turn**.

- **12 campaign maps**, 5 objective kinds: rout, boss, seize the fort, defend,
  escort — plus seeded procedural skirmishes (same seed, same battlefield).
- **10 hero classes** with distinct silhouettes (Knight, Archer, Mage, Cleric,
  Cavalier, Rogue, Lancer, Fighter, Sky Rider, Bard) and **52 skills**:
  class arts (Volley, Fireball, Mend, Rally Song…; Mage and Fighter carry a
  second art — Frost Nova and War Cry), passives, weapon triangle, terrain
  rules and statuses (poison / slow / break / burn). Blue-ringed heroes vs
  red-ringed foes, vivid blue move tiles and thick red frames on attackable
  enemies keep the board readable at a glance; the forecast simulates the tile
  you will attack from and includes splash and link damage.
- **16 enemy kinds + 5 bosses** with phase changes (enrage, summon skeletons)
  and scored AI: kill-seeking, healer-hunting, cover-aware, counter-shy.
- **10 terrain kinds** that change plans: forest cover, hill range, fort
  healing, river/bridge chokepoints, poison swamp, villages worth gold.
- **Camp between battles**: shop, recruit new heroes (every map deploys up to
  10, so recruits take the field next battle), heal, pick difficulty.
  Progress saves in `localStorage`. Keyboard + mouse, WebAudio synth SFX.

## Structure

`game/src/` — one job per file: `data-classes`, `data-enemies`, `data-maps`,
`data-skills`, `pathfinding`, `combat`, `enemy-ai`, `campaign`, `units`, `rules`,
`render-board`, `render-units`, `ui-panels`, `audio`, `main`.
`node tests/game.test.mjs` runs density / map / combat / AI-simulation tests.
`MAKEFUN_OUTPUT_DIR=out node main.ts` builds the dossier.

MIT licensed. All names, art (canvas-drawn) and sounds (synthesised) are original.
