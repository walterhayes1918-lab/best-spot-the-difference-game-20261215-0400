// SEVEN THINGS THE CAT MOVED — hand-in program (Node 22, stdlib only).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit's buildDossier, exactly as
// the competition contract describes. MAKEFUN_OUTPUT_DIR stands in for
// /output outside the grader. The output directory itself is never removed —
// only the entries inside it are cleared, so a re-run writes the same bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repo = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}

for (const part of ['game', 'screenshots']) {
  const src = join(repo, part);
  if (!existsSync(src)) throw new Error(`missing ${part}/ in repository`);
  cpSync(src, join(out, part), { recursive: true });
}

const dossier = buildDossier(repo, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);
const shots = readdirSync(join(repo, 'screenshots')).filter(f => /\.(png|jpe?g)$/i.test(f));
if (shots.length < 3 || shots.length > 4) throw new Error(`expected 3-4 screenshots, found ${shots.length}`);
console.log(`SEVEN THINGS THE CAT MOVED: dossier.json (${dossier.length} bytes), ${shots.length} screenshots -> ${out}`);
