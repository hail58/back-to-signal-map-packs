// RipGo gift-eligibility tests. Runs the SAME giftBackend.ts code the app imports.
// All transactions are simulated; no real payments or subscriptions.
// Run: node scripts/test-gift-eligibility.mjs
import { SimulatedGiftBackend, giftMath } from '../giftBackend.ts';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!cond) failures++;
};
const near = (a, b) => Math.abs(a - b) < 1e-9;

// Actual account states, seeded exactly as the app seeds them.
const backend = new SimulatedGiftBackend([
  { handle: '@you', redStarActive: false, giftEarningsBalance: 0 },
  { handle: '@NovaCreates', redStarActive: true, giftEarningsBalance: 0 },
  { handle: '@PixelPony', redStarActive: false, giftEarningsBalance: 0 },
  { handle: '@HarborLight', redStarActive: false, giftEarningsBalance: 0 },
]);
const littleHeart = (recipientHandle, senderCoinBalance = 3200) => backend.processGiftTransaction({
  senderHandle: '@you', recipientHandle, giftName: 'Little Heart',
  quantity: 1, grossUsd: 0.10, coinCost: 10, senderCoinBalance,
});

console.log('TEST 1 — FREE CREATOR (@PixelPony, no Red Star)');
const t1 = littleHeart('@PixelPony');
check('backend rejects gift transaction', t1.ok === false && t1.code === 'RED_STAR_REQUIRED', t1.ok ? 'approved' : t1.code);
check('no coins charged', t1.coinsCharged === 0 && t1.senderCoinBalanceAfter === 3200);
check('creator credited nothing', t1.creatorCredit === 0 && backend.getAccount('@PixelPony').giftEarningsBalance === 0);
const t1b = backend.processGiftTransaction({
  senderHandle: '@you', recipientHandle: '@HarborLight', giftName: 'Crown',
  quantity: 1, grossUsd: 5.00, coinCost: 500, senderCoinBalance: 3200,
});
check('free creator @HarborLight Crown also rejected', t1b.ok === false && t1b.code === 'RED_STAR_REQUIRED');

console.log('\nTEST 2 — RED STAR CREATOR (@NovaCreates) + Little Heart math');
const t2 = littleHeart('@NovaCreates');
check('backend approves gift transaction', t2.ok === true);
if (t2.ok) {
  check('customer pays $0.10 gross', near(t2.gross, 0.10), `$${t2.gross}`);
  check('simulated store fee $0.03', near(t2.storeFee, 0.03), `$${t2.storeFee}`);
  check('creator receives $0.056', near(t2.creatorCredit, 0.056), `$${t2.creatorCredit}`);
  check('RipGo receives $0.014', near(t2.platformShare, 0.014), `$${t2.platformShare}`);
  check('fee + RipGo + creator = gross', near(t2.storeFee + t2.platformShare + t2.creatorCredit, t2.gross));
  check('creator earnings balance updated to $0.056', near(t2.recipientGiftEarningsBalance, 0.056)
    && near(backend.getAccount('@NovaCreates').giftEarningsBalance, 0.056));
  check('sender charged 10 coins', t2.coinsCharged === 10 && t2.senderCoinBalanceAfter === 3190);
}
const m = giftMath(0.10);
check('giftMath(0.10) agrees', near(m.fee, 0.03) && near(m.creator, 0.056) && near(m.platform, 0.014));

console.log('\nTEST 3 — CANCELLATION (own account: free -> Red Star -> cancel)');
const rose = () => backend.processGiftTransaction({
  senderHandle: '@simulated-viewer', recipientHandle: '@you', giftName: 'Rose',
  quantity: 1, grossUsd: 0.50, coinCost: 50, senderCoinBalance: 100000,
});
const t3a = rose();
check('free own account cannot receive Rose', t3a.ok === false && t3a.code === 'RED_STAR_REQUIRED');
backend.setRedStarActive('@you', true);
const t3b = rose();
check('active Red Star own account receives Rose, creator credit $0.28',
  t3b.ok === true && near(t3b.creatorCredit, 0.28) && near(backend.getAccount('@you').giftEarningsBalance, 0.28));
backend.setRedStarActive('@you', false); // cancel
const t3c = rose();
check('after cancelling, new incoming gift rejected', t3c.ok === false && t3c.code === 'RED_STAR_REQUIRED');
check('previously earned balance preserved ($0.28, not erased/reset)',
  near(backend.getAccount('@you').giftEarningsBalance, 0.28));
const t3d = littleHeart('@you');
check('after cancelling, Little Heart also blocked', t3d.ok === false && t3d.code === 'RED_STAR_REQUIRED');

console.log(failures === 0 ? '\nALL TESTS PASSED' : `\n${failures} TEST(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
