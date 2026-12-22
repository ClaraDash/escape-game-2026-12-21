// sound.js — the room's voice, all synthesized: knocks through pipes, a
// wall grinding in its rails, the lamp's buzz dying, keys, dials, alarms.
// No audio files, no network; the AudioContext wakes on the first gesture.

let audioCtx = null;
let master = null;
let muted = false;
let ambientTimer = null;

export function initSound() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioCtx = new AC();
  master = audioCtx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(audioCtx.destination);
  startAmbient();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.15, filterFreq = 800, delay = 0, type = 'lowpass') {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + delay;
  const len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const g = audioCtx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// A drip in the pipes and a far-off hum: the room breathing.
function startAmbient() {
  if (ambientTimer) return;
  const drip = () => {
    if (audioCtx && !muted) {
      tone(1400 + Math.random() * 500, 0.12, 'sine', 0.035, 700);
      tone(90, 1.8, 'sine', 0.012);
    }
    ambientTimer = setTimeout(drip, 2600 + Math.random() * 4200);
  };
  ambientTimer = setTimeout(drip, 1200);
}

export function playEvent(type) {
  if (!audioCtx || muted) return;
  switch (type) {
    case 'knock':
      tone(96, 0.16, 'sine', 0.5, 55);
      tone(620, 0.35, 'triangle', 0.08, 590);
      noise(0.05, 0.12, 500);
      break;
    case 'slide':
      noise(0.34, 0.22, 420);
      tone(70, 0.3, 'sawtooth', 0.05, 52);
      break;
    case 'flick':
      noise(0.09, 0.2, 3200, 0, 'highpass');
      tone(2400, 0.07, 'square', 0.05, 1800);
      tone(120, 0.5, 'sine', 0.06, 60, 0.08);
      break;
    case 'clink':
      tone(2100, 0.09, 'triangle', 0.1, 1900);
      break;
    case 'pickup':
      tone(880, 0.12, 'triangle', 0.18);
      tone(1320, 0.18, 'triangle', 0.16, null, 0.09);
      break;
    case 'learnCode':
      tone(660, 0.14, 'sine', 0.16);
      tone(990, 0.2, 'sine', 0.16, null, 0.12);
      break;
    case 'fitCrank':
      noise(0.08, 0.2, 900);
      tone(220, 0.14, 'square', 0.1, 160, 0.05);
      break;
    case 'dial':
      tone(1500, 0.04, 'square', 0.06);
      noise(0.05, 0.05, 2400, 0, 'bandpass');
      break;
    case 'clunk':
      tone(110, 0.14, 'sine', 0.35, 70);
      noise(0.06, 0.14, 600);
      break;
    case 'buzz':
      tone(160, 0.28, 'square', 0.14, 140);
      tone(170, 0.28, 'square', 0.1, 150, 0.02);
      break;
    case 'unlock':
      noise(0.07, 0.2, 1200);
      tone(330, 0.16, 'triangle', 0.2, 262, 0.04);
      tone(784, 0.3, 'sine', 0.18, null, 0.16);
      break;
    case 'doorOpen':
      noise(0.7, 0.16, 500);
      tone(98, 0.8, 'sawtooth', 0.05, 130);
      tone(1046, 0.5, 'sine', 0.14, null, 0.35);
      break;
    case 'spotted':
      tone(1568, 0.16, 'sine', 0.16, 1760);
      break;
    case 'hint':
      tone(523, 0.3, 'sine', 0.08);
      tone(784, 0.4, 'sine', 0.07, null, 0.18);
      break;
    case 'echo':
      tone(180, 0.5, 'sine', 0.4, 90);
      tone(720, 0.7, 'triangle', 0.1, 680, 0.12);
      tone(1080, 0.9, 'sine', 0.07, 1010, 0.3);
      tone(1440, 1.1, 'sine', 0.045, 1360, 0.52);
      noise(0.16, 0.08, 900, 0, 'bandpass');
      break;
    case 'whisper':
      noise(0.4, 0.05, 2600, 0, 'bandpass');
      tone(1180, 0.35, 'sine', 0.035, 940);
      break;
    case 'caught':
      tone(392, 0.5, 'sawtooth', 0.16, 196);
      tone(185, 0.9, 'sawtooth', 0.16, 92, 0.25);
      noise(0.4, 0.2, 700, 0.1);
      break;
    case 'won':
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.42, 'triangle', 0.18, null, i * 0.13));
      noise(0.8, 0.05, 4000, 0.2, 'highpass');
      break;
    default:
      break;
  }
}

export function playTiltCreak(strength) {
  if (!audioCtx || muted || strength < 0.4) return;
  tone(64 + Math.random() * 30, 0.22, 'sawtooth', 0.028 * strength, 48);
}
