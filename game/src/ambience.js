// ambience.js — the room is alive even when nobody is escaping.
//
// Dust turning in the lamplight, a drip gathering on the pipe and falling
// into the sink, a mouse that owns the skirting board, moonlight crawling
// a hand's width across the floor as the countdown runs, and now and then
// the building sighing through its pipes. None of it changes a lock; all
// of it says the same thing the title does — this cell is a body, and you
// are wearing it. When the lamp dies, the dust dies with it and only the
// moonbeam and the mouse's eyes remain.
//
// Pure particle bookkeeping first (seeded, deterministic, testable);
// drawing converts tile space to pixels with the renderer's constants.

import { makeRng } from './rng.js';

const TILE = 54;
const OX = 154;
const OY = 60;
const px = (tx) => OX + tx * TILE;
const py = (ty) => OY + ty * TILE;

export function createAmbience(seed = 7) {
  const rng = makeRng(seed * 104729 + 17);
  const motes = [];
  for (let i = 0; i < 70; i++) {
    motes.push({
      x: 1.2 + rng() * 15.6,
      y: 1.2 + rng() * 8.6,
      r: 0.6 + rng() * 1.7,
      phase: rng() * Math.PI * 2,
      drift: 0.02 + rng() * 0.05,
    });
  }
  return {
    rng,
    motes,
    drip: { x: 1.5, y: 1.1, grow: 0, fall: -1, splash: 0 },
    mouse: { x: 2, dir: 1, speed: 0, waitT: 3, blink: 0 },
    sigh: { t: 9, puff: 0 },
    time: 0,
  };
}

// Advance the living room. `dark` is true while the lamp is dead;
// `countdown01` is the fraction of the guard's fuse already burned, so
// the moonbeam can crawl as his return approaches.
export function stepAmbience(amb, dt, dark = false, countdown01 = 0) {
  amb.time += dt;
  amb.dark = dark;
  amb.countdown01 = Math.max(0, Math.min(1, countdown01));
  for (const mote of amb.motes) {
    mote.x += Math.sin(amb.time * 0.4 + mote.phase) * mote.drift * dt;
    mote.y += Math.cos(amb.time * 0.3 + mote.phase * 1.7) * mote.drift * 0.6 * dt + dt * 0.008;
    if (mote.y > 9.9) mote.y = 1.1;
    if (mote.x < 1.1) mote.x = 16.9;
    if (mote.x > 16.9) mote.x = 1.1;
  }
  // The drip: gathers on the pipe, falls, splashes in the sink, repeats.
  const drip = amb.drip;
  if (drip.fall < 0) {
    drip.grow += dt * 0.24;
    if (drip.grow >= 1) { drip.fall = 0; drip.grow = 0; }
  } else {
    drip.fall += dt * 2.6;
    if (drip.fall >= 1) {
      drip.fall = -1;
      drip.splash = 1;
      amb.drips = (amb.drips || 0) + 1;
    }
  }
  if (drip.splash > 0) drip.splash = Math.max(0, drip.splash - dt * 2.2);
  // The mouse: owns the skirting, darts, freezes, blinks in the dark.
  const mouse = amb.mouse;
  mouse.blink += dt;
  if (mouse.waitT > 0) {
    mouse.waitT -= dt;
    mouse.speed = 0;
  } else {
    if (mouse.speed === 0) {
      mouse.speed = 2.2 + amb.rng() * 1.6;
      mouse.dir = amb.rng() < 0.5 ? -1 : 1;
      mouse.runFor = 0.7 + amb.rng() * 1.8;
    }
    mouse.x += mouse.dir * mouse.speed * dt;
    mouse.runFor -= dt;
    if (mouse.x < 1.4) { mouse.x = 1.4; mouse.dir = 1; }
    if (mouse.x > 16.6) { mouse.x = 16.6; mouse.dir = -1; }
    if (mouse.runFor <= 0) {
      mouse.speed = 0;
      mouse.waitT = 2.5 + amb.rng() * 5;
    }
  }
  // The building sighs through its pipes every so often.
  amb.sigh.t -= dt;
  if (amb.sigh.t <= 0) {
    amb.sigh.t = 11 + amb.rng() * 9;
    amb.sigh.puff = 1;
    amb.sighs = (amb.sighs || 0) + 1;
  }
  if (amb.sigh.puff > 0) amb.sigh.puff = Math.max(0, amb.sigh.puff - dt * 0.55);
  return amb;
}

export function drawAmbience(ctx, amb) {
  ctx.save();
  drawMoonbeam(ctx, amb);
  if (!amb.dark) drawMotes(ctx, amb);
  drawDrip(ctx, amb);
  drawMouse(ctx, amb);
  drawSigh(ctx, amb);
  ctx.restore();
}

// Moonlight through the high window, crawling east as the fuse burns.
function drawMoonbeam(ctx, amb) {
  const crawl = (amb.countdown01 || 0) * 2.4;
  const topX = px(13.6 + crawl);
  const grad = ctx.createLinearGradient(topX, py(0.4), topX - TILE * 2.2, py(6.4));
  grad.addColorStop(0, amb.dark ? 'rgba(160,190,235,0.20)' : 'rgba(160,190,235,0.10)');
  grad.addColorStop(1, 'rgba(160,190,235,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(topX, py(0.4));
  ctx.lineTo(topX + TILE * 1.5, py(0.4));
  ctx.lineTo(topX - TILE * 0.7, py(6.4));
  ctx.lineTo(topX - TILE * 2.2, py(6.4));
  ctx.closePath();
  ctx.fill();
}

function drawMotes(ctx, amb) {
  for (const mote of amb.motes) {
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(amb.time * 0.9 + mote.phase));
    ctx.globalAlpha = 0.34 * twinkle;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(px(mote.x), py(mote.y), mote.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDrip(ctx, amb) {
  const drip = amb.drip;
  const x = px(drip.x);
  if (drip.fall < 0) {
    const r = 1.5 + drip.grow * 3.2;
    ctx.fillStyle = 'rgba(170,205,235,0.85)';
    ctx.beginPath();
    ctx.ellipse(x, py(drip.y) + r, r * 0.72, r, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const y = py(drip.y) + drip.fall * TILE * 0.85;
    ctx.strokeStyle = 'rgba(170,205,235,0.8)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y - 12);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  if (drip.splash > 0) {
    ctx.strokeStyle = `rgba(170,205,235,${0.65 * drip.splash})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, py(drip.y + 0.92), 4 + (1 - drip.splash) * 13, 2 + (1 - drip.splash) * 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawMouse(ctx, amb) {
  const mouse = amb.mouse;
  const x = px(mouse.x);
  const y = py(9.82);
  const running = mouse.speed > 0;
  const bob = running ? Math.abs(Math.sin(amb.time * 26)) * 2.2 : 0;
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(mouse.dir, 1);
  if (amb.dark) {
    // In the dark the room knows its mouse by two eyes.
    const blink = mouse.blink % 3.7 > 3.55 ? 0.15 : 1;
    ctx.fillStyle = `rgba(255,215,106,${0.9 * blink})`;
    ctx.beginPath();
    ctx.arc(7, -7, 1.8, 0, Math.PI * 2);
    ctx.arc(12, -7, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.strokeStyle = 'rgba(90,76,66,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-13, -3);
  ctx.quadraticCurveTo(-24, -8 + Math.sin(amb.time * 6) * 2, -30, -2);
  ctx.stroke();
  ctx.fillStyle = '#6e5f55';
  ctx.beginPath();
  ctx.ellipse(0, -6, 14, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(12, -8, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a7668';
  ctx.beginPath();
  ctx.arc(8, -14, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1626';
  ctx.beginPath();
  ctx.arc(15, -9, 1.7, 0, Math.PI * 2);
  ctx.fill();
  if (running) {
    ctx.strokeStyle = '#5a4c42';
    ctx.lineWidth = 2.2;
    for (const lx of [-8, 7]) {
      const swing = Math.sin(amb.time * 26 + lx) * 5;
      ctx.beginPath();
      ctx.moveTo(lx, -1);
      ctx.lineTo(lx + swing, 3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// A sigh is a pale breath curling out of the pipe joint by the sink.
function drawSigh(ctx, amb) {
  if (amb.sigh.puff <= 0) return;
  const t = 1 - amb.sigh.puff;
  for (let i = 0; i < 4; i++) {
    const drift = t * (26 + i * 9);
    ctx.globalAlpha = 0.16 * amb.sigh.puff;
    ctx.fillStyle = '#e6dcc0';
    ctx.beginPath();
    ctx.arc(px(1.5) + drift, py(1.15) - t * 14 - i * 5, 5 + t * 11 + i * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
