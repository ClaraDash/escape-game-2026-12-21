// sim.js — the room's body and the two men inside it, with no drawing and
// no DOM, so Node can play whole rooms in the self-tests. The player never
// touches the prisoner: the room acts through three verbs — slideBlock
// (walls and furniture), tilt (the floor itself, fed in every step) and
// knock / flick (signals he follows). Locks chain in any order: a brass
// key he carries, a keypad code he must have seen written on the room, and
// a pressure dial that turns only once he fits its crank.

import { LEVELS, GRID_W, GRID_H, DOOR, KEYPAD_ZONE, DIAL_ZONE } from './levels.js';
import { makeRng } from './rng.js';

const key2 = (x, y) => x + ',' + y;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const angleDiff = (a, b) => ((a - b + 540) % 360) - 180;

export function createGame(levelIndex, seed = 1) {
  const level = LEVELS[levelIndex];
  const walls = new Set();
  for (let x = 0; x < GRID_W; x++) { walls.add(key2(x, 0)); walls.add(key2(x, GRID_H - 1)); }
  for (let y = 0; y < GRID_H; y++) { walls.add(key2(0, y)); walls.add(key2(GRID_W - 1, y)); }
  for (const [x, y] of level.walls) walls.add(key2(x, y));
  const state = {
    levelIndex, level, seed,
    rng: makeRng(seed * 7919 + levelIndex * 131),
    phase: 'play', // play | won | caught
    caughtReason: '',
    elapsed: 0,
    timeLeft: level.time,
    walls,
    grates: new Set(level.grates.map(([x, y]) => key2(x, y))),
    furniture: level.furniture.map((f) => ({ ...f })),
    blocks: level.blocks.map((b, i) => ({ ...b, id: i, px: b.x + 0.5, py: b.y + 0.5, slideT: 1, fromX: b.x, fromY: b.y })),
    items: level.items.map((it) => ({ ...it, vx: 0, vy: 0, taken: false, trail: [] })),
    prisoner: {
      x: level.prisoner[0], y: level.prisoner[1], facing: 0, walk: 0,
      path: [], target: null, has: {}, thought: '', thoughtT: 0, idleT: 2,
    },
    guard: level.guard ? {
      x: level.guard.path[0][0], y: level.guard.path[0][1],
      path: level.guard.path, speed: level.guard.speed, pause: level.guard.pause,
      wp: 1, waitT: 0, facing: Math.PI / 2, detect: 0, walk: 0,
    } : null,
    locks: Object.fromEntries(level.locks.map((l) => [l, { open: false }])),
    codeLearned: false,
    crankFitted: false,
    dialAngle: 20,
    dialHold: 0,
    codeAttempts: 0,
    tilt: { x: 0, y: 0 },
    lightsDim: 0,
    signal: null,
    selectedBlock: 0,
    stall: 0,
    hintShown: false,
    hintsUsed: 0,
    detections: 0,
    events: [],
    message: '',
    messageT: 0,
    score: 0,
    stars: 0,
  };
  return state;
}

function emit(state, type, data = {}) {
  state.events.push({ type, ...data });
}
function markProgress(state) {
  state.stall = 0;
}
export function say(state, text) {
  state.message = text;
  state.messageT = 4.2;
}

export function blockAt(state, tx, ty) {
  return state.blocks.find((b) => b.x === tx && b.y === ty) || null;
}
export function isWall(state, tx, ty) {
  return state.walls.has(key2(tx, ty));
}
// Can a person stand on this tile? The door tile opens only with every lock.
export function passable(state, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= GRID_W || ty >= GRID_H) return false;
  if (tx === DOOR.x && ty === DOOR.y) return allLocksOpen(state);
  if (isWall(state, tx, ty)) return false;
  if (state.grates.has(key2(tx, ty))) return false;
  if (blockAt(state, tx, ty)) return false;
  if (state.furniture.some((f) => f.x === tx && f.y === ty)) return false;
  return true;
}
// Tall things stop a guard's eyes: walls and the room's sliding furniture.
export function blocksSight(state, tx, ty) {
  if (tx === DOOR.x && ty === DOOR.y) return false;
  return isWall(state, tx, ty) || !!blockAt(state, tx, ty);
}
export function allLocksOpen(state) {
  return Object.values(state.locks).every((l) => l.open);
}

// Breadth-first path over tiles; if the target is unreachable (behind your
// own wall, say) he walks to the reachable tile nearest it and looks lost,
// which is the room's way of telling you to move something.
export function findPath(state, sx, sy, tx, ty) {
  const start = [Math.floor(sx), Math.floor(sy)];
  const prev = new Map([[key2(start[0], start[1]), null]]);
  const queue = [start];
  let best = start;
  let bestD = dist(start[0] + 0.5, start[1] + 0.5, tx, ty);
  while (queue.length) {
    const [x, y] = queue.shift();
    const d = dist(x + 0.5, y + 0.5, tx, ty);
    if (d < bestD) { bestD = d; best = [x, y]; }
    if (x === Math.floor(tx) && y === Math.floor(ty)) { best = [x, y]; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (prev.has(key2(nx, ny)) || !passable(state, nx, ny)) continue;
      prev.set(key2(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  const path = [];
  let cur = best;
  while (cur) {
    path.unshift([cur[0] + 0.5, cur[1] + 0.5]);
    cur = prev.get(key2(cur[0], cur[1]));
  }
  path.shift(); // his own tile
  const reached = best[0] === Math.floor(tx) && best[1] === Math.floor(ty);
  return { path, reached };
}

// ---- the room's three verbs ----------------------------------------------

// Knock on the floor (or a pipe): he walks to the sound.
export function knock(state, x, y) {
  if (state.phase !== 'play') return false;
  const p = state.prisoner;
  const { path, reached } = findPath(state, p.x, p.y, x, y);
  p.path = path;
  p.target = { x, y };
  state.signal = { x, y, t: 0 };
  emit(state, 'knock', { x, y });
  if (!reached && path.length) {
    p.thought = '?';
    p.thoughtT = 1.6;
  }
  markProgress(state);
  return reached;
}

// Flick the lamp: darkness for a few seconds. Hidden ink glows, and a
// guard's eyes are half as sure in the dark.
export function flick(state) {
  if (state.phase !== 'play') return;
  state.lightsDim = 4.5;
  emit(state, 'flick');
  markProgress(state);
}

// Slide a wall panel or a piece of furniture one tile. Panels run in rails
// inside the wall plane, so they may slide into wall tiles; furniture may
// not. Nothing slides through a person or a loose item.
export function slideBlock(state, index, dx, dy) {
  if (state.phase !== 'play') return false;
  const b = state.blocks[index];
  if (!b) return false;
  if (b.axis === 'v' && dx !== 0) return false;
  if (b.axis === 'h' && dy !== 0) return false;
  const nx = b.x + dx, ny = b.y + dy;
  if (nx < 1 || ny < 1 || nx > GRID_W - 2 || ny > GRID_H - 2) return false;
  if (state.grates.has(key2(nx, ny))) return false;
  if (isWall(state, nx, ny) && !b.allowWall) return false;
  if (state.blocks.some((o) => o !== b && o.x === nx && o.y === ny)) return false;
  if (state.furniture.some((f) => f.x === nx && f.y === ny)) return false;
  const p = state.prisoner;
  if (Math.floor(p.x) === nx && Math.floor(p.y) === ny) return false;
  if (state.guard && Math.floor(state.guard.x) === nx && Math.floor(state.guard.y) === ny) return false;
  if (state.items.some((it) => !it.taken && Math.floor(it.x) === nx && Math.floor(it.y) === ny)) return false;
  b.fromX = b.x; b.fromY = b.y;
  b.x = nx; b.y = ny; b.slideT = 0;
  state.selectedBlock = index;
  emit(state, 'slide', { kind: b.kind });
  markProgress(state);
  // His route may have opened or closed; re-knock his last order silently.
  if (p.target && p.path.length) {
    const { path } = findPath(state, p.x, p.y, p.target.x, p.target.y);
    p.path = path;
  }
  return true;
}

// The keypad answers only a prisoner standing at it who has seen the code
// written on the room. Brute force just buzzes.
export function submitCode(state, code) {
  if (state.phase !== 'play' || !state.locks.code || state.locks.code.open) return 'none';
  const p = state.prisoner;
  if (dist(p.x, p.y, KEYPAD_ZONE.x, KEYPAD_ZONE.y) > 1.7) {
    say(state, 'The keypad wants his fingers, not yours. Knock him to it.');
    emit(state, 'buzz');
    return 'far';
  }
  if (!state.codeLearned) {
    say(state, 'He stares at the keypad. He has not seen the code written anywhere yet.');
    p.thought = 'code?';
    p.thoughtT = 2;
    emit(state, 'buzz');
    return 'unknown';
  }
  if (code !== state.level.code) {
    state.codeAttempts++;
    say(state, 'Wrong code. The keypad buzzes; somewhere, a guard lifts his head.');
    emit(state, 'buzz');
    return 'wrong';
  }
  state.locks.code.open = true;
  emit(state, 'unlock', { lock: 'code' });
  say(state, 'The keypad sighs green. One lock fewer.');
  markProgress(state);
  checkDoorReady(state);
  return 'open';
}

// The dial is the room's own valve, but it turns only with its crank fitted.
export function turnDial(state, deltaDeg) {
  if (state.phase !== 'play' || !state.locks.dial || state.locks.dial.open) return false;
  if (!state.crankFitted) {
    say(state, 'The dial shaft is bare. He must fit the crank handle first.');
    emit(state, 'clunk');
    return false;
  }
  state.dialAngle = ((state.dialAngle + deltaDeg) % 360 + 360) % 360;
  emit(state, 'dial', { angle: state.dialAngle });
  markProgress(state);
  return true;
}

function checkDoorReady(state) {
  if (allLocksOpen(state)) {
    emit(state, 'doorOpen');
    say(state, 'Every lock is open. Knock him through the door — quickly.');
    state.prisoner.thought = 'out!';
    state.prisoner.thoughtT = 2.5;
  }
}

function openLock(state, name, text) {
  if (!state.locks[name] || state.locks[name].open) return;
  state.locks[name].open = true;
  emit(state, 'unlock', { lock: name });
  say(state, text);
  markProgress(state);
  checkDoorReady(state);
}

// ---- per-step simulation ---------------------------------------------------

function stepPrisoner(state, dt) {
  const p = state.prisoner;
  if (p.thoughtT > 0) p.thoughtT -= dt;
  if (!p.path.length) {
    p.idleT -= dt;
    if (p.idleT <= 0) {
      p.idleT = 1.5 + state.rng() * 2.5;
      p.facing += (state.rng() - 0.5) * 1.6;
    }
    return;
  }
  const [tx, ty] = p.path[0];
  const d = dist(p.x, p.y, tx, ty);
  const speed = 2.7;
  if (d < 0.06) {
    p.path.shift();
    return;
  }
  const step = Math.min(d, speed * dt);
  p.x += ((tx - p.x) / d) * step;
  p.y += ((ty - p.y) / d) * step;
  p.facing = Math.atan2(ty - p.y, tx - p.x);
  p.walk += dt * 9;
}

function stepItems(state, dt) {
  const accel = 7.5;
  for (const it of state.items) {
    if (it.taken) continue;
    it.vx += state.tilt.x * accel * dt;
    it.vy += state.tilt.y * accel * dt;
    const damp = Math.exp(-1.9 * dt);
    it.vx *= damp; it.vy *= damp;
    // Move axis by axis so a key slides along a wall instead of sticking.
    for (const axis of ['x', 'y']) {
      const next = it[axis] + it[axis === 'x' ? 'vx' : 'vy'] * dt;
      const tx = Math.floor(axis === 'x' ? next : it.x);
      const ty = Math.floor(axis === 'y' ? next : it.y);
      const solid = isWall(state, tx, ty) || !!blockAt(state, tx, ty) ||
        state.furniture.some((f) => f.x === tx && f.y === ty);
      if (solid) {
        if (Math.abs(it[axis === 'x' ? 'vx' : 'vy']) > 1.2) emit(state, 'clink', { kind: it.kind });
        it[axis === 'x' ? 'vx' : 'vy'] *= -0.35;
      } else {
        it[axis] = next;
      }
    }
    it.x = clamp(it.x, 1.25, GRID_W - 1.25);
    it.y = clamp(it.y, 1.25, GRID_H - 1.25);
    const sp = Math.hypot(it.vx, it.vy);
    if (sp > 0.6) {
      it.trail.push([it.x, it.y]);
      if (it.trail.length > 14) it.trail.shift();
    } else if (it.trail.length) it.trail.shift();
  }
}

function stepPickupsAndLocks(state) {
  const p = state.prisoner;
  for (const it of state.items) {
    if (it.taken || it.kind === 'ball') continue;
    if (dist(p.x, p.y, it.x, it.y) < 0.62) {
      it.taken = true;
      p.has[it.kind] = true;
      p.thought = it.kind;
      p.thoughtT = 1.8;
      emit(state, 'pickup', { kind: it.kind });
      say(state, it.kind === 'key'
        ? 'He pockets the brass key. It is in his inventory now.'
        : 'He takes the crank handle. The dial by the door wants it.');
      markProgress(state);
    }
  }
  // Reading the room: a clue teaches its code when he stands before it —
  // ink clues only while your lamp is dead.
  const clue = state.level.clue;
  if (clue && state.locks.code && !state.codeLearned) {
    const near = dist(p.x, p.y, clue.zone[0], clue.zone[1]) < 1.9;
    const readable = !clue.uv || state.lightsDim > 0;
    if (near && readable) {
      state.codeLearned = true;
      p.has.code = true;
      p.thought = state.level.code;
      p.thoughtT = 2.4;
      emit(state, 'learnCode');
      say(state, clue.uv
        ? `In the dark he reads the poster: ${state.level.code.split('').join('-')}. Memorised.`
        : `The stopped clock reads ${state.level.code[0]}:${state.level.code.slice(1)} — and the keypad will want exactly that.`);
      markProgress(state);
    }
  }
  // Fitting the crank at the dial.
  if (state.locks.dial && !state.crankFitted && p.has.crank &&
      dist(p.x, p.y, DIAL_ZONE.x, DIAL_ZONE.y) < 1.7) {
    state.crankFitted = true;
    emit(state, 'fitCrank');
    say(state, 'Crank fitted. Now turn your dial [ ] onto the red mark and hold it there.');
    markProgress(state);
  }
  // The brass key turns itself when he reaches the door carrying it.
  if (state.locks.key && !state.locks.key.open && p.has.key &&
      dist(p.x, p.y, 16.5, 5.5) < 1.25) {
    openLock(state, 'key', 'The brass key turns. One lock fewer.');
  }
}

function lineOfSight(state, ax, ay, bx, by) {
  const steps = Math.max(4, Math.ceil(dist(ax, ay, bx, by) * 4));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
    if (blocksSight(state, Math.floor(x), Math.floor(y))) return false;
  }
  return true;
}

export function guardSeesPrisoner(state) {
  const g = state.guard;
  if (!g) return false;
  const p = state.prisoner;
  const d = dist(g.x, g.y, p.x, p.y);
  if (d > 5.6) return false;
  const ang = Math.atan2(p.y - g.y, p.x - g.x);
  if (Math.abs(angleDiff(ang * 180 / Math.PI, g.facing * 180 / Math.PI)) > 38 && d > 0.9) return false;
  return lineOfSight(state, g.x, g.y, p.x, p.y);
}

function stepGuard(state, dt) {
  const g = state.guard;
  if (!g) return;
  if (g.waitT > 0) {
    g.waitT -= dt;
    // At each end of his round he sweeps the room with his eyes.
    g.facing += Math.sin(state.elapsed * 1.7) * dt * 0.9;
  } else {
    const [tx, ty] = g.path[g.wp];
    const d = dist(g.x, g.y, tx, ty);
    if (d < 0.08) {
      g.wp = (g.wp + 1) % g.path.length;
      g.waitT = g.pause;
    } else {
      const step = Math.min(d, g.speed * dt);
      g.x += ((tx - g.x) / d) * step;
      g.y += ((ty - g.y) / d) * step;
      const want = Math.atan2(ty - g.y, tx - g.x);
      g.facing += angleDiff(want * 180 / Math.PI, g.facing * 180 / Math.PI) * Math.PI / 180 * Math.min(1, dt * 5);
      g.walk += dt * 7;
    }
  }
  const seen = guardSeesPrisoner(state);
  if (seen) {
    const rate = state.lightsDim > 0 ? 0.45 : 0.95;
    const before = g.detect;
    g.detect = clamp(g.detect + dt * rate, 0, 1);
    if (before < 0.25 && g.detect >= 0.25) {
      state.detections++;
      emit(state, 'spotted');
      say(state, 'His torch catches a striped sleeve. Break the sightline — be a wall.');
    }
    if (g.detect >= 1) {
      state.phase = 'caught';
      state.caughtReason = 'The guard saw him in the open, and the room could not unsee it.';
      emit(state, 'caught');
    }
  } else {
    g.detect = clamp(g.detect - dt * 0.55, 0, 1);
  }
}

export function step(state, dt, input = {}) {
  if (state.phase !== 'play') return state;
  dt = Math.min(dt, 0.05);
  state.elapsed += dt;
  state.timeLeft -= dt;
  state.tilt.x = clamp(input.tiltX || 0, -1, 1);
  state.tilt.y = clamp(input.tiltY || 0, -1, 1);
  if (state.lightsDim > 0) state.lightsDim -= dt;
  if (state.messageT > 0) state.messageT -= dt;
  if (state.signal) {
    state.signal.t += dt;
    if (state.signal.t > 1.4) state.signal = null;
  }
  for (const b of state.blocks) {
    if (b.slideT < 1) {
      b.slideT = Math.min(1, b.slideT + dt * 3.2);
      const e = 1 - Math.pow(1 - b.slideT, 3);
      b.px = b.fromX + 0.5 + (b.x - b.fromX) * e;
      b.py = b.fromY + 0.5 + (b.y - b.fromY) * e;
    } else {
      b.px = b.x + 0.5; b.py = b.y + 0.5;
    }
  }
  stepPrisoner(state, dt);
  stepItems(state, dt);
  stepPickupsAndLocks(state);
  stepGuard(state, dt);
  // Pressure settles only while the needle rests on the red mark.
  if (state.locks.dial && !state.locks.dial.open && state.crankFitted) {
    if (Math.abs(angleDiff(state.dialAngle, state.level.dialTarget)) <= 9) {
      state.dialHold += dt;
      if (state.dialHold >= 0.7) {
        openLock(state, 'dial', 'The pipes settle with a long hiss. The pressure lock lets go.');
      }
    } else {
      state.dialHold = 0;
    }
  }
  // Out the door.
  const p = state.prisoner;
  if (allLocksOpen(state) && p.x >= DOOR.x + 0.15 && Math.abs(p.y - (DOOR.y + 0.5)) < 0.8) {
    state.phase = 'won';
    const timeBonus = Math.round(state.timeLeft) * 4;
    const cleanBonus = state.detections === 0 ? 300 : 0;
    state.score = 1000 + timeBonus + cleanBonus - state.hintsUsed * 100 - state.codeAttempts * 25;
    state.stars = state.score >= 1900 ? 3 : state.score >= 1400 ? 2 : 1;
    emit(state, 'won', { score: state.score, stars: state.stars });
    return state;
  }
  if (state.timeLeft <= 0 && state.phase === 'play') {
    state.timeLeft = 0;
    state.phase = 'caught';
    state.caughtReason = 'The guard came back on schedule, and the room had to pretend to be only a room.';
    emit(state, 'caught');
  }
  // A hint only once the room has stalled — never before.
  state.stall += dt;
  if (state.stall > 28 && !state.hintShown) {
    state.hintShown = true;
    state.hintsUsed++;
    emit(state, 'hint');
    say(state, 'The room whispers: ' + state.level.hint);
  }
  return state;
}

// A compact fingerprint for determinism checks.
export function snapshot(state) {
  const p = state.prisoner;
  return JSON.stringify({
    phase: state.phase,
    px: +p.x.toFixed(3), py: +p.y.toFixed(3), has: p.has,
    locks: Object.fromEntries(Object.entries(state.locks).map(([k, v]) => [k, v.open])),
    items: state.items.map((it) => [+it.x.toFixed(3), +it.y.toFixed(3), it.taken]),
    blocks: state.blocks.map((b) => [b.x, b.y]),
    guard: state.guard ? [+state.guard.x.toFixed(3), +state.guard.y.toFixed(3), +state.guard.detect.toFixed(3)] : null,
    timeLeft: +state.timeLeft.toFixed(2),
    score: state.score,
  });
}
