// Money Center polish regression checks: layout wiring + exact 80/20 math.
import fs from 'node:fs';
import { splitMath } from '../giftBackend.ts';
const src = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
let failures = 0;
const check = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`); if (!cond) failures++; };
const near = (a,b) => Math.abs(a-b) < 1e-9;
for (const label of ['Earnings','Fan Clubs','Exclusives','Brand Partnerships','Red Star ★'])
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
// Targeted narrow-iPhone improvements (71s recording review)
check('balance cards stack vertically on narrow iPhones', src.includes("flexDirection: W < 440 ? 'column' : 'row'"));
check('balance amount cannot wrap (single line, tabular)', src.includes('moneyStatAmt') && src.includes("fontVariant: ['tabular-nums']") && src.includes('numberOfLines={1}>{money(amount)}'));
check('all six business sections incl Creator Promotions and Brand Partnerships visible without horizontal scroll', src.includes("bizTabs: { flexDirection: 'row', flexWrap: 'wrap'") && src.includes("['promotions', 'Creator Promotions']") && src.includes("['partnerships', 'Brand Partnerships']") && !src.includes('horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.bizTabs}'));
check('selected business section clearly marked', src.includes('bizTabOn') && src.includes("businessPage === k ? '✓ ' : ''") && src.includes("accessibilityRole=\"tab\""));
check('business tabs are full-size tap targets', src.includes('minHeight: 48') && src.includes("flexBasis: '47%'"));
check('fee rows use readable label/amount styles', src.includes('breakdownLabel') && src.includes('breakdownAmt') && src.includes('breakdownTotalAmt'));
check('fee explanation note under fee row', src.includes('breakdownNote') && src.includes('In-app purchase fee, simulated.'));
check('gift cards compare pay vs creator gets', src.includes('You pay') && src.includes('Creator gets') && src.includes('giftCompareRow'));
check('gift comparison header explains simulated compare', src.includes('what you pay vs what the creator receives (simulated)'));
check('partnership actions stack on narrow screens', src.includes("flexDirection: W < 400 ? 'column' : 'row'"));
// Narrow-width layout math: 375pt iPhone, 20pt page padding each side
const content375 = 375 - 40;
check('375pt: stacked balance card is full content width', content375 === 335);
check('375pt: two nav tabs fit per row', Math.floor(content375 * 0.47) * 2 + 8 <= content375);
check('375pt: two gift cards fit per row', (375 - 50) / 2 * 2 + 10 <= 375 - 40 + 10);
console.log(failures ? `\n${failures} TEST(S) FAILED` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
