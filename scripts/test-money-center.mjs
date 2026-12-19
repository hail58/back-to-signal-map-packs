// Money Center polish regression checks: layout wiring + exact 80/20 math.
import fs from 'node:fs';
import { splitMath } from '../giftBackend.ts';
const src = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
let failures = 0;
const check = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`); if (!cond) failures++; };
const near = (a,b) => Math.abs(a-b) < 1e-9;
for (const label of ['Earnings','Fan Clubs','Exclusives','Partnerships','Red Star ★'])
  check(`clear section tab: ${label}`, src.includes(`'${label}'`));
for (const label of ['Lifetime Earnings','Pending Earnings','Available Balance'])
  check(`separate balance: ${label}`, src.includes(`label="${label}"`));
check('fee details collapsed until tap', src.includes('const [open, setOpen] = useState(false)') && src.includes("open ? 'Hide fees ‹' : 'Fee details ›'"));
check('fan club price uses tap fee details', src.includes('<FeeSummary gross={ownClubPrice}'));
check('exclusive price uses tap fee details', src.includes('<FeeSummary gross={newExclusivePrice}'));
check('partnership offer uses tap fee details', src.includes('<FeeSummary gross={offer.amount}'));
check('Red Star price uses tap fee details', src.includes('<FeeSummary gross={0.50}') && src.includes('redStarMode'));
check('history collapsed to reduce scrolling', src.includes('showMoneyHistory') && src.includes('Show Transaction History'));
for (const action of ['Cash Out','Save Fan Club Price','List Simulated Exclusive','Accept Simulated Offer','Join Simulated Red Star'])
  check(`primary action visible: ${action}`, src.includes(action));
check('simulated/no real transfer wording', src.includes('no real money was earned or transferred'));
check('Red Star gift-only wording', src.includes('Red Star is required for gift eligibility only — not fan clubs, paid exclusives or brand partnerships'));
check('ad-free preserved', src.includes('completely ad-free'));
check('no pay-for-reach preserved', src.includes('never buys algorithmic priority'));
check('black/neon-red palette preserved', src.includes("BG = '#000000'") && src.includes("RED = '#ff1e2d'"));
const store = splitMath(0.10,'store');
check('80/20 after 30% store fee', near(store.fee,.03)&&near(store.creator,.056)&&near(store.platform,.014));
const direct = splitMath(250,'direct');
check('80/20 after 10% direct fee', near(direct.fee,25)&&near(direct.creator,180)&&near(direct.platform,45));
console.log(failures ? `\n${failures} TEST(S) FAILED` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
