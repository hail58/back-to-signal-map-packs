// RipGo Kids parent-PIN gate (prototype only).
//
// SECURITY WARNING: the PIN below is hardcoded solely so the prototype flow can
// be reviewed. It is NOT production authentication. A production RipGo must
// verify a parent through secure parent authentication (for example the
// parent's account credentials / platform biometric unlock backed by a server),
// with rate limiting and recovery controls. Never ship a hardcoded PIN as the
// real Kids Mode protection.
export const PROTOTYPE_KIDS_PIN = '1234';

export type KidsPinAttempt = {
  ok: boolean;
  /** The PIN field must always be cleared after an attempt, pass or fail. */
  nextPin: '';
  /** True only when the correct PIN was entered. Wrong PIN never exits. */
  shouldExitKidsMode: boolean;
  error: string;
};

export function attemptKidsPin(enteredPin: string): KidsPinAttempt {
  if (enteredPin === PROTOTYPE_KIDS_PIN) {
    return { ok: true, nextPin: '', shouldExitKidsMode: true, error: '' };
  }
  return {
    ok: false,
    nextPin: '',
    shouldExitKidsMode: false,
    error: 'Wrong PIN. Kids Mode stays on. Prototype PIN is 1234.',
  };
}

export type KidsPinCancel = {
  nextPin: '';
  shouldExitKidsMode: false;
  returnToKidsMode: true;
};

/** Cancelling the exit prompt always returns to Kids Mode with a cleared field. */
export function cancelKidsPinExit(): KidsPinCancel {
  return { nextPin: '', shouldExitKidsMode: false, returnToKidsMode: true };
}
