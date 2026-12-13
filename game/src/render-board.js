// render-board.js — terrain tiles, range overlays, path preview, objective markers.
import { TERRAIN } from './data-maps.js';
export const TILE = 64, OX = 16, OY = 68;
export const tileCenter = (x, y) => [OX + x * TILE + TILE / 2, OY + y * TILE + TILE / 2];

export function drawBoard(ctx, G, time) {
  for (let y = 0; y < G.grid.length; y++) for (let x = 0; x < G.grid[0].length; x++) {
    const ch = G.grid[y][x], t = TERRAIN[ch];
    const px = OX + x * TILE, py = OY + y * TILE;
    ctx.fillStyle = (x + y) % 2 ? t.color : t.dark;
    ctx.fillRect(px, py, TILE, TILE);
    drawTerrainDetail(ctx, ch, px, py, x, y);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
  // Seize / exit marker pulses so the goal reads in a screenshot.
  const mark = G.map.seize || G.map.exit;
  if (mark) {
    const [cx, cy] = tileCenter(mark[0], mark[1]);
    const r = 20 + Math.sin(time / 300) * 4;
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('★', cx, cy - 24);
  }
  // Movement range (translucent blue — board stays visible) then attack range (red rim).
  if (G.moveTiles) for (const k of G.moveTiles.keys()) {
    const [x, y] = k.split(',').map(Number);
    ctx.fillStyle = 'rgba(37,99,235,0.55)'; // vivid blue = where the BLUE hero can move
    ctx.fillRect(OX + x * TILE + 2, OY + y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(147,197,253,0.95)'; ctx.lineWidth = 2;
    ctx.strokeRect(OX + x * TILE + 3, OY + y * TILE + 3, TILE - 6, TILE - 6);
  }
  if (G.attackTiles) for (const k of G.attackTiles) {
    const [x, y] = k.split(',').map(Number);
    ctx.fillStyle = 'rgba(239,68,68,0.40)';
    ctx.fillRect(OX + x * TILE + 2, OY + y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 5; // thick red frame = attackable foe
    ctx.strokeRect(OX + x * TILE + 3, OY + y * TILE + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(OX + x * TILE + 7, OY + y * TILE + 7, TILE - 14, TILE - 14);
  }
  if (G.path && G.path.length > 1) {
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath();
    G.path.forEach(([x, y], i) => { const [cx, cy] = tileCenter(x, y); i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy); });
    ctx.stroke();
    const [lx, ly] = tileCenter(...G.path[G.path.length - 1]);
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(lx, ly, 8, 0, 7); ctx.fill();
  }
  if (G.cursor) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.strokeRect(OX + G.cursor[0] * TILE + 2, OY + G.cursor[1] * TILE + 2, TILE - 4, TILE - 4);
  }
  if (G.selected && G.selected.hp > 0) {
    const [cx, cy] = tileCenter(G.selected.x, G.selected.y);
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, 29 + Math.sin(time / 200) * 2, 0, 7); ctx.stroke();
  }
}
function drawTerrainDetail(ctx, ch, px, py, x, y) {
  const cx = px + 32, cy = py + 32;
  ctx.textAlign = 'center';
  if (ch === 'F') { // pine trees
    for (const [dx, dy, s] of [[-14, 8, 15], [12, 4, 18], [0, 16, 13]]) {
      ctx.fillStyle = '#274d24';
      ctx.beginPath(); ctx.moveTo(cx + dx, cy + dy - s * 1.6); ctx.lineTo(cx + dx - s * 0.7, cy + dy); ctx.lineTo(cx + dx + s * 0.7, cy + dy); ctx.fill();
      ctx.fillStyle = '#5b3a1e'; ctx.fillRect(cx + dx - 2, cy + dy, 4, 6);
    }
  } else if (ch === 'H') {
    ctx.fillStyle = '#8a7440';
    ctx.beginPath(); ctx.moveTo(px + 8, py + 48); ctx.lineTo(cx, py + 16); ctx.lineTo(px + 56, py + 48); ctx.fill();
    ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.moveTo(cx - 7, py + 26); ctx.lineTo(cx, py + 16); ctx.lineTo(cx + 7, py + 26); ctx.fill();
  } else if (ch === 'T') {
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(px + 14, py + 20, 36, 30);
    ctx.fillStyle = '#64748b';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 14 + i * 10, py + 12, 7, 10);
    ctx.fillStyle = '#334155'; ctx.fillRect(cx - 6, py + 34, 12, 16);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(cx - 1, py + 2, 2, 12);
    ctx.beginPath(); ctx.moveTo(cx + 1, py + 2); ctx.lineTo(cx + 13, py + 6); ctx.lineTo(cx + 1, py + 10); ctx.fill();
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
    for (const dy of [-12, 2, 16]) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) { const wx = px + 8 + i * 12, wy = cy + dy + Math.sin(i * 1.7 + x) * 3; i ? ctx.lineTo(wx, wy) : ctx.moveTo(wx, wy); }
      ctx.stroke();
    }
  } else if (ch === 'B') {
    ctx.fillStyle = '#8f6a45';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 4, py + 8 + i * 12, 56, 8);
    ctx.fillStyle = '#6d4f30'; ctx.fillRect(px + 4, py + 4, 6, 56); ctx.fillRect(px + 54, py + 4, 6, 56);
  } else if (ch === 'W') {
    ctx.fillStyle = '#9ca3af'; ctx.fillRect(px + 4, py + 10, 56, 44);
    ctx.strokeStyle = '#4b5563'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 4, py + 10, 56, 44);
    ctx.beginPath(); ctx.moveTo(px + 4, py + 32); ctx.lineTo(px + 60, py + 32);
    ctx.moveTo(cx, py + 10); ctx.lineTo(cx, py + 32); ctx.moveTo(px + 20, py + 32); ctx.lineTo(px + 20, py + 54);
    ctx.moveTo(px + 44, py + 32); ctx.lineTo(px + 44, py + 54); ctx.stroke();
  } else if (ch === 'M') {
    ctx.fillStyle = '#6e675c';
    ctx.beginPath(); ctx.moveTo(px + 4, py + 54); ctx.lineTo(cx - 6, py + 12); ctx.lineTo(px + 34, py + 54); ctx.fill();
    ctx.fillStyle = '#7d766a';
    ctx.beginPath(); ctx.moveTo(px + 26, py + 54); ctx.lineTo(cx + 12, py + 20); ctx.lineTo(px + 60, py + 54); ctx.fill();
    ctx.fillStyle = '#f5f5f4'; ctx.beginPath(); ctx.moveTo(cx - 12, py + 22); ctx.lineTo(cx - 6, py + 12); ctx.lineTo(cx, py + 22); ctx.fill();
  } else if (ch === 'S') {
    ctx.fillStyle = 'rgba(74,222,128,0.5)';
    for (const [dx, dy, r] of [[-14, -8, 7], [10, 6, 9], [-4, 16, 6], [16, -14, 5]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, 7); ctx.fill();
    }
    ctx.font = '16px system-ui'; ctx.fillText('☣', cx + 18, py + 18);
  } else if (ch === 'V') {
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(px + 16, py + 30, 32, 22);
    ctx.fillStyle = '#b45309';
    ctx.beginPath(); ctx.moveTo(px + 12, py + 30); ctx.lineTo(cx, py + 14); ctx.lineTo(px + 52, py + 30); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.fillRect(cx - 5, py + 38, 10, 14);
  }
}
