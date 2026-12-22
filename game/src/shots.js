// shots.js — frozen moments for the entry screenshots (?shot=1..4). Each is
// a real state of the real simulation, arranged mid-action so the first
// frame tells the whole story: a wall sliding, a prisoner with a key in
// his inventory, a guard's torch cut by furniture, three locks on the door
// and the countdown running.

import { createGame } from './sim.js';
import { createWhisper } from './whisper.js';
import { createMemory, unlockMemory } from './memory.js';
import { createAmbience, stepAmbience } from './ambience.js';
import { createEcho, sendEcho, stepEcho } from './echo.js';

export function shotState(n) {
  if (n === 1) {
    // The mechanism in one frame, in the last room.
    const s = createGame(5, 7);
    s.timeLeft = 107;
    s.prisoner.x = 8.35; s.prisoner.y = 5.5;
    s.prisoner.facing = 0;
    s.prisoner.has = { key: true, code: true };
    s.codeLearned = true;
    s.locks.key.open = true;
    const panel = s.blocks[0];
    panel.fromX = 9; panel.fromY = 5; panel.x = 9; panel.y = 4; panel.slideT = 0.45;
    panel.px = 9.5; panel.py = 5.5 - 0.72;
    const shelf = s.blocks[1];
    shelf.x = 11; shelf.y = 4; shelf.px = 11.5; shelf.py = 4.5;
    s.selectedBlock = 0;
    s.guard.x = 12.5; s.guard.y = 4.35;
    s.guard.facing = Math.PI * 0.97;
    s.guard.detect = 0.34;
    const crank = s.items.find((it) => it.kind === 'crank');
    crank.x = 13.6; crank.y = 4.7;
    crank.trail = [[14.15, 3.55], [14.0, 3.95], [13.85, 4.3], [13.72, 4.52], [13.6, 4.7]];
    s.items.find((it) => it.kind === 'key').taken = true;
    s.signal = { x: 15.5, y: 5.5, t: 0.35 };
    s.message = 'Your wall is sliding, his key is pocketed, the guard’s torch breaks on your bookshelf. Knock him east.';
    s.messageT = 9;
    // The room's voice, mid-whisper, and an echo still answering: the
    // keypad and dial glow gold so the lock chain reads in one frame.
    const whisper = createWhisper();
    whisper.id = 'code-enter';
    whisper.text = 'He carries my code in his head. Knock him to my keypad, beside the door, and type it.';
    whisper.shown = whisper.text.length;
    const echo = createEcho();
    sendEcho(echo, s);
    stepEcho(echo, 1.55);
    const memory = createMemory();
    unlockMemory(memory, 'echo');
    memory.toasts[0].t = 0.8;
    const ambience = createAmbience(7);
    stepAmbience(ambience, 2.4, false, 0.59);
    return { state: s, screen: 'play', time: 12.4, ui: { whisper, echo, memory, ambience } };
  }
  if (n === 2) {
    // Tilt: the crank rolling out from behind the grate.
    const s = createGame(4, 3);
    s.timeLeft = 132;
    s.tilt = { x: 0.25, y: 1 };
    s.prisoner.x = 3.5; s.prisoner.y = 6.6;
    s.prisoner.facing = -Math.PI / 2;
    s.prisoner.thought = 'crank';
    s.prisoner.thoughtT = 3;
    const crank = s.items.find((it) => it.kind === 'crank');
    crank.x = 3.6; crank.y = 4.55;
    crank.trail = [[3.5, 2.4], [3.52, 2.9], [3.54, 3.4], [3.56, 3.9], [3.58, 4.25], [3.6, 4.55]];
    const ball = s.items.find((it) => it.kind === 'ball');
    ball.x = 5.7; ball.y = 5.3;
    ball.trail = [[5.52, 3.0], [5.58, 3.7], [5.63, 4.4], [5.67, 4.9], [5.7, 5.3]];
    s.guard.x = 10.5; s.guard.y = 3.6;
    s.guard.facing = Math.PI / 2;
    s.signal = { x: 3.5, y: 5.6, t: 0.5 };
    s.message = 'Hold S: your floor leans south and the crank rolls under the grate he cannot pass.';
    s.messageT = 9;
    return { state: s, screen: 'play', time: 8.2, ui: {} };
  }
  if (n === 3) {
    // Flick: darkness, glowing ink, the keypad waiting.
    const s = createGame(2, 5);
    s.timeLeft = 141;
    s.lightsDim = 4.2;
    s.prisoner.x = 3.5; s.prisoner.y = 2.35;
    s.prisoner.facing = -Math.PI / 2;
    s.prisoner.has = { key: true };
    s.locks.key.open = false;
    const key = s.items.find((it) => it.kind === 'key');
    key.taken = true;
    s.message = 'Your lamp is dead and the poster glows: 4-0-7. He is reading you.';
    s.messageT = 9;
    const ambience = createAmbience(11);
    stepAmbience(ambience, 3.1, true, 0.22);
    const whisper = createWhisper();
    whisper.id = 'code-flick';
    whisper.text = 'He stands under my poster. Space — kill my lamp and let the ink on me glow for him.';
    whisper.shown = whisper.text.length;
    return { state: s, screen: 'play', time: 5.6, ui: { keypadOpen: true, codeEntry: '4', ambience, whisper } };
  }
  // 4: out, with the door standing open behind him.
  const s = createGame(5, 11);
  s.phase = 'won';
  s.timeLeft = 96;
  s.score = 2384;
  s.stars = 3;
  s.detections = 0;
  s.prisoner.x = 16.75; s.prisoner.y = 5.5;
  s.prisoner.facing = 0;
  s.prisoner.has = { key: true, crank: true, code: true };
  s.codeLearned = true;
  s.crankFitted = true;
  s.dialAngle = s.level.dialTarget;
  for (const lock of Object.values(s.locks)) lock.open = true;
  const crank = s.items.find((it) => it.kind === 'crank');
  crank.taken = true;
  const key = s.items.find((it) => it.kind === 'key');
  key.taken = true;
  s.guard.x = 12.5; s.guard.y = 8.5;
  s.guard.facing = Math.PI / 2;
  return { state: s, screen: 'won', time: 20.8, ui: {} };
}
