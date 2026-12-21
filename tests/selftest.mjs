// selftest.mjs — the room plays itself in Node: every room solved end to
// end through the room's own verbs, plus unit checks on sliding, tilting,
// knocking, locks, the guard's eyes, the countdown and determinism.
// Run: node tests/selftest.mjs

import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createGame, step, knock, flick, slideBlock, submitCode, turnDial,
  findPath, passable, guardSeesPrisoner, allLocksOpen, snapshot,
} from '../game/src/sim.js';
import { LEVELS } from '../game/src/levels.js';

const here = dirname(fileURLToPath(import.meta.url));
let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) { passed++; }
  else { failed++; console.error('FAIL:', name); }
}
const DT = 1 / 60;
function run(s, sec, input = {}) {
  for (let t = 0; t < sec; t += DT) { step(s, DT, input); if (s.phase !== 'play') break; }
}
function waitFor(s, cond, timeout = 40) {
  for (let t = 0; t < timeout; t += DT) {
    if (cond()) return true;
    step(s, DT, {});
    if (s.phase !== 'play') return cond();
  }
  return cond();
}
function go(s, x, y) {
  knock(s, x, y);
  return waitFor(s, () => s.prisoner.path.length === 0);
}

// --- level data -------------------------------------------------------------
check('six rooms', LEVELS.length === 6);
check('every room has 1-3 locks', LEVELS.every((l) => l.locks.length >= 1 && l.locks.length <= 3));
check('later rooms chain 2-3 locks', LEVELS.slice(2).every((l) => l.locks.length >= 2));
check('code rooms carry a 3-digit code and a clue',
  LEVELS.filter((l) => l.locks.includes('code')).every((l) => /^\d{3}$/.test(l.code) && l.clue));
check('dial rooms carry a crank and a target',
  LEVELS.filter((l) => l.locks.includes('dial'))
    .every((l) => l.items.some((i) => i.kind === 'crank') && typeof l.dialTarget === 'number'));
check('every room has a key to find', LEVELS.every((l) => l.items.some((i) => i.kind === 'key')));
check('guard rooms patrol', LEVELS.filter((l) => l.guard).length === 3);

// --- room 1: slide ----------------------------------------------------------
{
  const s = createGame(0, 1);
  check('panel blocks the only gap', !passable(s, 9, 5));
  const before = findPath(s, s.prisoner.x, s.prisoner.y, 12.5, 5.5);
  check('key unreachable before sliding', !before.reached);
  check('panel refuses sideways slide', slideBlock(s, 0, 1, 0) === false);
  check('panel slides in its rails', slideBlock(s, 0, 0, -1) === true);
  check('gap opens after sliding', passable(s, 9, 5));
  go(s, 12.5, 5.5);
  check('prisoner pockets the key', s.prisoner.has.key === true);
  go(s, 16.5, 5.5);
  check('key lock opens at the door', s.locks.key.open === true);
  check('all locks open', allLocksOpen(s));
  go(s, 17.5, 5.5);
  check('room 1 won', s.phase === 'won');
  check('win scores and stars', s.score > 1000 && s.stars >= 1);
}

// --- room 2: tilt -----------------------------------------------------------
{
  const s = createGame(1, 1);
  const key = s.items[0];
  check('key starts behind the grate', key.y < 3);
  check('prisoner cannot path to the key', !findPath(s, s.prisoner.x, s.prisoner.y, key.x, key.y).reached);
  run(s, 2.2, { tiltY: 1 });
  run(s, 1.2, {});
  check('tilt rolls the key under the grate', key.y > 4);
  go(s, key.x, key.y);
  check('rolled key is picked up', s.prisoner.has.key === true);
  go(s, 16.5, 5.5);
  go(s, 17.5, 5.5);
  check('room 2 won', s.phase === 'won');
}

// --- room 3: flick + code ---------------------------------------------------
{
  const s = createGame(2, 1);
  go(s, 16.5, 4.5);
  check('code refused before it is seen', submitCode(s, '407') === 'unknown');
  go(s, 3.5, 1.6);
  run(s, 1, {});
  check('ink clue unread in lamplight', s.codeLearned === false);
  flick(s);
  check('flick kills the lamp', s.lightsDim > 0);
  run(s, 0.6, {});
  check('code learned in the dark', s.codeLearned === true && s.prisoner.has.code === true);
  go(s, 13.5, 2.5);
  check('key collected', s.prisoner.has.key === true);
  check('code refused from across the room', submitCode(s, '407') === 'far');
  go(s, 16.5, 4.5);
  check('wrong code buzzes', submitCode(s, '999') === 'wrong' && s.codeAttempts === 1);
  check('right code opens', submitCode(s, '407') === 'open' && s.locks.code.open);
  go(s, 16.5, 5.5);
  go(s, 17.5, 5.5);
  check('room 3 won', s.phase === 'won');
}

// --- room 4: the guard ------------------------------------------------------
{
  const s = createGame(3, 1);
  // Sightline unit check: shelf between guard and prisoner hides him.
  s.guard.x = 12.5; s.guard.y = 5.5; s.guard.facing = Math.PI;
  s.prisoner.x = 8.5; s.prisoner.y = 5.5;
  const shelf = s.blocks[0];
  shelf.x = 10; shelf.y = 5;
  check('bookshelf breaks the sightline', guardSeesPrisoner(s) === false);
  shelf.x = 10; shelf.y = 7;
  check('open floor is seen', guardSeesPrisoner(s) === true);
  // Detection fills and catches.
  s.guard.detect = 0;
  for (let i = 0; i < 120 && s.phase === 'play'; i++) {
    s.guard.x = 12.5; s.guard.y = 5.5; s.guard.facing = Math.PI; s.guard.waitT = 99;
    step(s, DT, {});
  }
  check('standing in the torch gets caught', s.phase === 'caught');
}
{
  const s = createGame(3, 1);
  go(s, 3.5, 1.6);
  check('room 4 key collected', s.prisoner.has.key === true);
  waitFor(s, () => s.guard.y > 7.6);
  flick(s);
  go(s, 14.5, 1.6);
  check('clock code learned in plain sight', s.codeLearned === true);
  go(s, 16.5, 4.5);
  check('room 4 code opens', submitCode(s, '925') === 'open');
  go(s, 16.5, 5.5);
  go(s, 17.5, 5.5);
  check('room 4 won past the patrol', s.phase === 'won');
}

// --- room 5: pressure dial --------------------------------------------------
{
  const s = createGame(4, 1);
  check('dial refuses without its crank', turnDial(s, 15) === false);
  run(s, 2.2, { tiltY: 1 });
  run(s, 1.2, {});
  const crank = s.items.find((i) => i.kind === 'crank');
  check('crank rolls out from the grate', crank.y > 4);
  go(s, crank.x, crank.y);
  check('crank in inventory', s.prisoner.has.crank === true);
  waitFor(s, () => s.guard.y < 3.4);
  flick(s);
  go(s, 16.5, 6.5);
  check('crank fitted at the dial', s.crankFitted === true);
  check('dial turns once fitted', turnDial(s, 120) === true);
  run(s, 1.2, {});
  check('pressure lock settles on the red mark', s.locks.dial.open === true);
  go(s, 14.5, 8.5);
  go(s, 16.5, 5.5);
  go(s, 17.5, 5.5);
  check('room 5 won', s.phase === 'won');
}

// --- room 6: everything -----------------------------------------------------
{
  const s = createGame(5, 1);
  go(s, 3.5, 1.6);
  flick(s);
  run(s, 0.6, {});
  check('finale code learned', s.codeLearned === true);
  go(s, 3.5, 8.5);
  check('finale key collected', s.prisoner.has.key === true);
  run(s, 2.2, { tiltY: 1 });
  run(s, 1.2, {});
  const crank = s.items.find((i) => i.kind === 'crank');
  check('finale crank rolled out', crank.y > 4);
  slideBlock(s, 0, 0, -1);
  waitFor(s, () => s.guard.y > 7.6);
  flick(s);
  go(s, crank.x, crank.y);
  check('finale crank collected', s.prisoner.has.crank === true);
  go(s, 16.5, 6.5);
  turnDial(s, 200);
  run(s, 1.2, {});
  check('finale dial open', s.locks.dial.open === true);
  go(s, 16.5, 4.5);
  check('finale code open', submitCode(s, '618') === 'open');
  go(s, 16.5, 5.5);
  go(s, 17.5, 5.5);
  check('room 6 won with three locks', s.phase === 'won' && s.stars >= 1);
}

// --- countdown, hint, knock honesty -----------------------------------------
{
  const s = createGame(0, 1);
  s.timeLeft = 0.05;
  run(s, 0.2, {});
  check('guard returning catches him', s.phase === 'caught');
}
{
  const s = createGame(0, 1);
  run(s, 29, {});
  check('hint only after the room stalls', s.hintShown === true && s.hintsUsed === 1);
}
{
  const s = createGame(0, 1);
  const reached = knock(s, 12.5, 5.5);
  check('knock beyond a shut wall reports unreachable', reached === false);
  run(s, 6, {});
  check('he walks to the wall and waits', s.prisoner.x < 9 && s.prisoner.path.length === 0);
}
{
  const s = createGame(0, 1);
  const crate = s.blocks[1];
  check('crate slides on open floor', slideBlock(s, 1, 0, 1) === true && crate.y === 9);
  check('furniture cannot slide into the border wall', slideBlock(s, 1, 0, 1) === false);
}

// --- determinism --------------------------------------------------------------
{
  const play = () => {
    const s = createGame(5, 42);
    go(s, 3.5, 1.6);
    flick(s);
    run(s, 0.6, {});
    run(s, 2, { tiltY: 1 });
    run(s, 3, {});
    return snapshot(s);
  };
  check('same seed, same room', play() === play());
}

// --- offline: the game makes no network requests ------------------------------
{
  const gameDir = join(here, '..', 'game');
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(dir, e.name));
      else files.push(join(dir, e.name));
    }
  };
  walk(gameDir);
  const source = files.map((f) => readFileSync(f, 'utf8')).join('\n');
  check('no fetch/XHR/WebSocket in game/', !/fetch\(|XMLHttpRequest|WebSocket/.test(source));
  check('no external URLs in game/', !/https?:\/\//.test(source.replace('http://www.w3.org/2000/svg', '')));
}

console.log(`selftest: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
