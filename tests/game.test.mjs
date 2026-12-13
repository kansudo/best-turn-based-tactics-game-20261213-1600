// game.test.mjs — density counts, map integrity, pathfinding, combat, AI-vs-AI simulation.
// Run: node tests/game.test.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { MAPS, TERRAIN } from '../game/src/data-maps.js';
import { CLASSES, START_ROSTER, RECRUIT_POOL } from '../game/src/data-classes.js';
import { ENEMIES, BOSSES } from '../game/src/data-enemies.js';
import { SKILLS } from '../game/src/data-skills.js';
import { makeHero, makeFoe, tickStatuses, effAtk, effDef } from '../game/src/units.js';
import { movementRange, pathTo, key } from '../game/src/pathfinding.js';
import { forecast, counterForecast, resolveAttack, previewAttack, rangeOf } from '../game/src/combat.js';
import { chooseAction } from '../game/src/enemy-ai.js';
import { generateSkirmish, seededRng, SHOP, deployment } from '../game/src/campaign.js';
import { isFreeTile, pushTile, canOpenHelp, canStartSkirmish, beginCanto, canAttack } from '../game/src/rules.js';

let n = 0; const ok = (cond, msg) => { assert(cond, msg); n++; };

// --- density (the win-gate numbers) ---
ok(MAPS.length >= 12, `maps ${MAPS.length}`);
ok(Object.keys(CLASSES).length >= 8, 'classes');
ok(Object.keys(ENEMIES).length >= 14, 'enemy kinds');
ok(Object.keys(BOSSES).length >= 4, 'bosses');
ok(Object.keys(SKILLS).length >= 40, `skills ${Object.keys(SKILLS).length}`);
ok(Object.keys(TERRAIN).length >= 8, 'terrain kinds');
ok(new Set(MAPS.map(m => m.objective)).size >= 4, 'objective kinds');
ok(SHOP.length >= 5, 'camp shop items');
for (const c of Object.values(CLASSES)) { ok(SKILLS[c.art], 'class art exists'); ok(!c.art2 || SKILLS[c.art2], 'class art2 exists'); ok(SKILLS[c.passive], 'class passive exists'); }
for (const e of [...Object.values(ENEMIES), ...Object.values(BOSSES)])
  if (e.passive) ok(SKILLS[e.passive], `passive ${e.passive} exists`);
console.log(`density: maps=${MAPS.length} classes=${Object.keys(CLASSES).length} enemies=${Object.keys(ENEMIES).length} bosses=${Object.keys(BOSSES).length} skills=${Object.keys(SKILLS).length} terrain=${Object.keys(TERRAIN).length} objectives=${new Set(MAPS.map(m => m.objective)).size}`);

// --- map integrity + reachability ---
for (const map of MAPS) {
  ok(map.rows.length === 10 && map.rows.every(r => r.length === 14), `${map.name} is 14x10`);
  const seen = new Set();
  for (const [x, y] of map.deploy) {
    ok(TERRAIN[map.rows[y][x]].cost < 99, `${map.name} deploy passable`);
    ok(!seen.has(key(x, y)), `${map.name} deploy distinct`); seen.add(key(x, y));
  }
  for (const [type, x, y] of map.foes) {
    ok(ENEMIES[type] || BOSSES[type], `${map.name} foe type ${type}`);
    ok(TERRAIN[map.rows[y][x]].cost < 99, `${map.name} foe passable`);
    ok(!seen.has(key(x, y)), `${map.name} foe distinct`); seen.add(key(x, y));
  }
  if (map.objective === 'boss') ok(map.foes.some(([t]) => BOSSES[t]), `${map.name} has boss`);
  // BFS over passable tiles from first deploy: seize/exit/every foe tile must be reachable.
  const reach = new Set([key(...map.deploy[0])]); const q = [map.deploy[0]];
  while (q.length) { const [x, y] = q.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x+dx, ny = y+dy;
      if (map.rows[ny] && map.rows[ny][nx] && TERRAIN[map.rows[ny][nx]].cost < 99 && !reach.has(key(nx, ny))) { reach.add(key(nx, ny)); q.push([nx, ny]); } } }
  for (const [, x, y] of map.foes) ok(reach.has(key(x, y)), `${map.name} foe reachable`);
  if (map.seize) ok(reach.has(key(...map.seize)), `${map.name} seize reachable`);
  if (map.exit) ok(reach.has(key(...map.exit)), `${map.name} exit reachable`);
  if (map.npc) ok(reach.has(key(...map.npc)), `${map.name} npc reachable`);
}

// --- pathfinding: forest costs 2, river 3, wall blocks, flyer ignores ---
{
  const grid = ['.F~W.', '.....', '.....'];
  const knight = makeHero('A', 'knight'); knight.x = 0; knight.y = 0;
  const r = movementRange(knight, grid, [knight]);
  ok(r.dist.get('1,0') === 2, 'forest cost 2');
  ok(!r.endable.has('3,0') || r.dist.get('3,0') > 4, 'wall not endable cheaply');
  const sky = makeHero('I', 'skyRider'); sky.x = 0; sky.y = 0;
  const r2 = movementRange(sky, grid, [sky]);
  ok(r2.dist.get('3,0') === 3, 'flyer crosses wall at cost 1/tile');
  ok(pathTo(r, knight, 1, 0).length === 2, 'path reconstructs');
}

// --- combat: terrain avoid, triangle, counter, forecast kill, miss reason ---
{
  const grid = MAPS[0].rows;
  const archer = makeHero('Wren', 'archer'); archer.x = 1; archer.y = 4;
  const gob = makeFoe('goblin', 4, 4);
  const f = forecast(archer, gob, grid, [archer, gob]);
  ok(f.dmg > 0 && f.hit >= 5 && f.hit <= 100, 'forecast sane');
  gob.hp = 1; ok(forecast(archer, gob, grid, [archer, gob]).kill, 'forecast flags kill');
  const knight = makeHero('A', 'knight'); knight.x = 5; knight.y = 5;
  const orc = makeFoe('orcBrute', 6, 5); // axe vs sword: knight has triangle advantage
  ok(counterForecast(knight, orc, grid, [knight, orc]), 'melee counter exists');
  ok(!counterForecast(archer, gob, grid, [archer, gob]), 'no counter at bow range vs dagger');
  const events = resolveAttack(knight, orc, grid, [knight, orc], () => 0.99); // forced miss-ish rolls
  ok(events.length >= 1, 'resolve returns events');
  const poisoned = makeFoe('spider', 8, 8); poisoned.statuses.poison = 2;
  const hpBefore = poisoned.hp; tickStatuses(poisoned, TERRAIN['.']);
  ok(poisoned.hp === hpBefore - 5, 'poison ticks 5');
}

// --- skirmish generator: deterministic + valid ---
{
  const a = generateSkirmish(777), b = generateSkirmish(777), c = generateSkirmish(778);
  ok(JSON.stringify(a) === JSON.stringify(b), 'same seed same map');
  ok(JSON.stringify(a) !== JSON.stringify(c), 'different seed different map');
  ok(a.foes.length >= 7 && a.rows.length === 10, 'skirmish shape');
}


// --- regression: board-edge pushes / summons / escort never throw or soft-lock ---
{
  const plain = Array.from({ length: 10 }, () => '..............');
  const att = makeHero('A', 'knight'); att.x = 12; att.y = 5;
  const def = makeFoe('goblin', 13, 5);
  ok(pushTile(plain, [att, def], att, def) === null, 'push off right edge blocked, no throw');
  att.x = 11; def.x = 12;
  ok(JSON.stringify(pushTile(plain, [att, def], att, def)) === '[13,5]', 'push onto free edge tile works');
  const walled = [...plain]; walled[5] = '.............W';
  ok(pushTile(walled, [att, def], att, def) === null, 'push into wall blocked');
  const blocker = makeHero('B', 'knight'); blocker.x = 13; blocker.y = 5;
  ok(pushTile(plain, [att, def, blocker], att, def) === null, 'push into occupied tile blocked');
  for (const [x, y] of [[-1, 5], [14, 5], [5, -1], [5, 10]])
    ok(!isFreeTile(plain, [], x, y), `isFreeTile OOB ${x},${y}`);
  // Boss summoning at the corner + escort NPC next to the exit: neighbour scans are safe.
  const boss = makeFoe('vesper', 13, 0);
  ok([[1,0],[-1,0],[0,1],[0,-1]].filter(([dx, dy]) => isFreeTile(plain, [boss], boss.x + dx, boss.y + dy)).length === 2,
     'corner summon neighbours bounds-checked');
  ok(!isFreeTile(plain, [], 14, 9) && isFreeTile(plain, [], 13, 9), 'escort exit edge bounds-checked');
}

// --- regression: recruits deploy (10 slots on every map + skirmish) ---
{
  ok(new Set(MAPS.map(m => m.rows.join('/'))).size === 12, '12 unique map layouts');
  for (const map of MAPS) ok(map.deploy.length >= 10, `${map.name} deploy slots >= 10`);
  ok(generateSkirmish(42).deploy.length >= 10, 'skirmish deploy slots >= 10');
  const roster = [...START_ROSTER, ...RECRUIT_POOL.slice(0, 2)]
    .map(([name, classId]) => ({ name, classId, level: 1, bonus: {} }));
  for (const map of MAPS) {
    const dep = deployment(roster, map);
    ok(dep.length === 10, `${map.name} deploys 10 incl. recruits`);
    ok(dep[8].entry.name === RECRUIT_POOL[0][0] && dep[9].entry.name === RECRUIT_POOL[1][0],
       `${map.name} 9th/10th heroes are the recruits`);
  }
}

// --- regression: Canto is move-only; Help/Skirmish cannot interrupt enemy phase ---
{
  const cav = makeHero('Bram', 'cavalier'); cav.acted = true;
  beginCanto(cav);
  ok(cav.acted === false && cav.cantoMoveOnly && !canAttack(cav), 'Canto: can move, cannot attack again');
  const mainSrc = readFileSync(new URL('../game/src/main.js', import.meta.url), 'utf8');
  const uiSrc = readFileSync(new URL('../game/src/ui-panels.js', import.meta.url), 'utf8');
  ok(mainSrc.includes('canAttack(att)') && mainSrc.includes('Canto: move only'), 'doAttack/clickTile guard Canto');
  ok(uiSrc.includes('sel.cantoMoveOnly'), 'skill buttons disabled during Canto');
  ok(!canOpenHelp({ mode: 'battle', phase: 'enemy', busy: false }), 'Help blocked in enemy phase');
  ok(!canStartSkirmish({ mode: 'battle', phase: 'enemy', busy: false }), 'Skirmish blocked in enemy phase');
  ok(!canOpenHelp({ mode: 'battle', phase: 'player', busy: true }), 'Help blocked while busy');
  ok(!canStartSkirmish({ mode: 'battle', phase: 'player', busy: true }), 'Skirmish blocked while busy');
  ok(canOpenHelp({ mode: 'battle', phase: 'player', busy: false }), 'Help allowed on player turn');
  ok(canStartSkirmish({ mode: 'camp', phase: 'enemy', busy: false }), 'Skirmish allowed from camp');
  ok(!canOpenHelp({ mode: 'help', phase: 'player', busy: false }), 'Help cannot stack on itself');
  ok((mainSrc.match(/canOpenHelp\(G\)/g) || []).length >= 2, 'Help button + H key both guarded');
  ok(mainSrc.includes('canStartSkirmish(G)') && uiSrc.includes('interruptible'), 'Skirmish button guarded + disabled');
  ok(mainSrc.includes('pushTile(G.grid') && mainSrc.includes('isFreeTile(G.grid'), 'bounds helpers used in main');
  ok(mainSrc.includes('deployment(G.roster, map)') && mainSrc.includes('previewAttack(att, def'), 'deployment/preview used in main');
}

// --- regression: no dead skills — every skill is assigned and its effect exists ---
{
  const plain = Array.from({ length: 10 }, () => '..............');
  const byKind = kind => Object.entries(SKILLS).filter(([, s]) => s.kind === kind).map(([id]) => id);
  const activeAssigned = new Set(Object.values(CLASSES).flatMap(c => [c.art, c.art2].filter(Boolean)));
  ok(byKind('active').every(id => activeAssigned.has(id)), 'every active art assigned to a class');
  ok(CLASSES.mage.art2 === 'frostNova' && CLASSES.fighter.art2 === 'warCry', 'Frost Nova / War Cry learned');
  const passiveAssigned = new Set([...Object.values(CLASSES), ...Object.values(ENEMIES), ...Object.values(BOSSES)]
    .map(c => c.passive).filter(Boolean));
  ok(byKind('passive').every(id => passiveAssigned.has(id)), 'every passive assigned to a class/enemy/boss');
  const weaponArt = { sword: 'swordArt', axe: 'axeArt', lance: 'lanceArt', bow: 'bowArt',
                      tome: 'tomeArt', staff: 'staffArt', dagger: 'daggerArt', claw: 'clawArt' };
  const weaponsPresent = new Set([...Object.values(CLASSES), ...Object.values(ENEMIES), ...Object.values(BOSSES)].map(c => c.weapon));
  ok(byKind('weapon').every(id => Object.entries(weaponArt).some(([w, a]) => a === id && weaponsPresent.has(w))),
     'every weapon art has a wielder');
  // Weapon-art effects in forecast/resolution.
  const knight = makeHero('A', 'knight'); knight.x = 5; knight.y = 5; knight.spd = 10;
  const vsAxe = makeFoe('goblin', 6, 5); vsAxe.weapon = 'axe'; vsAxe.spd = 10;
  const vsSword = makeFoe('goblin', 6, 5); vsSword.weapon = 'sword'; vsSword.spd = 10;
  ok(forecast(knight, vsAxe, plain, [knight, vsAxe]).hit -
     forecast(knight, vsSword, plain, [knight, vsSword]).hit === 10, 'Sword: Duelist +10 hit vs axes');
  const fighter = makeHero('H', 'fighter'); fighter.x = 5; fighter.y = 5; fighter.atk = 20; fighter.passive = null;
  const lancerDef = makeHero('P', 'lancer'); lancerDef.x = 6; lancerDef.y = 5; lancerDef.def = 5; lancerDef.hp = 99; lancerDef.maxHp = 99;
  ok(forecast(fighter, lancerDef, plain, [fighter, lancerDef]).dmg === 19, 'Axe: Sunder +2 vs lances (stacks with triangle)');
  const rolls = [0, 0.99, 0, 0.99, 0.99];
  resolveAttack(fighter, lancerDef, plain, [fighter, lancerDef], () => rolls.shift() ?? 0.99);
  ok(lancerDef.statuses.break === 2, 'Axe: Sunder may Break');
  const lancer = makeHero('P', 'lancer'); lancer.x = 5; lancer.y = 5; lancer.atk = 20; lancer.passive = null;
  const swordDef = makeHero('A', 'knight'); swordDef.x = 6; swordDef.y = 5; swordDef.def = 5; swordDef.passive = null;
  ok(forecast(lancer, swordDef, plain, [lancer, swordDef]).dmg === 19, 'Lance: Piercer +2 vs swords (stacks with triangle)');
  lancer.passive = 'spearReach'; lancer.range = [2, 2];
  ok(JSON.stringify(rangeOf(lancer, plain)) === '[1,2]', 'Spear Reach counters at 1-2');
  const archer = makeHero('W', 'archer'); archer.x = 2; archer.y = 4;
  const hill = [...plain]; hill[4] = '..H...........';
  ok(rangeOf(archer, hill)[1] === 4, 'Bow: Longshot +1 range from a hill');
  const mage = makeHero('M', 'mage'); mage.x = 5; mage.y = 5;
  const armoured = makeFoe('golem', 6, 5); armoured.def = 99; armoured.res = 0; armoured.passive = null;
  ok(forecast(mage, armoured, plain, [mage, armoured]).dmg === mage.atk, 'Tome: Elemental targets RES');
  const cleric = makeHero('S', 'cleric'); cleric.x = 5; cleric.y = 5;
  const foe = makeFoe('goblin', 6, 5);
  ok(forecast(cleric, foe, plain, [cleric, foe]).total === 0, 'Staff: Mercy never harms');
  ok(chooseAction(cleric, plain, [cleric, foe], () => 0.5).type === 'wait', 'staff unit never attacks');
  const hurt = makeHero('A', 'knight'); hurt.x = 5; hurt.y = 6; hurt.hp = 8;
  ok(chooseAction(cleric, plain, [cleric, hurt, foe], () => 0.5).type === 'heal', 'staff unit heals instead');
  const rogue = makeHero('N', 'rogue'); rogue.x = 5; rogue.y = 5;
  const poisonTarget = makeFoe('goblin', 6, 5); poisonTarget.hp = 99; poisonTarget.maxHp = 99;
  const prolls = [0, 0.99, 0, 0.99, 0.99];
  resolveAttack(rogue, poisonTarget, plain, [rogue, poisonTarget], () => prolls.shift() ?? 0.99);
  ok(poisonTarget.statuses.poison > 0, 'Dagger: Venom may poison');
  const wolf = makeFoe('wolf', 5, 5);
  const wf = forecast(wolf, swordDef, plain, [wolf, swordDef]);
  ok(wf.strikes === 2, 'Claws: Rend strikes twice');
  // Shadow Step poison bonus + Inspiring only from the Bard + Pack Hunter wolf-only.
  const clean = makeFoe('goblin', 6, 5);
  const poisoned = makeFoe('goblin', 6, 5); poisoned.statuses.poison = 2;
  ok(forecast(rogue, poisoned, plain, [rogue, poisoned]).dmg -
     forecast(rogue, clean, plain, [rogue, clean]).dmg === 3, 'Shadow Step: poisoned foes take +3');
  knight.spd = 5; // keep hit below the 100 cap so the +10 is visible
  const bard = makeHero('L', 'bard'); bard.x = 5; bard.y = 4; // beside the attacker
  const baseHit = forecast(knight, clean, plain, [knight, clean]).hit;
  ok(forecast(knight, clean, plain, [knight, clean, bard]).hit === baseHit + 10, 'Inspiring: Bard beside attacker +10 hit');
  bard.x = 6; bard.y = 4; // beside the target, not the attacker: no bonus (old unconditional support)
  ok(forecast(knight, clean, plain, [knight, clean, bard]).hit === baseHit, 'Inspiring: no bonus away from attacker');
  const bystander = makeHero('S', 'cleric'); bystander.x = 6; bystander.y = 4;
  ok(forecast(knight, clean, plain, [knight, clean, bystander]).hit === baseHit, 'non-Inspiring ally gives no support hit');
  const wolfTarget = makeHero('A', 'knight'); wolfTarget.x = 6; wolfTarget.y = 5;
  wolfTarget.def = 7; wolfTarget.hp = 20; wolfTarget.passive = null; // claw half power: base 2, pack 3
  const gobAlly = makeFoe('goblin', 5, 4);
  const wolfAlly = makeFoe('wolf', 5, 4);
  ok(forecast(wolf, wolfTarget, plain, [wolf, wolfTarget, gobAlly]).dmg === 2, 'Pack Hunter: no bonus beside a goblin');
  ok(forecast(wolf, wolfTarget, plain, [wolf, wolfTarget, wolfAlly]).dmg === 3, 'Pack Hunter: +3 beside another wolf');
  // Frost Nova slows; War Cry is wired to +2 ATK in main.
  const frostTarget = makeFoe('goblin', 6, 5); frostTarget.hp = 99; frostTarget.maxHp = 99;
  const frolls = [0, 0.99, 0.99, 0.99];
  resolveAttack(mage, frostTarget, plain, [mage, frostTarget], () => frolls.shift() ?? 0.99, { art: 'frostNova' });
  ok(frostTarget.statuses.slow > 0, 'Frost Nova applies Slow');
  const mainSrc = readFileSync(new URL('../game/src/main.js', import.meta.url), 'utf8');
  ok(mainSrc.includes('buffAtk = Math.max') && SKILLS.warCry.auraBuff, 'War Cry +2 ATK implemented');
  // Terrain + status effects exist.
  ok(TERRAIN.F.avoid === 20 && TERRAIN.H.rangeBonus && TERRAIN.T.heal === 5 &&
     TERRAIN['~'].cost === 3 && TERRAIN.S.poison === 4 && TERRAIN.V.village, 'terrain rules present');
  const slowed = makeHero('A', 'knight'); slowed.statuses.slow = 2;
  tickStatuses(slowed, TERRAIN['.']);
  ok(slowed.movePts === slowed.move - 2, 'Slow: -2 move');
  const broken = makeHero('A', 'knight'); broken.passive = null; broken.statuses.break = 2;
  ok(effDef(broken) === broken.def - 3, 'Break: -3 DEF');
  const guarded = makeHero('A', 'knight'); guarded.passive = null; guarded.statuses.guard = 2;
  ok(effDef(guarded) === guarded.def + 4, 'Guard: +4 DEF');
  const rallied = makeHero('A', 'knight'); rallied.statuses.rally = 2;
  ok(effAtk(rallied) === rallied.atk + 3, 'Rallied: +3 ATK');
  const burned = makeHero('A', 'knight'); burned.statuses.burn = 2;
  const burnHp = burned.hp; tickStatuses(burned, TERRAIN['.']);
  ok(burned.hp === burnHp - 4, 'Burn ticks 4');
}

// --- regression: hover preview == real attack (spot, Charge, hill, Inspiring, splash/link) ---
{
  const plain = Array.from({ length: 10 }, () => '..............');
  const cav = makeHero('B', 'cavalier'); cav.x = 2; cav.y = 5; cav.movedTiles = 0;
  const gob = makeFoe('goblin', 6, 5);
  const charged = previewAttack(cav, gob, plain, [cav, gob], { art: 'charge', spot: [5, 5], movedTiles: 3 });
  const uncharged = previewAttack(cav, gob, plain, [cav, gob], { art: 'charge', spot: [5, 5], movedTiles: 0 });
  ok(charged.f.dmg - uncharged.f.dmg === 6, 'preview: Charge uses move distance to attackSpot');
  const sim = { ...cav, x: 5, y: 5, movedTiles: 3 };
  ok(charged.f.dmg === forecast(sim, gob, plain, [sim, gob], { art: 'charge' }).dmg &&
     charged.f.hit === forecast(sim, gob, plain, [sim, gob], { art: 'charge' }).hit,
     'preview equals forecast from the attack tile');
  const archer = makeHero('W', 'archer'); archer.x = 1; archer.y = 4; archer.spd = 9;
  const target = makeFoe('goblin', 5, 4); target.spd = 17; // keep hit below cap
  const hill = [...plain]; hill[4] = '..H...........';
  const fromHill = previewAttack(archer, target, hill, [archer, target], { spot: [2, 4], movedTiles: 1 });
  const fromPlain = previewAttack(archer, target, hill, [archer, target], { spot: [1, 4], movedTiles: 0 });
  ok(fromHill.f.hit - fromPlain.f.hit === 10, 'preview: hill hit bonus from attackSpot');
  const knight = makeHero('A', 'knight'); knight.x = 2; knight.y = 5;
  const bard = makeHero('L', 'bard'); bard.x = 5; bard.y = 4;
  const foe = makeFoe('goblin', 6, 5);
  const nearBard = previewAttack(knight, foe, plain, [knight, foe, bard], { spot: [5, 5], movedTiles: 3 });
  // Bard at 5,4 is beside spot 5,5 but not beside spot 5,6.
  const farBard = previewAttack(knight, foe, plain, [knight, foe, bard], { spot: [5, 6], movedTiles: 4 });
  ok(nearBard.f.hit - farBard.f.hit === 10, 'preview: Inspiring judged at attackSpot');
  const mage = makeHero('M', 'mage'); mage.x = 5; mage.y = 4;
  const wraith = makeFoe('wraith', 7, 4);
  const skel = makeFoe('skeleton', 7, 5);
  const linker = makeHero('A', 'knight'); linker.x = 7; linker.y = 3;
  const p = previewAttack(mage, wraith, plain, [mage, wraith, skel, linker],
    { art: 'fireball', spot: [5, 4], movedTiles: 0 });
  ok(p.splash.length === 1 && p.splash[0].name === 'Skeleton' && p.splash[0].dmg > 0,
     'preview includes splash damage');
  ok(p.link && p.link.name === 'A' && p.link.chip > 0 && p.link.chance === 50,
     'preview includes link damage');
}

// --- AI-vs-AI simulation: battles terminate, both sides can win, AI deals damage ---
function simulate(mapIdx, seed) {
  const map = MAPS[mapIdx], rng = seededRng(seed);
  const units = [];
  START_ROSTER.forEach(([name, cls], i) => { const u = makeHero(name, cls, 1 + Math.floor(mapIdx / 3));
    [u.x, u.y] = map.deploy[i]; if (u.weapon !== 'staff') u.behaviour = 'chase'; units.push(u); });
  for (const [type, x, y] of map.foes) units.push(makeFoe(type, x, y, 1.12)); // Normal difficulty scale
  let rounds = 0, damage = 0;
  while (rounds++ < 40) {
    for (const side of ['player', 'enemy']) {
      for (const u of units.filter(u => u.side === side && u.hp > 0)) {
        tickStatuses(u, TERRAIN[map.rows[u.y][u.x]]);
        if (u.hp <= 0) continue;
        const act = chooseAction(u, map.rows, units, rng);
        if (act.moveTo) { u.x = act.moveTo[0]; u.y = act.moveTo[1]; }
        if (act.type === 'attack' && act.target.hp > 0) {
          const before = act.target.hp;
          resolveAttack(u, act.target, map.rows, units, rng, {});
          damage += Math.max(0, before - act.target.hp);
        } else if (act.type === 'heal') act.target.hp = Math.min(act.target.maxHp, act.target.hp + 12);
      }
      if (!units.some(u => u.side === 'player' && u.hp > 0)) return { winner: 'enemy', rounds, damage };
      if (!units.some(u => u.side === 'enemy' && u.hp > 0)) return { winner: 'player', rounds, damage };
    }
  }
  return { winner: 'draw', rounds, damage };
}
let pWins = 0, eWins = 0, draws = 0, totalRounds = 0;
for (const mapIdx of [0, 1, 5, 6, 11]) for (let seed = 1; seed <= 6; seed++) {
  const r = simulate(mapIdx, seed * 131 + mapIdx);
  ok(r.damage > 30, `sim map${mapIdx + 1} seed${seed} deals damage (${r.damage})`);
  ok(r.rounds <= 40, 'sim terminates');
  if (r.winner === 'player') pWins++; else if (r.winner === 'enemy') eWins++; else draws++;
  totalRounds += r.rounds;
}
console.log(`AI sims: 30 battles, player wins=${pWins} enemy wins=${eWins} draws=${draws} avgRounds=${(totalRounds / 30).toFixed(1)}`);
ok(pWins > 0 && eWins > 0, 'both sides can win (not one-sided)');
console.log(`ALL ${n} TESTS PASSED`);
