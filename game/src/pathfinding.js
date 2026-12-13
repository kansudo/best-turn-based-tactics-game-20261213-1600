// pathfinding.js — Dijkstra movement ranges and paths over terrain costs.
import { TERRAIN } from './data-maps.js';
export const key = (x, y) => x + ',' + y;
export const inBounds = (grid, x, y) => y >= 0 && y < grid.length && x >= 0 && x < grid[0].length;
export const terrainAt = (grid, x, y) => TERRAIN[grid[y]?.[x]] || TERRAIN['.']; // OOB-safe
export function moveCost(unit, grid, x, y) {
  const t = terrainAt(grid, x, y);
  if (unit.flying || unit.passive === 'phaseShift') return 1;
  return t.cost;
}
// All tiles unit can end on / pass through within its move points. Occupied tiles: allies pass, foes block.
export function movementRange(unit, grid, units) {
  const occ = new Map(units.filter(u => u.hp > 0).map(u => [key(u.x, u.y), u]));
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const pq = [[0, unit.x, unit.y]];
  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [d, x, y] = pq.shift();
    if (d > dist.get(key(x, y))) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(grid, nx, ny)) continue;
      const c = moveCost(unit, grid, nx, ny);
      if (c >= 99) continue;
      const o = occ.get(key(nx, ny));
      if (o && o.side !== unit.side) continue; // cannot pass through foes
      const nd = d + c;
      if (nd <= unit.movePts && nd < (dist.get(key(nx, ny)) ?? 99)) {
        dist.set(key(nx, ny), nd); prev.set(key(nx, ny), key(x, y)); pq.push([nd, nx, ny]);
      }
    }
  }
  // Cannot END on an occupied tile (except own start).
  const endable = new Map();
  for (const [k, d] of dist) {
    const o = occ.get(k);
    if (!o || o === unit) endable.set(k, d);
  }
  return { dist, endable, prev };
}
export function pathTo(range, unit, tx, ty) {
  const path = []; let k = key(tx, ty);
  if (!range.dist.has(k)) return null;
  while (k) { const [x, y] = k.split(',').map(Number); path.unshift([x, y]); k = range.prev.get(k); }
  return path;
}
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
// Tiles a unit could attack from any reachable tile (for the red danger overlay).
export function threatTiles(unit, grid, units) {
  const { endable } = movementRange(unit, grid, units);
  const out = new Set();
  const [rMin, rMax] = unit.range;
  for (const k of endable.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (let dy = -rMax; dy <= rMax; dy++) for (let dx = -rMax; dx <= rMax; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d >= rMin && d <= rMax && inBounds(grid, x + dx, y + dy)) out.add(key(x + dx, y + dy));
    }
  }
  return out;
}
