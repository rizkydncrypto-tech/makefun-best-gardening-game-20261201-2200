// Sunpatch Garden's hand-in program (Node 22, standard library only).
//
// The game is plain static files under game/ plus 3-4 screenshots under
// screenshots/. This program copies both into the output directory and writes
// /output/dossier.json with the kit's vendored library, exactly as the scorer
// rebuilds it. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES, buildDossier, type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: game/ holds at most 993 entries and 48 MiB, index.html at
// most 1 MiB, screenshots/ at most 4 images of 256 KiB each, and the dossier text
// is capped at 160 KiB. buildDossier refuses anything over them; the report below
// lists every refusal instead of only the first, so a local run shows all of it.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  // Read it back: buildDossier returns canonical JSON bytes, so decode them
  // first — the hand-in is only real if the dossier parses and names the game
  // it was built from, so say what went in before calling it done.
  const parsed = JSON.parse(new TextDecoder().decode(dossier)) as {
    schema?: string; images?: unknown[]; text?: string;
  };
  const images = Array.isArray(parsed.images) ? parsed.images.length : 0;
  const textChars = typeof parsed.text === 'string' ? parsed.text.length : 0;
  console.log(
    `Sunpatch Garden handed in: ${out}/dossier.json written ` +
    `(${dossier.length.toLocaleString('en-US')} bytes, ${images} screenshots, ` +
    `dossier text ${textChars.toLocaleString('en-US')} chars).`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: dossier refused (${findRefusals(out).length} reasons):`);
  for (const line of findRefusals(out)) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at: ${err.message})`);
  process.exitCode = 1;
}

/**
 * Every reason buildDossier would refuse `dir`, one line each. Walks game/ the
 * same way the library does (plain files and directories only, caps on entries,
 * bytes and path length, index.html present and small) and screenshots/ (3-4
 * PNG/JPEG files, named sanely, each under the byte cap). Reads only directory
 * listings and each screenshot's first 8 bytes.
 */
function findRefusals(dir: string): string[] {
  const reasons: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');

  const isDir = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const list = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      reasons.push(`${shown} cannot be read`);
      return [];
    }
  };

  // game/: entries, bytes, path lengths, symlinks, index.html.
  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    reasons.push('game/ is missing or not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    let indexBytes: number | null = null;
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const entry of list(rel === '' ? gameDir : join(gameDir, rel), `game/${rel}`)) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        entries += 1;
        if (Buffer.byteLength(path) > caps.game_path_max_bytes!) {
          reasons.push(`game/${path}: path is ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(caps.game_path_max_bytes!)})`);
        }
        const full = join(gameDir, path);
        const st = lstatSync(full);
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) {
          bytes += st.size;
          if (path === 'index.html') indexBytes = st.size;
        } else {
          reasons.push(`game/${path} is a link or special file, not a plain file`);
        }
      }
    }
    if (entries > caps.game_max_files!) reasons.push(`game/ has ${fmt(entries)} entries (max ${fmt(caps.game_max_files!)})`);
    if (bytes > caps.game_max_bytes!) reasons.push(`game/ is ${fmt(bytes)} bytes (max ${fmt(caps.game_max_bytes!)})`);
    if (indexBytes === null) reasons.push('game/index.html is missing');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) reasons.push(`game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: count, names, bytes, magic bytes.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    reasons.push('screenshots/ is missing or not a directory');
  } else {
    const shots = list(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) reasons.push('screenshots/ holds no image');
    if (shots.length > maxShots) reasons.push(`screenshots/ has ${shots.length} files (max ${maxShots})`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        reasons.push(`screenshots/${name}: name must be letters, digits and . _ -, not starting with . or -`);
      }
      if (lstatSync(path).size > maxShotBytes) {
        reasons.push(`screenshots/${name} is ${fmt(lstatSync(path).size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) reasons.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return reasons;
}
