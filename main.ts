// main.ts — how this entry is handed in (Node 22.18+, standard library only; Node strips the type
// annotations and runs the file directly, so there is no build step and no dependency to install).
//
// The game is this directory's game/ folder: plain static files a desktop browser loads offline
// (game/index.html and its ES modules, no library, no network request). This program copies game/ and
// screenshots/ from beside this file to the output directory — /output inside the grader, whatever
// MAKEFUN_OUTPUT_DIR names outside it — and writes dossier.json there: the summary the judge reads,
// built by the vendored make.fun library from the very files it just copied.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The four screenshots in screenshots/ are real renders of this game in a browser; the first by name
// is the cover.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps. Only text_max_bytes shapes the bytes; the rest refuse an entry the scorer
// would refuse anyway: more than 4 screenshots or one over 256 KiB, more than 993 files or 48 MiB
// under game/, or a path under game/ longer than 1000 bytes.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`handed in: ${out}`);
