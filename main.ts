// Packs the entry: copies game/ and screenshots/ into the output directory and writes
// dossier.json with the vendored make.fun builder. Same input, same bytes, every run.
import { copyFileSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Recursive copy in sorted order; refuses symbolic links and special files.
function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  const names = readdirSync(from).sort();
  for (const name of names) {
    const src = join(from, name);
    const dst = join(to, name);
    const info = lstatSync(src);
    if (info.isDirectory()) copyTree(src, dst);
    else if (info.isFile()) copyFileSync(src, dst);
    else throw new Error(`refusing to copy ${src}: not a regular file or directory`);
  }
}

mkdirSync(out, { recursive: true });
for (const part of ['game', 'screenshots']) {
  rmSync(join(out, part), { recursive: true, force: true });
  copyTree(join(here, part), join(out, part));
}
rmSync(join(out, 'dossier.json'), { force: true });
writeFileSync(join(out, 'dossier.json'), buildDossier(out, CAPS));
console.log(`wrote ${join(out, 'dossier.json')}`);
