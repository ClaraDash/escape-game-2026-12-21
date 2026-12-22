// memory.js — a room remembers every prisoner it has helped.
//
// Twelve memories (achievements) the room keeps in its plaster: the first
// wall it ever slid, the first lamp it killed for a code, a prisoner walked
// out unseen, a dial settled by hiss alone. Career stats accumulate across
// rooms — knocks given, walls slid, lamps flicked, guards fooled — and the
// room earns older, prouder names as memories gather, from "a cell" to
// "the room that remembers". Toasts appear as chalk tallies in the corner;
// the full memory wall is its own screen from the title.
//
// Pure bookkeeping first so Node can test every unlock; drawing after.

export const MEMORIES = [
  { id: 'first-slide', name: 'I Moved', note: 'Slide one of your walls or shelves for the first time.' },
  { id: 'first-knock', name: 'He Listens', note: 'Knock on your floor and watch him walk to the sound.' },
  { id: 'first-flick', name: 'Darkness, Briefly', note: 'Kill your lamp so hidden ink can glow.' },
  { id: 'first-key', name: 'Brass in His Pocket', note: 'Put your brass key into his hands.' },
  { id: 'first-code', name: 'Written on Me', note: 'Let him read a code written on your own walls.' },
  { id: 'first-dial', name: 'The Pipes Settle', note: 'Turn your pressure dial onto the red mark.' },
  { id: 'first-out', name: 'One Got Out', note: 'Walk a prisoner through your door.' },
  { id: 'unseen', name: 'Never Seen', note: 'Free a prisoner the guard never glimpsed.' },
  { id: 'three-locks', name: 'Three Locks, One Room', note: 'Open key, code and dial in a single room.' },
  { id: 'echo', name: 'I Hear Myself', note: 'Send an echo through your walls (E) and read what answers.' },
  { id: 'half', name: 'Half the House', note: 'Free prisoners from three different rooms.' },
  { id: 'all-rooms', name: 'The Room Remembers', note: 'Free a prisoner from every one of the six rooms.' },
];

const RANKS = [
  [0, 'a cell'],
  [2, 'a cell with opinions'],
  [4, 'an accomplice'],
  [6, 'a quiet conspirator'],
  [8, 'the walls that help'],
  [10, 'an old house, listening'],
  [12, 'the room that remembers'],
];

export function rankFor(unlockedCount) {
  let rank = RANKS[0][1];
  for (const [need, name] of RANKS) {
    if (unlockedCount >= need) rank = name;
  }
  return rank;
}

export function createMemory() {
  return {
    unlocked: {},
    toasts: [],
    stats: {
      knocks: 0, slides: 0, flicks: 0, echoes: 0,
      unlocks: 0, escapes: 0, caught: 0, glimpses: 0,
    },
    roomsFreed: {},
  };
}

export function memoryCount(memory) {
  return Object.keys(memory.unlocked).length;
}

// Unlock one memory; returns the definition when it is new, else null.
// New memories queue a chalk toast the app draws for a few seconds.
export function unlockMemory(memory, id) {
  if (memory.unlocked[id]) return null;
  const def = MEMORIES.find((m) => m.id === id);
  if (!def) return null;
  memory.unlocked[id] = true;
  memory.toasts.push({ id, name: def.name, t: 0 });
  return def;
}

// Feed one simulation event into the room's memory. The app calls this for
// every event handleEvents drains, plus its own verbs (knock/slide/flick
// are counted where the player performs them, not where the sim reports).
export function noteEvent(memory, state, ev) {
  const stats = memory.stats;
  if (ev.type === 'unlock') {
    stats.unlocks++;
    if (ev.lock === 'key') unlockMemory(memory, 'first-key');
    if (ev.lock === 'code') unlockMemory(memory, 'first-code');
    if (ev.lock === 'dial') unlockMemory(memory, 'first-dial');
    const names = Object.keys(state.locks);
    if (names.length === 3 && names.every((n) => state.locks[n].open)) {
      unlockMemory(memory, 'three-locks');
    }
  }
  if (ev.type === 'learnCode') unlockMemory(memory, 'first-code');
  if (ev.type === 'spotted') stats.glimpses++;
  if (ev.type === 'won') {
    stats.escapes++;
    memory.roomsFreed[state.levelIndex] = true;
    unlockMemory(memory, 'first-out');
    if (state.detections === 0) unlockMemory(memory, 'unseen');
    const freed = Object.keys(memory.roomsFreed).length;
    if (freed >= 3) unlockMemory(memory, 'half');
    if (freed >= 6) unlockMemory(memory, 'all-rooms');
  }
  if (ev.type === 'caught') stats.caught++;
  return memory;
}

export function noteVerb(memory, verb) {
  const stats = memory.stats;
  if (verb === 'knock') { stats.knocks++; unlockMemory(memory, 'first-knock'); }
  if (verb === 'slide') { stats.slides++; unlockMemory(memory, 'first-slide'); }
  if (verb === 'flick') { stats.flicks++; unlockMemory(memory, 'first-flick'); }
  if (verb === 'echo') { stats.echoes++; unlockMemory(memory, 'echo'); }
  return memory;
}

export function stepMemory(memory, dt) {
  for (const toast of memory.toasts) toast.t += dt;
  memory.toasts = memory.toasts.filter((toast) => toast.t < 4.2);
  return memory;
}

// Chalk tallies in the top-right corner: a new memory scratches itself
// onto the wall, holds, then fades like breath on plaster.
export function drawMemoryToasts(ctx, memory, viewW) {
  memory.toasts.forEach((toast, i) => {
    const fadeIn = Math.min(1, toast.t / 0.35);
    const fadeOut = toast.t > 3.4 ? Math.max(0, 1 - (toast.t - 3.4) / 0.8) : 1;
    const alpha = Math.min(fadeIn, fadeOut);
    const w = 308;
    const x = viewW - w - 18;
    const y = 74 + i * 62;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(24,19,36,0.92)';
    ctx.strokeStyle = 'rgba(232,179,75,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 52, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = '700 11px Verdana, sans-serif';
    ctx.fillStyle = '#cbbd97';
    ctx.fillText('THE ROOM REMEMBERS', x + 16, y + 19);
    ctx.font = '900 17px Georgia, serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('✦ ' + toast.name, x + 16, y + 41);
    ctx.restore();
  });
}

// The memory wall: every memory as a scratched tally, lit when earned,
// plus the career numbers a room would keep. Buttons are registered by
// the caller through ui so this stays a drawing function.
export function drawMemoryWall(ctx, memory, viewW, viewH, drawButton, ui) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,18,0.78)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.font = '900 42px Georgia, serif';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText('WHAT THE ROOM REMEMBERS', viewW / 2, 84);
  const count = memoryCount(memory);
  ctx.font = 'italic 600 17px Georgia, serif';
  ctx.fillStyle = '#e8d9ae';
  ctx.fillText(
    `${count} of ${MEMORIES.length} memories · you are ${rankFor(count)}`,
    viewW / 2, 114,
  );
  MEMORIES.forEach((def, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = viewW / 2 - 462 + col * 318;
    const y = 140 + row * 96;
    const earned = !!memory.unlocked[def.id];
    ctx.fillStyle = earned ? 'rgba(58,44,24,0.92)' : 'rgba(24,19,36,0.85)';
    ctx.strokeStyle = earned ? 'rgba(255,215,106,0.85)' : 'rgba(203,189,151,0.35)';
    ctx.lineWidth = earned ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(x, y, 300, 84, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = '900 16px Georgia, serif';
    ctx.fillStyle = earned ? '#ffd76a' : 'rgba(203,189,151,0.75)';
    ctx.fillText((earned ? '✦ ' : '· ') + def.name, x + 16, y + 30);
    ctx.font = '600 12.5px Georgia, serif';
    ctx.fillStyle = earned ? '#e6dcc0' : 'rgba(230,220,192,0.55)';
    wrapLines(ctx, def.note, x + 16, y + 52, 268, 16, 2);
  });
  const s = memory.stats;
  ctx.textAlign = 'center';
  ctx.font = '700 14px Verdana, sans-serif';
  ctx.fillStyle = '#cbbd97';
  ctx.fillText(
    `knocks ${s.knocks} · walls slid ${s.slides} · lamps killed ${s.flicks} · echoes ${s.echoes} · ` +
    `locks opened ${s.unlocks} · walked out ${s.escapes} · caught ${s.caught}`,
    viewW / 2, 552,
  );
  drawButton(ctx, ui, 'back', viewW / 2 - 80, 584, 160, 46, '← BACK', { font: 15 });
  ctx.restore();
}

function wrapLines(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let drawn = 0;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + drawn * lineHeight);
      drawn++;
      if (drawn >= maxLines) return;
      line = word;
    } else {
      line = trial;
    }
  }
  if (line && drawn < maxLines) ctx.fillText(line, x, y + drawn * lineHeight);
}
