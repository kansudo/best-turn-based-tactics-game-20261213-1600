// ui-panels.js — top guide banner, right command panel, combat forecast, camp & help overlays.
// Rebuilds G.buttons every frame; main.js hit-tests clicks against them.
import { SKILLS } from './data-skills.js';
import { SHOP, DIFFICULTIES } from './campaign.js';
const PANEL_X = 928;
function button(G, ctx, id, x, y, w, h, label, opts = {}) {
  G.buttons.push({ id, x, y, w, h, enabled: opts.enabled !== false });
  ctx.fillStyle = opts.enabled === false ? '#334155' : opts.primary ? '#b45309' : '#1e3a5f';
  ctx.strokeStyle = opts.primary ? '#fbbf24' : '#7dd3fc'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = opts.enabled === false ? '#94a3b8' : '#fff';
  ctx.font = `bold ${opts.font || 19}px system-ui`; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function drawUI(ctx, G) {
  G.buttons = [];
  // Top banner, two rows in the same 60px (board untouched): title + guide on
  // row 1, the content-density line always on row 2 so the scale of the game
  // reads at a glance — even in a shrunk screenshot contact sheet.
  ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 1280, 60);
  ctx.fillStyle = '#f59e0b'; ctx.font = 'bold 21px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('🔥 EMBER BANNER', 18, 25);
  ctx.fillStyle = '#e2e8f0';
  let guideSize = 22; // shrink only long guides so they never run under the gold
  ctx.font = `bold ${guideSize}px system-ui`;
  while (guideSize > 16 && ctx.measureText(G.guide).width > 900) {
    guideSize -= 1; ctx.font = `bold ${guideSize}px system-ui`;
  }
  ctx.fillText(G.guide, 252, 25);
  ctx.textAlign = 'right'; ctx.fillStyle = '#fde047'; ctx.font = 'bold 21px system-ui';
  ctx.fillText(`🪙 ${G.gold}`, 1262, 25);
  ctx.textAlign = 'left'; ctx.fillStyle = '#fde047'; ctx.font = 'bold 23px system-ui';
  ctx.fillText('12 maps · 10 classes · 16 foes + 5 bosses · 52 skills · 10 terrains', 18, 54);
  // Right panel
  ctx.fillStyle = '#111c30'; ctx.fillRect(PANEL_X, 60, 352, 660);
  ctx.strokeStyle = '#334155'; ctx.strokeRect(PANEL_X, 60, 352, 660);
  let y = 92;
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 22px system-ui';
  ctx.fillText(G.map.name, PANEL_X + 16, y); y += 30;
  ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 20px system-ui';
  ctx.fillText('🎯 ' + G.objectiveText, PANEL_X + 16, y); y += 28;
  ctx.fillStyle = G.phase === 'player' ? '#7dd3fc' : '#fca5a5'; ctx.font = 'bold 20px system-ui';
  ctx.fillText(G.phase === 'player' ? `🔵 YOUR TURN · Round ${G.turn}` : `🔴 ENEMY TURN · Round ${G.turn}`, PANEL_X + 16, y); y += 24;
  const aliveP = G.units.filter(u => u.side === 'player' && u.hp > 0).length;
  const aliveE = G.units.filter(u => u.side === 'enemy' && u.hp > 0).length;
  ctx.fillStyle = '#cbd5e1'; ctx.font = '17px system-ui';
  ctx.fillText(`Heroes ${aliveP}  ·  Enemies ${aliveE}  ·  ${DIFFICULTIES[G.difficulty].name}`, PANEL_X + 16, y); y += 14;
  // Unit card (selected, else hovered)
  const u = G.selected || G.hoverUnit;
  if (u) y = unitCard(ctx, G, u, y + 8);
  else { ctx.fillStyle = '#94a3b8'; ctx.font = '17px system-ui'; ctx.fillText('Hover / click a unit to inspect it.', PANEL_X + 16, y + 24); y += 40; }
  if (G.forecast) y = forecastBox(ctx, G, y + 8);
  // Log (last lines)
  ctx.fillStyle = '#94a3b8'; ctx.font = '15px system-ui';
  for (const line of G.log.slice(G.forecast?.splash?.length || G.forecast?.link ? -3 : -4)) { y += 20; ctx.fillText(line.slice(0, 44), PANEL_X + 16, y); }
  // Command buttons pinned to panel bottom
  const bx = PANEL_X + 16, bw = 152;
  const sel = G.selected;
  const art = sel && sel.art ? SKILLS[sel.art] : null;
  const art2 = sel && sel.art2 ? SKILLS[sel.art2] : null;
  const canAct = G.mode === 'battle' && G.phase === 'player' && !G.busy && !!sel && !sel.acted && !sel.cantoMoveOnly;
  if (art2) { // Mage / Fighter carry a second art (Frost Nova / War Cry)
    button(G, ctx, 'skill', bx, 556, 100, 46, `${art.icon} ${art.name}`, { enabled: canAct, font: 14 });
    button(G, ctx, 'skill2', bx + 108, 556, 100, 46, `${art2.icon} ${art2.name}`, { enabled: canAct, font: 14 });
    button(G, ctx, 'wait', bx + 216, 556, 104, 46, '⏸ Wait',
      { enabled: G.mode === 'battle' && G.phase === 'player' && !!sel && !sel.acted });
  } else {
    button(G, ctx, 'skill', bx, 556, bw, 46, art ? `${art.icon} ${art.name}` : '✦ Skill',
      { enabled: canAct, font: 16 });
    button(G, ctx, 'wait', bx + bw + 16, 556, bw, 46, '⏸ Wait',
      { enabled: G.mode === 'battle' && G.phase === 'player' && !!sel && !sel.acted });
  }
  button(G, ctx, 'endTurn', bx, 612, 320, 54, '▶  END TURN  (E)',
    { primary: true, enabled: G.mode === 'battle' && G.phase === 'player', font: 24 });
  // Help / Skirmish are disabled during the enemy phase and animations.
  const interruptible = !G.busy && G.mode !== 'help' && !(G.mode === 'battle' && G.phase !== 'player');
  button(G, ctx, 'help', bx, 676, 100, 36, '? Help', { font: 16, enabled: interruptible });
  button(G, ctx, 'mute', bx + 110, 676, 100, 36, G.muted ? '🔇 Muted' : '🔊 Sound', { font: 16 });
  button(G, ctx, 'skirmish', bx + 220, 676, 100, 36, '⚔ Skirmish', { font: 15, enabled: interruptible });
  if (G.mode === 'camp') drawCamp(ctx, G);
  if (G.mode === 'help') drawHelp(ctx, G);
  if (G.mode === 'won' || G.mode === 'lost') drawEnd(ctx, G);
  if (G.banner) { // phase banner across the board
    ctx.fillStyle = 'rgba(15,23,42,0.82)'; ctx.fillRect(16, 330, 896, 84);
    ctx.fillStyle = G.banner.color; ctx.font = 'bold 44px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(G.banner.text, 464, 386);
  }
}
function unitCard(ctx, G, u, y) {
  ctx.fillStyle = '#1b2a45'; roundRect(ctx, PANEL_X + 12, y, 328, 118, 10); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#3b82f6' : u.side === 'npc' ? '#22c55e' : '#ef4444';
  ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui';
  ctx.fillText(`${u.icon} ${u.name}`, PANEL_X + 24, y + 28);
  ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'right';
  ctx.fillText(u.side === 'player' ? `Lv ${u.level}` : u.phase ? 'BOSS' : '', PANEL_X + 328, y + 28);
  ctx.textAlign = 'left'; ctx.fillStyle = '#e2e8f0'; ctx.font = '17px system-ui';
  ctx.fillText(`HP ${Math.max(0, u.hp)}/${u.maxHp}   ATK ${u.atk}  DEF ${u.def}  RES ${u.res}`, PANEL_X + 24, y + 54);
  ctx.fillText(`SPD ${u.spd}  MOVE ${u.move}  Range ${u.range[0]}-${u.range[1]}  ${u.weapon}`, PANEL_X + 24, y + 78);
  const art = u.art ? SKILLS[u.art] : null, art2 = u.art2 ? SKILLS[u.art2] : null,
        pas = u.passive ? SKILLS[u.passive] : null;
  ctx.fillStyle = '#a5b4fc'; ctx.font = '14px system-ui';
  ctx.fillText([art ? `${art.icon} ${art.name}` : '', art2 ? `${art2.icon} ${art2.name}` : '',
                pas ? `${pas.icon} ${pas.name}` : ''].filter(Boolean).join('  '), PANEL_X + 24, y + 102);
  return y + 118;
}
function forecastBox(ctx, G, y) {
  const { att, def, f, c, artName, splash = [], link = null } = G.forecast;
  const extra = (splash.length ? 22 : 0) + (link ? 22 : 0);
  ctx.fillStyle = '#3b1d1d'; roundRect(ctx, PANEL_X + 12, y, 328, 104 + extra, 10); ctx.fill();
  ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui';
  ctx.fillText(`${att.name} → ${def.name}${artName ? ' · ' + artName : ''}`, PANEL_X + 24, y + 27);
  ctx.font = 'bold 18px system-ui'; ctx.fillStyle = f.kill ? '#4ade80' : '#fde047';
  ctx.fillText(`DMG ${f.dmg}${f.strikes > 1 ? '×' + f.strikes : ''}  HIT ${f.hit}%  CRIT ${f.crit}%${f.kill ? '  ☠KILL' : ''}`, PANEL_X + 24, y + 56);
  ctx.font = '16px system-ui'; ctx.fillStyle = '#fca5a5';
  ctx.fillText(c ? `Counter: DMG ${c.dmg} HIT ${c.hit}%` : 'No counterattack', PANEL_X + 24, y + 80);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`Terrain: ${def.name} on ${f.terrainName} (avoid ${f.avoid})`, PANEL_X + 24, y + 98);
  let yy = y + 98;
  if (splash.length) { // splash / around extra damage is part of the forecast
    yy += 22; ctx.fillStyle = '#fdba74'; ctx.font = 'bold 15px system-ui';
    ctx.fillText('Splash: ' + splash.map(s =>
      `${s.name} DMG ${s.dmg}${s.strikes > 1 ? '×' + s.strikes : ''} HIT ${s.hit}%${s.kill ? ' ☠' : ''}`).join(' · '), PANEL_X + 24, yy);
  }
  if (link) {
    yy += 22; ctx.fillStyle = '#fde047'; ctx.font = 'bold 15px system-ui';
    ctx.fillText(`Link: ${link.name} may chip ${link.chip} (${link.chance}%)`, PANEL_X + 24, yy);
  }
  return y + 104 + extra;
}
function overlay(ctx, title, color) {
  ctx.fillStyle = 'rgba(8,12,24,0.88)'; ctx.fillRect(0, 60, 1280, 660);
  ctx.fillStyle = color; ctx.font = 'bold 46px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(title, 640, 132);
}
function drawCamp(ctx, G) {
  overlay(ctx, '⛺ CAMP — spend gold, then march on', '#fbbf24');
  ctx.fillStyle = '#e2e8f0'; ctx.font = '20px system-ui';
  ctx.fillText(`${G.campMsg || ''}   🪙 ${G.gold} gold`, 640, 164);
  ctx.fillStyle = '#94a3b8'; ctx.font = '16px system-ui';
  ctx.fillText('Party: ' + G.rosterNames, 640, 188);
  SHOP.forEach((item, i) => {
    const x = 90 + (i % 4) * 285, y = 200 + Math.floor(i / 4) * 150;
    ctx.fillStyle = '#16233c'; roundRect(ctx, x, y, 265, 132, 12); ctx.fill();
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui';
    ctx.fillText(`${item.icon} ${item.name}`, x + 16, y + 34);
    ctx.fillStyle = '#cbd5e1'; ctx.font = '16px system-ui';
    wrap(ctx, item.desc, x + 16, y + 60, 235, 20);
    button(G, ctx, 'buy:' + item.id, x + 16, y + 88, 150, 36, `Buy · ${item.cost}🪙`,
      { enabled: G.gold >= item.cost, font: 17 });
  });
  ctx.fillStyle = '#94a3b8'; ctx.font = '17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('Difficulty:', 430, 548);
  Object.entries(DIFFICULTIES).forEach(([id, d], i) =>
    button(G, ctx, 'diff:' + id, 500 + i * 130, 522, 120, 40, (G.difficulty === id ? '✓ ' : '') + d.name, { font: 17 }));
  button(G, ctx, 'nextBattle', 440, 590, 400, 62, `▶  NEXT: ${G.nextMapName}`, { primary: true, font: 23 });
}
function drawHelp(ctx, G) {
  overlay(ctx, 'HOW TO PLAY', '#7dd3fc');
  const lines = [
    'Click a BLUE hero → blue tiles = move, red tiles = attack range.',
    'Click a tile to move, then click a red enemy to attack (forecast shows first).',
    '✦ Skill buttons: class arts — Volley, Fireball, Frost Nova, War Cry, Mend, Rally Song…',
    'Terrain matters: 🌲 forest +20 avoid · ⛰ hill +1 range · 🏰 fort heals · ☣ swamp poisons · 🏠 village = gold.',
    'Weapon triangle: sword > axe > lance > sword (+2 power). Fast units strike twice.',
    'A Bard beside you gives +10 hit (Inspiring); allies beside a foe may link-attack.',
    'Cavalier Canto: move again after attacking — movement only, no second attack.',
    'Keys: arrows/WASD cursor · Enter select · Tab next hero · E end turn · Esc cancel · M mute.',
    'Win maps to earn gold → camp: shop, recruit, heal → 12-map campaign + seeded skirmishes.',
  ];
  ctx.fillStyle = '#e2e8f0'; ctx.font = '21px system-ui'; ctx.textAlign = 'left';
  lines.forEach((l, i) => ctx.fillText(l, 150, 205 + i * 44));
  button(G, ctx, 'closeHelp', 540, 590, 200, 54, '▶ Back to battle', { primary: true, font: 20 });
}
function drawEnd(ctx, G) {
  overlay(ctx, G.mode === 'won' ? '🏆 VICTORY!' : '💀 DEFEAT', G.mode === 'won' ? '#4ade80' : '#f87171');
  ctx.fillStyle = '#e2e8f0'; ctx.font = '24px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(G.endMsg || '', 640, 200);
  ctx.font = '20px system-ui'; ctx.fillStyle = '#cbd5e1';
  wrap(ctx, G.endStats || '', 640, 248, 900, 30, true);
  if (G.mode === 'won') button(G, ctx, 'toCamp', 440, 470, 400, 62, '⛺  To Camp', { primary: true, font: 24 });
  else button(G, ctx, 'retry', 440, 470, 400, 62, '↻  Retry this map', { primary: true, font: 24 });
  button(G, ctx, 'restart', 490, 552, 300, 48, 'Restart campaign', { font: 18 });
}
function wrap(ctx, text, x, y, maxW, lh, center = false) {
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, yy); line = ''; yy += lh; }
    line += w + ' ';
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}
