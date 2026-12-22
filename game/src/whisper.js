// whisper.js — the room has a voice, and it is yours.
//
// Every other escape room talks to the prisoner. This one talks as the
// walls: a low ribbon of first-person whispers along the skirting board
// that tells the player what the room would do next — "my east wall is
// still shut", "he has not seen the ink on my poster yet", "the guard's
// boots are close to my door". The coach never plays for you; it only
// names the next link in the lock chain, in the room's own words, so the
// mechanism ("you ARE the room") is spoken aloud all game long.
//
// Pure logic first (whisperFor / createWhisper / stepWhisper) so Node can
// test the coaching chain; drawing is a thin canvas ribbon at the end.

const LOCK_LABEL = {
  key: 'brass key',
  code: 'keypad code',
  dial: 'pressure dial',
};

function openLocks(state) {
  return Object.keys(state.locks).filter((name) => state.locks[name].open);
}

function shutLocks(state) {
  return Object.keys(state.locks).filter((name) => !state.locks[name].open);
}

function looseItem(state, kind) {
  return state.items.find((it) => it.kind === kind && !it.taken) || null;
}

function prisonerNear(state, x, y, radius) {
  const p = state.prisoner;
  return Math.hypot(p.x - x, p.y - y) <= radius;
}

// The single most useful thing the room can say right now, or null when
// the prisoner is already walking the right way and silence is kinder.
// Priority: danger first, then the earliest unfinished link in the chain
// key -> code -> dial -> door, then time pressure, then encouragement.
export function whisperFor(state) {
  if (state.phase === 'won') {
    return { id: 'won', text: 'He is out. I did that. A room can be proud, quietly.' };
  }
  if (state.phase === 'caught') {
    return { id: 'caught', text: 'Boots on my floorboards. I must pretend to be only a room again.' };
  }
  const guard = state.guard;
  if (guard && guard.detect > 0.55) {
    return { id: 'danger', text: 'His torch is on him — kill my lamp (Space) or slide my shelf between them, now.' };
  }
  if (guard && guard.detect > 0.2) {
    return { id: 'seen', text: 'He is half-seen in my lamplight. Darkness halves his eyes; my furniture ends them.' };
  }
  const shut = shutLocks(state);
  if (shut.length === 0) {
    return { id: 'door', text: 'Every lock on me is open. Knock beyond my door and walk him out of me.' };
  }
  const has = state.prisoner.has || {};
  // Key link.
  if (state.locks.key && !state.locks.key.open) {
    if (has.key) {
      return { id: 'key-carry', text: 'The brass key is in his pocket. Knock him east, to my door — he will turn it himself.' };
    }
    const key = looseItem(state, 'key');
    if (key && key.x > 10 && state.levelIndex === 0) {
      return { id: 'key-panel', text: 'My riveted wall panel still bars the east. Drag it along its rails, then knock beyond it.' };
    }
    if (key) {
      return { id: 'key-find', text: 'My brass key lies loose on my floor. If bars cage it, tilt me (W A S D) and roll it out.' };
    }
  }
  // Code link.
  if (state.locks.code && !state.locks.code.open) {
    if (!state.codeLearned) {
      const clue = state.level.clue;
      if (clue && clue.uv) {
        const near = prisonerNear(state, clue.zone[0], clue.zone[1], 1.6);
        return near
          ? { id: 'code-flick', text: 'He stands under my poster. Space — kill my lamp and let the ink on me glow for him.' }
          : { id: 'code-poster', text: 'A code is written on me in hidden ink. Knock him under my poster before you flick.' };
      }
      if (clue) {
        return { id: 'code-clock', text: 'My stopped clock remembers the code. Knock him beneath it so he can read my face.' };
      }
    }
    if (has.code || state.codeLearned) {
      return { id: 'code-enter', text: 'He carries my code in his head. Knock him to my keypad, beside the door, and type it.' };
    }
  }
  // Dial link.
  if (state.locks.dial && !state.locks.dial.open) {
    if (!state.crankFitted) {
      if (has.crank) {
        return { id: 'dial-fit', text: 'He has my crank. Knock him to the pressure dial, south of my door, and he will fit it.' };
      }
      const crank = looseItem(state, 'crank');
      if (crank) {
        return { id: 'dial-crank', text: 'My crank is loose behind bars. Tilt my floor and roll it under the grate to him.' };
      }
    }
    return { id: 'dial-turn', text: 'Turn my dial with [ and ] until the needle rests on my red mark and my pipes hiss.' };
  }
  if (state.timeLeft < 30) {
    return { id: 'time', text: 'The guard is nearly back at my door. Whatever lock remains, finish it in the dark.' };
  }
  const done = openLocks(state).map((name) => LOCK_LABEL[name]).join(' and ');
  return {
    id: 'steady',
    text: done
      ? `My ${done} already yielded. ${shut.length} lock${shut.length > 1 ? 's' : ''} still hold him — I am patient, he is not.`
      : 'Knock on my floor and he walks to the sound. That is how a room gives orders.',
  };
}

// A whisper queue with a typewriter reveal: the room speaks slowly,
// because walls are not in a hurry. A new line only replaces the old one
// when its id changes, so the ribbon never stutters mid-sentence.
export function createWhisper() {
  return { id: null, text: '', shown: 0, holdT: 0, log: [] };
}

export function stepWhisper(whisper, state, dt) {
  const next = whisperFor(state);
  if (next && next.id !== whisper.id) {
    whisper.id = next.id;
    whisper.text = next.text;
    whisper.shown = 0;
    whisper.holdT = 0;
    whisper.log.push(next.id);
    if (whisper.log.length > 24) whisper.log.shift();
  }
  if (whisper.shown < whisper.text.length) {
    whisper.shown = Math.min(whisper.text.length, whisper.shown + dt * 46);
  } else {
    whisper.holdT += dt;
  }
  return whisper;
}

export function whisperVisibleText(whisper) {
  return whisper.text.slice(0, Math.floor(whisper.shown));
}

// Drawn as a chalk ribbon along the bottom skirting: the room writing on
// itself. Sits above the inventory bar, never over the prisoner.
export function drawWhisper(ctx, whisper, viewW, viewH, time) {
  if (!whisper.text) return;
  const text = whisperVisibleText(whisper);
  const w = Math.min(880, 120 + whisper.text.length * 7.4);
  const x = (viewW - w) / 2;
  const y = viewH - 118;
  const breathe = 0.82 + Math.sin(time * 1.7) * 0.08;
  ctx.save();
  ctx.globalAlpha = breathe;
  ctx.fillStyle = 'rgba(24,19,36,0.88)';
  ctx.strokeStyle = 'rgba(232,179,75,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 40, 20);
  ctx.fill();
  ctx.stroke();
  // Two chalk ticks, like tally marks scratched by a previous prisoner.
  ctx.strokeStyle = 'rgba(246,234,208,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 18 + i * 7, y + 12);
    ctx.lineTo(x + 15 + i * 7, y + 28);
    ctx.stroke();
  }
  ctx.font = 'italic 600 16.5px Georgia, serif';
  ctx.fillStyle = '#f2e3bb';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('the room whispers:  ' + text, x + 44, y + 21, w - 62);
  if (whisper.shown < whisper.text.length) {
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('▌', x + 44 + ctx.measureText('the room whispers:  ' + text).width + 3, y + 21);
  }
  ctx.restore();
}
