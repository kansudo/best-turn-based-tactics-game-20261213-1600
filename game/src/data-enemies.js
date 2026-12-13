// data-enemies.js — 16 enemy kinds + 5 bosses. behaviour drives enemy-ai.js:
// chase (hunt nearest), guard (hold tile, attack in reach), sniper (keep range), support (heal/buff), boss.
export const ENEMIES = {
  goblin:    { name:'Goblin',      icon:'👺', shape:'ears',   color:'#65a30d', hp:18, atk:8,  def:4,  res:2,  spd:8,  move:5, range:[1,1], weapon:'dagger', behaviour:'chase' },
  wolf:      { name:'Ash Wolf',    icon:'🐺', shape:'beast',  color:'#78716c', hp:20, atk:10, def:4,  res:2,  spd:12, move:7, range:[1,1], weapon:'claw',   behaviour:'chase', passive:'packHunter' },
  skeleton:  { name:'Skeleton',    icon:'💀', shape:'skull',  color:'#e7e5e4', hp:20, atk:9,  def:6,  res:1,  spd:6,  move:4, range:[1,1], weapon:'sword',  behaviour:'chase' },
  orcBrute:  { name:'Orc Brute',   icon:'👹', shape:'horns',  color:'#4d7c0f', hp:34, atk:13, def:7,  res:2,  spd:5,  move:4, range:[1,1], weapon:'axe',    behaviour:'chase' },
  darkArcher:{ name:'Dark Archer', icon:'🏹', shape:'hood',   color:'#7c2d12', hp:20, atk:11, def:4,  res:4,  spd:9,  move:5, range:[2,3], weapon:'bow',    behaviour:'sniper' },
  cultist:   { name:'Cultist',     icon:'🕯', shape:'robe',   color:'#581c87', hp:20, atk:12, def:3,  res:8,  spd:7,  move:5, range:[1,2], weapon:'tome',   behaviour:'sniper' },
  spider:    { name:'Venom Spider',icon:'🕷', shape:'spider', color:'#365314', hp:19, atk:9,  def:5,  res:3,  spd:11, move:6, range:[1,1], weapon:'claw',   behaviour:'chase', passive:'venomFangs' },
  golem:     { name:'Stone Golem', icon:'🗿', shape:'golem',  color:'#57534e', hp:44, atk:13, def:13, res:6,  spd:3,  move:3, range:[1,1], weapon:'axe',    behaviour:'guard', passive:'stoneSkin' },
  wraith:    { name:'Wraith',      icon:'👻', shape:'ghost',  color:'#c4b5fd', hp:21, atk:12, def:4,  res:9,  spd:12, move:6, range:[1,2], weapon:'tome',   behaviour:'chase', passive:'phaseShift' },
  harpy:     { name:'Harpy',       icon:'🦇', shape:'wings',  color:'#9d174d', hp:22, atk:11, def:5,  res:6,  spd:13, move:7, range:[1,1], weapon:'claw',   behaviour:'chase', passive:'skyBorn' },
  troll:     { name:'Troll',       icon:'🧌', shape:'horns',  color:'#166534', hp:42, atk:14, def:8,  res:3,  spd:5,  move:4, range:[1,1], weapon:'axe',    behaviour:'chase', passive:'regeneration' },
  necromancer:{name:'Necromancer', icon:'☠',  shape:'hat',    color:'#1e293b', hp:24, atk:14, def:5,  res:11, spd:7,  move:5, range:[1,2], weapon:'tome',   behaviour:'support', passive:'lifeDrain' },
  darkKnight:{ name:'Dark Knight', icon:'♞',  shape:'shield', color:'#111827', hp:36, atk:13, def:11, res:6,  spd:7,  move:5, range:[1,1], weapon:'sword',  behaviour:'guard', passive:'thorns' },
  ballista:  { name:'Ballista',    icon:'⚙',  shape:'siege',  color:'#92400e', hp:26, atk:15, def:8,  res:4,  spd:2,  move:2, range:[3,4], weapon:'bow',    behaviour:'guard', passive:'siegeEngine' },
  slime:     { name:'Slime',       icon:'🟢', shape:'blob',   color:'#4ade80', hp:28, atk:9,  def:6,  res:6,  spd:4,  move:4, range:[1,1], weapon:'claw',   behaviour:'chase', passive:'regeneration' },
  imp:       { name:'Ember Imp',   icon:'😈', shape:'ears',   color:'#dc2626', hp:18, atk:12, def:3,  res:7,  spd:10, move:6, range:[1,2], weapon:'tome',   behaviour:'sniper' },
};
export const BOSSES = {
  grukk:   { name:'Grukk the Toll-King', icon:'👑', shape:'horns',  color:'#b45309', hp:58, atk:15, def:9,  res:4,  spd:6,  move:4, range:[1,1], weapon:'axe',   behaviour:'boss', phase:'enrage',   passive:'enrage',    quote:'Pay the toll — in blood!' },
  vesper:  { name:'Vesper, Wraith Queen',icon:'👑', shape:'ghost',  color:'#7c3aed', hp:50, atk:16, def:6,  res:12, spd:12, move:6, range:[1,2], weapon:'tome',  behaviour:'boss', phase:'summon',   passive:'raiseDead', quote:'The vale forgets the living.' },
  malachar:{ name:'Malachar the Pale',   icon:'👑', shape:'hat',    color:'#0f172a', hp:56, atk:17, def:8,  res:13, spd:8,  move:5, range:[1,2], weapon:'tome',  behaviour:'boss', phase:'summon',   passive:'raiseDead', quote:'Rise, my quiet army.' },
  sunder:  { name:'Sunder, Siege Titan', icon:'👑', shape:'golem',  color:'#44403c', hp:86, atk:17, def:14, res:7,  spd:3,  move:3, range:[1,2], weapon:'axe',   behaviour:'boss', phase:'enrage',   passive:'enrage',    quote:'Walls are only suggestions.' },
  ashenLord:{name:'The Ashen Lord',      icon:'👑', shape:'shield', color:'#991b1b', hp:78, atk:18, def:12, res:10, spd:9,  move:6, range:[1,2], weapon:'sword', behaviour:'boss', phase:'enrage',   passive:'enrage',    quote:'Ember Banner… come and burn.' },
};
export const ALL_FOES = { ...ENEMIES, ...BOSSES };
