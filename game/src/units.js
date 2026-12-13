// units.js — build live unit objects from class / enemy data, level-ups, status ticks.
import { CLASSES } from './data-classes.js';
import { ALL_FOES } from './data-enemies.js';
let nextId = 1;
export function makeHero(name, classId, level = 1, bonus = {}) {
  const c = CLASSES[classId];
  const u = base(name, c, 'player');
  u.classId = classId; u.art = c.art; u.art2 = c.art2 || null; u.level = level; u.xp = 0;
  u.behaviour = c.weapon === 'staff' ? 'support' : 'chase';
  for (let i = 1; i < level; i++) growStats(u, c, true);
  for (const k of ['atk','def','res','spd','move','maxHp']) if (bonus[k]) u[k] += bonus[k];
  u.hp = u.maxHp; u.bonus = bonus;
  return u;
}
export function makeFoe(typeId, x, y, scale = 1) {
  const c = ALL_FOES[typeId];
  const u = base(c.name, c, 'enemy');
  u.typeId = typeId; u.behaviour = c.behaviour; u.phase = c.phase || null; u.quote = c.quote || '';
  u.x = x; u.y = y;
  if (scale !== 1) { u.maxHp = u.hp = Math.round(u.maxHp * scale); u.atk = Math.round(u.atk * (0.9 + scale / 10)); }
  return u;
}
function base(name, c, side) {
  return {
    id: nextId++, name, side, icon: c.icon, shape: c.shape, color: c.color,
    x: 0, y: 0, maxHp: c.hp, hp: c.hp, atk: c.atk, def: c.def, res: c.res, spd: c.spd,
    move: c.move, movePts: c.move, range: [...c.range], weapon: c.weapon,
    passive: c.passive || null, flying: c.passive === 'skyBorn',
    acted: false, hasMoved: false, cantoUsed: false, cantoMoveOnly: false,
    movedTiles: 0, statuses: {}, buffAtk: 0, phaseDone: false, level: 1, xp: 0,
  };
}
export function growStats(u, c, silent = false) {
  // Deterministic-ish growth: class-flavoured, +1s spread by level.
  u.maxHp += 2; u.hp = Math.min(u.maxHp, u.hp + 2);
  if (u.level % 2 === 0) u.atk += 1;
  if (u.level % 3 === 0) { u.def += 1; u.spd += 1; }
  if (u.level % 4 === 0) u.res += 1;
  if (!silent) u.level += 1;
}
export function gainXp(u, amount) {
  if (u.side !== 'player') return false;
  u.xp += amount;
  if (u.xp >= 100) { u.xp -= 100; growStats(u, CLASSES[u.classId]); return true; }
  return false;
}
// Turn-start ticks: poison/burn/swamp/fort/regeneration. Returns log lines.
export function tickStatuses(u, terrain) {
  const log = [];
  if (u.statuses.poison) { u.hp -= 5; log.push(`${u.name} poison -5`); dec(u, 'poison'); }
  if (u.statuses.burn) { u.hp -= 4; log.push(`${u.name} burn -4`); dec(u, 'burn'); }
  if (terrain.poison && !u.flying) { u.hp -= terrain.poison; log.push(`${u.name} swamp -${terrain.poison}`); }
  if (terrain.heal && u.hp > 0) { const h = Math.min(terrain.heal, u.maxHp - u.hp); if (h > 0) { u.hp += h; log.push(`${u.name} fort +${h}`); } }
  if (u.passive === 'regeneration' && u.hp > 0) u.hp = Math.min(u.maxHp, u.hp + 4);
  for (const s of ['break','slow','guard','rally']) if (u.statuses[s]) dec(u, s);
  u.movePts = Math.max(1, u.move - (u.statuses.slow ? 2 : 0));
  u.buffAtk = 0;
  return log;
}
function dec(u, s) { u.statuses[s] -= 1; if (u.statuses[s] <= 0) delete u.statuses[s]; }
export const effDef = u => u.def + (u.statuses.guard ? 4 : 0) - (u.statuses.break ? 3 : 0) + (u.passive === 'ironWall' && u.hp === u.maxHp ? 3 : 0);
export const effRes = u => u.res - (u.statuses.break ? 3 : 0);
export const effAtk = u => u.atk + (u.buffAtk || 0) + (u.statuses.rally ? 3 : 0) - (u.statuses.burn ? 2 : 0)
  + (u.passive === 'berserk' ? Math.floor((u.maxHp - u.hp) / 6) : 0);
