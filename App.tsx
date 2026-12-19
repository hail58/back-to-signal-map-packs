import React, { useMemo, useRef, useState } from 'react';
import { Alert, Animated, Dimensions, FlatList, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import Svg, { Path, Circle } from 'react-native-svg';
import { attemptKidsPin, cancelKidsPinExit } from './kidsPin';
import { resolveTab, canOpenSurface, type RipGoTab } from './kidsContainment';
import { SimulatedKidsModerationBackend, cleanSignals, KIDS_CATEGORIES, type KidsCategory, type ParentControls } from './kidsSafety';
import { SimulatedGiftBackend, splitMath, splitDetail, giftMath, giftDetail, moneyExact, type FeeChannel } from './giftBackend';
import { useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { DEMO_SOUNDS, SOUND_CATEGORIES, SOUND_RIGHTS_LABEL, canUseSound, clampTrim, clampVolume, createOriginalSound, makeAttachment, reportSound, searchSounds, soundGenres, soundMoods, submitCreatorMusic, trendingSounds, videosUsingSound, type RipGoSound, type SoundAttachment, type SoundCategory } from './sounds';
import { BRAND_OFFERS, PRODUCT_PICTURE_CHOICES, PROMOTION_REPORT_REASONS, SAMPLE_PRODUCTS, SAMPLE_REEL_PROMOTIONS, attachProductToReel, collectionsForCreator, createProduct, decideOffer, detachProduct, disclosureLabel, isSponsored, productLinkAction, promotionForReel, removeProduct, reportPromotion, type DisclosureKind, type PromotionProduct } from './promotions';
import { EMOJI_CATEGORIES, QUICK_REACTIONS, STICKER_PACKS, appendEmoji, reactionsFor, stickerMessage, submitStickerPack, toggleReaction, type ReactionState, type RipGoSticker, type StickerMessage } from './reactions';

// Original demo audio generated locally (scripts/generate-demo-sounds.mjs).
// No commercial songs and nothing downloaded from any platform.
const SOUND_ASSETS: Record<string, number> = {
  'neon-skyline': require('./assets/sounds/neon-skyline.wav'),
  'redline-heartbeat': require('./assets/sounds/redline-heartbeat.wav'),
  'harbor-sunrise': require('./assets/sounds/harbor-sunrise.wav'),
  'pixel-parade': require('./assets/sounds/pixel-parade.wav'),
  'desert-wind': require('./assets/sounds/desert-wind.wav'),
  'crimson-pulse': require('./assets/sounds/crimson-pulse.wav'),
  'kitchen-groove': require('./assets/sounds/kitchen-groove.wav'),
  'orbit-hum': require('./assets/sounds/orbit-hum.wav'),
  'morning-birds': require('./assets/sounds/morning-birds.wav'),
  'whoosh': require('./assets/sounds/whoosh.wav'),
  'star-chime': require('./assets/sounds/star-chime.wav'),
  'mountain-echo': require('./assets/sounds/mountain-echo.wav'),
};

const { width: WIN_W, height: H } = Dimensions.get('window');
// FlatList viewability props must keep a stable reference between renders:
// React Native (Web) throws "Changing onViewableItemsChanged on the fly is
// not supported" when the callback or config identity changes after mount.
const FEED_VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 60 };
const W = Math.min(WIN_W, 520); // phone-width layout in desktop browsers; unchanged on iPhone
// React Native Web has no Alert implementation, so map alerts to browser dialogs on web only.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  (Alert as any).alert = (title: string, message?: string, buttons?: { text?: string; style?: string; onPress?: () => void }[]) => {
    const text = message ? `${title}\n\n${message}` : title;
    if (!buttons || buttons.length === 0) { window.alert(text); return; }
    const action = buttons.find(b => b.style !== 'cancel') || buttons[buttons.length - 1];
    if (buttons.length === 1) { window.alert(text); action?.onPress?.(); return; }
    if (window.confirm(text)) action?.onPress?.();
    else buttons.find(b => b.style === 'cancel')?.onPress?.();
  };
}
const BG = '#000000', CARD = '#101012', CARD2 = '#17171a', RED = '#ff1e2d', RED_DARK = '#d90429', WHITE = '#ffffff', MUTED = '#a7a7ad', LINE = 'rgba(255,255,255,.13)';
type Kind = 'AI' | 'Real';
type Reel = { id: string; kind: Kind; creator: string; title: string; tags: string; likes: number; comments: number; shares: number; poster: string; uri: string; kidSafe?: boolean; soundId?: string };
type Creator = { handle: string; name: string; bio: string; avatar: string; followers: string; videos: number; following: number; kind: string; redStar: boolean; verified?: boolean };
// Sample creators are fictional demo accounts with no real verification status;
// only a real production verification record may set verified:true.
// Actual moving sample clips (Mixkit free stock previews). The old Google sample bucket returns 403, which left posters sitting still.
const V = (id: number) => `https://assets.mixkit.co/videos/${id}/${id}-720.mp4`;
const U = (id: string) => `https://images.unsplash.com/${id}?w=1200&q=88&auto=format&fit=crop`;
const UT = (id: string) => `https://images.unsplash.com/${id}?w=640&q=82&auto=format&fit=crop`;
const thumbOf = (uri: string) => uri.replace('w=1200&q=88', 'w=640&q=82');
const CREATORS: Creator[] = [
  { handle: '@you', name: 'RipGo Creator', bio: 'AI and Real reels, clearly labeled. Ad-free, always.', avatar: U('photo-1535713875002-d1d0cf377fde'), followers: '128', videos: 0, following: 2, kind: 'Creator', redStar: false },
  { handle: '@NovaCreates', name: 'Nova Vale', bio: 'AI filmmaker | Music | Animation\nCreative stories brought to life with AI ✨', avatar: U('photo-1531746020798-e6953c6e8e04'), followers: '129K', videos: 248, following: 884, kind: 'AI Creator', redStar: true },
  { handle: '@NorthPeakReal', name: 'North Peak', bio: 'Real mountains, trails and small-town stops.', avatar: U('photo-1507003211169-0a1dd7228f2d'), followers: '86K', videos: 164, following: 312, kind: 'Real Creator', redStar: true },
  { handle: '@CrimsonFrames', name: 'Crimson Frames', bio: 'AI movies, future cities and impossible worlds.', avatar: U('photo-1494790108377-be9c29b29330'), followers: '212K', videos: 391, following: 540, kind: 'AI Creator', redStar: true },
  { handle: '@CoastlineCam', name: 'Coastline Cam', bio: 'Real coastlines, harbors and sunrise walks.', avatar: U('photo-1500648767791-00dcc994a43e'), followers: '41K', videos: 97, following: 208, kind: 'Real Creator', redStar: true },
  { handle: '@PixelPony', name: 'Pixel Pony', bio: 'Family-friendly AI animation and songs.', avatar: U('photo-1438761681033-6461ffad8d80'), followers: '64K', videos: 122, following: 96, kind: 'AI Creator', redStar: false },
  { handle: '@EmberAI', name: 'Ember Studio', bio: 'AI short films with a warm, cinematic glow.', avatar: U('photo-1544005313-94ddf0286df2'), followers: '178K', videos: 203, following: 421, kind: 'AI Creator', redStar: true },
  { handle: '@OrbitWorks', name: 'Orbit Works', bio: 'AI space stories and impossible machines.', avatar: U('photo-1506794778202-cad84cf45f1d'), followers: '92K', videos: 141, following: 187, kind: 'AI Creator', redStar: true },
  { handle: '@GoldenHourLab', name: 'Golden Hour Lab', bio: 'Real desert light, dust and wide-open places.', avatar: U('photo-1463453091185-61582044d556'), followers: '57K', videos: 118, following: 264, kind: 'Real Creator', redStar: true },
  { handle: '@CityFrames', name: 'City Frames', bio: 'Real city walks, markets and night streets.', avatar: U('photo-1534528741775-53994a69daeb'), followers: '134K', videos: 276, following: 502, kind: 'Real Creator', redStar: true },
  { handle: '@WildKitchen', name: 'Wild Kitchen', bio: 'Real food, cooked outdoors wherever we park.', avatar: U('photo-1517841905240-472988babdf9'), followers: '73K', videos: 159, following: 331, kind: 'Real Creator', redStar: true },
  { handle: '@HarborLight', name: 'Harbor Light', bio: 'Real harbors, boats and working waterfronts.', avatar: U('photo-1524504388940-b1c1722653e1'), followers: '48K', videos: 104, following: 176, kind: 'Real Creator', redStar: false },
  { handle: '@ScarletStudio', name: 'Scarlet Studio', bio: 'AI fashion films, stage worlds and red-light stories.', avatar: U('photo-1529626455594-4ff0802cfb7e'), followers: '97K', videos: 176, following: 289, kind: 'AI Creator', redStar: true },
  { handle: '@MonoMotion', name: 'Mono Motion', bio: 'Black-and-white AI motion studies and loops.', avatar: U('photo-1508214751196-bcfd4ca60f91'), followers: '68K', videos: 143, following: 154, kind: 'AI Creator', redStar: false },
  { handle: '@StreetSignal', name: 'Street Signal', bio: 'Real skate, dance and street culture.', avatar: U('photo-1504257432389-52343af06ae3'), followers: '151K', videos: 229, following: 377, kind: 'Real Creator', redStar: true },
];
const SAMPLE: Reel[] = [
  { id: 'a1', kind: 'AI', creator: '@NovaCreates', title: 'Flying through a future city I built with AI', tags: '#AI #FutureCity #Cinematic', likes: 12400, comments: 1238, shares: 4502, poster: U('photo-1480714378408-67cf0d13bc1b'), uri: V(32945), soundId: 'snd-neon-skyline' },
  { id: 'a2', kind: 'AI', creator: '@CrimsonFrames', title: 'The red tunnel run', tags: '#AI #Animation #Loop', likes: 23100, comments: 1904, shares: 6210, poster: U('photo-1542751371-adc38448a05e'), uri: V(35333), soundId: 'snd-crimson-pulse' },
  { id: 'a3', kind: 'AI', creator: '@OrbitWorks', title: 'Through the wormhole', tags: '#AI #SciFi #ShortFilm', likes: 18900, comments: 1411, shares: 5022, poster: U('photo-1517976487492-5750f3195933'), uri: V(18791), soundId: 'snd-orbit-hum' },
  { id: 'a4', kind: 'AI', creator: '@PixelPony', title: 'Floating over a sea of clouds', tags: '#AI #Kids #Animation', likes: 9600, comments: 402, shares: 1108, poster: U('photo-1500530855697-b586d89ba3ee'), uri: V(30298), kidSafe: true, soundId: 'snd-pixel-parade' },
  { id: 'a5', kind: 'AI', creator: '@CrimsonFrames', title: 'An avenue in a virtual city', tags: '#AI #VirtualWorld #Cinematic', likes: 15700, comments: 986, shares: 3310, poster: U('photo-1477959858617-67f85cf4f1df'), uri: V(30270) },
  { id: 'r1', kind: 'Real', creator: '@NorthPeakReal', title: 'Rally car kicking up dirt', tags: '#Real #Rally #Motorsport', likes: 8921, comments: 412, shares: 1007, poster: U('photo-1503376780353-7e6692767b70'), uri: V(28780) },
  { id: 'r2', kind: 'Real', creator: '@CoastlineCam', title: 'Beach palms from above at sunset', tags: '#Real #Beach #Sunset', likes: 12840, comments: 342, shares: 2210, poster: U('photo-1519046904884-53103b34b206'), uri: V(44404), kidSafe: true, soundId: 'snd-harbor-sunrise' },
  { id: 'r3', kind: 'Real', creator: '@NorthPeakReal', title: 'Waterfall hidden in the forest', tags: '#Nature #Real #HiddenGem', likes: 6720, comments: 188, shares: 904, poster: U('photo-1433086966358-54859d0ed716'), uri: V(25126), kidSafe: true, soundId: 'snd-morning-birds' },
  { id: 'r4', kind: 'Real', creator: '@WildKitchen', title: 'Dancing in the kitchen while dinner cooks', tags: '#Food #Real #Kitchen', likes: 8430, comments: 267, shares: 1315, poster: U('photo-1414235077428-338989a2e8c0'), uri: V(4877), soundId: 'snd-kitchen-groove' },
  { id: 'r5', kind: 'Real', creator: '@GoldenHourLab', title: 'Desert crossing from the air', tags: '#Real #Desert #Aerial', likes: 15980, comments: 433, shares: 2870, poster: U('photo-1469854523086-cc02fe5d8800'), uri: V(41534), soundId: 'snd-desert-wind' },
  { id: 'a6', kind: 'AI', creator: '@EmberAI', title: 'Golden particles, deep-space nebula', tags: '#AI #ShortFilm #Space', likes: 20400, comments: 1102, shares: 5400, poster: U('photo-1506318137071-a8e063b4bec0'), uri: V(26789) },
  { id: 'a7', kind: 'AI', creator: '@OrbitWorks', title: 'The red moon rises', tags: '#AI #SciFi #WorldBuilding', likes: 13750, comments: 764, shares: 2980, poster: U('photo-1532693322450-2cb5c511067d'), uri: V(4080) },
  { id: 'a8', kind: 'AI', creator: '@EmberAI', title: 'A lagoon nobody has ever visited', tags: '#AI #Animation #Dream', likes: 11230, comments: 598, shares: 2410, poster: U('photo-1504893524553-b855bce32c67'), uri: V(30594), kidSafe: true },
  { id: 'a9', kind: 'AI', creator: '@ScarletStudio', title: 'Infinity corridor, first take', tags: '#AI #Stage #Loop', likes: 17640, comments: 933, shares: 4105, poster: U('photo-1508700115892-45ecd05ae2ad'), uri: V(32960), soundId: 'snd-star-chime' },
  { id: 'r6', kind: 'Real', creator: '@GoldenHourLab', title: 'Climber on the rock at sunset', tags: '#Real #Climbing #GoldenHour', likes: 9840, comments: 301, shares: 1760, poster: U('photo-1459411552884-841db9b3cc2a'), uri: V(43311), kidSafe: true, soundId: 'snd-mountain-echo' },
  { id: 'r7', kind: 'Real', creator: '@CityFrames', title: 'City crossroads after dark', tags: '#Real #City #Night', likes: 7610, comments: 214, shares: 980, poster: U('photo-1519501025264-65ba15a82390'), uri: V(49815) },
  { id: 'r8', kind: 'Real', creator: '@WildKitchen', title: 'Park day with my best friend', tags: '#Real #Dog #Park', likes: 14920, comments: 687, shares: 3120, poster: U('photo-1543466835-00a7907e9de1'), uri: V(10364), kidSafe: true, soundId: 'snd-star-chime' },
  { id: 'r9', kind: 'Real', creator: '@HarborLight', title: 'Sunset over the shoreline', tags: '#Real #Coast #Sunset', likes: 8230, comments: 256, shares: 1490, poster: U('photo-1507525428034-b723cf961d3e'), uri: V(1951) },
  { id: 'r10', kind: 'Real', creator: '@CoastlineCam', title: 'Forest canopy from above', tags: '#Real #Forest #Aerial', likes: 6940, comments: 178, shares: 860, poster: U('photo-1441974231531-c6227db76b6e'), uri: V(26105), kidSafe: true, soundId: 'snd-morning-birds' },
  { id: 'a10', kind: 'AI', creator: '@MonoMotion', title: 'Hex tunnel, monochrome study', tags: '#AI #Motion #Loop', likes: 9180, comments: 441, shares: 1875, poster: U('photo-1511818966892-d7d671e672a2'), uri: V(30271), soundId: 'snd-whoosh' },
  { id: 'a11', kind: 'AI', creator: '@ScarletStudio', title: 'Plasma ball in the dark', tags: '#AI #Electric #ShortFilm', likes: 14260, comments: 702, shares: 2940, poster: U('photo-1470225620780-dba8ba36b745'), uri: V(4369) },
  { id: 'a12', kind: 'AI', creator: '@PixelPony', title: 'Quiet morning in an imagined jungle', tags: '#AI #Kids #Nature', likes: 8840, comments: 356, shares: 1210, poster: U('photo-1440342359743-84fcb8c21f21'), uri: V(32939), kidSafe: true, soundId: 'snd-pixel-parade' },
  { id: 'a13', kind: 'AI', creator: '@NovaCreates', title: 'Sun and sky, painted in motion', tags: '#AI #Art #Animation', likes: 11050, comments: 519, shares: 2260, poster: U('photo-1493225457124-a3eb161ffa5f'), uri: V(31526) },
  { id: 'r11', kind: 'Real', creator: '@StreetSignal', title: 'Skateboarder rolling through the street', tags: '#Real #Skate #Street', likes: 17320, comments: 811, shares: 3605, poster: U('photo-1547447134-cd3f5c716030'), uri: V(21360), soundId: 'snd-redline-heartbeat' },
  { id: 'r12', kind: 'Real', creator: '@StreetSignal', title: 'Street dance, full send', tags: '#Real #Dance #Street', likes: 19840, comments: 964, shares: 4210, poster: U('photo-1547153760-18fc86324498'), uri: V(47131) },
  { id: 'r13', kind: 'Real', creator: '@HarborLight', title: 'Surfer catching one in', tags: '#Real #Surf #Ocean', likes: 12670, comments: 588, shares: 2480, poster: U('photo-1502680390469-be75c86b636f'), uri: V(21286) },
  { id: 'r14', kind: 'Real', creator: '@CityFrames', title: 'Tokyo lights coming on', tags: '#Real #Tokyo #Timelapse', likes: 21450, comments: 1032, shares: 5120, poster: U('photo-1540959733332-eab4deabeeaf'), uri: V(4309) },
];
const GIFTS = [
  { e: 'heart', n: 'Little Heart', coins: 10, price: 0.10 },
  { e: 'rose', n: 'Rose', coins: 50, price: 0.50 },
  { e: 'diamond', n: 'Diamond', coins: 100, price: 1.00 },
  { e: 'crown', n: 'Crown', coins: 500, price: 5.00 },
];
// ONE documented creator-earnings formula for every source (all simulated in this prototype):
//   gross -> minus the applicable external fee -> remaining amount -> 80% creator / 20% RipGo.
// The external fee differs ONLY by how the money enters, and that difference is shown on screen:
//   * In-app digital purchases (gifts, fan clubs, paid exclusives): simulated 30% app-store fee,
//     because those are bought inside the iOS/Android app where the store takes its cut first.
//   * Direct brand partnerships: simulated 10% payment-processing fee, because the brand pays
//     the creator directly outside the app stores, so no store fee applies — only card/payment
//     processing. It is NOT a different creator split: after that fee it is still 80/20.
// Red Star is a RipGo membership, not creator earnings, so it has no creator share (see its screen).
// Fee rates, the 80/20 split and the simulated gift backend live in giftBackend.ts
// so the exact same code the app runs can be unit-tested (scripts/test-gift-eligibility.mjs).
const FEE_POLICY_TEXT = 'One split for every creator earning: gross, minus the applicable external fee, then 80% creator / 20% RipGo of what remains. In-app purchases (gifts, fan clubs, exclusives) carry a simulated 30% app-store fee. Direct brand partnerships carry a simulated 10% payment-processing fee instead, because the brand pays outside the app stores. The 80/20 split after fees never changes.';
const FAN_CLUBS: Record<string, { price: number; members: number; perks: string[]; memberContent: string[] }> = {
  '@NovaCreates': { price: 4.99, members: 2840, perks: ['Exclusive AI short films', 'Behind-the-scenes prompts & process', 'Members-only creator updates'], memberContent: ['Members-only: Future City director cut', 'Behind the scenes: building the skyline'] },
  '@CrimsonFrames': { price: 6.99, members: 5120, perks: ['Exclusive AI movies', 'Early access to new worlds', 'Monthly creator Q&A'], memberContent: ['Members-only: Red Tunnel extended cut', 'Early access: next virtual city'] },
  '@NorthPeakReal': { price: 3.99, members: 1460, perks: ['Exclusive trail videos', 'Route notes & hidden stops', 'Members-only updates'], memberContent: ['Members-only: summit sunrise, uncut', 'Hidden trailhead route notes'] },
};
const clubOf = (h: string) => FAN_CLUBS[h] || { price: 4.99, members: 320, perks: ['Exclusive videos', 'Behind-the-scenes content', 'Special creator updates'], memberContent: ['Members-only exclusive video', 'Behind-the-scenes update'] };
const EXCLUSIVES = [
  { id: 'x1', creator: '@NovaCreates', title: 'Future City — full 8-minute film', price: 3.99, kind: 'AI' as Kind, poster: U('photo-1480714378408-67cf0d13bc1b') },
  { id: 'x2', creator: '@NovaCreates', title: 'AI Filmmaking Collection (5 films)', price: 9.99, kind: 'AI' as Kind, poster: U('photo-1477959858617-67f85cf4f1df') },
  { id: 'x3', creator: '@NorthPeakReal', title: 'Summit sunrise — extended cut', price: 2.99, kind: 'Real' as Kind, poster: U('photo-1506905925346-21bda4d32df4') },
  { id: 'x4', creator: '@CrimsonFrames', title: 'Impossible Worlds Collection', price: 7.99, kind: 'AI' as Kind, poster: U('photo-1542751371-adc38448a05e') },
];
const PARTNERSHIP_OFFERS = BRAND_OFFERS;

// Kids Safety prototype: simulated backend registry (kidsSafety.ts). Sample
// reels enter as Pending Review; only simulated moderator-approved records can
// reach Kids Mode. The old client kidSafe flag on sample data is NOT trusted.
const kidsCategoryOf = (r: Reel): KidsCategory =>
  /Dog|Park/.test(r.title + r.tags) ? 'Animals'
  : /Waterfall|Forest|Beach|Climber|Nature/.test(r.title + r.tags) ? 'Nature'
  : r.kind === 'AI' ? 'Animation' : 'Travel';
function seedKidsBackend() {
  const backend = new SimulatedKidsModerationBackend();
  SAMPLE.forEach((r, i) => {
    backend.submitVideo({ id: r.id, creatorId: r.creator, title: r.title, category: kidsCategoryOf(r), creatorLabels: [r.kind, kidsCategoryOf(r)], kidSafe: r.kidSafe });
    if (r.kidSafe) backend.humanDecision(r.id, { reviewerId: 'simulated-moderator', reviewerRole: 'moderator', decision: 'approved', reason: 'Simulated review of sample demo video: age-appropriate.' });
    else if (i % 3 === 0) { const sig = cleanSignals(); sig.frames!.dangerous_activities = 0.55; backend.runAutomatedModeration(r.id, sig); }
  });
  return backend;
}
const money = (n: number) => '$' + n.toFixed(2);
const fmt = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(1).replace('.0', '')}K` : `${n}`;
const creatorOf = (h: string) => CREATORS.find(c => c.handle === h) || CREATORS[0];

const ICON_PATHS: Record<string, string> = {
  heart: 'M12 20.7C6.4 17 3 13.6 3 9.9 3 7.2 5 5 7.6 5c1.7 0 3.3.9 4.4 2.4C13.1 5.9 14.7 5 16.4 5 19 5 21 7.2 21 9.9c0 3.7-3.4 7.1-9 10.8z',
  comment: 'M21 11.5a8.4 8.4 0 0 1-8.4 8.4c-1.3 0-2.6-.3-3.7-.9L3 20.5l1.6-5.4A8.4 8.4 0 1 1 21 11.5z',
  gift: 'M4 11h16v10H4zM3 7h18v4H3zM12 21V7M12 7H7.6A2.6 2.6 0 1 1 12 4.4V7zM12 7h4.4A2.6 2.6 0 1 0 12 4.4V7z',
  share: 'M12 15V4M7.5 8L12 3.5 16.5 8M5 13v7h14v-7',
  bookmark: 'M6.5 3.5h11V21L12 16.8 6.5 21z',
  home: 'M3.5 10.8 12 3.5l8.5 7.3M5.5 9.5V20.5h13V9.5',
  compass: 'M15.5 8.5 13.8 13.8 8.5 15.5l1.7-5.3z',
  bell: 'M18 9a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9zM10.2 20a2 2 0 0 0 3.6 0',
  user: 'M4.5 20.5c1.4-3.8 4.3-5.5 7.5-5.5s6.1 1.7 7.5 5.5',
  search: 'M15.5 15.5 20.5 20.5',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9',
  upload: 'M12 16V5M7.5 9.5 12 5l4.5 4.5M4 19.5h16',
  video: 'M3 7h12.5v10H3zM15.5 10.5 21 7.5v9l-5.5-3',
  star: 'M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z',
  crown: 'M3.5 18.5h17M4 17l-1-9 5.5 4L12 5l3.5 7L21 8l-1 9z',
  rocket: 'M12 15c5-3.5 7-8.5 7-12-3.5 0-8.5 2-12 7l-2.5 6L12 15zM9 12l-4.5.5L7 8M12 15l-.5 4.5L16 17',
  car: 'M4 16l1.6-5.2A2 2 0 0 1 7.5 9.4h9a2 2 0 0 1 1.9 1.4L20 16M4 16h16M4 16v3.5M20 16v3.5M7 19.5h.01M17 19.5h.01',
  diamond: 'M7 4h10l3.5 5L12 20 3.5 9zM3.5 9h17M12 20 8.5 9 12 4l3.5 5z',
  play: 'M8 5v14l11-7z',
  check: 'M4.5 12.5 9.5 17.5 19.5 6.5',
  plus: 'M12 5v14M5 12h14',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9.5h-13zM12 15.5v2',
  shield: 'M12 3.5 5 6v5.5c0 4.4 3 7.4 7 9 4-1.6 7-4.6 7-9V6zM9 11.8l2.2 2.2L15.5 9.5',
  help: 'M9.5 9.3A2.7 2.7 0 1 1 12 12.2V14M12 17.4h.01',
  trash: 'M4.5 6.5h15M9.5 6V4h5v2M6.5 6.5l1 13h9l1-13M10 10.5v6M14 10.5v6',
  logout: 'M14 4.5H6.5v15H14M10.5 12h10M17 8l3.5 4L17 16',
  edit: 'M4.5 19.5 5.6 15 16.8 3.8a1.8 1.8 0 0 1 2.6 0l.8.8a1.8 1.8 0 0 1 0 2.6L9 18.4z',
  mail: 'M3.5 6h17v12h-17zM4 7l8 6 8-6',
  rose: 'M12 21v-7M12 14c-3 0-5-2.2-5-5a5 5 0 0 1 10 0c0 2.8-2 5-5 5zM9.5 9.5c.8-1.4 2.4-2 4-1.4M12 17c-2.5.3-4.5-.8-5.5-3M12 18.5c2.5.3 4.5-.8 5.5-3',
  music: 'M9 18.5V6l10-2v12.5M9 18.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  mic: 'M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3',
  smile: 'M8.5 14.5c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2M9 9.5h.01M15 9.5h.01',
  coins: 'M12 3v18M16.5 6.2c-.8-1-2.4-1.6-4.5-1.6-2.8 0-4.5 1.4-4.5 3.3 0 4.4 9.3 2.4 9.3 6.7 0 2-2 3.4-4.8 3.4-2.3 0-4-.8-4.9-2',
};
function Icon({ name, size = 24, color = '#fff', filled = false }: any) {
  const d = ICON_PATHS[name] || ICON_PATHS.heart;
  return <Svg width={size} height={size} viewBox="0 0 24 24">
    {(name === 'compass' || name === 'search' || name === 'help' || name === 'smile') && <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth="1.8" fill="none" />}
    {name === 'user' && <Circle cx="12" cy="8" r="4" stroke={color} strokeWidth="1.8" fill="none" />}
    {name === 'sliders' && <><Circle cx="15" cy="7" r="2" stroke={color} strokeWidth="1.8" fill="none" /><Circle cx="9" cy="17" r="2" stroke={color} strokeWidth="1.8" fill="none" /></>}
    <Path d={d} stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill={filled ? color : 'none'} />
  </Svg>;
}
// Thumbnail with a guaranteed non-black fallback so grids never show empty boxes.
function Thumb({ uri, style, seed = 'ripgo' }: any) {
  const [src, setSrc] = useState(uri);
  React.useEffect(() => { setSrc(uri); }, [uri]);
  return <Image source={{ uri: src }} style={[{ backgroundColor: CARD2 }, style]} resizeMode="cover"
    onError={() => { if (!src.includes('picsum')) setSrc(`https://picsum.photos/seed/${seed}/640/900?grayscale`); }} />;
}

// Web (incl. iPhone Safari) uses a plain HTML <video playsInline muted> element.
// expo-video's web VideoView passes playsInline as undefined, and iPhone Safari
// will not autoplay inline without it — the feed could come up blank/white right
// after signup when the first reel mounts. A native element with playsInline +
// muted is the Safari-supported inline-autoplay combination, and if a clip ever
// fails to load we hide the element so the poster underneath stays visible
// instead of a blank screen. Native (Expo Go) keeps expo-video unchanged.
function ReelCard(props: any) {
  return Platform.OS === 'web' ? <WebReelCard {...props} /> : <NativeReelCard {...props} />;
}
function NativeReelCard(props: any) {
  const { reel, active } = props;
  const player = useVideoPlayer(reel.uri, p => { p.loop = true; p.muted = true; });
  const [paused, setPaused] = useState(false);
  React.useEffect(() => {
    try {
      if (active && !paused) { const r: any = player.play(); r?.catch?.(() => {}); }
      else player.pause();
    } catch { /* a player hiccup must never take the feed down */ }
  }, [active, paused]);
  React.useEffect(() => { if (!active) setPaused(false); }, [active]);
  return <ReelCardShell {...props} paused={paused} onTogglePause={() => setPaused(!paused)}
    media={active ? <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} /> : null} />;
}
function WebReelCard(props: any) {
  const { reel, active } = props;
  const [paused, setPaused] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<any>(null);
  React.useEffect(() => { if (!active) setPaused(false); }, [active]);
  React.useEffect(() => { setVideoFailed(false); }, [reel.uri]);
  React.useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = true;
    try {
      if (active && !paused && !videoFailed) { const r = el.play(); r?.catch?.(() => {}); }
      else el.pause();
    } catch { /* poster stays visible */ }
  }, [active, paused, videoFailed]);
  const media = active && !videoFailed ? React.createElement('video', {
    ref: (el: any) => { videoRef.current = el; if (el) el.muted = true; },
    src: reel.uri,
    poster: reel.poster,
    autoPlay: true,
    muted: true,
    loop: true,
    playsInline: true,
    preload: 'auto',
    onError: () => setVideoFailed(true),
    style: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover', backgroundColor: '#000' },
  }) : null;
  return <ReelCardShell {...props} paused={paused} onTogglePause={() => setPaused(!paused)} media={media} />;
}
function ReelCardShell({ reel, height, liked, saved, following, kids, redStar, giftEligible, sound, reaction, promotion, onPromotion, onLike, onComment, onGift, onShare, onSave, onCreator, onFollow, onSound, onReact, paused, onTogglePause, media }: any) {
  const c = creatorOf(reel.creator);
  return (
    <View style={{ width: W, height, backgroundColor: '#000' }}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onTogglePause} accessibilityLabel="Tap to pause or play">
        <Thumb uri={reel.poster} seed={reel.id} style={StyleSheet.absoluteFill} />
        {media}
        {paused && <View style={s.pauseBadge}><Icon name="play" size={30} filled /></View>}
      </Pressable>
      <View style={[s.kindBadge, reel.kind === 'AI' ? s.kindAI : s.kindReal]}><Text style={[s.kindText, reel.kind === 'Real' && { color: '#000' }]}>{reel.kind === 'AI' ? 'AI REEL' : 'REAL REEL'}</Text></View>
      <View style={s.caption}>
        <Pressable onPress={kids ? undefined : onCreator} disabled={!!kids} accessibilityLabel={kids ? 'Creator profile hidden in Kids Mode' : `Open ${reel.creator} profile`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Thumb uri={thumbOf(c.avatar)} seed={c.handle} style={s.avatarSm} />
          <Text style={s.creatorName}>{reel.creator}</Text>{c.verified === true && <View style={s.verified} accessibilityLabel="Verified creator"><Icon name="check" size={11} /></View>}{((reel.creator === '@you' && redStar) || CREATORS.find(c => c.handle === reel.creator)?.redStar) && <View style={s.redStarBadge}><Icon name="star" size={12} filled /></View>}
          {!kids && reel.creator !== '@you' && <Pressable onPress={onFollow} style={[s.followPill, following && s.followingPill]}><Text style={s.followPillText}>{following ? '✓ Following' : '+ Follow'}</Text></Pressable>}
        </Pressable>
        <Text style={s.captionTitle}>{reel.title}</Text>
        <Text style={s.captionTags}>{reel.tags}</Text>
        {!!sound && <Pressable onPress={kids ? undefined : onSound} disabled={!!kids} style={s.soundLine}
          accessibilityLabel={kids ? `Sound ${sound.title} by ${sound.creator}` : `Open sound page for ${sound.title} by ${sound.creator}`}>
          <Icon name="music" size={15} />
          <Text style={s.soundLineText} numberOfLines={1}>{sound.title} · {sound.creator}{sound.demo ? ' · demo audio' : ''}</Text>
        </Pressable>}
        {!kids && promotion && <View style={s.promotionChipWrap}>
          <Text style={s.promotionDisclosure}>{disclosureLabel(promotion.disclosure).toUpperCase()} · SIMULATED</Text>
          <Pressable onPress={onPromotion} style={s.promotionChip} accessibilityRole="button"
            accessibilityLabel={`View product information for ${promotion.name}. ${disclosureLabel(promotion.disclosure)}. Voluntary, separate from video playback`}>
            <Thumb uri={promotion.image} seed={promotion.id} style={s.promotionChipImg} />
            <View style={{ flex: 1 }}><Text style={s.promotionChipTitle} numberOfLines={1}>{promotion.name}</Text>
              <Text style={s.promotionChipSub}>Tap for product info · optional</Text></View>
            <Text style={s.promotionChipArrow}>›</Text>
          </Pressable>
        </View>}
        <Text style={s.sampleLabel}>SAMPLE CREATOR · DEMO VIDEO</Text>
      </View>
      <View style={s.rail}>
        <RailBtn icon="heart" filled={liked} color={liked ? RED : '#fff'} label={fmt(reel.likes + (liked ? 1 : 0))} onPress={onLike} />
        {!kids && <Pressable onPress={onReact} style={s.railBtn} accessibilityLabel={`React to this video${reaction?.mine ? `, your reaction ${reaction.mine}` : ''}`} hitSlop={6}>
          <Text style={{ fontSize: 27 }}>{reaction?.mine || '😂'}</Text>
          <Text style={s.railLabel}>{fmt(Object.values(reaction?.counts || {}).reduce((a: number, b: any) => a + b, 0))}</Text></Pressable>}
        {!kids && <RailBtn icon="comment" label={fmt(reel.comments)} onPress={onComment} />}
        {!kids && (giftEligible
          ? <RailBtn icon="gift" label="Gift" onPress={onGift} />
          : <RailBtn icon="gift" label="Gift" disabled accessibilityLabel={`Gift unavailable — ${reel.creator} needs Red Star to receive gifts`} />)}
        {!kids && <RailBtn icon="share" label={fmt(reel.shares)} onPress={onShare} />}
        {!kids && <RailBtn icon="bookmark" filled={saved} label={saved ? 'Saved' : 'Save'} onPress={onSave} small />}
      </View>
    </View>
  );
}
function RailBtn({ icon, label, onPress, small, filled, color = '#fff', disabled = false, accessibilityLabel }: any) {
  return <Pressable onPress={disabled ? undefined : onPress} disabled={disabled} style={[s.railBtn, small && s.railBtnSmall, disabled && { opacity: .38 }]} accessibilityLabel={accessibilityLabel || label} accessibilityState={{ disabled }} hitSlop={6}>
    <View style={s.railIconShadow}><Icon name={icon} size={small ? 25 : 29} color={disabled ? MUTED : color} filled={filled} /></View>
    <Text style={[s.railLabel, disabled && { color: MUTED }]}>{label}</Text></Pressable>;
}
// The one earnings breakdown shown on every money screen: gross, applicable external fee,
// remaining amount, RipGo 20%, creator 80%. Same component everywhere so numbers cannot drift.
function SplitBreakdown({ gross, channel = 'store', creatorLabel = 'Creator receives (80% after fees)' }: { gross: number; channel?: FeeChannel; creatorLabel?: string }) {
  const m = splitMath(gross, channel);
  return <View style={s.breakdownCard}>
    <View style={s.breakdownRow}><Text style={s.breakdownLabel}>Gross amount</Text><Text style={s.breakdownAmt}>{moneyExact(m.gross)}</Text></View>
    <View style={s.breakdownRow}><Text style={s.breakdownLabel}>{channel === 'store' ? 'Simulated app-store fee (30%)' : 'Simulated payment-processing fee (10%)'}</Text><Text style={s.breakdownAmt}>−{moneyExact(m.fee)}</Text></View>
    <Text style={s.breakdownNote}>{channel === 'store' ? 'In-app purchase fee, simulated.' : 'Direct brand deal — no app-store fee, simulated.'}</Text>
    <View style={s.breakdownRow}><Text style={s.breakdownLabel}>Remaining after fees</Text><Text style={s.breakdownAmt}>{moneyExact(m.remaining)}</Text></View>
    <View style={s.breakdownRow}><Text style={s.breakdownLabel}>RipGo share (20% of remaining)</Text><Text style={s.breakdownAmt}>−{moneyExact(m.platform)}</Text></View>
    <View style={[s.breakdownRow, s.breakdownTotal]}><Text style={[s.breakdownLabel, s.breakdownTotalLabel]}>{creatorLabel}</Text><Text style={s.breakdownTotalAmt}>{moneyExact(m.creator)}</Text></View>
  </View>;
}
// Compact price line: detailed fee math only after tapping the price/offer.
function FeeSummary({ gross, channel = 'store', creatorLabel = 'You receive', redStarMode = false }: { gross: number; channel?: FeeChannel; creatorLabel?: string; redStarMode?: boolean }) {
  const [open, setOpen] = useState(false);
  const m = splitMath(gross, channel);
  return <View>
    <Pressable style={s.feeSummary} onPress={() => setOpen(!open)} accessibilityRole="button"
      accessibilityLabel={`${creatorLabel} ${redStarMode ? '$0.35 per month' : moneyExact(m.creator)} simulated. Tap for fee details`}
      accessibilityState={{ expanded: open }}>
      <View style={{ flex: 1 }}><Text style={s.rowSub}>{creatorLabel} · simulated</Text>
        <Text style={s.feeSummaryAmt}>{redStarMode ? '$0.35/mo' : moneyExact(m.creator)}</Text></View>
      <Text style={s.feeDetailsLink}>{open ? 'Hide fees ‹' : 'Fee details ›'}</Text>
    </Pressable>
    {open && (redStarMode
      ? <View style={s.breakdownCard}>
          <View style={s.breakdownRow}><Text style={s.breakdownLabel}>Red Star price (gross)</Text><Text style={s.breakdownAmt}>$0.50/mo</Text></View>
          <View style={s.breakdownRow}><Text style={s.breakdownLabel}>Simulated app-store fee (30%)</Text><Text style={s.breakdownAmt}>−$0.15</Text></View>
          <View style={[s.breakdownRow, s.breakdownTotal]}><Text style={[s.breakdownLabel, s.breakdownTotalLabel]}>RipGo receives</Text><Text style={s.breakdownTotalAmt}>$0.35/mo</Text></View>
        </View>
      : <SplitBreakdown gross={gross} channel={channel} creatorLabel={`${creatorLabel} (80% after fees)`} />)}
  </View>;
}
function MoneyStat({ label, amount, sub, accent = false }: any) {
  // Full-width row card: label/sub left, amount right — never wraps on narrow iPhones.
  return <View style={[s.moneyStat, accent && s.moneyStatAccent]} accessibilityLabel={`${label} ${money(amount)}, simulated`}>
    <View style={{ flex: 1, paddingRight: 12 }}>
      <Text style={s.moneyStatLabel} numberOfLines={1}>{label}</Text>
      <Text style={s.moneyStatSub}>{sub}</Text></View>
    <Text style={[s.moneyStatAmt, accent && { color: RED }]} numberOfLines={1}>{money(amount)}</Text>
  </View>;
}
// RipGo stickers: animated ones pulse gently; static ones sit still.
function AnimatedSticker({ glyph, animated, big = false }: any) {
  const scale = useRef(new Animated.Value(1)).current;
  React.useEffect(() => {
    if (!animated) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(scale, { toValue: 1.22, duration: 420, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 420, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [animated]);
  return <Animated.Text style={{ fontSize: big ? 64 : 44, transform: [{ scale }] }}>{glyph}</Animated.Text>;
}
function Sheet({ title, onClose, children }: any) {
  return <View style={s.sheetWrap}>
    <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.sheet}>
      <View style={s.sheetHead}><Text style={s.sheetTitle}>{title}</Text>
        <Pressable onPress={onClose} style={s.closeBtn} accessibilityLabel="Close panel"><Text style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>×</Text></Pressable></View>
      <ScrollView style={{ maxHeight: H * .62 }}>{children}</ScrollView>
    </KeyboardAvoidingView>
  </View>;
}
function Toggle({ label, sub, value, onChange }: any) {
  return <Pressable onPress={() => onChange(!value)} style={s.toggleRow} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: !!value }}>
    <View style={{ flex: 1 }}><Text style={s.rowTitle}>{label}</Text>{!!sub && <Text style={s.rowSub}>{sub}</Text>}</View>
    <View style={[s.toggle, value && s.toggleOn]}><View style={[s.toggleDot, value && s.toggleDotOn]} /></View></Pressable>;
}

function SettingRow({ icon, title, sub, onPress, danger = false }: any) {
  return <Pressable style={s.creatorRow} onPress={onPress} accessibilityLabel={title}>
    <View style={s.notifIcon}><Icon name={icon} size={21} color={danger ? RED : '#fff'} /></View>
    <View style={{ flex: 1 }}><Text style={[s.rowTitle, danger && { color: RED }]}>{title}</Text>{!!sub && <Text style={s.rowSub}>{sub}</Text>}</View>
    <Text style={s.chevron}>›</Text></Pressable>;
}

// Last-resort guard: a render/effect crash must never leave a white screen.
// Shows a black RipGo fallback with the error and a way back instead.
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('RipGo crashed:', error); }
  render() {
    if (!this.state.error) return this.props.children;
    return <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 }}>
      <Text style={{ color: '#fff', fontSize: 34, fontWeight: '900' }}>RipGo</Text>
      <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700', textAlign: 'center' }}>Something went wrong loading RipGo.</Text>
      <Text style={{ color: MUTED, fontSize: 13, textAlign: 'center' }}>{String(this.state.error?.message || this.state.error)}</Text>
      <Pressable style={{ backgroundColor: RED, borderRadius: 14, paddingVertical: 15, paddingHorizontal: 26 }}
        onPress={() => { if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.reload(); else this.setState({ error: null }); }}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>Reload RipGo</Text></Pressable>
    </View>;
  }
}

function RipGoApp() {
  const [screen, setScreen] = useState<'welcome' | 'signup' | 'kidsGate' | 'app'>('welcome');
  const [notice, setNotice] = useState('');
  React.useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 7000);
    return () => clearTimeout(t);
  }, [notice]);
  const [kids, setKids] = useState(false);
  const [tab, setTabState] = useState<RipGoTab>('Home');
  // Kids containment: every navigation request resolves through the guard,
  // and rendering uses effectiveTab, so stale tab state can never surface a
  // restricted screen while Kids Mode is active.
  const setTab = (next: RipGoTab) => setTabState(resolveTab(kids, next));
  const effectiveTab = resolveTab(kids, tab);
  const [feed, setFeed] = useState<'Following' | 'AI Reels' | 'Real Reels'>('AI Reels');
  const [reels, setReels] = useState<Reel[]>(SAMPLE);
  const [feedH, setFeedH] = useState(H - 220);
  const [active, setActive] = useState(0);
  const positions = useRef<Record<string, number>>({});
  // Stable viewability handler: created once via ref so its identity never
  // changes between renders (see FEED_VIEWABILITY_CONFIG). It reads the
  // current feed from a ref instead of closing over changing state.
  const feedRef = useRef(feed);
  feedRef.current = feed;
  const onFeedViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    const first = viewableItems[0];
    if (first) { const i = first.index || 0; setActive(i); positions.current[feedRef.current] = i; }
  }).current;
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [following, setFollowing] = useState<Set<string>>(new Set(['@NovaCreates', '@NorthPeakReal']));
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState<null | 'comments' | 'gift' | 'share' | 'save' | 'report' | 'earnings' | 'collections' | 'fanclub' | 'exclusive' | 'reactions' | 'emoji' | 'stickers' | 'messages' | 'product' | 'productReport'>(null);
  const [sheetReel, setSheetReel] = useState<Reel | null>(null);
  const [profileOf, setProfileOf] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<'Videos' | 'Liked' | 'Collections'>('Videos');
  const [comments, setComments] = useState<Record<string, { author: string; text: string; sticker?: StickerMessage }[]>>({});
  const [commentText, setCommentText] = useState('');
  const [giftSel, setGiftSel] = useState<number | null>(null);
  const [balance, setBalance] = useState(3200);
  const [sentGifts, setSentGifts] = useState(0);
  const [giftQty, setGiftQty] = useState(1);
  const [giftAnim, setGiftAnim] = useState<null | { icon: string; label: string; qty: number }>(null);
  const [giftToast, setGiftToast] = useState('');
  const giftAnimValue = useRef(new Animated.Value(0)).current;
  const [businessPage, setBusinessPage] = useState<null | 'earnings' | 'fanclub' | 'exclusives' | 'partnerships' | 'promotions' | 'redstar'>(null);
  const [showMoneyHistory, setShowMoneyHistory] = useState(false);
  const [joinedClubs, setJoinedClubs] = useState<Set<string>>(new Set());
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());
  const [selectedExclusive, setSelectedExclusive] = useState<any>(null);
  const [purchases, setPurchases] = useState<{ id: string; label: string; amount: number }[]>([]);
  const [ledger, setLedger] = useState<{ id: string; label: string; amount: number; detail: string }[]>([
    { id: 'l1', label: 'Diamond gift received', amount: 0.56, detail: 'Gross $1.00 · simulated app-store fee (30%) −$0.30 · after store $0.70 · RipGo 20% −$0.14 · creator 80% net $0.56' },
    { id: 'l2', label: 'Fan club memberships', amount: 27.944, detail: 'Gross $49.90 · simulated app-store fee (30%) −$14.97 · remaining $34.93 · RipGo 20% −$6.986 · creator 80% net $27.944' },
    { id: 'l3', label: 'Exclusive video sales', amount: 16.744, detail: 'Gross $29.90 · simulated app-store fee (30%) −$8.97 · remaining $20.93 · RipGo 20% −$4.186 · creator 80% net $16.744' },
  ]);
  const [breakdown, setBreakdown] = useState({ gifts: 486.20, fanClub: 392.40, exclusives: 218.75, partnerships: 150.48, promotions: 64.80 });
  const [pending, setPending] = useState(145.83);
  const [available, setAvailable] = useState(1102.00);
  const [payouts, setPayouts] = useState<{ id: string; label: string; amount: number }[]>([{ id: 'pay1', label: 'Simulated payout — no bank transfer', amount: 420.00 }]);
  const [ownClubPrice, setOwnClubPrice] = useState(4.99);
  const [ownClubPriceText, setOwnClubPriceText] = useState('4.99');
  const [ownClubMembers, setOwnClubMembers] = useState(86);
  const [ownClubPerks, setOwnClubPerks] = useState({ exclusive: true, bts: true, updates: true, chat: false });
  const [ownExclusives, setOwnExclusives] = useState([{ id: 'own1', title: 'Behind the scenes: my next reel', price: 2.99, sales: 41 }]);
  const [newExclusiveTitle, setNewExclusiveTitle] = useState('');
  const [newExclusivePrice, setNewExclusivePrice] = useState(2.99);
  const [partnershipStatus, setPartnershipStatus] = useState<Record<string, string>>({ p1: 'Offer', p2: 'Offer', p3: 'Offer' });
  const [products, setProducts] = useState<PromotionProduct[]>(SAMPLE_PRODUCTS);
  const [reelPromotions, setReelPromotions] = useState(SAMPLE_REEL_PROMOTIONS);
  const [hiddenProducts, setHiddenProducts] = useState<Set<string>>(new Set());
  const [selectedProduct, setSelectedProduct] = useState<PromotionProduct | null>(null);
  const [promoName, setPromoName] = useState('');
  const [promoDescription, setPromoDescription] = useState('');
  const [promoLink, setPromoLink] = useState('https://example.com/my-product');
  const [promoCollection, setPromoCollection] = useState('My Products');
  const [promoDisclosure, setPromoDisclosure] = useState<DisclosureKind>('own-product');
  const [promoReelId, setPromoReelId] = useState('');
  const [promoPicture, setPromoPicture] = useState<string>(PRODUCT_PICTURE_CHOICES[0].image);
  const [redStar, setRedStar] = useState(false);
  // Simulated backend: owns account Red Star state and gift earnings balances.
  // Every gift transaction is processed here and rejected before any charge or
  // credit if the recipient has no active Red Star (see giftBackend.ts).
  const giftBackend = useRef(new SimulatedGiftBackend(
    CREATORS.map(c => ({ handle: c.handle, redStarActive: c.redStar, giftEarningsBalance: 0 })),
  )).current;
  const [creatorGiftBalances, setCreatorGiftBalances] = useState<Record<string, number>>({});
  const [redStarChecks, setRedStarChecks] = useState({ security: false, impersonation: false, understand: false });
  const [query, setQuery] = useState('');
  const [exploreChip, setExploreChip] = useState('Trending');
  const [createKind, setCreateKind] = useState<Kind | null>(null);
  const [createTitle, setCreateTitle] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [accountName, setAccountName] = useState('RipGo Creator');
  const [accountHandle, setAccountHandle] = useState('@you');
  const [accountBio, setAccountBio] = useState('AI and Real reels, clearly labeled. Ad-free, always.');
  const [settingsPage, setSettingsPage] = useState<null | 'main' | 'account' | 'edit' | 'privacy' | 'notifications' | 'recommendations' | 'help' | 'delete'>(null);
  const [draftName, setDraftName] = useState(''); const [draftHandle, setDraftHandle] = useState('');
  const [draftBio, setDraftBio] = useState(''); const [draftEmail, setDraftEmail] = useState('');
  const [privateAccount, setPrivateAccount] = useState(false);
  const [twoFactor, setTwoFactor] = useState(false);
  const [showActivity, setShowActivity] = useState(true);
  const [discoverable, setDiscoverable] = useState(true);
  const [commentAudience, setCommentAudience] = useState('Everyone');
  const [messageAudience, setMessageAudience] = useState('Followers');
  const [notifs, setNotifs] = useState({ likes: true, comments: true, follows: true, gifts: true, activity: true, paused: false });
  const [supportText, setSupportText] = useState(''); const [deleteText, setDeleteText] = useState('');
  const [pin, setPin] = useState('');
  const [kidsExitOpen, setKidsExitOpen] = useState(false);
  const [kidsExitPin, setKidsExitPin] = useState('');
  const [kidsExitError, setKidsExitError] = useState('');
  const [kidsGateError, setKidsGateError] = useState('');
  const [learn, setLearn] = useState(true);
  const [lessAI, setLessAI] = useState(false);
  const [lessReal, setLessReal] = useState(false);
  const [kidsLimit, setKidsLimit] = useState(true);
  const kidsBackend = useRef(seedKidsBackend()).current;
  const [kidsVersion, setKidsVersion] = useState(0);
  const bumpKids = () => setKidsVersion(v => v + 1);
  const [parentControls, setParentControls] = useState<ParentControls>(() => ({
    approvedCollectionIds: SAMPLE.filter(r => r.kidSafe).map(r => r.id), removedIds: [], restrictedCategories: [],
  }));
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [safetyUnlocked, setSafetyUnlocked] = useState(false);
  const [safetyPin, setSafetyPin] = useState('');
  const [safetyError, setSafetyError] = useState('');
  const [safetyMessage, setSafetyMessage] = useState('');
  const [activity, setActivity] = useState([
    { id: 'n1', icon: 'heart', text: '@CrimsonFrames liked your comment', when: '12m', read: false },
    { id: 'n2', icon: 'gift', text: '@clipfan sent you a Star gift (simulated)', when: '1h', read: false },
    { id: 'n3', icon: 'plus', text: '@CoastlineCam started following you', when: '3h', read: false },
    { id: 'n4', icon: 'comment', text: '@PixelPony replied: “Love this!”', when: 'Yesterday', read: true },
    { id: 'n5', icon: 'star', text: 'Your reel passed 10K views', when: 'Yesterday', read: true },
  ]);
  const unread = activity.filter(a => !a.read).length;
  // ---- Sounds & Music + Emoji/Stickers/Reactions (prototype) ----
  const [sounds, setSounds] = useState<RipGoSound[]>(DEMO_SOUNDS);
  const [soundsOpen, setSoundsOpen] = useState(false);
  const [soundPickMode, setSoundPickMode] = useState(false);
  const [soundPageId, setSoundPageId] = useState<string | null>(null);
  const [soundQuery, setSoundQuery] = useState('');
  const [soundCategory, setSoundCategory] = useState<SoundCategory | 'All'>('All');
  const [soundGenre, setSoundGenre] = useState('All');
  const [soundMood, setSoundMood] = useState('All');
  const [attachment, setAttachment] = useState<SoundAttachment | null>(null);
  const [playingSoundId, setPlayingSoundId] = useState<string | null>(null);
  const [recordTitle, setRecordTitle] = useState('');
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [recordedSecs, setRecordedSecs] = useState(0);
  const [musicTitle, setMusicTitle] = useState('');
  const [musicGenre, setMusicGenre] = useState('Independent');
  const [musicRights, setMusicRights] = useState(false);
  const [submittedMusic, setSubmittedMusic] = useState<RipGoSound[]>([]);
  const [reactionState, setReactionState] = useState<ReactionState>({});
  const [emojiTarget, setEmojiTarget] = useState<'comment' | 'message' | 'caption'>('comment');
  const [emojiCategory, setEmojiCategory] = useState('Faces');
  const [stickerTarget, setStickerTarget] = useState<'comment' | 'message'>('comment');
  const [stickerPackName, setStickerPackName] = useState('RipGo Faces');
  const [messages, setMessages] = useState<Record<string, { from: string; text: string; sticker?: StickerMessage }[]>>({});
  const [messageText, setMessageText] = useState('');
  const [messageWith, setMessageWith] = useState('');
  const [newPackName, setNewPackName] = useState('');
  const [newPackRights, setNewPackRights] = useState(false);
  const [submittedPacks, setSubmittedPacks] = useState<string[]>([]);
  const audioPlayer = useAudioPlayer(null);
  const audioStatus = useAudioPlayerStatus(audioPlayer);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const previewStopTimer = useRef<any>(null);
  const soundOf = (id?: string) => sounds.find(x => x.id === id);
  const stopPreview = () => { try { audioPlayer.pause(); } catch {} setPlayingSoundId(null); if (previewStopTimer.current) clearTimeout(previewStopTimer.current); };
  const playPreview = (sound: RipGoSound, att?: SoundAttachment | null) => {
    if (playingSoundId === sound.id && audioStatus.playing) { stopPreview(); return; }
    const source: any = sound.uri ? { uri: sound.uri } : SOUND_ASSETS[sound.assetKey || ''];
    if (!source) { Alert.alert('Preview unavailable', 'This submitted sound has no audio file in the prototype yet.'); return; }
    try {
      audioPlayer.replace(source);
      audioPlayer.volume = att ? att.addedVolume : 1;
      audioPlayer.loop = false;
      const startAt = att ? att.trimStartSec : 0;
      audioPlayer.seekTo(startAt).catch(() => {});
      audioPlayer.play();
      setPlayingSoundId(sound.id);
      if (previewStopTimer.current) clearTimeout(previewStopTimer.current);
      const span = att ? Math.max(0.5, att.trimEndSec - att.trimStartSec) : sound.durationSec;
      previewStopTimer.current = setTimeout(() => stopPreview(), span * 1000 + 250);
    } catch { Alert.alert('Preview could not play', 'Audio preview failed on this device. Nothing was uploaded or changed.'); }
  };
  const startRecording = async () => {
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) { Alert.alert('Microphone permission needed', 'RipGo needs microphone permission to record your original sound. Nothing was recorded.'); return; }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch { Alert.alert('Recording could not start', 'The microphone could not start on this device.'); }
  };
  const stopRecording = async () => {
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (recorder.uri) { setRecordedUri(recorder.uri); setRecordedSecs(Math.max(0.5, (recorderState.durationMillis || 3000) / 1000)); }
    } catch { Alert.alert('Recording could not stop cleanly', 'Please try recording again.'); }
  };
  const saveOriginalSound = () => {
    if (!recordedUri) return;
    const sound = createOriginalSound({ title: recordTitle, creator: accountHandle, uri: recordedUri, durationSec: recordedSecs });
    setSounds(prev => [sound, ...prev]);
    setAttachment(makeAttachment(sound));
    setRecordedUri(null); setRecordTitle('');
    Alert.alert('Original sound saved on this phone', `“${sound.title}” is attached to your next demo reel. It stays on this device in the prototype — nothing was uploaded. For Kids Mode it starts as Pending Review: unreviewed audio never enters Kids Mode.`);
  };
  const pickSound = (sound: RipGoSound) => {
    if (!canUseSound(sound, kids)) { Alert.alert('Sound unavailable', 'This sound is pending rights review, reported, or not approved for Kids Mode.'); return; }
    setAttachment(makeAttachment(sound));
    setSoundsOpen(false); setSoundPageId(null); setTab('Create');
  };
  const sendSticker = (sticker: RipGoSticker) => {
    const msg = stickerMessage(sticker);
    if (stickerTarget === 'comment' && sheetReel) {
      setComments(prev => ({ ...prev, [sheetReel.id]: [{ author: '@you', text: '', sticker: msg }, ...(prev[sheetReel.id] || [])] }));
      setSheet('comments');
    } else if (messageWith) {
      setMessages(prev => ({ ...prev, [messageWith]: [...(prev[messageWith] || []), { from: '@you', text: '', sticker: msg }] }));
      setSheet('messages');
    }
  };

  const visible = useMemo(() => reels.filter(r => !blocked.has(r.creator)), [reels, blocked]);
  const feedList = useMemo(() => {
    // Kids Mode: only backend-approved videos that also pass parent controls.
    // The client kidSafe flag is never trusted (see kidsSafety.ts).
    if (kids) return kidsBackend.kidsFeed(visible, parentControls);
    return feed === 'AI Reels' ? visible.filter(r => r.kind === 'AI')
      : feed === 'Real Reels' ? visible.filter(r => r.kind === 'Real')
      : visible.filter(r => following.has(r.creator));
  }, [visible, feed, following, kids, parentControls, kidsVersion]);

  const lastKidsView = useRef('');
  React.useEffect(() => {
    if (!kids) return;
    const current = feedList[Math.min(active, feedList.length - 1)];
    if (current && lastKidsView.current !== current.id) { lastKidsView.current = current.id; kidsBackend.recordViewing(current.id); }
  }, [kids, active, feedList]);
  const toggleSet = (set: Set<string>, setFn: any, key: string) => { const n = new Set(set); n.has(key) ? n.delete(key) : n.add(key); setFn(n); };
  const openSheet = (name: any, reel?: Reel) => { if (kids) return; if (reel) setSheetReel(reel); setSheet(name); };
  const switchFeed = (f: typeof feed) => { positions.current[feed] = active; setFeed(f); setActive(positions.current[f] || 0); };
  // No blocking browser alert on the way into the app: on iPhone Safari a
  // window.alert() fired in the same tap that mounts the video feed can leave
  // a blank white page after dismissal. Entry confirmations use an in-app
  // notice banner instead, which also keeps the simulated sign-ins labeled.
  const enterApp = (asKids = false, message = '') => { setKids(asKids); setScreen('app'); setTabState('Home'); setActive(0); if (asKids) { setSheet(null); setSettingsPage(null); setBusinessPage(null); setProfileOf(null); setKidsExitOpen(false); setSafetyOpen(false); setSafetyUnlocked(false); setSafetyPin(''); setSelectedProduct(null); setSoundsOpen(false); setSoundPageId(null); stopPreview(); } if (message) setNotice(message); };
  const openSettings = (page: NonNullable<typeof settingsPage> = 'main') => {
    if (!canOpenSurface(kids, 'settings')) return;
    setDraftName(accountName); setDraftHandle(accountHandle.replace('@', '')); setDraftBio(accountBio); setDraftEmail(email);
    setDeleteText(''); setSettingsPage(page);
  };
  const saveProfile = () => {
    const clean = draftHandle.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9_.]/g, '');
    if (!draftName.trim() || !clean) { Alert.alert('Name and username required', 'Both fields need something in them before saving.'); return; }
    const next = '@' + clean;
    if (next !== accountHandle) {
      setReels(rs => rs.map(r => r.creator === accountHandle || r.creator === '@you' ? { ...r, creator: next } : r));
      const swap = (set: Set<string>) => { const n = new Set(set); if (n.delete(accountHandle) || n.delete('@you')) n.add(next); return n; };
      setFollowing(swap(following)); setBlocked(swap(blocked));
    }
    setAccountName(draftName.trim()); setAccountHandle(next); setAccountBio(draftBio.trim()); setEmail(draftEmail.trim());
    setSettingsPage('main'); Alert.alert('Saved', 'Your profile and account details are updated in this prototype.');
  };
  const doLogout = () => Alert.alert('Log out of RipGo?', 'You will return to the welcome screen. Your sample account stays on this prototype.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log Out', style: 'destructive', onPress: () => { setSettingsPage(null); setSheet(null); setKids(false); setProfileOf(null); setTab('Home'); setScreen('welcome'); } },
  ]);
  const totalEarnings = breakdown.gifts + breakdown.fanClub + breakdown.exclusives + breakdown.partnerships + breakdown.promotions;
  // Every simulated earning goes through this one path into the same Money Center
  // breakdown, pending balance and transaction history, using the one 80/20-after-fees formula.
  const addEarning = (source: 'gifts' | 'fanClub' | 'exclusives' | 'partnerships' | 'promotions', gross: number, label: string, channel: FeeChannel = 'store') => {
    const m = splitMath(gross, channel);
    setBreakdown(prev => ({ ...prev, [source]: prev[source] + m.creator }));
    setPending(prev => prev + m.creator);
    setLedger(prev => [{ id: 'l' + Date.now() + Math.random(), label, amount: m.creator, detail: splitDetail(gross, channel) }, ...prev]);
    return m;
  };
  // Red Star rule: an active Red Star is required to RECEIVE gifts only.
  // Fan clubs and paid exclusives do NOT require Red Star. Cancelling Red Star stops
  // future gift eligibility only — existing pending/available balances and history stay.
  const canReceiveGifts = redStar;
  // Recipient-side gate used by EVERY gift-send path: free creators CANNOT receive
  // paid gifts; only creators with an active $0.50/mo Red Star can. The signed-in
  // creator's eligibility follows their own Red Star state (cancelling blocks future
  // gifts immediately, balances already earned are never touched).
  const creatorCanReceiveGifts = (handle: string) =>
    (handle === accountHandle || handle === '@you') ? redStar : !!CREATORS.find(c => c.handle === handle)?.redStar;
  const addGiftEarning = (gross: number, label: string) => {
    // Simulated backend transaction: it re-checks the recipient's Red Star state
    // itself and rejects before crediting anything if Red Star is not active.
    giftBackend.setRedStarActive('@you', redStar);
    const result = giftBackend.processGiftTransaction({
      senderHandle: '@simulated-viewer', recipientHandle: '@you',
      giftName: label, quantity: 1, grossUsd: gross,
      coinCost: Math.round(gross * 100), senderCoinBalance: Number.MAX_SAFE_INTEGER,
    });
    if (!result.ok) return null;
    setCreatorGiftBalances(prev => ({ ...prev, '@you': result.recipientGiftEarningsBalance }));
    setBreakdown(prev => ({ ...prev, gifts: prev.gifts + result.creatorCredit }));
    setPending(prev => prev + result.creatorCredit);
    setLedger(prev => [{ id: 'l' + Date.now() + Math.random(), label, amount: result.creatorCredit, detail: giftDetail(gross) }, ...prev]);
    return giftMath(gross);
  };
  const recordPurchase = (label: string, amount: number) => setPurchases(prev => [{ id: 'buy' + Date.now() + Math.random(), label, amount }, ...prev]);
  const triggerGiftAnimation = (icon: string, label: string, qty: number, toast: string) => {
    setGiftAnim({ icon, label, qty }); setGiftToast(toast); giftAnimValue.setValue(0);
    Animated.timing(giftAnimValue, { toValue: 1, duration: 1900, useNativeDriver: true }).start(() => { setGiftAnim(null); setGiftToast(''); });
  };
  const joinClub = (handle: string) => {
    const club = clubOf(handle);
    if (joinedClubs.has(handle)) { toggleSet(joinedClubs, setJoinedClubs, handle); Alert.alert('Fan club cancelled (simulated)', `You left ${handle}'s fan club. No real subscription existed.`); return; }
    const n = new Set(joinedClubs); n.add(handle); setJoinedClubs(n);
    recordPurchase(`${handle} Fan Club — monthly`, club.price);
    setActivity(prev => [{ id: 'n' + Date.now(), icon: 'star', text: `You joined ${handle}'s Fan Club (simulated ${money(club.price)}/mo)`, when: 'now', read: false }, ...prev]);
    Alert.alert('Welcome to the Fan Club 🎉 (simulated)', `${money(club.price)}/month simulated membership for ${handle}. Member-only content is now unlocked below. Creator earnings use the one split: ${splitDetail(club.price, 'store')}. No real money moved, and membership never buys algorithmic priority.`);
  };
  const buyExclusive = (item: any) => {
    if (unlocked.has(item.id)) { Alert.alert('Now playing (sample)', `“${item.title}” by ${item.creator} — exclusive playback is simulated in the prototype.`); return; }
    const n = new Set(unlocked); n.add(item.id); setUnlocked(n);
    recordPurchase(`Exclusive: ${item.title}`, item.price);
    Alert.alert('Exclusive unlocked 🎬 (simulated)', `You bought access to “${item.title}” for ${money(item.price)} simulated and it is unlocked now. Creator earnings use the one split: ${splitDetail(item.price, 'store')}. Tap Watch anytime — it stays in your purchases.`);
  };
  const acceptPartnership = (offer: any) => {
    if (partnershipStatus[offer.id] !== 'Offer') return;
    setPartnershipStatus({ ...partnershipStatus, [offer.id]: 'Accepted' });
    const m = addEarning('partnerships', offer.amount, `Brand partnership: ${offer.brand}`, 'direct');
    Alert.alert('Partnership accepted (simulated)', `${offer.brand}: ${splitDetail(offer.amount, 'direct')}. Your ${moneyExact(m.creator)} is pending in the Money Center. The post must be clearly labeled “Paid partnership with ${offer.brand}” and is never inserted into the regular feed as an ad.`);
  };
  const declinePartnership = (offer: any) => setPartnershipStatus(prev => ({ ...prev, [offer.id]: decideOffer((prev[offer.id] as any) || 'Offer', 'decline') }));
  const openProduct = (product: PromotionProduct) => { if (kids || !canOpenSurface(kids, 'promotions')) return; setSelectedProduct(product); setSheet('product'); };
  const openProductLink = (product: PromotionProduct) => {
    // Explicit tap only: rendering/scrolling/autoplay never opens a seller site.
    const action = productLinkAction(product, true);
    if (!action.open || !action.url) { Alert.alert('Product link blocked', action.reason || 'This simulated product link is not safe to open.'); return; }
    Alert.alert('Open seller website?', `${product.name}\n${action.url}\n\nThis is a simulated sample seller link. RipGo never redirects automatically — it opens only because you tapped.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open Website', onPress: () => { Linking.openURL(action.url!).catch(() => Alert.alert('Could not open seller website', 'The simulated seller link could not be opened on this device.')); } },
    ]);
  };
  const submitProductReport = (reason: string) => {
    if (!selectedProduct) return;
    const result = reportPromotion(hiddenProducts, selectedProduct.id, reason);
    if (!result.accepted) { Alert.alert('Report not accepted', 'Choose a promotion report reason.'); return; }
    setHiddenProducts(result.hiddenIds); setSheet(null); setSelectedProduct(null);
    Alert.alert('Promotion reported (simulated)', `Reason: ${reason}. This product is hidden from you now. Production moderation would review scams, misleading promotions and prohibited products; no real report was sent in the prototype.`);
  };
  const addOwnProduct = () => {
    const result = createProduct({ creator: accountHandle, name: promoName, description: promoDescription, image: promoPicture, link: promoLink, collection: promoCollection, disclosure: promoDisclosure });
    if (!result.ok) { Alert.alert('Check product details', result.reason); return; }
    setProducts(prev => [result.product, ...prev]);
    const targetReel = promoReelId || undefined; // optional: attach only when the creator picks a video
    if (targetReel) setReelPromotions(prev => attachProductToReel(prev, targetReel, result.product.id));
    setPromoName(''); setPromoDescription('');
    Alert.alert('Product added to storefront (simulated)', `${result.product.name} is in “${result.product.collection}”${targetReel ? ' and attached as voluntary product info to your demo reel' : ''}. Disclosure: ${disclosureLabel(result.product.disclosure)}. It is not inserted into feeds as an ad, never interrupts playback, and does not buy reach.`);
  };
  const ownReelsForPromo = reels.filter(r => r.creator === accountHandle || r.creator === '@you');
  const removeOwnProduct = (product: PromotionProduct) => {
    const next = removeProduct(products, reelPromotions, product.id);
    setProducts(next.products); setReelPromotions(next.attachments);
    Alert.alert('Product removed (simulated)', `${product.name} was removed from your storefront and detached from any video.`);
  };
  const attachExistingProduct = (product: PromotionProduct) => {
    const target = ownReelsForPromo.find(r => r.id === promoReelId) || ownReelsForPromo[0];
    if (!target) { Alert.alert('No video yet', 'Add a demo reel first, then attach product information to it.'); return; }
    setReelPromotions(prev => attachProductToReel(prev, target.id, product.id));
    Alert.alert('Product attached (simulated)', `${product.name} now shows as voluntary product information on “${target.title}”. It never interrupts playback and viewers tap only if they want it.`);
  };
  const cashOut = () => {
    if (available <= 0) { Alert.alert('Nothing available yet', 'Simulated earnings become available after the pending period.'); return; }
    setPayouts(prev => [{ id: 'pay' + Date.now(), label: 'Simulated payout — no bank transfer', amount: available }, ...prev]);
    Alert.alert('Cash Out (simulated)', `${money(available)} simulated payout recorded in your payout history. No real money moved.`);
    setAvailable(0);
  };

  if (screen !== 'app') {
    return <View style={s.root}><StatusBar style="light" />
      <Thumb uri={U('photo-1493238792000-8113da705763')} seed="welcome" style={[StyleSheet.absoluteFill, { opacity: .32 }]} />
      <ScrollView contentContainerStyle={s.welcome}>
        <View style={s.logoMark}><Icon name="play" size={34} filled /></View>
        <Text style={s.logo}>RipGo</Text>
        <Text style={s.tagline}>AI Creators • Real Creators • Ad-Free</Text>
        <View style={s.heroCard}>
          <Thumb uri={U('photo-1500530855697-b586d89ba3ee')} seed="hero" style={s.heroImg} />
          <Text style={s.heroText}>Create • Watch • Share • Earn</Text>
          <Text style={s.heroSub}>AI Reels and Real Reels — always clearly separated.</Text>
        </View>
        {screen === 'welcome' && <>
          <Pressable style={s.primaryBtnWide} onPress={() => setScreen('signup')} accessibilityLabel="Create Account"><Text style={s.primaryBtnText}>Create Account</Text></Pressable>
          <Pressable style={s.darkBtn} onPress={() => enterApp(false, 'Signed in with Apple (simulated) — no real Apple account was used.')} accessibilityLabel="Continue with Apple (simulated)"><Text style={s.darkBtnText}>Continue with Apple</Text></Pressable>
          <Pressable style={s.darkBtn} onPress={() => enterApp(false, 'Signed in with Google (simulated) — no real Google account was used.')} accessibilityLabel="Continue with Google (simulated)"><Text style={s.darkBtnText}>Continue with Google</Text></Pressable>
          <Pressable style={s.kidsBtn} onPress={() => setScreen('kidsGate')}><Text style={s.kidsBtnText}>Kids Mode — parent approval required</Text></Pressable>
          <Text style={s.fine}>Prototype with sample content. Apple and Google sign-in are simulated — no real account is used. No real payments. No ads, ever.</Text>
        </>}
        {screen === 'signup' && <View style={s.formCard}>
          <Text style={s.formTitle}>Create your RipGo account</Text>
          <Text style={s.rowSub}>No forced interest picks — RipGo learns from what you watch, and you stay in control.</Text>
          <TextInput style={s.input} placeholder="Username" placeholderTextColor={MUTED} value={username} onChangeText={setUsername} autoCapitalize="none" />
          <TextInput style={s.input} placeholder="Email" placeholderTextColor={MUTED} keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
          <TextInput style={s.input} placeholder="Password" placeholderTextColor={MUTED} secureTextEntry />
          <Pressable style={s.primaryBtn} accessibilityLabel="Create Account" onPress={() => { const clean = username.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9_.]/g, ''); const handle = clean ? '@' + clean : '@you'; if (clean) setAccountHandle(handle); enterApp(false, `Welcome to RipGo 🎉 Sample account ${handle} created in the prototype. Nothing was sent anywhere.`); }}>
            <Text style={s.primaryBtnText}>Create Account</Text></Pressable>
          <Pressable onPress={() => setScreen('welcome')} accessibilityLabel="Back" hitSlop={12}><Text style={s.link}>← Back</Text></Pressable>
        </View>}
        {screen === 'kidsGate' && <View style={s.formCard}>
          <Text style={s.formTitle}>RipGo Kids</Text>
          <Text style={s.rowSub}>A protected space: parent-approved, kid-safe reels only, no gifts, no comments, no messages, no ads. A parent enters the PIN to start and to exit.</Text>
          <Text style={s.rowSub}>Prototype only: the PIN is hardcoded as 1234 for review. Production must use secure parent authentication, not a hardcoded PIN.</Text>
          <TextInput style={s.input} placeholder="Parent PIN" placeholderTextColor={MUTED} keyboardType="number-pad" secureTextEntry value={pin} onChangeText={t => { setPin(t); setKidsGateError(''); }} maxLength={4} accessibilityLabel="Parent PIN" />
          {!!kidsGateError && <Text style={[s.rowSub, { color: RED, marginTop: 10 }]}>{kidsGateError}</Text>}
          <Pressable style={s.primaryBtn} accessibilityLabel="Parent approve and start Kids Mode" onPress={() => { const attempt = attemptKidsPin(pin); setPin(attempt.nextPin); if (attempt.ok) { setKidsGateError(''); enterApp(true); } else setKidsGateError(attempt.error); }}>
            <Text style={s.primaryBtnText}>Parent Approve & Start Kids Mode</Text></Pressable>
          <Pressable onPress={() => { setPin(''); setKidsGateError(''); setScreen('welcome'); }} accessibilityLabel="Back" hitSlop={12}><Text style={s.link}>← Back</Text></Pressable>
        </View>}
      </ScrollView></View>;
  }

  const isOwnProfile = !profileOf || profileOf === accountHandle || profileOf === '@you';
  const profileHandle = isOwnProfile ? accountHandle : profileOf!;
  const ownReels = visible.filter(r => r.creator === accountHandle || r.creator === '@you');
  const pc: Creator = isOwnProfile
    ? { ...creatorOf('@you'), handle: accountHandle, name: accountName, bio: accountBio, videos: ownReels.length, following: following.size }
    : creatorOf(profileHandle);
  const profileReels = (kids ? kidsBackend.kidsFeed(visible, parentControls) : profileTab === 'Liked' ? visible.filter(r => liked.has(r.id))
    : profileTab === 'Collections' ? visible.filter(r => saved.has(r.id))
    : isOwnProfile ? ownReels : visible.filter(r => r.creator === profileHandle));

  return <View style={s.root}><StatusBar style="light" />
    <View style={s.header}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Text style={s.headerLogo}>RipGo</Text>{redStar && <View style={s.redStarBadge}><Icon name="star" size={13} filled /></View>}</View>
      <View style={s.headerPill}><Text style={s.headerPillText}>{kids ? 'KIDS · PROTECTED' : 'SAMPLE · AD-FREE'}</Text></View>
      {kids
        ? <Pressable onPress={() => { setKidsExitPin(''); setKidsExitError(''); setKidsExitOpen(true); }} accessibilityLabel="Parent Exit, PIN required" hitSlop={10}><Text style={[s.link, { marginTop: 0 }]}>Parent Exit</Text></Pressable>
        : <Pressable onPress={() => openSettings('main')} accessibilityLabel="Open Settings and Account" hitSlop={8} style={s.headerIconBtn}><Icon name="sliders" size={22} /></Pressable>}
    </View>

    {!!notice && <Pressable onPress={() => setNotice('')} style={s.noticeBar} accessibilityLabel="Dismiss notice"><Text style={s.noticeText}>{notice}</Text></Pressable>}

    {effectiveTab === 'Home' && <View style={{ flex: 1 }} onLayout={e => { const h = e.nativeEvent.layout.height; if (h > 200) setFeedH(h); }}>
      {kids
        ? <View style={s.feedTabs}><Text style={[s.feedTabText, { color: '#fff' }]}>Kid-safe videos only</Text></View>
        : <View style={s.feedTabs}>
        {(['Following', 'AI Reels', 'Real Reels'] as const).map(f =>
          <Pressable key={f} onPress={() => switchFeed(f)} style={[s.feedTab, feed === f && s.feedTabOn]} accessibilityState={{ selected: feed === f }}>
            <Text style={[s.feedTabText, feed === f && { color: '#fff' }]}>{f}</Text></Pressable>)}
      </View>}
      {feedList.length === 0
        ? <View style={s.empty}><Text style={s.emptyTitle}>{feed === 'Following' ? 'You are not following anyone yet' : 'No reels here yet'}</Text>
            <Text style={s.rowSub}>{kids ? 'Only parent-approved kid-safe reels appear in Kids Mode.' : 'Nothing is substituted from the other feed — AI and Real stay separate.'}</Text>
            {!kids && <Pressable style={s.primaryBtn} onPress={() => switchFeed('AI Reels')}><Text style={s.primaryBtnText}>Watch AI Reels</Text></Pressable>}</View>
        : <FlatList key={feed + (kids ? '-kids' : '')} data={feedList} keyExtractor={r => r.id} pagingEnabled showsVerticalScrollIndicator={false} decelerationRate="fast" snapToInterval={feedH} snapToAlignment="start" disableIntervalMomentum windowSize={3} initialNumToRender={2} maxToRenderPerBatch={2}
            initialScrollIndex={Math.min(positions.current[feed] || 0, feedList.length - 1)}
            getItemLayout={(_, i) => ({ length: feedH, offset: feedH * i, index: i })}
            onViewableItemsChanged={onFeedViewableItemsChanged}
            viewabilityConfig={FEED_VIEWABILITY_CONFIG}
            onMomentumScrollEnd={e => { const i = Math.max(0, Math.min(feedList.length - 1, Math.round(e.nativeEvent.contentOffset.y / feedH))); setActive(i); positions.current[feed] = i; }}
            renderItem={({ item, index }) => <ReelCard reel={item} active={index === active} height={feedH} kids={kids}
              sound={soundOf(item.soundId)} reaction={reactionsFor(reactionState, item.id)} promotion={promotionForReel(reelPromotions, products, item.id, hiddenProducts, kids)} onPromotion={() => { const product = promotionForReel(reelPromotions, products, item.id, hiddenProducts, kids); if (product) openProduct(product); }}
              onSound={() => { if (!kids && item.soundId) setSoundPageId(item.soundId); }}
              onReact={() => openSheet('reactions', item)}
              liked={liked.has(item.id)} saved={saved.has(item.id)} following={following.has(item.creator)} redStar={redStar} giftEligible={creatorCanReceiveGifts(item.creator)}
              onLike={() => toggleSet(liked, setLiked, item.id)}
              onComment={() => openSheet('comments', item)} onGift={() => { setGiftSel(null); setGiftQty(1); openSheet('gift', item); }}
              onShare={() => openSheet('share', item)} onSave={() => openSheet('save', item)}
              onCreator={() => { if (kids) return; setProfileOf(item.creator); setProfileTab('Videos'); setTab('Profile'); }}
              onFollow={() => toggleSet(following, setFollowing, item.creator)} />} />}
    </View>}

    {effectiveTab === 'Explore' && <ScrollView contentContainerStyle={s.page}>
      <Text style={s.pageTitle}>Explore</Text>
      <Text style={s.pageSub}>Sample creators and demo videos only. Counts are sample data, not real engagement.</Text>
      <TextInput style={s.input} placeholder="Search creators, places, or tags" placeholderTextColor={MUTED} value={query} onChangeText={setQuery} />
      <View style={s.chipRow}>{['Trending', 'AI', 'Real', 'Creators'].map(ch =>
        <Pressable key={ch} onPress={() => setExploreChip(ch)} style={[s.chip, exploreChip === ch && s.chipOn]}><Text style={s.chipText}>{ch}</Text></Pressable>)}</View>
      <View style={s.tileGrid}>
        {visible.filter(r => (exploreChip === 'AI' ? r.kind === 'AI' : exploreChip === 'Real' ? r.kind === 'Real' : true)
          && (!kids || kidsBackend.kidsFeed([r], parentControls).length > 0)
          && (r.title + r.creator + r.tags).toLowerCase().includes(query.toLowerCase())).map(r =>
          <Pressable key={r.id} style={s.tile} onPress={() => { switchFeed(r.kind === 'AI' ? 'AI Reels' : 'Real Reels'); setTab('Home'); }} accessibilityLabel={r.title}>
            <Thumb uri={thumbOf(r.poster)} seed={r.id} style={s.tileImg} />
            <View style={[s.tileBadge, r.kind === 'Real' && s.tileBadgeReal]}><Text style={[s.tileBadgeText, r.kind === 'Real' && { color: '#000' }]}>{r.kind === 'AI' ? 'AI' : 'REAL'}</Text></View>
            <View style={s.tileMeta}><Icon name="play" size={12} filled /><Text style={s.tileMetaText}>{fmt(r.likes)}</Text></View>
          </Pressable>)}
      </View>
      <View style={s.fairCard}>
        <Icon name="star" size={24} color={RED} />
        <View style={{ flex: 1 }}><Text style={s.rowTitle}>Fair creator discovery</Text>
        <Text style={s.rowSub}>New and smaller creators get real discovery slots. Paying for a Red Star, a fan club, or anything else never buys algorithmic priority or extra views. RipGo stays completely ad-free.</Text></View>
      </View>
      <Text style={s.section}>🎵 RipGo Sounds</Text>
      <Text style={s.rowSub}>Original demo audio only — no commercial songs. Trending is by uses; nobody can buy placement.</Text>
      {trendingSounds(sounds, 3).map(snd =>
        <Pressable key={snd.id} style={s.creatorRow} onPress={() => setSoundPageId(snd.id)} accessibilityLabel={`Open sound page for ${snd.title}`}>
          <View style={s.notifIcon}><Icon name="music" size={20} color={RED} /></View>
          <View style={{ flex: 1 }}><Text style={s.rowTitle}>{snd.title}</Text>
            <Text style={s.rowSub}>{snd.creator} · {snd.genre} · {snd.mood} · {fmt(snd.uses)} sample uses · demo audio</Text></View>
          <Pressable style={s.followPill} onPress={() => playPreview(snd)} accessibilityLabel={`${playingSoundId === snd.id ? 'Stop' : 'Preview'} ${snd.title}`}>
            <Text style={s.followPillText}>{playingSoundId === snd.id ? '■ Stop' : '▶ Play'}</Text></Pressable>
        </Pressable>)}
      <Pressable style={s.ghostBtn} onPress={() => { setSoundPickMode(false); setSoundsOpen(true); }} accessibilityLabel="Open RipGo Sound Library">
        <Text style={s.ghostBtnText}>Open Sound Library — search, genres, moods</Text></Pressable>
      <Text style={s.section}>{kids ? 'Sample creators are hidden in Kids Mode' : 'Sample creators to discover'}</Text>
      {CREATORS.filter(c => !kids && c.handle !== '@you' && (c.handle + c.name + c.kind).toLowerCase().includes(query.toLowerCase())).map(c =>
        <Pressable key={c.handle} style={s.creatorRow} onPress={() => { setProfileOf(c.handle); setProfileTab('Videos'); setTab('Profile'); }}>
          <Thumb uri={thumbOf(c.avatar)} seed={c.handle} style={s.avatarMd} />
          <View style={{ flex: 1 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={s.rowTitle}>{c.handle}</Text>{c.verified === true && <View style={s.verified} accessibilityLabel="Verified creator"><Icon name="check" size={11} /></View>}</View>
            <Text style={s.rowSub}>Sample creator · {c.kind} · {c.followers} sample followers</Text></View>
          {!kids && <Pressable style={[s.followPill, following.has(c.handle) && s.followingPill]} onPress={() => toggleSet(following, setFollowing, c.handle)}>
            <Text style={s.followPillText}>{following.has(c.handle) ? '✓ Following' : '+ Follow'}</Text></Pressable>}
        </Pressable>)}
    </ScrollView>}

    {effectiveTab === 'Create' && <ScrollView contentContainerStyle={s.page}>
      <Text style={s.pageTitle}>Create</Text>
      <Text style={s.pageSub}>Demo only: nothing is uploaded or recorded in this prototype. Preview how labeling works — every reel is labeled, so AI and Real never mix.</Text>
      <Pressable style={s.createCard} onPress={() => Alert.alert('Upload is demo-only', 'No file picker opens and nothing uploads in this prototype. In production you would pick a video you made; RipGo has no built-in AI video generator.')} accessibilityLabel="Upload video demo only, does not upload">
        <View style={s.createIcon}><Icon name="upload" size={26} color={RED} /></View>
        <View style={{ flex: 1 }}><Text style={s.createTitle}>Upload Video (Demo)</Text>
        <Text style={s.rowSub}>Does not upload anything in this prototype</Text></View>
        <Text style={s.chevron}>›</Text></Pressable>
      <Pressable style={s.createCard} onPress={() => Alert.alert('Recording is demo-only', 'The camera does not open and nothing is recorded in this prototype.')} accessibilityLabel="Record video demo only, does not record">
        <View style={s.createIcon}><Icon name="video" size={26} color={RED} /></View>
        <View style={{ flex: 1 }}><Text style={s.createTitle}>Record Video (Demo)</Text>
        <Text style={s.rowSub}>Does not open the camera or record in this prototype</Text></View>
        <Text style={s.chevron}>›</Text></Pressable>
      <Text style={s.section}>🎵 Add Sound</Text>
      <Text style={s.pageSub}>Original demo audio and your own recordings only — no commercial songs without licensing. Preview, trim and set volumes before adding your demo reel.</Text>
      <Pressable style={s.createCard} onPress={() => { setSoundPickMode(true); setSoundsOpen(true); }} accessibilityLabel="Add Sound from RipGo Sound Library">
        <View style={s.createIcon}><Icon name="music" size={26} color={RED} /></View>
        <View style={{ flex: 1 }}><Text style={s.createTitle}>{attachment ? soundOf(attachment.soundId)?.title || 'Sound selected' : 'Add Sound'}</Text>
        <Text style={s.rowSub}>{attachment ? `${soundOf(attachment.soundId)?.creator} · trimmed ${attachment.trimStartSec.toFixed(1)}s–${attachment.trimEndSec.toFixed(1)}s` : 'Search trending, genres, moods, beats, voices and effects'}</Text></View>
        <Text style={s.chevron}>›</Text></Pressable>
      {attachment && soundOf(attachment.soundId) && (() => { const snd = soundOf(attachment.soundId)!; return <View style={s.soundEditCard}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable style={s.followPill} onPress={() => playPreview(snd, attachment)} accessibilityLabel={`${playingSoundId === snd.id ? 'Stop' : 'Preview'} trimmed sound`}>
            <Text style={s.followPillText}>{playingSoundId === snd.id ? '■ Stop' : '▶ Preview trim'}</Text></Pressable>
          <Text style={[s.rowSub, { flex: 1 }]}>{snd.title} · {snd.creator}{snd.demo ? ' · demo audio' : ' · your original'}</Text>
          <Pressable onPress={() => { stopPreview(); setAttachment(null); }} accessibilityLabel="Remove sound"><Text style={[s.link, { marginTop: 0 }]}>Remove</Text></Pressable>
        </View>
        {([['Trim start', attachment.trimStartSec, (v: number) => { const t = clampTrim(v, attachment.trimEndSec, snd.durationSec); setAttachment({ ...attachment, trimStartSec: t.start, trimEndSec: t.end }); }],
           ['Trim end', attachment.trimEndSec, (v: number) => { const t = clampTrim(attachment.trimStartSec, v, snd.durationSec); setAttachment({ ...attachment, trimStartSec: t.start, trimEndSec: t.end }); }]] as [string, number, (v: number) => void][]).map(([label, val, set]) =>
          <View key={label} style={s.stepperRow}><Text style={[s.rowTitle, { flex: 1 }]}>{label}</Text>
            <Pressable style={s.stepBtn} onPress={() => set(val - 0.5)} accessibilityLabel={`${label} earlier`}><Text style={s.stepBtnText}>−</Text></Pressable>
            <Text style={s.stepVal}>{val.toFixed(1)}s</Text>
            <Pressable style={s.stepBtn} onPress={() => set(val + 0.5)} accessibilityLabel={`${label} later`}><Text style={s.stepBtnText}>+</Text></Pressable></View>)}
        {([['Original video volume', attachment.originalVolume, (v: number) => setAttachment({ ...attachment, originalVolume: clampVolume(v) })],
           ['Added sound volume', attachment.addedVolume, (v: number) => setAttachment({ ...attachment, addedVolume: clampVolume(v) })]] as [string, number, (v: number) => void][]).map(([label, val, set]) =>
          <View key={label} style={s.stepperRow}><Text style={[s.rowTitle, { flex: 1 }]}>{label}</Text>
            <Pressable style={s.stepBtn} onPress={() => set(val - 0.1)} accessibilityLabel={`${label} down`}><Text style={s.stepBtnText}>−</Text></Pressable>
            <Text style={s.stepVal}>{Math.round(val * 100)}%</Text>
            <Pressable style={s.stepBtn} onPress={() => set(val + 0.1)} accessibilityLabel={`${label} up`}><Text style={s.stepBtnText}>+</Text></Pressable></View>)}
        <View style={s.volumeBar}><View style={[s.volumeFill, { width: `${Math.round(attachment.addedVolume * 100)}%` }]} /></View>
      </View>; })()}
      <Text style={s.section}>🎙️ Record an Original Sound</Text>
      <Text style={s.pageSub}>Real microphone recording on this phone. It stays on this device in the prototype — nothing uploads. Unreviewed audio never enters Kids Mode.</Text>
      <TextInput style={s.input} placeholder="Original sound title (e.g. My porch riff)" placeholderTextColor={MUTED} value={recordTitle} onChangeText={setRecordTitle} maxLength={60} />
      {recorderState.isRecording
        ? <Pressable style={[s.primaryBtn, { backgroundColor: '#7f1d1d' }]} onPress={stopRecording} accessibilityLabel="Stop recording original sound">
            <Text style={s.primaryBtnText}>■ Stop Recording · {Math.round((recorderState.durationMillis || 0) / 1000)}s</Text></Pressable>
        : <Pressable style={s.ghostBtn} onPress={startRecording} accessibilityLabel="Record original sound with microphone">
            <Text style={s.ghostBtnText}>🎙️ Record Original Sound</Text></Pressable>}
      {!!recordedUri && <View style={s.soundEditCard}>
        <Text style={s.rowTitle}>Recording ready · {recordedSecs.toFixed(1)}s</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <Pressable style={[s.followPill, { paddingHorizontal: 18, paddingVertical: 11 }]} onPress={() => playPreview({ id: 'recorded-preview', title: recordTitle || 'My Original Sound', creator: accountHandle, category: 'Voices', genre: 'Original', mood: 'Personal', durationSec: recordedSecs, uses: 0, rights: 'original_creator', kidsStatus: 'pending', uri: recordedUri, demo: false })}
            accessibilityLabel="Preview my recording"><Text style={s.followPillText}>{playingSoundId === 'recorded-preview' ? '■ Stop' : '▶ Preview'}</Text></Pressable>
          <Pressable style={[s.primaryBtn, { flex: 1, marginTop: 0 }]} onPress={saveOriginalSound} accessibilityLabel="Save original sound and attach to reel">
            <Text style={s.primaryBtnText}>Save & Attach Original Sound</Text></Pressable>
        </View></View>}
      <Text style={s.section}>Is this AI or Real?</Text>
      <Text style={s.pageSub}>Required. Your choice decides which feed it can appear in.</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(['AI', 'Real'] as Kind[]).map(k =>
          <Pressable key={k} onPress={() => setCreateKind(k)} style={[s.kindPick, createKind === k && s.kindPickOn]} accessibilityState={{ selected: createKind === k }} accessibilityLabel={k === 'AI' ? 'Label as AI Reel' : 'Label as Real Reel'}>
            {createKind === k && <View style={s.kindCheck}><Icon name="check" size={12} /></View>}
            <View style={[s.createIcon, createKind === k && s.createIconOn]}><Icon name={k === 'AI' ? 'star' : 'video'} size={24} color={createKind === k ? '#fff' : RED} /></View>
            <Text style={s.kindPickText}>{k === 'AI' ? 'AI Reel' : 'Real Reel'}</Text>
            <Text style={[s.rowSub, { textAlign: 'center' }]}>{k === 'AI' ? 'Made or altered with AI' : 'Filmed in the real world'}</Text>
            <Text style={[s.kindState, createKind === k && { color: RED }]}>{createKind === k ? 'Selected' : 'Tap to select'}</Text></Pressable>)}
      </View>
      <Text style={s.section}>Caption</Text>
      <TextInput style={[s.input, { marginTop: 6 }]} placeholder="Say something about this reel…" placeholderTextColor={MUTED} value={createTitle} onChangeText={setCreateTitle} maxLength={120} returnKeyType="done" />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable onPress={() => { setEmojiTarget('caption'); openSheet('emoji'); }} accessibilityLabel="Add emoji to caption" hitSlop={8}>
          <Text style={{ fontSize: 24 }}>😀</Text></Pressable>
        <Text style={s.captionCount}>{createTitle.length}/120</Text></View>
      <View style={[s.publishState, createKind && s.publishStateReady]}>
        <Icon name={createKind ? 'check' : 'star'} size={18} color={createKind ? RED : MUTED} />
        <Text style={[s.rowSub, { flex: 1, marginTop: 0 }]}>{createKind ? `Ready — this adds a local demo reel to ${createKind} Reels only. No video is uploaded.` : 'Choose AI or Real above to enable the demo.'}</Text>
      </View>
      <Pressable style={[s.primaryBtn, !createKind && s.primaryBtnDisabled]} accessibilityState={{ disabled: !createKind }} onPress={() => {
        if (!createKind) { Alert.alert('Pick AI or Real first', 'Every RipGo reel must be clearly labeled so AI and Real never mix.'); return; }
        const reel: Reel = { id: 'u' + Date.now(), kind: createKind, creator: accountHandle, title: createTitle || 'My demo RipGo reel (not uploaded)', tags: createKind === 'AI' ? '#AI #MyCreation' : '#Real #MyVideo', likes: 0, comments: 0, shares: 0, poster: U(createKind === 'AI' ? 'photo-1542751371-adc38448a05e' : 'photo-1519046904884-53103b34b206'), uri: createKind === 'AI' ? V(35333) : V(44404), soundId: attachment?.soundId }; if (attachment) setSounds(prev => prev.map(x => x.id === attachment.soundId ? { ...x, uses: x.uses + 1 } : x));
        kidsBackend.submitVideo({ id: reel.id, creatorId: '@you', title: reel.title, category: 'Animation', creatorLabels: [createKind], kidSafe: true }); bumpKids();
        setReels([reel, ...reels]); setCreateTitle(''); setCreateKind(null); switchFeed(createKind === 'AI' ? 'AI Reels' : 'Real Reels'); positions.current[createKind === 'AI' ? 'AI Reels' : 'Real Reels'] = 0; setActive(0); setTab('Home');
        Alert.alert('Demo reel added — not uploaded', `A sample ${createKind} reel using stock demo footage is at the top of the ${createKind} Reels feed on this device only. No real video was uploaded or published. For Kids Mode it starts as Pending Review — creators cannot approve their own videos. Red Star creators can receive gifts from their first eligible video; fan clubs and exclusives do not require Red Star.`);
      }}><Text style={s.primaryBtnText}>Add Demo {createKind ? createKind + ' Reel' : 'Reel'} — Not Uploaded</Text></Pressable>
      <Text style={s.fine}>No built-in AI generation tools. Mislabeling AI as Real can remove a video in the full app.</Text>
    </ScrollView>}

    {effectiveTab === 'Activity' && <ScrollView contentContainerStyle={s.page}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={s.pageTitle}>Activity</Text>
        <Pressable onPress={() => setActivity(activity.map(a => ({ ...a, read: true })))}><Text style={s.link}>Mark all read</Text></Pressable></View>
      {activity.map(a => <Pressable key={a.id} style={[s.notifRow, !a.read && s.notifUnread]}
        onPress={() => setActivity(activity.map(x => x.id === a.id ? { ...x, read: true } : x))}>
        <View style={s.notifIcon}><Icon name={a.icon} size={20} color={a.read ? MUTED : RED} /></View>
        <View style={{ flex: 1 }}><Text style={s.rowTitle}>{a.text}</Text><Text style={s.rowSub}>{a.when} ago</Text></View>
        {!a.read && <View style={s.unreadDot} />}</Pressable>)}
      <Text style={s.fine}>Sample notifications from fake demo accounts. Gifts and earnings here are simulated — no real money moves or was earned.</Text>
    </ScrollView>}

    {effectiveTab === 'Profile' && <ScrollView contentContainerStyle={s.page}>
      <View style={{ alignItems: 'center' }}>
        <Thumb uri={thumbOf(pc.avatar)} seed={pc.handle} style={s.avatarLg} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 14 }}><Text style={[s.profileHandle, { marginTop: 0 }]}>{pc.handle}</Text>{pc.verified === true && <View style={s.verified} accessibilityLabel="Verified creator"><Icon name="check" size={12} /></View>}{((isOwnProfile && redStar) || (!isOwnProfile && pc.redStar)) && <View style={s.redStarBadge}><Icon name="star" size={13} filled /></View>}</View>
        <View style={s.statsRow}>
          <Stat n={`${pc.videos}`} l="Sample Videos" /><Stat n={pc.followers} l="Sample Followers" /><Stat n={`${pc.following}`} l="Sample Following" />
        </View>
        <Text style={s.profileName}>{pc.name}</Text>
        <Text style={s.bio}>{pc.bio}</Text>
        <Text style={s.sampleLabelDark}>{isOwnProfile ? 'DEMO ACCOUNT · SAMPLE DATA' : 'SAMPLE CREATOR · NOT VERIFIED'}</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          {!kids && isOwnProfile && <Pressable style={[s.primaryBtn, { flex: 1, marginTop: 0 }]} onPress={() => openSettings('edit')} accessibilityLabel="Edit Profile">
            <Text style={s.primaryBtnText}>Edit Profile</Text></Pressable>}
          {!kids && isOwnProfile && <Pressable style={[s.ghostBtn, { flex: 1, marginTop: 0 }]} onPress={() => openSettings('main')} accessibilityLabel="Open Settings">
            <Text style={s.ghostBtnText}>Settings</Text></Pressable>}
          {!kids && !isOwnProfile && <Pressable style={[s.primaryBtn, { flex: 1, marginTop: 0 }]} onPress={() => toggleSet(following, setFollowing, pc.handle)}>
            <Text style={s.primaryBtnText}>{following.has(pc.handle) ? '✓ Following' : 'Follow'}</Text></Pressable>}
          {!kids && !isOwnProfile && <Pressable style={[s.ghostBtn, { flex: 1, marginTop: 0 }]} onPress={() => { setMessageWith(pc.handle); openSheet('messages'); }} accessibilityLabel={`Message ${pc.handle} simulated`}><Text style={s.ghostBtnText}>Message</Text></Pressable>}
        </View>
      </View>
      {!kids && isOwnProfile && <View style={{ gap: 10, marginTop: 14 }}>
        <Pressable style={[s.primaryBtn, { marginTop: 0 }]} onPress={() => setBusinessPage('promotions')} accessibilityLabel="Open Creator Promotions">
          <Text style={s.primaryBtnText}>Creator Promotions — Add & Manage Products</Text></Pressable>
        <Pressable style={[s.ghostBtn, { marginTop: 0 }]} onPress={() => setBusinessPage('partnerships')} accessibilityLabel="Open Brand Partnerships">
          <Text style={s.ghostBtnText}>Brand Partnerships — View Offers</Text></Pressable>
        <Text style={s.rowSub}>Promotions are voluntary product info and your storefront. Brand Partnerships are separate brand offers. Neither interrupts videos.</Text>
      </View>}
      {!kids && !isOwnProfile && <View style={s.supportCard}>
        <Text style={s.section}>Support {pc.handle}</Text>
        <Text style={s.rowSub}>Viewers do not need a subscription to send a gift, but a creator must have an active Red Star ($0.50/month) to RECEIVE gifts — free creators cannot receive paid gifts. Red Star creators can receive from their first eligible video, with no follower minimum. Fan clubs and paid exclusives do not require Red Star. All payments here are simulated.</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <Pressable style={[s.primaryBtn, { flex: 1, marginTop: 0 }, !pc.redStar && s.primaryBtnDisabled]} disabled={!pc.redStar} accessibilityState={{ disabled: !pc.redStar }}
            onPress={() => { const r = visible.find(x => x.creator === pc.handle); if (r) { setGiftSel(null); setGiftQty(1); openSheet('gift', r); } }} accessibilityLabel={pc.redStar ? 'Send a gift' : `Gift unavailable — ${pc.handle} needs Red Star to receive gifts`}>
            <Text style={s.primaryBtnText}>{pc.redStar ? 'Send Gift' : 'Gifts — Red Star Required'}</Text></Pressable>
          <Pressable style={[s.ghostBtn, { flex: 1, marginTop: 0 }]} onPress={() => openSheet('fanclub')} accessibilityLabel="View fan club">
            <Text style={s.ghostBtnText}>{joinedClubs.has(pc.handle) ? '★ Fan Club Member' : `Join Simulated Fan Club · ${money(clubOf(pc.handle).price)}/mo`}</Text></Pressable>
        </View>
        <Text style={[s.rowSub, { marginTop: 10 }]}>{pc.redStar
          ? `Gift earnings credited in this prototype session: ${moneyExact(creatorGiftBalances[pc.handle] || 0)} (simulated).`
          : `${pc.handle} is a free creator: gift buttons are disabled and the gift backend rejects gift transactions until Red Star is active. Fan clubs and paid exclusives still work.`}</Text>
        {EXCLUSIVES.filter(x => x.creator === pc.handle).map(x =>
          <Pressable key={x.id} style={s.exclusiveRow} onPress={() => { setSelectedExclusive(x); openSheet('exclusive'); }} accessibilityLabel={x.title}>
            <Thumb uri={thumbOf(x.poster)} seed={x.id} style={s.exclusiveThumb} />
            <View style={{ flex: 1 }}><Text style={s.rowTitle}>{x.title}</Text>
              <Text style={s.rowSub}>{x.kind} exclusive · {unlocked.has(x.id) ? 'Unlocked — tap to watch' : money(x.price) + ' simulated'}</Text></View>
            <Icon name={unlocked.has(x.id) ? 'play' : 'lock'} size={20} color={RED} /></Pressable>)}
        <View style={s.disclosureCard}><Text style={s.disclosureLabel}>PAID PARTNERSHIP — DISCLOSED</Text>
          <Text style={s.rowSub}>Example: {pc.handle} works directly with a brand and labels it clearly. Partnerships are never disguised sponsored posts and are never inserted into the regular feed as ads.</Text></View>
      </View>}
      {!kids && <View style={s.supportCard}>
        <Text style={s.section}>{isOwnProfile ? 'My Creator Storefront' : `${pc.handle} Storefront`}</Text>
        <Text style={s.rowSub}>Voluntary product showcase — browse only if you want. No ads interrupt videos, nothing is forced into your feed, and links open only when you tap. Sample products and simulated tracking.</Text>
        {collectionsForCreator(products, isOwnProfile ? accountHandle : pc.handle, hiddenProducts).length === 0
          && collectionsForCreator(products, '@you', hiddenProducts).length === 0
          ? <Text style={[s.rowSub, { marginTop: 10 }]}>No products in this storefront yet.</Text>
          : (isOwnProfile ? [...collectionsForCreator(products, accountHandle, hiddenProducts), ...(accountHandle === '@you' ? [] : collectionsForCreator(products, '@you', hiddenProducts))] : collectionsForCreator(products, pc.handle, hiddenProducts)).map(group =>
            <View key={group.collection}>
              <Text style={s.fieldLabel}>{group.collection}</Text>
              {group.products.map(product =>
                <Pressable key={product.id} style={s.exclusiveRow} onPress={() => openProduct(product)}
                  accessibilityLabel={`View ${product.name}. ${disclosureLabel(product.disclosure)}. Simulated sample product`}>
                  <Thumb uri={product.image} seed={product.id} style={s.exclusiveThumb} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.disclosureLabel}>{disclosureLabel(product.disclosure).toUpperCase()}</Text>
                    <Text style={s.rowTitle}>{product.name}</Text>
                    <Text style={s.rowSub} numberOfLines={2}>{product.description}</Text>
                    {!!product.priceLabel && <Text style={s.rowSub}>{product.priceLabel} · simulated</Text>}
                  </View>
                  <Text style={s.chevron}>›</Text>
                </Pressable>)}
            </View>)}
        {isOwnProfile && <Pressable style={s.ghostBtn} onPress={() => setBusinessPage('promotions')} accessibilityLabel="Manage Creator Promotions and storefront">
          <Text style={s.ghostBtnText}>Manage Creator Promotions</Text></Pressable>}
      </View>}
      {!kids && isOwnProfile && <Pressable style={s.earningsTeaser} onPress={() => setBusinessPage('earnings')}>
        <Icon name="coins" size={26} color={RED} />
        <View style={{ flex: 1 }}><Text style={s.rowTitle}>Creator Earnings</Text><Text style={s.rowSub}>Simulated balance and payouts</Text></View>
        <Text style={s.earnAmt}>{money(totalEarnings)}</Text><Text style={{ color: MUTED }}>›</Text></Pressable>}
      {!kids && isOwnProfile && <>
        <Text style={s.section}>Creator Business</Text>
        <SettingRow icon="star" title="My Fan Club" sub={`${ownClubMembers} members · ${money(ownClubPrice)}/month · you set the price`} onPress={() => setBusinessPage('fanclub')} />
        <SettingRow icon="lock" title="Paid Exclusive Content" sub={`${ownExclusives.length} listings · sell videos & collections`} onPress={() => setBusinessPage('exclusives')} />
        <SettingRow icon="gift" title="Creator Promotions" sub="Storefront, product info and voluntary promotions" onPress={() => setBusinessPage('promotions')} />
        <SettingRow icon="gift" title="Brand Partnership Center" sub="Offers, deadlines, requirements, always disclosed" onPress={() => setBusinessPage('partnerships')} />
        <SettingRow icon="music" title="My Sounds & Music" sub="Original sounds, sound library, submit your music" onPress={() => { setSoundPickMode(false); setSoundsOpen(true); }} />
        <SettingRow icon="star" title={redStar ? 'Red Star Member ★' : 'Red Star Membership'} sub={redStar ? 'Active · $0.50/month simulated · no algorithmic priority' : '$0.50/month · required to receive gifts'} onPress={() => setBusinessPage('redstar')} />
      </>}
      {!kids && isOwnProfile && <Pressable style={s.creatorRow} onPress={() => openSheet('collections')}>
        <Icon name="bookmark" size={22} /><View style={{ flex: 1 }}><Text style={s.rowTitle}>My Collections</Text>
        <Text style={s.rowSub}>{saved.size} saved reels</Text></View><Text style={{ color: MUTED }}>›</Text></Pressable>}
      {!kids && isOwnProfile && <Pressable style={s.creatorRow} onPress={() => openSettings('main')} accessibilityLabel="Settings and Account">
        <View style={s.notifIcon}><Icon name="sliders" size={21} /></View><View style={{ flex: 1 }}><Text style={s.rowTitle}>Settings & Account</Text>
        <Text style={s.rowSub}>Account, privacy, notifications, recommendations, help</Text></View><Text style={s.chevron}>›</Text></Pressable>}
      {!kids && isOwnProfile && <Pressable style={s.logoutBtn} onPress={doLogout} accessibilityLabel="Log Out">
        <Icon name="logout" size={20} color={RED} /><Text style={s.logoutText}>Log Out</Text></Pressable>}
      <View style={s.profileTabs}>{(['Videos', 'Liked', 'Collections'] as const).map(t =>
        <Pressable key={t} onPress={() => setProfileTab(t)} style={[s.profileTab, profileTab === t && s.profileTabOn]}>
          <Text style={[s.profileTabText, profileTab === t && { color: '#fff' }]}>{t}</Text></Pressable>)}</View>
      {profileReels.length === 0
        ? <Text style={[s.rowSub, { textAlign: 'center', marginTop: 24 }]}>Nothing here yet — {profileTab === 'Liked' ? 'tap the heart on a reel' : profileTab === 'Collections' ? 'save a reel to a collection' : 'no sample videos'}.</Text>
        : <View style={s.tileGrid}>{profileReels.map(r =>
          <Pressable key={r.id} style={s.tile} onPress={() => { switchFeed(r.kind === 'AI' ? 'AI Reels' : 'Real Reels'); setTab('Home'); }} accessibilityLabel={r.title}>
            <Thumb uri={thumbOf(r.poster)} seed={r.id} style={s.tileImg} />
            <View style={[s.tileBadge, r.kind === 'Real' && s.tileBadgeReal]}><Text style={[s.tileBadgeText, r.kind === 'Real' && { color: '#000' }]}>{r.kind === 'AI' ? 'AI' : 'REAL'}</Text></View>
            <View style={s.tileMeta}><Icon name="play" size={12} filled /><Text style={s.tileMetaText}>{fmt(r.likes)}</Text></View>
          </Pressable>)}</View>}
    </ScrollView>}

    {!kids && <View style={s.tabBar}>
      {([['Home', 'home'], ['Explore', 'compass'], ['Create', 'plus'], ['Activity', 'bell'], ['Profile', 'user']] as const).map(([t, icon]) =>
        <Pressable key={t} style={s.tabBtn} onPress={() => { if (t === 'Profile') setProfileOf(null); setTab(t); }} accessibilityLabel={`${t} tab`} accessibilityState={{ selected: effectiveTab === t }}>
          {t === 'Create'
            ? <View style={s.createTab}><Icon name="plus" size={22} /></View>
            : <Icon name={icon} size={24} color={effectiveTab === t ? '#fff' : MUTED} filled={effectiveTab === t && t === 'Home'} />}
          <Text style={[s.tabLabel, effectiveTab === t && { color: '#fff' }]}>{t}</Text>
          {t === 'Activity' && unread > 0 && <View style={s.badge}><Text style={s.badgeText}>{unread}</Text></View>}
        </Pressable>)}
    </View>}

    {kids && kidsExitOpen && <View style={s.settingsOverlay} accessibilityLabel="Parent PIN required to exit Kids Mode">
      <ScrollView contentContainerStyle={[s.settingsPage, { paddingTop: 90 }]}>
        <View style={s.formCard}>
          <Text style={s.formTitle}>Parent Exit</Text>
          <Text style={s.rowSub}>Enter the parent PIN to exit Kids Mode. A wrong PIN never exits, and Cancel returns to Kids Mode.</Text>
          <Text style={s.rowSub}>Prototype only: the PIN is hardcoded as 1234 for review. Production must use secure parent authentication, not a hardcoded PIN.</Text>
          <TextInput style={s.input} placeholder="Parent PIN" placeholderTextColor={MUTED} keyboardType="number-pad" secureTextEntry value={kidsExitPin} onChangeText={t => { setKidsExitPin(t); setKidsExitError(''); }} maxLength={4} accessibilityLabel="Parent PIN to exit Kids Mode" autoFocus />
          {!!kidsExitError && <Text style={[s.rowSub, { color: RED, marginTop: 10 }]}>{kidsExitError}</Text>}
          <Pressable style={s.primaryBtn} accessibilityLabel="Confirm parent PIN and exit Kids Mode" onPress={() => { const attempt = attemptKidsPin(kidsExitPin); setKidsExitPin(attempt.nextPin); if (attempt.shouldExitKidsMode) { setKidsExitError(''); setKidsExitOpen(false); setKids(false); setTab('Home'); setScreen('welcome'); } else setKidsExitError(attempt.error); }}><Text style={s.primaryBtnText}>Exit Kids Mode</Text></Pressable>
          <Pressable style={s.ghostBtn} accessibilityLabel="Cancel and return to Kids Mode" onPress={() => { const cancel = cancelKidsPinExit(); setKidsExitPin(cancel.nextPin); setKidsExitError(''); setKidsExitOpen(false); }}><Text style={s.ghostBtnText}>Cancel — Stay in Kids Mode</Text></Pressable>
        </View>
      </ScrollView>
    </View>}


    {!kids && safetyOpen && <View style={s.settingsOverlay} accessibilityLabel="Kids Safety and Parent Controls">
      <View style={s.settingsHeader}>
        <Pressable style={s.closeBtn} accessibilityLabel="Close Kids Safety" onPress={() => { setSafetyOpen(false); setSafetyUnlocked(false); setSafetyPin(''); }}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>×</Text></Pressable>
        <Text style={s.settingsTitle}>Kids Safety & Parent Controls</Text>
      </View>
      <ScrollView contentContainerStyle={s.settingsPage} keyboardShouldPersistTaps="handled">
        <View style={s.fairCard}><Icon name="shield" size={24} color={RED} />
          <View style={{ flex: 1 }}><Text style={s.rowTitle}>Prototype demonstration — not live moderation</Text>
          <Text style={s.rowSub}>This simulates the production approval pipeline on this phone. No real video is scanned and no real moderator reviews anything yet. Production enforcement must run on RipGo's server, which never trusts a client-side kidSafe flag. Fail closed: pending, rejected, blocked, uncertain or unmoderated videos never enter Kids Mode.</Text></View>
        </View>
        {!safetyUnlocked ? <View style={s.formCard}>
          <Text style={s.formTitle}>Parent controls are protected</Text>
          <Text style={s.rowSub}>Enter the parent PIN to open parent controls. Prototype only: the PIN is hardcoded as 1234 for review. Production must use secure parent authentication, not a hardcoded PIN.</Text>
          <TextInput style={s.input} placeholder="Parent PIN" placeholderTextColor={MUTED} keyboardType="number-pad" secureTextEntry value={safetyPin} onChangeText={t => { setSafetyPin(t); setSafetyError(''); }} maxLength={4} accessibilityLabel="Parent PIN for parent controls" />
          {!!safetyError && <Text style={[s.rowSub, { color: RED, marginTop: 10 }]}>{safetyError}</Text>}
          <Pressable style={s.primaryBtn} accessibilityLabel="Unlock parent controls" onPress={() => { const attempt = attemptKidsPin(safetyPin); setSafetyPin(attempt.nextPin); if (attempt.ok) { setSafetyError(''); setSafetyUnlocked(true); } else setSafetyError(attempt.error); }}>
            <Text style={s.primaryBtnText}>Unlock Parent Controls</Text></Pressable>
        </View> : <>
          {!!safetyMessage && <View style={s.fairCard}><Text style={[s.rowSub, { flex: 1, marginTop: 0 }]}>{safetyMessage}</Text></View>}
          <Text style={s.section}>Approval pipeline (simulated backend)</Text>
          <Text style={s.rowSub}>Every new video starts Pending Review — never automatically approved. Automated checks cover frames, audio, captions, text and metadata for sexual content, violence, dangerous activities, bullying, exploitation and other age-inappropriate material. High-risk is blocked, uncertain goes to human moderation, only approved videos can enter Kids Mode. Creators must label accurately and cannot approve their own videos; misleading submissions can be reported and removed.</Text>
          {([
            ['Submit demo video (starts Pending)', () => { const id = 'demo-' + Date.now(); kidsBackend.submitVideo({ id, creatorId: '@you', title: 'Demo submission — puppy parade', category: 'Animals', creatorLabels: ['Real', 'Animals'], kidSafe: true }); setSafetyMessage('Submitted with a client kidSafe claim — ignored. Status: Pending Review. It cannot appear in Kids Mode.'); }],
            ['Demo: clean automated checks', () => { const id = 'demo-' + Date.now(); kidsBackend.submitVideo({ id, creatorId: '@demo', title: 'Demo clean nature clip', category: 'Nature', creatorLabels: ['Real', 'Nature'] }); kidsBackend.runAutomatedModeration(id, cleanSignals()); setSafetyMessage('All modalities checked and low risk — approved by simulated automated policy. A parent can now add it to the collection below.'); }],
            ['Demo: uncertain → human review', () => { const id = 'demo-' + Date.now(); kidsBackend.submitVideo({ id, creatorId: '@demo', title: 'Demo possible stunt clip', category: 'Sports', creatorLabels: ['Real', 'Sports'] }); const sig = cleanSignals(); sig.frames!.dangerous_activities = 0.55; kidsBackend.runAutomatedModeration(id, sig); setSafetyMessage('Uncertain dangerous-activity finding — routed to human moderation. Not in Kids Mode.'); }],
            ['Demo: high-risk → blocked', () => { const id = 'demo-' + Date.now(); kidsBackend.submitVideo({ id, creatorId: '@demo', title: 'Demo high-risk clip', category: 'Comedy', creatorLabels: ['Real'] }); const sig = cleanSignals(); sig.audio!.violence = 0.92; kidsBackend.runAutomatedModeration(id, sig); setSafetyMessage('High-risk violence finding in audio — blocked from Kids Mode. The creator may appeal; it stays out during appeal.'); }],
            ['Demo: moderation unavailable (fail closed)', () => { const id = 'demo-' + Date.now(); kidsBackend.submitVideo({ id, creatorId: '@demo', title: 'Demo unmoderated clip', category: 'Music', creatorLabels: ['Real', 'Music'] }); kidsBackend.runAutomatedModeration(id, null, { available: false }); setSafetyMessage('Moderation unavailable — fail closed. The video stays Pending Review and out of Kids Mode.'); }],
            ['Demo: creator tries to self-approve', () => { const target = kidsBackend.listRecords().find(r => r.status === 'pending_review' || r.status === 'human_review'); if (!target) { setSafetyMessage('No pending video to test with — submit a demo video first.'); return; } const res = kidsBackend.humanDecision(target.id, { reviewerId: target.creatorId, reviewerRole: 'creator', decision: 'approved', reason: 'My own video is fine.' }); setSafetyMessage(res.ok ? 'Unexpected approval!' : 'Rejected by the simulated backend: ' + res.error); }],
          ] as [string, () => void][]).map(([label, fn]) =>
            <Pressable key={label} style={s.ghostBtn} accessibilityLabel={label} onPress={() => { fn(); bumpKids(); }}><Text style={s.ghostBtnText}>{label}</Text></Pressable>)}

          <Text style={s.section}>Review queue & approved videos</Text>
          {kidsBackend.listRecords().map(rec => {
            const inCollection = (parentControls.approvedCollectionIds || []).includes(rec.id) && !parentControls.removedIds.includes(rec.id);
            const lastDecision = rec.history[rec.history.length - 1];
            return <View key={rec.id} style={s.creatorRow}><View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{rec.title}</Text>
              <Text style={s.rowSub}>{rec.creatorId} · {rec.category} · {rec.status.replace(/_/g, ' ').toUpperCase()}{rec.status === 'approved' ? (inCollection ? ' · in parent collection' : ' · not in parent collection') : ' · not in Kids Mode'}</Text>
              {!!lastDecision && <Text style={s.rowSub}>{lastDecision.decidedBy} · {lastDecision.timestamp.slice(0, 10)} · {lastDecision.reason}</Text>}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 6 }}>
                {(rec.status === 'pending_review' || rec.status === 'human_review') && <>
                  <Pressable accessibilityLabel={`Simulated moderator approve ${rec.title}`} onPress={() => { const res = kidsBackend.humanDecision(rec.id, { reviewerId: 'simulated-moderator', reviewerRole: 'moderator', decision: 'approved', reason: 'Simulated human review: age-appropriate.' }); setSafetyMessage(res.ok ? 'Approved by simulated moderator. Parent may add it to the collection.' : res.error || ''); bumpKids(); }}><Text style={[s.link, { marginTop: 0 }]}>Moderator approve (sim)</Text></Pressable>
                  <Pressable accessibilityLabel={`Simulated moderator reject ${rec.title}`} onPress={() => { kidsBackend.humanDecision(rec.id, { reviewerId: 'simulated-moderator', reviewerRole: 'moderator', decision: 'rejected', reason: 'Simulated human review: not age-appropriate for Kids Mode.' }); setSafetyMessage('Rejected by simulated moderator. It cannot appear in Kids Mode; the creator may appeal.'); bumpKids(); }}><Text style={[s.link, { marginTop: 0 }]}>Moderator reject (sim)</Text></Pressable>
                </>}
                {rec.status === 'approved' && (inCollection
                  ? <Pressable accessibilityLabel={`Remove ${rec.title} from child collection`} onPress={() => { const res = kidsBackend.parentRemoveFromCollection(rec.id, parentControls, safetyUnlocked); setParentControls(res.controls); setSafetyMessage('Removed from your child’s approved collection.'); bumpKids(); }}><Text style={[s.link, { marginTop: 0 }]}>Remove from collection</Text></Pressable>
                  : <Pressable accessibilityLabel={`Approve ${rec.title} for child collection`} onPress={() => { const res = kidsBackend.parentApproveToCollection(rec.id, parentControls, safetyUnlocked); setParentControls(res.controls); setSafetyMessage(res.ok ? 'Added to your child’s approved collection.' : res.error || ''); bumpKids(); }}><Text style={[s.link, { marginTop: 0 }]}>Approve for my child</Text></Pressable>)}
                {rec.status === 'approved' && <Pressable accessibilityLabel={`Report ${rec.title}`} onPress={() => { kidsBackend.report(rec.id, { by: '@parent', reason: 'Parent report: misleading or unsafe label.' }); setSafetyMessage('Reported — pulled out of Kids Mode pending human review.'); bumpKids(); }}><Text style={[s.link, { marginTop: 0 }]}>Report</Text></Pressable>}
                {(rec.status === 'rejected' || rec.status === 'blocked_high_risk') && <Pressable accessibilityLabel={`Appeal ${rec.title}`} onPress={() => { const res = kidsBackend.appeal(rec.id, { by: rec.creatorId, reason: 'Creator appeal (simulated): please re-review with context.' }); setSafetyMessage(res.ok ? 'Appeal filed — back to human review, still out of Kids Mode.' : res.error || ''); bumpKids(); }}><Text style={[s.link, { marginTop: 0 }]}>Creator appeal (sim)</Text></Pressable>}
              </View>
            </View></View>;
          })}

          <Text style={s.section}>Parent category restrictions</Text>
          <Text style={s.rowSub}>Restricted categories never show for your child, even when a video is approved.</Text>
          {KIDS_CATEGORIES.map(cat =>
            <Toggle key={cat} label={`Allow ${cat}`} sub={parentControls.restrictedCategories.includes(cat) ? 'Restricted by parent' : 'Allowed if approved and in collection'}
              value={!parentControls.restrictedCategories.includes(cat)}
              onChange={(allow: boolean) => { const next = allow ? parentControls.restrictedCategories.filter(c => c !== cat) : [...parentControls.restrictedCategories, cat]; const res = kidsBackend.parentSetRestrictedCategories(next, parentControls, safetyUnlocked); setParentControls(res.controls); bumpKids(); }} />)}
          <Toggle label="Kids daily time limit" sub="Parent control for RipGo Kids." value={kidsLimit} onChange={setKidsLimit} />

          <Text style={s.section}>Viewing activity</Text>
          {kidsBackend.viewingActivity.length === 0
            ? <Text style={s.rowSub}>Nothing watched in Kids Mode yet this session. Approved videos your child watches will be listed here for parent review.</Text>
            : kidsBackend.viewingActivity.slice(-10).reverse().map((a, i) => <Text key={i} style={s.rowSub}>• {a.title} — {a.watchedAt.slice(0, 16).replace('T', ' ')}</Text>)}

          <Text style={s.section}>Production requirements (not live yet)</Text>
          <Text style={s.rowSub}>Server-side approval registry and signed Kids feed, moderation provider integration (frames/audio/captions/text/metadata), staffed human moderation with reviewer identity/timestamp/reason audit, appeals, secure parent authentication, child-privacy legal review, and fail-closed queues. Estimated automated + human moderation: roughly $25–$125/mo at prototype scale, $200–$460/mo at 1,000 MAU, $1,060–$2,700/mo at 10,000 MAU including infra — planning ranges only, real quotes required. Full plan: KIDS_SAFETY.md in the project. No paid service is connected.</Text>
        </>}
      </ScrollView>
    </View>}

    {!kids && soundsOpen && <View style={s.settingsOverlay} accessibilityLabel="RipGo Sound Library">
      <View style={s.settingsHeader}>
        <Pressable style={s.closeBtn} accessibilityLabel="Close Sound Library" onPress={() => { stopPreview(); setSoundsOpen(false); }}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>×</Text></Pressable>
        <Text style={s.settingsTitle}>{soundPickMode ? 'Add Sound' : '🎵 Sound Library'}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={s.settingsPage} keyboardShouldPersistTaps="handled">
        <Text style={s.rowSub}>Original demo audio and creator originals only. No commercial copyrighted songs, and nothing downloaded from TikTok, YouTube or any other platform. Licensed music can be added later through RipGo's licensing system without rebuilding Sounds. Trending is by uses — nobody can buy placement or algorithmic priority. RipGo stays ad-free.</Text>
        <TextInput style={s.input} placeholder="Search sounds, creators, genres, moods" placeholderTextColor={MUTED} value={soundQuery} onChangeText={setSoundQuery} accessibilityLabel="Search sounds" />
        <View style={s.chipRow}>{(['All', ...SOUND_CATEGORIES] as const).map(c =>
          <Pressable key={c} onPress={() => setSoundCategory(c)} style={[s.chip, soundCategory === c && s.chipOn]} accessibilityState={{ selected: soundCategory === c }}>
            <Text style={s.chipText}>{c}</Text></Pressable>)}</View>
        <Text style={s.section}>Genre</Text>
        <View style={s.chipRow}>{['All', ...soundGenres(sounds)].map(g =>
          <Pressable key={g} onPress={() => setSoundGenre(g)} style={[s.chip, soundGenre === g && s.chipOn]} accessibilityState={{ selected: soundGenre === g }}>
            <Text style={s.chipText}>{g}</Text></Pressable>)}</View>
        <Text style={s.section}>Mood</Text>
        <View style={s.chipRow}>{['All', ...soundMoods(sounds)].map(m =>
          <Pressable key={m} onPress={() => setSoundMood(m)} style={[s.chip, soundMood === m && s.chipOn]} accessibilityState={{ selected: soundMood === m }}>
            <Text style={s.chipText}>{m}</Text></Pressable>)}</View>
        <Text style={s.section}>🔥 Trending Sounds</Text>
        {trendingSounds(sounds, 5).map(snd =>
          <Pressable key={snd.id} style={s.creatorRow} onPress={() => setSoundPageId(snd.id)} accessibilityLabel={`Open sound page for ${snd.title}`}>
            <View style={s.notifIcon}><Icon name="music" size={20} color={RED} /></View>
            <View style={{ flex: 1 }}><Text style={s.rowTitle}>{snd.title}</Text>
              <Text style={s.rowSub}>{snd.creator} · {fmt(snd.uses)} sample uses · {snd.category}</Text></View>
            <Pressable style={s.followPill} onPress={() => playPreview(snd)} accessibilityLabel={`${playingSoundId === snd.id ? 'Stop' : 'Preview'} ${snd.title}`}>
              <Text style={s.followPillText}>{playingSoundId === snd.id ? '■ Stop' : '▶ Play'}</Text></Pressable>
          </Pressable>)}
        <Text style={s.section}>All sounds</Text>
        {searchSounds(sounds, soundQuery, { category: soundCategory, genre: soundGenre, mood: soundMood }).map(snd =>
          <View key={snd.id} style={s.creatorRow}>
            <Pressable style={{ flex: 1 }} onPress={() => setSoundPageId(snd.id)} accessibilityLabel={`Open sound page for ${snd.title}`}>
              <Text style={s.rowTitle}>{snd.title}</Text>
              <Text style={s.rowSub}>{snd.creator} · {snd.category} · {snd.genre} · {snd.mood} · {snd.durationSec}s · {fmt(snd.uses)} sample uses{snd.demo ? ' · demo audio' : ''}{snd.kidsStatus === 'approved' ? ' · Kids-approved demo' : ''}</Text>
            </Pressable>
            <Pressable style={s.followPill} onPress={() => playPreview(snd)} accessibilityLabel={`${playingSoundId === snd.id ? 'Stop' : 'Preview'} ${snd.title}`}>
              <Text style={s.followPillText}>{playingSoundId === snd.id ? '■' : '▶'}</Text></Pressable>
            <Pressable style={[s.followPill, { backgroundColor: '#26262a' }]} onPress={() => pickSound(snd)} accessibilityLabel={`Use ${snd.title} in my reel`}>
              <Text style={s.followPillText}>Use</Text></Pressable>
          </View>)}
        {searchSounds(sounds, soundQuery, { category: soundCategory, genre: soundGenre, mood: soundMood }).length === 0 &&
          <Text style={s.rowSub}>No usable sounds match. Reported, taken-down and rights-pending audio is never offered here.</Text>}
        <Text style={s.section}>🎤 Creator Music — submit your original music</Text>
        <Text style={s.rowSub}>Independent musicians: submit original music for RipGo review. Submissions start as Pending Review — you cannot clear your own music, other creators cannot use it yet, and it never enters Kids Mode until rights and moderation are verified. In production you will manage permissions (allow/restrict uses, territories, takedown) from your artist page. No payment or license purchase in this prototype.</Text>
        <TextInput style={s.input} placeholder="Track title" placeholderTextColor={MUTED} value={musicTitle} onChangeText={setMusicTitle} maxLength={80} />
        <TextInput style={s.input} placeholder="Genre" placeholderTextColor={MUTED} value={musicGenre} onChangeText={setMusicGenre} maxLength={40} />
        <Toggle label="I own or control the rights" sub="Required. Commercial songs you do not control cannot be submitted." value={musicRights} onChange={setMusicRights} />
        <Pressable style={s.primaryBtn} accessibilityLabel="Submit my music for RipGo review" onPress={() => {
          const res = submitCreatorMusic({ title: musicTitle, creator: accountHandle, genre: musicGenre, ownsRights: musicRights });
          if (!res.ok || !res.sound) { Alert.alert('Cannot submit yet', res.error || 'Check the form and try again.'); return; }
          setSubmittedMusic(prev => [res.sound!, ...prev]); setMusicTitle(''); setMusicRights(false);
          Alert.alert('Music submitted for review (prototype)', `“${res.sound.title}” is Pending Review on this device only — nothing was uploaded. It is not usable by other creators and stays out of Kids Mode until RipGo verifies rights and moderation.`);
        }}><Text style={s.primaryBtnText}>Submit Music for Review</Text></Pressable>
        {submittedMusic.map(m =>
          <View key={m.id} style={s.creatorRow}><View style={{ flex: 1 }}>
            <Text style={s.rowTitle}>{m.title}</Text>
            <Text style={s.rowSub}>{m.creator} · {m.genre} · {SOUND_RIGHTS_LABEL[m.rights]}</Text></View></View>)}
        <Text style={s.section}>Copyright</Text>
        <Text style={s.rowSub}>Hear your work used without permission? Open any sound page and tap Report Copyright. Reported audio is pulled from use and Kids Mode immediately while RipGo reviews, and confirmed violations are taken down.</Text>
      </ScrollView>
    </View>}

    {!kids && soundPageId && soundOf(soundPageId) && (() => { const snd = soundOf(soundPageId)!; const usedIn = videosUsingSound(visible, snd.id); return <View style={s.settingsOverlay} accessibilityLabel={`Sound page ${snd.title}`}>
      <View style={s.settingsHeader}>
        <Pressable style={s.closeBtn} accessibilityLabel="Close sound page" onPress={() => { stopPreview(); setSoundPageId(null); }}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>×</Text></Pressable>
        <Text style={s.settingsTitle}>🎵 Sound</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={s.settingsPage}>
        <View style={{ alignItems: 'center', paddingVertical: 10 }}>
          <View style={[s.createIcon, { width: 84, height: 84, borderRadius: 42 }]}><Icon name="music" size={40} color={RED} /></View>
          <Text style={[s.profileHandle, { textAlign: 'center' }]}>{snd.title}</Text>
          <Text style={s.rowSub}>Original sound by {snd.creator}</Text>
          <Text style={s.sampleLabelDark}>{snd.demo ? 'DEMO AUDIO · ORIGINAL' : 'CREATOR ORIGINAL'}</Text>
        </View>
        <View style={s.statsRow}>
          <Stat n={fmt(snd.uses)} l="Sample Uses" /><Stat n={`${snd.durationSec}s`} l="Length" /><Stat n={snd.category} l="Category" />
        </View>
        <Text style={[s.rowSub, { textAlign: 'center', marginTop: 12 }]}>{snd.genre} · {snd.mood} mood</Text>
        <Text style={[s.rowSub, { textAlign: 'center' }]}>{SOUND_RIGHTS_LABEL[snd.rights]}</Text>
        <Text style={[s.rowSub, { textAlign: 'center' }]}>{snd.kidsStatus === 'approved' ? 'Approved for Kids Mode in this demo.' : 'Not approved for Kids Mode — unreviewed audio stays out.'}</Text>
        <Pressable style={s.primaryBtn} onPress={() => playPreview(snd)} accessibilityLabel={`${playingSoundId === snd.id ? 'Stop' : 'Preview'} ${snd.title}`}>
          <Text style={s.primaryBtnText}>{playingSoundId === snd.id ? '■ Stop Preview' : '▶ Preview Sound'}</Text></Pressable>
        <Pressable style={s.ghostBtn} onPress={() => pickSound(snd)} accessibilityLabel={`Use ${snd.title} in my reel`}>
          <Text style={s.ghostBtnText}>Use This Sound</Text></Pressable>
        <Text style={s.section}>Videos using this sound</Text>
        {usedIn.length === 0
          ? <Text style={s.rowSub}>No sample videos use this sound yet. Be the first — tap Use This Sound.</Text>
          : <View style={s.tileGrid}>{usedIn.map(r =>
            <Pressable key={r.id} style={s.tile} onPress={() => { setSoundPageId(null); switchFeed(r.kind === 'AI' ? 'AI Reels' : 'Real Reels'); setTab('Home'); }} accessibilityLabel={r.title}>
              <Thumb uri={thumbOf(r.poster)} seed={r.id} style={s.tileImg} />
              <View style={[s.tileBadge, r.kind === 'Real' && s.tileBadgeReal]}><Text style={[s.tileBadgeText, r.kind === 'Real' && { color: '#000' }]}>{r.kind === 'AI' ? 'AI' : 'REAL'}</Text></View>
              <View style={s.tileMeta}><Icon name="play" size={12} filled /><Text style={s.tileMetaText}>{fmt(r.likes)}</Text></View>
            </Pressable>)}</View>}
        <Pressable style={s.ghostBtn} accessibilityLabel={`Report copyright for ${snd.title}`} onPress={() => {
          setSounds(prev => reportSound(prev, snd.id)); stopPreview(); setSoundPageId(null);
          Alert.alert('Copyright report filed (prototype)', `“${snd.title}” was pulled from the library and Kids Mode immediately while RipGo reviews. Confirmed violations are taken down. No real report left this phone.`);
        }}><Text style={[s.ghostBtnText, { color: RED }]}>Report Copyright</Text></Pressable>
      </ScrollView>
    </View>; })()}

    {!kids && giftAnim && <View style={s.giftAnimWrap} pointerEvents="none">
      {Array.from({ length: 14 }).map((_, i) =>
        <Animated.View key={i} style={{ position: 'absolute', bottom: 150, left: 24 + ((i * 53) % Math.max(60, W - 80)),
          opacity: giftAnimValue.interpolate({ inputRange: [0, .15, 1], outputRange: [0, 1, 0] }),
          transform: [{ translateY: giftAnimValue.interpolate({ inputRange: [0, 1], outputRange: [0, -430 - (i % 4) * 45] }) },
            { scale: giftAnimValue.interpolate({ inputRange: [0, .3, 1], outputRange: [.6, 1.25, 1] }) }] }}>
          <Icon name={giftAnim.icon} size={30 + (i % 3) * 8} color={RED} filled={giftAnim.icon === 'heart' || giftAnim.icon === 'star'} />
        </Animated.View>)}
      {!!giftToast && <View style={s.giftToast}><Text style={s.giftToastTitle}>{giftAnim.qty > 1 ? `${giftAnim.qty} × ` : ''}{giftAnim.label} sent (simulated)</Text><Text style={s.rowSub}>{giftToast}</Text></View>}
    </View>}

    {!kids && sheet === 'reactions' && sheetReel && <Sheet title="React to this video" onClose={() => setSheet(null)}>
      <Text style={s.rowSub}>Tap a reaction to add it, tap it again to remove it. Counts are sample data in this prototype.</Text>
      <View style={s.reactionRow}>{QUICK_REACTIONS.map(e => { const r = reactionsFor(reactionState, sheetReel.id); return (
        <Pressable key={e} style={[s.reactionBtn, r.mine === e && s.reactionBtnOn]}
          onPress={() => setReactionState(prev => toggleReaction(prev, sheetReel.id, e))}
          accessibilityLabel={`React ${e}, ${fmt(r.counts[e] || 0)} reactions`} accessibilityState={{ selected: r.mine === e }}>
          <Text style={{ fontSize: 30 }}>{e}</Text>
          <Text style={s.reactionCount}>{fmt(r.counts[e] || 0)}</Text>
        </Pressable>); })}</View>
      <Pressable style={s.ghostBtn} onPress={() => { setEmojiTarget('comment'); setSheet('emoji'); }} accessibilityLabel="Open full emoji picker">
        <Text style={s.ghostBtnText}>😀 More Emojis</Text></Pressable>
      <Pressable style={s.ghostBtn} onPress={() => { setStickerTarget('comment'); setSheet('stickers'); }} accessibilityLabel="Send a RipGo sticker in comments">
        <Text style={s.ghostBtnText}>Send a RipGo Sticker</Text></Pressable>
    </Sheet>}

    {!kids && sheet === 'emoji' && <Sheet title="😀 Emoji Picker" onClose={() => setSheet(emojiTarget === 'comment' && sheetReel ? 'comments' : emojiTarget === 'message' ? 'messages' : null)}>
      <Text style={s.rowSub}>Standard Unicode emojis, rendered by your phone. Tap to add to your {emojiTarget}.</Text>
      <View style={s.chipRow}>{EMOJI_CATEGORIES.map(c =>
        <Pressable key={c.name} onPress={() => setEmojiCategory(c.name)} style={[s.chip, emojiCategory === c.name && s.chipOn]}
          accessibilityLabel={`${c.name} emojis`} accessibilityState={{ selected: emojiCategory === c.name }}>
          <Text style={s.chipText}>{c.icon} {c.name}</Text></Pressable>)}</View>
      <View style={s.emojiGrid}>{(EMOJI_CATEGORIES.find(c => c.name === emojiCategory) || EMOJI_CATEGORIES[0]).emojis.map(e =>
        <Pressable key={e} style={s.emojiBtn} accessibilityLabel={`Add emoji ${e}`} onPress={() => {
          if (emojiTarget === 'comment') setCommentText(t => appendEmoji(t, e, 300));
          else if (emojiTarget === 'message') setMessageText(t => appendEmoji(t, e, 300));
          else setCreateTitle(t => appendEmoji(t, e, 120));
        }}><Text style={{ fontSize: 30 }}>{e}</Text></Pressable>)}</View>
      <Text style={[s.rowSub, { marginTop: 12 }]}>Preview: {emojiTarget === 'comment' ? commentText : emojiTarget === 'message' ? messageText : createTitle}</Text>
      <Pressable style={s.primaryBtn} onPress={() => setSheet(emojiTarget === 'comment' && sheetReel ? 'comments' : emojiTarget === 'message' ? 'messages' : null)}>
        <Text style={s.primaryBtnText}>Done</Text></Pressable>
    </Sheet>}

    {!kids && sheet === 'stickers' && <Sheet title="RipGo Stickers" onClose={() => setSheet(stickerTarget === 'comment' && sheetReel ? 'comments' : 'messages')}>
      <Text style={s.rowSub}>Original RipGo sticker packs. Animated stickers pulse. Tap one to send it in {stickerTarget === 'comment' ? 'comments' : 'your message'}.</Text>
      <View style={s.chipRow}>{STICKER_PACKS.map(pack =>
        <Pressable key={pack.name} onPress={() => setStickerPackName(pack.name)} style={[s.chip, stickerPackName === pack.name && s.chipOn]}
          accessibilityLabel={`${pack.name} sticker pack`} accessibilityState={{ selected: stickerPackName === pack.name }}>
          <Text style={s.chipText}>{pack.name}</Text></Pressable>)}</View>
      <View style={s.stickerGrid}>{(STICKER_PACKS.find(pack => pack.name === stickerPackName) || STICKER_PACKS[0]).stickers.map(st =>
        <Pressable key={st.id} style={s.stickerBtn} onPress={() => sendSticker(st)}
          accessibilityLabel={`Send sticker ${st.label}${st.animated ? ', animated' : ''}`}>
          <AnimatedSticker glyph={st.glyph} animated={st.animated} />
          <Text style={s.stickerLabel} numberOfLines={2}>{st.label}{st.animated ? ' · animated' : ''}</Text>
        </Pressable>)}</View>
      <Text style={s.section}>🎨 Creator stickers</Text>
      <Text style={s.rowSub}>Creators will be able to make and submit their own sticker packs. Submissions start as Pending Review and are never auto-published. A future sticker marketplace needs moderation and rights checks first — no paid sticker purchases yet, and nothing here charges money.</Text>
      <TextInput style={s.input} placeholder="Your sticker pack name" placeholderTextColor={MUTED} value={newPackName} onChangeText={setNewPackName} maxLength={50} />
      <Toggle label="The artwork is mine or licensed to me" sub="Required for creator sticker submissions." value={newPackRights} onChange={setNewPackRights} />
      <Pressable style={s.primaryBtn} accessibilityLabel="Submit my sticker pack for review" onPress={() => {
        const res = submitStickerPack({ packName: newPackName, creator: accountHandle, ownsArt: newPackRights });
        if (!res.ok) { Alert.alert('Cannot submit yet', res.error || 'Check the form and try again.'); return; }
        setSubmittedPacks(prev => [newPackName.trim(), ...prev]); setNewPackName(''); setNewPackRights(false);
        Alert.alert('Sticker pack submitted (prototype)', 'Your pack is Pending Review on this device only — nothing was uploaded, published or sold.');
      }}><Text style={s.primaryBtnText}>Submit Sticker Pack for Review</Text></Pressable>
      {submittedPacks.map(n => <Text key={n} style={s.rowSub}>• {n} — Pending Review</Text>)}
    </Sheet>}

    {!kids && sheet === 'messages' && messageWith && <Sheet title={`Message ${messageWith} (simulated)`} onClose={() => setSheet(null)}>
      <Text style={s.rowSub}>Simulated messages with a sample creator. Nothing is sent anywhere. Kids Mode has no messages at all.</Text>
      {(messages[messageWith] || []).length === 0 && <Text style={[s.rowSub, { marginTop: 12 }]}>No messages yet — say hi with text, an emoji, or a RipGo sticker.</Text>}
      {(messages[messageWith] || []).map((m, i) =>
        <View key={i} style={[s.commentRow, m.from === '@you' && { borderColor: 'rgba(255,30,45,.6)' }]}>
          <Text style={s.rowTitle}>{m.from}</Text>
          {m.sticker
            ? <View style={{ alignItems: 'flex-start' }}><AnimatedSticker glyph={m.sticker.glyph} animated={m.sticker.animated} big />
                <Text style={s.stickerLabel}>{m.sticker.label} sticker</Text></View>
            : <Text style={{ color: '#eee', fontSize: 16 }}>{m.text}</Text>}
        </View>)}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' }}>
        <Pressable onPress={() => { setEmojiTarget('message'); setSheet('emoji'); }} accessibilityLabel="Add emoji to message" hitSlop={8}>
          <Text style={{ fontSize: 26 }}>😀</Text></Pressable>
        <Pressable onPress={() => { setStickerTarget('message'); setSheet('stickers'); }} accessibilityLabel="Send a RipGo sticker in message" hitSlop={8}>
          <Text style={{ fontSize: 26 }}>🎉</Text></Pressable>
        <TextInput style={[s.input, { flex: 1, marginTop: 0 }]} placeholder="Message…" placeholderTextColor={MUTED} value={messageText} onChangeText={setMessageText} maxLength={300} />
        <Pressable style={[s.primaryBtn, { marginTop: 0, paddingHorizontal: 18 }]} accessibilityLabel="Send simulated message" onPress={() => {
          if (!messageText.trim()) return;
          setMessages(prev => ({ ...prev, [messageWith]: [...(prev[messageWith] || []), { from: '@you', text: messageText.trim() }] }));
          setMessageText('');
        }}><Text style={s.primaryBtnText}>Send</Text></Pressable>
      </View>
    </Sheet>}

    {!kids && sheet === 'comments' && sheetReel && <Sheet title={`Sample comments · ${sheetReel.creator}`} onClose={() => setSheet(null)}>
      <Text style={s.rowSub}>Fake demo accounts and sample comments. Posting here stays in this prototype session.</Text>
      {[...(comments[sheetReel.id] || []), { author: '@clipfan', text: 'This is exactly why I opened RipGo 🔥' }, { author: '@wanderer.mae', text: sheetReel.kind === 'AI' ? 'The AI label makes this easy to trust.' : 'Real and it shows. Beautiful.' }].map((c, i) =>
        <View key={i} style={s.commentRow}><Text style={s.rowTitle}>{c.author}</Text>
          {(c as any).sticker
            ? <View style={{ alignItems: 'flex-start' }}><AnimatedSticker glyph={(c as any).sticker.glyph} animated={(c as any).sticker.animated} big />
                <Text style={s.stickerLabel}>{(c as any).sticker.label} sticker</Text></View>
            : <Text style={{ color: '#eee' }}>{c.text}</Text>}</View>)}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center' }}>
        <Pressable onPress={() => { setEmojiTarget('comment'); setSheet('emoji'); }} accessibilityLabel="Add emoji to comment" hitSlop={8}>
          <Text style={{ fontSize: 26 }}>😀</Text></Pressable>
        <Pressable onPress={() => { setStickerTarget('comment'); setSheet('stickers'); }} accessibilityLabel="Send a RipGo sticker in comments" hitSlop={8}>
          <Text style={{ fontSize: 26 }}>🎉</Text></Pressable>
        <TextInput style={[s.input, { flex: 1, marginTop: 0 }]} placeholder="Add a comment…" placeholderTextColor={MUTED} value={commentText} onChangeText={setCommentText} maxLength={300} />
        <Pressable style={[s.primaryBtn, { marginTop: 0, paddingHorizontal: 18 }]} onPress={() => {
          if (!commentText.trim()) return;
          setComments({ ...comments, [sheetReel.id]: [{ author: '@you', text: commentText.trim() }, ...(comments[sheetReel.id] || [])] }); setCommentText('');
        }}><Text style={s.primaryBtnText}>Post</Text></Pressable>
      </View>
    </Sheet>}

    {!kids && sheet === 'gift' && sheetReel && <Sheet title={`Send a Gift to ${sheetReel.creator}`} onClose={() => setSheet(null)}>
      {!creatorCanReceiveGifts(sheetReel.creator) && <>
        <View style={s.disclosureCard}><Text style={s.disclosureLabel}>★ RED STAR REQUIRED — GIFTS BLOCKED</Text>
          <Text style={s.rowSub}>{sheetReel.creator} is a free creator without an active Red Star, so they cannot receive paid gifts — including the $0.10 Little Heart. Free creators can upload and build followers, and fan clubs and paid exclusives still work without Red Star. Once a creator activates Red Star ($0.50/month), they can receive gifts from their first eligible video with no follower minimum. No coins were charged.</Text></View>
        <Pressable style={s.ghostBtn} onPress={() => setSheet(null)}><Text style={s.ghostBtnText}>Close</Text></Pressable>
      </>}
      {creatorCanReceiveGifts(sheetReel.creator) && <>
      <Text style={s.rowSub}>{sheetReel.creator} has an active Red Star ★ and can receive gifts from their first supporters — no follower or view threshold. Free creators without Red Star cannot receive paid gifts. Simulated: no real money moves.</Text>
      <Text style={s.rowSub}>{FEE_POLICY_TEXT}</Text>
      <Text style={[s.rowSub, { marginTop: 14, marginBottom: 8 }]}>Compare each gift: what you pay vs what the creator receives (simulated).</Text>
      <View style={s.giftGrid}>{GIFTS.map((g, i) =>
        <Pressable key={g.n} onPress={() => setGiftSel(i)} style={[s.giftCard, s.giftCardWide, giftSel === i && s.giftCardOn]} accessibilityState={{ selected: giftSel === i }}
          accessibilityLabel={`${g.n}: you pay ${money(g.price)}, creator receives ${moneyExact(giftMath(g.price).creator)} simulated`}>
          <Icon name={g.e} size={30} color={giftSel === i ? RED : '#fff'} filled={g.e === 'heart'} />
          <Text style={s.rowTitle} numberOfLines={1}>{g.n}</Text>
          <View style={s.giftCompare}>
            <View style={s.giftCompareRow}><Text style={s.giftCompareLabel}>You pay</Text><Text style={s.giftPrice}>{money(g.price)}</Text></View>
            <View style={s.giftCompareRow}><Text style={s.giftCompareLabel}>Creator gets</Text><Text style={s.giftNet}>{moneyExact(giftMath(g.price).creator)}</Text></View>
            <View style={s.giftCompareRow}><Text style={s.giftCompareLabel}>Coins</Text><Text style={s.giftCoins}>{g.coins}</Text></View>
          </View>
          {giftSel === i && <Text style={{ color: RED, fontWeight: '800', marginTop: 6 }}>✓ Selected</Text>}</Pressable>)}</View>
      <Text style={s.section}>Send a group</Text>
      <View style={s.chipRow}>{[1, 10, 50, 100].map(q =>
        <Pressable key={q} onPress={() => setGiftQty(q)} style={[s.chip, giftQty === q && s.chipOn]} accessibilityState={{ selected: giftQty === q }}>
          <Text style={s.chipText}>×{q}</Text></Pressable>)}</View>
      {giftSel !== null && (() => { const g = GIFTS[giftSel], gross = g.price * giftQty, m = giftMath(gross), net = m.creator; return <>
        <SplitBreakdown gross={gross} channel="store" creatorLabel={`${sheetReel.creator} receives (80% after fees)`} />
        <Pressable style={s.primaryBtn} onPress={() => {
          // Simulated backend decides: it looks up the recipient's Red Star state
          // itself and rejects the transaction before any coin charge or credit.
          giftBackend.setRedStarActive('@you', redStar);
          const recipientHandle = (sheetReel.creator === accountHandle || sheetReel.creator === '@you') ? '@you' : sheetReel.creator;
          const result = giftBackend.processGiftTransaction({
            senderHandle: accountHandle, recipientHandle,
            giftName: g.n, quantity: giftQty, grossUsd: gross,
            coinCost: g.coins * giftQty, senderCoinBalance: balance,
          });
          if (!result.ok) { Alert.alert('Gift rejected by RipGo (simulated backend)', result.reason); return; }
          setBalance(result.senderCoinBalanceAfter); setSentGifts(sentGifts + giftQty);
          setCreatorGiftBalances(prev => ({ ...prev, [sheetReel.creator]: result.recipientGiftEarningsBalance }));
          recordPurchase(`${giftQty} × ${g.n} gift to ${sheetReel.creator}`, gross);
          setActivity(prev => [{ id: 'n' + Date.now(), icon: 'gift', text: `You sent ${giftQty} × ${g.n} to ${sheetReel.creator} (simulated)`, when: 'now', read: false }, ...prev]);
          setSheet(null);
          triggerGiftAnimation(g.e, g.n, giftQty, `${giftDetail(gross)}. ${sheetReel.creator} gift earnings balance: ${moneyExact(result.recipientGiftEarningsBalance)} (simulated). No real money moved.`);
        }}><Text style={s.primaryBtnText}>Send Simulated {giftQty > 1 ? `${giftQty} × ` : ''}{g.n} · {money(gross)}</Text></Pressable>
      </>; })()}
      {giftSel === null && <Text style={[s.fine, { textAlign: 'center' }]}>Pick a gift to see the gross, fees and creator net before sending.</Text>}
      <Text style={[s.fine, { textAlign: 'center' }]}>Your Balance: {balance.toLocaleString()} coins · {sentGifts} gifts sent (sample)</Text>
      </>}
    </Sheet>}

    {!kids && sheet === 'share' && sheetReel && <Sheet title="Share this reel" onClose={() => setSheet(null)}>
      {['Copy link', 'Send to a friend', 'Share to…'].map(o =>
        <Pressable key={o} style={s.creatorRow} onPress={() => { setSheet(null); Alert.alert(o + ' (sample)', `ripgo.example/reel/${sheetReel.id} — sharing is simulated in the prototype.`); }}>
          <Text style={s.rowTitle}>{o}</Text></Pressable>)}
      <Pressable style={s.creatorRow} onPress={() => openSheet('report', sheetReel)}><Text style={[s.rowTitle, { color: RED }]}>Report / Block creator</Text></Pressable>
    </Sheet>}

    {!kids && sheet === 'report' && sheetReel && <Sheet title={`Report ${sheetReel.creator}`} onClose={() => setSheet(null)}>
      {['AI content labeled as Real', 'Harassment or hate', 'Dangerous behavior', 'Spam or scam', 'Copyright', 'Child safety', 'Other'].map(r =>
        <Pressable key={r} style={s.creatorRow} onPress={() => { setSheet(null); Alert.alert('Report submitted (sample)', `Reason: ${r}. No real moderation backend in the prototype.`); }}>
          <Text style={s.rowTitle}>{r}</Text></Pressable>)}
      <Pressable style={[s.primaryBtn, { backgroundColor: '#7f1d1d' }]} onPress={() => {
        const n = new Set(blocked); n.add(sheetReel.creator); setBlocked(n); setSheet(null);
        Alert.alert('Creator blocked (sample)', `${sheetReel.creator} is removed from your feeds. Unblock anytime in Settings → Privacy and Security.`);
      }}><Text style={s.primaryBtnText}>Block {sheetReel.creator}</Text></Pressable>
    </Sheet>}

    {!kids && sheet === 'save' && sheetReel && <Sheet title="Save to collection" onClose={() => setSheet(null)}>
      {['Favorites', 'Watch Later', 'Inspiration'].map(col =>
        <Pressable key={col} style={s.creatorRow} onPress={() => {
          const n = new Set(saved); n.add(sheetReel.id); setSaved(n); setSheet(null);
          Alert.alert('Saved', `Added to ${col}. Find it in Profile → Collections.`);
        }}><Icon name="bookmark" size={20} /><Text style={s.rowTitle}>{col}</Text></Pressable>)}
      {saved.has(sheetReel.id) && <Pressable style={s.creatorRow} onPress={() => { toggleSet(saved, setSaved, sheetReel.id); setSheet(null); }}>
        <Text style={[s.rowTitle, { color: RED }]}>Remove from collections</Text></Pressable>}
    </Sheet>}

    {!kids && sheet === 'collections' && <Sheet title="My Collections" onClose={() => setSheet(null)}>
      {['Favorites', 'Watch Later', 'Inspiration'].map(col =>
        <Pressable key={col} style={s.creatorRow} onPress={() => { setSheet(null); setProfileTab('Collections'); setTab('Profile'); }}>
          <Icon name="bookmark" size={20} /><View style={{ flex: 1 }}><Text style={s.rowTitle}>{col}</Text>
          <Text style={s.rowSub}>{saved.size} saved reels (sample)</Text></View><Text style={{ color: MUTED }}>›</Text></Pressable>)}
    </Sheet>}

    {!kids && sheet === 'fanclub' && <Sheet title={`${pc.handle} Fan Club`} onClose={() => setSheet(null)}>
      {(() => { const club = clubOf(pc.handle), member = joinedClubs.has(pc.handle); return <>
        <View style={s.earnCard}><Icon name="star" size={30} color={RED} />
          <View style={{ flex: 1 }}><Text style={s.rowSub}>Monthly membership (simulated)</Text><Text style={s.earnBig}>{money(club.price)}<Text style={{ fontSize: 16, color: MUTED }}>/mo</Text></Text>
          <Text style={s.rowSub}>{club.members.toLocaleString()} members · price set by the creator</Text></View></View>
        <Text style={s.section}>Member perks</Text>
        {club.perks.map(p => <View key={p} style={s.perkRow}><Icon name="check" size={18} color={RED} /><Text style={[s.rowTitle, { flex: 1 }]}>{p}</Text></View>)}
        <Text style={s.section}>Members-only content</Text>
        {club.memberContent.map(t =>
          <View key={t} style={s.exclusiveRow}><Icon name={member ? 'play' : 'lock'} size={20} color={RED} />
            <View style={{ flex: 1 }}><Text style={s.rowTitle}>{t}</Text><Text style={s.rowSub}>{member ? 'Unlocked for members — tap Join area below to manage' : 'Join the fan club to unlock'}</Text></View></View>)}
        <Text style={s.section}>Where the money goes (simulated)</Text>
        <SplitBreakdown gross={club.price} channel="store" creatorLabel={`${pc.handle} receives per member (80% after fees)`} />
        <Text style={s.fine}>{FEE_POLICY_TEXT}</Text>
        <Pressable style={[s.primaryBtn, member && s.ghostBtn]} onPress={() => joinClub(pc.handle)}>
          <Text style={member ? s.ghostBtnText : s.primaryBtnText}>{member ? 'Cancel Membership (simulated)' : `Join Fan Club · ${money(club.price)}/mo`}</Text></Pressable>
        <Text style={s.fine}>Simulated membership — no real subscription or charge. Fan clubs do NOT require Red Star. Membership never buys algorithmic priority or extra views.</Text>
      </>; })()}
    </Sheet>}

    {!kids && sheet === 'exclusive' && selectedExclusive && <Sheet title="Paid Exclusive" onClose={() => setSheet(null)}>
      <Thumb uri={selectedExclusive.poster} seed={selectedExclusive.id} style={s.exclusiveHero} />
      <Text style={[s.rowTitle, { fontSize: 19, marginTop: 14 }]}>{selectedExclusive.title}</Text>
      <Text style={s.rowSub}>{selectedExclusive.creator} · {selectedExclusive.kind} exclusive · sold directly by the creator</Text>
      <SplitBreakdown gross={selectedExclusive.price} channel="store" creatorLabel={`${selectedExclusive.creator} receives (80% after fees)`} />
      <Text style={s.fine}>{FEE_POLICY_TEXT}</Text>
      <Pressable style={s.primaryBtn} onPress={() => buyExclusive(selectedExclusive)}>
        <Text style={s.primaryBtnText}>{unlocked.has(selectedExclusive.id) ? '▶ Watch Sample Exclusive' : `Buy Simulated Access · ${money(selectedExclusive.price)}`}</Text></Pressable>
      <Text style={s.fine}>Simulated purchase — no real money moves. Paid exclusives do NOT require Red Star. Purchased exclusives stay in your Creator Business purchases.</Text>
    </Sheet>}

    {!kids && sheet === 'product' && selectedProduct && <Sheet title="Product information" onClose={() => setSheet(null)}>
      <Thumb uri={selectedProduct.image} seed={selectedProduct.id} style={s.exclusiveHero} />
      <View style={s.disclosureCard}><Text style={s.disclosureLabel}>{disclosureLabel(selectedProduct.disclosure).toUpperCase()} · SIMULATED SAMPLE</Text>
        <Text style={s.rowSub}>{isSponsored(selectedProduct.disclosure) ? 'This is a sponsored promotion and is labeled clearly. It was not inserted into the regular feed as an ad.' : 'This is creator product information, separate from video playback.'} No guaranteed earnings, no paid reach, and no automatic redirect.</Text></View>
      <Text style={[s.rowTitle, { fontSize: 20, marginTop: 14 }]}>{selectedProduct.name}</Text>
      <Text style={s.rowSub}>{selectedProduct.creator}{selectedProduct.brand ? ` · ${selectedProduct.brand}` : ''} · {selectedProduct.collection}{selectedProduct.priceLabel ? ` · ${selectedProduct.priceLabel}` : ''}</Text>
      <Text style={[s.rowSub, { marginTop: 10 }]}>{selectedProduct.description}</Text>
      <Text style={[s.rowSub, { marginTop: 10 }]}>Seller link (simulated): {selectedProduct.link}</Text>
      <Pressable style={s.primaryBtn} onPress={() => openProductLink(selectedProduct)} accessibilityLabel={`Open seller website for ${selectedProduct.name}, simulated sample link`}>
        <Text style={s.primaryBtnText}>View on Seller Website</Text></Pressable>
      <Pressable style={s.ghostBtn} onPress={() => setSheet('productReport')} accessibilityLabel={`Report promotion for ${selectedProduct.name}`}>
        <Text style={[s.ghostBtnText, { color: RED }]}>Report Promotion</Text></Pressable>
      <Text style={s.fine}>Prototype only: sample product, simulated tracking, no real purchase or payment. The seller site opens only after your explicit tap and confirmation.</Text>
    </Sheet>}

    {!kids && sheet === 'productReport' && selectedProduct && <Sheet title="Report promotion" onClose={() => setSheet('product')}>
      <Text style={s.rowSub}>Report scams, misleading promotions, prohibited products or undisclosed sponsorship. The product hides from you immediately in this prototype.</Text>
      {PROMOTION_REPORT_REASONS.map(reason =>
        <Pressable key={reason} style={s.creatorRow} onPress={() => submitProductReport(reason)} accessibilityLabel={`Report promotion: ${reason}`}>
          <Text style={[s.rowTitle, { flex: 1 }]}>{reason}</Text><Text style={s.chevron}>›</Text></Pressable>)}
    </Sheet>}

    {!kids && sheet === 'earnings' && <Sheet title="Creator Money Center" onClose={() => setSheet(null)}>
      <View style={s.earnCard}><Icon name="coins" size={30} color={RED} />
        <View><Text style={s.rowSub}>Total Earnings (simulated, net of fees)</Text><Text style={s.earnBig}>{money(totalEarnings)}</Text></View></View>
      <Pressable style={s.primaryBtn} onPress={() => { setSheet(null); setBusinessPage('earnings'); }}><Text style={s.primaryBtnText}>Open Money Center</Text></Pressable>
    </Sheet>}

    {!kids && businessPage && <View style={s.settingsOverlay}>
      <View style={s.settingsHeader}>
        <Pressable style={s.closeBtn} accessibilityLabel="Close Creator Business" onPress={() => setBusinessPage(null)}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>×</Text></Pressable>
        <Text style={s.settingsTitle}>Creator Business</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={s.settingsPage} keyboardShouldPersistTaps="handled">
        {/* Wrapping nav: all sections visible at once on narrow iPhones, no hidden horizontal scroll. */}
        <View style={s.bizTabs}>{([['earnings', 'Earnings'], ['fanclub', 'Fan Clubs'], ['exclusives', 'Exclusives'], ['promotions', 'Creator Promotions'], ['partnerships', 'Brand Partnerships'], ['redstar', 'Red Star ★']] as const).map(([k, label]) =>
          <Pressable key={k} onPress={() => setBusinessPage(k)} style={[s.bizTab, businessPage === k && s.bizTabOn]}
            accessibilityLabel={`${label} section`} accessibilityRole="tab" accessibilityState={{ selected: businessPage === k }}>
            <Text style={[s.bizTabText, businessPage === k && s.bizTabTextOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              {businessPage === k ? '✓ ' : ''}{label}</Text></Pressable>)}</View>
        <Text style={s.rowSub}>Simulated prototype — every dollar below is sample money. No real payments, subscriptions or payouts.</Text>

        {businessPage === 'earnings' && <>
          <Text style={s.section}>Earnings</Text>
          <Text style={s.rowSub}>Simulated sample balances only — no real money was earned or transferred.</Text>
          <View style={s.moneyGrid}>
            <MoneyStat label="Lifetime Earnings" amount={totalEarnings} sub="Net creator share, simulated" accent />
            <MoneyStat label="Pending Earnings" amount={pending} sub="Not yet available" />
            <MoneyStat label="Available Balance" amount={available} sub="Ready for simulated payout" />
          </View>
          <Pressable style={s.primaryBtn} onPress={cashOut} accessibilityLabel={`Cash out available simulated balance ${money(available)}`}><Text style={s.primaryBtnText}>Cash Out {money(available)} (simulated)</Text></Pressable>
          <Text style={s.section}>Earnings by source</Text>
          <Text style={s.rowSub}>Creator keeps 80% after the applicable external fee; RipGo keeps 20%. Tap a source for its fee rule.</Text>
          {[['Gifts', breakdown.gifts, 'store'], ['Fan Clubs', breakdown.fanClub, 'store'], ['Paid Exclusives', breakdown.exclusives, 'store'], ['Creator Promotions', breakdown.promotions, 'direct'], ['Brand Partnerships', breakdown.partnerships, 'direct']].map(([label, amt, channel]: any) =>
            <View key={label} style={s.moneySource}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}><Text style={s.rowTitle}>{label}</Text><Text style={s.rowSub}>Lifetime net · simulated</Text></View>
                <Text style={s.rowTitle}>{money(amt)}</Text></View>
              <FeeSummary gross={channel === 'direct' ? 250 : 0.10} channel={channel} creatorLabel={channel === 'direct' ? 'Example $250 partnership — you receive' : 'Example $0.10 in-app purchase — you receive'} />
            </View>)}
          <View style={s.disclosureCard}><Text style={s.disclosureLabel}>{redStar ? '★ RED STAR ACTIVE — GIFT ELIGIBLE' : 'RED STAR REQUIRED TO RECEIVE GIFTS'}</Text>
            <Text style={s.rowSub}>{redStar ? 'You can receive gifts from your first eligible video — no follower minimum. Fan clubs and paid exclusives never required Red Star.' : 'Free accounts cannot receive gifts yet. Join Red Star ($0.50/mo simulated) to become gift-eligible. Fan clubs and paid exclusives do NOT require Red Star, and any balance you already earned stays yours.'}</Text></View>
          <Pressable style={s.ghostBtn} onPress={() => { const m = addGiftEarning(0.50, 'Rose gift received'); if (!m) { Alert.alert('Red Star required to receive gifts', `This Rose gift was not credited and your balances did not change. Pending ${money(pending)} and available ${money(available)} stay yours. Join Red Star to receive future gifts — fan clubs and paid exclusives work without it.`, [{ text: 'Not now', style: 'cancel' }, { text: 'View Red Star', onPress: () => setBusinessPage('redstar') }]); return; } Alert.alert('Rose gift received 🌹 (simulated)', `${giftDetail(0.50)}. Your ${moneyExact(m.creator)} is now pending in the Money Center. Gifts work from your first eligible video — no follower minimum.`); }}>
            <Text style={s.ghostBtnText}>Simulate Receiving a Rose Gift ($0.50){redStar ? '' : ' — Red Star required'}</Text></Pressable>
          <Pressable style={s.ghostBtn} onPress={() => setShowMoneyHistory(!showMoneyHistory)} accessibilityState={{ expanded: showMoneyHistory }}>
            <Text style={s.ghostBtnText}>{showMoneyHistory ? 'Hide Transaction History' : 'Show Transaction History'}</Text></Pressable>
          {showMoneyHistory && <>
          <Text style={s.section}>Recent activity — gross, fee, remaining, RipGo 20%, creator 80%</Text>
          {ledger.slice(0, 10).map(l =>
            <View key={l.id} style={s.creatorRow}><View style={{ flex: 1 }}><Text style={s.rowTitle}>{l.label}</Text><Text style={s.rowSub}>{l.detail}</Text></View>
              <Text style={{ color: RED, fontWeight: '800' }}>+{money(l.amount)}</Text></View>)}
          <Text style={s.section}>Simulated payout history — no money transferred</Text>
          {payouts.map(pay =>
            <View key={pay.id} style={s.creatorRow}><Text style={[s.rowTitle, { flex: 1 }]}>{pay.label}</Text><Text style={s.rowTitle}>−{money(pay.amount)}</Text></View>)}
          <Text style={s.section}>Your simulated purchases & memberships</Text>
          {purchases.length === 0 ? <Text style={s.rowSub}>Nothing yet — gifts you send, fan clubs you join, exclusives you buy and Red Star will appear here.</Text>
            : purchases.slice(0, 10).map(pur =>
              <View key={pur.id} style={s.creatorRow}><Text style={[s.rowTitle, { flex: 1 }]}>{pur.label}</Text><Text style={s.rowTitle}>{money(pur.amount)}</Text></View>)}
          </>}
          <Text style={s.fine}>Creators should understand exactly what they earn: every line shows gross, the applicable simulated external fee, the remaining amount, RipGo's 20% and the creator's 80%. Real fee and payout terms must be documented before any real payments.</Text>
        </>}

        {businessPage === 'fanclub' && <>
          <Text style={s.section}>Fan Clubs</Text>
          <Text style={s.rowSub}>Monthly paid membership for your supporters — no Red Star required. You set your own price within platform rules ($0.99–$49.99 in this prototype). Nobody is forced to subscribe. Gifts are separate: only creators with an active Red Star can receive them.</Text>
          <View style={[s.earnCard, { marginTop: 16 }]}><Icon name="star" size={30} color={RED} />
            <View style={{ flex: 1 }}><Text style={s.rowSub}>{ownClubMembers} members (simulated)</Text><Text style={s.earnBig}>{money(ownClubPrice)}<Text style={{ fontSize: 16, color: MUTED }}>/mo</Text></Text>
            <Text style={s.rowSub}>You receive {moneyExact(splitMath(ownClubPrice, 'store').creator)} per member — 80% after the simulated 30% app-store fee</Text></View></View>
          <FeeSummary gross={ownClubPrice} channel="store" creatorLabel="You receive per member" />
          <Text style={s.fieldLabel}>Membership price (USD / month)</Text>
          <View style={s.chipRow}>{[2.99, 4.99, 9.99].map(pr =>
            <Pressable key={pr} onPress={() => { setOwnClubPrice(pr); setOwnClubPriceText(pr.toFixed(2)); }} style={[s.chip, ownClubPrice === pr && s.chipOn]}><Text style={s.chipText}>{money(pr)}</Text></Pressable>)}</View>
          <TextInput style={s.input} value={ownClubPriceText} onChangeText={setOwnClubPriceText} keyboardType="decimal-pad" placeholder="4.99" placeholderTextColor={MUTED} />
          <Pressable style={s.primaryBtn} onPress={() => {
            const v = parseFloat(ownClubPriceText);
            if (isNaN(v) || v < 0.99 || v > 49.99) { Alert.alert('Price out of range', 'Fan club prices must be between $0.99 and $49.99 in this prototype.'); return; }
            setOwnClubPrice(Math.round(v * 100) / 100); Alert.alert('Fan club price saved (simulated)', `Your fan club is now ${money(v)}/month. Existing members keep their current price until renewal in the full app.`);
          }}><Text style={s.primaryBtnText}>Save Fan Club Price</Text></Pressable>
          <Text style={s.section}>Member perks</Text>
          <Toggle label="Exclusive member videos" sub="Videos only fan club members can watch." value={ownClubPerks.exclusive} onChange={(v: boolean) => setOwnClubPerks({ ...ownClubPerks, exclusive: v })} />
          <Toggle label="Behind-the-scenes content" sub="How you make your reels." value={ownClubPerks.bts} onChange={(v: boolean) => setOwnClubPerks({ ...ownClubPerks, bts: v })} />
          <Toggle label="Special creator updates" sub="Members hear news first." value={ownClubPerks.updates} onChange={(v: boolean) => setOwnClubPerks({ ...ownClubPerks, updates: v })} />
          <Toggle label="Members-only chat" sub="A private space for supporters." value={ownClubPerks.chat} onChange={(v: boolean) => setOwnClubPerks({ ...ownClubPerks, chat: v })} />
          <Pressable style={s.ghostBtn} onPress={() => { setOwnClubMembers(ownClubMembers + 1); const m = addEarning('fanClub', ownClubPrice, 'New fan club member', 'store'); Alert.alert('New fan club member 🎉 (simulated)', `${splitDetail(ownClubPrice, 'store')}. Your ${moneyExact(m.creator)} is now pending in the Money Center.`); }}>
            <Text style={s.ghostBtnText}>Simulate a Fan Joining</Text></Pressable>
          <Text style={s.fine}>{FEE_POLICY_TEXT} Fan club income appears in the Money Center transaction history. Membership never buys algorithmic priority.</Text>
        </>}

        {businessPage === 'exclusives' && <>
          <Text style={s.section}>Paid Exclusives</Text>
          <Text style={s.rowSub}>Sell individual exclusive videos and collections — no Red Star required. Viewers buy access; you receive 80% of what remains after the simulated 30% app-store fee — the same split as gifts and fan clubs.</Text>
          {ownExclusives.map(x =>
            <View key={x.id} style={s.creatorRow}><Icon name="lock" size={22} color={RED} />
              <View style={{ flex: 1 }}><Text style={s.rowTitle}>{x.title}</Text><Text style={s.rowSub}>{money(x.price)} · {x.sales} sales (simulated)</Text></View>
              <Pressable onPress={() => { setOwnExclusives(ownExclusives.map(y => y.id === x.id ? { ...y, sales: y.sales + 1 } : y)); const m = addEarning('exclusives', x.price, `Exclusive sale: ${x.title}`, 'store'); Alert.alert('Exclusive sold 🎬 (simulated)', `${splitDetail(x.price, 'store')}. Your ${moneyExact(m.creator)} is now pending in the Money Center.`); }}>
                <Text style={[s.link, { marginTop: 0 }]}>Simulate sale</Text></Pressable></View>)}
          <Text style={s.section}>List a new exclusive</Text>
          <TextInput style={s.input} value={newExclusiveTitle} onChangeText={setNewExclusiveTitle} placeholder="Exclusive title or collection name" placeholderTextColor={MUTED} maxLength={80} />
          <View style={s.chipRow}>{[0.99, 2.99, 4.99, 9.99].map(pr =>
            <Pressable key={pr} onPress={() => setNewExclusivePrice(pr)} style={[s.chip, newExclusivePrice === pr && s.chipOn]}><Text style={s.chipText}>{money(pr)}</Text></Pressable>)}</View>
          <FeeSummary gross={newExclusivePrice} channel="store" creatorLabel="You receive per sale" />
          <Pressable style={s.primaryBtn} onPress={() => {
            if (!newExclusiveTitle.trim()) { Alert.alert('Give it a title first'); return; }
            setOwnExclusives([{ id: 'own' + Date.now(), title: newExclusiveTitle.trim(), price: newExclusivePrice, sales: 0 }, ...ownExclusives]);
            setNewExclusiveTitle(''); Alert.alert('Exclusive listed (simulated)', `“${newExclusiveTitle.trim()}” is for sale at ${money(newExclusivePrice)}. Buyers unlock it instantly; sales land in the Money Center.`);
          }}><Text style={s.primaryBtnText}>List Simulated Exclusive · {money(newExclusivePrice)}</Text></Pressable>
          <Text style={s.section}>Exclusives you bought</Text>
          {EXCLUSIVES.filter(x => unlocked.has(x.id)).length === 0 ? <Text style={s.rowSub}>None yet — buy one from a creator's profile and it will live here.</Text>
            : EXCLUSIVES.filter(x => unlocked.has(x.id)).map(x =>
              <Pressable key={x.id} style={s.exclusiveRow} onPress={() => buyExclusive(x)}>
                <Thumb uri={thumbOf(x.poster)} seed={x.id} style={s.exclusiveThumb} />
                <View style={{ flex: 1 }}><Text style={s.rowTitle}>{x.title}</Text><Text style={s.rowSub}>{x.creator} · unlocked</Text></View>
                <Icon name="play" size={20} color={RED} /></Pressable>)}
        </>}

        {businessPage === 'promotions' && <>
          <Text style={s.section}>Creator Promotions</Text>
          <Text style={s.rowSub}>Make money without turning RipGo into an advertising machine. Viewers watch ad-free: no commercials before videos, no interruptions, no pop-ups, no forced ads between videos, no sponsored videos secretly inserted into the regular feed, no automatic redirects, and no paid algorithmic boosts or pay-for-reach.</Text>
          <View style={s.disclosureCard}><Text style={s.disclosureLabel}>VOLUNTARY + DISCLOSED · SIMULATED</Text>
            <Text style={s.rowSub}>Attach product name, picture, description and seller link to your video or storefront. Product information stays separate from playback and opens only when a viewer voluntarily taps. Paid partnerships and free products must be labeled Sponsored. Promotions stay out of Kids Mode. Earnings are never guaranteed.</Text></View>
          <Text style={s.section}>Add a product to your storefront</Text>
          <TextInput style={s.input} value={promoName} onChangeText={setPromoName} placeholder="Product name" placeholderTextColor={MUTED} maxLength={80} accessibilityLabel="Product name" />
          <TextInput style={s.input} value={promoDescription} onChangeText={setPromoDescription} placeholder="Honest product description" placeholderTextColor={MUTED} maxLength={240} multiline accessibilityLabel="Product description" />
          <TextInput style={s.input} value={promoLink} onChangeText={setPromoLink} placeholder="https://seller.example/product" placeholderTextColor={MUTED} autoCapitalize="none" keyboardType="url" accessibilityLabel="Product seller link" />
          <TextInput style={s.input} value={promoCollection} onChangeText={setPromoCollection} placeholder="Storefront collection" placeholderTextColor={MUTED} maxLength={60} accessibilityLabel="Storefront collection" />
          <Text style={s.fieldLabel}>Product picture</Text>
          <View style={s.chipRow}>{PRODUCT_PICTURE_CHOICES.map(choice =>
            <Pressable key={choice.id} onPress={() => setPromoPicture(choice.image)} style={[s.chip, promoPicture === choice.image && s.chipOn]}
              accessibilityLabel={choice.label} accessibilityState={{ selected: promoPicture === choice.image }}>
              <Text style={s.chipText}>{promoPicture === choice.image ? '✓ ' : ''}{choice.label}</Text></Pressable>)}</View>
          <Thumb uri={promoPicture} seed="promo-picture-preview" style={s.exclusiveThumb} />
          <Text style={s.fieldLabel}>Disclosure</Text>
          <View style={s.chipRow}>{([['own-product', "My own product"], ['recommendation', 'Recommendation'], ['paid-partnership', 'Paid partnership'], ['free-product', 'Free product']] as [DisclosureKind, string][]).map(([kind, label]) =>
            <Pressable key={kind} onPress={() => setPromoDisclosure(kind)} style={[s.chip, promoDisclosure === kind && s.chipOn]}
              accessibilityLabel={`Disclosure ${label}`} accessibilityState={{ selected: promoDisclosure === kind }}>
              <Text style={s.chipText}>{promoDisclosure === kind ? '✓ ' : ''}{label}</Text></Pressable>)}</View>
          <Text style={s.rowSub}>Selected label: {disclosureLabel(promoDisclosure)}. Choose a sample product picture above in this prototype; production would let you upload your own picture and verify the seller link.</Text>
          {ownReels.length > 0 && <>
            <Text style={s.fieldLabel}>Attach to your demo reel (optional)</Text>
            <View style={s.chipRow}>{ownReels.slice(0, 4).map(r =>
              <Pressable key={r.id} onPress={() => setPromoReelId(promoReelId === r.id ? '' : r.id)} style={[s.chip, promoReelId === r.id && s.chipOn]}
                accessibilityLabel={`Attach product to ${r.title}`} accessibilityState={{ selected: promoReelId === r.id }}>
                <Text style={s.chipText} numberOfLines={1}>{promoReelId === r.id ? '✓ ' : ''}{r.title.slice(0, 28)}</Text></Pressable>)}</View>
          </>}
          <Pressable style={s.primaryBtn} onPress={addOwnProduct} accessibilityLabel="Add simulated product to storefront">
            <Text style={s.primaryBtnText}>Add Product to Storefront (simulated)</Text></Pressable>
          <Text style={s.section}>Your storefront collections — manage promotions</Text>
          <Text style={s.rowSub}>Tap a product to preview it. Attach it to your selected video above (or your first video), detach it, or remove it from your storefront.</Text>
          {[...collectionsForCreator(products, accountHandle, hiddenProducts), ...(accountHandle === '@you' ? [] : collectionsForCreator(products, '@you', hiddenProducts))].map(group =>
            <View key={group.collection}>
              <Text style={s.fieldLabel}>{group.collection}</Text>
              {group.products.map(product => <View key={product.id}>
                <Pressable style={s.exclusiveRow} onPress={() => openProduct(product)} accessibilityLabel={`Preview ${product.name} product information`}>
                  <Thumb uri={product.image} seed={product.id} style={s.exclusiveThumb} />
                  <View style={{ flex: 1 }}><Text style={s.disclosureLabel}>{disclosureLabel(product.disclosure).toUpperCase()}</Text>
                    <Text style={s.rowTitle}>{product.name}</Text><Text style={s.rowSub} numberOfLines={2}>{product.description}</Text></View>
                  <Text style={s.chevron}>›</Text></Pressable>
                <Text style={s.rowSub}>{reelPromotions.some(a => a.productId === product.id) ? `Attached to: ${reels.find(r => r.id === reelPromotions.find(a => a.productId === product.id)?.reelId)?.title || 'your video'} (voluntary product info)` : 'Not attached to a video'}</Text>
                <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                  <Pressable style={[s.ghostBtn, { flex: 1, marginTop: 6 }]} onPress={() => attachExistingProduct(product)} accessibilityLabel={`Attach ${product.name} to my video`}>
                    <Text style={s.ghostBtnText}>Attach to My Video</Text></Pressable>
                  {reelPromotions.some(a => a.productId === product.id) && <Pressable style={[s.ghostBtn, { flex: 1, marginTop: 6 }]} onPress={() => setReelPromotions(prev => detachProduct(prev, product.id))} accessibilityLabel={`Detach ${product.name} from video`}>
                    <Text style={s.ghostBtnText}>Detach</Text></Pressable>}
                  <Pressable style={[s.ghostBtn, { flex: 1, marginTop: 6 }]} onPress={() => removeOwnProduct(product)} accessibilityLabel={`Remove ${product.name} from storefront`}>
                    <Text style={s.ghostBtnText}>Remove</Text></Pressable>
                </View></View>)}
            </View>)}
          <Pressable style={s.ghostBtn} onPress={() => { const m = addEarning('promotions', 25, 'Creator Promotions sample commission', 'direct'); Alert.alert('Promotion earning simulated', `${splitDetail(25, 'direct')}. Your ${moneyExact(m.creator)} is pending in Money Center under Creator Promotions. This does not guarantee real sales or earnings.`); }}
            accessibilityLabel="Simulate a Creator Promotions earning">
            <Text style={s.ghostBtnText}>Simulate Promotion Earning ($25 gross)</Text></Pressable>
          <Text style={s.fine}>Creator Promotions earnings use the same transparent split where it applies: gross minus applicable external fee, then creator 80% / RipGo 20%. Gifts, stickers, fan clubs, paid exclusives, direct brand partnerships, product promotions and storefronts all remain available.</Text>
        </>}

        {businessPage === 'partnerships' && <>
          <Text style={s.section}>Brand Partnership Center</Text>
          <Text style={s.rowSub}>Simulated sample offers only — no real brands, payments or tracking. You decide what brands you work with and may accept or decline every offer. Paid partnerships and free products must be clearly labeled Sponsored, never disguised, never forced into anyone's feed, and brands cannot buy algorithmic priority or extra views. Partnership earnings track separately in Money Center.</Text>
          {PARTNERSHIP_OFFERS.map(offer =>
            <View key={offer.id} style={s.supportCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[s.rowTitle, { fontSize: 17 }]}>{offer.brand}</Text>
                <Text style={[s.rowTitle, { color: RED }]}>{money(offer.amount)}</Text></View>
              <Text style={s.disclosureLabel}>{disclosureLabel(offer.disclosure).toUpperCase()} · SIMULATED OFFER</Text>
              <Text style={s.rowSub}>Proposed payment: {money(offer.amount)} simulated gross</Text>
              <Text style={s.rowSub}>{offer.deliverable}</Text>
              <Text style={s.rowSub}>Requirements: {offer.requirements}</Text>
              <Text style={s.rowSub}>{offer.deadline}</Text>
              {!!offer.freeProduct && <Text style={s.rowSub}>Free product disclosure: {offer.freeProduct}</Text>}
              <Text style={s.rowSub}>{offer.terms}</Text>
              <FeeSummary gross={offer.amount} channel="direct" creatorLabel="You receive from this offer" />
              {partnershipStatus[offer.id] === 'Offer' && <View style={{ flexDirection: W < 400 ? 'column' : 'row', gap: 10, marginTop: 14 }}>
                <Pressable style={[s.primaryBtn, { flex: 1, marginTop: 0 }]} onPress={() => acceptPartnership(offer)}><Text style={s.primaryBtnText}>Accept Simulated Offer</Text></Pressable>
                <Pressable style={[s.ghostBtn, { flex: 1, marginTop: 0 }]} onPress={() => declinePartnership(offer)}><Text style={s.ghostBtnText}>Decline</Text></Pressable>
              </View>}
              {partnershipStatus[offer.id] === 'Accepted' && <>
                <View style={s.disclosureCard}><Text style={s.disclosureLabel}>PAID PARTNERSHIP WITH {offer.brand.toUpperCase()} — DISCLOSED</Text>
                  <Text style={s.rowSub}>Preview: your sponsored video carries this label on screen and at the start of the caption, with voluntary product information separate from playback. RipGo does not insert it into anyone's regular feed as an advertisement and never redirects viewers automatically.</Text></View>
                <Text style={[s.rowSub, { marginTop: 10 }]}>✓ Accepted (simulated) — net earnings are pending in the Money Center.</Text></>}
              {partnershipStatus[offer.id] === 'Declined' && <Text style={[s.rowSub, { marginTop: 10 }]}>Declined. No hard feelings — offers stay your choice.</Text>}
            </View>)}
          <Text style={s.fine}>{FEE_POLICY_TEXT} RipGo's regular viewing experience stays completely ad-free.</Text>
        </>}

        {businessPage === 'redstar' && <>
          <View style={{ alignItems: 'center', marginTop: 18 }}>
            <View style={[s.logoMark, { borderRadius: 36 }]}><Icon name="star" size={36} filled /></View>
            <Text style={[s.profileHandle, { fontSize: 26 }]}>Red Star Membership</Text>
            <Text style={s.rowSub}>$0.50/month · required to receive gifts · simulated in this prototype</Text>
          </View>
          <Text style={s.section}>What Red Star gives you</Text>
          {['Eligibility to receive creator gifts (required for gifts only)', 'A recognizable red-star identity next to your name', 'Special profile identity and supporter recognition', 'Member experiences and early feature previews'].map(p =>
            <View key={p} style={s.perkRow}><Icon name="star" size={18} color={RED} filled /><Text style={[s.rowTitle, { flex: 1 }]}>{p}</Text></View>)}
          <View style={s.disclosureCard}><Text style={s.disclosureLabel}>WHAT RED STAR DOES NOT DO</Text>
            <Text style={s.rowSub}>Red Star is required to receive gifts only — fan clubs and paid exclusives do NOT require it. It never buys algorithmic priority or extra views — discovery stays fair for new and smaller creators. The star shows an account passed basic security and impersonation checks; it does not falsely imply RipGo guarantees a person's content or identity beyond the checks actually performed.</Text></View>
          <FeeSummary gross={0.50} channel="store" creatorLabel="RipGo receives" redStarMode />
          <Text style={s.fine}>Red Star is required for gift eligibility only — not fan clubs, paid exclusives or brand partnerships. It is a RipGo membership, not creator earnings, so there is no creator 80% share on it.</Text>
          {!redStar && <>
            <Text style={s.section}>Basic checks before joining (simulated)</Text>
            <Toggle label="Security check" sub="Confirm your account is secured (simulated)." value={redStarChecks.security} onChange={(v: boolean) => setRedStarChecks({ ...redStarChecks, security: v })} />
            <Toggle label="Impersonation check" sub="Confirm this account is really you and not impersonating someone (simulated)." value={redStarChecks.impersonation} onChange={(v: boolean) => setRedStarChecks({ ...redStarChecks, impersonation: v })} />
            <Toggle label="I understand the star's limits" sub="Identity and recognition only — no guaranteed content, identity or extra views." value={redStarChecks.understand} onChange={(v: boolean) => setRedStarChecks({ ...redStarChecks, understand: v })} />
            <Pressable style={[s.primaryBtn, !(redStarChecks.security && redStarChecks.impersonation && redStarChecks.understand) && s.primaryBtnDisabled]} onPress={() => {
              if (!(redStarChecks.security && redStarChecks.impersonation && redStarChecks.understand)) { Alert.alert('Finish the basic checks first', 'Security, impersonation and understanding checks are required before Red Star activates.'); return; }
              setRedStar(true); giftBackend.setRedStarActive('@you', true); recordPurchase('Red Star Membership — monthly', 0.50);
              Alert.alert('Welcome to Red Star ★ (simulated)', 'Your red star now shows next to your name and you are eligible to receive gifts. $0.50/month simulated — no real charge, and no algorithmic priority.');
            }}><Text style={s.primaryBtnText}>Join Simulated Red Star · $0.50/mo</Text></Pressable>
          </>}
          {redStar && <>
            <View style={[s.earnCard, { marginTop: 18 }]}><Icon name="star" size={28} color={RED} filled />
              <View style={{ flex: 1 }}><Text style={s.rowTitle}>Red Star active ★</Text><Text style={s.rowSub}>{accountHandle} · $0.50/month simulated · gift-eligible · supporter recognition on</Text></View></View>
            <Text style={s.fine}>Cancelling stops future gift eligibility only. Your pending {money(pending)}, available {money(available)}, earnings history and payout history stay exactly as they are, and fan clubs and paid exclusives keep working without Red Star.</Text>
            <Pressable style={s.ghostBtn} onPress={() => { setRedStar(false); giftBackend.setRedStarActive('@you', false); setRedStarChecks({ security: false, impersonation: false, understand: false }); Alert.alert('Red Star cancelled (simulated)', `Your star is removed and you can no longer receive new gifts until you rejoin. Your balances are kept: pending ${money(pending)}, available ${money(available)}. Fan clubs and paid exclusives keep working. No real subscription existed.`); }}>
              <Text style={s.ghostBtnText}>Cancel Red Star</Text></Pressable>
          </>}
          <Text style={s.fine}>Viewers can support Red Star creators with gifts. Creators need Red Star to receive gifts only; fan clubs and paid exclusives work without it. Cancelling stops future gift eligibility but keeps every balance already earned.</Text>
        </>}
      </ScrollView>
    </View>}

    {!kids && settingsPage && <View style={s.settingsOverlay}>
      <View style={s.settingsHeader}>
        <Pressable style={s.closeBtn} accessibilityLabel={settingsPage === 'main' ? 'Close Settings' : 'Back to Settings'}
          onPress={() => settingsPage === 'main' ? setSettingsPage(null) : setSettingsPage('main')}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>{settingsPage === 'main' ? '×' : '‹'}</Text></Pressable>
        <Text style={s.settingsTitle}>{settingsPage === 'main' ? 'Settings & Account'
          : settingsPage === 'account' ? 'Account Settings' : settingsPage === 'edit' ? 'Edit Profile'
          : settingsPage === 'privacy' ? 'Privacy and Security' : settingsPage === 'notifications' ? 'Notification Settings'
          : settingsPage === 'recommendations' ? 'Recommendation Preferences' : settingsPage === 'help' ? 'Help and Support' : 'Delete Account'}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={s.settingsPage} keyboardShouldPersistTaps="handled">
        {settingsPage === 'main' && <>
          <Pressable style={s.accountCard} onPress={() => openSettings('edit')} accessibilityLabel="Your account, edit profile">
            <Thumb uri={thumbOf(creatorOf('@you').avatar)} seed="you" style={s.avatarMd} />
            <View style={{ flex: 1 }}><Text style={s.rowTitle}>{accountName}</Text>
              <Text style={s.rowSub}>{accountHandle}{email ? ' · ' + email : ''}</Text></View>
            <Text style={s.chevron}>›</Text></Pressable>
          <Text style={s.section}>Account</Text>
          <SettingRow icon="user" title="Account Settings" sub="Username, email, password, connected accounts" onPress={() => openSettings('account')} />
          <SettingRow icon="edit" title="Edit Profile" sub="Name, username and bio" onPress={() => openSettings('edit')} />
          <SettingRow icon="shield" title="Privacy and Security" sub="Private account, comments, messages, blocked creators" onPress={() => openSettings('privacy')} />
          <Text style={s.section}>Preferences</Text>
          <SettingRow icon="bell" title="Notification Settings" sub="Likes, comments, follows and gifts" onPress={() => openSettings('notifications')} />
          <SettingRow icon="sliders" title="Recommendation Preferences" sub="What RipGo learns and shows you" onPress={() => openSettings('recommendations')} />
          <SettingRow icon="shield" title="Kids Safety & Parent Controls" sub="Prototype approval queue, parent collection, categories, viewing activity" onPress={() => { setSettingsPage(null); setSafetyOpen(true); setSafetyUnlocked(false); setSafetyPin(''); setSafetyError(''); }} />
          <Text style={s.section}>Creator Business</Text>
          <SettingRow icon="coins" title="Creator Money Center" sub="Gifts, fan club, exclusives, partnerships, payouts" onPress={() => { setSettingsPage(null); setBusinessPage('earnings'); }} />
          <SettingRow icon="star" title={redStar ? 'Red Star Member ★' : 'Red Star Membership'} sub={redStar ? 'Active · $0.50/month simulated' : '$0.50/month · required to receive gifts'} onPress={() => { setSettingsPage(null); setBusinessPage('redstar'); }} />
          <SettingRow icon="help" title="Help and Support" sub="Answers and contacting RipGo" onPress={() => openSettings('help')} />
          <Pressable style={[s.logoutBtn, { marginTop: 30 }]} onPress={doLogout} accessibilityLabel="Log Out">
            <Icon name="logout" size={20} color={RED} /><Text style={s.logoutText}>Log Out</Text></Pressable>
          <SettingRow icon="trash" title="Delete Account" sub="Permanently delete your RipGo account" danger onPress={() => openSettings('delete')} />
          <Text style={s.fine}>RipGo is ad-free. No advertisements or disguised sponsored posts. Prototype — account changes are simulated on this phone only.</Text>
        </>}

        {settingsPage === 'account' && <>
          <Text style={s.fieldLabel}>Username</Text>
          <TextInput style={s.input} value={draftHandle} onChangeText={setDraftHandle} autoCapitalize="none" placeholder="username" placeholderTextColor={MUTED} />
          <Text style={s.fieldLabel}>Email</Text>
          <TextInput style={s.input} value={draftEmail} onChangeText={setDraftEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" placeholderTextColor={MUTED} />
          <Pressable style={s.primaryBtn} onPress={saveProfile}><Text style={s.primaryBtnText}>Save Account Settings</Text></Pressable>
          <Text style={s.section}>Security</Text>
          <SettingRow icon="lock" title="Change Password" sub="Simulated in this prototype" onPress={() => Alert.alert('Change Password (sample)', 'In the full app you confirm your current password, then set a new one. Nothing was changed here.')} />
          <Toggle label="Two-factor authentication" sub="Extra code at sign-in. Simulated toggle." value={twoFactor} onChange={setTwoFactor} />
          <Text style={s.section}>Connected accounts</Text>
          <SettingRow icon="check" title="Apple" sub="Available at sign-in" onPress={() => Alert.alert('Apple sign-in (sample)', 'Connecting accounts is simulated in the prototype.')} />
          <SettingRow icon="check" title="Google" sub="Available at sign-in" onPress={() => Alert.alert('Google sign-in (sample)', 'Connecting accounts is simulated in the prototype.')} />
        </>}

        {settingsPage === 'edit' && <>
          <View style={{ alignItems: 'center', marginBottom: 6 }}>
            <Thumb uri={thumbOf(creatorOf('@you').avatar)} seed="you" style={s.avatarLg} />
            <Pressable onPress={() => Alert.alert('Change photo (sample)', 'Photo picking is simulated in the prototype.')}><Text style={s.link}>Change profile photo</Text></Pressable>
          </View>
          <Text style={s.fieldLabel}>Display name</Text>
          <TextInput style={s.input} value={draftName} onChangeText={setDraftName} placeholder="Your name" placeholderTextColor={MUTED} maxLength={40} />
          <Text style={s.fieldLabel}>Username</Text>
          <TextInput style={s.input} value={draftHandle} onChangeText={setDraftHandle} autoCapitalize="none" placeholder="username" placeholderTextColor={MUTED} maxLength={30} />
          <Text style={s.fieldLabel}>Bio</Text>
          <TextInput style={[s.input, { minHeight: 84, textAlignVertical: 'top' }]} value={draftBio} onChangeText={setDraftBio} placeholder="Tell people about your reels…" placeholderTextColor={MUTED} multiline maxLength={160} />
          <Text style={s.captionCount}>{draftBio.length}/160</Text>
          <Pressable style={s.primaryBtn} onPress={saveProfile}><Text style={s.primaryBtnText}>Save Profile</Text></Pressable>
        </>}

        {settingsPage === 'privacy' && <>
          <Toggle label="Private account" sub="Only approved followers can watch your reels." value={privateAccount} onChange={setPrivateAccount} />
          <Toggle label="Show my activity status" sub="Let people you follow see when you are active." value={showActivity} onChange={setShowActivity} />
          <Toggle label="Suggest my account to others" sub="Appear in creator discovery." value={discoverable} onChange={setDiscoverable} />
          <Toggle label="Two-factor authentication" sub="Extra code at sign-in. Simulated toggle." value={twoFactor} onChange={setTwoFactor} />
          <Text style={s.section}>Who can interact</Text>
          <SettingRow icon="comment" title="Who can comment" sub={commentAudience} onPress={() => setCommentAudience(commentAudience === 'Everyone' ? 'Followers' : commentAudience === 'Followers' ? 'Nobody' : 'Everyone')} />
          <SettingRow icon="mail" title="Who can message me" sub={messageAudience} onPress={() => setMessageAudience(messageAudience === 'Everyone' ? 'Followers' : messageAudience === 'Followers' ? 'Nobody' : 'Everyone')} />
          <Text style={s.section}>Blocked creators</Text>
          {blocked.size === 0 ? <Text style={s.rowSub}>None blocked. Blocked creators disappear from your feeds.</Text> : [...blocked].map(h =>
            <View key={h} style={s.creatorRow}><Text style={[s.rowTitle, { flex: 1 }]}>{h}</Text>
              <Pressable onPress={() => toggleSet(blocked, setBlocked, h)}><Text style={[s.link, { marginTop: 0 }]}>Unblock</Text></Pressable></View>)}
          <Text style={s.section}>Your data</Text>
          <SettingRow icon="upload" title="Download my data" sub="Simulated export" onPress={() => Alert.alert('Download my data (sample)', 'In the full app RipGo prepares a copy of your account data to download.')} />
          <Text style={s.fine}>Kids Mode stays protected: no gifts, comments, messages or creating, and a parent PIN is required to exit.</Text>
        </>}

        {settingsPage === 'notifications' && <>
          <Toggle label="Pause all notifications" sub="Silence everything until you turn this off." value={notifs.paused} onChange={(v: boolean) => setNotifs({ ...notifs, paused: v })} />
          <Toggle label="Likes" sub="When someone likes your reel." value={notifs.likes} onChange={(v: boolean) => setNotifs({ ...notifs, likes: v })} />
          <Toggle label="Comments and replies" value={notifs.comments} onChange={(v: boolean) => setNotifs({ ...notifs, comments: v })} />
          <Toggle label="New followers" value={notifs.follows} onChange={(v: boolean) => setNotifs({ ...notifs, follows: v })} />
          <Toggle label="Gifts and earnings" sub="Creator gift activity. Simulated in this prototype." value={notifs.gifts} onChange={(v: boolean) => setNotifs({ ...notifs, gifts: v })} />
          <Toggle label="Activity updates" sub="Views and milestones on your reels." value={notifs.activity} onChange={(v: boolean) => setNotifs({ ...notifs, activity: v })} />
          <Text style={s.fine}>Notification choices apply in this prototype session. RipGo never sends ad notifications — there are no ads.</Text>
        </>}

        {settingsPage === 'recommendations' && <>
          <Toggle label="Learn from my viewing" sub="Recommendations adapt to what you watch and like. No forced interest picks at signup." value={learn} onChange={setLearn} />
          <Toggle label="Show me less AI" sub="AI Reels stay in their own feed either way." value={lessAI} onChange={setLessAI} />
          <Toggle label="Show me less Real" sub="Real Reels stay in their own feed either way." value={lessReal} onChange={setLessReal} />
          <Toggle label="Kids daily time limit" sub="Parent control for RipGo Kids." value={kidsLimit} onChange={setKidsLimit} />
          <SettingRow icon="help" title="Why am I seeing this?" sub="How a recommendation was chosen" onPress={() => Alert.alert('Why am I seeing this?', 'Sample answer: you watched similar reels to the end and follow creators like this. Turn off “Learn from my viewing” anytime.')} />
          <SettingRow icon="trash" title="Reset what RipGo learned" sub="Clear learned viewing history" onPress={() => Alert.alert('Reset recommendations (sample)', 'Your learned viewing history would be cleared in the full app.')} />
          <Text style={s.fine}>AI Reels and Real Reels always stay clearly separated, whatever you choose here. Fair discovery: paying for a Red Star, a fan club, or anything else never buys algorithmic priority or extra views — new and smaller creators get real discovery slots.</Text>
        </>}

        {settingsPage === 'help' && <>
          {[
            ['How do AI Reels and Real Reels stay separate?', 'Every reel must be labeled AI or Real when it is published, and each feed only shows its own kind.'],
            ['How do creator gifts work?', 'Creators need an active Red Star to receive gifts, then can receive from their first eligible video — no follower minimum. Fan clubs and paid exclusives do not require Red Star. Cancelling Red Star stops future gift eligibility but keeps balances already earned. Gifts in this prototype are simulated; no real money moves.'],
            ['How does Kids Mode work?', 'A parent enters a PIN to start and exit. Kids see only moderation-approved reels that pass parent controls, with no gifts, comments, messages or creating. In this prototype the approval pipeline is a labeled simulation, not live moderation.'],
            ['Are there ads on RipGo?', 'No. RipGo is completely ad-free, with no disguised sponsored posts.'],
            ['How do fan clubs and exclusives work?', 'Creators set their own fan-club price and can sell exclusive videos or collections. Supporters can also just send gifts — nobody is forced to subscribe. All of it is simulated in this prototype.'],
            ['What is the Red Star?', 'A $0.50/month membership required to receive gifts (fan clubs and exclusives do not require it), with with a red-star identity and supporter recognition, after basic security and impersonation checks. It never buys algorithmic priority, and it does not guarantee a person’s content or identity beyond the checks actually performed.'],
            ['How do brand partnerships work?', 'Creators work directly with businesses and must clearly disclose every paid partnership. Partnerships are never disguised sponsored posts and are never inserted into the regular feed as ads.'],
            ['How do I report or block someone?', 'Open Share on a reel, then Report / Block creator. Unblock anytime in Settings → Privacy and Security.'],
          ].map(([q, a]) => <SettingRow key={q} icon="help" title={q} onPress={() => Alert.alert(q, a)} />)}
          <Text style={s.section}>Contact support</Text>
          <TextInput style={[s.input, { minHeight: 96, textAlignVertical: 'top' }]} value={supportText} onChangeText={setSupportText} placeholder="Tell us what happened…" placeholderTextColor={MUTED} multiline maxLength={500} />
          <Pressable style={[s.primaryBtn, !supportText.trim() && s.primaryBtnDisabled]} onPress={() => {
            if (!supportText.trim()) { Alert.alert('Write a message first'); return; }
            setSupportText(''); Alert.alert('Message sent (sample)', 'Support messages are simulated in the prototype. Nothing was sent anywhere.');
          }}><Text style={s.primaryBtnText}>Send to Support</Text></Pressable>
        </>}

        {settingsPage === 'delete' && <>
          <View style={s.dangerCard}>
            <Icon name="trash" size={30} color={RED} />
            <Text style={[s.rowTitle, { fontSize: 18 }]}>Delete {accountHandle}?</Text>
            <Text style={s.rowSub}>This permanently deletes your account, reels, collections and earnings history in the full app. It cannot be undone. In this prototype it is simulated and only returns you to the welcome screen.</Text>
          </View>
          <Text style={s.fieldLabel}>Type DELETE to confirm</Text>
          <TextInput style={s.input} value={deleteText} onChangeText={setDeleteText} autoCapitalize="characters" placeholder="DELETE" placeholderTextColor={MUTED} />
          <Pressable style={[s.dangerBtn, deleteText !== 'DELETE' && s.primaryBtnDisabled]} accessibilityState={{ disabled: deleteText !== 'DELETE' }} onPress={() => {
            if (deleteText !== 'DELETE') { Alert.alert('Type DELETE first', 'This protects you from deleting by accident.'); return; }
            Alert.alert('Delete account?', 'Last check — this is simulated in the prototype.', [
              { text: 'Keep My Account', style: 'cancel' },
              { text: 'Delete Account', style: 'destructive', onPress: () => { setSettingsPage(null); setDeleteText(''); setProfileOf(null); setTab('Home'); setScreen('welcome'); Alert.alert('Account deleted (sample)', 'No real account existed or was deleted.'); } },
            ]);
          }}><Text style={s.primaryBtnText}>Delete My Account</Text></Pressable>
          <Pressable style={s.ghostBtn} onPress={() => setSettingsPage('main')}><Text style={s.ghostBtnText}>Keep My Account</Text></Pressable>
        </>}
      </ScrollView>
    </View>}
  </View>;
}
function Stat({ n, l }: any) { return <View style={{ alignItems: 'center', minWidth: 76 }}><Text style={s.statN}>{n}</Text><Text style={s.rowSub}>{l}</Text></View>; }

const glow = { shadowColor: RED, shadowOpacity: .55, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 6 } as const;
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  welcome: { paddingHorizontal: 24, paddingTop: 64, paddingBottom: 44, alignItems: 'center' },
  logoMark: { width: 72, height: 72, borderRadius: 20, backgroundColor: RED, alignItems: 'center', justifyContent: 'center', ...glow },
  logo: { color: '#fff', fontSize: 52, fontWeight: '900', letterSpacing: -2, marginTop: 18 },
  tagline: { color: MUTED, fontWeight: '600', fontSize: 13, letterSpacing: 1.6, marginTop: 8, textTransform: 'uppercase' },
  heroCard: { width: '100%', marginTop: 28, marginBottom: 8, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
  heroImg: { width: '100%', height: 200 },
  heroText: { color: '#fff', fontSize: 18, fontWeight: '800', letterSpacing: -.3, textAlign: 'center', paddingTop: 16 },
  heroSub: { color: MUTED, fontSize: 14, textAlign: 'center', padding: 8, paddingBottom: 18 },
  primaryBtnWide: { width: '100%', backgroundColor: RED, borderRadius: 14, paddingVertical: 17, alignItems: 'center', marginTop: 16 },
  darkBtn: { width: '100%', backgroundColor: '#161618', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 10, borderWidth: 1, borderColor: LINE },
  darkBtnText: { color: '#fff', fontWeight: '700', fontSize: 16, letterSpacing: -.2 },
  ghostBtn: { width: '100%', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
  ghostBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  kidsBtn: { width: '100%', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: 'rgba(255,30,45,.6)', backgroundColor: 'rgba(255,30,45,.08)' },
  kidsBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  fine: { color: MUTED, fontSize: 12, textAlign: 'center', marginTop: 16, lineHeight: 17 },
  formCard: { width: '100%', marginTop: 20, backgroundColor: CARD, borderRadius: 20, borderWidth: 1, borderColor: LINE, padding: 20 },
  formTitle: { color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -.4, marginBottom: 6 },
  input: { backgroundColor: '#0a0a0c', borderWidth: 1, borderColor: LINE, borderRadius: 12, color: '#fff', paddingHorizontal: 16, paddingVertical: 15, marginTop: 12, fontSize: 16 },
  primaryBtn: { backgroundColor: RED, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 20, alignItems: 'center', marginTop: 16, ...glow },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 16, letterSpacing: -.2 },
  link: { color: RED, fontWeight: '700', textAlign: 'center', marginTop: 16, fontSize: 15 },
  header: { paddingTop: 54, paddingBottom: 12, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: BG },
  headerLogo: { color: '#fff', fontSize: 26, fontWeight: '900', letterSpacing: -1 },
  headerPill: { borderWidth: 1, borderColor: 'rgba(255,30,45,.55)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: 'rgba(255,30,45,.10)' },
  headerPillText: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  feedTabs: { position: 'absolute', top: 10, left: 16, right: 16, zIndex: 5, flexDirection: 'row', justifyContent: 'center', gap: 22 },
  feedTab: { paddingHorizontal: 4, paddingVertical: 8, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  feedTabOn: { borderBottomColor: RED },
  feedTabText: { color: 'rgba(255,255,255,.72)', fontWeight: '700', fontSize: 16, letterSpacing: -.2, textShadowColor: 'rgba(0,0,0,.75)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  pauseBadge: { position: 'absolute', alignSelf: 'center', top: '42%', width: 68, height: 68, borderRadius: 34, backgroundColor: 'rgba(0,0,0,.55)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,.5)' },
  kindBadge: { position: 'absolute', top: 54, left: 16, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  kindAI: { backgroundColor: RED, ...glow },
  kindReal: { backgroundColor: '#fff' },
  kindText: { color: '#fff', fontWeight: '900', fontSize: 11, letterSpacing: 1.2 },
  caption: { position: 'absolute', left: 16, right: 84, bottom: 22 },
  avatarSm: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: '#fff' },
  creatorName: { color: '#fff', fontWeight: '800', fontSize: 17, letterSpacing: -.3, textShadowColor: 'rgba(0,0,0,.9)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  followPill: { backgroundColor: RED, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
  followingPill: { backgroundColor: 'rgba(0,0,0,.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,.55)' },
  followPillText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  captionTitle: { color: '#fff', fontSize: 16, fontWeight: '600', lineHeight: 22, marginTop: 10, textShadowColor: 'rgba(0,0,0,.92)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  captionTags: { color: '#fff', fontSize: 14, fontWeight: '600', marginTop: 4, textShadowColor: 'rgba(0,0,0,.92)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  rail: { position: 'absolute', right: 10, bottom: 22, alignItems: 'center', gap: 20 },
  railBtn: { width: 48, alignItems: 'center', justifyContent: 'center', gap: 3 },
  railBtnSmall: { width: 44, opacity: .95 },
  railLabel: { color: '#fff', fontSize: 12, fontWeight: '700', textShadowColor: 'rgba(0,0,0,.92)', textShadowRadius: 7, textShadowOffset: { width: 0, height: 1 } },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 },
  emptyTitle: { color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -.4, textAlign: 'center' },
  page: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 36 },
  pageTitle: { color: '#fff', fontSize: 30, fontWeight: '900', letterSpacing: -1, marginBottom: 14 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16, marginBottom: 16 },
  chip: { borderWidth: 1, borderColor: LINE, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: CARD },
  chipOn: { backgroundColor: RED, borderColor: RED },
  chipText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  section: { color: '#fff', fontSize: 18, fontWeight: '800', letterSpacing: -.4, marginTop: 24, marginBottom: 6 },
  creatorRow: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, marginTop: 10 },
  avatarMd: { width: 48, height: 48, borderRadius: 24 },
  rowTitle: { color: '#fff', fontWeight: '700', fontSize: 15, lineHeight: 20, letterSpacing: -.2 },
  rowSub: { color: MUTED, fontSize: 13, lineHeight: 18, marginTop: 2 },
  createCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 20, marginTop: 12 },
  createTitle: { color: '#fff', fontSize: 17, fontWeight: '800', letterSpacing: -.3 },
  kindPick: { flex: 1, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 20, alignItems: 'center', gap: 6 },
  kindPickOn: { backgroundColor: 'rgba(255,30,45,.10)', borderColor: RED, borderWidth: 1.5 },
  kindPickText: { color: '#fff', fontSize: 17, fontWeight: '800', letterSpacing: -.3, marginTop: 4 },
  notifRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 16, padding: 16, marginTop: 10 },
  notifUnread: { borderColor: 'rgba(255,30,45,.65)', backgroundColor: CARD2 },
  unreadDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: RED },
  avatarLg: { width: 104, height: 104, borderRadius: 52, borderWidth: 2.5, borderColor: RED, ...glow },
  profileHandle: { color: '#fff', fontSize: 22, fontWeight: '900', letterSpacing: -.5, marginTop: 14 },
  statsRow: { flexDirection: 'row', marginTop: 16 },
  statN: { color: '#fff', fontSize: 18, fontWeight: '900' },
  bio: { color: '#d4d4d8', fontSize: 14, textAlign: 'center', marginTop: 14, lineHeight: 20 },
  earningsTeaser: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: CARD2, borderWidth: 1, borderColor: 'rgba(255,30,45,.6)', borderRadius: 18, padding: 18, marginTop: 22 },
  earnAmt: { color: '#fff', fontSize: 19, fontWeight: '900' },
  profileTabs: { flexDirection: 'row', marginTop: 22, marginBottom: 16, borderBottomWidth: 1, borderBottomColor: LINE },
  profileTab: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  profileTabOn: { borderBottomWidth: 3, borderBottomColor: RED },
  profileTabText: { color: MUTED, fontWeight: '800', fontSize: 15 },
  tabBar: { flexDirection: 'row', backgroundColor: '#000', borderTopWidth: 1, borderTopColor: LINE, paddingTop: 10, paddingBottom: 26 },
  tabBtn: { flex: 1, alignItems: 'center', gap: 3 },
  tabLabel: { color: MUTED, fontSize: 11, fontWeight: '700' },
  createTab: { width: 46, height: 34, borderRadius: 11, backgroundColor: RED, alignItems: 'center', justifyContent: 'center', ...glow },
  badge: { position: 'absolute', top: -5, right: '24%', backgroundColor: RED, borderRadius: 999, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  sheetWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,.72)', zIndex: 50, elevation: 50 },
  sheet: { backgroundColor: '#0c0c0e', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: LINE, padding: 20, paddingBottom: 36, maxHeight: '88%' },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sheetTitle: { color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: -.4, flex: 1 },
  closeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: CARD2, borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center' },
  commentRow: { backgroundColor: CARD, borderRadius: 14, borderWidth: 1, borderColor: LINE, padding: 14, marginTop: 10, gap: 4 },
  giftGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  giftCard: { width: (W - 60) / 3, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 16, padding: 16, alignItems: 'center', gap: 4 },
  giftCardOn: { borderColor: RED, backgroundColor: 'rgba(255,30,45,.12)' },
  earnCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: CARD2, borderWidth: 1, borderColor: 'rgba(255,30,45,.6)', borderRadius: 18, padding: 20 },
  earnBig: { color: '#fff', fontSize: 32, fontWeight: '900', letterSpacing: -.8 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 16, padding: 16, marginTop: 10 },
  toggle: { width: 52, height: 31, borderRadius: 16, backgroundColor: '#27272a', padding: 3 },
  toggleOn: { backgroundColor: RED },
  toggleDot: { width: 25, height: 25, borderRadius: 13, backgroundColor: '#fff' },
  toggleDotOn: { alignSelf: 'flex-end' },
  verified: { width: 18, height: 18, borderRadius: 9, backgroundColor: RED, alignItems: 'center', justifyContent: 'center' },
  railIconShadow: { shadowColor: '#000', shadowOpacity: .75, shadowRadius: 6, shadowOffset: { width: 0, height: 1 } },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, marginHorizontal: -20 },
  tile: { width: (W - 6) / 3, aspectRatio: .72, backgroundColor: CARD2, overflow: 'hidden' },
  tileImg: { width: '100%', height: '100%' },
  tileBadge: { position: 'absolute', top: 7, left: 7, backgroundColor: RED, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 },
  tileBadgeReal: { backgroundColor: '#fff' },
  tileBadgeText: { color: '#fff', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  tileMeta: { position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  tileMetaText: { color: '#fff', fontSize: 12, fontWeight: '800', textShadowColor: 'rgba(0,0,0,.9)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  notifIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: CARD2, borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center' },
  pageSub: { color: MUTED, fontSize: 14, lineHeight: 20, marginBottom: 14 },
  createIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: 'rgba(255,30,45,.10)', borderWidth: 1, borderColor: 'rgba(255,30,45,.35)', alignItems: 'center', justifyContent: 'center' },
  createIconOn: { backgroundColor: RED, borderColor: RED },
  chevron: { color: MUTED, fontSize: 24, fontWeight: '300' },
  kindCheck: { position: 'absolute', top: 10, right: 10, width: 22, height: 22, borderRadius: 11, backgroundColor: RED, alignItems: 'center', justifyContent: 'center' },
  kindState: { color: MUTED, fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginTop: 6 },
  captionCount: { color: MUTED, fontSize: 12, textAlign: 'right', marginTop: 6 },
  publishState: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginTop: 14 },
  publishStateReady: { borderColor: 'rgba(255,30,45,.55)', backgroundColor: 'rgba(255,30,45,.07)' },
  headerIconBtn: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: 'rgba(255,30,45,.55)', backgroundColor: 'rgba(255,30,45,.08)', alignItems: 'center', justifyContent: 'center' },
  profileName: { color: '#fff', fontSize: 16, fontWeight: '700', marginTop: 12 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, borderColor: 'rgba(255,30,45,.65)', backgroundColor: 'rgba(255,30,45,.07)', borderRadius: 16, paddingVertical: 16, marginTop: 14 },
  logoutText: { color: RED, fontSize: 16, fontWeight: '800' },
  settingsOverlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: BG, zIndex: 60, elevation: 60 },
  settingsHeader: { paddingTop: 54, paddingBottom: 12, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: LINE },
  settingsTitle: { color: '#fff', fontSize: 20, fontWeight: '900', letterSpacing: -.4, textAlign: 'center', flex: 1 },
  settingsPage: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 48 },
  accountCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: CARD2, borderWidth: 1, borderColor: 'rgba(255,30,45,.55)', borderRadius: 18, padding: 16 },
  fieldLabel: { color: '#fff', fontSize: 14, fontWeight: '800', marginTop: 20, marginBottom: -4 },
  dangerCard: { backgroundColor: 'rgba(255,30,45,.07)', borderWidth: 1, borderColor: 'rgba(255,30,45,.55)', borderRadius: 18, padding: 20, gap: 10 },
  dangerBtn: { backgroundColor: RED, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 20, alignItems: 'center', marginTop: 16 },
  primaryBtnDisabled: { backgroundColor: '#26262a', shadowOpacity: 0, elevation: 0 },
  redStarBadge: { width: 22, height: 22, borderRadius: 11, backgroundColor: RED, alignItems: 'center', justifyContent: 'center', ...glow },
  fairCard: { flexDirection: 'row', gap: 12, backgroundColor: CARD2, borderWidth: 1, borderColor: 'rgba(255,30,45,.55)', borderRadius: 18, padding: 16, marginTop: 6 },
  supportCard: { backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 20, padding: 18, marginTop: 14 },
  exclusiveRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: CARD2, borderWidth: 1, borderColor: LINE, borderRadius: 16, padding: 12, marginTop: 10 },
  exclusiveThumb: { width: 54, height: 68, borderRadius: 10 },
  exclusiveHero: { width: '100%', height: 190, borderRadius: 16 },
  disclosureCard: { borderWidth: 1, borderColor: 'rgba(255,30,45,.55)', backgroundColor: 'rgba(255,30,45,.06)', borderRadius: 14, padding: 14, marginTop: 14 },
  disclosureLabel: { color: RED, fontSize: 11, fontWeight: '900', letterSpacing: 1.2, marginBottom: 6 },
  giftCardWide: { width: (W - 50) / 2, padding: 14 },
  giftPrice: { color: '#fff', fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'] },
  giftNet: { color: RED, fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'] },
  giftCoins: { color: '#d4d4d8', fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  giftCompare: { alignSelf: 'stretch', marginTop: 8, gap: 5, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 9 },
  giftCompareRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  giftCompareLabel: { color: MUTED, fontSize: 12, fontWeight: '700' },
  breakdownCard: { backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 16, padding: 18, marginTop: 14, gap: 11 },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 },
  breakdownLabel: { flex: 1, color: '#d4d4d8', fontSize: 14, lineHeight: 20, fontWeight: '600' },
  breakdownAmt: { color: '#fff', fontSize: 15, lineHeight: 20, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'right' },
  breakdownNote: { color: MUTED, fontSize: 12, lineHeight: 16, marginTop: -6 },
  breakdownTotal: { borderTopWidth: 1, borderTopColor: LINE, paddingTop: 12, alignItems: 'center' },
  breakdownTotalLabel: { color: '#fff', fontWeight: '800' },
  breakdownTotalAmt: { color: RED, fontSize: 19, fontWeight: '900', fontVariant: ['tabular-nums'], textAlign: 'right' },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 14, padding: 14, marginTop: 8 },
  giftAnimWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 70, elevation: 70 },
  giftToast: { position: 'absolute', left: 20, right: 20, bottom: 112, backgroundColor: 'rgba(12,12,14,.94)', borderWidth: 1, borderColor: 'rgba(255,30,45,.65)', borderRadius: 16, padding: 16, alignItems: 'center' },
  giftToastTitle: { color: '#fff', fontSize: 17, fontWeight: '900' },
  bizTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  bizTab: { flexGrow: 1, flexBasis: '47%', minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: LINE, borderRadius: 14, paddingHorizontal: 6, paddingVertical: 10, backgroundColor: CARD },
  bizTabOn: { backgroundColor: RED, borderColor: RED, borderWidth: 2 },
  bizTabText: { color: MUTED, fontWeight: '800', fontSize: 14, textAlign: 'center' },
  bizTabTextOn: { color: '#fff' },
  // Stacked vertically on narrow iPhones (W < 440 covers every iPhone width);
  // side-by-side only on wider screens.
  moneyGrid: { flexDirection: W < 440 ? 'column' : 'row', gap: 10, marginTop: 14 },
  moneyStat: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, minHeight: 72 },
  moneyStatAccent: { backgroundColor: CARD2, borderColor: 'rgba(255,30,45,.65)' },
  moneyStatLabel: { color: MUTED, fontSize: 12, fontWeight: '800', letterSpacing: .4, textTransform: 'uppercase' },
  moneyStatAmt: { color: '#fff', fontSize: 24, fontWeight: '900', letterSpacing: -.5, fontVariant: ['tabular-nums'] },
  moneyStatSub: { color: MUTED, fontSize: 12, lineHeight: 16, marginTop: 3 },
  moneySource: { backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 16, padding: 16, marginTop: 10 },
  feeSummary: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#0a0a0c', borderWidth: 1, borderColor: LINE, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, marginTop: 12, minHeight: 58 },
  feeSummaryAmt: { color: '#fff', fontSize: 19, fontWeight: '900', marginTop: 2, fontVariant: ['tabular-nums'] },
  feeDetailsLink: { color: RED, fontSize: 13, fontWeight: '800', borderWidth: 1, borderColor: 'rgba(255,30,45,.55)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, overflow: 'hidden' },
  noticeBar: { marginHorizontal: 16, marginBottom: 10, backgroundColor: 'rgba(255,30,45,.12)', borderWidth: 1, borderColor: 'rgba(255,30,45,.6)', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12 },
  noticeText: { color: '#fff', fontSize: 14, fontWeight: '700', lineHeight: 19 },
  sampleLabel: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 1, marginTop: 7, textShadowColor: 'rgba(0,0,0,.92)', textShadowRadius: 7, textShadowOffset: { width: 0, height: 1 } },
  sampleLabelDark: { color: RED, fontSize: 10, fontWeight: '900', letterSpacing: 1.1, marginTop: 10 },
  soundLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: 'rgba(0,0,0,.45)', borderWidth: 1, borderColor: 'rgba(255,255,255,.35)', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  soundLineText: { color: '#fff', fontSize: 13, fontWeight: '700', flexShrink: 1, textShadowColor: 'rgba(0,0,0,.9)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  soundEditCard: { backgroundColor: CARD, borderWidth: 1, borderColor: 'rgba(255,30,45,.55)', borderRadius: 16, padding: 16, marginTop: 12 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: CARD2, borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  stepVal: { color: '#fff', fontSize: 16, fontWeight: '800', minWidth: 52, textAlign: 'center', fontVariant: ['tabular-nums'] },
  volumeBar: { height: 8, borderRadius: 4, backgroundColor: '#26262a', marginTop: 16, overflow: 'hidden' },
  volumeFill: { height: '100%', backgroundColor: RED, borderRadius: 4 },
  reactionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14, justifyContent: 'space-between' },
  reactionBtn: { width: (W - 90) / 3, minHeight: 84, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 10 },
  reactionBtnOn: { borderColor: RED, borderWidth: 2, backgroundColor: 'rgba(255,30,45,.12)' },
  reactionCount: { color: '#fff', fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 },
  emojiBtn: { width: (W - 76) / 5, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: CARD },
  stickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  promotionChipWrap: { marginTop: 10, maxWidth: '100%' },
  promotionDisclosure: { color: '#fff', backgroundColor: RED, alignSelf: 'flex-start', overflow: 'hidden', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, fontSize: 10, fontWeight: '900', letterSpacing: .8, marginBottom: 6 },
  promotionChip: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(0,0,0,.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,.45)', borderRadius: 14, padding: 8, maxWidth: '100%', minHeight: 54 },
  promotionChipImg: { width: 38, height: 38, borderRadius: 9 },
  promotionChipTitle: { color: '#fff', fontSize: 14, fontWeight: '800' },
  promotionChipSub: { color: '#d4d4d8', fontSize: 12, fontWeight: '600', marginTop: 2 },
  promotionChipArrow: { color: '#fff', fontSize: 22, fontWeight: '700' },
  stickerBtn: { width: (W - 70) / 3, minHeight: 104, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8 },
  stickerLabel: { color: MUTED, fontSize: 11, fontWeight: '700', textAlign: 'center' },

});

export default function App() {
  return <ErrorBoundary><RipGoApp /></ErrorBoundary>;
}
