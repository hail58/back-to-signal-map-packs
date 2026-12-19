// RipGo Kids Mode PIN + prototype-honesty regression tests.
// Runs the same kidsPin.ts logic App.tsx imports, plus static wiring checks
// that the old web Parent Exit bypass and sample verified badges stay gone.
// Run: node scripts/test-kids-pin.mjs
import fs from 'node:fs';
import { attemptKidsPin, cancelKidsPinExit, PROTOTYPE_KIDS_PIN } from '../kidsPin.ts';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!cond) failures++;
};

const wrong = attemptKidsPin('9999');
check('wrong PIN is rejected', wrong.ok === false);
check('wrong PIN never exits Kids Mode', wrong.shouldExitKidsMode === false);
check('wrong PIN clears the field', wrong.nextPin === '');
check('wrong PIN explains Kids Mode stays on', /stays on/.test(wrong.error));

const empty = attemptKidsPin('');
check('empty PIN never exits Kids Mode', empty.ok === false && empty.shouldExitKidsMode === false && empty.nextPin === '');

const correct = attemptKidsPin(PROTOTYPE_KIDS_PIN);
check('correct prototype PIN exits Kids Mode', correct.ok === true && correct.shouldExitKidsMode === true);
check('correct PIN clears the field', correct.nextPin === '');

const cancel = cancelKidsPinExit();
check('cancel returns to Kids Mode', cancel.returnToKidsMode === true && cancel.shouldExitKidsMode === false);
check('cancel clears the field', cancel.nextPin === '');

const src = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
check('no Alert.prompt Parent Exit path remains', !src.includes('Alert.prompt'));
check('Parent Exit opens in-app PIN screen on every platform', src.includes('setKidsExitOpen(true)') && src.includes('Parent PIN required to exit Kids Mode'));
check('wrong exit PIN keeps overlay open with error', src.includes('else setKidsExitError(attempt.error)'));
check('cancel button returns to Kids Mode', src.includes('Cancel — Stay in Kids Mode'));
check('hardcoded PIN labeled prototype-only', (src.match(/hardcoded as 1234 for review/g) || []).length >= 2);
check('production secure parent authentication required in copy', src.includes('Production must use secure parent authentication, not a hardcoded PIN'));
check('verified badge only from real verified status', (src.match(/verified === true/g) || []).length === 3);
check('no sample creator is marked verified', !src.includes('verified: true'));
check('sample creator/demo video labeled on reels', src.includes('SAMPLE CREATOR · DEMO VIDEO'));
check('upload labeled demo-only / does not upload', src.includes('Upload Video (Demo)') && src.includes('Does not upload anything'));
check('record labeled demo-only / does not record', src.includes('Record Video (Demo)') && src.includes('Does not open the camera'));
check('publishing labeled not uploaded', src.includes('Add Demo') && src.includes('No real video was uploaded or published'));
check('ad-free rule present', /ad-free/i.test(src));
check('no pay-for-reach rule present', src.includes('never buys algorithmic priority'));
check('80/20 split copy present', src.includes('80% creator / 20% RipGo'));

console.log(failures ? `\n${failures} FAILURES` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
