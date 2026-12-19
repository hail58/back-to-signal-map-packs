# RipGo Sounds, Music, Emoji, Stickers & Reactions

Prototype status (zero budget): no services, licenses or subscriptions were
purchased. Everything below that says "production" is design only.

## What works in the prototype

- **Sound Library** (Explore → RipGo Sounds, Create → Add Sound, Profile →
  My Sounds & Music): search, category (Music/Beats/Voices/Effects), genre
  and mood filters, Trending Sounds by uses, per-sound use counts.
- **Demo audio is original**: 12 synthesized loops composed for RipGo and
  generated locally by `scripts/generate-demo-sounds.mjs` into
  `assets/sounds/*.wav`. No commercial songs; nothing downloaded from
  TikTok, YouTube or any platform. Preview playback is real (expo-audio).
  Note: the `.wav` files are binary, so the GitHub snapshot cannot carry
  them — but a fresh checkout no longer needs a manual step:
  `scripts/ensure-demo-sounds.cjs` regenerates any missing/invalid WAV
  automatically via `metro.config.js` (every Expo start/export/EAS bundle),
  the `prepare` script (`npm ci`/`npm install`), and `prestart`
  (`npm start`). Verified Dec 19, 2026: deleting all 12 WAVs, then
  `npm ci` and separately loading `metro.config.js`, each regenerated
  12/12 valid files.
- **Original sounds**: real microphone recording on the phone
  (expo-audio, permission-gated), preview, title, save + attach. Recordings
  stay on the device in the prototype — nothing uploads.
- **Add Sound editing**: preview, trim start/end (0.5s steps, clamped),
  original-video volume and added-sound volume, remove. Attaching a sound
  puts its title + creator on the reel and increments its use count.
- **Sound pages**: every sound has its own page — creator, category, genre,
  mood, length, use count, rights label, Kids status, videos using it,
  Use This Sound, Report Copyright.
- **Creator Music submission**: title/genre + rights attestation. Starts
  Pending Review; the artist cannot clear their own music; nobody can use
  it and it never enters Kids Mode until verified.
- **Copyright**: Report Copyright pulls a sound from the library and Kids
  Mode immediately; takedown removes it everywhere (`sounds.ts`).
- **Emoji picker**: standard Unicode emojis in Faces, Laugh & Cry, Hearts,
  Animals, Food, Hands, Activities, Objects, Symbols — usable in comments,
  messages and captions.
- **RipGo Stickers**: four original packs (Faces, Hearts, Celebration,
  Animals), static + animated (pulse), sendable in comments and messages.
  Creator pack submission is Pending Review; no paid purchases.
- **Video reactions**: ❤️ 😂 🔥 😮 👏 😢 with counts, tap to add/switch/
  remove, on the reel rail (hidden in Kids Mode).
- **Messages**: simulated thread per creator with text, emoji and stickers.

## Kids Mode rules

Sounds library, sound pages, reactions, emoji picker, stickers, comments
and messages are restricted surfaces (`kidsContainment.ts`) and cannot
render in Kids Mode. Audio attached to Kids content must be explicitly
Kids-approved AND rights-cleared (`canUseSound` fails closed): every new
recording and music submission starts pending and stays out until
moderation approves it. Production enforcement is server-side, exactly
like the video pipeline in `KIDS_SAFETY.md` — the client flag is never
trusted.

## Fair discovery

Trending is uses-only. There is deliberately no paid-boost field on a
sound, sticker pack or reaction: nobody can buy algorithmic priority,
trending placement or extra views. RipGo stays completely ad-free; brand
partnerships remain disclosed and outside the feed.

## Production architecture (not connected)

- **Catalog service**: `RipGoSound` rows on the server with rights state,
  Kids status, territory/term limits, and use counts. The app already
  renders purely from that shape, so licensed tracks slot in without a
  rebuild — only `rights: 'licensed'` rows appear once a deal exists.
- **Licensing provider adapter**: a server-side adapter per provider
  (catalog sync, territory checks, usage reporting, takedown webhooks).
  Candidates to quote later: direct label/publisher deals, or catalog
  licensors (e.g. Lickd, Epidemic Sound, Artlist-style libraries) — all
  require contracts and budget, so none is connected now.
- **Creator music**: upload → fingerprint/rights verification (e.g.
  Audible Magic/Pex-class matching, quote required) → moderation →
  cleared-for-RipGo with artist-managed permissions (allow/restrict uses,
  territories, revoke). Revenue terms must be documented before any
  payout promise.
- **Original sounds**: server upload, transcoding, waveform, moderation
  (audio checks from the Kids pipeline), then public reuse with creator
  credit preserved.
- **Copyright**: report intake, fingerprint matching on upload, repeat-
  infringer policy, DMCA process, appeal — mirroring the video pipeline.
- **Stickers**: creator packs go through art/rights + moderation review.
  A paid marketplace is a later decision requiring payment, refund and
  revenue-split rules; the 80/20-after-external-fees principle would need
  Shane's explicit approval before applying it here.
- **Reactions/emoji**: server counts with anti-bot rate limits; emoji are
  Unicode, so no licensing cost.

## Simulated vs real

Real: demo-audio playback, microphone recording + preview, trim/volume
math, search/filter/trending logic, reaction toggling, emoji/sticker
sending inside the session. Simulated: use counts, submissions (nothing
uploads), copyright reports (local pull only), messages, and every
production system above.
