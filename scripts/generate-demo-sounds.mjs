// Generates RipGo's ORIGINAL demo sounds as small WAV files in assets/sounds/.
// Every pattern here was composed for this prototype and synthesized from
// sine/noise math — no commercial songs, no samples, nothing downloaded.
// Run: node scripts/generate-demo-sounds.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 22050, DUR = 3, N = SR * DUR;
const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');
fs.mkdirSync(outDir, { recursive: true });

const note = (semi) => 440 * Math.pow(2, semi / 12); // semitones from A4
// A tiny step sequencer: steps of [semitone|null, beats], 8th notes at bpm.
function melody(steps, bpm, { wave = 'sine', gain = 0.5, decay = 3 } = {}) {
  const buf = new Float32Array(N);
  const stepDur = 60 / bpm / 2;
  let t = 0;
  for (const [semi, beats] of steps) {
    const len = stepDur * beats;
    if (semi !== null) {
      const f = note(semi);
      for (let i = 0; i < len * SR && t * SR + i < N; i++) {
        const x = i / SR;
        const env = Math.exp(-decay * x) * Math.min(1, x * 60);
        const v = wave === 'square' ? Math.sign(Math.sin(2 * Math.PI * f * x)) * 0.6
          : wave === 'tri' ? (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * f * x))
          : Math.sin(2 * Math.PI * f * x) + 0.35 * Math.sin(4 * Math.PI * f * x);
        buf[Math.floor(t * SR) + i] += gain * env * v;
      }
    }
    t += len;
    if (t >= DUR) break;
  }
  return buf;
}
function mix(...bufs) {
  const out = new Float32Array(N);
  for (const b of bufs) for (let i = 0; i < N; i++) out[i] += b[i];
  return out;
}
function kickPattern(bpm, gain = 0.8) {
  const buf = new Float32Array(N), beat = 60 / bpm;
  for (let t = 0; t < DUR; t += beat)
    for (let i = 0; i < 0.22 * SR && t * SR + i < N; i++) {
      const x = i / SR, f = 130 * Math.exp(-14 * x) + 42;
      buf[Math.floor(t * SR) + i] += gain * Math.exp(-16 * x) * Math.sin(2 * Math.PI * f * x);
    }
  return buf;
}
function hatPattern(bpm, gain = 0.16) {
  const buf = new Float32Array(N), beat = 60 / bpm / 2;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
  for (let t = beat; t < DUR; t += beat * 2)
    for (let i = 0; i < 0.05 * SR && t * SR + i < N; i++)
      buf[Math.floor(t * SR) + i] += gain * Math.exp(-90 * (i / SR)) * rnd();
  return buf;
}
function pad(chords, gain = 0.22) {
  const buf = new Float32Array(N), seg = DUR / chords.length;
  chords.forEach((chord, ci) => {
    for (const semi of chord) {
      const f = note(semi);
      for (let i = 0; i < seg * SR; i++) {
        const x = i / SR, env = Math.min(1, x * 4) * Math.min(1, (seg - x) * 4);
        buf[Math.floor(ci * seg * SR) + i] += gain * env * Math.sin(2 * Math.PI * f * x);
      }
    }
  });
  return buf;
}
function chirps(count, base, gain = 0.3) {
  const buf = new Float32Array(N);
  for (let c = 0; c < count; c++) {
    const t0 = 0.2 + c * (DUR - 0.5) / count, len = 0.16;
    for (let i = 0; i < len * SR; i++) {
      const x = i / SR, f = base + 900 * Math.sin(Math.PI * x / len);
      buf[Math.floor(t0 * SR) + i] += gain * Math.sin(Math.PI * x / len) * Math.sin(2 * Math.PI * f * x);
    }
  }
  return buf;
}
function whoosh() {
  const buf = new Float32Array(N);
  let seed = 13, lp = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
  for (let i = 0; i < N; i++) {
    const x = i / SR, env = Math.sin(Math.PI * Math.min(1, x / 2.2)) ** 2;
    const a = 0.02 + 0.5 * (x / DUR); // filter opens up = rising whoosh
    lp += a * (rnd() - lp);
    buf[i] = 0.9 * env * lp;
  }
  return buf;
}
function hum(semi, gain = 0.45) {
  const buf = new Float32Array(N), f = note(semi);
  for (let i = 0; i < N; i++) {
    const x = i / SR, vib = 1 + 0.006 * Math.sin(2 * Math.PI * 5 * x);
    const env = Math.min(1, x * 3) * Math.min(1, (DUR - x) * 2);
    buf[i] = gain * env * (Math.sin(2 * Math.PI * f * vib * x)
      + 0.5 * Math.sin(4 * Math.PI * f * vib * x) + 0.22 * Math.sin(6 * Math.PI * f * vib * x));
  }
  return buf;
}

const SOUNDS = {
  'neon-skyline': () => mix(
    melody([[3, 1], [7, 1], [10, 1], [14, 1], [10, 1], [7, 1], [3, 1], [7, 1], [5, 1], [8, 1], [12, 1], [15, 1]], 128, { wave: 'tri', gain: 0.42 }),
    kickPattern(128, 0.55), hatPattern(128)),
  'redline-heartbeat': () => mix(
    melody([[-9, 2], [null, 1], [-9, 1], [-4, 1], [-9, 2], [null, 1], [-2, 1], [-4, 1]], 96, { gain: 0.6, decay: 5 }),
    kickPattern(96, 0.95), hatPattern(96, 0.2)),
  'harbor-sunrise': () => mix(
    pad([[-12, -5, 0, 4], [-10, -3, 2, 7]]),
    melody([[4, 2], [7, 2], [11, 2], [7, 2], [4, 4]], 84, { gain: 0.4, decay: 2 })),
  'pixel-parade': () => melody(
    [[0, 1], [4, 1], [7, 1], [12, 1], [7, 1], [12, 1], [16, 2], [14, 1], [12, 1], [7, 1], [4, 1], [0, 2]], 140,
    { wave: 'square', gain: 0.26, decay: 4 }),
  'desert-wind': () => pad([[-16, -9, -5, 0], [-14, -7, -2, 3], [-16, -9, -5, 0]], 0.2),
  'crimson-pulse': () => mix(
    melody([[-12, 1], [-12, 1], [0, 1], [-12, 1], [-10, 1], [-12, 1], [3, 1], [-12, 1]], 132, { wave: 'tri', gain: 0.5, decay: 6 }),
    kickPattern(132, 0.8)),
  'kitchen-groove': () => mix(
    melody([[0, 1], [null, 1], [3, 1], [5, 1], [null, 1], [7, 1], [5, 1], [3, 1], [0, 1], [null, 1], [3, 1], [10, 1]], 112, { gain: 0.45, decay: 5 }),
    kickPattern(112, 0.6), hatPattern(112, 0.22)),
  'orbit-hum': () => mix(hum(-5), pad([[-17, -12]], 0.16)),
  'morning-birds': () => mix(chirps(6, 2600), pad([[-12, -5, 4]], 0.1)),
  'whoosh': () => whoosh(),
  'star-chime': () => melody([[12, 2], [16, 2], [19, 2], [24, 4], [19, 2]], 100, { gain: 0.4, decay: 2.2 }),
  'mountain-echo': () => mix(hum(-9, 0.4),
    melody([[-9, 4], [-5, 4], [-2, 4]], 72, { gain: 0.28, decay: 1.4 })),
};

function writeWav(file, buf) {
  const peak = Math.max(...buf.map(Math.abs), 0.001);
  const scale = Math.min(1, 0.92 / peak);
  const data = Buffer.alloc(44 + N * 2);
  data.write('RIFF', 0); data.writeUInt32LE(36 + N * 2, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(SR, 24); data.writeUInt32LE(SR * 2, 28); data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(N * 2, 40);
  for (let i = 0; i < N; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i] * scale)) * 32767), 44 + i * 2);
  fs.writeFileSync(file, data);
  return data.length;
}

for (const [name, make] of Object.entries(SOUNDS)) {
  const bytes = writeWav(path.join(outDir, name + '.wav'), make());
  console.log(`${name}.wav  ${bytes} bytes  (original synthesized demo)`);
}
console.log('Done — all demo sounds are original, generated locally, zero cost.');
