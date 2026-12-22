// I Am the Room 《我是密室》 — make.fun best-escape-room-game entry
// (Node 22, standard library only).
//
// You don't escape the room. You ARE the room: slide your walls, tilt your
// floor and flick your lights to walk your prisoner past three kinds of
// lock — a brass key he carries, a keypad code written on you in hidden
// ink, a pressure dial he fits a crank to — before the guard returns.
// Six rooms in a single frame each, a patrolling guard whose torch cone
// your furniture can cut, an inventory bar, synthesized sound, and a
// complete shell: title, room select, help, pause, escape and caught.
// The room also speaks: a whisper ribbon names the next lock in the
// walls' own voice, an echo knock (E) rings through the plaster and
// every lock answers in gold, a memory wall keeps twelve achievements
// and career stats, each room opens with a chalk-blueprint dossier,
// and the cell stays alive between verbs — dust in the lamplight, a
// dripping pipe, a mouse on the skirting, moonlight crawling east as
// the guard's fuse burns down.
//
// The game is game/ as plain static files (no build step, no network).
// This program preflights the entry, copies game/ and screenshots/ to
// /output (MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json
// with buildDossier from the vendored kit library, exactly as the gate
// rebuilds it.
//
// Play locally:  node serve.ts   then open http://localhost:8080
// Hand in:       mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const ENTRY = {
  title: 'I Am the Room',
  mechanism: 'You don’t escape the room. You ARE the room: slide your walls, tilt your floor and flick your lights to walk your prisoner out before the guard returns.',
  rooms: [
    'Slide Your Wall', 'Tilt Your Floor', 'Flick Your Lights',
    'The Guard’s Round', 'Mind the Pressure', 'The Room Remembers',
  ],
  controls: 'click floor = knock (he walks to the sound), drag walls/furniture to slide, W A S D tilt floor, Space flick lamp, E echo knock (locks answer in gold), [ ] pressure dial, digits keypad code, Tab+arrows slide, P pause, R restart, M mute',
  voice: 'the room whispers the next lock in first person along the skirting board',
  memory: 'twelve room memories (achievements), career stats and a rank from "a cell" to "the room that remembers"',
  briefing: 'chalk blueprint dossier with lock chain, guard schedule and self-graded difficulty before each room',
  ambience: 'dust motes, dripping pipe, skirting mouse, pipe sighs and a moonbeam that crawls as the countdown burns',
};

function listFiles(dir: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...listFiles(dir, rel));
    else if (entry.isFile()) found.push(rel);
  }
  return found;
}

/** Fail loudly before copying if the entry would break the gate. */
function preflight(): void {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
  const gameFiles = existsSync(gameDir) ? listFiles(gameDir) : [];
  if (gameFiles.length === 0) problems.push('game/ is empty');
  let gameBytes = 0;
  for (const rel of gameFiles) {
    const path = join(gameDir, rel);
    gameBytes += statSync(path).size;
    if (/\.(html|css|js)$/.test(rel)) {
      const text = readFileSync(path, 'utf8');
      if (/fetch\(|XMLHttpRequest|WebSocket/.test(text)) {
        problems.push(`game/${rel} reaches for the network; the room plays offline`);
      }
    }
  }
  if (gameBytes > 48 * 1024 * 1024) problems.push(`game/ is ${gameBytes} bytes, over the 48 MiB cap`);
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} images; the gate wants 3 or 4`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
  }
  if (!existsSync(join(here, 'LICENSE'))) problems.push('LICENSE is missing');
  if (problems.length) {
    console.error('main.ts: preflight refused this entry:');
    for (const problem of problems) console.error('  ' + problem);
    process.exit(1);
  }
  console.log(`I Am the Room: ${ENTRY.mechanism}`);
  console.log(`rooms: ${ENTRY.rooms.join(' · ')}`);
  console.log(`controls: ${ENTRY.controls}`);
  console.log(`preflight ok: ${gameFiles.length} game files, ${shots.length} screenshots (${shots.join(', ')})`);
}

preflight();
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's caps: only text_max_bytes shapes the dossier bytes; the rest
// refuse an entry the scorer would refuse.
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
  console.log(`dossier.json written: ${Buffer.byteLength(dossier)} bytes`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
