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
import { createWhisper, stepWhisper, whisperFor, whisperVisibleText } from '../game/src/whisper.js';
import { createMemory, noteEvent, noteVerb, unlockMemory, memoryCount, rankFor, MEMORIES } from '../game/src/memory.js';
import { lockChain, difficultyOf, dossierLines } from '../game/src/briefing.js';
import { createAmbience, stepAmbience } from '../game/src/ambience.js';
import { createEcho, sendEcho, stepEcho, echoTargets, echoGlow } from '../game/src/echo.js';
import { gradeRoom, verdictLines, lessonFor } from '../game/src/debrief.js';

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

// --- the room's voice, memory, dossier, body and ear -------------------------
{
  // Whisper coach follows the lock chain in the room's first person.
  const s = createGame(0, 1);
  check('whisper names the sliding panel first', whisperFor(s).id === 'key-panel');
  s.prisoner.has.key = true;
  check('whisper sends a key-carrier east', whisperFor(s).id === 'key-carry');
  const s3 = createGame(2, 5);
  s3.prisoner.has.key = true;
  s3.locks.key.open = true;
  check('whisper sends him under the poster', whisperFor(s3).id === 'code-poster');
  s3.prisoner.x = 3.5; s3.prisoner.y = 1.6;
  check('whisper calls the flick under the poster', whisperFor(s3).id === 'code-flick');
  s3.codeLearned = true;
  check('whisper sends a learned code to the keypad', whisperFor(s3).id === 'code-enter');
  const s6 = createGame(5, 7);
  s6.guard.detect = 0.8;
  check('whisper warns before it coaches', whisperFor(s6).id === 'danger');
  const w = createWhisper();
  stepWhisper(w, s, 0.1);
  const partial = whisperVisibleText(w).length;
  stepWhisper(w, s, 5);
  check('whisper typewriter reveals then holds', partial > 0 && whisperVisibleText(w) === w.text);
}
{
  // Memory: twelve tallies, verbs and events unlock them once.
  const m = createMemory();
  check('twelve memories on the wall', MEMORIES.length === 12);
  noteVerb(m, 'knock'); noteVerb(m, 'slide'); noteVerb(m, 'flick'); noteVerb(m, 'echo');
  check('four verbs, four memories', memoryCount(m) === 4 && m.stats.knocks === 1);
  check('a memory unlocks only once', unlockMemory(m, 'echo') === null);
  const s = createGame(5, 7);
  for (const lock of Object.values(s.locks)) lock.open = true;
  noteEvent(m, s, { type: 'unlock', lock: 'dial' });
  check('three locks in one room remembered', !!m.unlocked['three-locks']);
  s.detections = 0;
  noteEvent(m, s, { type: 'won' });
  check('unseen escape remembered', !!m.unlocked.unseen && !!m.unlocked['first-out']);
  check('rank grows with memories', rankFor(0) === 'a cell' && rankFor(12) === 'the room that remembers');
}
{
  // Dossier: chain order, self-graded difficulty, first-person lines.
  const chain = lockChain(LEVELS[5]).map((l) => l.name);
  check('lock chain falls key, code, dial', chain.join(',') === 'key,code,dial');
  check('last room grades hardest', difficultyOf(LEVELS[5]).score > difficultyOf(LEVELS[0]).score);
  check('dossier speaks as the room', dossierLines(LEVELS[5]).some((l) => l.includes('You do not escape')));
}
{
  // Ambience: deterministic, drips fall, the mouse keeps to the skirting.
  const a = createAmbience(7);
  const b = createAmbience(7);
  for (let t = 0; t < 30; t += DT) { stepAmbience(a, DT, false, t / 30); stepAmbience(b, DT, false, t / 30); }
  check('ambience is deterministic', a.mouse.x === b.mouse.x && a.motes[0].x === b.motes[0].x);
  check('the pipe drips', (a.drips || 0) >= 2);
  check('the mouse stays in the room', a.mouse.x >= 1.4 && a.mouse.x <= 16.6);
}
{
  // Echo: locks answer in gold, cooldown keeps it a sense not a strobe.
  const s = createGame(5, 7);
  const echo = createEcho();
  const kinds = echoTargets(s).map((t) => t.kind);
  check('echo targets cover the chain', kinds.includes('key') && kinds.includes('clue') && kinds.includes('door'));
  check('echo sends once', sendEcho(echo, s) === true && sendEcho(echo, s) === false);
  for (let t = 0; t < 2; t += DT) stepEcho(echo, DT);
  check('the door answers the echo', echoGlow(echo, 'door') > 0);
  for (let t = 0; t < 5; t += DT) stepEcho(echo, DT);
  check('echo ready again after cooldown', sendEcho(echo, s) === true);
}
{
  // Debrief: the room grades itself, not the prisoner.
  const s = createGame(5, 7);
  s.phase = 'won'; s.score = 2384; s.stars = 3; s.timeLeft = 96; s.detections = 0;
  check('a clean escape grades S', gradeRoom(s).grade === 'S');
  check('verdict speaks as the room', verdictLines(s).some((l) => l.includes('proud')));
  check('a perfect room has nothing to fix', lessonFor(s).includes('Nothing to fix'));
  s.detections = 2;
  check('glimpses earn a lamp lesson', lessonFor(s).includes('kill the lamp'));
  const c = createGame(3, 2);
  c.phase = 'caught'; c.timeLeft = 0;
  check('caught rooms file a lesson', verdictLines(c).length >= 3 && lessonFor(c).includes('fuse'));
}

console.log(`selftest: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
