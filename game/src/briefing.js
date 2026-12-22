// briefing.js — the room reads its own dossier before the prisoner wakes.
//
// Between choosing a room and becoming it, the walls take stock: a chalk
// blueprint of themselves (walls, grates, sliding panels, the guard's
// patrol line, the door), the lock chain in the order it must fall, the
// guard's schedule, and a difficulty the room assigns itself. It is the
// opening ten seconds doing mechanism work — before a single knock, the
// player has already seen the whole cell as a body they own, not a maze
// they are trapped in.
//
// Pure helpers (lockChain / difficultyOf / dossierLines) are testable in
// Node; the blueprint and dossier card are canvas drawing.

import { GRID_W, GRID_H, DOOR, LOCK_NAMES } from './levels.js';

const LOCK_STEP = {
  key: 'Walk him to your brass key — tilt it out from behind bars if you must — then east to the door.',
  code: 'Let him read the code written on you, then knock him to the keypad beside your door.',
  dial: 'Roll your crank to him, let him fit it, then turn the dial onto your red mark.',
};

// The chain in falling order, each step in the room's voice.
export function lockChain(level) {
  const order = ['key', 'code', 'dial'].filter((name) => level.locks.includes(name));
  return order.map((name, i) => ({
    name,
    label: LOCK_NAMES[name],
    step: LOCK_STEP[name],
    last: i === order.length - 1,
  }));
}

// A room grading itself: locks, a guard inside, bars to roll under and
// a short fuse all make the walls' job harder.
export function difficultyOf(level) {
  let score = level.locks.length * 2;
  if (level.guard) score += 2 + Math.round(level.guard.speed);
  if (level.grates.length > 0) score += 1;
  if (level.blocks.some((b) => b.kind === 'panel')) score += 1;
  if (level.time <= 150) score += 1;
  const label = score <= 4 ? 'a gentle room'
    : score <= 6 ? 'a room with habits'
      : score <= 8 ? 'a difficult room'
        : 'the hardest room in the house';
  return { score, label, pips: Math.min(5, Math.ceil(score / 2)) };
}

export function fmtClock(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}

// The dossier, as lines the room would write about tonight.
export function dossierLines(level) {
  const lines = [];
  lines.push(`TONIGHT YOU ARE: ${level.name.replace(/^Room \d+ · /, '')}`);
  lines.push(level.sub);
  lines.push('');
  lines.push(`The guard returns in ${fmtClock(level.time)}` +
    (level.guard ? ', and his patrol walks inside you.' : '. No patrol walks inside you tonight.'));
  if (level.clue) {
    lines.push(level.clue.uv
      ? 'A code sleeps on your poster in hidden ink. Only your darkness shows it.'
      : 'Your stopped clock remembers the code. He must stand beneath it to read you.');
  }
  if (level.grates.length > 0) {
    lines.push('Bars cross your floor: people stop, loose things roll under when you tilt.');
  }
  const panels = level.blocks.filter((b) => b.kind === 'panel').length;
  const shelves = level.blocks.filter((b) => b.kind === 'shelf').length;
  if (panels) lines.push('One of your walls slides on rails. It is a door only you can open.');
  if (shelves) lines.push('Your bookshelf slides too — a wall a torch cannot see through.');
  lines.push('');
  lines.push('You do not escape. You let him out.');
  return lines;
}

// Chalk blueprint: the room drawn as its own floor plan, prisoner as a
// striped dot, guard patrol as a dashed threat line, door in gold.
export function drawBlueprint(ctx, level, x, y, w) {
  const tile = w / GRID_W;
  const h = tile * GRID_H;
  ctx.save();
  ctx.fillStyle = 'rgba(16,24,32,0.92)';
  ctx.strokeStyle = 'rgba(127,212,193,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - 10, y - 10, w + 20, h + 20, 10);
  ctx.fill();
  ctx.stroke();
  const wallSet = new Set(level.walls.map(([wx, wy]) => wx + ',' + wy));
  const grateSet = new Set(level.grates.map(([gx, gy]) => gx + ',' + gy));
  for (let ty = 0; ty < GRID_H; ty++) {
    for (let tx = 0; tx < GRID_W; tx++) {
      const px = x + tx * tile;
      const py = y + ty * tile;
      const border = tx === 0 || ty === 0 || tx === GRID_W - 1 || ty === GRID_H - 1;
      if (border || wallSet.has(tx + ',' + ty)) {
        ctx.fillStyle = 'rgba(127,212,193,0.34)';
        ctx.fillRect(px + 1, py + 1, tile - 2, tile - 2);
      } else if (grateSet.has(tx + ',' + ty)) {
        ctx.strokeStyle = 'rgba(232,179,75,0.75)';
        ctx.lineWidth = 1.4;
        for (let bar = 1; bar <= 3; bar++) {
          ctx.beginPath();
          ctx.moveTo(px + (tile / 4) * bar, py + 2);
          ctx.lineTo(px + (tile / 4) * bar, py + tile - 2);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = 'rgba(127,212,193,0.13)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
      }
    }
  }
  // Sliding parts of the room itself, in gold.
  for (const block of level.blocks) {
    ctx.fillStyle = block.kind === 'panel' ? '#ffd76a' : 'rgba(255,215,106,0.55)';
    ctx.fillRect(x + block.x * tile + 2, y + block.y * tile + 2, tile - 4, tile - 4);
  }
  // Loose things the floor can roll.
  for (const item of level.items) {
    ctx.fillStyle = item.kind === 'key' ? '#ffe9a8' : '#c9d6df';
    ctx.beginPath();
    ctx.arc(x + item.x * tile, y + item.y * tile, tile * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  if (level.clue) {
    ctx.fillStyle = '#b79ced';
    ctx.fillRect(x + level.clue.x * tile + 3, y + level.clue.y * tile + 3, tile - 6, tile - 6);
  }
  // The guard's patrol, dashed in warning red.
  if (level.guard) {
    ctx.strokeStyle = 'rgba(255,110,90,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    level.guard.path.forEach(([gx, gy], i) => {
      const px = x + gx * tile;
      const py = y + gy * tile;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const [gx, gy] = level.guard.path[0];
    ctx.fillStyle = '#ff6e5a';
    ctx.beginPath();
    ctx.arc(x + gx * tile, y + gy * tile, tile * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // The prisoner, striped, where he wakes.
  const [prx, pry] = level.prisoner;
  ctx.fillStyle = '#f6ead0';
  ctx.beginPath();
  ctx.arc(x + prx * tile, y + pry * tile, tile * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#332c24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + prx * tile - tile * 0.3, y + pry * tile);
  ctx.lineTo(x + prx * tile + tile * 0.3, y + pry * tile);
  ctx.stroke();
  // The door: the only part of the room that is an exit.
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(x + DOOR.x * tile + 2, y + DOOR.y * tile + 2, tile - 4, tile - 4);
  ctx.font = '900 11px Verdana, sans-serif';
  ctx.fillStyle = '#332c24';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', x + (DOOR.x + 0.5) * tile, y + (DOOR.y + 0.62) * tile);
  ctx.restore();
  return h;
}

// The full briefing card: blueprint left, dossier and lock chain right,
// one button — become the room. Enter does the same (app handles keys).
export function drawBriefing(ctx, level, viewW, viewH, drawButton, ui, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,18,0.8)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.font = '900 40px Georgia, serif';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText(level.name.toUpperCase(), viewW / 2, 72);
  ctx.font = 'italic 600 17px Georgia, serif';
  ctx.fillStyle = '#e8d9ae';
  ctx.fillText('you are not escaping this room — you are about to be it', viewW / 2, 100);

  const diff = difficultyOf(level);
  drawBlueprint(ctx, level, 92, 168, 540);
  ctx.textAlign = 'left';
  ctx.font = '700 13px Verdana, sans-serif';
  ctx.fillStyle = '#7fd4c1';
  ctx.fillText('YOUR FLOOR PLAN · gold slides · red patrols · stripes wake', 92, 540);
  ctx.font = '900 16px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('◆'.repeat(diff.pips) + '◇'.repeat(5 - diff.pips) + '  ' + diff.label, 92, 572);

  const rx = 692;
  let ry = 168;
  ctx.font = '600 16px Georgia, serif';
  ctx.fillStyle = '#e6dcc0';
  for (const line of dossierLines(level)) {
    if (!line) { ry += 12; continue; }
    ry += wrapBrief(ctx, line, rx, ry, 500, 22);
  }
  ry += 14;
  ctx.font = '900 15px Verdana, sans-serif';
  ctx.fillStyle = '#cbbd97';
  ctx.fillText('THE LOCKS ON YOU, IN ORDER', rx, ry);
  ry += 26;
  lockChain(level).forEach((link, i) => {
    ctx.font = '900 16px Georgia, serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`${i + 1}. ${link.label}`, rx, ry);
    ry += 22;
    ctx.font = '600 14.5px Georgia, serif';
    ctx.fillStyle = '#e6dcc0';
    ry += wrapBrief(ctx, link.step, rx + 18, ry, 482, 20);
    ry += 8;
  });
  const pulse = 0.9 + Math.sin(time * 2.4) * 0.1;
  ctx.globalAlpha = pulse;
  drawButton(ctx, ui, 'become', viewW / 2 - 170, viewH - 96, 340, 58, '▶  BECOME THE ROOM', { primary: true, font: 19 });
  ctx.globalAlpha = 1;
  drawButton(ctx, ui, 'back', 92, viewH - 88, 150, 44, '← ROOMS', { font: 14 });
  ctx.restore();
}

function wrapBrief(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) {
    ctx.fillText(line, x, y + lines * lineHeight);
    lines++;
  }
  return lines * lineHeight;
}
