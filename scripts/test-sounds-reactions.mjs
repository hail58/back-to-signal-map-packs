// RipGo Sounds/Music + Emoji/Sticker/Reaction regression tests.
// Covers: original demo library, search/filters/trending, sound pages,
// trim/volume, original recording creation, creator-music submission,
// copyright report/takedown, Kids gating of unreviewed audio, emoji picker
// data, sticker packs, reaction toggling/counts, Kids containment surfaces,
// and App.tsx wiring. Run: node scripts/test-sounds-reactions.mjs
import fs from 'node:fs';
import {
  DEMO_SOUNDS, SOUND_CATEGORIES, canUseSound, clampTrim, clampVolume,
  createOriginalSound, isUsableSound, makeAttachment, reportSound,
  searchSounds, submitCreatorMusic, takedownSound, trendingSounds,
  videosUsingSound,
} from '../sounds.ts';
import {
  EMOJI_CATEGORIES, QUICK_REACTIONS, STICKER_PACKS, appendEmoji,
  reactionsFor, stickerMessage, submitStickerPack, toggleReaction,
} from '../reactions.ts';
import { KIDS_RESTRICTED_SURFACES, canOpenSurface } from '../kidsContainment.ts';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!cond) failures++;
};

// --- Library: original demo audio only, every category present ---
check('demo library has 12 original sounds', DEMO_SOUNDS.length === 12);
check('every demo sound is original_demo + labeled demo', DEMO_SOUNDS.every(s => s.rights === 'original_demo' && s.demo));
check('no licensed/commercial audio in prototype', DEMO_SOUNDS.every(s => s.rights !== 'licensed'));
for (const c of SOUND_CATEGORIES) check(`library includes ${c}`, DEMO_SOUNDS.some(s => s.category === c));
check('every sound shows creator + title', DEMO_SOUNDS.every(s => s.creator.startsWith('@') && s.title.length > 2));
check('every sound has genre, mood, duration, uses', DEMO_SOUNDS.every(s => s.genre && s.mood && s.durationSec > 0 && s.uses > 0));

// --- Generated audio assets are real WAV files (run generate script first) ---
for (const s of DEMO_SOUNDS) {
  const file = new URL(`../assets/sounds/${s.assetKey}.wav`, import.meta.url);
  const ok = fs.existsSync(file) && fs.readFileSync(file).subarray(0, 4).toString() === 'RIFF';
  check(`demo audio asset is a real WAV: ${s.assetKey}`, ok, ok ? '' : 'run node scripts/generate-demo-sounds.mjs');
}

// --- Search / filters / trending ---
check('search by title', searchSounds(DEMO_SOUNDS, 'neon').map(s => s.id).join() === 'snd-neon-skyline');
check('search by creator', searchSounds(DEMO_SOUNDS, 'pixelpony').length >= 1);
check('filter by category Beats', searchSounds(DEMO_SOUNDS, '', { category: 'Beats' }).every(s => s.category === 'Beats'));
check('filter by genre Electronic', searchSounds(DEMO_SOUNDS, '', { genre: 'Electronic' }).length === 2);
check('filter by mood Calm', searchSounds(DEMO_SOUNDS, '', { mood: 'Calm' }).every(s => s.mood === 'Calm'));
check('combined filters narrow correctly', searchSounds(DEMO_SOUNDS, '', { category: 'Music', mood: 'Calm' }).length === 2);
const trend = trendingSounds(DEMO_SOUNDS, 5);
check('trending is most-used first', trend.every((s, i) => i === 0 || trend[i - 1].uses >= s.uses));
check('trending top is Redline Heartbeat', trend[0].id === 'snd-redline-heartbeat');
check('no paid-boost field exists on sounds', DEMO_SOUNDS.every(s => !('boost' in s) && !('paidPriority' in s)));

// --- Sound pages: videos using a sound ---
const reels = [{ id: '1', soundId: 'snd-pixel-parade' }, { id: '2', soundId: 'snd-whoosh' }, { id: '3', soundId: 'snd-pixel-parade' }, { id: '4' }];
check('sound page lists only videos using it', videosUsingSound(reels, 'snd-pixel-parade').map(r => r.id).join() === '1,3');
check('unused sound page is honestly empty', videosUsingSound(reels, 'snd-orbit-hum').length === 0);

// --- Trim + volume + attachment ---
check('trim clamps inside duration', JSON.stringify(clampTrim(-2, 99, 3)) === JSON.stringify({ start: 0, end: 3 }));
check('trim keeps 0.5s minimum', clampTrim(2.9, 3, 3).end - clampTrim(2.9, 3, 3).start >= 0.5);
check('trim start cannot pass end', clampTrim(2.5, 1, 3).start < clampTrim(2.5, 1, 3).end);
check('volume clamps 0..1', clampVolume(1.7) === 1 && clampVolume(-0.4) === 0 && clampVolume(0.55) === 0.55);
const att = makeAttachment(DEMO_SOUNDS[0], 0.5, 2.5, 0.3, 0.9);
check('attachment carries trim + both volumes', att.trimStartSec === 0.5 && att.trimEndSec === 2.5 && att.originalVolume === 0.3 && att.addedVolume === 0.9);

// --- Original recording + creator music submission ---
const orig = createOriginalSound({ title: 'Porch Riff', creator: '@you', uri: 'file:///rec.m4a', durationSec: 4.26 });
check('original sound keeps creator/title/uri', orig.creator === '@you' && orig.title === 'Porch Riff' && orig.uri === 'file:///rec.m4a');
check('original sound starts Kids-pending, never auto-approved', orig.kidsStatus === 'pending' && !canUseSound(orig, true));
check('original sound usable by creator outside Kids', canUseSound(orig, false));
const sub = submitCreatorMusic({ title: 'My Song', creator: '@you', genre: 'Country', ownsRights: true });
check('music submission accepted as pending_review', sub.ok && sub.sound.rights === 'pending_review');
check('submitted music not usable by anyone yet', !isUsableSound(sub.sound) && !canUseSound(sub.sound, false) && !canUseSound(sub.sound, true));
check('submission without rights attestation rejected', submitCreatorMusic({ title: 'X', creator: '@you', genre: 'Pop', ownsRights: false }).ok === false);
check('submission without title rejected', submitCreatorMusic({ title: ' ', creator: '@you', genre: 'Pop', ownsRights: true }).ok === false);

// --- Copyright report / takedown ---
const reported = reportSound(DEMO_SOUNDS, 'snd-neon-skyline');
check('reported sound pulled from library search', !searchSounds(reported, 'neon').length);
check('reported sound blocked from Kids', !canUseSound(reported.find(s => s.id === 'snd-neon-skyline'), true));
const down = takedownSound(DEMO_SOUNDS, 'snd-whoosh');
check('taken-down sound unusable everywhere', !canUseSound(down.find(s => s.id === 'snd-whoosh'), false));

// --- Kids gating: only approved + cleared audio ---
const kidsSounds = searchSounds(DEMO_SOUNDS, '', { kidsMode: true });
check('Kids library only approved sounds', kidsSounds.length > 0 && kidsSounds.every(s => s.kidsStatus === 'approved'));
check('unreviewed demo sound kept out of Kids', !canUseSound(DEMO_SOUNDS.find(s => s.id === 'snd-neon-skyline'), true));
check('Kids trending only approved', trendingSounds(DEMO_SOUNDS, 5, true).every(s => s.kidsStatus === 'approved'));

// --- Emoji picker ---
check('emoji categories cover faces/hearts/animals/food/hands/activities/objects/symbols',
  ['Faces', 'Hearts', 'Animals', 'Food', 'Hands', 'Activities', 'Objects', 'Symbols']
    .every(n => EMOJI_CATEGORIES.some(c => c.name === n)));
check('laughing/crying faces included', EMOJI_CATEGORIES.some(c => c.emojis.includes('😂') && c.emojis.includes('😭')));
check('every category has a full grid', EMOJI_CATEGORIES.every(c => c.emojis.length >= 16));
check('appendEmoji adds and respects max length', appendEmoji('hi', '🔥') === 'hi🔥' && appendEmoji('x'.repeat(300), '🔥') === 'x'.repeat(300));

// --- Stickers ---
check('original RipGo sticker packs exist', STICKER_PACKS.length >= 4 && STICKER_PACKS.every(p => p.name.startsWith('RipGo')));
check('packs include faces/hearts/celebration', ['RipGo Faces', 'RipGo Hearts', 'RipGo Celebration'].every(n => STICKER_PACKS.some(p => p.name === n)));
check('static and animated stickers both supported',
  STICKER_PACKS.some(p => p.stickers.some(s => s.animated)) && STICKER_PACKS.some(p => p.stickers.some(s => !s.animated)));
const msg = stickerMessage(STICKER_PACKS[0].stickers[0]);
check('sticker message carries glyph/label/animation', !!msg.glyph && !!msg.label && typeof msg.animated === 'boolean');
check('creator pack submission pending, never auto-published', submitStickerPack({ packName: 'Mine', creator: '@you', ownsArt: true }).status === 'pending_review');
check('creator pack without rights confirmation rejected', submitStickerPack({ packName: 'Mine', creator: '@you', ownsArt: false }).ok === false);

// --- Video reactions ---
check('quick reactions include heart/laugh/fire/wow', ['❤️', '😂', '🔥', '😮'].every(e => QUICK_REACTIONS.includes(e)));
let st = {};
const base = reactionsFor(st, 'r1').counts['🔥'];
st = toggleReaction(st, 'r1', '🔥');
check('reaction adds count + marks mine', reactionsFor(st, 'r1').counts['🔥'] === base + 1 && reactionsFor(st, 'r1').mine === '🔥');
st = toggleReaction(st, 'r1', '😂');
check('switching reaction moves the count', reactionsFor(st, 'r1').counts['🔥'] === base && reactionsFor(st, 'r1').mine === '😂');
st = toggleReaction(st, 'r1', '😂');
check('tapping same reaction removes it', reactionsFor(st, 'r1').mine === null);

// --- Kids containment for new surfaces ---
for (const surface of ['sounds', 'soundPage', 'reactions', 'emojiPicker', 'stickers', 'messages', 'comments']) {
  check(`Kids Mode blocks ${surface}`, KIDS_RESTRICTED_SURFACES.includes(surface) && canOpenSurface(true, surface) === false);
  check(`normal mode allows ${surface}`, canOpenSurface(false, surface) === true);
}

// --- App.tsx wiring ---
const src = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
for (const [name, needle] of [
  ['expo-audio player + recorder wired', 'useAudioPlayer'],
  ['microphone permission requested', 'requestRecordingPermissionsAsync'],
  ['Add Sound button in Create', 'Add Sound from RipGo Sound Library'],
  ['record original sound UI', 'Record Original Sound'],
  ['trim controls', 'Trim start'],
  ['original + added volume controls', 'Original video volume'],
  ['sound library overlay Kids-guarded', '{!kids && soundsOpen &&'],
  ['sound page overlay Kids-guarded', '{!kids && soundPageId &&'],
  ['reactions sheet Kids-guarded', "{!kids && sheet === 'reactions'"],
  ['emoji sheet Kids-guarded', "{!kids && sheet === 'emoji'"],
  ['stickers sheet Kids-guarded', "{!kids && sheet === 'stickers'"],
  ['messages sheet Kids-guarded', "{!kids && sheet === 'messages'"],
  ['sound line on reels', 'Open sound page for'],
  ['trending sounds section', 'Trending Sounds'],
  ['creator music submission', 'Submit Music for Review'],
  ['copyright report on sound page', 'Report Copyright'],
  ['demo audio labeled', 'demo audio'],
  ['no commercial songs copy', 'No commercial copyrighted songs'],
  ['animated stickers', 'AnimatedSticker'],
  ['entering Kids clears sound overlays', 'setSoundsOpen(false); setSoundPageId(null); stopPreview();'],
]) check(name, src.includes(needle));
check('no TikTok/YouTube audio download code', !/tiktok\.com|youtube\.com/i.test(src));

// --- Fresh-checkout auto-generation + playable audio ---
const metro = fs.readFileSync(new URL('../metro.config.js', import.meta.url), 'utf8');
check('metro.config auto-generates demo sounds before bundling', metro.includes('ensureDemoSounds'));
const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
check('prepare + prestart auto-generate demo sounds',
  pkg.scripts.prepare.includes('ensure-demo-sounds') && pkg.scripts.prestart.includes('ensure-demo-sounds'));
for (const s of DEMO_SOUNDS) {
  const buf = fs.readFileSync(new URL(`../assets/sounds/${s.assetKey}.wav`, import.meta.url));
  const sr = buf.readUInt32LE(24), dataBytes = buf.readUInt32LE(40);
  let peak = 0;
  for (let i = 44; i + 1 < buf.length; i += 2) peak = Math.max(peak, Math.abs(buf.readInt16LE(i)));
  check(`demo audio playable (3s, non-silent): ${s.assetKey}`,
    sr === 22050 && Math.abs(dataBytes / 2 / sr - 3) < 0.01 && peak > 1000);
}

console.log(failures ? `\n${failures} FAILURES` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
