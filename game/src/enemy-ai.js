// enemy-ai.js — scored target selection. Every reachable tile × every target is scored:
// kills > expected damage > finishing weak units, minus counter risk and exposure to player threat.
// Guards hold their tile unless a target is in reach; snipers prefer max range; support heals.
import { movementRange, manhattan, terrainAt, key } from './pathfinding.js';
import { forecast, rangeOf } from './combat.js';

export function chooseAction(unit, grid, units, rng = Math.random) {
  const foes = units.filter(u => u.side !== unit.side && u.hp > 0);
  const allies = units.filter(u => u.side === unit.side && u.hp > 0);
  if (!foes.length) return { type: 'wait' };
  // Support: heal the most wounded ally in reach instead of attacking.
  if (unit.behaviour === 'support') {
    const hurt = allies.filter(a => a !== unit && a.hp < a.maxHp * 0.6).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt && manhattan(unit, hurt) <= unit.move + 2) {
      const spot = bestTileToward(unit, grid, units, hurt, 2);
      if (spot) return { type: 'heal', moveTo: spot, target: hurt };
    }
  }
  if (unit.weapon === 'staff') return { type: 'wait' }; // staves mend, never harm
  const range = movementRange(unit, grid, units);
  let tiles = [...range.endable.keys()].map(k => k.split(',').map(Number));
  if (unit.behaviour === 'guard' || unit.behaviour === 'boss' && unit.phase === 'enrage' && unit.hp > unit.maxHp / 2) {
    // Guards only shuffle if they can hit someone from a nearby tile.
    const canHitSomewhere = tiles.some(([x, y]) => foes.some(f => inRangeFrom(unit, grid, x, y, f)));
    if (!canHitSomewhere && unit.behaviour === 'guard') return { type: 'wait' };
  }
  let best = null;
  for (const [x, y] of tiles) {
    const saved = { x: unit.x, y: unit.y, movedTiles: unit.movedTiles };
    unit.x = x; unit.y = y; unit.movedTiles = range.dist.get(key(x, y)) || 0;
    for (const foe of foes) {
      if (!inRangeFrom(unit, grid, x, y, foe)) continue;
      const f = forecast(unit, foe, grid, units);
      let score = f.total * (f.hit / 100) * 3;
      if (f.kill) score += 60;
      score += (1 - foe.hp / foe.maxHp) * 18;              // finish the wounded
      if (foe.side === 'npc') score += 35;                  // hunt the escort target
      if (foe.passive === 'fieldMedic' || foe.weapon === 'staff') score += 12; // kill the healer
      const counter = foe.hp > f.total && manhattan(unit, foe) >= foe.range[0] && manhattan(unit, foe) <= foe.range[1];
      if (counter) score -= forecast(foe, unit, grid, units).total * 1.6;      // don't suicide
      score += terrainAt(grid, x, y).avoid * 0.25 + terrainAt(grid, x, y).def * 2; // prefer cover
      if (unit.behaviour === 'sniper') score += manhattan(unit, foe) * 2;      // keep distance
      score += rng() * 2;
      if (!best || score > best.score) best = { type: 'attack', moveTo: [x, y], target: foe, score };
    }
    unit.x = saved.x; unit.y = saved.y; unit.movedTiles = saved.movedTiles;
  }
  if (best) return best;
  // No attack available: advance toward the nearest foe (guards stay put).
  if (unit.behaviour === 'guard') return { type: 'wait' };
  const target = foes.sort((a, b) => manhattan(unit, a) - manhattan(unit, b))[0];
  const spot = bestTileToward(unit, grid, units, target, unit.range[1]);
  return spot ? { type: 'move', moveTo: spot } : { type: 'wait' };
}
function inRangeFrom(unit, grid, x, y, foe) {
  const saved = { x: unit.x, y: unit.y }; unit.x = x; unit.y = y;
  const [lo, hi] = rangeOf(unit, grid);
  const d = manhattan(unit, foe);
  unit.x = saved.x; unit.y = saved.y;
  return d >= lo && d <= hi;
}
function bestTileToward(unit, grid, units, target, wantDist) {
  const range = movementRange(unit, grid, units);
  let best = null, bestScore = -1e9;
  for (const k of range.endable.keys()) {
    const [x, y] = k.split(',').map(Number);
    const d = Math.abs(x - target.x) + Math.abs(y - target.y);
    const score = -Math.abs(d - wantDist) * 4 - d + terrainAt(grid, x, y).avoid * 0.2;
    if (score > bestScore) { bestScore = score; best = [x, y]; }
  }
  return best;
}
