// Ensures RipGo's 12 ORIGINAL demo WAV sounds exist before Expo/Metro
// bundles. Fresh checkouts don't carry the binary .wav files (GitHub
// snapshot pushes can't), so metro.config.js, `prepare`, and `prestart`
// all call this. Idempotent: only regenerates when a file is missing
// or not a valid RIFF/WAVE file.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const EXPECTED = [
  'neon-skyline', 'redline-heartbeat', 'harbor-sunrise', 'pixel-parade',
  'desert-wind', 'crimson-pulse', 'kitchen-groove', 'orbit-hum',
  'morning-birds', 'whoosh', 'star-chime', 'mountain-echo',
];

function isValidWav(file) {
  try {
    const fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(12);
    const read = fs.readSync(fd, head, 0, 12, 0);
    const size = fs.fstatSync(fd).size;
    fs.closeSync(fd);
    return read === 12 && size > 44 &&
      head.toString('ascii', 0, 4) === 'RIFF' &&
      head.toString('ascii', 8, 12) === 'WAVE';
  } catch { return false; }
}

function ensureDemoSounds(root = path.join(__dirname, '..')) {
  const dir = path.join(root, 'assets', 'sounds');
  const missing = EXPECTED.filter(n => !isValidWav(path.join(dir, n + '.wav')));
  if (missing.length === 0) return { generated: false, count: EXPECTED.length };
  console.log(`[ripgo] Generating ${missing.length} missing original demo sound(s): ${missing.join(', ')}`);
  execFileSync(process.execPath, [path.join(__dirname, 'generate-demo-sounds.mjs')], { stdio: 'inherit' });
  const still = EXPECTED.filter(n => !isValidWav(path.join(dir, n + '.wav')));
  if (still.length) throw new Error(`Demo sounds still missing/invalid after generation: ${still.join(', ')}`);
  return { generated: true, count: EXPECTED.length };
}

if (require.main === module) {
  const r = ensureDemoSounds();
  console.log(`[ripgo] Demo sounds ready: ${r.count}/12 WAV files${r.generated ? ' (just generated)' : ''}.`);
}

module.exports = { ensureDemoSounds, EXPECTED };
