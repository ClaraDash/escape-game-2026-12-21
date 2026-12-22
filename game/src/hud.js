// hud.js — everything the room says about itself: the mechanism banner,
// the guard's returning countdown, the locks still shut, the prisoner's
// inventory, and the screens (title, rooms, help, pause, escape, caught).
// Buttons register themselves into ui.buttons each frame for the app layer.

import { VIEW_W, VIEW_H } from './render.js';
import { drawLockIcon } from './render.js';
import { LEVELS, LOCK_NAMES } from './levels.js';

export const MECHANISM = 'You don’t escape the room. You ARE the room.';
export const MECHANISM_LONG = 'Slide your walls, tilt your floor and flick your lights to walk your prisoner out before the guard returns.';

function rrHud(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawButton(ctx, ui, id, x, y, w, h, label, opts = {}) {
  ui.buttons.push({ id, x, y, w, h });
  const hover = ui.hoverId === id;
  ctx.save();
  ctx.fillStyle = opts.primary
    ? (hover ? '#f2c14e' : '#e8b34b')
    : (hover ? 'rgba(232,179,75,0.28)' : 'rgba(30,26,38,0.88)');
  rrHud(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#8a6a24' : 'rgba(232,179,75,0.65)';
  ctx.lineWidth = 1.8;
  rrHud(ctx, x, y, w, h, 9);
  ctx.stroke();
  ctx.font = `800 ${opts.font || 16}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.primary ? '#2c2110' : '#f2e3bb';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function drawTopBar(ctx, state, time) {
  ctx.fillStyle = 'rgba(13,11,19,0.92)';
  ctx.fillRect(0, 0, VIEW_W, 58);
  ctx.fillStyle = 'rgba(232,179,75,0.5)';
  ctx.fillRect(0, 57, VIEW_W, 2);
  ctx.textAlign = 'left';
  ctx.font = '900 21px Georgia, serif';
  ctx.fillStyle = '#f2e3bb';
  ctx.fillText('I AM THE ROOM', 18, 27);
  ctx.font = 'italic 600 12.5px Georgia, serif';
  ctx.fillStyle = '#cbbd97';
  ctx.fillText('You don’t escape the room. You ARE the room — slide walls · tilt floor · flick lights', 18, 47);
  // Guard countdown, centre stage.
  const urgent = state.timeLeft < 30;
  const pulse = urgent ? 0.75 + Math.sin(time * 8) * 0.25 : 1;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = urgent ? 'rgba(120,26,20,0.92)' : 'rgba(38,32,48,0.95)';
  rrHud(ctx, VIEW_W / 2 - 118, 6, 236, 46, 10);
  ctx.fill();
  ctx.strokeStyle = urgent ? '#ff7a6a' : '#e8b34b';
  ctx.lineWidth = 2;
  rrHud(ctx, VIEW_W / 2 - 118, 6, 236, 46, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '800 10.5px Verdana, sans-serif';
  ctx.fillStyle = '#e8d9ae';
  ctx.fillText('⏳ GUARD RETURNS IN', VIEW_W / 2, 21);
  ctx.font = '900 25px "Courier New", monospace';
  ctx.fillStyle = urgent ? '#ffb3a8' : '#ffe9a8';
  ctx.fillText(fmtTime(state.timeLeft), VIEW_W / 2, 46);
  ctx.restore();
  // Locks still shut, named.
  ctx.textAlign = 'right';
  ctx.font = '800 10.5px Verdana, sans-serif';
  ctx.fillStyle = '#cbbd97';
  ctx.fillText(state.level.name.toUpperCase(), VIEW_W - 18, 20);
  const names = Object.keys(state.locks);
  names.forEach((name, i) => {
    const x = VIEW_W - 18 - (names.length - 1 - i) * 146;
    drawLockIcon(ctx, x - 122, 38, state.locks[name].open, 0.95);
    ctx.font = '800 11.5px Verdana, sans-serif';
    ctx.fillStyle = state.locks[name].open ? '#9fe89f' : '#f2e3bb';
    ctx.fillText(LOCK_NAMES[name] + (state.locks[name].open ? ' ✓' : ''), x, 42);
  });
}

function drawInventorySlot(ctx, x, y, label, filled, drawIcon) {
  ctx.fillStyle = filled ? 'rgba(232,179,75,0.20)' : 'rgba(255,255,255,0.05)';
  rrHud(ctx, x, y, 62, 52, 9);
  ctx.fill();
  ctx.strokeStyle = filled ? '#e8b34b' : 'rgba(220,210,190,0.28)';
  ctx.lineWidth = 1.8;
  rrHud(ctx, x, y, 62, 52, 9);
  ctx.stroke();
  ctx.save();
  ctx.globalAlpha = filled ? 1 : 0.28;
  drawIcon(x + 31, y + 22);
  ctx.restore();
  ctx.font = '800 9px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = filled ? '#ffe9a8' : 'rgba(220,210,190,0.5)';
  ctx.fillText(label, x + 31, y + 45);
}

function drawBottomBar(ctx, state, time, ui) {
  const y = VIEW_H - 66;
  ctx.fillStyle = 'rgba(13,11,19,0.94)';
  ctx.fillRect(0, y, VIEW_W, 66);
  ctx.fillStyle = 'rgba(232,179,75,0.5)';
  ctx.fillRect(0, y, VIEW_W, 2);
  const p = state.prisoner;
  ctx.textAlign = 'left';
  ctx.font = '800 10px Verdana, sans-serif';
  ctx.fillStyle = '#cbbd97';
  ctx.fillText('HIS INVENTORY', 16, y + 15);
  drawInventorySlot(ctx, 16, y + 19, 'BRASS KEY', !!p.has.key, (cx, cy) => {
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx - 8, cy, 7, 0, 6.29);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy);
    ctx.lineTo(cx + 15, cy);
    ctx.moveTo(cx + 9, cy); ctx.lineTo(cx + 9, cy + 7);
    ctx.moveTo(cx + 15, cy); ctx.lineTo(cx + 15, cy + 8);
    ctx.stroke();
  });
  drawInventorySlot(ctx, 86, y + 19, 'CRANK', !!p.has.crank, (cx, cy) => {
    ctx.strokeStyle = '#e0a24e';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 7);
    ctx.lineTo(cx + 1, cy + 7);
    ctx.lineTo(cx + 1, cy - 7);
    ctx.lineTo(cx + 13, cy - 7);
    ctx.stroke();
    ctx.fillStyle = '#8a5a24';
    ctx.beginPath();
    ctx.arc(cx + 13, cy - 7, 4.6, 0, 6.29);
    ctx.fill();
  });
  drawInventorySlot(ctx, 156, y + 19, 'CODE NOTE', !!p.has.code, (cx, cy) => {
    ctx.fillStyle = '#efe6cc';
    rrHud(ctx, cx - 13, cy - 11, 26, 22, 3);
    ctx.fill();
    ctx.font = '900 12px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3a3226';
    ctx.fillText(p.has.code ? state.level.code : '???', cx, cy + 4);
  });
  // Objective, or the room's latest whisper.
  ctx.textAlign = 'left';
  ctx.font = '800 10px Verdana, sans-serif';
  ctx.fillStyle = '#cbbd97';
  ctx.fillText(state.messageT > 0 ? 'THE ROOM SAYS' : 'TONIGHT’S ESCAPE', 238, y + 15);
  ctx.font = '600 14.5px Georgia, serif';
  ctx.fillStyle = '#f2e9d2';
  const text = state.messageT > 0 ? state.message : state.level.objective;
  wrapText(ctx, text, 238, y + 36, 560, 19, 2);
  // Tilt meter: a little spirit level for your floor.
  const mx = 836, my = y + 33;
  ctx.strokeStyle = 'rgba(220,210,190,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(mx, my, 24, 0, 6.29);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mx - 24, my); ctx.lineTo(mx + 24, my);
  ctx.moveTo(mx, my - 24); ctx.lineTo(mx, my + 24);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(mx + state.tilt.x * 17, my + state.tilt.y * 17, 6, 0, 6.29);
  ctx.fill();
  ctx.font = '800 9px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cbbd97';
  ctx.fillText('FLOOR TILT', mx, y + 63);
  // Mouse buttons for the room's verbs.
  drawButton(ctx, ui, 'flick', 884, y + 12, 104, 42, '💡 FLICK', { font: 14 });
  if (state.locks.code && !state.locks.code.open) {
    drawButton(ctx, ui, 'openKeypad', 996, y + 12, 116, 42, '⌨ KEYPAD', { font: 14 });
  }
  if (state.locks.dial && !state.locks.dial.open) {
    drawButton(ctx, ui, 'dialMinus', 996, y + 12, 56, 42, 'DIAL −', { font: 11 });
    drawButton(ctx, ui, 'dialPlus', 1056, y + 12, 56, 42, 'DIAL +', { font: 11 });
  }
  drawButton(ctx, ui, 'pause', 1120, y + 12, 66, 42, '❚❚', { font: 15 });
  drawButton(ctx, ui, 'restart', 1192, y + 12, 72, 42, '↺ ROOM', { font: 12 });
  void time;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return;
      line = word;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

function drawKeypadPanel(ctx, state, ui) {
  const x = 948, y = 128, w = 216, h = 348;
  ctx.fillStyle = 'rgba(16,19,26,0.97)';
  rrHud(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#e8b34b';
  ctx.lineWidth = 2.4;
  rrHud(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 17px Verdana, sans-serif';
  ctx.fillStyle = '#f2e3bb';
  ctx.fillText('KEYPAD LOCK', x + w / 2, y + 32);
  ctx.font = '600 11.5px Georgia, serif';
  ctx.fillStyle = '#cbbd97';
  const near = Math.hypot(state.prisoner.x - 16.5, state.prisoner.y - 4.5) <= 1.7;
  const sub = state.codeLearned
    ? (near ? 'He is at the keypad.\nType the code he saw.' : 'He knows the code —\nknock him to the keypad.')
    : 'He has not seen the code yet.\nFind it written on you.';
  sub.split('\n').forEach((line, i) => ctx.fillText(line, x + w / 2, y + 50 + i * 15));
  ctx.fillStyle = '#0d1410';
  rrHud(ctx, x + 24, y + 66, w - 48, 44, 8);
  ctx.fill();
  ctx.strokeStyle = '#3f6b4f';
  ctx.stroke();
  ctx.font = '900 30px "Courier New", monospace';
  ctx.fillStyle = '#7dff9e';
  const shown = (ui.codeEntry || '').padEnd(3, '•').split('').join(' ');
  ctx.fillText(shown, x + w / 2, y + 99);
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'ENT'];
  digits.forEach((d, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    drawButton(ctx, ui, 'kp' + d, x + 24 + col * 58, y + 124 + row * 46, 52, 40, d, {
      font: d.length > 1 ? 13 : 19,
      primary: d === 'ENT',
    });
  });
  drawButton(ctx, ui, 'kpClose', x + 24, y + h - 40, w - 48, 30, 'CLOSE', { font: 12 });
}

export function drawHud(ctx, state, time, ui) {
  drawTopBar(ctx, state, time);
  drawBottomBar(ctx, state, time, ui);
  if (ui.keypadOpen) drawKeypadPanel(ctx, state, ui);
}

// ---- screens ---------------------------------------------------------------

function dimBackdrop(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(9,7,14,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(22,18,30,0.96)';
  rrHud(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.75)';
  ctx.lineWidth = 2.2;
  rrHud(ctx, x, y, w, h, 18);
  ctx.stroke();
}

export function drawTitle(ctx, state, time, ui) {
  dimBackdrop(ctx, 0.45);
  ctx.textAlign = 'center';
  ctx.font = 'italic 600 19px Georgia, serif';
  ctx.fillStyle = '#e8d9ae';
  ctx.fillText('每 间 房 都 有 一 个 囚 犯 · 只 有 一 间 房 帮 他 逃', VIEW_W / 2, 108);
  ctx.save();
  ctx.shadowColor = 'rgba(232,179,75,0.65)';
  ctx.shadowBlur = 30;
  ctx.font = '900 92px Georgia, serif';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText('I AM THE ROOM', VIEW_W / 2, 196);
  ctx.restore();
  ctx.font = '900 30px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('《我是密室》', VIEW_W / 2, 240);
  ctx.font = 'italic 700 24px Georgia, serif';
  ctx.fillStyle = '#f2e3bb';
  ctx.fillText(MECHANISM, VIEW_W / 2, 292);
  ctx.font = '600 17.5px Georgia, serif';
  ctx.fillStyle = '#d8cba8';
  ctx.fillText(MECHANISM_LONG, VIEW_W / 2, 324);
  const verbs = [
    ['🧱 SLIDE', 'drag your walls\n& furniture'],
    ['⚖ TILT', 'W A S D rolls loose\nkeys under grates'],
    ['💡 FLICK', 'Space kills the lamp;\nhidden ink glows'],
    ['👂 KNOCK', 'click the floor;\nhe walks to the sound'],
    ['🔔 ECHO', 'press E: knock on\nyourself, hear locks'],
  ];
  verbs.forEach(([title, body], i) => {
    const x = VIEW_W / 2 - 364 + i * 148;
    panel(ctx, x, 352, 136, 104);
    ctx.font = '900 15.5px Verdana, sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(title, x + 68, 384);
    ctx.font = '600 12px Georgia, serif';
    ctx.fillStyle = '#e6dcc0';
    body.split('\n').forEach((line, j) => ctx.fillText(line, x + 68, 408 + j * 19));
  });
  drawButton(ctx, ui, 'start', VIEW_W / 2 - 150, 486, 300, 58, '▶  BECOME THE ROOM', { primary: true, font: 19 });
  drawButton(ctx, ui, 'rooms', VIEW_W / 2 - 226, 556, 144, 44, 'ROOMS', { font: 15 });
  drawButton(ctx, ui, 'memory', VIEW_W / 2 - 72, 556, 144, 44, 'MEMORY', { font: 15 });
  drawButton(ctx, ui, 'help', VIEW_W / 2 + 82, 556, 144, 44, 'HOW TO BE', { font: 15 });
  ctx.font = '600 13px Georgia, serif';
  ctx.fillStyle = 'rgba(220,205,175,0.75)';
  ctx.fillText('Six rooms · three kinds of lock · one guard coming back · Enter to start', VIEW_W / 2, 640);
  void state; void time;
}

export function drawRooms(ctx, state, time, ui) {
  dimBackdrop(ctx, 0.72);
  ctx.textAlign = 'center';
  ctx.font = '900 44px Georgia, serif';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText('WHICH ROOM ARE YOU?', VIEW_W / 2, 104);
  LEVELS.forEach((level, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = VIEW_W / 2 - 462 + col * 318;
    const y = 140 + row * 218;
    panel(ctx, x, y, 300, 198);
    ctx.fillStyle = level.palette.rug;
    rrHud(ctx, x + 16, y + 16, 268, 62, 9);
    ctx.fill();
    ctx.font = '900 17px Georgia, serif';
    ctx.fillStyle = '#fff3d8';
    ctx.fillText(level.name, x + 150, y + 44);
    ctx.font = 'italic 600 12.5px Georgia, serif';
    ctx.fillStyle = 'rgba(255,243,216,0.9)';
    wrapTextCentered(ctx, level.sub, x + 150, y + 66, 256, 16);
    ctx.font = '700 12.5px Verdana, sans-serif';
    ctx.fillStyle = '#cbbd97';
    ctx.fillText('LOCKS: ' + level.locks.map((l) => LOCK_NAMES[l]).join(' · '), x + 150, y + 104);
    ctx.fillText('GUARD RETURNS ' + fmtTime(level.time) + (level.guard ? ' · PATROL INSIDE' : ''), x + 150, y + 126);
    const stars = ui.progress.stars[i] || 0;
    ctx.font = '900 21px Verdana, sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), x + 150, y + 156);
    drawButton(ctx, ui, 'room' + i, x + 76, y + 162, 148, 30, 'BE THIS ROOM', { font: 12.5, primary: i === state.levelIndex });
  });
  drawButton(ctx, ui, 'back', VIEW_W / 2 - 80, 592, 160, 44, '← BACK', { font: 15 });
  void time;
}

function wrapTextCentered(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let row = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, y + row * lineHeight);
      row++;
      line = word;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, y + row * lineHeight);
}

export function drawHelp(ctx, state, time, ui) {
  dimBackdrop(ctx, 0.74);
  panel(ctx, VIEW_W / 2 - 430, 66, 860, 548);
  ctx.textAlign = 'center';
  ctx.font = '900 38px Georgia, serif';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText('HOW TO BE A ROOM', VIEW_W / 2, 122);
  ctx.font = 'italic 700 17px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(MECHANISM, VIEW_W / 2, 152);
  const rows = [
    ['👂 KNOCK', 'Click the floor (or press F at the cursor). He walks to the sound — that is how you steer him.'],
    ['🧱 SLIDE', 'Drag a wall panel, bookshelf or crate. Tab selects, arrows slide. Furniture cuts a guard’s sightline.'],
    ['⚖ TILT', 'Hold W A S D. Your floor leans; loose keys and cranks roll, even under grates he cannot pass.'],
    ['💡 FLICK', 'Space. Your lamp dies for a few seconds: hidden ink glows, and a guard’s eyes half-close.'],
    ['🔔 ECHO', 'E. Knock on yourself: a ring runs through your walls and every lock you wear answers in gold.'],
    ['🗣 WHISPER', 'The chalk ribbon is your own voice, naming the next lock. The memory wall keeps what you have done.'],
    ['🔐 LOCKS', 'Brass key he carries · keypad code he must see written on you · pressure dial he fits a crank to, you turn with [ ].'],
    ['⏳ GUARD', 'He returns when the countdown ends, and his torch cone is his eyes. A shelf between them is a wall.'],
    ['⌨ KEYS', 'E echo · P pause · R restart room · M mute · H help · 1–6 rooms · digits type the keypad code.'],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([label, body], i) => {
    const y = 188 + i * 44;
    ctx.font = '900 16px Verdana, sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(label, VIEW_W / 2 - 392, y);
    ctx.font = '600 15.5px Georgia, serif';
    ctx.fillStyle = '#ece0c4';
    wrapText(ctx, body, VIEW_W / 2 - 252, y, 636, 20, 2);
  });
  ctx.textAlign = 'center';
  ctx.font = 'italic 600 15px Georgia, serif';
  ctx.fillStyle = '#cbbd97';
  ctx.fillText('A hint comes only once the room has stalled. The room believes in him, and in you.', VIEW_W / 2, 592 - 46);
  drawButton(ctx, ui, 'back', VIEW_W / 2 - 90, 596 - 34, 180, 44, '← BACK', { font: 15, primary: true });
  void state; void time;
}

export function drawPause(ctx, state, time, ui) {
  dimBackdrop(ctx, 0.6);
  panel(ctx, VIEW_W / 2 - 240, 190, 480, 330);
  ctx.textAlign = 'center';
  ctx.font = '900 42px Georgia, serif';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText('THE ROOM HOLDS', VIEW_W / 2, 258);
  ctx.font = 'italic 600 16px Georgia, serif';
  ctx.fillStyle = '#cbbd97';
  ctx.fillText('its breath. He waits. The guard does not.', VIEW_W / 2, 290);
  drawButton(ctx, ui, 'resume', VIEW_W / 2 - 130, 320, 260, 50, '▶ RESUME', { primary: true });
  drawButton(ctx, ui, 'restart', VIEW_W / 2 - 130, 382, 260, 46, '↺ RESTART ROOM');
  drawButton(ctx, ui, 'rooms', VIEW_W / 2 - 130, 438, 124, 46, 'ROOMS');
  drawButton(ctx, ui, 'title', VIEW_W / 2 + 6, 438, 124, 46, 'TITLE');
  void state; void time;
}

export function drawWon(ctx, state, time, ui) {
  dimBackdrop(ctx, 0.38);
  panel(ctx, VIEW_W / 2 - 330, 132, 660, 430);
  ctx.textAlign = 'center';
  ctx.font = '900 42px Georgia, serif';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText('HE IS OUT. YOU DID THAT.', VIEW_W / 2, 202);
  ctx.font = 'italic 700 17px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('The room settles back into being only a room. Almost.', VIEW_W / 2, 234);
  ctx.font = '900 54px Verdana, sans-serif';
  ctx.fillStyle = '#ffd76a';
  const shown = Math.min(3, 1 + Math.floor(time * 1.4) % 4);
  void shown;
  ctx.fillText('★'.repeat(state.stars) + '☆'.repeat(3 - state.stars), VIEW_W / 2, 302);
  ctx.font = '700 16px Verdana, sans-serif';
  ctx.fillStyle = '#ece0c4';
  const lines = [
    ['Escape', '1000'],
    ['Time to spare (' + fmtTime(state.timeLeft) + ')', String(Math.round(state.timeLeft) * 4)],
    ['Never truly seen', state.detections === 0 ? '300' : '0'],
    ['Hints whispered', String(-state.hintsUsed * 100)],
    ['Wrong codes', String(-state.codeAttempts * 25)],
  ];
  lines.forEach(([label, value], i) => {
    ctx.textAlign = 'left';
    ctx.fillText(label, VIEW_W / 2 - 190, 344 + i * 27);
    ctx.textAlign = 'right';
    ctx.fillText(value, VIEW_W / 2 + 190, 344 + i * 27);
  });
  ctx.strokeStyle = 'rgba(232,179,75,0.6)';
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 190, 344 + lines.length * 27 - 16);
  ctx.lineTo(VIEW_W / 2 + 190, 344 + lines.length * 27 - 16);
  ctx.stroke();
  ctx.font = '900 21px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('ROOM SCORE', VIEW_W / 2 - 190, 344 + lines.length * 27 + 12);
  ctx.textAlign = 'right';
  ctx.fillText(String(state.score), VIEW_W / 2 + 190, 344 + lines.length * 27 + 12);
  const last = state.levelIndex >= LEVELS.length - 1;
  drawButton(ctx, ui, last ? 'campaign' : 'next', VIEW_W / 2 - 250, 492, 240, 52,
    last ? '★ THE LAST DOOR' : '▶ NEXT ROOM', { primary: true, font: 16 });
  drawButton(ctx, ui, 'restart', VIEW_W / 2 + 10, 492, 240, 52, '↺ BE IT AGAIN', { font: 16 });
}

export function drawCaught(ctx, state, time, ui) {
  dimBackdrop(ctx, 0.66);
  panel(ctx, VIEW_W / 2 - 320, 176, 640, 350);
  ctx.textAlign = 'center';
  ctx.font = '900 48px Georgia, serif';
  ctx.fillStyle = '#ffb3a8';
  ctx.fillText('CAUGHT.', VIEW_W / 2, 252);
  ctx.font = 'italic 600 17.5px Georgia, serif';
  ctx.fillStyle = '#ece0c4';
  wrapTextCentered(ctx, state.caughtReason, VIEW_W / 2, 292, 540, 24);
  ctx.font = '600 15px Georgia, serif';
  ctx.fillStyle = '#cbbd97';
  wrapTextCentered(ctx, 'The room whispers: ' + state.level.hint, VIEW_W / 2, 356, 540, 22);
  drawButton(ctx, ui, 'restart', VIEW_W / 2 - 250, 436, 240, 54, '↺ TRY THE ROOM AGAIN', { primary: true, font: 15 });
  drawButton(ctx, ui, 'rooms', VIEW_W / 2 + 10, 436, 240, 54, 'ANOTHER ROOM', { font: 15 });
  void time;
}

export function drawCampaign(ctx, state, time, ui) {
  dimBackdrop(ctx, 0.5);
  panel(ctx, VIEW_W / 2 - 340, 120, 680, 450);
  ctx.textAlign = 'center';
  ctx.font = '900 44px Georgia, serif';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText('SIX DOORS, ALL OPEN', VIEW_W / 2, 192);
  ctx.font = 'italic 700 18px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('You were every room he needed. 《我是密室》', VIEW_W / 2, 228);
  const totalStars = ui.progress.stars.reduce((a, b) => a + b, 0);
  ctx.font = '900 40px Verdana, sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('★ ' + totalStars + ' / 18', VIEW_W / 2, 292);
  ctx.font = '700 18px Verdana, sans-serif';
  ctx.fillStyle = '#ece0c4';
  ctx.fillText('TOTAL SCORE  ' + ui.progress.totalScore, VIEW_W / 2, 336);
  ctx.font = 'italic 600 15.5px Georgia, serif';
  ctx.fillStyle = '#cbbd97';
  wrapTextCentered(ctx, 'Somewhere down the corridor a guard is opening a door onto an empty room, and the walls are very carefully not smiling.', VIEW_W / 2, 380, 560, 23);
  drawButton(ctx, ui, 'rooms', VIEW_W / 2 - 250, 472, 240, 54, 'BE A ROOM AGAIN', { primary: true, font: 15 });
  drawButton(ctx, ui, 'title', VIEW_W / 2 + 10, 472, 240, 54, 'TITLE', { font: 15 });
  void state; void time;
}
