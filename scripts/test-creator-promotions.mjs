import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BRAND_OFFERS, PROMOTION_REPORT_REASONS, PROMOTION_RULES, SAMPLE_PRODUCTS, SAMPLE_REEL_PROMOTIONS,
  PRODUCT_PICTURE_CHOICES, attachProductToReel, collectionsForCreator, createProduct, decideOffer, detachProduct, disclosureLabel, removeProduct,
  isSponsored, productLinkAction, productsForCreator, promotionForReel, reportPromotion, validateProductLink,
} from '../promotions.ts';
import { canOpenSurface } from '../kidsContainment.ts';
import { splitMath } from '../giftBackend.ts';

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log(`PASS ${name}`); };

// No interruptive advertising guardrails
check('no interruptive ads / sponsored feed insertion / redirects / boosts', () => {
  assert.equal(PROMOTION_RULES.interruptiveAds, false);
  assert.equal(PROMOTION_RULES.sponsoredFeedInsertion, false);
  assert.equal(PROMOTION_RULES.automaticRedirects, false);
  assert.equal(PROMOTION_RULES.paidAlgorithmicBoost, false);
  assert.equal(PROMOTION_RULES.kidsModePromotions, false);
  assert.equal(PROMOTION_RULES.guaranteedEarnings, false);
  assert.equal(PROMOTION_RULES.voluntaryTapOnly, true);
  assert.equal(PROMOTION_RULES.creatorChoice, true);
});

// Product display + attachment separate from playback
check('sample products have name picture description link collection disclosure', () => {
  for (const p of SAMPLE_PRODUCTS) {
    assert.ok(p.name && p.description && p.image && p.collection && p.disclosure);
    assert.equal(validateProductLink(p.link).ok, true);
    assert.equal(p.simulated, true);
  }
});
check('reel promotion resolves voluntary product info', () => {
  const p = promotionForReel(SAMPLE_REEL_PROMOTIONS, SAMPLE_PRODUCTS, 'r3');
  assert.equal(p?.id, 'prod-trail-mix');
});
check('attach product replaces reel attachment without feed insertion', () => {
  const next = attachProductToReel(SAMPLE_REEL_PROMOTIONS, 'r3', 'prod-luma-lens');
  assert.equal(next.filter(a => a.reelId === 'r3').length, 1);
  assert.equal(promotionForReel(next, SAMPLE_PRODUCTS, 'r3')?.id, 'prod-luma-lens');
});

// Links: explicit tap only, https only
check('product link never opens without explicit tap', () => {
  assert.equal(productLinkAction(SAMPLE_PRODUCTS[0], false).open, false);
  assert.equal(productLinkAction(SAMPLE_PRODUCTS[0], true).open, true);
});
check('unsafe product links rejected', () => {
  assert.equal(validateProductLink('http://example.com/x').ok, false);
  assert.equal(validateProductLink('javascript:alert(1)').ok, false);
  assert.equal(validateProductLink('not a link').ok, false);
  assert.equal(createProduct({ creator: '@you', name: 'X', description: 'Y', image: 'img', link: 'http://bad.example', disclosure: 'own-product' }).ok, false);
});
check('creator can add own product with disclosure', () => {
  const r = createProduct({ creator: '@you', name: 'Print', description: 'Mine', image: 'img', link: 'https://example.com/print', collection: 'Art', disclosure: 'own-product' });
  assert.equal(r.ok, true);
  assert.equal(r.product.collection, 'Art');
  assert.equal(disclosureLabel(r.product.disclosure), "Creator's own product");
});

// Sponsored labels / free product disclosure
check('paid and free-product disclosures are sponsored labels', () => {
  assert.match(disclosureLabel('paid-partnership'), /Paid partnership — Sponsored/);
  assert.match(disclosureLabel('free-product'), /Free product received — Sponsored/);
  assert.equal(isSponsored('paid-partnership'), true);
  assert.equal(isSponsored('free-product'), true);
  assert.equal(isSponsored('recommendation'), false);
});

// Storefront collections voluntary browse
check('storefront groups products into collections', () => {
  const groups = collectionsForCreator(SAMPLE_PRODUCTS, '@NorthPeakReal');
  assert.equal(groups[0].collection, 'Trail Favorites');
  assert.equal(groups[0].products[0].id, 'prod-trail-mix');
  assert.equal(productsForCreator(SAMPLE_PRODUCTS, '@you').length, 1);
});

// Brand Partnership Center offers
check('brand offers show payment requirements deadline disclosure', () => {
  for (const o of BRAND_OFFERS) assert.ok(o.amount > 0 && o.requirements && o.deadline && o.disclosure && o.terms);
  assert.ok(BRAND_OFFERS.some(o => o.freeProduct));
});
check('creator accept/decline choice, decided offers stay decided', () => {
  assert.equal(decideOffer('Offer', 'accept'), 'Accepted');
  assert.equal(decideOffer('Offer', 'decline'), 'Declined');
  assert.equal(decideOffer('Accepted', 'decline'), 'Accepted');
  assert.equal(decideOffer('Declined', 'accept'), 'Declined');
});

// Reporting scams/misleading/prohibited hides product
check('report reasons cover scam misleading prohibited undisclosed', () => {
  for (const r of ['Scam or fake product', 'Misleading promotion', 'Prohibited product', 'Undisclosed sponsorship'])
    assert.ok(PROMOTION_REPORT_REASONS.includes(r));
});
check('reported promotion hidden from reel and storefront', () => {
  const { hiddenIds, accepted } = reportPromotion(new Set(), 'prod-trail-mix', 'Scam or fake product');
  assert.equal(accepted, true);
  assert.equal(promotionForReel(SAMPLE_REEL_PROMOTIONS, SAMPLE_PRODUCTS, 'r3', hiddenIds), null);
  assert.equal(productsForCreator(SAMPLE_PRODUCTS, '@NorthPeakReal', hiddenIds).length, 0);
  assert.equal(reportPromotion(new Set(), 'prod-trail-mix', 'bogus').accepted, false);
});

// Kids Mode restrictions
check('promotions out of Kids Mode at logic and surface level', () => {
  assert.equal(promotionForReel(SAMPLE_REEL_PROMOTIONS, SAMPLE_PRODUCTS, 'r3', new Set(), true), null);
  for (const surface of ['promotions', 'storefront', 'brandPartnerships']) {
    assert.equal(canOpenSurface(true, surface), false);
    assert.equal(canOpenSurface(false, surface), true);
  }
});

// Money split preserved
check('promotion/partnership earnings keep 80/20 after external fee', () => {
  const m = splitMath(250, 'direct');
  assert.equal(m.fee, 25); assert.equal(m.remaining, 225);
  assert.equal(m.creator, 180); assert.equal(m.platform, 45);
});

// App wiring / iPhone layout / no interruption copy
const app = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
check('App wires voluntary chip, storefront, product sheet, report, center', () => {
  for (const s of ['Creator Promotions', 'Brand Partnership Center', 'Creator Storefront', 'Product information',
    'Report Promotion', 'View on Seller Website', 'Tap for product info · optional',
    'no commercials before videos', 'no automatic redirects', 'no paid algorithmic boosts',
    'Promotions stay out of Kids Mode', 'Earnings are never guaranteed', 'breakdown.promotions'])
    assert.ok(app.includes(s), s);
});
check('product chip hidden in Kids and link opens only via explicit handler', () => {
  assert.ok(app.includes('{!kids && promotion &&'));
  assert.ok(app.includes('productLinkAction(product, true)'));
  assert.ok(!app.includes('productLinkAction(product, false)'));
  assert.ok(app.includes("canOpenSurface(kids, 'promotions')"));
});
check('narrow iPhone promotion chip and business tabs wrap', () => {
  assert.ok(app.includes("promotionChip: { flexDirection: 'row'"));
  assert.ok(app.includes("maxWidth: '100%'"));
  assert.ok(app.includes("bizTabs: { flexDirection: 'row', flexWrap: 'wrap'"));
  assert.ok(app.includes("['promotions', 'Creator Promotions']"));
  assert.ok(app.includes("['partnerships', 'Brand Partnerships']"));
});

check('manage: detach and remove product clears storefront and attachments', () => {
  assert.equal(detachProduct(SAMPLE_REEL_PROMOTIONS, 'prod-trail-mix').some(a => a.productId === 'prod-trail-mix'), false);
  const next = removeProduct(SAMPLE_PRODUCTS, SAMPLE_REEL_PROMOTIONS, 'prod-trail-mix');
  assert.equal(next.products.some(p => p.id === 'prod-trail-mix'), false);
  assert.equal(next.attachments.some(a => a.productId === 'prod-trail-mix'), false);
});
check('picture choices available for add-product flow', () => {
  assert.ok(PRODUCT_PICTURE_CHOICES.length >= 3);
  for (const c of PRODUCT_PICTURE_CHOICES) assert.ok(c.label && c.image.startsWith('https://'));
});
check('own Profile and Creator Business expose clear Promotions entry, partnerships separate', () => {
  for (const s of ['Creator Promotions — Add & Manage Products', 'Brand Partnerships — View Offers',
    'Open Creator Promotions', 'Product picture', 'Attach to My Video', 'manage promotions',
    'attach only when the creator picks a video'])
    assert.ok(app.includes(s), s);
});

console.log(`\nCreator Promotions: ${passed}/${passed} PASS`);
