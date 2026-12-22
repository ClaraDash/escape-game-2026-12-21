// debrief.js — after he is out (or caught), the room writes the report.
//
// Escape rooms grade the prisoner. This one grades the room: how long
// the walls took, whether the guard ever truly saw him, how many hints
// the plaster had to whisper, which lock fell last. The verdict is
// written in the room's voice and stamped like a file note — "the room
// behaved impeccably; the prisoner merely walked" — because in this
// game the architecture did the escaping.
//
// Pure grading first (gradeRoom / verdictLines), testable in Node;
// the stamped card is canvas drawing over the won/caught screens.

const GRADES = [
  [1900, 'S', 'the room behaved impeccably'],
  [1600, 'A', 'the walls kept their nerve'],
  [1300, 'B', 'a respectable haunting'],
  [1000, 'C', 'the plaster did its best'],
  [0, 'D', 'the room is embarrassed'],
];

export function gradeRoom(state) {
  if (state.phase !== 'won') {
    return { grade: '—', score: 0, headline: 'the room had to pretend again' };
  }
  const found = GRADES.find(([floor]) => state.score >= floor) || GRADES[GRADES.length - 1];
  return { grade: found[1], score: state.score, headline: found[2] };
}

function fmt(sec) {
  const s = Math.max(0, Math.round(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// The file note, line by line, as the room would file it.
export function verdictLines(state) {
  const lines = [];
  if (state.phase === 'won') {
    lines.push(`Walked out with ${fmt(state.timeLeft)} of the guard's fuse unburned.`);
    lines.push(state.detections === 0
      ? 'The guard never saw him. My furniture kept its counsel.'
      : `Glimpsed ${state.detections} time${state.detections > 1 ? 's' : ''}; my lamp and shelves covered the rest.`);
    lines.push(state.hintsUsed === 0
      ? 'No hint was whispered. The walls were understood.'
      : `I whispered ${state.hintsUsed} hint${state.hintsUsed > 1 ? 's' : ''} through the plaster.`);
    if (state.codeAttempts > 0) {
      lines.push(`He fumbled my keypad ${state.codeAttempts} time${state.codeAttempts > 1 ? 's' : ''}. The buzzing is forgiven.`);
    }
    lines.push(state.stars === 3
      ? 'Three stars, scratched deep. This room is proud.'
      : `${state.stars} star${state.stars > 1 ? 's' : ''} in the plaster. There is a cleaner way through me.`);
  } else if (state.phase === 'caught') {
    const open = Object.values(state.locks).filter((l) => l.open).length;
    const total = Object.keys(state.locks).length;
    lines.push(state.caughtReason || 'The guard came back on schedule.');
    lines.push(`${open} of ${total} locks on me had already yielded. So close, in wall terms.`);
    lines.push('Knock earlier. Flick sooner. Slide me like you mean it.');
  }
  return lines;
}

// What the room would do differently, offered as one concrete lesson
// rather than a scolding — the next attempt starts from here.
export function lessonFor(state) {
  if (state.phase === 'won') {
    if (state.detections > 0) return 'Next time: kill the lamp before crossing his torch, not during.';
    if (state.hintsUsed > 0) return 'Next time: echo (E) early — every lock answers, no hint spent.';
    if (state.timeLeft < 45) return 'Next time: chain the locks in dossier order and save the fuse.';
    return 'Nothing to fix. Be another room, and be it this well.';
  }
  if (state.timeLeft <= 0) return 'The fuse is the real guard. Spend the first minute on the lock chain, not the furniture.';
  return 'A bookshelf between torch and prisoner is a wall. Slide it before he crosses.';
}

// The stamped card, bottom-left of the end screens, tilted like a file
// note pinned crooked. Drawn after the won/caught panels.
export function drawDebrief(ctx, state, viewW, viewH, time) {
  if (state.phase !== 'won' && state.phase !== 'caught') return;
  const grade = gradeRoom(state);
  const lines = verdictLines(state);
  const lesson = lessonFor(state);
  const w = 392;
  ctx.save();
  ctx.font = '600 14.5px Georgia, serif';
  const wrapped = lines.map((line) => countWrapped(ctx, line, w - 118));
  const bodyH = wrapped.reduce((a, b) => a + b, 0) * 20;
  const h = 96 + bodyH + 40;
  const x = 26;
  const y = viewH - h - 26;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(-0.012 + Math.sin(time * 0.7) * 0.002);
  ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = 'rgba(246,234,208,0.96)';
  ctx.strokeStyle = 'rgba(138,106,36,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '900 13px Verdana, sans-serif';
  ctx.fillStyle = '#8a6a24';
  ctx.fillText('FILE NOTE · THE ROOM REPORTS', 20, 30);
  ctx.font = 'italic 700 17px Georgia, serif';
  ctx.fillStyle = '#332c24';
  ctx.fillText(grade.headline, 20, 56);
  ctx.font = '600 14.5px Georgia, serif';
  ctx.fillStyle = '#4a4238';
  let ly = 84;
  lines.forEach((line, i) => {
    wrapNote(ctx, line, 20, ly, w - 118, 20);
    ly += wrapped[i] * 20;
  });
  ctx.font = 'italic 600 13.5px Georgia, serif';
  ctx.fillStyle = '#7a3b3b';
  wrapNote(ctx, lesson, 20, h - 18, w - 40, 17);
  // The stamp: grade letter in a double ring, pressed at an angle.
  ctx.save();
  ctx.translate(w - 58, 62);
  ctx.rotate(0.18);
  ctx.strokeStyle = state.phase === 'won' ? 'rgba(122,59,59,0.85)' : 'rgba(70,70,90,0.85)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = '900 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fillText(grade.grade, 0, 12);
  ctx.restore();
  ctx.restore();
  void viewW;
}

function countWrapped(ctx, text, maxWidth) {
  const words = text.split(' ');
  let line = '';
  let count = 1;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      count++;
      line = word;
    } else {
      line = trial;
    }
  }
  return count;
}

function wrapNote(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let drawn = 0;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + drawn * lineHeight);
      drawn++;
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, y + drawn * lineHeight);
  return drawn + 1;
}
