# RipGo Kids Safety — prototype demo + production architecture

Branch: `chatgpt/ripgo-safety-review` only. `ripgo-source` is preserved.

## Honest boundary (read first)

The current app is a **prototype demonstration** of the approval workflow.
`kidsSafety.ts` simulates the backend authority in-app so the rules can be
tested. **These protections are not live**: no real video is scanned, no real
moderator reviews anything, sample videos carry simulated decisions, and the
parent PIN is still the hardcoded prototype PIN. No paid service is connected
and nothing was purchased. Production must move every decision to RipGo's
server before any real child uses Kids Mode.

## Rules demonstrated in the prototype

1. **Pending by default.** Every submitted video starts `pending_review`.
   New videos are never automatically approved for Kids Mode.
2. **Automated checks** cover frames, audio, captions, text and metadata
   against: sexual content, violence, dangerous activities, bullying,
   exploitation, self-harm, hate, profanity and age-inappropriate material.
3. **High-risk = blocked** (`blocked_high_risk`); severe harms (sexual
   content, exploitation, self-harm) block at a lower threshold.
4. **Uncertain = human moderation** (`human_review`), including when any
   modality check is missing.
5. **Only `approved`** videos can enter the Kids feed, and parent controls
   (approved collection, removals, restricted categories) filter further.
6. **Creators cannot approve their own videos** — reviewer must be a
   moderator/admin and must not be the creator. Creator labels are required
   for accuracy but never approve anything.
7. **Reports pull approved videos out** pending human review; misleading or
   unsafe submissions can be removed and the creator sanctioned.
8. **Appeals** return rejected/blocked videos to human review; the video
   stays out of Kids Mode during the appeal.
9. **Fail closed.** Moderation unavailable, missing checks, unknown video,
   or any error ⇒ the video stays out of Kids Mode.
10. **Never trust the client.** A client-sent `kidSafe: true`, `status`, or
    `approved` claim is ignored; feed membership is decided by matching ids
    against the backend registry.
11. **Every decision is stored** with reviewer identity, role, timestamp and
    reason (audit log), including automated-policy decisions.
12. **Parent controls are protected**: changes require parent authentication
    (prototype: PIN gate; production: secure parent account auth), parents
    can approve/remove collection videos, restrict categories, and review
    viewing activity. Parents can only add already-approved videos.

## Production architecture (to build before launch)

### Services

- **API (Cloudflare Workers or equivalent)** — the only writer of Kids
  approval state. App requests `GET /kids/feed` with the child profile id;
  server returns only approved + parent-permitted videos, signed playback
  URLs, short TTL. Client never receives pending/rejected media URLs.
- **Database (Postgres)** tables:
  - `videos(id, creator_id, category, creator_labels, status, submitted_at)`
  - `moderation_decisions(id, video_id, status, reviewer_id, reviewer_role,
    reason, signals_json, created_at)` — append-only audit.
  - `appeals(id, video_id, creator_id, reason, state, created_at, resolved_by)`
  - `reports(id, video_id, reporter_id, reason, created_at)`
  - `parent_controls(parent_id, child_id, restricted_categories, updated_at)`
  - `parent_collection(parent_id, child_id, video_id, added_at)`
  - `viewing_activity(child_id, video_id, watched_at)` — parent-visible,
    retention-limited, never sold or used for ads (RipGo is ad-free).
- **Upload pipeline** — original to private object storage (R2), transcode
  (Mux), extract frames (e.g. 1 frame / 2 s), audio track, captions/ASR,
  title/description/tags. Status stays `pending_review` until pipeline ends.
- **Moderation queue** — durable job queue with retries; provider outage
  leaves videos pending (fail closed) and alerts ops. No timeout-to-approve.
- **Human moderation console** — reviewer identity from staff SSO, role
  checks, creator-conflict check, mandatory reason, sampled QA re-review,
  escalation path for exploitation/CSAM to legal + NCMEC reporting duties.
  Hash-matching (e.g. PhotoDNA via approved program) for known CSAM is a
  legal/safety requirement to scope with counsel, separate from AI scoring.
- **Parent authentication** — real parent account (passkey/password + MFA
  option), child profiles under the parent, re-authentication to exit Kids
  Mode or change controls, rate limiting and recovery. No hardcoded PIN.
- **Creator rules enforcement** — accurate-label attestation at upload,
  strike policy for misleading Kids submissions, removal + appeal notices.

### Provider integration points (adapter pattern, none connected)

One internal interface — `analyzeVideo({frames, audio, captions, text,
metadata}) -> scores per harm category` — with interchangeable providers so
RipGo is never locked in and can dual-run during evaluation:

- Sightengine (video moderation API; frame/audio models)
- Hive Moderation (visual + audio/text classification)
- AWS Rekognition + Transcribe/Comprehend (frames, speech, text)
- Google Video Intelligence + Speech-to-Text / Natural Language
- Azure AI Content Safety + Video Indexer
- Mux Robots / caption + moderation add-ons where available

Evaluate on a labeled RipGo test set per harm category before choosing;
measure false-negative rate first (a missed unsafe video is the costly
error), then false positives, latency, and price. Thresholds start
conservative: anything uncertain goes to humans.

### Estimated costs (planning ranges — get real quotes)

Assumptions: 1-minute average video, frames every 2 s (30 frames), captions
generated once. Automated moderation pricing varies by provider/model mix;
the ranges below are budgeting estimates, not vendor quotes.

| Scale | Uploads/mo | Automated checks est. | Human review est.* | Infra (API/DB/queue) |
|---|---:|---:|---:|---:|
| Prototype / 100 MAU | 20 | $0–$99 (free/low tiers) | ~1 hr ≈ $25 | $0–$30 |
| 1,000 MAU | 200 | $99–$300 | ~4 hrs ≈ $100 | $30–$60 |
| 10,000 MAU | 2,000 | $500–$1,500 | ~20–40 hrs ≈ $500–$1,000 | $60–$200 |

\* Human estimate assumes 10–20% of submissions route to a person, ~3 minutes
each, $25/hr loaded cost. Kids-eligible submissions only; general-feed
moderation is a separate, larger budget. Excludes legal/privacy review,
CSAM hash-matching program costs, support, and incident response — all
required line items before launch, quoted by qualified providers.

Cost controls: only run the full Kids pipeline on videos creators submit for
Kids eligibility; cache frame/caption analysis; cap submissions per creator;
alert at 50/80/100% of monthly moderation budget; pause Kids submissions
(never auto-approve) if budget or provider capacity is exhausted.

### Launch gates

- Server-side enforcement proven by tests against the real API (client
  tampering, replayed approvals, stale signed URLs all rejected).
- Moderation accuracy measured on a labeled set; thresholds signed off.
- Human moderation staffed with escalation + NCMEC/legal process.
- Parent auth, child-privacy review (COPPA and state laws), data retention
  and deletion, accessibility QA on physical devices.
- Incident playbook: pull a video everywhere, notify parents, preserve audit.

## Tests

```sh
npm run typecheck
npm test   # includes scripts/test-kids-safety.mjs
```

`test-kids-safety.mjs` proves pending/rejected/blocked/uncertain/unmoderated
videos cannot appear, only approved can, client fake approval is ignored,
creators cannot self-approve, moderation failure fails closed, parent
restrictions/collection/removal are enforced, appeals stay out, reports pull
videos out, and decisions store reviewer identity, timestamp and reason.
