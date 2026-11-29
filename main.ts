// Rivet Reverb entrypoint (Node 22, standard library only). Hands the game
// in by copying game/ and screenshots/ from beside this file into the
// output directory and writing output/dossier.json with the vendored
// make.fun library, which is the byte-for-byte dossier the scorer
// rebuilds from the same files.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader MAKEFUN_OUTPUT_DIR stands in for /output; with no
// variable set the program writes /output directly.
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, exactly as the kit documents them: the dossier text
// cap shapes the bytes; the rest refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy one directory tree of plain files, creating the target as needed. */
function copyTree(from: string, to: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) {
      const sub = copyTree(src, dst);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      const data = readFileSync(src);
      writeFileSync(dst, data);
      files += 1;
      bytes += data.length;
    } else {
      throw new Error(`${src}: not a plain file or directory`);
    }
  }
  return { files, bytes };
}

function main(): number {
  mkdirSync(out, { recursive: true });
  const game = copyTree(join(here, 'game'), join(out, 'game'));
  let shots = { files: 0, bytes: 0 };
  if (existsSync(join(here, 'screenshots'))) {
    shots = copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
  } else {
    mkdirSync(join(out, 'screenshots'), { recursive: true });
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(out, caps);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: dossier refused (${err.limit ?? 'input'}): ${err.message}`);
    return 1;
  }
  writeFileSync(join(out, 'dossier.json'), dossier);

  const dossierBytes = lstatSync(join(out, 'dossier.json')).size;
  console.log(
    `main.ts: game/ ${game.files} files ${game.bytes} bytes, ` +
    `screenshots/ ${shots.files} files ${shots.bytes} bytes, ` +
    `dossier.json ${dossierBytes} bytes`,
  );
  if (dossierBytes > 1572864) {
    console.error('main.ts: dossier.json is over the 1.5 MiB cap');
    return 1;
  }
  return 0;
}

process.exitCode = main();
