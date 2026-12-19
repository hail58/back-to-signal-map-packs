// Creator Promotions prototype logic.
// BIG RULE: no interruptive advertising. Promotions are voluntary, clearly
// disclosed, separate from playback, never inserted into the regular feed as
// ads, never auto-redirect, and never buy algorithmic priority/pay-for-reach.
// Everything here is simulated/sample data: no real brand offers, payments,
// product tracking, or guaranteed earnings.

export type DisclosureKind = 'paid-partnership' | 'free-product' | 'own-product' | 'recommendation';

export interface PromotionProduct {
  id: string;
  creator: string;
  name: string;
  description: string;
  image: string;
  link: string;
  collection: string;
  disclosure: DisclosureKind;
  brand?: string;
  priceLabel?: string;
  simulated: true;
}

export interface ReelPromotion {
  reelId: string;
  productId: string;
}

export interface BrandOffer {
  id: string;
  brand: string;
  amount: number;
  deliverable: string;
  requirements: string;
  deadline: string;
  disclosure: DisclosureKind;
  freeProduct?: string;
  terms: string;
}

export const DISCLOSURE_LABELS: Record<DisclosureKind, string> = {
  'paid-partnership': 'Paid partnership — Sponsored',
  'free-product': 'Free product received — Sponsored',
  'own-product': "Creator's own product",
  recommendation: 'Creator recommendation — not sponsored',
};

export const PROMOTION_REPORT_REASONS = [
  'Scam or fake product',
  'Misleading promotion',
  'Prohibited product',
  'Undisclosed sponsorship',
  'Unsafe product claim',
  'Other promotion problem',
] as const;

const U = (id: string) => `https://images.unsplash.com/${id}?w=640&q=82&auto=format&fit=crop`;

export const SAMPLE_PRODUCTS: PromotionProduct[] = [
  {
    id: 'prod-trail-mix', creator: '@NorthPeakReal', name: 'TrailMix Co. Summit Blend',
    description: 'The trail snack I actually pack for summit days. Sample product — seller page is simulated.',
    image: U('photo-1506905925346-21bda4d32df4'), link: 'https://example.com/trailmix-summit-blend',
    collection: 'Trail Favorites', disclosure: 'paid-partnership', brand: 'TrailMix Co.', priceLabel: '$12 sample price', simulated: true,
  },
  {
    id: 'prod-luma-lens', creator: '@NovaCreates', name: 'Luma Lens Phone Kit',
    description: 'Phone lens kit used on this AI film shoot. I received this free to try — disclosed here.',
    image: U('photo-1492691527719-9d1e07e534b4'), link: 'https://example.com/luma-lens-kit',
    collection: 'Creator Gear', disclosure: 'free-product', brand: 'Luma Lens', priceLabel: '$49 sample price', simulated: true,
  },
  {
    id: 'prod-ember-jacket', creator: '@GoldenHourLab', name: 'Ember Outfitters Desert Jacket',
    description: 'Light jacket I wear on desert shoots. Tap only if you want product details.',
    image: U('photo-1509316785289-025f5b846b35'), link: 'https://example.com/ember-desert-jacket',
    collection: 'Desert Kit', disclosure: 'recommendation', brand: 'Ember Outfitters', priceLabel: '$89 sample price', simulated: true,
  },
  {
    id: 'prod-own-print', creator: '@you', name: 'My RipGo Creator Print',
    description: 'Your own sample product. Viewers browse voluntarily from your storefront.',
    image: U('photo-1493225457124-a3eb161ffa5f'), link: 'https://example.com/my-creator-print',
    collection: 'My Products', disclosure: 'own-product', priceLabel: '$20 sample price', simulated: true,
  },
];

// A promotion is attached to a creator's own video as voluntary product info.
// It does not insert a sponsored video into anyone's feed and does not change
// ranking/reach.
export const SAMPLE_REEL_PROMOTIONS: ReelPromotion[] = [
  { reelId: 'r3', productId: 'prod-trail-mix' },
  { reelId: 'a1', productId: 'prod-luma-lens' },
  { reelId: 'r5', productId: 'prod-ember-jacket' },
];

export const BRAND_OFFERS: BrandOffer[] = [
  {
    id: 'p1', brand: 'TrailMix Co.', amount: 250,
    deliverable: 'One clearly labeled partnership reel featuring their trail snacks on a real hike',
    requirements: 'Show the product in use, say “Paid partnership” on screen and at the start of the caption, creator keeps creative control.',
    deadline: 'Sample deadline: 14 days after acceptance', disclosure: 'paid-partnership',
    terms: 'Creator chooses whether to accept. No feed insertion, no paid algorithmic priority, no guaranteed earnings.',
  },
  {
    id: 'p2', brand: 'Luma Lens', amount: 400,
    deliverable: 'One disclosed partnership reel showing their phone lens on a real shoot',
    requirements: 'Disclosure at the start of the caption and on screen. Honest opinion only; no scripted claims.',
    deadline: 'Sample deadline: 21 days after acceptance', disclosure: 'paid-partnership',
    freeProduct: 'One Luma Lens kit sent free — must be disclosed as a free product.',
    terms: 'No disguised sponsored post and no automatic redirect. Viewers tap product info voluntarily.',
  },
  {
    id: 'p3', brand: 'Ember Outfitters', amount: 175,
    deliverable: 'One disclosed partnership post from a creator event',
    requirements: 'Label “Sponsored” clearly, show the jacket in real use, no medical/safety claims.',
    deadline: 'Sample deadline: 10 days after acceptance', disclosure: 'paid-partnership',
    terms: 'Brand cannot buy algorithmic priority or extra views. Creator may decline with no penalty.',
  },
];

export function disclosureLabel(kind: DisclosureKind): string {
  return DISCLOSURE_LABELS[kind];
}

export function isSponsored(kind: DisclosureKind): boolean {
  return kind === 'paid-partnership' || kind === 'free-product';
}

export function validateProductLink(link: string): { ok: boolean; reason?: string } {
  const value = link.trim();
  if (!value) return { ok: false, reason: 'Add a product website link.' };
  let url: URL;
  try { url = new URL(value); } catch { return { ok: false, reason: 'Product link must be a full https:// website link.' }; }
  if (url.protocol !== 'https:') return { ok: false, reason: 'Product links must use https:// for safety.' };
  if (!url.hostname.includes('.')) return { ok: false, reason: 'Product link needs a real-looking seller hostname.' };
  return { ok: true };
}

export function createProduct(input: {
  creator: string; name: string; description: string; image: string; link: string;
  collection?: string; disclosure: DisclosureKind; brand?: string; priceLabel?: string;
}): { ok: true; product: PromotionProduct } | { ok: false; reason: string } {
  if (!input.name.trim()) return { ok: false, reason: 'Give the product a name.' };
  if (!input.description.trim()) return { ok: false, reason: 'Add a short honest description.' };
  if (!input.image.trim()) return { ok: false, reason: 'Choose a product picture.' };
  const link = validateProductLink(input.link);
  if (!link.ok) return { ok: false, reason: link.reason! };
  return {
    ok: true,
    product: {
      id: 'prod-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      creator: input.creator,
      name: input.name.trim(),
      description: input.description.trim(),
      image: input.image.trim(),
      link: input.link.trim(),
      collection: (input.collection || 'My Products').trim() || 'My Products',
      disclosure: input.disclosure,
      brand: input.brand?.trim() || undefined,
      priceLabel: input.priceLabel?.trim() || undefined,
      simulated: true,
    },
  };
}

export function productsForCreator(products: readonly PromotionProduct[], creator: string, hiddenIds: ReadonlySet<string> = new Set()): PromotionProduct[] {
  return products.filter(p => p.creator === creator && !hiddenIds.has(p.id));
}

export function collectionsForCreator(products: readonly PromotionProduct[], creator: string, hiddenIds: ReadonlySet<string> = new Set()): { collection: string; products: PromotionProduct[] }[] {
  const groups = new Map<string, PromotionProduct[]>();
  for (const p of productsForCreator(products, creator, hiddenIds)) {
    groups.set(p.collection, [...(groups.get(p.collection) || []), p]);
  }
  return [...groups.entries()].map(([collection, items]) => ({ collection, products: items }));
}

export function promotionForReel(
  attachments: readonly ReelPromotion[], products: readonly PromotionProduct[], reelId: string,
  hiddenIds: ReadonlySet<string> = new Set(), kidsMode = false,
): PromotionProduct | null {
  if (kidsMode) return null; // Promotions are always out of Kids Mode.
  const att = attachments.find(a => a.reelId === reelId);
  if (!att || hiddenIds.has(att.productId)) return null;
  return products.find(p => p.id === att.productId) || null;
}

export function attachProductToReel(attachments: readonly ReelPromotion[], reelId: string, productId: string): ReelPromotion[] {
  return [...attachments.filter(a => a.reelId !== reelId), { reelId, productId }];
}

export function detachProduct(attachments: readonly ReelPromotion[], productId: string): ReelPromotion[] {
  return attachments.filter(a => a.productId !== productId);
}

export function removeProduct(products: readonly PromotionProduct[], attachments: readonly ReelPromotion[], productId: string): { products: PromotionProduct[]; attachments: ReelPromotion[] } {
  return { products: products.filter(p => p.id !== productId), attachments: detachProduct(attachments, productId) };
}

export const PRODUCT_PICTURE_CHOICES = [
  { id: 'print', label: 'Creator print picture', image: U('photo-1493225457124-a3eb161ffa5f') },
  { id: 'gear', label: 'Creator gear picture', image: U('photo-1492691527719-9d1e07e534b4') },
  { id: 'trail', label: 'Trail product picture', image: U('photo-1506905925346-21bda4d32df4') },
  { id: 'jacket', label: 'Jacket product picture', image: U('photo-1509316785289-025f5b846b35') },
] as const;

// Links open ONLY from an explicit viewer tap. Rendering, scrolling, autoplay,
// or opening a product sheet must never call this / redirect.
export function productLinkAction(product: PromotionProduct, explicitTap: boolean): { open: boolean; url?: string; reason?: string } {
  if (!explicitTap) return { open: false, reason: 'No automatic redirects — viewer must tap.' };
  const valid = validateProductLink(product.link);
  if (!valid.ok) return { open: false, reason: valid.reason };
  return { open: true, url: product.link };
}

export function reportPromotion(hiddenIds: ReadonlySet<string>, productId: string, reason: string): { hiddenIds: Set<string>; accepted: boolean } {
  const next = new Set(hiddenIds);
  if (!PROMOTION_REPORT_REASONS.includes(reason as any)) return { hiddenIds: next, accepted: false };
  next.add(productId); // reported promotion is hidden from this viewer immediately
  return { hiddenIds: next, accepted: true };
}

export type OfferStatus = 'Offer' | 'Accepted' | 'Declined';
export function decideOffer(current: OfferStatus, decision: 'accept' | 'decline'): OfferStatus {
  if (current !== 'Offer') return current;
  return decision === 'accept' ? 'Accepted' : 'Declined';
}

// Guardrail constants asserted by tests and shown in UI copy.
export const PROMOTION_RULES = {
  interruptiveAds: false,
  sponsoredFeedInsertion: false,
  automaticRedirects: false,
  paidAlgorithmicBoost: false,
  kidsModePromotions: false,
  guaranteedEarnings: false,
  creatorChoice: true,
  disclosureRequired: true,
  voluntaryTapOnly: true,
} as const;
