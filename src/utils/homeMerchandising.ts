import { Product } from '../components/ProductDetailModal';

export type HomeMerchandisingSectionId =
  | 'still_looking'
  | 'deals_accessories'
  | 'last_time_sale'
  | 'brands_spotlight'
  | 'interesting_finds'
  | 'sale_ad_grid'
  | 'top_value_deals'
  | 'suggested_for_you'
  | 'more_products'
  | 'cat_electronics'
  | 'cat_fashion'
  | 'cat_mobiles'
  | 'cat_home'
  | 'cat_grocery'
  | 'cat_beauty'
  | 'cat_appliances'
  | 'cat_footwear'
  | 'cat_toys';

export type MerchandisingThemeKey =
  | 'periwinkle_frost'
  | 'crimson_deals_row'
  | 'clearance_royal_blue'
  | 'pearl_rose_studio'
  | 'festive_crimson_finds'
  | 'campaign_ad_grid'
  | 'golden_amber_grid'
  | 'mint_botanical'
  | 'terracotta_sand'
  | 'cat_tech_console'
  | 'cat_atelier_arch'
  | 'cat_living_tile'
  | 'cat_apothecary_pebble'
  | 'cat_kinetic_track'
  | 'cat_joy_stack';

export interface MerchandisingItemOverride {
  ribbonText?: string;
  caption?: string;
  brandLabel?: string;
  isAd?: boolean;
}

export interface HomeMerchandisingSectionConfig {
  id: HomeMerchandisingSectionId;
  title: string;
  subtitle: string;
  badgeText: string;
  themeKey: MerchandisingThemeKey;
  themeName: string;
  sourceLabel: string;
  sourceDetails: string;
  rankingDetails: string;
  enabled: boolean;
  showAdBadge?: boolean;
  bannerTitle?: string;
  bannerSubtitle?: string;
  bannerCtaText?: string;
  bannerImageUrl?: string;
  scheduleStartsAt?: string | null;
  scheduleEndsAt?: string | null;
  maxItems: number;
  sortOrder: number;
  pinnedProductIds: string[];
  itemOverrides?: Record<string, MerchandisingItemOverride>;
}

export interface StillLookingEntry {
  product: Product;
  reason: 'admin' | 'viewed' | 'wishlist' | 'cart' | 'catalog';
  reasonLabel: string;
}

export interface BrandSpotlightEntry {
  product: Product;
  headline: string;
  caption: string;
  brandLabel?: string;
  isAd?: boolean;
  isAdminCurated: boolean;
}

export interface MerchandisingCardEntry {
  product: Product;
  ribbonText: string;
  caption: string;
  brandLabel: string;
  isAd: boolean;
  isAdminCurated: boolean;
}

export interface MerchandisingProductPick {
  product: Product;
  badgeLabel?: string;
  isAdminCurated: boolean;
}

export const HOME_MERCHANDISING_CONFIG_KEY = 'aarvo_home_merchandising_v4';
export const RECENTLY_VIEWED_KEY = 'aarvo_recently_viewed_v1';

export const DEFAULT_MERCHANDISING_CONFIG: HomeMerchandisingSectionConfig[] = [
  {
    id: 'still_looking',
    title: 'Still looking for these?',
    subtitle: 'Based on items you viewed, saved & carted',
    badgeText: '',
    themeKey: 'periwinkle_frost',
    themeName: 'Periwinkle Lavender Frost',
    sourceLabel: 'Admin Pins + Real Browsing History',
    sourceDetails:
      'Sirf user ke dekhe hue, wishlist ya cart ke real items (ya Admin pinned items) yahan dikhte hain.',
    rankingDetails: 'Koi fake item nahi — khali hone par section hide rehta hai.',
    enabled: true,
    showAdBadge: false,
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 3,
    sortOrder: 0,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'deals_accessories',
    title: 'Deals on accessories',
    subtitle: '',
    badgeText: '',
    themeKey: 'crimson_deals_row',
    themeName: 'Horizontal Deals Strip',
    sourceLabel: 'Admin Published Only',
    sourceDetails:
      'Jab tak Admin panel se real products pin karke Enable & Save na karein, yeh section app me nahi dikhega.',
    rankingDetails: 'Sirf Admin-pinned products aur custom labels dikhte hain.',
    enabled: false,
    showAdBadge: false,
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 6,
    sortOrder: 1,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'last_time_sale',
    title: 'Last time on sale',
    subtitle: '',
    badgeText: '',
    themeKey: 'clearance_royal_blue',
    themeName: 'Royal Blue Clearance Timer',
    sourceLabel: 'Admin Published + Real Schedule Only',
    sourceDetails:
      'Admin jab tak products pin karke Enable & End Date/Time save na kare, yeh section aur countdown timer nahi dikhega.',
    rankingDetails: 'Real schedule end time par hi timer dikhta hai.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 6,
    sortOrder: 2,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'brands_spotlight',
    title: 'Brands in spotlight',
    subtitle: '',
    badgeText: '',
    themeKey: 'pearl_rose_studio',
    themeName: 'Spotlight Banner + 3-Col Row',
    sourceLabel: 'Admin Published Sponsored Campaign Only',
    sourceDetails:
      'Jab tak kisi company ka real sponsored campaign na ho aur Admin banner image/products publish na kare, koi fake banner ya AD tag nahi dikhega.',
    rankingDetails: 'Banner sirf Admin Banner Image URL save karne par hi show hota hai.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 3,
    sortOrder: 3,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'interesting_finds',
    title: 'Interesting finds',
    subtitle: '',
    badgeText: '',
    themeKey: 'festive_crimson_finds',
    themeName: 'Festive Crimson 2-Card Showcase',
    sourceLabel: 'Admin Published Only',
    sourceDetails: 'Sirf Admin-pinned 2 products enable hone par show hote hain.',
    rankingDetails: 'Auto fallback band hai — koi fake card nahi dikhega.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 2,
    sortOrder: 4,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'sale_ad_grid',
    title: 'Featured Campaigns',
    subtitle: '',
    badgeText: '',
    themeKey: 'campaign_ad_grid',
    themeName: 'Campaign Sale 3×2 Grid',
    sourceLabel: 'Admin Published Sponsored Grid Only',
    sourceDetails:
      'AD tag aur brand label sirf tab dikhenge jab Admin kisi sponsored company ke liye explicitly ON karke publish kare.',
    rankingDetails: 'Default me hidden aur AD tag OFF rehta hai.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerCtaText: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 6,
    sortOrder: 5,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'top_value_deals',
    title: 'Top Value Deals',
    subtitle: '',
    badgeText: '',
    themeKey: 'golden_amber_grid',
    themeName: 'Golden Amber Grid',
    sourceLabel: 'Admin Published Only',
    sourceDetails: 'Sirf Admin-pinned best-value products publish karne par show hote hain.',
    rankingDetails: 'Default me hidden rehta hai.',
    enabled: false,
    showAdBadge: false,
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 3,
    sortOrder: 6,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'suggested_for_you',
    title: 'Suggested For You',
    subtitle: '',
    badgeText: '',
    themeKey: 'mint_botanical',
    themeName: 'Mint-Sage Botanical',
    sourceLabel: 'Admin Published Only',
    sourceDetails: 'Sirf Admin-pinned curated products publish karne par show hote hain.',
    rankingDetails: 'Default me hidden rehta hai.',
    enabled: false,
    showAdBadge: false,
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 3,
    sortOrder: 7,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'more_products',
    title: 'More products for you',
    subtitle: 'Explore published AARVO marketplace listings',
    badgeText: '',
    themeKey: 'terracotta_sand',
    themeName: 'Warm Terracotta Sand',
    sourceLabel: 'Live Published Catalog',
    sourceDetails: 'Sirf backend se published real catalog products 2-column grid me dikhte hain.',
    rankingDetails: 'Admin pinned products first, followed by live published catalog.',
    enabled: true,
    showAdBadge: false,
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 8,
    sortOrder: 8,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'cat_electronics',
    title: 'Electronics Storefront',
    subtitle: '',
    badgeText: '',
    themeKey: 'cat_tech_console',
    themeName: 'Tech Console (Original AARVO)',
    sourceLabel: 'Admin Category Merchandising',
    sourceDetails: 'Electronics tab ke upar alag spotlight, banner & pinned cards Admin se publish karein.',
    rankingDetails: 'Bina Admin publish kiye sirf real Electronics products dikhte hain.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 8,
    sortOrder: 9,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'cat_fashion',
    title: 'Fashion Atelier',
    subtitle: '',
    badgeText: '',
    themeKey: 'cat_atelier_arch',
    themeName: 'Atelier Arch (Original AARVO)',
    sourceLabel: 'Admin Category Merchandising',
    sourceDetails: 'Fashion tab ke liye arched portrait card showcase & optional sponsored banner.',
    rankingDetails: 'Bina Admin publish kiye sirf real Fashion products dikhte hain.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 8,
    sortOrder: 10,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'cat_mobiles',
    title: 'Mobiles Showcase',
    subtitle: '',
    badgeText: '',
    themeKey: 'cat_tech_console',
    themeName: 'Tech Console (Original AARVO)',
    sourceLabel: 'Admin Category Merchandising',
    sourceDetails: 'Mobiles tab ke liye dedicated spotlight aur pinned launches.',
    rankingDetails: 'Bina Admin publish kiye sirf real Mobiles products dikhte hain.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 8,
    sortOrder: 11,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'cat_home',
    title: 'Home & Living Edit',
    subtitle: '',
    badgeText: '',
    themeKey: 'cat_living_tile',
    themeName: 'Living Tile (Original AARVO)',
    sourceLabel: 'Admin Category Merchandising',
    sourceDetails: 'Home & Living tab ke liye architectural split-tile showcase.',
    rankingDetails: 'Bina Admin publish kiye sirf real Home & Living products dikhte hain.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 8,
    sortOrder: 12,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'cat_grocery',
    title: 'Grocery Pantry',
    subtitle: '',
    badgeText: '',
    themeKey: 'cat_apothecary_pebble',
    themeName: 'Apothecary Pebble (Original AARVO)',
    sourceLabel: 'Admin Category Merchandising',
    sourceDetails: 'Grocery tab ke liye organic rounded pantry cards.',
    rankingDetails: 'Bina Admin publish kiye sirf real Grocery products dikhte hain.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 8,
    sortOrder: 13,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'cat_beauty',
    title: 'Beauty & Care Studio',
    subtitle: '',
    badgeText: '',
    themeKey: 'cat_apothecary_pebble',
    themeName: 'Apothecary Pebble (Original AARVO)',
    sourceLabel: 'Admin Category Merchandising',
    sourceDetails: 'Beauty & Care tab ke liye serene botanical studio cards.',
    rankingDetails: 'Bina Admin publish kiye sirf real Beauty & Care products dikhte hain.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 8,
    sortOrder: 14,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'cat_appliances',
    title: 'Appliances Hub',
    subtitle: '',
    badgeText: '',
    themeKey: 'cat_living_tile',
    themeName: 'Living Tile (Original AARVO)',
    sourceLabel: 'Admin Category Merchandising',
    sourceDetails: 'Appliances tab ke liye feature-split grid aur pinned picks.',
    rankingDetails: 'Bina Admin publish kiye sirf real Appliances products dikhte hain.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 8,
    sortOrder: 15,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'cat_footwear',
    title: 'Footwear Track',
    subtitle: '',
    badgeText: '',
    themeKey: 'cat_kinetic_track',
    themeName: 'Kinetic Track (Original AARVO)',
    sourceLabel: 'Admin Category Merchandising',
    sourceDetails: 'Footwear tab ke liye sporty kinetic showcase aur quick cart action.',
    rankingDetails: 'Bina Admin publish kiye sirf real Footwear/Sports products dikhte hain.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 8,
    sortOrder: 16,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    id: 'cat_toys',
    title: 'Toys & Baby Corner',
    subtitle: '',
    badgeText: '',
    themeKey: 'cat_joy_stack',
    themeName: 'Joy Stack (Original AARVO)',
    sourceLabel: 'Admin Category Merchandising',
    sourceDetails: 'Toys & Baby tab ke liye warm playful rounded cards.',
    rankingDetails: 'Bina Admin publish kiye sirf real Toys/Baby products dikhte hain.',
    enabled: false,
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    scheduleStartsAt: null,
    scheduleEndsAt: null,
    maxItems: 8,
    sortOrder: 17,
    pinnedProductIds: [],
    itemOverrides: {},
  },
];

const CATEGORY_TO_SECTION_ID: Record<string, HomeMerchandisingSectionId> = {
  electronics: 'cat_electronics',
  fashion: 'cat_fashion',
  mobiles: 'cat_mobiles',
  home: 'cat_home',
  grocery: 'cat_grocery',
  beauty: 'cat_beauty',
  appliances: 'cat_appliances',
  footwear: 'cat_footwear',
  sports: 'cat_footwear',
  toys: 'cat_toys',
};

export function getCategorySectionId(categoryId: string): HomeMerchandisingSectionId | null {
  const key = String(categoryId || '').trim().toLowerCase();
  if (!key || key === 'all' || key === 'more') return null;
  for (const [prefix, sectionId] of Object.entries(CATEGORY_TO_SECTION_ID)) {
    if (key === prefix || key.includes(prefix)) return sectionId;
  }
  return null;
}

export function isMerchandisingSectionActive(
  section: HomeMerchandisingSectionConfig,
  nowMs: number = Date.now()
): boolean {
  if (!section.enabled) return false;
  if (section.scheduleStartsAt) {
    const startMs = new Date(section.scheduleStartsAt).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  }
  if (section.scheduleEndsAt) {
    const endMs = new Date(section.scheduleEndsAt).getTime();
    if (!Number.isNaN(endMs) && nowMs > endMs) return false;
  }
  return true;
}

export function loadMerchandisingConfig(): HomeMerchandisingSectionConfig[] {
  if (typeof window === 'undefined') return DEFAULT_MERCHANDISING_CONFIG;
  try {
    const raw = window.localStorage.getItem(HOME_MERCHANDISING_CONFIG_KEY);
    if (!raw) return DEFAULT_MERCHANDISING_CONFIG;
    const parsed = JSON.parse(raw) as Array<Partial<HomeMerchandisingSectionConfig>>;
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_MERCHANDISING_CONFIG;

    const byId = new Map(DEFAULT_MERCHANDISING_CONFIG.map((s) => [s.id, s]));
    const merged: HomeMerchandisingSectionConfig[] = [];

    parsed.forEach((item) => {
      if (!item.id || !byId.has(item.id as HomeMerchandisingSectionId)) return;
      const base = byId.get(item.id as HomeMerchandisingSectionId)!;
      byId.delete(item.id as HomeMerchandisingSectionId);
      const rawBadge = typeof item.badgeText === 'string' ? item.badgeText.trim() : base.badgeText;
      const safeBadge =
        item.id === 'still_looking' || rawBadge.toLowerCase() === 'pink' ? '' : rawBadge;
      merged.push({
        ...base,
        title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : base.title,
        subtitle: typeof item.subtitle === 'string' ? item.subtitle : base.subtitle,
        badgeText: safeBadge,
        enabled: typeof item.enabled === 'boolean' ? item.enabled : base.enabled,
        showAdBadge:
          typeof item.showAdBadge === 'boolean' ? item.showAdBadge : base.showAdBadge,
        bannerTitle: typeof item.bannerTitle === 'string' ? item.bannerTitle : base.bannerTitle,
        bannerSubtitle:
          typeof item.bannerSubtitle === 'string' ? item.bannerSubtitle : base.bannerSubtitle,
        bannerCtaText:
          typeof item.bannerCtaText === 'string' ? item.bannerCtaText : base.bannerCtaText,
        bannerImageUrl:
          typeof item.bannerImageUrl === 'string' ? item.bannerImageUrl : base.bannerImageUrl,
        scheduleStartsAt:
          item.scheduleStartsAt === null || typeof item.scheduleStartsAt === 'string'
            ? item.scheduleStartsAt
            : base.scheduleStartsAt,
        scheduleEndsAt:
          item.scheduleEndsAt === null || typeof item.scheduleEndsAt === 'string'
            ? item.scheduleEndsAt
            : base.scheduleEndsAt,
        maxItems:
          typeof item.maxItems === 'number' && item.maxItems >= 2 && item.maxItems <= 16
            ? item.maxItems
            : base.maxItems,
        sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : base.sortOrder,
        pinnedProductIds: Array.isArray(item.pinnedProductIds)
          ? item.pinnedProductIds.map(String)
          : base.pinnedProductIds,
        itemOverrides:
          item.itemOverrides && typeof item.itemOverrides === 'object'
            ? item.itemOverrides
            : base.itemOverrides || {},
      });
    });

    byId.forEach((remaining) => merged.push(remaining));
    return merged.sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return DEFAULT_MERCHANDISING_CONFIG;
  }
}

export function saveMerchandisingConfig(config: HomeMerchandisingSectionConfig[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HOME_MERCHANDISING_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore storage limits
  }
}

export function mergeRemoteMerchandisingConfig(
  localConfig: HomeMerchandisingSectionConfig[],
  remoteSections: Array<{
    id: string;
    title?: string;
    subtitle?: string;
    badgeText?: string;
    enabled?: boolean;
    showAdBadge?: boolean;
    bannerTitle?: string;
    bannerSubtitle?: string;
    bannerCtaText?: string;
    bannerImageUrl?: string;
    scheduleStartsAt?: string | null;
    scheduleEndsAt?: string | null;
    maxItems?: number;
    sortOrder?: number;
    pinnedProductIds?: string[];
    itemOverrides?: Record<string, MerchandisingItemOverride>;
  }>
): HomeMerchandisingSectionConfig[] {
  if (!Array.isArray(remoteSections) || remoteSections.length === 0) return localConfig;
  const localById = new Map(localConfig.map((s) => [s.id, s]));
  const baseById = new Map(DEFAULT_MERCHANDISING_CONFIG.map((s) => [s.id, s]));

  const next: HomeMerchandisingSectionConfig[] = [];
  remoteSections
    .slice()
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .forEach((remote) => {
      const id = remote.id as HomeMerchandisingSectionId;
      const base = localById.get(id) || baseById.get(id);
      if (!base) return;
      baseById.delete(id);
      localById.delete(id);
      const rawBadge =
        typeof remote.badgeText === 'string' ? remote.badgeText.trim() : base.badgeText;
      const safeBadge =
        id === 'still_looking' || rawBadge.toLowerCase() === 'pink' ? '' : rawBadge;
      next.push({
        ...base,
        title: remote.title?.trim() || base.title,
        subtitle: typeof remote.subtitle === 'string' ? remote.subtitle : base.subtitle,
        badgeText: safeBadge,
        enabled: typeof remote.enabled === 'boolean' ? remote.enabled : base.enabled,
        showAdBadge:
          typeof remote.showAdBadge === 'boolean' ? remote.showAdBadge : base.showAdBadge,
        bannerTitle:
          typeof remote.bannerTitle === 'string' ? remote.bannerTitle : base.bannerTitle,
        bannerSubtitle:
          typeof remote.bannerSubtitle === 'string' ? remote.bannerSubtitle : base.bannerSubtitle,
        bannerCtaText:
          typeof remote.bannerCtaText === 'string' ? remote.bannerCtaText : base.bannerCtaText,
        bannerImageUrl:
          typeof remote.bannerImageUrl === 'string' ? remote.bannerImageUrl : base.bannerImageUrl,
        scheduleStartsAt:
          remote.scheduleStartsAt === null || typeof remote.scheduleStartsAt === 'string'
            ? remote.scheduleStartsAt
            : base.scheduleStartsAt,
        scheduleEndsAt:
          remote.scheduleEndsAt === null || typeof remote.scheduleEndsAt === 'string'
            ? remote.scheduleEndsAt
            : base.scheduleEndsAt,
        maxItems:
          typeof remote.maxItems === 'number' && remote.maxItems >= 2 && remote.maxItems <= 16
            ? remote.maxItems
            : base.maxItems,
        sortOrder: typeof remote.sortOrder === 'number' ? remote.sortOrder : base.sortOrder,
        pinnedProductIds: Array.isArray(remote.pinnedProductIds)
          ? remote.pinnedProductIds.map(String)
          : base.pinnedProductIds,
        itemOverrides:
          remote.itemOverrides && typeof remote.itemOverrides === 'object'
            ? remote.itemOverrides
            : base.itemOverrides || {},
      });
    });

  localById.forEach((remaining) => next.push(remaining));
  return next.sort((a, b) => a.sortOrder - b.sortOrder);
}

export function loadRecentlyViewedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function saveRecentlyViewedIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(ids.slice(0, 20)));
  } catch {
    // ignore storage limits
  }
}

export function getRealDiscountPercent(product: Product): number {
  if (!product.originalPrice || product.originalPrice <= product.price) return 0;
  return Math.max(
    1,
    Math.round(((product.originalPrice - product.price) * 100) / product.originalPrice)
  );
}

function buildAutoRibbon(product: Product, mode: 'price' | 'discount' | 'mixed'): string {
  const pct = getRealDiscountPercent(product);
  if (mode === 'price') {
    if (product.price <= 199) return `Under ₹${Math.max(99, Math.ceil(product.price / 10) * 10)}`;
    if (product.price <= 999) return `Under ₹${Math.ceil(product.price / 100) * 100}`;
    return `From ₹${product.price.toLocaleString('en-IN')}`;
  }
  if (mode === 'discount') {
    return pct >= 20 ? `Min. ${pct}% Off` : `From ₹${product.price.toLocaleString('en-IN')}`;
  }
  if (pct >= 45) return `Min. ${pct}% Off`;
  if (pct >= 20) return `Up to ${pct}% Off`;
  return `From ₹${product.price.toLocaleString('en-IN')}`;
}

function pickAdminPinnedOnly(
  catalog: Product[],
  pinnedIds: string[],
  limit: number
): Array<{ product: Product; isAdminCurated: boolean }> {
  if (!Array.isArray(pinnedIds) || pinnedIds.length === 0) return [];
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const chosen: Array<{ product: Product; isAdminCurated: boolean }> = [];
  const seen = new Set<string>();

  pinnedIds.forEach((id) => {
    const p = byId.get(id);
    if (p && !seen.has(p.id) && chosen.length < limit) {
      seen.add(p.id);
      chosen.push({ product: p, isAdminCurated: true });
    }
  });

  return chosen.slice(0, limit);
}

export function selectStillLookingEntries(
  catalog: Product[],
  recentlyViewedIds: string[],
  wishlistIds: string[],
  cartProductIds: string[],
  limit = 3,
  pinnedIds: string[] = []
): StillLookingEntry[] {
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const picked: StillLookingEntry[] = [];
  const seen = new Set<string>();

  const pushUnique = (
    p: Product | undefined,
    reason: StillLookingEntry['reason'],
    reasonLabel: string
  ) => {
    if (!p || seen.has(p.id) || picked.length >= limit) return;
    seen.add(p.id);
    picked.push({ product: p, reason, reasonLabel });
  };

  pinnedIds.forEach((id) => pushUnique(byId.get(id), 'admin', 'Featured'));
  recentlyViewedIds.forEach((id) => pushUnique(byId.get(id), 'viewed', 'Recently Viewed'));
  wishlistIds.forEach((id) => pushUnique(byId.get(id), 'wishlist', 'Saved in Wishlist'));
  cartProductIds.forEach((id) => pushUnique(byId.get(id), 'cart', 'In Your Cart'));

  return picked.slice(0, limit);
}

export function selectCardEntries(
  catalog: Product[],
  config: HomeMerchandisingSectionConfig,
  _preferredIds: string[] = [],
  ribbonMode: 'price' | 'discount' | 'mixed' = 'price',
  _defaultAd = false
): MerchandisingCardEntry[] {
  if (!config.enabled) return [];
  const overrides = config.itemOverrides || {};
  const list = pickAdminPinnedOnly(catalog, config.pinnedProductIds, config.maxItems);
  return list.map(({ product, isAdminCurated }) => {
    const ov = overrides[product.id] || {};
    const shortCat = product.category.split('/')[0].trim() || product.category;
    const realPct = getRealDiscountPercent(product);
    const honestAutoRibbon =
      realPct > 0
        ? buildAutoRibbon(product, ribbonMode)
        : `₹${product.price.toLocaleString('en-IN')}`;
    return {
      product,
      ribbonText: ov.ribbonText?.trim() || honestAutoRibbon,
      caption: ov.caption?.trim() || shortCat,
      brandLabel: ov.brandLabel?.trim() || '',
      isAd: Boolean(ov.isAd),
      isAdminCurated,
    };
  });
}

export function selectBrandsInSpotlight(
  catalog: Product[],
  limit = 3,
  pinnedIds: string[] = [],
  overrides: Record<string, MerchandisingItemOverride> = {},
  _showAdBadge = false
): BrandSpotlightEntry[] {
  const chosen = pickAdminPinnedOnly(catalog, pinnedIds, limit);
  return chosen.map(({ product, isAdminCurated }) => {
    const ov = overrides[product.id] || {};
    const shortCat = product.category.split('/')[0].trim() || product.category;
    const realPct = getRealDiscountPercent(product);
    const honestAutoHeadline =
      realPct > 0
        ? buildAutoRibbon(product, 'discount')
        : `₹${product.price.toLocaleString('en-IN')}`;
    return {
      product,
      headline: ov.ribbonText?.trim() || honestAutoHeadline,
      caption: ov.caption?.trim() || shortCat,
      brandLabel: ov.brandLabel?.trim() || '',
      isAd: Boolean(ov.isAd),
      isAdminCurated,
    };
  });
}

export function selectTopValueDeals(
  catalog: Product[],
  limit = 3,
  pinnedIds: string[] = []
): MerchandisingProductPick[] {
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const picked: MerchandisingProductPick[] = [];
  const seen = new Set<string>();

  pinnedIds.forEach((id) => {
    const p = byId.get(id);
    if (p && !seen.has(p.id) && picked.length < limit) {
      seen.add(p.id);
      picked.push({ product: p, isAdminCurated: true });
    }
  });

  return picked.slice(0, limit);
}

export function selectSuggestedForYou(
  catalog: Product[],
  _recentlyViewedIds: string[],
  _wishlistIds: string[],
  _cartProductIds: string[],
  limit = 3,
  pinnedIds: string[] = []
): MerchandisingProductPick[] {
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const picked: MerchandisingProductPick[] = [];
  const seen = new Set<string>();

  pinnedIds.forEach((id) => {
    const p = byId.get(id);
    if (p && !seen.has(p.id) && picked.length < limit) {
      seen.add(p.id);
      picked.push({ product: p, isAdminCurated: true });
    }
  });

  return picked.slice(0, limit);
}

export function selectMoreProducts(
  catalog: Product[],
  limit = 8,
  pinnedIds: string[] = []
): MerchandisingProductPick[] {
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const picked: MerchandisingProductPick[] = [];
  const seen = new Set<string>();

  pinnedIds.forEach((id) => {
    const p = byId.get(id);
    if (p && !seen.has(p.id) && picked.length < limit) {
      seen.add(p.id);
      picked.push({ product: p, isAdminCurated: true });
    }
  });

  if (picked.length < limit) {
    catalog.forEach((p) => {
      if (!seen.has(p.id) && picked.length < limit) {
        seen.add(p.id);
        picked.push({ product: p, isAdminCurated: false });
      }
    });
  }

  return picked.slice(0, limit);
}
