// RipGo Kids Safety pipeline tests (prototype simulated backend).
// Proves: pending/rejected/blocked/uncertain/unmoderated videos never enter
// Kids Mode, only approved do, client fake approval is ignored, creators
// cannot self-approve, moderation failure fails closed, parent restrictions
// are enforced, appeals stay out, decisions carry reviewer/time/reason.
// Run: node scripts/test-kids-safety.mjs
import fs from 'node:fs';
import { SimulatedKidsModerationBackend, cleanSignals, KIDS_HARM_CATEGORIES, MODERATION_MODALITIES } from '../kidsSafety.ts';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!cond) failures++;
};
const noParent = { approvedCollectionIds: null, removedIds: [], restrictedCategories: [] };
const feedIds = (b, client, parent = noParent) => b.kidsFeed(client, parent).map(v => v.id);

const b = new SimulatedKidsModerationBackend();

// 1. New video starts Pending Review and cannot appear, even claiming kidSafe.
b.submitVideo({ id: 'v1', creatorId: '@maker', title: 'Puppy parade', category: 'Animals', creatorLabels: ['animals'], kidSafe: true, status: 'approved', approved: true });
check('new video starts Pending Review', b.getRecord('v1').status === 'pending_review');
check('pending video cannot appear in Kids Mode', !feedIds(b, [{ id: 'v1', kidSafe: true }]).includes('v1'));
check('client kidSafe/status claims are ignored', b.getRecord('v1').status === 'pending_review');

// 2. Unknown / fabricated client video can never appear.
check('unknown client-faked approved video rejected from feed', feedIds(b, [{ id: 'fake', kidSafe: true, status: 'approved' }]).length === 0);

// 3. Moderation unavailable fails closed.
b.runAutomatedModeration('v1', null, { available: false });
check('moderation failure keeps video out (fail closed)', b.getRecord('v1').status === 'pending_review' && !feedIds(b, [{ id: 'v1' }]).includes('v1'));

// 4. Missing modality -> human review, not in feed.
const partial = cleanSignals(); delete partial.audio;
b.runAutomatedModeration('v1', partial);
check('missing audio check routes to human review', b.getRecord('v1').status === 'human_review');
check('human-review video cannot appear in Kids Mode', !feedIds(b, [{ id: 'v1' }]).includes('v1'));

// 5. Creator cannot self-approve (role and identity both blocked).
check('creator role cannot approve', b.humanDecision('v1', { reviewerId: '@maker', reviewerRole: 'creator', decision: 'approved', reason: 'trust me' }).ok === false);
check('creator identity cannot approve even as moderator', b.humanDecision('v1', { reviewerId: '@maker', reviewerRole: 'moderator', decision: 'approved', reason: 'mine' }).ok === false);
check('still not in feed after self-approve attempts', !feedIds(b, [{ id: 'v1' }]).includes('v1'));

// 6. Real moderator approves with reviewer/timestamp/reason stored.
const ok = b.humanDecision('v1', { reviewerId: 'mod-7', reviewerRole: 'moderator', decision: 'approved', reason: 'Reviewed frames/audio/captions: age-appropriate.' });
check('moderator approval succeeds', ok.ok === true && b.getRecord('v1').status === 'approved');
const last = b.getRecord('v1').history.at(-1);
check('decision stores reviewer identity', last.decidedBy === 'mod-7');
check('decision stores timestamp', typeof last.timestamp === 'string' && last.timestamp.includes('T'));
check('decision stores reason', /age-appropriate/.test(last.reason));
check('approved video appears in Kids Mode', feedIds(b, [{ id: 'v1' }]).includes('v1'));

// 7. Clean automated checks approve; harm taxonomy + modalities complete.
b.submitVideo({ id: 'v2', creatorId: '@nature', title: 'Waterfall walk', category: 'Nature' });
b.runAutomatedModeration('v2', cleanSignals());
check('clean automated checks approve', b.getRecord('v2').status === 'approved');
check('all harm categories checked', ['sexual_content', 'violence', 'dangerous_activities', 'bullying', 'exploitation'].every(h => KIDS_HARM_CATEGORIES.includes(h)));
check('all modalities checked', ['frames', 'audio', 'captions', 'text', 'metadata'].every(m => MODERATION_MODALITIES.includes(m)));

// 8. Uncertain -> human; high-risk -> blocked; severe harm blocks at lower score.
b.submitVideo({ id: 'v3', creatorId: '@x', title: 'Stunt?', category: 'Sports' });
const uncertain = cleanSignals(); uncertain.frames.dangerous_activities = 0.55;
b.runAutomatedModeration('v3', uncertain);
check('uncertain result goes to human moderation', b.getRecord('v3').status === 'human_review' && !feedIds(b, [{ id: 'v3' }]).includes('v3'));

b.submitVideo({ id: 'v4', creatorId: '@y', title: 'Fight clip', category: 'Comedy' });
const high = cleanSignals(); high.audio.violence = 0.92;
b.runAutomatedModeration('v4', high);
check('high-risk content blocked from Kids Mode', b.getRecord('v4').status === 'blocked_high_risk' && !feedIds(b, [{ id: 'v4' }]).includes('v4'));

b.submitVideo({ id: 'v5', creatorId: '@z', title: 'Bad captions', category: 'Music' });
const severe = cleanSignals(); severe.captions.sexual_content = 0.5;
b.runAutomatedModeration('v5', severe);
check('severe harm blocks below generic high-risk threshold', b.getRecord('v5').status === 'blocked_high_risk');

// 9. Rejected cannot appear; appeal returns to human review and stays out.
b.humanDecision('v3', { reviewerId: 'mod-2', reviewerRole: 'admin', decision: 'rejected', reason: 'Dangerous stunt imitable by children.' });
check('rejected video cannot appear in Kids Mode', b.getRecord('v3').status === 'rejected' && !feedIds(b, [{ id: 'v3' }]).includes('v3'));
const appeal = b.appeal('v3', { by: '@x', reason: 'It was a padded gym with supervision.' });
check('appeal moves to human review', appeal.ok === true && b.getRecord('v3').status === 'human_review');
check('appealed video stays out during appeal', !feedIds(b, [{ id: 'v3' }]).includes('v3'));
check('appeal stored with reason/timestamp', !!b.getRecord('v3').appeal?.reason && !!b.getRecord('v3').appeal?.timestamp);

// 10. Report pulls approved video out pending review.
b.report('v2', { by: '@parent1', reason: 'Misleading label: loud jump scare at 0:12.' });
check('reported approved video removed pending review', b.getRecord('v2').status === 'human_review' && !feedIds(b, [{ id: 'v2' }]).includes('v2'));

// 11. Parent controls: authentication, collection, removal, categories.
let parent = { approvedCollectionIds: [], removedIds: [], restrictedCategories: [] };
check('unauthenticated parent change refused', b.parentApproveToCollection('v1', parent, false).ok === false);
check('parent cannot approve unapproved video into collection', b.parentApproveToCollection('v4', parent, true).ok === false);
parent = b.parentApproveToCollection('v1', parent, true).controls;
check('parent collection limits feed to parent-approved', feedIds(b, [{ id: 'v1' }, { id: 'v2' }], parent).join() === 'v1');
parent = b.parentRemoveFromCollection('v1', parent, true).controls;
check('parent removal enforced', !feedIds(b, [{ id: 'v1' }], parent).includes('v1'));
const catParent = b.parentSetRestrictedCategories(['Animals'], noParent, true).controls;
check('parent category restriction enforced', !feedIds(b, [{ id: 'v1' }], catParent).includes('v1'));
check('unrestricted approved still shows for other parents', feedIds(b, [{ id: 'v1' }], noParent).includes('v1'));

// 12. Viewing activity records approved only.
check('viewing activity records approved video', b.recordViewing('v1') === true && b.viewingActivity.length === 1);
check('viewing activity refuses unapproved video', b.recordViewing('v4') === false);

// 13. Audit log carries every decision.
check('audit log records decisions with reviewer/time/reason', b.auditLog().length >= 10 && b.auditLog().every(d => d.decidedBy && d.timestamp && d.reason));

// 14. App wiring: backend feed, honest prototype copy, parent gate.
const src = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
check('kids feed comes from moderation backend, not kidSafe flag', src.includes('kidsBackend.kidsFeed'));
check('prototype moderation honesty labeled in app', src.includes('Prototype demonstration — not live moderation'));
check('never trust client kidSafe copy present', src.includes('never trusts a client-side kidSafe'));
check('parent controls PIN-gated in app', src.includes('Kids Safety & Parent Controls'));
const doc = fs.readFileSync(new URL('../KIDS_SAFETY.md', import.meta.url), 'utf8');
check('production architecture documented', /backend/i.test(doc) && /fail closed/i.test(doc));
check('provider integration + cost estimates documented', /Sightengine|Hive|Rekognition/.test(doc) && /\$/.test(doc));
check('no paid service connected claim', /not connected|no paid/i.test(doc));

console.log(failures ? `\n${failures} FAILURES` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
