// RipGo Emoji / Sticker / Reaction system (prototype).
// Standard Unicode emojis (rendered by the phone, like the iPhone keyboard)
// plus original RipGo sticker packs defined here — no third-party sticker
// art, no paid marketplace yet. Kids Mode: reactions, emoji picker, stickers
// and messages are all restricted surfaces (kidsContainment.ts).

export interface EmojiCategory { name: string; icon: string; emojis: string[] }

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  { name: 'Faces', icon: '😀', emojis: ['😀', '😁', '😄', '😊', '🙂', '😉', '😍', '🥰', '😘', '😎', '🤩', '🥳', '😴', '🤔', '🙄', '😬', '🤯', '🥺', '😤', '🤠'] },
  { name: 'Laugh & Cry', icon: '😂', emojis: ['😂', '🤣', '😆', '😅', '😹', '😭', '😢', '🥹', '😱', '😮', '😲', '🤭', '🫣', '😳', '🥴', '🤪', '😜', '🤗', '🫠', '💀'] },
  { name: 'Hearts', icon: '❤️', emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💖', '💗', '💓', '💞', '💕', '💘', '💝', '♥️', '🫶', '💋', '🔥', '⭐'] },
  { name: 'Animals', icon: '🐶', emojis: ['🐶', '🐱', '🐭', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐸', '🐵', '🦄', '🐝', '🦋', '🐢', '🐙', '🦉', '🌸', '🌲'] },
  { name: 'Food', icon: '🍕', emojis: ['🍕', '🍔', '🌮', '🍟', '🍿', '🍩', '🍦', '🍓', '🍎', '🍌', '🥑', '🍞', '🧀', '🍳', '☕', '🧋', '🥤', '🍺', '🎂', '🍫'] },
  { name: 'Hands', icon: '👍', emojis: ['👍', '👎', '👏', '🙌', '🙏', '🤝', '💪', '👌', '✌️', '🤞', '🤟', '🤘', '👊', '✊', '👋', '🫡', '👀', '🧠', '💯', '🙈'] },
  { name: 'Activities', icon: '⚽', emojis: ['⚽', '🏀', '🏈', '🎸', '🎤', '🎧', '🎬', '🎮', '🏆', '🥇', '🎉', '🎊', '🎈', '🚗', '✈️', '🏖️', '🏔️', '🎣', '🛹', '🚀'] },
  { name: 'Objects', icon: '📱', emojis: ['📱', '💻', '📷', '🎥', '💡', '🔑', '💎', '👑', '🎁', '💰', '🕶️', '🎩', '👟', '🎒', '📚', '✏️', '🔔', '⏰', '🧲', '🪩'] },
  { name: 'Symbols', icon: '✨', emojis: ['✨', '💫', '⚡', '🌙', '☀️', '🌈', '❄️', '💧', '🌊', '🍀', '♻️', '✅', '❌', '❓', '❗', '💤', '🎵', '🎶', '➕', '♾️'] },
];

export const QUICK_REACTIONS = ['❤️', '😂', '🔥', '😮', '👏', '😢'] as const;

export interface RipGoSticker { id: string; pack: string; glyph: string; label: string; animated: boolean }
export interface StickerPack { name: string; creator: string; stickers: RipGoSticker[]; demo: boolean }

const pack = (name: string, creator: string, items: [string, string, boolean][]): StickerPack => ({
  name, creator, demo: true,
  stickers: items.map(([glyph, label, animated], i) => ({ id: `${name}-${i}`, pack: name, glyph, label, animated })),
});

// Original RipGo packs: our own names/labels/combinations on Unicode glyphs.
export const STICKER_PACKS: StickerPack[] = [
  pack('RipGo Faces', '@RipGo', [
    ['😎', 'Cool Rip', true], ['🤣', 'Cant Breathe', true], ['🥹', 'Right In The Feels', false],
    ['🤯', 'Mind Blown', true], ['🥳', 'Lets Gooo', true], ['😴', 'Nap Mode', false],
    ['🤠', 'Howdy Partner', false], ['🫠', 'Melting', true],
  ]),
  pack('RipGo Hearts', '@RipGo', [
    ['❤️', 'Big Love', true], ['💖', 'Sparkle Heart', true], ['🫶', 'Heart Hands', false],
    ['💘', 'Shot Through', false], ['🔥', 'On Fire', true], ['⭐', 'Red Star Energy', true],
    ['💯', 'One Hundred', false], ['👑', 'Crown Energy', false],
  ]),
  pack('RipGo Celebration', '@RipGo', [
    ['🎉', 'Party Popper', true], ['🎊', 'Confetti', true], ['🏆', 'Winner', false],
    ['🚀', 'To The Moon', true], ['🎸', 'Rock On', false], ['🪩', 'Disco Time', true],
    ['🥇', 'Gold', false], ['🎈', 'Balloon Day', true],
  ]),
  pack('RipGo Animals', '@RipGo', [
    ['🦄', 'Magic Pony', true], ['🐶', 'Good Boy', false], ['🦊', 'Sly Fox', false],
    ['🐼', 'Chill Panda', false], ['🦉', 'Night Owl', true], ['🐙', 'Eight Arms', true],
    ['🦋', 'Flutter', true], ['🐢', 'Slow And Steady', false],
  ]),
];

export type ReactionState = Record<string, { mine: string | null; counts: Record<string, number> }>;

const BASE_REACTIONS: Record<string, number> = { '❤️': 842, '😂': 517, '🔥': 689, '😮': 203, '👏': 158, '😢': 41 };

export function reactionsFor(state: ReactionState, reelId: string) {
  const entry = state[reelId];
  const counts: Record<string, number> = { ...BASE_REACTIONS };
  if (entry) for (const [e, n] of Object.entries(entry.counts)) counts[e] = (counts[e] || 0) + n;
  return { mine: entry?.mine ?? null, counts };
}

/** Tap a reaction to add it; tap the same one again to remove; tap another to switch. */
export function toggleReaction(state: ReactionState, reelId: string, emoji: string): ReactionState {
  const entry = state[reelId] || { mine: null, counts: {} };
  const counts = { ...entry.counts };
  if (entry.mine) counts[entry.mine] = (counts[entry.mine] || 0) - 1;
  const mine = entry.mine === emoji ? null : emoji;
  if (mine) counts[mine] = (counts[mine] || 0) + 1;
  return { ...state, [reelId]: { mine, counts } };
}

export function appendEmoji(text: string, emoji: string, maxLength = 300): string {
  const next = text + emoji;
  return next.length <= maxLength ? next : text;
}

export interface StickerMessage { stickerId: string; glyph: string; label: string; animated: boolean }
export const stickerMessage = (s: RipGoSticker): StickerMessage =>
  ({ stickerId: s.id, glyph: s.glyph, label: s.label, animated: s.animated });

/**
 * Creator sticker-pack submission (design + prototype): packs start pending
 * review, are never auto-published, and there are NO paid purchases yet —
 * a future marketplace needs moderation, rights checks and payment rules
 * first. Nothing here charges money.
 */
export function submitStickerPack(input: { packName: string; creator: string; ownsArt: boolean }):
  { ok: boolean; status?: 'pending_review'; error?: string } {
  if (!input.packName.trim()) return { ok: false, error: 'Name your sticker pack.' };
  if (!input.ownsArt) return { ok: false, error: 'Confirm the artwork is yours or licensed to you before submitting.' };
  return { ok: true, status: 'pending_review' };
}
