// app.js — the room's nerves: screens, keyboard and mouse, the frame loop.
// Input is translated into the room's three verbs (slide, tilt, knock /
// flick) plus the keypad and dial; the simulation in sim.js does the rest.

import { createGame, step, knock, flick, slideBlock, submitCode, turnDial } from './sim.js';
import { LEVELS } from './levels.js';
import { drawRoom, pxToTile, TILE, OX, OY, KEYPAD_RECT, DIAL_RECT } from './render.js';
import { drawHud, drawTitle, drawRooms, drawHelp, drawPause, drawWon, drawCaught, drawCampaign, drawButton } from './hud.js';
import { initSound, playEvent, playTiltCreak, setMuted, isMuted } from './sound.js';
import { shotState } from './shots.js';
import { createWhisper, stepWhisper, drawWhisper } from './whisper.js';
import { createMemory, noteEvent, noteVerb, stepMemory, drawMemoryToasts, drawMemoryWall } from './memory.js';
import { drawBriefing } from './briefing.js';
import { createAmbience, stepAmbience, drawAmbience } from './ambience.js';
import { createEcho, sendEcho, stepEcho, drawEcho } from './echo.js';
import { drawDebrief } from './debrief.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);

const progress = loadProgress();
let state = createGame(0, 1);
let screen = 'title';
let returnScreen = 'title';
let time = 0;
let lastTs = null;
const keys = new Set();
const ui = {
  buttons: [],
  hoverId: null,
  keypadOpen: false,
  codeEntry: '',
  progress,
  selectedBlock: 0,
};
let mouse = { x: 0, y: 0 };
let drag = null;
let tiltCreakT = 0;
// The room's newer senses: a voice (whisper), a memory, a living body
// (ambience) and an ear pressed to its own walls (echo).
const whisper = createWhisper();
const memory = createMemory();
const ambience = createAmbience(7);
const echo = createEcho();

function loadProgress() {
  try {
    const raw = localStorage.getItem('i-am-the-room-progress');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.stars)) return { stars: parsed.stars, totalScore: parsed.totalScore || 0 };
    }
  } catch (err) { /* a room with no memory still works */ }
  return { stars: [0, 0, 0, 0, 0, 0], totalScore: 0 };
}
function saveProgress() {
  try {
    localStorage.setItem('i-am-the-room-progress', JSON.stringify(progress));
  } catch (err) { /* ignore */ }
}

function startRoom(index) {
  state = createGame(index, 1 + index * 17);
  screen = 'play';
  ui.keypadOpen = false;
  ui.codeEntry = '';
  ui.selectedBlock = 0;
  state.selectedBlock = 0;
  whisper.id = null;
  whisper.text = '';
  whisper.shown = 0;
  echo.rings.length = 0;
  echo.cooldown = 0;
  echo.lastTargets = [];
}

// Before becoming a room, read its dossier: blueprint, lock chain, the
// guard's schedule. The countdown does not run while the walls think.
function briefRoom(index) {
  startRoom(index);
  screen = 'briefing';
}

function recordWin() {
  const i = state.levelIndex;
  if (state.stars > (progress.stars[i] || 0)) progress.stars[i] = state.stars;
  progress.totalScore = Math.max(progress.totalScore, progress.stars.reduce((a, b) => a + b, 0) * 0 + state.score);
  saveProgress();
}

function handleEvents() {
  for (const ev of state.events) {
    playEvent(ev.type);
    noteEvent(memory, state, ev);
    if (ev.type === 'won') {
      recordWin();
      screen = 'won';
      ui.keypadOpen = false;
    }
    if (ev.type === 'caught') {
      screen = 'caught';
      ui.keypadOpen = false;
    }
    if (ev.type === 'unlock' && ev.lock === 'code') {
      ui.keypadOpen = false;
      ui.codeEntry = '';
    }
  }
  state.events.length = 0;
}

function pressButton(id) {
  initSound();
  if (id === 'start') briefRoom(firstUnfinished());
  else if (id === 'become') screen = 'play';
  else if (id === 'memory') { returnScreen = screen; screen = 'memory'; }
  else if (id === 'echo') doEcho();
  else if (id === 'rooms') { returnScreen = screen === 'play' ? 'pause' : screen; screen = 'rooms'; }
  else if (id === 'help') { returnScreen = screen; screen = 'help'; }
  else if (id === 'back') screen = returnScreen === 'rooms' || returnScreen === 'help' ? 'title' : returnScreen;
  else if (id === 'title') screen = 'title';
  else if (id === 'resume') screen = 'play';
  else if (id === 'pause') { if (screen === 'play') screen = 'pause'; }
  else if (id === 'restart') startRoom(state.levelIndex);
  else if (id === 'next') briefRoom(Math.min(LEVELS.length - 1, state.levelIndex + 1));
  else if (id === 'campaign') screen = 'campaign';
  else if (id.startsWith('room')) briefRoom(Number(id.slice(4)));
  else if (id === 'flick') { flick(state); noteVerb(memory, 'flick'); }
  else if (id === 'openKeypad') { ui.keypadOpen = true; ui.codeEntry = ''; }
  else if (id === 'dialMinus') turnDial(state, -15);
  else if (id === 'dialPlus') turnDial(state, 15);
  else if (id === 'kpClose') { ui.keypadOpen = false; ui.codeEntry = ''; }
  else if (id === 'kpCLR') ui.codeEntry = '';
  else if (id === 'kpENT') submitCodeEntry();
  else if (id.startsWith('kp')) {
    if (ui.codeEntry.length < 3) ui.codeEntry += id.slice(2);
    playEvent('dial');
    if (ui.codeEntry.length === 3) submitCodeEntry();
  }
  handleEvents();
}

function firstUnfinished() {
  const i = progress.stars.findIndex((s) => !s);
  return i === -1 ? 0 : i;
}

function submitCodeEntry() {
  const result = submitCode(state, ui.codeEntry);
  if (result !== 'open') ui.codeEntry = '';
  handleEvents();
}

// The room knocks on itself and listens: every lock it wears answers.
function doEcho() {
  if (screen !== 'play') return;
  if (sendEcho(echo, state)) {
    noteVerb(memory, 'echo');
    playEvent('echo');
  }
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return [
    (event.clientX - rect.left) * (canvas.width / rect.width),
    (event.clientY - rect.top) * (canvas.height / rect.height),
  ];
}

function blockIndexAt(px, py) {
  const [tx, ty] = pxToTile(px, py);
  const idx = state.blocks.findIndex((b) => Math.floor(tx) === b.x && Math.floor(ty) === b.y);
  return idx;
}

canvas.addEventListener('mousemove', (event) => {
  const [x, y] = canvasPos(event);
  mouse = { x, y };
  const btn = ui.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  ui.hoverId = btn ? btn.id : null;
  canvas.style.cursor = btn ? 'pointer' : (screen === 'play' ? 'crosshair' : 'default');
  if (drag && screen === 'play') {
    const [tx, ty] = pxToTile(x, y);
    const b = state.blocks[drag.index];
    let guard = 0;
    while (guard++ < 8) {
      const dx = Math.sign(Math.floor(tx) - b.x);
      const dy = Math.sign(Math.floor(ty) - b.y);
      if (!dx && !dy) break;
      const moved = (dx && slideBlock(state, drag.index, dx, 0)) ||
        (dy && slideBlock(state, drag.index, 0, dy));
      if (!moved) break;
      if (!drag.moved) noteVerb(memory, 'slide');
      drag.moved = true;
    }
    handleEvents();
  }
});

canvas.addEventListener('mousedown', (event) => {
  initSound();
  const [x, y] = canvasPos(event);
  const btn = ui.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (btn) {
    pressButton(btn.id);
    return;
  }
  if (screen !== 'play') return;
  if (ui.keypadOpen) return;
  const inRect = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  if (inRect(KEYPAD_RECT) && state.locks.code) {
    ui.keypadOpen = true;
    ui.codeEntry = '';
    return;
  }
  if (inRect(DIAL_RECT) && state.locks.dial) {
    turnDial(state, event.shiftKey ? -15 : 15);
    handleEvents();
    return;
  }
  const idx = blockIndexAt(x, y);
  if (idx >= 0) {
    drag = { index: idx, moved: false };
    ui.selectedBlock = idx;
    state.selectedBlock = idx;
    return;
  }
  const [tx, ty] = pxToTile(x, y);
  if (tx >= 1 && tx < 17 && ty >= 1 && ty < 10) {
    knock(state, tx, ty);
    noteVerb(memory, 'knock');
    handleEvents();
  }
});

window.addEventListener('mouseup', () => { drag = null; });

window.addEventListener('keydown', (event) => {
  initSound();
  const k = event.key;
  if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k)) event.preventDefault();
  keys.add(k.toLowerCase());
  if (k === 'm' || k === 'M') {
    setMuted(!isMuted());
    return;
  }
  if (screen === 'title' && (k === 'Enter' || k === ' ')) { briefRoom(firstUnfinished()); return; }
  if (screen === 'briefing' && (k === 'Enter' || k === ' ')) { screen = 'play'; return; }
  if (screen === 'won' && k === 'Enter') {
    if (state.levelIndex >= LEVELS.length - 1) screen = 'campaign';
    else briefRoom(state.levelIndex + 1);
    return;
  }
  if (screen === 'caught' && (k === 'Enter' || k === 'r' || k === 'R')) { startRoom(state.levelIndex); return; }
  if (k === 'h' || k === 'H') {
    if (screen === 'help') screen = returnScreen;
    else { returnScreen = screen; screen = 'help'; }
    return;
  }
  if (k === 'Escape') {
    if (ui.keypadOpen) { ui.keypadOpen = false; ui.codeEntry = ''; }
    else if (screen === 'play') screen = 'pause';
    else if (screen === 'pause') screen = 'play';
    else if (screen === 'rooms' || screen === 'help' || screen === 'memory') screen = 'title';
    else if (screen === 'briefing') screen = 'rooms';
    return;
  }
  if (screen !== 'play') {
    if (k >= '1' && k <= '6' && screen === 'rooms') briefRoom(Number(k) - 1);
    return;
  }
  // In the room.
  if (k === 'p' || k === 'P') { screen = 'pause'; return; }
  if (k === 'r' || k === 'R') { startRoom(state.levelIndex); return; }
  if (k === 'e' || k === 'E') { doEcho(); return; }
  if (k === ' ') { flick(state); noteVerb(memory, 'flick'); handleEvents(); return; }
  if (k === 'Tab') {
    ui.selectedBlock = (ui.selectedBlock + 1) % state.blocks.length;
    state.selectedBlock = ui.selectedBlock;
    return;
  }
  if (k.startsWith('Arrow')) {
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const [dx, dy] = dirs[k];
    if (slideBlock(state, ui.selectedBlock, dx, dy)) noteVerb(memory, 'slide');
    handleEvents();
    return;
  }
  if (k === 'f' || k === 'F') {
    const [tx, ty] = pxToTile(mouse.x, mouse.y);
    knock(state, tx, ty);
    noteVerb(memory, 'knock');
    handleEvents();
    return;
  }
  if (k === '[') { turnDial(state, -15); handleEvents(); return; }
  if (k === ']') { turnDial(state, 15); handleEvents(); return; }
  if (/^[0-9]$/.test(k) && state.locks.code && !state.locks.code.open) {
    ui.keypadOpen = true;
    if (ui.codeEntry.length < 3) ui.codeEntry += k;
    playEvent('dial');
    if (ui.codeEntry.length === 3) submitCodeEntry();
    return;
  }
  if (k === 'Enter' && ui.keypadOpen) submitCodeEntry();
  if (k === 'Backspace' && ui.keypadOpen) ui.codeEntry = ui.codeEntry.slice(0, -1);
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

function tiltInput() {
  let x = 0, y = 0;
  if (keys.has('a')) x -= 1;
  if (keys.has('d')) x += 1;
  if (keys.has('w')) y -= 1;
  if (keys.has('s')) y += 1;
  return { tiltX: x, tiltY: y };
}

function frame(ts) {
  requestAnimationFrame(frame);
  if (lastTs === null) lastTs = ts;
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  if (shot) {
    render();
    return;
  }
  time += dt;
  const fuseBurned = state.level ? 1 - Math.max(0, state.timeLeft) / state.level.time : 0;
  stepAmbience(ambience, dt, state.lightsDim > 0, fuseBurned);
  stepMemory(memory, dt);
  if (screen === 'play') {
    const input = tiltInput();
    step(state, dt, input);
    stepWhisper(whisper, state, dt);
    stepEcho(echo, dt);
    const strength = Math.hypot(input.tiltX, input.tiltY);
    tiltCreakT -= dt;
    if (strength > 0 && tiltCreakT <= 0) {
      playTiltCreak(strength);
      tiltCreakT = 0.5;
    }
    handleEvents();
  }
  render();
}

function render() {
  ui.buttons.length = 0;
  ui.selectedBlock = state.selectedBlock;
  drawRoom(ctx, state, time, ui);
  drawAmbience(ctx, ui.ambience || ambience);
  if (screen === 'play' || screen === 'pause' || screen === 'won' || screen === 'caught') {
    drawEcho(ctx, ui.echo || echo, state, time);
  }
  if (screen === 'play' || screen === 'pause') drawHud(ctx, state, time, ui);
  if (screen === 'play') {
    drawWhisper(ctx, ui.whisper || whisper, canvas.width, canvas.height, time);
    const echoLabel = echo.cooldown <= 0 ? '👂 ECHO (E)' : `👂 listening ${echo.cooldown.toFixed(0)}s`;
    drawButton(ctx, ui, 'echo', 16, canvas.height - 124, 150, 40, echoLabel, { font: 14 });
  }
  drawMemoryToasts(ctx, ui.memory || memory, canvas.width);
  if (screen === 'title') drawTitle(ctx, state, time, ui);
  else if (screen === 'briefing') drawBriefing(ctx, state.level, canvas.width, canvas.height, drawButton, ui, time);
  else if (screen === 'memory') drawMemoryWall(ctx, memory, canvas.width, canvas.height, drawButton, ui);
  else if (screen === 'rooms') drawRooms(ctx, state, time, ui);
  else if (screen === 'help') drawHelp(ctx, state, time, ui);
  else if (screen === 'pause') drawPause(ctx, state, time, ui);
  else if (screen === 'won') { drawHud(ctx, state, time, ui); drawWon(ctx, state, time, ui); drawDebrief(ctx, state, canvas.width, canvas.height, time); }
  else if (screen === 'caught') { drawHud(ctx, state, time, ui); drawCaught(ctx, state, time, ui); drawDebrief(ctx, state, canvas.width, canvas.height, time); }
  else if (screen === 'campaign') drawCampaign(ctx, state, time, ui);
}

if (shot >= 1 && shot <= 4) {
  const preset = shotState(shot);
  state = preset.state;
  screen = preset.screen;
  time = preset.time;
  Object.assign(ui, preset.ui);
  ui.selectedBlock = state.selectedBlock;
} else {
  // Behind the title, the last room waits in its lamplight.
  state = createGame(5, 7);
  state.prisoner.x = 8.35;
  state.prisoner.y = 5.5;
  state.prisoner.has = { key: true, code: true };
  state.codeLearned = true;
  state.locks.key.open = true;
  state.timeLeft = 107;
}

// A small handle for automated play-testing in a real browser.
window.__room = {
  get state() { return state; },
  get screen() { return screen; },
  startRoom,
  knock: (x, y) => knock(state, x, y),
  flick: () => flick(state),
  slide: (i, dx, dy) => slideBlock(state, i, dx, dy),
  code: (c) => submitCode(state, c),
  dial: (d) => turnDial(state, d),
  press: pressButton,
};

requestAnimationFrame(frame);
void TILE; void OX; void OY;
