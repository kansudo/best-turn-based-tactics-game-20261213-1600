// combat.js — forecast (shown before you commit) and resolution (with reasons for misses).
import { terrainAt, manhattan } from './pathfinding.js';
import { effAtk, effDef, effRes } from './units.js';
import { WEAPON_TRIANGLE } from './data-classes.js';
import { SKILLS } from './data-skills.js';

export function rangeOf(unit, grid) {
  let [lo, hi] = unit.range;
  if (unit.passive === 'spearReach') { lo = Math.min(lo, 1); hi = Math.max(hi, 2); }
  const t = terrainAt(grid, unit.x, unit.y);
  const bonus = t.rangeBonus && (unit.weapon === 'bow' || unit.weapon === 'tome') ? 1 : 0;
  return [lo, hi + bonus];
}
export const canHit = (att, def, grid) => { const [lo, hi] = rangeOf(att, grid); const d = manhattan(att, def); return d >= lo && d <= hi; };

// Forecast one strike. opts: {art} skill id or null. All bonuses (weapon arts,
// Inspiring, Pack Hunter…) are derived from `units` so preview == resolution.
export function forecast(att, def, grid, units, opts = {}) {
  const art = opts.art ? SKILLS[opts.art] : null;
  const terrain = terrainAt(grid, def.x, def.y);
  if (att.weapon === 'staff') // Staff: Mercy — staves mend allies, never harm foes.
    return { dmg: 0, strikes: 1, total: 0, hit: 100, crit: 0, kill: false,
             avoid: terrain.avoid, terrainName: terrain.name, magic: false, staff: true };
  const magic = att.weapon === 'tome'; // Tome: Elemental — targets RES, not DEF.
  let power = effAtk(att) + (art?.power || 0);
  if (art?.needsMove && att.movedTiles < art.needsMove) power -= art.power; // charge needs a run-up
  if (art?.flank && !units.some(u => u.side === att.side && u !== att && u.hp > 0 && manhattan(u, def) === 1)) power -= art.power;
  if (WEAPON_TRIANGLE[att.weapon] === def.weapon) power += 2;
  if (WEAPON_TRIANGLE[def.weapon] === att.weapon) power -= 2;
  // Weapon arts stack with the triangle: Axe: Sunder / Lance: Piercer.
  if (att.weapon === 'axe' && def.weapon === 'lance') power += 2;
  if (att.weapon === 'lance' && def.weapon === 'sword') power += 2;
  if (att.passive === 'shadowStep' && def.statuses.poison) power += 3; // poisoned foes take +3
  if (att.passive === 'packHunter' && units.some(u => u.side === att.side && u !== att && u.hp > 0 &&
      u.typeId === 'wolf' && manhattan(u, att) === 1)) power += 3; // beside another wolf only
  let guard = magic ? effRes(def) : effDef(def);
  if (att.passive === 'arcaneFocus' && magic) guard = Math.floor(guard / 2);
  if (!magic && def.passive === 'stoneSkin') guard += 4;
  guard += magic ? terrain.res : terrain.def;
  const dmg = Math.max(0, power - guard);
  let hit = 88 + (att.spd - def.spd) * 2;
  // Inspiring: +10 hit only when an Inspiring ally (the Bard) stands beside the attacker.
  if (units.some(u => u.side === att.side && u !== att && u.hp > 0 &&
      u.passive === 'inspiring' && manhattan(u, att) === 1)) hit += 10;
  if (att.weapon === 'sword' && def.weapon === 'axe') hit += 10; // Sword: Duelist
  if (terrainAt(grid, att.x, att.y).rangeBonus) hit += 10;
  if (att.passive === 'deadeye' && manhattan(att, def) >= 3) hit += 15;
  const avoid = (art?.ignoreTerrain ? 0 : terrain.avoid) + (def.passive === 'phaseShift' ? 25 : 0)
    + (def.passive === 'shadowStep' && grid[def.y]?.[def.x] === 'F' ? 20 : 0);
  hit = Math.max(5, Math.min(100, hit - avoid));
  let crit = 5 + Math.max(0, att.spd - def.spd);
  if (att.passive === 'deadeye' && manhattan(att, def) >= 3) crit += 10;
  const strikes = att.weapon === 'claw' ? 2 : (att.spd - def.spd >= 5 ? 2 : 1);
  const perStrike = att.weapon === 'claw' ? Math.ceil(dmg / 2) : dmg;
  return { dmg: perStrike, strikes, total: perStrike * strikes, hit, crit,
           kill: perStrike * strikes >= def.hp, avoid, terrainName: terrain.name, magic };
}
export function counterForecast(att, def, grid, units) {
  if (def.passive === 'siegeEngine' || att.passive === 'siegeEngine') return null;
  if (!canHit(def, att, grid)) return null;
  return forecast(def, att, grid, units);
}
// Resolve an attack; rng() in [0,1). Returns events for animation/log. Mutates hp/statuses.
export function resolveAttack(att, def, grid, units, rng, opts = {}) {
  const events = [];
  const f = forecast(att, def, grid, units, opts);
  const art = opts.art ? SKILLS[opts.art] : null;
  for (let i = 0; i < f.strikes && def.hp > 0; i++) {
    const roll = rng() * 100;
    if (roll < f.hit) {
      const crit = rng() * 100 < f.crit;
      const dealt = crit ? f.dmg * 2 : f.dmg;
      def.hp -= dealt;
      events.push({ type:'hit', att, def, dmg: dealt, crit, text: crit ? `CRIT ${dealt}!` : `${dealt}` });
      if (att.passive === 'lifeDrain') att.hp = Math.min(att.maxHp, att.hp + Math.floor(dealt / 2));
      if (def.passive === 'thorns' && manhattan(att, def) === 1) { att.hp -= 3; events.push({ type:'thorns', att: def, def: att, dmg: 3, text:'thorns 3' }); }
      // Dagger: Venom / Venom Fangs poison; Axe: Sunder may Break a lance user.
      const st = art?.status ||
        (att.passive === 'venomFangs' || (att.weapon === 'dagger' && rng() < 0.35) ? 'poison'
        : att.weapon === 'axe' && def.weapon === 'lance' && rng() < 0.35 ? 'break' : null);
      if (st && def.hp > 0) { def.statuses[st] = st === 'break' ? 2 : 3; events.push({ type:'status', att, def, text: st.toUpperCase() }); }
    } else {
      const why = f.avoid >= 20 ? `miss — ${f.terrainName} cover!` : f.avoid > 0 ? `miss — ${f.terrainName}` : 'miss';
      events.push({ type:'miss', att, def, dmg: 0, text: why });
    }
  }
  if (def.hp <= 0) events.push({ type:'death', att, def, text:'KO!' });
  // Counterattack if defender survived and can reach.
  if (def.hp > 0 && !opts.noCounter) {
    const c = counterForecast(att, def, grid, units);
    if (c) {
      const roll = rng() * 100;
      if (roll < c.hit) { att.hp -= c.dmg; events.push({ type:'counter', att: def, def: att, dmg: c.dmg, text:`counter ${c.dmg}` }); }
      else events.push({ type:'miss', att: def, def: att, dmg: 0, text:'counter miss' });
      if (att.hp <= 0) events.push({ type:'death', att: def, def: att, text:'KO!' });
    }
  }
  // Link attack: adjacent ally of attacker may chip in.
  const linker = att.weapon === 'staff' ? null
    : units.find(u => u.side === att.side && u !== att && u.hp > 0 && u.weapon !== 'staff' &&
        manhattan(u, def) === 1 && canHit(u, def, grid));
  if (linker && def.hp > 0 && rng() < 0.5) {
    const chip = Math.max(1, Math.floor(forecast(linker, def, grid, units).dmg / 2));
    def.hp -= chip; events.push({ type:'link', att: linker, def, dmg: chip, text:`link ${chip}` });
    if (def.hp <= 0) events.push({ type:'death', att: linker, def, text:'KO!' });
  }
  return events;
}
export function healAmount(healer) { return 14; }

// Hover/confirm preview: exactly what doAttack will resolve, simulated from the
// tile the attacker will stand on (`spot`, after moving) with the move distance
// it will have travelled — so Charge, hill range/hit and Inspiring adjacency all
// match the real attack. Splash/around extra targets and the possible link
// attack are included so no damage is hidden from the forecast box.
export function previewAttack(att, def, grid, units, opts = {}) {
  const spot = opts.spot || [att.x, att.y];
  const sim = { ...att, x: spot[0], y: spot[1],
                movedTiles: opts.movedTiles ?? att.movedTiles };
  const simUnits = units.map(u => u === att ? sim : u);
  const art = opts.art ? SKILLS[opts.art] : null;
  const f = forecast(sim, def, grid, simUnits, { art: opts.art });
  const c = counterForecast(sim, def, grid, simUnits);
  let splash = [];
  if (art && (art.splash || art.around)) {
    splash = simUnits
      .filter(e => e.side !== sim.side && e.hp > 0 && e !== def &&
        (art.around ? manhattan(e, sim) === 1 : manhattan(e, def) === 1))
      .map(e => ({ name: e.name, ...forecast(sim, e, grid, simUnits, { art: opts.art }) }));
  }
  let link = null;
  if (sim.weapon !== 'staff') {
    const linker = simUnits.find(u => u.side === sim.side && u !== sim && u.hp > 0 &&
      u.weapon !== 'staff' && manhattan(u, def) === 1 && canHit(u, def, grid));
    if (linker) link = { name: linker.name, chance: 50,
      chip: Math.max(1, Math.floor(forecast(linker, def, grid, simUnits).dmg / 2)) };
  }
  return { f, c, splash, link, spot };
}
