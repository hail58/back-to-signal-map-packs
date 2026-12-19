// RipGo Kids Mode containment rules (prototype).
// Single source of truth used by App.tsx navigation/render guards and by
// scripts/test-kids-containment.mjs. Kids Mode is a locked surface: only the
// kid-safe video feed is reachable. Every other tab/route/surface resolves
// back to Home or is refused, so no tap, deep state, or stale overlay can
// bypass it. Leaving Kids Mode still requires the parent PIN (kidsPin.ts).

export type RipGoTab = 'Home' | 'Explore' | 'Create' | 'Activity' | 'Profile';

export const ALL_TABS: readonly RipGoTab[] = ['Home', 'Explore', 'Create', 'Activity', 'Profile'];

/** The only tab that exists while Kids Mode is active. */
export const KIDS_ALLOWED_TABS: readonly RipGoTab[] = ['Home'];

/** Tabs that must be hidden and unreachable in Kids Mode. */
export const KIDS_RESTRICTED_TABS: readonly RipGoTab[] = ['Explore', 'Create', 'Activity', 'Profile'];

export function canAccessTab(kidsMode: boolean, tab: RipGoTab): boolean {
  return !kidsMode || KIDS_ALLOWED_TABS.includes(tab);
}

/** Any navigation request in Kids Mode lands on the kid-safe feed. */
export function resolveTab(kidsMode: boolean, requested: RipGoTab): RipGoTab {
  return canAccessTab(kidsMode, requested) ? requested : 'Home';
}

/** Non-tab surfaces that must never open in Kids Mode. */
export const KIDS_RESTRICTED_SURFACES = [
  'creatorProfile',
  'collections',
  'comments',
  'gifts',
  'messages',
  'settings',
  'share',
  'save',
  'report',
  'fanclub',
  'exclusive',
  'earnings',
  'business',
  'activity',
  'explore',
  'create',
  'sounds',
  'soundPage',
  'reactions',
  'emojiPicker',
  'stickers',
  'promotions',
  'storefront',
  'brandPartnerships',
] as const;

export type KidsRestrictedSurface = (typeof KIDS_RESTRICTED_SURFACES)[number];

export function canOpenSurface(kidsMode: boolean, surface: KidsRestrictedSurface): boolean {
  return !kidsMode;
}

/** Kids feed: approved kid-safe reels only, regardless of feed selection. */
export function kidSafeOnly<T extends { kidSafe?: boolean }>(reels: readonly T[]): T[] {
  return reels.filter(r => r.kidSafe === true);
}
