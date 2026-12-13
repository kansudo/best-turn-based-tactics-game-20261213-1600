// Ember Banner — turn-based tactics entry (Node 22, standard library only).
// The game is the static site in game/ (open game/index.html, no network needed):
// a 12-map campaign with 10 hero classes, 16 enemy kinds, 5 bosses, 52 skills,
// 10 terrain kinds, camp shop/recruiting and seeded skirmishes.
// This program copies game/ and screenshots/ to /output (MAKEFUN_OUTPUT_DIR locally)
// and writes /output/dossier.json with the vendored make.fun library.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps mirror the scorer's gate: <=4 screenshots of <=256 KiB, game tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
// Fail loudly here rather than at the grader if the entry is incomplete.
const shots = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter(f => /\.(png|jpe?g)$/i.test(f)) : [];
if (shots.length < 3 || shots.length > 4) {
  console.error(`main.ts: expected 3-4 screenshots, found ${shots.length}: ${shots.join(', ')}`);
  process.exit(1);
}
if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing');
  process.exit(1);
}
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${out} (${shots.length} screenshots: ${shots.sort().join(', ')})`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written:', err.message);
  process.exitCode = 1;
}
