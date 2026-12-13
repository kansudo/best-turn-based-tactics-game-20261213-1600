// campaign.js — camp shop, difficulty, and the seeded procedural skirmish generator.
export const DIFFICULTIES = {
  easy:   { name:'Easy',   foeScale:0.9, goldMul:1 },
  normal: { name:'Normal', foeScale:1.12,  goldMul:1.25 },
  hard:   { name:'Hard',   foeScale:1.32, goldMul:1.6 },
};
export const SHOP = [
  { id:'tonic',     name:'Tonic',        icon:'🧪', cost:60,  desc:'Heal the whole party 40% HP now.' },
  { id:'whetstone', name:'Whetstone',    icon:'🗡', cost:120, desc:'+1 ATK to a chosen hero (auto: lowest ATK).' },
  { id:'shield',    name:'Oak Shield',   icon:'🛡', cost:120, desc:'+1 DEF to a chosen hero (auto: lowest DEF).' },
  { id:'boots',     name:'Wind Boots',   icon:'👢', cost:150, desc:'+1 MOVE to the slowest hero.' },
  { id:'heart',     name:'Ember Heart',  icon:'❤', cost:160, desc:'+4 max HP to the frailest hero.' },
  { id:'recruit',   name:'Recruit Hero', icon:'⭐', cost:200, desc:'A new hero joins and deploys next battle (up to 10 deploy).' },
  { id:'fullHeal',  name:'Camp Feast',   icon:'🍖', cost:90,  desc:'Fully heal and revive everyone.' },
];
// Deterministic RNG so skirmish seeds are shareable and tests are stable.
export function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const SKIRMISH_FOES = ['goblin','wolf','skeleton','orcBrute','darkArcher','cultist','spider','harpy','slime','imp','wraith','troll'];
export function generateSkirmish(seed) {
  const rng = seededRng(seed);
  const W = 14, H = 10, grid = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      const r = rng();
      row += x < 2 || x > 11 ? '.' : r < 0.16 ? 'F' : r < 0.22 ? 'H' : r < 0.26 ? 'S' : r < 0.29 ? 'V' : r < 0.32 ? 'T' : '.';
    }
    grid.push(row);
  }
  // A river with one bridge keeps every skirmish a positioning puzzle.
  const riverX = 6 + Math.floor(rng() * 2), bridgeY = 1 + Math.floor(rng() * 8);
  for (let y = 0; y < H; y++) {
    const row = grid[y].split(''); row[riverX] = y === bridgeY ? 'B' : '~'; grid[y] = row.join('');
  }
  const deploy = [[1,2],[1,4],[1,6],[2,3],[2,5],[0,4],[2,7],[0,6],[0,2],[0,8]];
  const foes = [], used = new Set();
  const n = 7 + Math.floor(rng() * 3);
  while (foes.length < n) {
    const x = 9 + Math.floor(rng() * 5), y = Math.floor(rng() * H);
    if (used.has(x + ',' + y) || grid[y][x] === '~') continue;
    used.add(x + ',' + y);
    foes.push([SKIRMISH_FOES[Math.floor(rng() * SKIRMISH_FOES.length)], x, y]);
  }
  return { name:`Skirmish #${seed}`, objective:'rout', rows:grid, deploy, foes, tip:'Seeded skirmish — same seed, same battlefield.' };
}

// Who deploys: the first roster heroes that fit the map's deploy slots (10 on every
// map), so recruited heroes (9th, 10th) actually take the field next battle.
export function deployment(roster, map) {
  return roster.slice(0, map.deploy.length)
    .map((entry, i) => ({ entry, x: map.deploy[i][0], y: map.deploy[i][1] }));
}
