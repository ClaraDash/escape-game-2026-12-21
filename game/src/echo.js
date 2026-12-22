// echo.js — knock on yourself and listen to what answers.
//
// Pressing E (or the ECHO button) sends a ring of sound out from the
// prisoner's feet, through your own walls. Whatever the ring touches
// answers with a brief golden outline: the loose key, the crank, the
// poster with ink on it, the keypad, the dial, the door itself. It is
// the room reading its own body by ear — a fifth verb that only makes
// sense because you ARE the room — and it teaches the lock chain in the
// first ten seconds better than any paragraph: echo once, see every
// lock you wear light up in order.
//
// Read-only against the simulation: an echo never moves a prisoner,
// opens a lock or spends the guard's patience. It has a cooldown so it
// stays a sense, not a strobe. Pure state + drawing, testable in Node.

import { DOOR, KEYPAD_ZONE, DIAL_ZONE } from './levels.js';

const TILE = 54;
const OX = 154;
const OY = 60;
const px = (tx) => OX + tx * TILE;
const py = (ty) => OY + ty * TILE;

export const ECHO_COOLDOWN = 6;
export const ECHO_SPEED = 7.5; // tiles per second, through plaster
export const ECHO_LIFE = 2.6;

export function createEcho() {
  return { rings: [], cooldown: 0, lastTargets: [] };
}

// Everything in the room that can answer an echo, in lock-chain order,
// with the words the room would use for each part of itself.
export function echoTargets(state) {
  const targets = [];
  for (const item of state.items) {
    if (item.taken) continue;
    if (item.kind === 'key') targets.push({ kind: 'key', x: item.x, y: item.y, label: 'MY KEY' });
    if (item.kind === 'crank') targets.push({ kind: 'crank', x: item.x, y: item.y, label: 'MY CRANK' });
  }
  if (state.level.clue && !state.codeLearned) {
    targets.push({
      kind: 'clue',
      x: state.level.clue.x + 0.5,
      y: state.level.clue.y + 0.5,
      label: state.level.clue.uv ? 'INK ON ME' : 'MY CLOCK',
    });
  }
  if (state.locks.key && !state.locks.key.open && state.prisoner.has.key) {
    targets.push({ kind: 'door-key', x: DOOR.x + 0.5, y: DOOR.y + 0.5, label: 'KEYHOLE' });
  }
  if (state.locks.code && !state.locks.code.open) {
    targets.push({ kind: 'keypad', x: KEYPAD_ZONE.x, y: KEYPAD_ZONE.y, label: 'MY KEYPAD' });
  }
  if (state.locks.dial && !state.locks.dial.open) {
    targets.push({ kind: 'dial', x: DIAL_ZONE.x, y: DIAL_ZONE.y, label: 'MY DIAL' });
  }
  targets.push({ kind: 'door', x: DOOR.x + 0.5, y: DOOR.y + 0.5, label: 'MY DOOR' });
  return targets;
}

// Send one ring. Returns false while the room is still listening to the
// last one — echoes need silence between them.
export function sendEcho(echo, state) {
  if (echo.cooldown > 0 || state.phase !== 'play') return false;
  echo.cooldown = ECHO_COOLDOWN;
  echo.lastTargets = echoTargets(state);
  echo.rings.push({
    x: state.prisoner.x,
    y: state.prisoner.y,
    r: 0.2,
    t: 0,
    answered: {},
  });
  return true;
}

export function stepEcho(echo, dt) {
  if (echo.cooldown > 0) echo.cooldown = Math.max(0, echo.cooldown - dt);
  for (const ring of echo.rings) {
    ring.t += dt;
    ring.r += ECHO_SPEED * dt;
    for (const target of echo.lastTargets) {
      const d = Math.hypot(target.x - ring.x, target.y - ring.y);
      if (ring.r >= d && ring.answered[target.kind] === undefined) {
        ring.answered[target.kind] = ring.t;
      }
    }
  }
  echo.rings = echo.rings.filter((ring) => ring.t < ECHO_LIFE);
  return echo;
}

// How strongly a target is glowing right now (0..1): it flares when the
// ring reaches it, then settles to a chalk outline that fades.
export function echoGlow(echo, kind) {
  let glow = 0;
  for (const ring of echo.rings) {
    const at = ring.answered[kind];
    if (at === undefined) continue;
    const age = ring.t - at;
    const flare = Math.max(0, 1 - age / 0.45);
    const settle = Math.max(0, 0.55 * (1 - age / (ECHO_LIFE - 0.4)));
    glow = Math.max(glow, flare, settle);
  }
  return glow;
}

export function drawEcho(ctx, echo, state, time) {
  ctx.save();
  for (const ring of echo.rings) {
    const fade = Math.max(0, 1 - ring.t / ECHO_LIFE);
    for (let i = 0; i < 3; i++) {
      const r = Math.max(0, ring.r - i * 0.55);
      if (r <= 0) continue;
      ctx.strokeStyle = `rgba(255,215,106,${(0.5 - i * 0.14) * fade})`;
      ctx.lineWidth = 3 - i * 0.8;
      ctx.beginPath();
      ctx.arc(px(ring.x), py(ring.y), r * TILE, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const target of echo.lastTargets) {
    const glow = echoGlow(echo, target.kind);
    if (glow <= 0.02) continue;
    const x = px(target.x);
    const y = py(target.y);
    const pulse = 1 + Math.sin(time * 9) * 0.06;
    ctx.strokeStyle = `rgba(255,215,106,${0.9 * glow})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y, 24 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,243,216,${0.5 * glow})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, 31 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    // Labels step aside for each other along the crowded east wall.
    const labelDy = target.kind === 'door' || target.kind === 'door-key' ? -88
      : target.kind === 'dial' ? 34 : -52;
    ctx.font = '900 11px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(20,16,30,${0.75 * glow})`;
    const w = ctx.measureText(target.label).width + 16;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y + labelDy, w, 20, 9);
    ctx.fill();
    ctx.fillStyle = `rgba(255,215,106,${glow})`;
    ctx.fillText(target.label, x, y + labelDy + 14);
  }
  ctx.restore();
}
