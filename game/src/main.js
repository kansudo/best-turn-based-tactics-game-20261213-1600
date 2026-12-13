// main.js — Ember Banner: state, input, turn flow, camp, save, screenshot scenes.
// The battle is on screen immediately (no title gate): click a blue hero, move, attack.
import { MAPS, OBJECTIVE_TEXT } from './data-maps.js';
import { CLASSES, START_ROSTER, RECRUIT_POOL } from './data-classes.js';
import { SKILLS } from './data-skills.js';
import { makeHero, makeFoe, gainXp, tickStatuses } from './units.js';
import { movementRange, pathTo, manhattan, key, terrainAt } from './pathfinding.js';
import { previewAttack, resolveAttack, canHit, rangeOf } from './combat.js';
import { isFreeTile, pushTile, canOpenHelp, canStartSkirmish, beginCanto, canAttack } from './rules.js';
import { chooseAction } from './enemy-ai.js';
import { DIFFICULTIES, SHOP, generateSkirmish, seededRng, deployment } from './campaign.js';
import { drawBoard, TILE, OX, OY, tileCenter } from './render-board.js';
import { drawUnits } from './render-units.js';
import { drawUI } from './ui-panels.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const sleep = ms => new Promise(r => setTimeout(r, SHOT ? 0 : ms));
let rng = Math.random;

const G = {
  mode: 'battle', phase: 'player', turn: 1, gold: 300, difficulty: 'normal',
  mapIndex: 0, map: MAPS[0], grid: MAPS[0].rows, units: [], roster: [],
  selected: null, hoverUnit: null, moveTiles: null, attackTiles: null, path: null,
  cursor: [1, 4], forecast: null, log: [], floaters: [], buttons: [], banner: null,
  guide: 'Click a BLUE hero → move → attack the RED foes!', objectiveText: '',
  skillMode: false, skillArt: null, confirmTarget: null, visitedVillages: new Set(), busy: false, effects: [],
  muted: false, campMsg: '', nextMapName: '', rosterNames: '', endMsg: '', endStats: '',
  skirmishSeed: null, kills: 0,
};
window.__game = G;

// ---------- campaign / roster ----------
function freshRoster() { return START_ROSTER.map(([name, cls]) => ({ name, classId: cls, level: 1, bonus: {} })); }
function save() {
  try { localStorage.setItem('ember-banner', JSON.stringify(
    { mapIndex: G.mapIndex, gold: G.gold, difficulty: G.difficulty, roster: G.roster })); } catch (e) {}
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem('ember-banner'));
    if (s && s.roster) { G.mapIndex = Math.min(s.mapIndex || 0, MAPS.length - 1); G.gold = s.gold ?? 300;
      G.difficulty = s.difficulty || 'normal'; G.roster = s.roster; return; }
  } catch (e) {}
  G.roster = freshRoster();
}
function startBattle(map, isSkirmish = false) {
  G.map = map; G.grid = map.rows; G.mode = 'battle'; G.phase = 'player'; G.turn = 1;
  G.selected = null; G.forecast = null; G.moveTiles = null; G.attackTiles = null; G.effects = [];
  G.visitedVillages = new Set(); G.kills = 0; G.skillMode = false; G.skillArt = null; G.confirmTarget = null;
  G.objectiveText = OBJECTIVE_TEXT[map.objective] + (map.turns ? ` (${map.turns} turns)` : '');
  G.guide = 'Click a BLUE hero → move → attack the RED foes!';
  G.log = [map.tip || ''];
  const scale = DIFFICULTIES[G.difficulty].foeScale * (1 + G.mapIndex * 0.012);
  G.units = [];
  deployment(G.roster, map).forEach(({ entry: r, x, y }) => {
    const u = makeHero(r.name, r.classId, r.level, r.bonus);
    u.x = x; u.y = y;
    if (r.hpFrac !== undefined) u.hp = Math.max(1, Math.round(u.maxHp * r.hpFrac));
    G.units.push(u);
  });
  for (const [type, x, y] of map.foes) G.units.push(makeFoe(type, x, y, scale));
  if (map.objective === 'escort') {
    const npc = makeHero('Miller Tam', 'cleric'); npc.side = 'npc'; npc.icon = '🧑‍🌾'; npc.shape = 'robe'; npc.color = '#84cc16';
    [npc.x, npc.y] = map.npc; G.units.push(npc);
  }
  showBanner(map.name, '#fbbf24');
  document.getElementById('status').textContent = `${map.name}. ${G.objectiveText}. ${map.tip || ''}`;
}
function showBanner(text, color) {
  G.banner = { text, color };
  setTimeout(() => { if (G.banner && G.banner.text === text) G.banner = null; }, SHOT ? 60 : 1400);
}
function log(msg) { G.log.push(msg); }
function floater(unit, text, color = '#fff') {
  const [x, y] = tileCenter(unit.x, unit.y);
  G.floaters.push({ x, y: y - 30, text, color, born: performance.now() });
}

// ---------- selection & movement ----------
function select(u) {
  G.selected = u; G.skillMode = false; G.skillArt = null; G.confirmTarget = null; G.forecast = null;
  refreshRanges(); sfx.select();
  G.guide = u.cantoMoveOnly
    ? `${u.name} can ride away (Canto) — move only, then Wait.`
    : `${u.name} the ${CLASSES[u.classId]?.name || ''} — click a BLUE tile to move, or a RED foe to attack.`;
}
function refreshRanges() {
  const u = G.selected;
  if (!u || u.acted) { G.moveTiles = null; G.attackTiles = null; return; }
  const range = movementRange(u, G.grid, G.units);
  G.moveTiles = u.hasMoved ? new Map([[key(u.x, u.y), 0]]) : range.endable;
  G.currentRange = range;
  // Red = foes this hero can attack after moving (or right now, once moved).
  // Canto is move-only: no attack tiles, so no second attack can be started.
  G.attackTiles = new Set();
  if (canAttack(u)) for (const foe of G.units.filter(e => e.side === 'enemy' && e.hp > 0)) {
    if (attackSpot(u, foe, G.skillMode ? G.skillArt : null)) G.attackTiles.add(key(foe.x, foe.y));
  }
}
// Best tile to stand on to attack foe (prefer cover, then closest), or null.
function attackSpot(u, foe, art = null) {
  const range = G.currentRange && G.selected === u ? G.currentRange : movementRange(u, G.grid, G.units);
  const tiles = u.hasMoved ? [[u.x, u.y]] : [...range.endable.keys()].map(k => k.split(',').map(Number));
  let best = null, bestScore = -1e9;
  for (const [x, y] of tiles) {
    const d = Math.abs(x - foe.x) + Math.abs(y - foe.y);
    const [lo, hi] = art && SKILLS[art].range ? SKILLS[art].range
      : rangeOf({ ...u, x, y }, G.grid);
    if (d < lo || d > hi) continue;
    const score = terrainAt(G.grid, x, y).avoid + terrainAt(G.grid, x, y).def * 6 - (range.dist.get(key(x, y)) || 0) * 2;
    if (score > bestScore) { bestScore = score; best = [x, y]; }
  }
  return best;
}
async function moveUnit(u, tx, ty) {
  const range = movementRange(u, G.grid, G.units);
  const path = pathTo(range, u, tx, ty);
  if (!path) return false;
  const [x0, y0] = tileCenter(u.x, u.y), [x1, y1] = tileCenter(tx, ty);
  u.movedTiles = range.dist.get(key(tx, ty)) || 0;
  u.x = tx; u.y = ty; u.hasMoved = true;
  u.anim = { x0, y0, x1, y1, born: performance.now(), dur: Math.max(160, path.length * 110) };
  sfx.move();
  await sleep(Math.max(160, path.length * 110));
  // Village visit reward.
  if (G.grid[ty][tx] === 'V' && u.side === 'player' && !G.visitedVillages.has(key(tx, ty))) {
    G.visitedVillages.add(key(tx, ty)); G.gold += 150;
    u.hp = Math.min(u.maxHp, u.hp + 8);
    floater(u, '🏠 +150🪙', '#fde047'); log(`${u.name} visited the village: +150 gold`); sfx.coin();
  }
  return true;
}
// Forecast from the tile the attacker will stand on after moving to attackSpot,
// with the move distance it will have travelled — identical to the real attack.
function showForecast(att, def, art = null, spot = null) {
  spot = spot || attackSpot(att, def, art) || [att.x, att.y];
  const movedTiles = att.hasMoved ? att.movedTiles
    : (G.currentRange?.dist.get(key(spot[0], spot[1])) ?? att.movedTiles);
  const p = previewAttack(att, def, G.grid, G.units, { art, spot, movedTiles });
  G.forecast = { att, def, f: p.f, c: p.c, splash: p.splash, link: p.link,
                 artName: art ? SKILLS[art].name : null };
}

// ---------- combat actions ----------
async function doAttack(att, def, art = null) {
  if (!canAttack(att) && att.side === 'player') return; // Canto: move only, no 2nd attack
  G.busy = true;
  if (art === 'fireball' || art === 'frostNova' || art === 'volley') {
    const [x0, y0] = tileCenter(att.x, att.y), [x1, y1] = tileCenter(def.x, def.y);
    G.effects.push({ kind: art, x0, y0, x1, y1, born: performance.now(), dur: 700 });
  }
  const [ax, ay] = tileCenter(att.x, att.y), [dx, dy] = tileCenter(def.x, def.y);
  att.anim = { x0: ax, y0: ay, x1: ax + (dx - ax) * 0.35, y1: ay + (dy - ay) * 0.35, born: performance.now(), dur: 150 };
  await sleep(170);
  const events = resolveAttack(att, def, G.grid, G.units, rng, { art });
  // Splash / around arts hit neighbours too (no counter).
  const skill = art ? SKILLS[art] : null;
  if (skill && (skill.splash || skill.around)) {
    const extra = G.units.filter(e => e.side !== att.side && e.hp > 0 && e !== def &&
      (skill.around ? manhattan(e, att) === 1 : manhattan(e, def) === 1));
    for (const e of extra) events.push(...resolveAttack(att, e, G.grid, G.units, rng, { art, noCounter: true }));
  }
  if (skill?.selfBuff) att.statuses.guard = 2;
  if (art === 'shieldBash' && def.hp > 0) { // push away (bounds-checked: board edge = no push)
    const dest = pushTile(G.grid, G.units, att, def);
    if (dest) { def.x = dest[0]; def.y = dest[1]; }
  }
  for (const ev of events) {
    floater(ev.def, ev.text, ev.type === 'miss' ? '#cbd5e1' : ev.crit ? '#fbbf24' : '#fca5a5');
    if (ev.type === 'hit') ev.crit ? sfx.crit() : sfx.hit();
    if (ev.type === 'miss') sfx.miss();
    if (ev.type === 'death') { sfx.death(); log(`${ev.def.name} is down!`); awardKill(ev.att, ev.def); }
  }
  checkBossPhase(def); checkBossPhase(att);
  att.acted = true; G.forecast = null; G.confirmTarget = null; G.skillMode = false; G.skillArt = null;
  // Canto: cavalier rides away after attacking — movement only, never a 2nd attack.
  if (att.side === 'player' && att.passive === 'swiftHooves' && att.hp > 0 && !att.cantoUsed) {
    beginCanto(att);
    G.selected = att; refreshRanges();
    G.guide = `${att.name} can ride away (Canto) — move only, then Wait.`;
  } else if (G.selected === att) { G.selected = null; G.moveTiles = null; G.attackTiles = null; }
  G.busy = false;
  checkEnd();
}
function awardKill(att, def) {
  if (att.side === 'player' && def.side === 'enemy') {
    G.kills++;
    const gold = Math.round((def.phase ? 200 : 35) * DIFFICULTIES[G.difficulty].goldMul);
    G.gold += gold; floater(att, `+${gold}🪙`, '#fde047');
    if (gainXp(att, def.phase ? 60 : 34)) { floater(att, 'LEVEL UP!', '#4ade80'); log(`${att.name} reached level ${att.level}!`); }
  }
}
function checkBossPhase(u) {
  if (!u.phase || u.phaseDone || u.hp <= 0 || u.hp > u.maxHp / 2) return;
  u.phaseDone = true;
  if (u.phase === 'enrage') { u.atk += 5; u.move += 1; u.movePts += 1; floater(u, '😡 ENRAGE!', '#f87171'); log(`${u.name} enrages! +5 ATK`); }
  if (u.phase === 'summon') {
    let spawned = 0;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = u.x + dx, y = u.y + dy;
      if (spawned >= 2) break;
      if (isFreeTile(G.grid, G.units, x, y)) { // bounds-checked: boss at board edge is safe
        G.units.push(makeFoe('skeleton', x, y)); spawned++;
      }
    }
    floater(u, '💀 RISE!', '#c4b5fd'); log(`${u.name} summons skeletons!`);
  }
  if (u.quote) log(`“${u.quote}”`);
}
async function doSkill(u, art = u.art) {
  if (!canAttack(u)) return; // Canto move-only units cannot use skills either
  const skill = SKILLS[art];
  if (skill.rally || skill.auraBuff) {
    const targets = G.units.filter(a => a.side === 'player' && a.hp > 0 && a !== u &&
      manhattan(a, u) <= (skill.rally ? 1 : 2));
    for (const a of targets) {
      if (skill.rally) { a.statuses.rally = 2; a.acted = false; a.cantoMoveOnly = false; floater(a, '🎵 RALLY!', '#f9a8d4'); }
      else { a.buffAtk = Math.max(a.buffAtk || 0, 2); floater(a, '📣 WAR CRY +2', '#fca5a5'); } // War Cry: +2 ATK this turn
    }
    u.acted = true; G.selected = null; G.moveTiles = null; G.attackTiles = null; sfx.heal();
    log(skill.rally ? `${u.name} plays Rally Song!` : `${u.name} shouts a War Cry!`); checkEnd(); return;
  }
  if (skill.around) {
    const foes = G.units.filter(e => e.side === 'enemy' && e.hp > 0 && manhattan(e, u) === 1);
    if (!foes.length) { G.guide = 'No enemy beside you — move adjacent first, then use the skill.'; return; }
    await doAttack(u, foes[0], art); return;
  }
  const turningOff = G.skillMode && G.skillArt === art;
  G.skillMode = !turningOff; G.skillArt = turningOff ? null : art; G.confirmTarget = null; G.forecast = null;
  refreshRanges();
  G.guide = G.skillMode ? `${skill.icon} ${skill.name}: click a target. ${skill.desc}` : 'Skill cancelled.';
  sfx.select();
}
async function doHeal(healer, target) {
  const amount = Math.min(14, target.maxHp - target.hp);
  target.hp += amount; floater(target, `✚ +${amount}`, '#4ade80'); sfx.heal();
  log(`${healer.name} mends ${target.name} (+${amount})`);
  if (gainXp(healer, 20)) floater(healer, 'LEVEL UP!', '#4ade80');
  healer.acted = true; G.selected = null; G.moveTiles = null; G.attackTiles = null; G.skillMode = false;
  checkEnd();
}

// ---------- turn flow ----------
async function endTurn() {
  if (G.busy || G.phase !== 'player' || G.mode !== 'battle') return;
  G.selected = null; G.moveTiles = null; G.attackTiles = null; G.forecast = null;
  // Escort NPC walks toward the exit.
  const npc = G.units.find(u => u.side === 'npc' && u.hp > 0);
  if (npc && G.map.exit) {
    for (let step = 0; step < 3; step++) {
      const [ex, ey] = G.map.exit;
      if (npc.x === ex && npc.y === ey) break;
      const opts = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx, dy]) => [npc.x + dx, npc.y + dy])
        .filter(([x, y]) => isFreeTile(G.grid, G.units, x, y)) // bounds-checked near the exit
        .sort((a, b) => (Math.abs(a[0]-ex)+Math.abs(a[1]-ey)) - (Math.abs(b[0]-ex)+Math.abs(b[1]-ey)));
      if (opts.length && Math.abs(opts[0][0]-ex)+Math.abs(opts[0][1]-ey) < Math.abs(npc.x-ex)+Math.abs(npc.y-ey)) {
        npc.x = opts[0][0]; npc.y = opts[0][1];
      } else break;
    }
    if (checkEnd()) return;
  }
  G.phase = 'enemy'; G.guide = 'Enemy turn — hold the line!'; showBanner('🔴 ENEMY TURN', '#f87171'); sfx.turn();
  await sleep(650);
  for (const foe of G.units.filter(u => u.side === 'enemy' && u.hp > 0)) {
    if (G.mode !== 'battle') return;
    startOfTurn(foe);
    if (foe.hp <= 0) continue;
    const action = chooseAction(foe, G.grid, G.units, rng);
    if (action.moveTo && (action.moveTo[0] !== foe.x || action.moveTo[1] !== foe.y)) {
      foe.hasMoved = false; await moveUnit(foe, action.moveTo[0], action.moveTo[1]);
    }
    if (action.type === 'attack' && action.target.hp > 0) await doAttack(foe, action.target);
    else if (action.type === 'heal' && action.target.hp > 0) {
      const amt = Math.min(12, action.target.maxHp - action.target.hp);
      action.target.hp += amt; floater(action.target, `✚ +${amt}`, '#4ade80'); sfx.heal();
    }
    await sleep(220);
    if (checkEnd()) return;
  }
  G.turn++; G.phase = 'player';
  for (const u of G.units.filter(u => u.side === 'player' && u.hp > 0)) {
    startOfTurn(u); u.acted = false; u.hasMoved = false; u.cantoUsed = false; u.cantoMoveOnly = false; u.movedTiles = 0;
    // Field medic aura.
    if (u.passive === 'fieldMedic') for (const a of G.units.filter(o => o.side === 'player' && o.hp > 0 && manhattan(o, u) === 1))
      a.hp = Math.min(a.maxHp, a.hp + 3);
  }
  G.guide = 'Your turn — click a BLUE hero → move → attack!';
  showBanner(`🔵 YOUR TURN · Round ${G.turn}`, '#7dd3fc'); sfx.turn();
  checkEnd();
}
function startOfTurn(u) {
  for (const line of tickStatuses(u, terrainAt(G.grid, u.x, u.y))) log(line);
  if (u.hp <= 0) { floater(u, 'KO!', '#f87171'); log(`${u.name} succumbs!`); }
}
function checkEnd() {
  if (G.mode !== 'battle') return true;
  const heroes = G.units.filter(u => u.side === 'player' && u.hp > 0);
  const foes = G.units.filter(u => u.side === 'enemy' && u.hp > 0);
  const npc = G.units.find(u => u.side === 'npc');
  let won = false, lost = false, msg = '';
  if (!heroes.length) { lost = true; msg = 'The banner has fallen…'; }
  else if (npc && npc.hp <= 0) { lost = true; msg = 'Miller Tam did not make it.'; }
  else if (G.map.objective === 'rout' && !foes.length) { won = true; msg = 'Every foe routed!'; }
  else if (G.map.objective === 'boss' && !foes.some(f => f.phase)) { won = true; msg = 'The boss is defeated!'; }
  else if (G.map.objective === 'seize' && heroes.some(h => h.x === G.map.seize[0] && h.y === G.map.seize[1])) { won = true; msg = 'Fort seized!'; }
  else if (G.map.objective === 'escort' && npc && npc.x === G.map.exit[0] && npc.y === G.map.exit[1]) { won = true; msg = 'Tam reached safety!'; }
  else if (G.map.objective === 'defend' && (G.turn > G.map.turns || !foes.length)) { won = true; msg = 'You held the line!'; }
  if (!won && !lost) return false;
  // Persist roster progress (wounded heroes return at half HP after camp).
  for (const r of G.roster) {
    const u = G.units.find(x => x.side === 'player' && x.name === r.name);
    if (u) { r.level = u.level; r.hpFrac = u.hp > 0 ? Math.max(0.5, u.hp / u.maxHp) : 0.5; }
  }
  if (won) {
    const reward = Math.round(150 * DIFFICULTIES[G.difficulty].goldMul);
    G.gold += reward; sfx.win();
    G.endMsg = `${msg}  +${reward}🪙 reward`;
  } else { sfx.lose(); G.endMsg = msg; }
  G.endStats = `${G.map.name} · ${G.turn} rounds · ${G.kills} foes felled · ${heroes.length} heroes standing · 🪙 ${G.gold}`;
  G.mode = won ? 'won' : 'lost';
  save();
  return true;
}
function toCamp() {
  G.mode = 'camp';
  G.nextMapName = G.skirmishSeed !== null ? MAPS[G.mapIndex].name
    : MAPS[Math.min(G.mapIndex + 1, MAPS.length - 1)].name;
  G.campMsg = 'Victory! Rest, shop, recruit.';
  G.rosterNames = G.roster.map(r => `${r.name} Lv${r.level}`).join(' · ');
  save();
}
function buy(id) {
  const item = SHOP.find(s => s.id === id);
  if (!item || G.gold < item.cost) return;
  if (id === 'recruit' && !RECRUIT_POOL.some(([n]) => !G.roster.some(r => r.name === n))) { G.campMsg = 'No more recruits available.'; return; }
  G.gold -= item.cost; sfx.coin();
  const weakest = keyName => [...G.roster].sort((a, b) =>
    (CLASSES[a.classId][keyName] + (a.bonus[keyName] || 0)) - (CLASSES[b.classId][keyName] + (b.bonus[keyName] || 0)))[0];
  if (id === 'tonic') { G.roster.forEach(r => r.hpFrac = Math.min(1, (r.hpFrac ?? 1) + 0.4)); G.campMsg = 'Tonic shared — party healed.'; }
  if (id === 'fullHeal') { G.roster.forEach(r => r.hpFrac = 1); G.campMsg = 'Camp feast — everyone fully healed!'; }
  if (id === 'whetstone') { const r = weakest('atk'); r.bonus.atk = (r.bonus.atk || 0) + 1; G.campMsg = `${r.name} +1 ATK.`; }
  if (id === 'shield') { const r = weakest('def'); r.bonus.def = (r.bonus.def || 0) + 1; G.campMsg = `${r.name} +1 DEF.`; }
  if (id === 'boots') { const r = weakest('move'); r.bonus.move = (r.bonus.move || 0) + 1; G.campMsg = `${r.name} +1 MOVE.`; }
  if (id === 'heart') { const r = weakest('hp'); r.bonus.maxHp = (r.bonus.maxHp || 0) + 4; G.campMsg = `${r.name} +4 max HP.`; }
  if (id === 'recruit') {
    const [name, cls] = RECRUIT_POOL.find(([n]) => !G.roster.some(r => r.name === n));
    G.roster.push({ name, classId: cls, level: Math.max(1, G.mapIndex), bonus: {} });
    G.campMsg = G.roster.length <= 10
      ? `${name} the ${CLASSES[cls].name} joins — deploys next battle!`
      : `${name} the ${CLASSES[cls].name} joins the bench (first 10 deploy).`;
    G.rosterNames = G.roster.map(r => `${r.name} Lv${r.level}`).join(' · ');
  }
  save();
}

// ---------- input ----------
function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const px = (e.clientX - r.left) * 1280 / r.width, py = (e.clientY - r.top) * 720 / r.height;
  return { px, py, tx: Math.floor((px - OX) / TILE), ty: Math.floor((py - OY) / TILE) };
}
canvas.addEventListener('mousemove', e => {
  const { tx, ty } = tileFromEvent(e);
  if (tx < 0 || ty < 0 || tx >= 14 || ty >= 10) { G.hoverUnit = null; G.path = null; return; }
  G.cursor = [tx, ty];
  G.hoverUnit = G.units.find(u => u.hp > 0 && u.x === tx && u.y === ty) || null;
  const u = G.selected;
  G.path = u && !u.hasMoved && G.moveTiles?.has(key(tx, ty)) ? pathTo(G.currentRange, u, tx, ty) : null;
  const art = G.skillMode ? G.skillArt : null;
  const spot = u && canAttack(u) && G.hoverUnit && G.hoverUnit.side === 'enemy'
    ? attackSpot(u, G.hoverUnit, art) : null;
  if (spot) showForecast(u, G.hoverUnit, art, spot);
  else if (!G.confirmTarget) G.forecast = null;
});
canvas.addEventListener('click', async e => {
  const { px, py, tx, ty } = tileFromEvent(e);
  const btn = G.buttons.find(b => b.enabled && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
  if (btn) return onButton(btn.id);
  if (G.mode !== 'battle' || G.phase !== 'player' || G.busy) return;
  if (tx < 0 || ty < 0 || tx >= 14 || ty >= 10) return;
  await clickTile(tx, ty);
});
async function clickTile(tx, ty) {
  const clicked = G.units.find(u => u.hp > 0 && u.x === tx && u.y === ty);
  const u = G.selected;
  if (u && !u.acted) {
    // Attack / skill target?
    if (clicked && clicked.side !== 'player' && clicked.side !== 'npc') {
      if (u.cantoMoveOnly) { G.guide = 'Canto: move only — no second attack. Move, then Wait.'; return; }
      if (u.weapon === 'staff' && !G.skillMode) { G.guide = 'Staves mend allies — use Mend on a hero.'; return; }
      const art = G.skillMode ? G.skillArt : null;
      if (art && SKILLS[art].heal) { /* fallthrough */ }
      else {
        const spot = attackSpot(u, clicked, art);
        if (spot) {
          if (spot[0] !== u.x || spot[1] !== u.y) { await moveUnit(u, spot[0], spot[1]); refreshRanges(); }
          if (G.confirmTarget === clicked && G.confirmArt === art) { await doAttack(u, clicked, art); return; }
          G.confirmTarget = clicked; G.confirmArt = art; showForecast(u, clicked, art);
          G.guide = `Forecast shown — click ${clicked.name} again to ${art ? SKILLS[art].name : 'attack'}! (Esc to cancel)`;
          return;
        }
        G.guide = `${clicked.name} is out of range — move closer first.`;
        return;
      }
    }
    if (clicked && clicked.side === 'player' && G.skillMode && SKILLS[G.skillArt]?.heal) {
      const spot = attackSpot(u, clicked, G.skillArt);
      if (spot) { if (spot[0] !== u.x || spot[1] !== u.y) await moveUnit(u, spot[0], spot[1]); await doHeal(u, clicked); return; }
    }
    if (clicked && clicked.side === 'player' && clicked !== u && !clicked.acted) { select(clicked); return; }
    if (!clicked && G.moveTiles?.has(key(tx, ty)) && !(tx === u.x && ty === u.y)) {
      await moveUnit(u, tx, ty); G.confirmTarget = null; refreshRanges();
      const foes = G.units.filter(f => f.side === 'enemy' && f.hp > 0 && canHit(u, f, G.grid));
      G.guide = foes.length ? 'Now click a RED foe to attack — or Wait / Skill.'
        : 'Moved. No foe in range — Wait, or End Turn.';
      checkEnd(); return;
    }
    if (clicked === u) { G.guide = 'Click a BLUE tile to move, a RED foe to attack, or Wait.'; return; }
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) select(clicked);
  else if (clicked) { G.hoverUnit = clicked; sfx.select(); }
}
function onButton(id) {
  if (id === 'endTurn') return endTurn();
  // Never interrupt the enemy phase / a running animation with Help or Skirmish.
  if (id === 'help') { if (!canOpenHelp(G)) return; G.prevMode = G.mode; G.mode = 'help'; return; }
  if (id === 'closeHelp') { G.mode = G.prevMode || 'battle'; return; }
  if (id === 'mute') { G.muted = toggleMute(); return; }
  if (id === 'wait' && G.selected) {
    G.selected.acted = true; G.selected.cantoMoveOnly = false;
    G.selected = null; G.moveTiles = null; G.attackTiles = null;
    G.forecast = null; G.skillMode = false; G.skillArt = null; sfx.select(); checkEnd(); return;
  }
  if (id === 'skill' && G.selected) return doSkill(G.selected, G.selected.art);
  if (id === 'skill2' && G.selected?.art2) return doSkill(G.selected, G.selected.art2);
  if (id === 'skirmish') {
    if (!canStartSkirmish(G)) return;
    G.skirmishSeed = 1 + Math.floor(Math.random() * 99999);
    startBattle(generateSkirmish(G.skirmishSeed), true); return;
  }
  if (id === 'toCamp') return toCamp();
  if (id === 'nextBattle') {
    if (G.skirmishSeed !== null) { G.skirmishSeed = null; startBattle(MAPS[G.mapIndex]); }
    else { G.mapIndex = Math.min(G.mapIndex + 1, MAPS.length - 1); startBattle(MAPS[G.mapIndex]); }
    save(); return;
  }
  if (id === 'retry') { startBattle(G.map); return; }
  if (id === 'restart') {
    G.mapIndex = 0; G.gold = 300; G.roster = freshRoster(); G.skirmishSeed = null;
    startBattle(MAPS[0]); save(); return;
  }
  if (id.startsWith('buy:')) return buy(id.slice(4));
  if (id.startsWith('diff:')) { G.difficulty = id.slice(5); save(); return; }
}
window.addEventListener('keydown', async e => {
  const k = e.key.toLowerCase();
  if (k === 'e') return endTurn();
  if (k === 'm') { G.muted = toggleMute(); return; }
  if (k === 'h') { // Help never interrupts the enemy phase / animations.
    if (G.mode === 'help') { G.mode = G.prevMode || 'battle'; return; }
    if (!canOpenHelp(G)) return;
    G.prevMode = G.mode; G.mode = 'help'; return;
  }
  if (k === 'escape') { G.selected = null; G.moveTiles = null; G.attackTiles = null; G.forecast = null; G.skillMode = false; G.skillArt = null; G.confirmTarget = null; return; }
  if (k === 'tab') {
    e.preventDefault();
    if (G.mode !== 'battle' || G.phase !== 'player' || G.busy) return;
    const ready = G.units.filter(u => u.side === 'player' && u.hp > 0 && !u.acted);
    if (ready.length) select(ready[(ready.indexOf(G.selected) + 1) % ready.length]);
    return;
  }
  const dirs = { arrowup:[0,-1], w:[0,-1], arrowdown:[0,1], s:[0,1], arrowleft:[-1,0], a:[-1,0], arrowright:[1,0], d:[1,0] };
  if (dirs[k]) { G.cursor = [Math.max(0, Math.min(13, G.cursor[0] + dirs[k][0])),
                             Math.max(0, Math.min(9, G.cursor[1] + dirs[k][1]))]; return; }
  if (k === 'enter' || k === ' ') { e.preventDefault(); if (G.mode === 'battle' && G.phase === 'player' && !G.busy) await clickTile(...G.cursor); }
});

// ---------- screenshot scenes (deterministic, real game state) ----------
function setupShot(n) {
  rng = seededRng(42);
  G.roster = freshRoster(); G.gold = 640;
  if (n === '1') {
    startBattle(MAPS[0]);
    const archer = G.units.find(u => u.name === 'Wren');
    const gob = G.units.find(u => u.side === 'enemy'); gob.x = 6; gob.y = 3;
    const wolf = G.units.filter(u => u.side === 'enemy')[2]; wolf.x = 7; wolf.y = 5;
    select(archer); showForecast(archer, gob);
    G.guide = 'Click a BLUE hero → move → attack the RED foes!';
    log('Wren lines up a shot across the ford…');
  } else if (n === '2') {
    G.mapIndex = 5; startBattle(MAPS[5]);
    const mage = G.units.find(u => u.name === 'Mira'); mage.x = 5; mage.y = 4; mage.level = 4;
    const wraith = G.units.find(u => u.typeId === 'wraith'); wraith.x = 7; wraith.y = 4; wraith.hp = 13;
    G.units.find(u => u.name === 'Aldric').x = 5; G.units.find(u => u.name === 'Aldric').y = 5;
    const skel = G.units.find(u => u.typeId === 'skeleton'); skel.x = 7; skel.y = 5; skel.statuses.poison = 2;
    select(mage); G.skillMode = true; G.skillArt = 'fireball'; refreshRanges();
    showForecast(mage, wraith, 'fireball');
    const [fx0, fy0] = tileCenter(mage.x, mage.y), [fx1, fy1] = tileCenter(wraith.x, wraith.y);
    G.effects.push({ kind: 'fireball', x0: fx0, y0: fy0, x1: fx1, y1: fy1, born: performance.now(), dur: 100000, t: 0.72 });
    G.guide = '🔥 Fireball: splash damage + Burn — click the Wraith again!';
    log('Mira channels a Fireball in the Wraithwood…');
  } else if (n === '3') {
    startBattle(MAPS[1]); G.mapIndex = 1; toCamp();
    G.campMsg = 'Grukk defeated! Rest, shop, recruit.';
  } else if (n === '4') {
    G.mapIndex = 11; G.roster.forEach(r => r.level = 7); G.roster.find(r => r.name === 'Hilde').bonus = { atk: 7 };
    startBattle(MAPS[11]);
    const fighter = G.units.find(u => u.name === 'Hilde'); fighter.x = 10; fighter.y = 5;
    const lord = G.units.find(u => u.typeId === 'ashenLord'); lord.hp = 41;
    const troll = G.units.find(u => u.typeId === 'troll'); troll.x = 12; troll.y = 4; // keep the boss unobscured
    const knight = G.units.find(u => u.name === 'Aldric'); knight.x = 9; knight.y = 4;
    const cleric = G.units.find(u => u.name === 'Sella'); cleric.x = 8; cleric.y = 6;
    select(fighter); showForecast(fighter, lord);
    G.guide = 'Final battle — break the Ashen Lord!';
    log('“Ember Banner… come and burn.”');
  }
  G.banner = null;
}

// ---------- boot & render loop ----------
load();
if (SHOT) setupShot(SHOT); else startBattle(MAPS[G.mapIndex]);
G.muted = isMuted();
let frames = 0;
function frame(time) {
  ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, 1280, 720);
  drawBoard(ctx, G, time);
  drawUnits(ctx, G, time);
  drawUI(ctx, G);
  G.floaters = G.floaters.filter(f => time - f.born < 1150);
  G.effects = G.effects.filter(fx => fx.t !== undefined || time - fx.born < fx.dur);
  if (++frames === 12) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
