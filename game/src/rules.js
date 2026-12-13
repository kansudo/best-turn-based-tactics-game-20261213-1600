// rules.js — pure, testable turn-flow rules shared by main.js and the test suite.
import { TERRAIN } from './data-maps.js';
import { inBounds } from './pathfinding.js';

// A tile a unit may be pushed / summoned / escorted onto: in bounds, passable, unoccupied.
// (Board-edge pushes used to index TERRAIN[undefined] and soft-lock the battle.)
export function isFreeTile(grid, units, x, y) {
  return inBounds(grid, x, y) && TERRAIN[grid[y][x]].cost < 99 &&
    !units.some(u => u.hp > 0 && u.x === x && u.y === y);
}
// Shield Bash push destination, or null when the push is blocked (incl. board edge).
export function pushTile(grid, units, att, def) {
  const px = def.x + Math.sign(def.x - att.x), py = def.y + Math.sign(def.y - att.y);
  return isFreeTile(grid, units, px, py) ? [px, py] : null;
}
// Help / Skirmish must never interrupt the enemy phase or a running animation:
// opening them mid-enemy-turn used to corrupt the turn flow.
export const canOpenHelp = G => G.mode !== 'help' && !G.busy &&
  !(G.mode === 'battle' && G.phase !== 'player');
export const canStartSkirmish = G => G.mode !== 'help' && !G.busy &&
  !(G.mode === 'battle' && G.phase !== 'player');
// Canto (Swift Hooves): after attacking, the cavalier may move again — move ONLY.
// cantoMoveOnly blocks any second attack/skill until Wait or the next turn.
export function beginCanto(u) {
  u.cantoUsed = true; u.cantoMoveOnly = true;
  u.acted = false; u.hasMoved = false; u.movePts = 4;
}
export const canAttack = u => !!u && !u.acted && !u.cantoMoveOnly;
