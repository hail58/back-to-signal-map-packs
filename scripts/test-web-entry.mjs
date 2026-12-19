// RipGo web entry-flow regression checks (static wiring checks on App.tsx).
// Guards the iPhone Safari white-screen fix: no blocking alert on entry,
// native playsInline muted video on web, error boundary, Back + simulated
// Apple/Google sign-in. Run: node scripts/test-web-entry.mjs
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
let failures = 0;
const check = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`); if (!cond) failures++; };

const signupBlock = src.slice(src.indexOf("screen === 'signup'"), src.indexOf("screen === 'kidsGate'"));
check('signup Create Account enters app', signupBlock.includes('enterApp(false,'));
check('signup flow has no blocking Alert.alert', !signupBlock.includes('Alert.alert'));
check('signup Back returns to welcome', signupBlock.includes("onPress={() => setScreen('welcome')}"));
check('kids gate Back returns to welcome', (src.match(/accessibilityLabel="Back"/g) || []).length >= 2);
check('Apple sign-in labeled simulated', src.includes('Continue with Apple (simulated)') && src.includes('no real Apple account was used'));
check('Google sign-in labeled simulated', src.includes('Continue with Google (simulated)') && src.includes('no real Google account was used'));
check('web reel uses native video element', src.includes("React.createElement('video'"));
check('web video playsInline + muted (Safari inline autoplay)', src.includes('playsInline: true') && src.includes('muted: true'));
check('web video error falls back to poster', src.includes('onError: () => setVideoFailed(true)'));
check('native path still uses expo-video', src.includes('useVideoPlayer') && src.includes('<VideoView'));
check('error boundary wraps app (no white screen)', src.includes('<ErrorBoundary><RipGoApp /></ErrorBoundary>'));
check('removeClippedSubviews removed (web blank-cell risk)', !src.includes('removeClippedSubviews'));
check('entry notice banner rendered in app', src.includes('s.noticeBar'));
// FlatList viewability crash regression ("Changing onViewableItemsChanged on
// the fly is not supported"): callback + config must be stable references.
check('viewability callback is a stable ref, not inline', src.includes('onViewableItemsChanged={onFeedViewableItemsChanged}') && src.includes('const onFeedViewableItemsChanged = useRef('));
check('no inline onViewableItemsChanged arrow', !/onViewableItemsChanged=\{\(/.test(src));
check('viewabilityConfig is a module constant, not inline', src.includes('viewabilityConfig={FEED_VIEWABILITY_CONFIG}') && src.includes('const FEED_VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 60 }'));
check('no inline viewabilityConfig object', !/viewabilityConfig=\{\{/.test(src));
check('no viewabilityConfigCallbackPairs to destabilize', !src.includes('viewabilityConfigCallbackPairs'));

console.log(failures ? `\n${failures} FAILURES` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
