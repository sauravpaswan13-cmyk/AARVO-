const DEFAULT_MERCHANDISING_SECTIONS = [
  {
    sectionKey: 'still_looking',
    title: 'Still looking for these?',
    subtitle: 'Based on items you viewed, saved & carted',
    badgeText: '',
    layoutVariant: 'periwinkle_3up',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: true,
    maxItems: 3,
    sortOrder: 0,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'deals_accessories',
    title: 'Deals on accessories',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'horizontal_deals',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 6,
    sortOrder: 1,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'last_time_sale',
    title: 'Last time on sale',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'clearance_timer',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 6,
    sortOrder: 2,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'brands_spotlight',
    title: 'Brands in spotlight',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'spotlight_banner_row',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 6,
    sortOrder: 3,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'interesting_finds',
    title: 'Interesting finds',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'interesting_finds',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 2,
    sortOrder: 4,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'sale_ad_grid',
    title: 'Featured Campaigns',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'sale_ad_grid_3x2',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 6,
    sortOrder: 5,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'top_value_deals',
    title: 'Top Value Deals',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'amber_grid',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 3,
    sortOrder: 6,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'suggested_for_you',
    title: 'Suggested For You',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'mint_3up',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 3,
    sortOrder: 7,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'more_products',
    title: 'More products for you',
    subtitle: 'Explore published AARVO marketplace listings',
    badgeText: '',
    layoutVariant: 'catalog_2col',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: true,
    maxItems: 8,
    sortOrder: 8,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'cat_electronics',
    title: 'Electronics Storefront',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'cat_tech_console',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 8,
    sortOrder: 9,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'cat_fashion',
    title: 'Fashion Atelier',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'cat_atelier_arch',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 8,
    sortOrder: 10,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'cat_mobiles',
    title: 'Mobiles Showcase',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'cat_tech_console',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 8,
    sortOrder: 11,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'cat_home',
    title: 'Home & Living Edit',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'cat_living_tile',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 8,
    sortOrder: 12,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'cat_grocery',
    title: 'Grocery Pantry',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'cat_apothecary_pebble',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 8,
    sortOrder: 13,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'cat_beauty',
    title: 'Beauty & Care Studio',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'cat_apothecary_pebble',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 8,
    sortOrder: 14,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'cat_appliances',
    title: 'Appliances Hub',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'cat_living_tile',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 8,
    sortOrder: 15,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'cat_footwear',
    title: 'Footwear Track',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'cat_kinetic_track',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 8,
    sortOrder: 16,
    pinnedProductIds: [],
    itemOverrides: {},
  },
  {
    sectionKey: 'cat_toys',
    title: 'Toys & Baby Corner',
    subtitle: '',
    badgeText: '',
    layoutVariant: 'cat_joy_stack',
    showAdBadge: false,
    bannerTitle: '',
    bannerSubtitle: '',
    bannerCtaText: '',
    bannerImageUrl: '',
    enabled: false,
    maxItems: 8,
    sortOrder: 17,
    pinnedProductIds: [],
    itemOverrides: {},
  },
];

const ALLOWED_KEYS = new Set(DEFAULT_MERCHANDISING_SECTIONS.map((s) => s.sectionKey));

function sanitizeIsoTimestamp(val) {
  if (val === null || val === undefined || String(val).trim() === '') return null;
  const parsed = new Date(String(val).trim());
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function sanitizeOverrides(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [key, val] of Object.entries(raw)) {
    const cleanId = String(key).trim();
    if (!cleanId || !val || typeof val !== 'object') continue;
    out[cleanId] = {
      ribbonText: String(val.ribbonText || '').trim().slice(0, 32),
      caption: String(val.caption || '').trim().slice(0, 48),
      brandLabel: String(val.brandLabel || '').trim().slice(0, 24),
      isAd: Boolean(val.isAd),
    };
  }
  return out;
}

function serializeSection(row, productsById = null) {
  const ids = (Array.isArray(row.pinned_product_ids) ? row.pinned_product_ids : []).map((id) =>
    String(id)
  );
  const rawBadge = String(row.badge_text || '').trim();
  const safeBadgeText =
    row.section_key === 'still_looking' || rawBadge.toLowerCase() === 'pink' ? '' : rawBadge;
  const base = {
    id: row.section_key,
    title: row.title,
    subtitle: row.subtitle || '',
    badgeText: safeBadgeText,
    layoutVariant: row.layout_variant || 'catalog_2col',
    showAdBadge: Boolean(row.show_ad_badge),
    bannerTitle: row.banner_title || '',
    bannerSubtitle: row.banner_subtitle || '',
    bannerCtaText: row.banner_cta_text || '',
    bannerImageUrl: row.banner_image_url || '',
    scheduleStartsAt: row.schedule_starts_at ? new Date(row.schedule_starts_at).toISOString() : null,
    scheduleEndsAt: row.schedule_ends_at ? new Date(row.schedule_ends_at).toISOString() : null,
    enabled: Boolean(row.enabled),
    maxItems: Number(row.max_items || 3),
    sortOrder: Number(row.sort_order || 0),
    pinnedProductIds: ids,
    itemOverrides:
      row.item_overrides && typeof row.item_overrides === 'object' ? row.item_overrides : {},
    updatedBy: row.updated_by || null,
    updatedAt: row.updated_at,
  };
  if (productsById) {
    base.pinnedProducts = ids.map((id) => productsById.get(id)).filter(Boolean);
  }
  return base;
}

export async function registerHomeMerchandising({ app, pool, requireRole, audit }) {
  if (!pool) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS aarvo_home_merchandising (
      section_key TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      badge_text TEXT NOT NULL DEFAULT '',
      enabled BOOLEAN NOT NULL DEFAULT true,
      max_items INTEGER NOT NULL DEFAULT 3 CHECK (max_items BETWEEN 2 AND 16),
      sort_order INTEGER NOT NULL DEFAULT 0,
      pinned_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  // Safe incremental schema migrations for scheduling, campaign banners, AD badge & per-product labels
  const migrations = [
    `ALTER TABLE aarvo_home_merchandising ADD COLUMN IF NOT EXISTS layout_variant TEXT NOT NULL DEFAULT 'catalog_2col'`,
    `ALTER TABLE aarvo_home_merchandising ADD COLUMN IF NOT EXISTS show_ad_badge BOOLEAN NOT NULL DEFAULT false`,
    `ALTER TABLE aarvo_home_merchandising ADD COLUMN IF NOT EXISTS banner_title TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE aarvo_home_merchandising ADD COLUMN IF NOT EXISTS banner_subtitle TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE aarvo_home_merchandising ADD COLUMN IF NOT EXISTS banner_cta_text TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE aarvo_home_merchandising ADD COLUMN IF NOT EXISTS banner_image_url TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE aarvo_home_merchandising ADD COLUMN IF NOT EXISTS schedule_starts_at TIMESTAMPTZ`,
    `ALTER TABLE aarvo_home_merchandising ADD COLUMN IF NOT EXISTS schedule_ends_at TIMESTAMPTZ`,
    `ALTER TABLE aarvo_home_merchandising ADD COLUMN IF NOT EXISTS item_overrides JSONB NOT NULL DEFAULT '{}'::jsonb`,
  ];
  for (const sql of migrations) {
    await pool.query(sql);
  }

  for (const seed of DEFAULT_MERCHANDISING_SECTIONS) {
    await pool.query(
      `INSERT INTO aarvo_home_merchandising
        (section_key, title, subtitle, badge_text, layout_variant, show_ad_badge, banner_title, banner_subtitle, banner_cta_text, banner_image_url, enabled, max_items, sort_order, pinned_product_ids, item_overrides)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb, $15::jsonb)
       ON CONFLICT (section_key) DO NOTHING`,
      [
        seed.sectionKey,
        seed.title,
        seed.subtitle,
        seed.badgeText,
        seed.layoutVariant,
        seed.showAdBadge,
        seed.bannerTitle,
        seed.bannerSubtitle,
        seed.bannerCtaText,
        seed.bannerImageUrl,
        seed.enabled,
        seed.maxItems,
        seed.sortOrder,
        JSON.stringify(seed.pinnedProductIds),
        JSON.stringify(seed.itemOverrides),
      ]
    );
  }

  // One-time safe cleanup: disable untouched auto-seeded promo/AD rows that were never saved by an Admin
  await pool.query(`
    UPDATE aarvo_home_merchandising
    SET enabled = false,
        show_ad_badge = false,
        badge_text = '',
        subtitle = '',
        banner_title = '',
        banner_subtitle = '',
        banner_cta_text = '',
        banner_image_url = ''
    WHERE updated_by IS NULL
      AND section_key IN (
        'deals_accessories',
        'last_time_sale',
        'brands_spotlight',
        'interesting_finds',
        'sale_ad_grid',
        'top_value_deals',
        'suggested_for_you'
      )
      AND COALESCE(jsonb_array_length(pinned_product_ids), 0) = 0
  `);

  // Public Home Merchandising Feed: returns ordered sections (schedule-evaluated on client + server timestamp)
  app.get('/v1/home/merchandising', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store, max-age=0');
    const sectionsResult = await pool.query(`
      SELECT section_key, title, subtitle, badge_text, layout_variant, show_ad_badge,
             banner_title, banner_subtitle, banner_cta_text, banner_image_url,
             schedule_starts_at, schedule_ends_at, enabled, max_items, sort_order,
             pinned_product_ids, item_overrides, updated_by, updated_at
      FROM aarvo_home_merchandising
      ORDER BY sort_order ASC, section_key ASC
    `);

    const allPinnedIds = [];
    for (const row of sectionsResult.rows) {
      const ids = Array.isArray(row.pinned_product_ids) ? row.pinned_product_ids : [];
      for (const id of ids) {
        const numId = Number(id);
        if (Number.isInteger(numId) && numId > 0) allPinnedIds.push(numId);
      }
    }

    const productsById = new Map();
    if (allPinnedIds.length > 0) {
      const productsResult = await pool.query(
        `SELECT p.id, p.seller_id, p.seller_name, p.name, p.category,
                COALESCE(FLOOR(p.price_paise * (100 - d.discount_percent) / 100), p.price_paise)::bigint AS price_paise,
                COALESCE(p.mrp_price_paise, p.price_paise) AS original_price_paise,
                p.rating, p.description, p.stock_quantity, p.is_published, p.image_url,
                p.cod_enabled, p.online_payment_enabled
         FROM products p
         LEFT JOIN LATERAL (
           SELECT discount_percent FROM aarvo_product_deals
           WHERE product_id = p.id AND status = 'APPROVED' AND starts_at <= now() AND ends_at > now()
           ORDER BY discount_percent DESC LIMIT 1
         ) d ON true
         WHERE p.id = ANY($1::bigint[]) AND p.is_published = true AND p.stock_quantity > 0`,
        [Array.from(new Set(allPinnedIds))]
      );
      for (const p of productsResult.rows) {
        productsById.set(String(p.id), p);
      }
    }

    return sectionsResult.rows.map((row) => serializeSection(row, productsById));
  });

  // Admin: Read all merchandising slots + published catalog summary for quick pinning
  app.get('/v1/admin/home/merchandising', { preHandler: requireRole('ADMIN') }, async () => {
    const sections = (
      await pool.query(`
        SELECT section_key, title, subtitle, badge_text, layout_variant, show_ad_badge,
               banner_title, banner_subtitle, banner_cta_text, banner_image_url,
               schedule_starts_at, schedule_ends_at, enabled, max_items, sort_order,
               pinned_product_ids, item_overrides, updated_by, updated_at
        FROM aarvo_home_merchandising
        ORDER BY sort_order ASC, section_key ASC
      `)
    ).rows;

    const products = (
      await pool.query(`
        SELECT p.id, p.name, p.category, p.seller_name, p.price_paise,
               COALESCE(p.mrp_price_paise, p.price_paise) AS original_price_paise,
               p.stock_quantity, p.image_url
        FROM products p
        WHERE p.is_published = true AND p.stock_quantity > 0
        ORDER BY p.created_at DESC
        LIMIT 200
      `)
    ).rows;

    return {
      sections: sections.map((row) => serializeSection(row)),
      products,
    };
  });

  // Admin: Update a specific merchandising slot, schedule window, campaign banner & product overrides
  app.put('/v1/admin/home/merchandising/:key', { preHandler: requireRole('ADMIN') }, async (request, reply) => {
    const sectionKey = String(request.params.key || '').trim();
    if (!ALLOWED_KEYS.has(sectionKey)) {
      return reply.code(400).send({ error: 'INVALID_MERCHANDISING_SECTION' });
    }
    const body = request.body || {};
    const title = String(body.title || '').trim();
    if (!title || title.length > 80) {
      return reply.code(400).send({ error: 'INVALID_SECTION_TITLE' });
    }
    const subtitle = String(body.subtitle || '').trim().slice(0, 140);
    const rawBadgeText = String(body.badgeText || '').trim().slice(0, 28);
    const badgeText =
      sectionKey === 'still_looking' || rawBadgeText.toLowerCase() === 'pink' ? '' : rawBadgeText;
    const enabled = body.enabled !== false;
    const showAdBadge = Boolean(body.showAdBadge);
    const bannerTitle = String(body.bannerTitle || '').trim().slice(0, 120);
    const bannerSubtitle = String(body.bannerSubtitle || '').trim().slice(0, 140);
    const bannerCtaText = String(body.bannerCtaText || '').trim().slice(0, 32);
    const bannerImageUrl = String(body.bannerImageUrl || '').trim().slice(0, 500);
    const scheduleStartsAt = sanitizeIsoTimestamp(body.scheduleStartsAt);
    const scheduleEndsAt = sanitizeIsoTimestamp(body.scheduleEndsAt);
    const maxItemsRaw = Number(body.maxItems ?? 3);
    const maxItems = Number.isInteger(maxItemsRaw) ? Math.min(16, Math.max(2, maxItemsRaw)) : 3;
    const sortOrder = Number.isInteger(Number(body.sortOrder)) ? Number(body.sortOrder) : 0;

    const rawIds = Array.isArray(body.pinnedProductIds) ? body.pinnedProductIds : [];
    const pinnedProductIds = Array.from(
      new Set(
        rawIds
          .map((id) => String(id).trim())
          .filter((id) => /^\d+$/.test(id))
      )
    ).slice(0, 16);

    const itemOverrides = sanitizeOverrides(body.itemOverrides);

    const updated = await pool.query(
      `UPDATE aarvo_home_merchandising
       SET title = $1,
           subtitle = $2,
           badge_text = $3,
           show_ad_badge = $4,
           banner_title = $5,
           banner_subtitle = $6,
           banner_cta_text = $7,
           banner_image_url = $8,
           schedule_starts_at = $9,
           schedule_ends_at = $10,
           enabled = $11,
           max_items = $12,
           sort_order = $13,
           pinned_product_ids = $14::jsonb,
           item_overrides = $15::jsonb,
           updated_by = $16,
           updated_at = now()
       WHERE section_key = $17
       RETURNING section_key, title, subtitle, badge_text, layout_variant, show_ad_badge,
                 banner_title, banner_subtitle, banner_cta_text, banner_image_url,
                 schedule_starts_at, schedule_ends_at, enabled, max_items, sort_order,
                 pinned_product_ids, item_overrides, updated_by, updated_at`,
      [
        title,
        subtitle,
        badgeText,
        showAdBadge,
        bannerTitle,
        bannerSubtitle,
        bannerCtaText,
        bannerImageUrl,
        scheduleStartsAt,
        scheduleEndsAt,
        enabled,
        maxItems,
        sortOrder,
        JSON.stringify(pinnedProductIds),
        JSON.stringify(itemOverrides),
        String(request.user?.sub || request.user?.email || 'ADMIN'),
        sectionKey,
      ]
    );

    if (audit) {
      await audit(pool, request.user, 'HOME_MERCHANDISING', sectionKey, 'MERCHANDISING_UPDATED', {
        enabled,
        showAdBadge,
        scheduleStartsAt,
        scheduleEndsAt,
        maxItems,
        sortOrder,
        pinnedCount: pinnedProductIds.length,
      });
    }

    return serializeSection(updated.rows[0]);
  });
}
