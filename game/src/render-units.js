// render-units.js — big readable silhouettes: shape + colour + weapon glyph per class/kind,
// blue base ring for heroes, red for foes, green for the escort NPC. HP bar + class badge on top.
import { tileCenter } from './render-board.js';

export function drawUnits(ctx, G, time) {
  const sorted = [...G.units].filter(u => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnit(ctx, u, time, G);
  for (const fx of G.effects || []) drawEffect(ctx, fx, time);
  // Floating combat text (damage numbers, MISS reasons, heals).
  ctx.textAlign = 'center';
  for (const f of G.floaters) {
    const t = (time - f.born) / 1100;
    if (t > 1) continue;
    ctx.globalAlpha = 1 - t;
    ctx.font = 'bold 21px system-ui';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    const y = f.y - t * 44;
    ctx.strokeText(f.text, f.x, y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, y);
    ctx.globalAlpha = 1;
  }
}
function drawUnit(ctx, u, time, G) {
  let [cx, cy] = tileCenter(u.x, u.y);
  if (u.anim) { // movement / lunge tween set by main.js
    const t = Math.min(1, (time - u.anim.born) / u.anim.dur);
    cx = u.anim.x0 + (u.anim.x1 - u.anim.x0) * t;
    cy = u.anim.y0 + (u.anim.y1 - u.anim.y0) * t;
    if (t >= 1) u.anim = null;
  }
  const bob = Math.sin(time / 420 + u.id * 1.7) * 1.6;
  cy += bob;
  const boss = !!u.phase, s = boss ? 1.45 : 1; // bosses loom large
  // Base ring = side at a glance: thick vivid BLUE for heroes, red for foes.
  ctx.strokeStyle = u.side === 'player' ? '#38bdf8' : u.side === 'npc' ? '#4ade80' : '#f87171';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(cx, cy + 22 * s, 28 * s, 10.5 * s, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = u.side === 'player' ? '#1d4ed8' : u.side === 'npc' ? '#16a34a' : '#b91c1c';
  ctx.beginPath(); ctx.ellipse(cx, cy + 22 * s, 25 * s, 9 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.save();
  if (u.acted && u.side === 'player') ctx.globalAlpha = 0.45; // acted = greyed out
  ctx.translate(cx, cy); ctx.scale(s, s);
  drawBody(ctx, u);
  ctx.restore();
  // HP bar
  const w = boss ? 64 : 48, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(cx - w / 2 - 1, cy - 36 * s, w + 2, 9);
  ctx.fillStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#f87171';
  ctx.fillRect(cx - w / 2, cy - 35 * s, w * frac, 7);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(`${Math.max(0, u.hp)}`, cx, cy - 27 * s);
  // Class badge + status icons
  ctx.fillStyle = 'rgba(15,23,42,0.9)';
  ctx.beginPath(); ctx.arc(cx - 22, cy + 16, 11, 0, 7); ctx.fill();
  ctx.font = '13px system-ui'; ctx.fillText(u.icon, cx - 22, cy + 21);
  const st = Object.keys(u.statuses);
  if (st.length) { ctx.font = '13px system-ui'; ctx.fillText(st.map(k => ({poison:'☠',slow:'🐌',break:'💥',burn:'🔥',guard:'🛡',rally:'🎵'}[k] || '')).join(''), cx + 20, cy - 22); }
  if (boss) { ctx.font = '22px system-ui'; ctx.fillText('👑', cx, cy - 50); }
}
function drawBody(ctx, u) {
  const c = u.color;
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  const body = (w, h, col = c) => { // rounded torso
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(-w, 22); ctx.quadraticCurveTo(-w, -h, 0, -h);
    ctx.quadraticCurveTo(w, -h, w, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
  };
  const head = (r = 9, col = '#f2c99a') => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -16, r, 0, 7); ctx.fill(); ctx.stroke(); };
  switch (u.shape) {
    case 'shield': body(16, 8); head(); ctx.fillStyle = '#dbeafe'; ctx.beginPath();
      ctx.moveTo(8, -8); ctx.lineTo(24, -4); ctx.lineTo(22, 16); ctx.lineTo(13, 24); ctx.lineTo(7, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2563eb'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✦', 15, 10); break;
    case 'hood': body(14, 6); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -15, 12, Math.PI, 0); ctx.lineTo(10, -6); ctx.lineTo(-10, -6); ctx.fill(); ctx.stroke(); head(7);
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(18, 2, 14, -1.2, 1.2); ctx.stroke(); break;
    case 'hat': body(14, 6); head(); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-14, -20); ctx.lineTo(2, -40); ctx.lineTo(14, -20); ctx.fill(); ctx.stroke();
      ctx.fillRect(-16, -22, 32, 5); ctx.font = '15px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✦', 18, 6); break;
    case 'robe': body(16, 10); head(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(16, 20); ctx.lineTo(20, -18); ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(20, -20, 6, 0, 7); ctx.fill(); break;
    case 'horse': ctx.fillStyle = '#8a5a33'; ctx.beginPath(); ctx.ellipse(0, 12, 24, 11, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(22, 0, 9, 7, -0.6, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillRect(-18, 18, 5, 10); ctx.fillRect(12, 18, 5, 10); body(12, 16); head(8);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(30, -22); ctx.stroke(); break;
    case 'cloak': body(15, 8); ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(0, -15, 12, Math.PI, 0); ctx.lineTo(11, -4); ctx.lineTo(-11, -4); ctx.fill(); ctx.stroke(); head(7, '#e8b88a');
      ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(26, -2); ctx.stroke(); break;
    case 'spear': body(14, 8); head(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(16, 24); ctx.lineTo(20, -30); ctx.stroke();
      ctx.fillStyle = '#e5e7eb'; ctx.beginPath(); ctx.moveTo(20, -38); ctx.lineTo(15, -28); ctx.lineTo(25, -28); ctx.fill(); break;
    case 'horns': body(17, 8); head(10, u.side === 'player' ? '#f2c99a' : '#a3b18a');
      ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(-11, -22, 8, 2.6, 4.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(11, -22, 8, -1.3, 0.5); ctx.stroke();
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(16, 18); ctx.lineTo(24, -8); ctx.stroke();
      ctx.fillStyle = '#d6d3d1'; ctx.beginPath(); ctx.arc(26, -12, 9, -0.6, 1.8); ctx.fill(); break;
    case 'wings': ctx.fillStyle = 'rgba(224,242,254,0.95)';
      for (const m of [-1, 1]) { ctx.beginPath(); ctx.moveTo(m * 6, -6); ctx.quadraticCurveTo(m * 34, -30, m * 30, -2); ctx.quadraticCurveTo(m * 18, 2, m * 8, 8); ctx.fill(); ctx.stroke(); }
      body(13, 8); head(8); break;
    case 'lute': body(14, 8); head(); ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(12, 8, 11, 13, 0.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(30, -16); ctx.stroke();
      ctx.font = '16px system-ui'; ctx.textAlign = 'center'; ctx.fillText('♪', -16, -18); break;
    case 'ears': body(14, 6); head(9, '#a3b18a');
      ctx.fillStyle = '#a3b18a'; for (const m of [-1, 1]) { ctx.beginPath(); ctx.moveTo(m * 8, -20); ctx.lineTo(m * 22, -30); ctx.lineTo(m * 10, -12); ctx.fill(); ctx.stroke(); } break;
    case 'beast': ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 10, 23, 12, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(20, 0, 11, 8, -0.4, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(26, 4); ctx.lineTo(29, 10); ctx.lineTo(23, 7); ctx.fill();
      ctx.fillStyle = c; ctx.fillRect(-18, 18, 5, 10); ctx.fillRect(10, 18, 5, 10);
      ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-22, 6); ctx.quadraticCurveTo(-32, -4, -28, -14); ctx.stroke(); break;
    case 'skull': body(14, 6, '#44403c'); ctx.fillStyle = '#f5f5f4'; ctx.beginPath(); ctx.arc(0, -16, 11, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-4, -17, 3, 0, 7); ctx.arc(4, -17, 3, 0, 7); ctx.fill();
      ctx.fillRect(-5, -8, 10, 4); break;
    case 'spider': ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 4;
      for (const m of [-1, 1]) for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(m * 8, 6 + i * 4); ctx.lineTo(m * 28, -6 + i * 9); ctx.stroke(); }
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 10, 17, 13, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(-5, 2, 3, 0, 7); ctx.arc(5, 2, 3, 0, 7); ctx.fill(); break;
    case 'golem': ctx.fillStyle = c; ctx.fillRect(-19, -12, 38, 34); ctx.strokeRect(-19, -12, 38, 34);
      ctx.fillRect(-11, -26, 22, 16); ctx.strokeRect(-11, -26, 22, 16);
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(-7, -19, 5, 4); ctx.fillRect(3, -19, 5, 4);
      ctx.fillStyle = c; ctx.fillRect(-29, -8, 11, 26); ctx.fillRect(18, -8, 11, 26); break;
    case 'ghost': ctx.globalAlpha *= 0.88; ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, -12, 15, Math.PI, 0); ctx.lineTo(15, 20);
      for (let i = 0; i < 4; i++) ctx.lineTo(15 - (i + 0.5) * 7.5, 12 + (i % 2) * 8);
      ctx.lineTo(-15, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-5, -14, 3.4, 0, 7); ctx.arc(5, -14, 3.4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -4, 4, 6, 0, 0, 7); ctx.fill(); break;
    case 'siege': ctx.fillStyle = '#92400e'; ctx.fillRect(-24, 8, 48, 12); ctx.strokeRect(-24, 8, 48, 12);
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-18, 10); ctx.lineTo(6, -22); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(20, 10); ctx.lineTo(6, -22); ctx.stroke();
      ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-2, -14); ctx.lineTo(22, -30); ctx.stroke();
      ctx.fillStyle = '#44403c'; ctx.beginPath(); ctx.arc(-16, 24, 7, 0, 7); ctx.arc(16, 24, 7, 0, 7); ctx.fill(); break;
    case 'blob': ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 8, 20, 16, 0, Math.PI, 0); ctx.lineTo(20, 22); ctx.lineTo(-20, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.arc(-6, 2, 3.4, 0, 7); ctx.arc(6, 2, 3.4, 0, 7); ctx.fill();
      ctx.strokeStyle = '#14532d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 8, 7, 0.2, Math.PI - 0.2); ctx.stroke(); break;
    default: body(15, 8); head();
  }
}

// Spell effects in flight (Fireball / Frost Nova / Volley), set by main.js doAttack.
function drawEffect(ctx, fx, time) {
  const t = fx.t !== undefined ? fx.t : Math.min(1, (time - fx.born) / fx.dur);
  if (t >= 1 && fx.t === undefined) return;
  const x = fx.x0 + (fx.x1 - fx.x0) * t, y = fx.y0 + (fx.y1 - fx.y0) * t - Math.sin(Math.PI * t) * 46;
  ctx.save();
  if (fx.kind === 'frostNova') {
    ctx.strokeStyle = 'rgba(125,211,252,0.95)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(fx.x0, fx.y0, 18 + t * 52, 0, 7); ctx.stroke();
    ctx.font = '26px system-ui'; ctx.textAlign = 'center'; ctx.fillText('❄', fx.x1, fx.y1 - 18);
  } else if (fx.kind === 'volley') {
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
    for (const off of [-16, 0, 16]) {
      ctx.beginPath(); ctx.moveTo(x - 26, y - 30 + off); ctx.lineTo(x + off * 0.4, y + off * 0.4); ctx.stroke();
    }
  } else { // fireball: flaming projectile + burst on the target tile
    for (let i = 5; i >= 1; i--) { // trail
      const tt = Math.max(0, t - i * 0.07);
      const tx = fx.x0 + (fx.x1 - fx.x0) * tt, ty = fx.y0 + (fx.y1 - fx.y0) * tt - Math.sin(Math.PI * tt) * 46;
      ctx.globalAlpha = 0.16 * (6 - i); ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(tx, ty, 16 - i * 2, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 44);
    glow.addColorStop(0, '#fef9c3'); glow.addColorStop(0.45, '#f59e0b'); glow.addColorStop(1, 'rgba(220,38,38,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 44, 0, 7); ctx.fill();
    ctx.font = '38px system-ui'; ctx.textAlign = 'center'; ctx.fillText('🔥', x, y + 13);
    if (t > 0.5) { // explosion ring over target + splash tiles
      const r = (t - 0.5) * 150;
      ctx.globalAlpha = Math.max(0, 0.85 - (t - 0.5));
      ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(fx.x1, fx.y1, r, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(fx.x1, fx.y1, r * 0.72, 0, 7); ctx.stroke();
    }
  }
  ctx.restore();
}
