// RipGo Kids Mode containment regression tests.
// Shane's iPhone test found Explore/Profile/Create/Activity reachable in
// Kids Mode. These tests lock every restricted tab and route shut: the pure
// guard logic App.tsx imports, plus static wiring checks that the tab bar,
// sheets, settings and business overlays cannot render while kids is active.
// Run: node scripts/test-kids-containment.mjs
import fs from 'node:fs';
import {
  ALL_TABS, KIDS_ALLOWED_TABS, KIDS_RESTRICTED_TABS, KIDS_RESTRICTED_SURFACES,
  canAccessTab, resolveTab, canOpenSurface, kidSafeOnly,
} from '../kidsContainment.ts';
import { attemptKidsPin, cancelKidsPinExit, PROTOTYPE_KIDS_PIN } from '../kidsPin.ts';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!cond) failures++;
};

// Every tab: only Home exists in Kids Mode; restricted tabs resolve to Home.
for (const tab of ALL_TABS) {
  if (tab === 'Home') {
    check('Kids Mode allows Home (kid-safe feed)', canAccessTab(true, tab) && resolveTab(true, tab) === 'Home');
  } else {
    check(`Kids Mode blocks ${tab} tab`, canAccessTab(true, tab) === false);
    check(`Kids Mode navigation to ${tab} resolves to Home`, resolveTab(true, tab) === 'Home');
  }
  check(`Normal mode still allows ${tab} tab`, canAccessTab(false, tab) && resolveTab(false, tab) === tab);
}
check('restricted tab list is Explore/Create/Activity/Profile',
  JSON.stringify(KIDS_RESTRICTED_TABS) === JSON.stringify(['Explore', 'Create', 'Activity', 'Profile']));
check('allowed tab list is Home only', JSON.stringify(KIDS_ALLOWED_TABS) === JSON.stringify(['Home']));

// Every restricted route/surface refused in Kids Mode, open in normal mode.
for (const surface of KIDS_RESTRICTED_SURFACES) {
  check(`Kids Mode blocks ${surface}`, canOpenSurface(true, surface) === false);
  check(`Normal mode allows ${surface}`, canOpenSurface(false, surface) === true);
}
for (const required of ['creatorProfile', 'collections', 'comments', 'gifts', 'messages', 'settings']) {
  check(`restricted surfaces include ${required}`, KIDS_RESTRICTED_SURFACES.includes(required));
}

// Only approved kid-safe videos, whatever the underlying list contains.
const mixed = [
  { id: 'a', kidSafe: true }, { id: 'b' }, { id: 'c', kidSafe: false }, { id: 'd', kidSafe: true },
];
check('kidSafeOnly keeps only kidSafe === true', JSON.stringify(kidSafeOnly(mixed).map(r => r.id)) === JSON.stringify(['a', 'd']));
check('kidSafeOnly of empty list is empty', kidSafeOnly([]).length === 0);

// Parent Exit stays PIN-protected.
check('wrong PIN never exits Kids Mode', attemptKidsPin('9999').shouldExitKidsMode === false);
check('correct PIN exits Kids Mode', attemptKidsPin(PROTOTYPE_KIDS_PIN).shouldExitKidsMode === true);
check('cancel returns to Kids Mode', cancelKidsPinExit().returnToKidsMode === true);

// App.tsx wiring: guards actually applied, not just defined.
const src = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
check('App imports containment guard', src.includes("from './kidsContainment'"));
check('every setTab resolves through guard', src.includes('const setTab = (next: RipGoTab) => setTabState(resolveTab(kids, next));'));
check('rendering uses effectiveTab', src.includes('const effectiveTab = resolveTab(kids, tab);'));
for (const tab of ALL_TABS) {
  check(`${tab} screen renders only via effectiveTab`, src.includes(`{effectiveTab === '${tab}' &&`));
  check(`no unguarded ${tab} render remains`, !src.includes(`{tab === '${tab}' &&`));
}
check('tab bar hidden entirely in Kids Mode', src.includes('{!kids && <View style={s.tabBar}>'));
check('old Create/Activity alert-only block gone', !src.includes('Creating and notifications are turned off'));
check('kids feed is backend-approved + parent controls regardless of feed selection', src.includes('if (kids) return kidsBackend.kidsFeed(visible, parentControls);'));
check('Kids Safety parent overlay cannot render in Kids Mode', src.includes('{!kids && safetyOpen &&'));
check('feed tabs replaced by kid-safe label in Kids Mode', src.includes('Kid-safe videos only'));
check('openSheet refused in Kids Mode', src.includes('const openSheet = (name: any, reel?: Reel) => { if (kids) return;'));
check('openSettings refused in Kids Mode', src.includes("if (!canOpenSurface(kids, 'settings')) return;"));
check('settings overlay cannot render in Kids Mode', src.includes('{!kids && settingsPage &&'));
check('business overlay cannot render in Kids Mode', src.includes('{!kids && businessPage &&'));
check('no sheet can render in Kids Mode', !/\{sheet === '/.test(src) && (src.match(/\{!kids && sheet === '/g) || []).length >= 8);
check('creator profile tap inert in Kids Mode', src.includes('Creator profile hidden in Kids Mode'));
check('save/collections rail hidden in Kids Mode', src.includes("{!kids && <RailBtn icon=\"bookmark\""));
check('comment/gift/share rails hidden in Kids Mode',
  src.includes('{!kids && <RailBtn icon="comment"') && src.includes('{!kids && (giftEligible') && src.includes('{!kids && <RailBtn icon="share"'));
check('entering Kids Mode clears sheets/settings/business/profile',
  src.includes('setSheet(null); setSettingsPage(null); setBusinessPage(null); setProfileOf(null);'));
check('Parent Exit PIN screen still present', src.includes('Parent PIN required to exit Kids Mode') && src.includes('Cancel — Stay in Kids Mode'));

console.log(failures ? `\n${failures} FAILURES` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
