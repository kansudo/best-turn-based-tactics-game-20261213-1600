// data-maps.js — terrain rules + the 12-map campaign. Rows are 14x10 grids of terrain letters.
// cost: move points to enter (99 = impassable on foot; flyers pay 1). avoid/def/res: combat bonuses.
export const TERRAIN = {
  '.': { name:'Plain',       cost:1,  avoid:0,  def:0, res:0, color:'#7da95c', dark:'#6b9450' },
  'F': { name:'Forest',      cost:2,  avoid:20, def:1, res:0, color:'#3f7a3a', dark:'#356b31' },
  'H': { name:'Hill',        cost:2,  avoid:10, def:1, res:0, color:'#b09a5e', dark:'#9c8752', rangeBonus:true },
  'T': { name:'Fort',        cost:1,  avoid:15, def:3, res:3, color:'#9aa3ad', dark:'#848d98', heal:5 },
  '~': { name:'River',       cost:3,  avoid:-10,def:0, res:0, color:'#3d7ea6', dark:'#346d8f' },
  'B': { name:'Bridge',      cost:1,  avoid:0,  def:0, res:0, color:'#a67c52', dark:'#8f6a45' },
  'W': { name:'Wall',        cost:99, avoid:0,  def:0, res:0, color:'#6b7280', dark:'#565d68' },
  'M': { name:'Mountain',    cost:99, avoid:0,  def:0, res:0, color:'#8a8378', dark:'#736d62' },
  'S': { name:'Poison Swamp',cost:2,  avoid:0,  def:0, res:0, color:'#5b7a4a', dark:'#4d6840', poison:4 },
  'V': { name:'Village',     cost:1,  avoid:10, def:1, res:1, color:'#c9a86a', dark:'#b3925a', village:true },
};
const M = (name, objective, rows, deploy, foes, extra = {}) => ({ name, objective, rows, deploy, foes, ...extra });
export const MAPS = [
  M('1 · Ember Ford', 'rout', [
    '....FF....~~..','..F....H..~~..','.V....FF..BB..','....F.....~~..',
    '..H....F..~~..','......FF..~~..','.F....H...~~..','....F.....~~..',
    '..F....FF.~~..','....H.....~~..'],
    [[1,2],[1,4],[1,6],[2,3],[2,5],[0,4],[2,7],[0,6],[0,2],[0,8]],
    [['goblin',9,2],['goblin',10,5],['wolf',11,3],['darkArcher',12,6],['goblin',11,7],['wolf',12,1]],
    { tip:'Cross the bridge. Forest gives +20 avoid.' }),
  M('2 · Toll of Grukk', 'boss', [
    '....FF..WWWW..','..F.....W..W..','.V..HH..W.TW..','....FF..WW.W..',
    '..F.....BB....','......F...FF..','.HH...F..F....','....FF....H...',
    '..F....FF.....','....H....V....'],
    [[1,3],[1,5],[1,7],[2,4],[2,6],[0,5],[2,8],[0,3],[0,1],[1,9]],
    [['goblin',9,4],['orcBrute',10,5],['darkArcher',12,1],['goblin',11,6],['wolf',12,7],['grukk',10,2]],
    { tip:'Defeat Grukk the Toll-King. He enrages below half HP!' }),
  M('3 · Hold the Mill', 'defend', [
    '....FF....FF..','..F..TT...F...','.V...TT..H....','....F....FF...',
    '..H......F....','......FF......','.F....H...F...','....F.....FF..',
    '..F....FF.....','....H....V....'],
    [[4,4],[5,3],[5,5],[4,6],[6,4],[3,5],[5,6],[3,3],[3,4],[6,3]],
    [['wolf',12,1],['wolf',12,8],['goblin',11,4],['spider',12,5],['goblin',10,2],['orcBrute',12,3],['darkArcher',13,6]],
    { turns:6, tip:'Survive 6 turns on the mill forts — or rout them all.' }),
  M('4 · The Sunken Road', 'seize', [
    '..~~..FF..~~..','..~~..F...~~..','.V~~..HH..~~T.','..BB..FF..BB..',
    '..~~......~~..','..~~..FF..~~..','.F~~..F...~~..','..~~..HH..~~..',
    '..~~......~~..','..~~..FF..~~..'],
    [[0,3],[0,4],[0,5],[1,3],[1,5],[0,2],[1,4],[0,6],[0,7],[1,7]],
    [['skeleton',8,2],['cultist',9,4],['skeleton',10,6],['darkArcher',11,3],['spider',9,7],['skeleton',12,5]],
    { seize:[12,2], tip:'Seize the far fort (★). Bridges are chokepoints.' }),
  M('5 · Escort the Miller', 'escort', [
    '....FF....FF..','..F....H..F...','.V....FF......','....F....SS...',
    '..H......SS...','......FF......','.F....H...F...','....F.....FF..',
    '..F....FF..V..','....H........T'],
    [[1,4],[1,5],[2,4],[2,6],[0,5],[1,3],[2,3],[0,4],[0,2],[0,8]],
    [['wolf',9,2],['goblin',10,5],['spider',11,7],['darkArcher',12,3],['wolf',12,8],['goblin',8,8]],
    { npc:[1,6], exit:[13,9], tip:'Guide Miller Tam (green) to the fort at bottom-right.' }),
  M('6 · Wraithwood', 'boss', [
    '.FFFF..FFFF...','.FF..FF..FF...','F.V.FFFF.FF.T.','.FF..FF..FF...',
    '..FFFF..FFFF..','.FF..FF..FF...','F.F.FFFF.F.F..','.FF..FF..FF...',
    '..FFFF..FFFF..','.F...FF...F...'],
    [[1,4],[1,5],[2,4],[2,6],[0,5],[1,3],[2,3],[0,4],[0,8],[1,8]],
    [['wraith',9,2],['skeleton',10,5],['cultist',11,7],['wraith',12,4],['necromancer',11,2],['vesper',12,5]],
    { tip:'Vesper summons skeletons at half HP. Forest is your shield.' }),
  M('7 · Swamp of Teeth', 'rout', [
    '....SS....SS..','..F.SS..F.SS..','.V..SS.HH.....','....SS....FF..',
    '..H.SS..SS....','......SS..F...','.F..SS....SS..','....SS..F.SS..',
    '..F....FF.....','....H....V....'],
    [[1,3],[1,5],[1,7],[2,4],[2,6],[0,5],[2,8],[0,3],[0,1],[1,9]],
    [['spider',9,2],['slime',10,5],['spider',11,7],['imp',12,3],['slime',12,6],['troll',11,4],['cultist',13,5]],
    { tip:'Poison swamp bites 4 HP/turn. Spiders poison on hit.' }),
  M('8 · Skyfall Cliffs', 'seize', [
    '....MM....MM..','..F.MM..F.MM..','.V..MM.HH..MT.','....MM....MM..',
    '..H.......FF..','......FF......','.F..MM....MM..','....MM..F.MM..',
    '..F.MM..FF....','....MM....V...'],
    [[1,4],[1,5],[2,4],[2,6],[0,5],[1,3],[2,3],[0,4],[0,2],[0,8]],
    [['harpy',9,2],['harpy',9,6],['darkArcher',12,4],['ballista',12,2],['goblin',10,5],['orcBrute',11,4]],
    { seize:[12,2], tip:'Harpies fly over cliffs. A ballista guards the fort — range 3-4!' }),
  M('9 · The Pale Court', 'boss', [
    '...FF.WWWW....','..F...W..W.F..','.V..H.W.TW....','....F.WW.W..F.',
    '..F...H...F...','.....FF.......','.HH..FF...F...','...FF.....H...',
    '..F...H..FF...','....H..V......'],
    [[1,3],[1,5],[1,7],[2,4],[2,6],[0,5],[2,8],[0,3],[0,1],[1,9]],
    [['skeleton',9,4],['darkKnight',10,5],['necromancer',12,1],['wraith',11,6],['skeleton',12,7],['malachar',10,2]],
    { tip:'Malachar raises the dead. Burst him down with magic.' }),
  M('10 · Ember Bridge', 'defend', [
    '.....~~.......','..F..~~..F....','.V...~~...H...','.....BB.......',
    '..H..~~..FF...','.....BB.......','.F...~~...F...','.....~~.......',
    '..F..~~..FF...','.....~~....V..'],
    [[3,3],[3,5],[2,4],[4,4],[3,2],[3,6],[2,3],[2,5],[2,2],[4,6]],
    [['orcBrute',11,3],['darkArcher',12,5],['wolf',11,6],['troll',12,2],['imp',13,4],['goblin',10,7],['darkKnight',12,7]],
    { turns:7, tip:'Hold the twin bridges for 7 turns. Chokepoints win wars.' }),
  M('11 · Sunder at the Gate', 'boss', [
    '....MM.W......','..F.MM.W..F...','.V..MM.W.H..T.','....MM.W..FF..',
    '..F....BB.....','......FBB.....','.HH...MW......','....FF.W..H...',
    '..F.MM.W......','....H..W..V...'],
    [[1,3],[1,5],[1,7],[2,4],[2,6],[0,5],[2,8],[0,3],[0,1],[1,9]],
    [['golem',9,4],['ballista',12,2],['darkKnight',10,6],['cultist',11,7],['harpy',12,5],['sunder',11,4]],
    { tip:'Sunder has huge DEF — use magic, Break and poison.' }),
  M('12 · The Ashen Lord', 'boss', [
    '.FF...TT...FF.','.F....TT....F.','F.V..FFFF..V.F','.FF..F..F..FF.',
    '.....FTTF.....','..H..FFFF..H..','.FF........FF.','F.F..HHHH..F.F',
    '.FF........FF.','....V....V....'],
    [[2,4],[2,5],[3,4],[3,6],[1,5],[2,3],[3,3],[1,4],[3,5],[1,6]],
    [['darkKnight',10,3],['necromancer',11,6],['wraith',10,6],['ballista',12,2],['troll',11,4],['imp',12,7],['ashenLord',11,5]],
    { tip:'Final battle. Everything you learned — use it all.' }),
];
export const OBJECTIVE_TEXT = {
  rout:'Rout all enemies', boss:'Defeat the boss', seize:'Seize the ★ fort',
  defend:'Survive the turns', escort:'Escort Tam to the fort',
};
