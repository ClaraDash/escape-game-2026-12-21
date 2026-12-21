// render.js — the room seen whole, in one frame, the way the room sees
// itself: floorboards and rug, wallpaper and pipes, a door wearing its
// three locks, a keypad and a pressure dial beside it, a clue in plain
// sight on the north wall, and two small men — one striped, one with a
// torch whose cone of sight your furniture can cut. Everything is drawn
// with canvas paths; there are no images to load.

import { GRID_W, GRID_H, DOOR } from './levels.js';
import { blocksSight } from './sim.js';
import { makeRng } from './rng.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 54;
export const OX = 154;
export const OY = 60;

export const tileToPx = (x, y) => [OX + x * TILE, OY + y * TILE];
export const pxToTile = (px, py) => [(px - OX) / TILE, (py - OY) / TILE];
export const KEYPAD_RECT = { x: OX + 17 * TILE + 4, y: OY + 4 * TILE + 2, w: 46, h: 50 };
export const DIAL_RECT = { x: OX + 17 * TILE + 2, y: OY + 6 * TILE + 2, w: 50, h: 50 };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const dust = (() => {
  const rng = makeRng(4242);
  return Array.from({ length: 70 }, () => [rng(), rng(), rng() * 6.28, 0.6 + rng() * 1.6]);
})();

function drawExterior(ctx, state, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#17141f');
  g.addColorStop(1, '#0d0b13');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // The corridor beyond the east wall: the returning guard's shadow grows
  // as his countdown runs down.
  const frac = 1 - Math.max(0, state.timeLeft) / state.level.time;
  const gx = OX + GRID_W * TILE + 58;
  const gy = OY + 5.5 * TILE;
  ctx.save();
  ctx.globalAlpha = 0.12 + frac * 0.5;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(gx, gy + 66, 30 + frac * 16, 10, 0, 0, 6.29);
  ctx.fill();
  ctx.fillRect(gx - 13 - frac * 5, gy - 34 - frac * 26, 26 + frac * 10, 100 + frac * 26);
  ctx.beginPath();
  ctx.arc(gx, gy - 46 - frac * 26, 15 + frac * 5, 0, 6.29);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(gx, gy - 120);
  ctx.rotate(Math.PI / 2);
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(232,179,75,0.55)';
  ctx.fillText('T H E   C O R R I D O R', 0, 0);
  ctx.restore();
  // Pipes running away into the dark on the west side.
  ctx.strokeStyle = 'rgba(120,110,140,0.22)';
  ctx.lineWidth = 5;
  for (const off of [46, 78, 110]) {
    ctx.beginPath();
    ctx.moveTo(off, 30);
    ctx.lineTo(off, VIEW_H - 30);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(232,179,75,0.5)';
  for (let i = 0; i < 5; i++) {
    const y = 90 + i * 130 + Math.sin(time * 0.7 + i) * 3;
    ctx.beginPath();
    ctx.arc(78, y, 3, 0, 6.29);
    ctx.fill();
  }
}

function drawFloor(ctx, state, time) {
  const pal = state.level.palette;
  const [rx, ry] = tileToPx(0, 0);
  // Floorboards, checker-worn, leaning with your tilt.
  for (let y = 1; y < GRID_H - 1; y++) {
    for (let x = 1; x < GRID_W - 1; x++) {
      const [px, py] = tileToPx(x, y);
      ctx.fillStyle = (x + y) % 2 ? pal.floorA : pal.floorB;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
      ctx.strokeStyle = 'rgba(255,240,210,0.05)';
      ctx.beginPath();
      ctx.moveTo(px + 4, py + TILE * 0.33);
      ctx.lineTo(px + TILE - 4, py + TILE * 0.33);
      ctx.moveTo(px + 4, py + TILE * 0.68);
      ctx.lineTo(px + TILE - 4, py + TILE * 0.68);
      ctx.stroke();
    }
  }
  // Rug in the middle of the room, worn thin where he paces.
  const [rugX, rugY] = tileToPx(5.4, 4.1);
  ctx.fillStyle = pal.rug;
  rr(ctx, rugX, rugY, TILE * 6.2, TILE * 2.9, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,0.35)';
  ctx.lineWidth = 3;
  rr(ctx, rugX + 9, rugY + 9, TILE * 6.2 - 18, TILE * 2.9 - 18, 7);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,0.16)';
  ctx.lineWidth = 2;
  rr(ctx, rugX + 22, rugY + 22, TILE * 6.2 - 44, TILE * 2.9 - 44, 5);
  ctx.stroke();
  // Tilt shading: light slides across your floor as you lean.
  const t = state.tilt;
  if (Math.abs(t.x) + Math.abs(t.y) > 0.05) {
    const gx = rx + GRID_W * TILE * (0.5 - t.x * 0.45);
    const gy = ry + GRID_H * TILE * (0.5 - t.y * 0.45);
    const grad = ctx.createRadialGradient(gx, gy, 60, gx, gy, 640);
    grad.addColorStop(0, 'rgba(255,230,180,0.20)');
    grad.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(rx + TILE, ry + TILE, (GRID_W - 2) * TILE, (GRID_H - 2) * TILE);
  }
  // Dust in the lamp light.
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  for (const [dx, dy, phase, size] of dust) {
    const x = rx + TILE + dx * (GRID_W - 2) * TILE + Math.sin(time * 0.24 + phase) * 9;
    const y = ry + TILE + dy * (GRID_H - 2) * TILE + Math.cos(time * 0.19 + phase) * 7;
    ctx.globalAlpha = 0.10 + 0.12 * Math.sin(time + phase);
    ctx.beginPath();
    ctx.arc(x, y, size, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}


// Wear and memory: stains, cracks, scattered letters he never sent, tally
// marks counting days on the west wall. Seeded per room so it never moves.
function drawFloorWear(ctx, state) {
  const rng = makeRng(9000 + state.levelIndex * 733);
  for (let i = 0; i < 26; i++) {
    const x = OX + TILE + rng() * (GRID_W - 2) * TILE;
    const y = OY + TILE + rng() * (GRID_H - 2) * TILE;
    ctx.fillStyle = `rgba(20,14,8,${0.05 + rng() * 0.09})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 14 + rng() * 42, 8 + rng() * 20, rng() * 3, 0, 6.29);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(24,18,12,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) {
    let x = OX + TILE + rng() * (GRID_W - 2) * TILE;
    let y = OY + TILE + rng() * (GRID_H - 2) * TILE;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (rng() - 0.5) * 56;
      y += (rng() - 0.5) * 34;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Letters and a fallen book, where a man has paced.
  for (let i = 0; i < 6; i++) {
    const x = OX + TILE * (1.6 + rng() * 13);
    const y = OY + TILE * (1.6 + rng() * 7.6);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * 3.14);
    ctx.fillStyle = 'rgba(232,224,204,0.5)';
    ctx.fillRect(-9, -6, 18, 12);
    ctx.strokeStyle = 'rgba(90,80,60,0.7)';
    ctx.lineWidth = 1;
    for (let l = 0; l < 3; l++) {
      ctx.beginPath();
      ctx.moveTo(-6, -3 + l * 3.4);
      ctx.lineTo(6, -3 + l * 3.4);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Rug diamonds.
  const [rugX, rugY] = tileToPx(5.4, 4.1);
  ctx.strokeStyle = 'rgba(255,220,170,0.20)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const cx = rugX + 52 + i * 62;
    const cy = rugY + TILE * 1.45;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 26);
    ctx.lineTo(cx + 26, cy);
    ctx.lineTo(cx, cy + 26);
    ctx.lineTo(cx - 26, cy);
    ctx.closePath();
    ctx.stroke();
  }
}

function drawWallWear(ctx, state) {
  // Tally marks on the west wall: he has been counting, and so have you.
  const rng = makeRng(500 + state.levelIndex * 91);
  ctx.strokeStyle = 'rgba(240,232,210,0.55)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let group = 0; group < 6; group++) {
    const gx = OX + 9 + (group % 2) * 26;
    const gy = OY + TILE * (2.05 + Math.floor(group / 2) * 1.05) + rng() * 5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + i * 3.4, gy);
      ctx.lineTo(gx + i * 3.4 - 1.4, gy + 15);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(gx - 3, gy + 13);
    ctx.lineTo(gx + 13, gy + 2);
    ctx.stroke();
  }
  // Skirting shadow where wall meets floor.
  const grad = ctx.createLinearGradient(0, OY + TILE, 0, OY + TILE + 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(OX + TILE, OY + TILE, (GRID_W - 2) * TILE, 30);
  const gradS = ctx.createLinearGradient(0, OY + (GRID_H - 1) * TILE - 26, 0, OY + (GRID_H - 1) * TILE);
  gradS.addColorStop(0, 'rgba(0,0,0,0)');
  gradS.addColorStop(1, 'rgba(0,0,0,0.30)');
  ctx.fillStyle = gradS;
  ctx.fillRect(OX + TILE, OY + (GRID_H - 1) * TILE - 26, (GRID_W - 2) * TILE, 26);
}

function drawGrates(ctx, state) {
  for (const k of state.grates) {
    const [x, y] = k.split(',').map(Number);
    const [px, py] = tileToPx(x, y);
    ctx.fillStyle = '#23262b';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#4b5158';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 5 + i * 10, py + 3, 5, TILE - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(px, py, TILE, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(px, py + TILE - 7, TILE, 7);
  }
}

function drawWalls(ctx, state, time) {
  const pal = state.level.palette;
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (!state.walls.has(x + ',' + y)) continue;
      if (x === DOOR.x && y === DOOR.y) continue;
      const border = x === 0 || y === 0 || x === GRID_W - 1 || y === GRID_H - 1;
      const [px, py] = tileToPx(x, y);
      ctx.fillStyle = border ? pal.wall : pal.wallDark;
      ctx.fillRect(px, py, TILE, TILE);
      // Brick courses.
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 1;
      for (let r = 1; r < 4; r++) {
        ctx.beginPath();
        ctx.moveTo(px, py + r * TILE / 4);
        ctx.lineTo(px + TILE, py + r * TILE / 4);
        ctx.stroke();
      }
      const off = (y % 2) * TILE / 2;
      ctx.beginPath();
      ctx.moveTo(px + off, py);
      ctx.lineTo(px + off, py + TILE / 2);
      ctx.moveTo(px + TILE - off, py + TILE / 2);
      ctx.lineTo(px + TILE - off, py + TILE);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,235,200,0.10)';
      ctx.fillRect(px, py, TILE, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.fillRect(px, py + TILE - 6, TILE, 6);
      if (!border) {
        ctx.fillStyle = 'rgba(232,179,75,0.5)';
        ctx.beginPath();
        ctx.arc(px + TILE / 2, py + TILE / 2, 3, 0, 6.29);
        ctx.fill();
      }
    }
  }
  drawNorthWallDressing(ctx, state, time);
}

function drawNorthWallDressing(ctx, state, time) {
  const pal = state.level.palette;
  // A pipe runs the length of the north wall: knock on it and he hears you.
  const [, py] = tileToPx(0, 0);
  ctx.strokeStyle = '#6d7680';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(OX + TILE, py + 13);
  ctx.lineTo(OX + (GRID_W - 1) * TILE, py + 13);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(OX + TILE, py + 10);
  ctx.lineTo(OX + (GRID_W - 1) * TILE, py + 10);
  ctx.stroke();
  ctx.fillStyle = '#565e66';
  for (let x = 2; x < GRID_W - 1; x += 3) {
    const [px] = tileToPx(x, 0);
    ctx.fillRect(px - 3, py + 6, 6, 15);
  }
  // Barred window with moonlight, unless the clue needs that stretch.
  const clueX = state.level.clue ? state.level.clue.x : -9;
  if (Math.abs(clueX - 11) > 1) {
    const [wx, wy] = tileToPx(11, 0);
    ctx.fillStyle = '#101826';
    rr(ctx, wx + 4, wy + 16, TILE * 1.8, 34, 4);
    ctx.fill();
    ctx.fillStyle = '#e8e4c8';
    ctx.beginPath();
    ctx.arc(wx + TILE * 1.45, wy + 28, 8, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#101826';
    ctx.beginPath();
    ctx.arc(wx + TILE * 1.45 + 5, wy + 25, 7, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = 'rgba(230,235,255,0.8)';
    for (let i = 0; i < 7; i++) ctx.fillRect(wx + 12 + i * 13, wy + 22 + (i % 3) * 9, 2, 2);
    ctx.strokeStyle = '#39404a';
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(wx + 12 + i * 19, wy + 16);
      ctx.lineTo(wx + 12 + i * 19, wy + 50);
      ctx.stroke();
    }
    // Moonlight pool on the floor.
    ctx.save();
    ctx.globalAlpha = 0.10 + Math.sin(time * 0.5) * 0.015;
    ctx.fillStyle = '#bcd2ff';
    ctx.beginPath();
    ctx.moveTo(wx + 8, wy + TILE);
    ctx.lineTo(wx + TILE * 1.8, wy + TILE);
    ctx.lineTo(wx + TILE * 2.5, wy + TILE * 3.4);
    ctx.lineTo(wx + TILE * 0.7, wy + TILE * 3.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  drawClue(ctx, state, time);
  void pal;
}

// The clue in plain sight: poster, stopped clock, or pressure gauge.
function drawClue(ctx, state, time) {
  const clue = state.level.clue;
  if (!clue) return;
  const [px, py] = tileToPx(clue.x, clue.y);
  const dim = state.lightsDim > 0;
  if (clue.kind === 'poster') {
    ctx.fillStyle = '#d8cdb2';
    rr(ctx, px - 24, py + 8, TILE + 48, 46, 3);
    ctx.fill();
    ctx.strokeStyle = '#8a7a58';
    ctx.lineWidth = 2;
    rr(ctx, px - 24, py + 8, TILE + 48, 46, 3);
    ctx.stroke();
    // The room's eye, watching from its own poster.
    ctx.strokeStyle = '#4a3f30';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(px + TILE / 2, py + 19, 19, 9, 0, 0, 6.29);
    ctx.stroke();
    ctx.fillStyle = '#4a3f30';
    ctx.beginPath();
    ctx.arc(px + TILE / 2 + Math.sin(time * 0.6) * 5, py + 19, 5.5, 0, 6.29);
    ctx.fill();
    ctx.font = '700 9.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5a4c38';
    if (!dim && !state.codeLearned) ctx.fillText('THE WALLS ARE KIND', px + TILE / 2, py + 45);
    if (dim || state.codeLearned) {
      ctx.save();
      ctx.shadowColor = '#7df0ff';
      ctx.shadowBlur = dim ? 16 : 6;
      ctx.font = '900 24px "Courier New", monospace';
      ctx.fillStyle = dim ? '#bffcff' : 'rgba(150,240,255,0.75)';
      ctx.fillText(state.level.code.split('').join(' '), px + TILE / 2, py + 47);
      ctx.restore();
    }
  } else if (clue.kind === 'clock') {
    ctx.fillStyle = '#2c2620';
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + 29, 26, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#e6dcc2';
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + 29, 22, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#3a3226';
    ctx.font = '700 9px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('12', px + TILE / 2, py + 19);
    ctx.fillText('6', px + TILE / 2, py + 47);
    // Stopped at 9:25 — the code, for anyone who looks.
    const hourA = ((9 + 25 / 60) / 12) * Math.PI * 2 - Math.PI / 2;
    const minA = (25 / 60) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#2c2620';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 30);
    ctx.lineTo(px + TILE / 2 + Math.cos(hourA) * 11, py + 30 + Math.sin(hourA) * 11);
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 30);
    ctx.lineTo(px + TILE / 2 + Math.cos(minA) * 16, py + 30 + Math.sin(minA) * 16);
    ctx.stroke();
    ctx.fillStyle = '#8a2f28';
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + 30, 3, 0, 6.29);
    ctx.fill();
  } else if (clue.kind === 'gauge') {
    ctx.fillStyle = '#26313a';
    rr(ctx, px - 6, py + 12, TILE + 12, 42, 5);
    ctx.fill();
    ctx.fillStyle = '#dfe6ea';
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + 33, 17, 0, 6.29);
    ctx.fill();
    // Red mark at the dial's target pressure.
    const target = state.level.dialTarget || 0;
    const a = (target - 90) * Math.PI / 180;
    ctx.strokeStyle = '#c33';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 + Math.cos(a) * 11, py + 33 + Math.sin(a) * 11);
    ctx.lineTo(px + TILE / 2 + Math.cos(a) * 17, py + 33 + Math.sin(a) * 17);
    ctx.stroke();
    ctx.strokeStyle = '#33414c';
    ctx.lineWidth = 2.4;
    const na = (state.dialAngle - 90) * Math.PI / 180;
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 33);
    ctx.lineTo(px + TILE / 2 + Math.cos(na) * 14, py + 33 + Math.sin(na) * 14);
    ctx.stroke();
    ctx.font = '700 8px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fb4c0';
    ctx.fillText('PRESSURE', px + TILE / 2, py + 51);
  }
}

export function drawLockIcon(ctx, x, y, open, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = open ? '#7dd87d' : '#e8b34b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (open) ctx.arc(3, -4, 6, Math.PI, Math.PI * 1.9);
  else ctx.arc(0, -4, 6, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = open ? '#3f6b3f' : '#8a6a24';
  rr(ctx, -8, -4, 16, 13, 3);
  ctx.fill();
  ctx.fillStyle = '#14100a';
  ctx.beginPath();
  ctx.arc(0, 2, 2.6, 0, 6.29);
  ctx.fill();
  ctx.fillRect(-1.2, 2, 2.4, 5);
  ctx.restore();
}

// The door wears its locks where everyone can count them; the keypad and
// the dial flank it on the east wall.
function drawDoorAndDevices(ctx, state, time) {
  const [dx, dy] = tileToPx(DOOR.x, DOOR.y);
  const open = Object.values(state.locks).every((l) => l.open);
  // Door frame spilling a little into the room so it reads at a glance.
  ctx.fillStyle = '#241c14';
  ctx.fillRect(dx - 20, dy - 26, TILE + 20, TILE + 52);
  if (open) {
    const grad = ctx.createLinearGradient(dx, 0, dx + TILE, 0);
    grad.addColorStop(0, '#ffe9b0');
    grad.addColorStop(1, '#fff7dc');
    ctx.fillStyle = grad;
    ctx.fillRect(dx - 14, dy - 20, TILE + 8, TILE + 40);
    // The door itself, swung into the corridor.
    ctx.fillStyle = '#5a4630';
    ctx.save();
    ctx.translate(dx + TILE - 4, dy - 20);
    ctx.transform(0.32, 0.1, 0, 1, 0, 0);
    ctx.fillRect(0, 0, TILE, TILE + 40);
    ctx.restore();
  } else {
    ctx.fillStyle = '#4c3a26';
    ctx.fillRect(dx - 14, dy - 20, TILE + 8, TILE + 40);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(dx + 4 + i * 13, dy - 20);
      ctx.lineTo(dx + 4 + i * 13, dy + TILE + 20);
      ctx.stroke();
    }
    ctx.fillStyle = '#101826';
    ctx.beginPath();
    ctx.arc(dx + TILE / 2 - 2, dy + 2, 11, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = '#8a94a0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dx + TILE / 2 - 2, dy + 2, 11, 0, 6.29);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,233,168,0.85)';
    ctx.beginPath();
    ctx.arc(dx + TILE / 2 - 5, dy - 1, 4, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = '#6d7680';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(dx - 4, dy + 6);
    ctx.lineTo(dx + TILE - 6, dy + 6);
    ctx.moveTo(dx - 4, dy + TILE - 6);
    ctx.lineTo(dx + TILE - 6, dy + TILE - 6);
    ctx.stroke();
  }
  // EXIT sign, always lit — the room wants him to want it.
  ctx.save();
  ctx.shadowColor = '#5eff8a';
  ctx.shadowBlur = 12 + Math.sin(time * 3) * 3;
  ctx.fillStyle = '#0d2b16';
  rr(ctx, dx - 76, dy - 48, 68, 21, 4);
  ctx.fill();
  ctx.font = '900 15px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7dff9e';
  ctx.fillText('EXIT →', dx - 42, dy - 33);
  ctx.restore();
  // Lock plates stacked on the door's room-side edge.
  const lockNames = Object.keys(state.locks);
  lockNames.forEach((name, i) => {
    const ly = dy + 2 + i * 26;
    ctx.fillStyle = 'rgba(16,12,8,0.82)';
    rr(ctx, dx - 42, ly - 12, 26, 24, 5);
    ctx.fill();
    ctx.strokeStyle = state.locks[name].open ? '#7dd87d' : '#e8b34b';
    ctx.lineWidth = 1.6;
    rr(ctx, dx - 42, ly - 12, 26, 24, 5);
    ctx.stroke();
    drawLockIcon(ctx, dx - 29, ly, state.locks[name].open, 0.82);
  });
  drawKeypadDevice(ctx, state, time);
  drawDialDevice(ctx, state, time);
}

function drawKeypadDevice(ctx, state, time) {
  const r = KEYPAD_RECT;
  const has = !!state.locks.code;
  ctx.fillStyle = '#1d232b';
  rr(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.fill();
  ctx.strokeStyle = has && !state.locks.code.open ? '#e8b34b' : '#4a5560';
  ctx.lineWidth = 2;
  rr(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.stroke();
  const lit = has && state.locks.code.open;
  ctx.fillStyle = lit ? '#2e7d4f' : (has ? '#3a2c14' : '#232a31');
  rr(ctx, r.x + 5, r.y + 5, r.w - 10, 13, 3);
  ctx.fill();
  ctx.font = '900 10px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = lit ? '#bfffd4' : '#e8b34b';
  ctx.fillText(lit ? 'OPEN' : (has ? '• • •' : '— — —'), r.x + r.w / 2, r.y + 15);
  ctx.fillStyle = has ? '#aeb9c2' : '#5a646e';
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      ctx.beginPath();
      ctx.arc(r.x + 11 + col * 12, r.y + 27 + row * 8, 3, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.font = '700 8px Verdana, sans-serif';
  ctx.fillStyle = has ? '#e8d9ae' : 'rgba(200,205,215,0.4)';
  ctx.fillText('KEYPAD', r.x + r.w / 2, r.y + r.h + 11);
  if (has && !state.locks.code.open && Math.sin(time * 4) > 0.4) {
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.arc(r.x + r.w - 7, r.y + 7, 3, 0, 6.29);
    ctx.fill();
  }
}

function drawDialDevice(ctx, state, time) {
  const r = DIAL_RECT;
  const has = !!state.locks.dial;
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  ctx.fillStyle = '#26313a';
  rr(ctx, r.x, r.y, r.w, r.h, 7);
  ctx.fill();
  ctx.strokeStyle = has && !state.locks.dial.open ? '#8fd0e8' : '#4a5560';
  ctx.lineWidth = 2;
  rr(ctx, r.x, r.y, r.w, r.h, 7);
  ctx.stroke();
  ctx.fillStyle = '#dfe6ea';
  ctx.beginPath();
  ctx.arc(cx, cy, 19, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#7a8a94';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15);
    ctx.lineTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
    ctx.stroke();
  }
  if (has) {
    const a = ((state.level.dialTarget || 0) - 90) * Math.PI / 180;
    ctx.strokeStyle = '#d23b2e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12);
    ctx.lineTo(cx + Math.cos(a) * 19, cy + Math.sin(a) * 19);
    ctx.stroke();
  }
  const na = (state.dialAngle - 90) * Math.PI / 180;
  ctx.strokeStyle = state.crankFitted || !has ? '#22303a' : '#98a4ac';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * 16, cy + Math.sin(na) * 16);
  ctx.stroke();
  ctx.fillStyle = state.crankFitted ? '#b5762a' : '#5a646e';
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, 6.29);
  ctx.fill();
  if (state.crankFitted && !state.locks.dial.open) {
    // The fitted crank, waiting for the room's hand.
    const hx = cx + Math.cos(na + 2.4) * 13, hy = cy + Math.sin(na + 2.4) * 13;
    ctx.strokeStyle = '#b5762a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#e0a24e';
    ctx.beginPath();
    ctx.arc(hx, hy, 5, 0, 6.29);
    ctx.fill();
  }
  ctx.font = '700 8px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = has ? '#cfe8f2' : 'rgba(200,205,215,0.4)';
  ctx.fillText('DIAL [ ]', cx, r.y + r.h + 11);
  void time;
}

function drawFurniture(ctx, state) {
  for (const f of state.furniture) {
    const [px, py] = tileToPx(f.x, f.y);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(px + TILE / 2, py + TILE - 5, TILE * 0.42, 7, 0, 0, 6.29);
    ctx.fill();
    if (f.kind === 'bed') {
      ctx.fillStyle = '#5a4a3a';
      rr(ctx, px + 3, py + 8, TILE - 6, TILE - 14, 5);
      ctx.fill();
      ctx.fillStyle = '#8a94a4';
      rr(ctx, px + 6, py + 12, TILE - 12, TILE - 24, 4);
      ctx.fill();
      ctx.fillStyle = '#d8d2c2';
      rr(ctx, px + 8, py + 13, TILE - 16, 13, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(90,110,150,0.55)';
      for (let i = 0; i < 3; i++) ctx.fillRect(px + 7, py + 30 + i * 6, TILE - 14, 3);
    } else if (f.kind === 'table') {
      ctx.fillStyle = '#6b5136';
      rr(ctx, px + 3, py + 10, TILE - 6, TILE - 20, 4);
      ctx.fill();
      ctx.fillStyle = '#7d6244';
      rr(ctx, px + 3, py + 10, TILE - 6, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#e8e0cc';
      ctx.fillRect(px + 14, py + 22, 16, 11);
      ctx.strokeStyle = '#9a8a6a';
      ctx.strokeRect(px + 14, py + 22, 16, 11);
      ctx.fillStyle = '#c8b890';
      ctx.beginPath();
      ctx.arc(px + TILE - 14, py + 24, 5, 0, 6.29);
      ctx.fill();
    } else if (f.kind === 'chair') {
      ctx.fillStyle = '#5f4a32';
      rr(ctx, px + 13, py + 12, 28, 26, 4);
      ctx.fill();
      ctx.fillStyle = '#4c3a26';
      ctx.fillRect(px + 13, py + 12, 28, 8);
    } else if (f.kind === 'plant') {
      ctx.fillStyle = '#7a4632';
      ctx.beginPath();
      ctx.moveTo(px + 17, py + 34);
      ctx.lineTo(px + 37, py + 34);
      ctx.lineTo(px + 33, py + 50);
      ctx.lineTo(px + 21, py + 50);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3f7a4a';
      ctx.lineWidth = 3.4;
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.42;
        ctx.beginPath();
        ctx.moveTo(px + 27, py + 34);
        ctx.quadraticCurveTo(
          px + 27 + Math.cos(a) * 14, py + 34 + Math.sin(a) * 14,
          px + 27 + Math.cos(a) * 21, py + 34 + Math.sin(a) * 21 + 5);
        ctx.stroke();
      }
    } else if (f.kind === 'sink') {
      ctx.fillStyle = '#aeb8be';
      rr(ctx, px + 6, py + 14, TILE - 12, 28, 6);
      ctx.fill();
      ctx.fillStyle = '#7e8a91';
      rr(ctx, px + 12, py + 19, TILE - 24, 17, 5);
      ctx.fill();
      ctx.strokeStyle = '#5a646e';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(px + TILE / 2, py + 14);
      ctx.lineTo(px + TILE / 2, py + 6);
      ctx.lineTo(px + TILE / 2 + 8, py + 6);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawItems(ctx, state, time) {
  for (const it of state.items) {
    if (it.taken) continue;
    const [px, py] = tileToPx(it.x, it.y);
    // Rolling trail.
    if (it.trail.length > 1) {
      ctx.strokeStyle = 'rgba(255,220,150,0.32)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      it.trail.forEach(([tx, ty], i) => {
        const [qx, qy] = tileToPx(tx, ty);
        if (i === 0) ctx.moveTo(qx, qy);
        else ctx.lineTo(qx, qy);
      });
      ctx.stroke();
    }
    const bob = Math.sin(time * 3 + it.x) * 2;
    const glow = ctx.createRadialGradient(px, py, 2, px, py, 30);
    glow.addColorStop(0, 'rgba(255,214,110,0.5)');
    glow.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, 30, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(px, py + 12, 13, 4.4, 0, 0, 6.29);
    ctx.fill();
    ctx.save();
    ctx.translate(px, py + bob - 4);
    if (it.kind === 'key') {
      ctx.rotate(-0.5 + Math.sin(time * 2) * 0.08);
      ctx.strokeStyle = '#f2c14e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(-9, 0, 8, 0, 6.29);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.lineTo(17, 0);
      ctx.stroke();
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(11, 0); ctx.lineTo(11, 8);
      ctx.moveTo(17, 0); ctx.lineTo(17, 10);
      ctx.stroke();
    } else if (it.kind === 'crank') {
      ctx.rotate(time * 0.4 % 0.6 - 0.3);
      ctx.strokeStyle = '#c98a3e';
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(-13, 8);
      ctx.lineTo(2, 8);
      ctx.lineTo(2, -8);
      ctx.lineTo(14, -8);
      ctx.stroke();
      ctx.fillStyle = '#8a5a24';
      ctx.beginPath();
      ctx.arc(14, -8, 5.6, 0, 6.29);
      ctx.fill();
    } else {
      const grad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 13);
      grad.addColorStop(0, '#ffe9a8');
      grad.addColorStop(1, '#a87c2a');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, 6.29);
      ctx.fill();
    }
    ctx.restore();
    ctx.font = '700 9px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,232,180,0.92)';
    ctx.fillText(it.kind === 'key' ? 'BRASS KEY' : it.kind === 'crank' ? 'CRANK' : '', px, py + 26);
  }
}

function drawBlocks(ctx, state, time, ui) {
  for (const b of state.blocks) {
    const [px, py] = tileToPx(b.px - 0.5, b.py - 0.5);
    const selected = ui && ui.selectedBlock === b.id && state.phase === 'play';
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(px + TILE / 2, py + TILE - 3, TILE * 0.46, 8, 0, 0, 6.29);
    ctx.fill();
    if (b.kind === 'panel') {
      // Rails in the wall plane, above and below.
      ctx.strokeStyle = 'rgba(150,160,170,0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px + 8, py - TILE * 1.6);
      ctx.lineTo(px + 8, py + TILE * 2.6);
      ctx.moveTo(px + TILE - 8, py - TILE * 1.6);
      ctx.lineTo(px + TILE - 8, py + TILE * 2.6);
      ctx.stroke();
      const grad = ctx.createLinearGradient(px, py, px + TILE, py);
      grad.addColorStop(0, '#5d6670');
      grad.addColorStop(0.5, '#7c8791');
      grad.addColorStop(1, '#4c545c');
      ctx.fillStyle = grad;
      rr(ctx, px + 2, py - 4, TILE - 4, TILE + 8, 5);
      ctx.fill();
      ctx.strokeStyle = '#2e343a';
      ctx.lineWidth = 2.4;
      rr(ctx, px + 2, py - 4, TILE - 4, TILE + 8, 5);
      ctx.stroke();
      ctx.fillStyle = '#394048';
      for (const [rx, ry] of [[10, 4], [TILE - 10, 4], [10, TILE - 4], [TILE - 10, TILE - 4], [10, TILE / 2], [TILE - 10, TILE / 2]]) {
        ctx.beginPath();
        ctx.arc(px + rx, py + ry, 3.2, 0, 6.29);
        ctx.fill();
      }
      // Slide arrows: this wall moves, and says so.
      ctx.fillStyle = '#ffd76a';
      const pulse = 0.65 + Math.sin(time * 4) * 0.35;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.moveTo(px + TILE / 2, py + 8);
      ctx.lineTo(px + TILE / 2 - 8, py + 19);
      ctx.lineTo(px + TILE / 2 + 8, py + 19);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px + TILE / 2, py + TILE - 8);
      ctx.lineTo(px + TILE / 2 - 8, py + TILE - 19);
      ctx.lineTo(px + TILE / 2 + 8, py + TILE - 19);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.font = '900 9px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText('SLIDE', px + TILE / 2, py + TILE / 2 + 3);
      if (b.slideT < 1) {
        ctx.strokeStyle = 'rgba(255,215,106,0.55)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(px + 8 + i * 18, py + TILE + 6);
          ctx.lineTo(px + 8 + i * 18, py + TILE + 20);
          ctx.stroke();
        }
      }
    } else if (b.kind === 'shelf') {
      ctx.fillStyle = '#4c3a28';
      rr(ctx, px + 2, py - 6, TILE - 4, TILE + 10, 4);
      ctx.fill();
      const bookCols = ['#8a3b34', '#33565e', '#b5762a', '#4b5e3a', '#5e3a63', '#a34a2e'];
      const rng = makeRng(b.id * 97 + 13);
      for (let shelf = 0; shelf < 3; shelf++) {
        const sy = py + 2 + shelf * 19;
        ctx.fillStyle = '#6b5136';
        ctx.fillRect(px + 4, sy + 14, TILE - 8, 4);
        let bx = px + 7;
        while (bx < px + TILE - 12) {
          const bw = 5 + rng() * 5;
          ctx.fillStyle = bookCols[Math.floor(rng() * bookCols.length)];
          ctx.fillRect(bx, sy + 14 - (10 + rng() * 4), bw, 10 + rng() * 4);
          bx += bw + 1.6;
        }
      }
      ctx.strokeStyle = 'rgba(255,220,170,0.5)';
      ctx.lineWidth = 1.6;
      rr(ctx, px + 2, py - 6, TILE - 4, TILE + 10, 4);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#7a5c38';
      rr(ctx, px + 4, py + 2, TILE - 8, TILE - 4, 4);
      ctx.fill();
      ctx.strokeStyle = '#4c3a22';
      ctx.lineWidth = 3;
      rr(ctx, px + 4, py + 2, TILE - 8, TILE - 4, 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px + 4, py + 2);
      ctx.lineTo(px + TILE - 4, py + TILE - 2);
      ctx.moveTo(px + TILE - 4, py + 2);
      ctx.lineTo(px + 4, py + TILE - 2);
      ctx.stroke();
    }
    if (selected) {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -time * 22;
      rr(ctx, px - 3, py - 9, TILE + 6, TILE + 14, 7);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}

function drawSignal(ctx, state, time) {
  if (!state.signal) return;
  const [px, py] = tileToPx(state.signal.x, state.signal.y);
  for (let i = 0; i < 3; i++) {
    const r = ((state.signal.t * 46 + i * 17) % 52);
    ctx.strokeStyle = `rgba(255,215,106,${0.75 * (1 - r / 52)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.55, 0, 0, 6.29);
    ctx.stroke();
  }
  ctx.font = '900 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('♪', px, py - 18 - Math.sin(time * 6) * 3);
}

function drawGuardCone(ctx, state) {
  const g = state.guard;
  if (!g) return;
  const [gx, gy] = tileToPx(g.x, g.y);
  const range = 5.6;
  const half = 38 * Math.PI / 180;
  const rays = 26;
  ctx.beginPath();
  ctx.moveTo(gx, gy - 14);
  for (let i = 0; i <= rays; i++) {
    const a = g.facing - half + (2 * half * i) / rays;
    let d = range;
    for (let s = 0.3; s <= range; s += 0.12) {
      const tx = Math.floor(g.x + Math.cos(a) * s);
      const ty = Math.floor(g.y + Math.sin(a) * s);
      if (blocksSight(state, tx, ty)) { d = s; break; }
    }
    const [qx, qy] = tileToPx(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d);
    ctx.lineTo(qx, qy);
  }
  ctx.closePath();
  const danger = g.detect;
  const grad = ctx.createRadialGradient(gx, gy - 14, 10, gx, gy - 14, range * TILE);
  grad.addColorStop(0, `rgba(255,${Math.round(214 - danger * 120)},110,${0.34 + danger * 0.25})`);
  grad.addColorStop(1, `rgba(255,${Math.round(190 - danger * 110)},80,0.03)`);
  ctx.fillStyle = grad;
  ctx.fill();
}

function drawPerson(ctx, x, y, opts) {
  const { walk, facing, kind, time } = opts;
  const [px, py] = tileToPx(x, y);
  const bob = Math.abs(Math.sin(walk)) * 3.4;
  const moving = opts.moving;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath();
  ctx.ellipse(px, py + 17, 16, 6, 0, 0, 6.29);
  ctx.fill();
  const legSwing = moving ? Math.sin(walk) * 8 : 0;
  // Legs.
  ctx.strokeStyle = kind === 'guard' ? '#232c3d' : '#5a5a5e';
  ctx.lineWidth = 6.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px - 5, py + 4 - bob);
  ctx.lineTo(px - 5 + legSwing * 0.6, py + 17);
  ctx.moveTo(px + 5, py + 4 - bob);
  ctx.lineTo(px + 5 - legSwing * 0.6, py + 17);
  ctx.stroke();
  // Body.
  const bodyY = py - 20 - bob;
  if (kind === 'prisoner') {
    ctx.fillStyle = '#c9c4b8';
    rr(ctx, px - 12, bodyY, 24, 27, 8);
    ctx.fill();
    ctx.save();
    rr(ctx, px - 12, bodyY, 24, 27, 8);
    ctx.clip();
    ctx.fillStyle = '#4c4c52';
    for (let i = 0; i < 4; i++) ctx.fillRect(px - 12, bodyY + 3 + i * 7, 24, 3.6);
    ctx.restore();
  } else {
    ctx.fillStyle = '#2c3a55';
    rr(ctx, px - 13, bodyY, 26, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#e8b34b';
    ctx.fillRect(px - 13, bodyY + 16, 26, 3.4);
    ctx.beginPath();
    ctx.arc(px + 7, bodyY + 9, 3.4, 0, 6.29);
    ctx.fill();
  }
  // Arms, swinging; the guard's torch arm points where he looks.
  ctx.strokeStyle = kind === 'guard' ? '#2c3a55' : '#b8b2a4';
  ctx.lineWidth = 5.6;
  const armSwing = moving ? Math.sin(walk) * 7 : Math.sin(time * 1.6) * 1.6;
  ctx.beginPath();
  ctx.moveTo(px - 12, bodyY + 6);
  ctx.lineTo(px - 16, bodyY + 19 + armSwing * 0.5);
  ctx.stroke();
  if (kind === 'guard') {
    const tx = px + Math.cos(facing) * 19;
    const ty = bodyY + 13 + Math.sin(facing) * 10;
    ctx.beginPath();
    ctx.moveTo(px + 12, bodyY + 6);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = '#39404a';
    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(tx + Math.cos(facing) * 4, ty + Math.sin(facing) * 3, 3, 0, 6.29);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(px + 12, bodyY + 6);
    ctx.lineTo(px + 16, bodyY + 19 - armSwing * 0.5);
    ctx.stroke();
  }
  // Head.
  const headY = bodyY - 10;
  ctx.fillStyle = '#e0b48e';
  ctx.beginPath();
  ctx.arc(px, headY, 10.5, 0, 6.29);
  ctx.fill();
  const lookX = Math.cos(facing) * 3.4;
  const lookY = Math.sin(facing) * 2;
  ctx.fillStyle = '#26221e';
  ctx.beginPath();
  ctx.arc(px - 3.6 + lookX, headY + lookY, 1.7, 0, 6.29);
  ctx.arc(px + 3.6 + lookX, headY + lookY, 1.7, 0, 6.29);
  ctx.fill();
  if (kind === 'prisoner') {
    ctx.fillStyle = '#4c4c52';
    ctx.beginPath();
    ctx.arc(px, headY - 3, 10.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#c9c4b8';
    ctx.fillRect(px - 10.5, headY - 7, 21, 3.4);
  } else {
    ctx.fillStyle = '#1d2739';
    ctx.beginPath();
    ctx.arc(px, headY - 3, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(px - 12, headY - 4, 24, 4);
    ctx.fillStyle = '#e8b34b';
    ctx.beginPath();
    ctx.arc(px, headY - 9, 2.6, 0, 6.29);
    ctx.fill();
    // Moustache of authority.
    ctx.strokeStyle = '#3a3226';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(px - 5 + lookX, headY + 5);
    ctx.quadraticCurveTo(px + lookX, headY + 8, px + 5 + lookX, headY + 5);
    ctx.stroke();
  }
  ctx.restore();
  return [px, headY - 14];
}

function drawThought(ctx, state, headPos, time) {
  const p = state.prisoner;
  if (p.thoughtT <= 0 || !p.thought) return;
  const [hx, hy] = headPos;
  const label = { key: 'KEY!', crank: 'CRANK!', out: 'OUT!', '?': '?', 'code?': 'CODE?' }[p.thought] || p.thought;
  ctx.save();
  ctx.globalAlpha = Math.min(1, p.thoughtT);
  ctx.fillStyle = 'rgba(250,246,235,0.96)';
  const w = Math.max(38, label.length * 9.4 + 16);
  rr(ctx, hx - w / 2, hy - 40 + Math.sin(time * 3) * 2, w, 26, 12);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx - 8, hy - 10, 5, 0, 6.29);
  ctx.arc(hx - 13, hy - 2, 3.4, 0, 6.29);
  ctx.fill();
  ctx.font = '900 14px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3a3226';
  ctx.fillText(label, hx, hy - 22 + Math.sin(time * 3) * 2);
  ctx.restore();
}

function drawLamp(ctx, state, time) {
  const sway = state.tilt.x * 26 + Math.sin(time * 1.3) * 3;
  const [lx, ly] = tileToPx(9, 1.15);
  const bulbX = lx + sway;
  const bulbY = ly + 44 + Math.abs(state.tilt.y) * 8;
  ctx.strokeStyle = '#2c2620';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lx, OY + 6);
  ctx.lineTo(bulbX, bulbY - 12);
  ctx.stroke();
  ctx.fillStyle = '#394048';
  ctx.beginPath();
  ctx.moveTo(bulbX - 17, bulbY - 4);
  ctx.lineTo(bulbX + 17, bulbY - 4);
  ctx.lineTo(bulbX + 8, bulbY - 17);
  ctx.lineTo(bulbX - 8, bulbY - 17);
  ctx.closePath();
  ctx.fill();
  const dim = state.lightsDim > 0;
  if (!dim) {
    const flicker = 0.92 + Math.sin(time * 23) * 0.03 + Math.sin(time * 7.7) * 0.05;
    const grad = ctx.createRadialGradient(bulbX, bulbY, 8, bulbX, bulbY, 430);
    grad.addColorStop(0, `rgba(255,226,160,${0.40 * flicker})`);
    grad.addColorStop(0.55, `rgba(255,210,140,${0.17 * flicker})`);
    grad.addColorStop(1, 'rgba(255,210,140,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(OX, OY, GRID_W * TILE, GRID_H * TILE);
    ctx.save();
    ctx.shadowColor = '#ffd76a';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(bulbX, bulbY + 2, 7, 0, 6.29);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = '#5a6068';
    ctx.beginPath();
    ctx.arc(bulbX, bulbY + 2, 7, 0, 6.29);
    ctx.fill();
  }
}

// Whole-room render. ui carries selection/hover from the app layer.
export function drawRoom(ctx, state, time, ui = {}) {
  drawExterior(ctx, state, time);
  drawFloor(ctx, state, time);
  drawFloorWear(ctx, state);
  drawGrates(ctx, state);
  drawWalls(ctx, state, time);
  drawWallWear(ctx, state);
  drawFurniture(ctx, state);
  drawDoorAndDevices(ctx, state, time);
  drawSignal(ctx, state, time);
  drawGuardCone(ctx, state);
  drawItems(ctx, state, time);
  drawBlocks(ctx, state, time, ui);
  // People, south-most last so they overlap honestly.
  const p = state.prisoner;
  const people = [{ kind: 'prisoner', x: p.x, y: p.y, walk: p.walk, facing: p.facing, moving: p.path.length > 0 }];
  if (state.guard) {
    people.push({ kind: 'guard', x: state.guard.x, y: state.guard.y, walk: state.guard.walk, facing: state.guard.facing, moving: state.guard.waitT <= 0 });
  }
  people.sort((a, b) => a.y - b.y);
  let headPos = null;
  for (const person of people) {
    const pos = drawPerson(ctx, person.x, person.y, { ...person, time });
    if (person.kind === 'prisoner') headPos = pos;
  }
  if (headPos) drawThought(ctx, state, headPos, time);
  // Detection eye above the guard.
  if (state.guard && state.guard.detect > 0.02) {
    const [gx, gy] = tileToPx(state.guard.x, state.guard.y);
    ctx.fillStyle = 'rgba(20,10,8,0.8)';
    rr(ctx, gx - 26, gy - 64, 52, 13, 6);
    ctx.fill();
    ctx.fillStyle = state.guard.detect > 0.66 ? '#ff5a4e' : '#ffb84e';
    rr(ctx, gx - 23, gy - 61, 46 * state.guard.detect, 7, 3);
    ctx.fill();
    ctx.font = '900 11px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('!', gx, gy - 68);
  }
  drawLamp(ctx, state, time);
  if (state.lightsDim > 0) {
    ctx.fillStyle = 'rgba(8,10,28,0.44)';
    ctx.fillRect(OX, OY, GRID_W * TILE, GRID_H * TILE);
    // The poster ink keeps glowing through the dark.
    drawClue(ctx, state, time);
    drawGuardCone(ctx, state);
  }
  // Vignette: the room is a held breath.
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 340, VIEW_W / 2, VIEW_H / 2, 820);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
