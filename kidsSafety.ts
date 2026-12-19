// RipGo Kids Safety — PROTOTYPE demonstration of the production contract.
//
// IMPORTANT HONESTY BOUNDARY: this is an in-app simulation of the backend
// authority, not a live moderation system. No real video is scanned, no real
// reviewer exists, and nothing here protects a real child yet. In production
// every decision below must run on RipGo's server (see KIDS_SAFETY.md):
// the client can never approve a video, and a client-sent `kidSafe: true`
// flag is ignored — the server registry is the only source of truth.
// Fail closed: pending, rejected, blocked, uncertain, or unmoderated videos
// never enter the Kids Mode feed.

export type KidsReviewStatus =
  | 'pending_review'   // submitted, awaiting automated checks — never in Kids feed
  | 'human_review'     // automated checks uncertain / appealed — never in Kids feed
  | 'approved'         // only status allowed in Kids feed (still subject to parent controls)
  | 'rejected'         // human/automated rejection — never in Kids feed
  | 'blocked_high_risk'; // high-risk automated finding — never in Kids feed

export type KidsCategory = 'Animation' | 'Nature' | 'Animals' | 'Travel' | 'Music' | 'Comedy' | 'Sports' | 'Education';
export const KIDS_CATEGORIES: readonly KidsCategory[] = ['Animation', 'Nature', 'Animals', 'Travel', 'Music', 'Comedy', 'Sports', 'Education'];

/** Harm categories checked on every modality (frames, audio, captions, text, metadata). */
export const KIDS_HARM_CATEGORIES = [
  'sexual_content', 'violence', 'dangerous_activities', 'bullying',
  'exploitation', 'self_harm', 'hate', 'profanity', 'age_inappropriate',
] as const;
export type KidsHarmCategory = (typeof KIDS_HARM_CATEGORIES)[number];

export type ModerationModality = 'frames' | 'audio' | 'captions' | 'text' | 'metadata';
export const MODERATION_MODALITIES: readonly ModerationModality[] = ['frames', 'audio', 'captions', 'text', 'metadata'];

/** Automated scores 0..1 per harm category, per modality. Missing modality = unknown = fail closed. */
export type AutomatedSignals = Partial<Record<ModerationModality, Partial<Record<KidsHarmCategory, number>>>>;

export interface KidsDecisionRecord {
  videoId: string;
  status: KidsReviewStatus;
  decidedBy: string;          // reviewer identity, or 'automated-policy' / 'system'
  decidedByRole: 'automated' | 'moderator' | 'admin' | 'system' | 'creator' | 'parent';
  timestamp: string;          // ISO time of the decision
  reason: string;
}

export interface KidsVideoRecord {
  id: string;
  creatorId: string;
  title: string;
  category: KidsCategory;
  creatorLabels: string[];    // creator must label accurately; labels never approve
  status: KidsReviewStatus;
  submittedAt: string;
  history: KidsDecisionRecord[];
  appeal: { by: string; reason: string; timestamp: string } | null;
  reports: { by: string; reason: string; timestamp: string }[];
}

export interface ParentControls {
  /** Parent-approved collection. When non-null, only these approved videos may show. */
  approvedCollectionIds: string[] | null;
  removedIds: string[];                    // parent removed from child's viewing
  restrictedCategories: KidsCategory[];    // parent-blocked categories
}

export interface ViewingActivityEntry { videoId: string; title: string; watchedAt: string; }

const HIGH_RISK = 0.8;    // >= blocks from Kids Mode outright
const UNCERTAIN = 0.4;    // >= (and < high) goes to human moderation
const SEVERE: readonly KidsHarmCategory[] = ['sexual_content', 'exploitation', 'self_harm'];

const now = () => new Date().toISOString();
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/**
 * Simulated backend registry. Production equivalent: server database +
 * moderation queue; the app only ever receives the approved feed list.
 */
export class SimulatedKidsModerationBackend {
  private videos = new Map<string, KidsVideoRecord>();
  private audit: KidsDecisionRecord[] = [];
  viewingActivity: ViewingActivityEntry[] = [];

  private record(rec: KidsVideoRecord, status: KidsReviewStatus, by: string, role: KidsDecisionRecord['decidedByRole'], reason: string, ts = now()) {
    rec.status = status;
    const decision: KidsDecisionRecord = { videoId: rec.id, status, decidedBy: by, decidedByRole: role, timestamp: ts, reason };
    rec.history.push(decision);
    this.audit.push(decision);
    return decision;
  }

  /**
   * Every new video starts Pending Review. Any client-supplied approval
   * claim (`kidSafe`, `status`, `approved`) is deliberately ignored.
   */
  submitVideo(input: { id: string; creatorId: string; title: string; category: KidsCategory; creatorLabels?: string[]; [claim: string]: unknown }): KidsVideoRecord {
    const rec: KidsVideoRecord = {
      id: input.id, creatorId: input.creatorId, title: input.title, category: input.category,
      creatorLabels: input.creatorLabels ?? [], status: 'pending_review',
      submittedAt: now(), history: [], appeal: null, reports: [],
    };
    this.videos.set(rec.id, rec);
    this.record(rec, 'pending_review', 'system', 'system',
      'Submitted. New videos are never automatically approved for Kids Mode; client approval claims are ignored.');
    return clone(rec);
  }

  /**
   * Automated moderation over frames/audio/captions/text/metadata.
   * - Moderation unavailable or any modality missing: stays out (fail closed).
   * - High-risk finding: blocked from Kids Mode.
   * - Uncertain finding: human moderation queue.
   * - All modalities present and low risk: approved by automated policy.
   */
  runAutomatedModeration(id: string, signals: AutomatedSignals | null, opts: { available?: boolean } = {}): KidsVideoRecord {
    const rec = this.mustGet(id);
    if (opts.available === false || !signals) {
      this.record(rec, 'pending_review', 'automated-policy', 'automated',
        'Moderation unavailable — fail closed: video stays out of Kids Mode until checks complete.');
      return clone(rec);
    }
    const missing = MODERATION_MODALITIES.filter(m => !signals[m]);
    if (missing.length) {
      this.record(rec, 'human_review', 'automated-policy', 'automated',
        `Missing automated checks (${missing.join(', ')}) — uncertain, routed to human moderation. Not in Kids Mode.`);
      return clone(rec);
    }
    let worst: { harm: KidsHarmCategory; score: number; modality: ModerationModality } | null = null;
    for (const modality of MODERATION_MODALITIES) {
      for (const harm of KIDS_HARM_CATEGORIES) {
        const score = signals[modality]?.[harm] ?? 0;
        if (!worst || score > worst.score) worst = { harm, score, modality };
      }
    }
    if (worst && (worst.score >= HIGH_RISK || (SEVERE.includes(worst.harm) && worst.score >= UNCERTAIN))) {
      this.record(rec, 'blocked_high_risk', 'automated-policy', 'automated',
        `High-risk automated finding: ${worst.harm} (${worst.score.toFixed(2)}) in ${worst.modality}. Blocked from Kids Mode.`);
    } else if (worst && worst.score >= UNCERTAIN) {
      this.record(rec, 'human_review', 'automated-policy', 'automated',
        `Uncertain automated finding: ${worst.harm} (${worst.score.toFixed(2)}) in ${worst.modality}. Human moderation required. Not in Kids Mode.`);
    } else {
      this.record(rec, 'approved', 'automated-policy', 'automated',
        'All modalities checked (frames, audio, captions, text, metadata); no harm category reached the uncertain threshold.');
    }
    return clone(rec);
  }

  /**
   * Human moderation decision. Creators can NEVER approve their own videos:
   * the reviewer must be a moderator/admin and must not be the creator.
   */
  humanDecision(id: string, input: { reviewerId: string; reviewerRole: string; decision: 'approved' | 'rejected'; reason: string }): { ok: boolean; error?: string; record?: KidsVideoRecord } {
    const rec = this.mustGet(id);
    if (input.reviewerRole !== 'moderator' && input.reviewerRole !== 'admin') {
      return { ok: false, error: `Role "${input.reviewerRole}" cannot decide Kids Mode approval. Only RipGo moderators can.` };
    }
    if (input.reviewerId === rec.creatorId) {
      return { ok: false, error: 'Creators cannot approve their own videos for Kids Mode.' };
    }
    if (!input.reason.trim()) return { ok: false, error: 'A decision reason is required and stored with reviewer identity and timestamp.' };
    this.record(rec, input.decision, input.reviewerId, input.reviewerRole as 'moderator' | 'admin', input.reason);
    return { ok: true, record: clone(rec) };
  }

  /** Creator appeal: rejected/blocked videos go back to human review — still never in the feed while appealed. */
  appeal(id: string, input: { by: string; reason: string }): { ok: boolean; error?: string; record?: KidsVideoRecord } {
    const rec = this.mustGet(id);
    if (rec.status !== 'rejected' && rec.status !== 'blocked_high_risk') {
      return { ok: false, error: 'Only rejected or blocked videos can be appealed.' };
    }
    rec.appeal = { by: input.by, reason: input.reason, timestamp: now() };
    this.record(rec, 'human_review', 'system', 'system', `Appeal filed by ${input.by}: ${input.reason}. Video stays out of Kids Mode during appeal.`);
    return { ok: true, record: clone(rec) };
  }

  /** Report misleading/unsafe submission: pulls an approved video back out pending human review. */
  report(id: string, input: { by: string; reason: string }): KidsVideoRecord {
    const rec = this.mustGet(id);
    rec.reports.push({ by: input.by, reason: input.reason, timestamp: now() });
    if (rec.status === 'approved') {
      this.record(rec, 'human_review', 'system', 'system', `Reported (${input.reason}) — removed from Kids Mode pending human review.`);
    }
    return clone(rec);
  }

  getRecord(id: string): KidsVideoRecord | null {
    const rec = this.videos.get(id);
    return rec ? clone(rec) : null;
  }

  listRecords(): KidsVideoRecord[] { return [...this.videos.values()].map(clone); }
  auditLog(): KidsDecisionRecord[] { return clone(this.audit); }

  /**
   * The ONLY Kids feed source. Client objects are matched by id against the
   * backend registry; unknown ids and client `kidSafe` claims are ignored.
   * Parent collection/removals/category restrictions are enforced on top.
   */
  kidsFeed<T extends { id: string }>(clientVideos: readonly T[], parent: ParentControls): T[] {
    return clientVideos.filter(v => {
      const rec = this.videos.get(v.id);
      if (!rec || rec.status !== 'approved') return false;
      if (parent.removedIds.includes(v.id)) return false;
      if (parent.restrictedCategories.includes(rec.category)) return false;
      if (parent.approvedCollectionIds !== null && !parent.approvedCollectionIds.includes(v.id)) return false;
      return true;
    });
  }

  /** Parent may add only backend-approved videos to the child's collection. */
  parentApproveToCollection(id: string, parent: ParentControls, parentAuthenticated: boolean): { ok: boolean; error?: string; controls: ParentControls } {
    if (!parentAuthenticated) return { ok: false, error: 'Parent controls are protected: parent authentication required.', controls: parent };
    const rec = this.videos.get(id);
    if (!rec || rec.status !== 'approved') {
      return { ok: false, error: 'Parents can only approve videos RipGo moderation has already approved for Kids Mode.', controls: parent };
    }
    const collection = new Set(parent.approvedCollectionIds ?? []);
    collection.add(id);
    return { ok: true, controls: { ...parent, approvedCollectionIds: [...collection], removedIds: parent.removedIds.filter(r => r !== id) } };
  }

  parentRemoveFromCollection(id: string, parent: ParentControls, parentAuthenticated: boolean): { ok: boolean; error?: string; controls: ParentControls } {
    if (!parentAuthenticated) return { ok: false, error: 'Parent controls are protected: parent authentication required.', controls: parent };
    return {
      ok: true,
      controls: {
        ...parent,
        approvedCollectionIds: parent.approvedCollectionIds === null ? null : parent.approvedCollectionIds.filter(c => c !== id),
        removedIds: [...new Set([...parent.removedIds, id])],
      },
    };
  }

  parentSetRestrictedCategories(categories: KidsCategory[], parent: ParentControls, parentAuthenticated: boolean): { ok: boolean; error?: string; controls: ParentControls } {
    if (!parentAuthenticated) return { ok: false, error: 'Parent controls are protected: parent authentication required.', controls: parent };
    return { ok: true, controls: { ...parent, restrictedCategories: [...categories] } };
  }

  recordViewing(id: string): boolean {
    const rec = this.videos.get(id);
    if (!rec || rec.status !== 'approved') return false;
    this.viewingActivity.push({ videoId: id, title: rec.title, watchedAt: now() });
    return true;
  }

  private mustGet(id: string): KidsVideoRecord {
    const rec = this.videos.get(id);
    if (!rec) throw new Error(`Unknown video ${id} — unregistered videos can never enter Kids Mode.`);
    return rec;
  }
}

/** Clean automated signals helper for demos/tests: every modality checked, all low. */
export function cleanSignals(score = 0.02): AutomatedSignals {
  const per: Partial<Record<KidsHarmCategory, number>> = {};
  for (const harm of KIDS_HARM_CATEGORIES) per[harm] = score;
  return { frames: { ...per }, audio: { ...per }, captions: { ...per }, text: { ...per }, metadata: { ...per } };
}
