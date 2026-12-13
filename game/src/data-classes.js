// data-classes.js — the 10 hero classes. Silhouette key + colour + weapon make each read at a glance.
// stats: hp, atk, def, res, spd, move. range: [min,max] attack distance. shape: drawn by render-units.js.
export const CLASSES = {
  knight:   { name:'Knight',    icon:'🛡', shape:'shield', color:'#3b82f6', hp:34, atk:11, def:10, res:4,  spd:5,  move:4, range:[1,1], weapon:'sword',  art:'shieldBash', passive:'ironWall',    desc:'Armoured wall. Shield Bash breaks enemy guard.' },
  archer:   { name:'Archer',    icon:'🏹', shape:'hood',   color:'#0284c7', hp:24, atk:11, def:5,  res:5,  spd:9,  move:5, range:[2,3], weapon:'bow',    art:'volley',     passive:'deadeye',     desc:'Longbow from hills. Volley splashes a cluster.' },
  mage:     { name:'Mage',      icon:'🔮', shape:'hat',    color:'#4f46e5', hp:22, atk:14, def:4,  res:9,  spd:7,  move:5, range:[1,2], weapon:'tome',   art:'fireball',   art2:'frostNova', passive:'arcaneFocus', desc:'Fireball melts armour. Fragile — keep behind.' },
  cleric:   { name:'Cleric',    icon:'✚',  shape:'robe',   color:'#38bdf8', hp:25, atk:9,  def:6,  res:11, spd:7,  move:5, range:[1,2], weapon:'staff',  art:'mend',       passive:'fieldMedic',  desc:'Mend heals 14. Adjacent allies recover.' },
  cavalier: { name:'Cavalier',  icon:'🐎', shape:'horse',  color:'#2563eb', hp:30, atk:12, def:8,  res:4,  spd:10, move:7, range:[1,1], weapon:'lance',  art:'charge',     passive:'swiftHooves', desc:'Charge after a long ride, then ride away.' },
  rogue:    { name:'Rogue',     icon:'🗡', shape:'cloak',  color:'#334155', hp:25, atk:11, def:6,  res:6,  spd:13, move:6, range:[1,1], weapon:'dagger', art:'backstab',   passive:'shadowStep',  desc:'Backstab beside an ally. Poison daggers.' },
  lancer:   { name:'Lancer',    icon:'🔱', shape:'spear',  color:'#06b6d4', hp:29, atk:11, def:8,  res:6,  spd:8,  move:5, range:[1,2], weapon:'lance',  art:'lanceWall',  passive:'spearReach',  desc:'Strikes and counters at range 1-2.' },
  fighter:  { name:'Fighter',   icon:'🪓', shape:'horns',  color:'#1d4ed8', hp:36, atk:14, def:7,  res:2,  spd:6,  move:5, range:[1,1], weapon:'axe',    art:'whirlwind',  art2:'warCry', passive:'berserk',     desc:'Whirlwind hits everyone around. Stronger hurt.' },
  skyRider: { name:'Sky Rider', icon:'🦅', shape:'wings',  color:'#38bdf8', hp:26, atk:11, def:6,  res:7,  spd:12, move:7, range:[1,1], weapon:'lance',  art:'diveBomb',   passive:'skyBorn',     desc:'Flies over rivers and walls. Dive Bomb.' },
  bard:     { name:'Bard',      icon:'🎵', shape:'lute',   color:'#6366f1', hp:24, atk:8,  def:5,  res:8,  spd:9,  move:6, range:[1,2], weapon:'tome',   art:'rallySong',  passive:'inspiring',   desc:'Rally Song lets an ally act again.' },
};
// Starting roster: name + class. Recruits in camp add more; every map deploys up to 10,
// so the 9th and 10th heroes (recruits) take the field. Mage/Fighter carry a 2nd art (art2).
export const START_ROSTER = [
  ['Aldric','knight'], ['Wren','archer'], ['Mira','mage'], ['Sella','cleric'],
  ['Bram','cavalier'], ['Nox','rogue'], ['Petra','lancer'], ['Hilde','fighter'],
];
export const RECRUIT_POOL = [
  ['Ivo','skyRider'], ['Lumen','bard'], ['Tamsin','archer'], ['Rurik','fighter'],
  ['Odette','mage'], ['Cas','cavalier'], ['Fen','rogue'], ['Alba','cleric'],
];
export const WEAPON_TRIANGLE = { sword:'axe', axe:'lance', lance:'sword' }; // key beats value
