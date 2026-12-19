# RipGo quality & safety review — chatgpt/ripgo-safety-review

Prototype-only review. No production payment system, purchases, backend, or
destructive changes. The original `ripgo-source` branch is preserved; fixes in
this pass belong only on `chatgpt/ripgo-safety-review`.

## Fixed in this pass

- **Kids Mode Parent Exit bypass removed.** Parent Exit now opens an in-app
  PIN-entry screen on every platform, including web/iPhone Safari. The old
  `Alert.prompt` fallback that went straight to the welcome screen is gone.
  Wrong or empty PIN never exits and clears the field; Cancel returns to Kids
  Mode and clears the field; correct PIN exits and clears the field. The same
  tested logic (`kidsPin.ts`) guards starting Kids Mode.
- **Prototype PIN honesty.** The hardcoded `1234` PIN is labeled prototype-only
  on both Kids screens. Production must use secure parent authentication, not
  a hardcoded PIN.
- **Misleading verification removed.** Sample creators no longer render
  verified checkmarks on reels, Explore, or profiles. A checkmark can render
  only when `verified === true` from a real verification record; no sample
  creator has that status.
- **Demo honesty.** Reels are labeled sample creator/demo video; Explore and
  profiles label sample creators, counts, and demo accounts; comments/activity
  label fake demo accounts; Upload/Record are demo-only and say they do not
  upload, open the camera, or record; adding a reel is labeled a local demo,
  not an upload/publication. Gift, fan-club, exclusive, partnership, Red Star,
  balance, purchase, and payout actions/copy are labeled simulated, with no
  implication real money was earned or transferred.
- **Kids containment.** Kids see only kid-safe sample reels; gifts, comments,
  share, creator-profile navigation, Create, Activity, settings, support/
  business surfaces, and creator discovery remain unavailable/hidden in Kids
  Mode. Profile grids in Kids Mode are restricted to kid-safe reels.
- **Accessibility touches.** Switch roles/states for toggles, tab labels,
  Parent Exit/PIN labels, and verified-badge labels were added. Full
  screen-reader, contrast, text-scaling, and physical iPhone testing still
  require device QA before production.

## Business rules preserved

- Completely ad-free; no disguised sponsored posts in the regular feed.
- No pay-for-reach or paid algorithmic priority.
- Red Star creators can receive gifts from their first eligible video, with no
  follower/view threshold; free creators cannot receive paid gifts.
- Fan clubs, paid exclusives, and disclosed direct brand partnerships remain.
- One earnings formula everywhere: gross minus applicable external fee, then
  creator 80% / RipGo 20% of the remainder. Simulated external fees remain
  30% app-store for in-app purchases and 10% payment processing for direct
  brand partnerships, explained in-app.

## Reviewed surfaces

Welcome/signup/simulated Apple-Google, Kids gate/exit, Home Following/AI/Real
separation, Explore/search/chips/creator discovery, Create labeling/demo
publish, profiles/follows/comments/collections/report/block, gifts/Red Star
eligibility, fan clubs, paid exclusives, partnerships, Money Center earnings/
balances/payout history, Activity, Settings/privacy/notifications/
recommendations/help/delete/logout, web inline video/error boundary, and
iPhone-width layout code paths.

## Still needs production backend / real systems

- Secure parent authentication, rate limiting, recovery, age/child-safety
  controls, moderation, reporting operations, and legal/privacy review.
- Real accounts/auth, database, storage, video upload/transcoding/streaming,
  copyright/music checks, face/plate privacy tooling, and abuse prevention.
- Real verification status service; never derive verification from sample data
  or Red Star alone.
- Real payments/subscriptions/payouts only after documented creator terms,
  store/payment fees, taxes, identity/KYC, fraud/refund/chargeback handling,
  reserves, payout minimums/schedule, and support procedures.
- Server-side gift eligibility and ledger (the prototype simulated backend
  demonstrates the contract but is not a production server).
- Physical iPhone Safari and native-device QA for tap targets, scrolling,
  video autoplay/pause, keyboard behavior, screen readers, and text scaling.

## Tests

Run:

```sh
npm run typecheck
node scripts/test-kids-pin.mjs
node scripts/test-gift-eligibility.mjs
node scripts/test-web-entry.mjs
```

Exact results for the committed pass are reported with the commit link.

## Kids Mode containment follow-up (Dec 19, 2026 iPhone test)
Shane's iPhone test found Explore/Profile reachable and Create/Activity only alert-blocked in Kids Mode. Fixed: tab bar hidden entirely in Kids Mode; all navigation resolves through `kidsContainment.ts` (`resolveTab`) and rendering uses `effectiveTab`, so Explore/Create/Activity/Profile cannot surface even from stale state; kids feed is `kidSafeOnly` regardless of feed selection; sheets, settings and business overlays cannot render or open in Kids Mode; creator-profile tap and save/collections rail are inert/hidden. Regression coverage: `scripts/test-kids-containment.mjs` (every restricted tab and route). Parent Exit remains PIN-protected.

## Kids Safety system follow-up (Dec 19, 2026)
Prototype approval workflow added on this branch only: `kidsSafety.ts`
simulated backend registry (pending-by-default, automated frame/audio/
caption/text/metadata checks, high-risk block, uncertain-to-human, only
approved enters Kids feed, creator cannot self-approve, client `kidSafe`
claims ignored, fail-closed on moderation failure, decisions stored with
reviewer identity/timestamp/reason, appeals stay out, reports pull approved
videos out), PIN-gated parent controls (approved collection, removals,
category restrictions, viewing activity), and `KIDS_SAFETY.md` production
architecture, provider integration points, and estimated costs. Honest
boundary: this is a labeled prototype demonstration, not live moderation;
no paid service connected. Regression coverage:
`scripts/test-kids-safety.mjs`.
