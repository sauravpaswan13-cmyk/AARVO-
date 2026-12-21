import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Cpu,
  Heart,
  Home,
  Leaf,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { Product } from './ProductDetailModal';
import {
  HomeMerchandisingSectionConfig,
  getRealDiscountPercent,
  isMerchandisingSectionActive,
} from '../utils/homeMerchandising';
import { haptics } from '../utils/haptics';

interface CategoryHomeShelfProps {
  categoryId: string;
  categoryLabel: string;
  products: Product[];
  merchConfig?: HomeMerchandisingSectionConfig | null;
  nowMs: number;
  wishlistIds: string[];
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
  onBackToAll: () => void;
}

type CategorySortMode = 'featured' | 'price_asc' | 'price_desc' | 'rating' | 'under_999';

interface CategoryThemeSpec {
  key: 'tech' | 'fashion' | 'botanical' | 'living' | 'kinetic' | 'joy';
  headerBg: string;
  accentText: string;
  accentBg: string;
  surfaceBg: string;
  borderTone: string;
  tagline: string;
  icon: React.FC<{ className?: string }>;
}

function resolveCategoryTheme(categoryId: string): CategoryThemeSpec {
  const k = categoryId.toLowerCase();
  if (k.includes('fashion')) {
    return {
      key: 'fashion',
      headerBg: 'from-[#3B1D2A] via-[#6B2D45] to-[#B45348]',
      accentText: 'text-[#B45348] dark:text-rose-300',
      accentBg: 'bg-[#B45348]',
      surfaceBg: 'bg-[#FFF5F2] dark:bg-[#1E1416]',
      borderTone: 'border-[#F2D5CE] dark:border-rose-950/60',
      tagline: 'Atelier Arch Edition',
      icon: ShoppingBag,
    };
  }
  if (k.includes('mobile')) {
    return {
      key: 'tech',
      headerBg: 'from-[#0F172A] via-[#1E293B] to-[#312E81]',
      accentText: 'text-indigo-700 dark:text-indigo-300',
      accentBg: 'bg-indigo-600',
      surfaceBg: 'bg-[#F4F6FB] dark:bg-[#121622]',
      borderTone: 'border-indigo-200/70 dark:border-indigo-950/60',
      tagline: 'Device Console',
      icon: Smartphone,
    };
  }
  if (k.includes('electron')) {
    return {
      key: 'tech',
      headerBg: 'from-[#111827] via-[#1E3A5F] to-[#0F766E]',
      accentText: 'text-teal-700 dark:text-teal-300',
      accentBg: 'bg-teal-700',
      surfaceBg: 'bg-[#F2F7F8] dark:bg-[#10181C]',
      borderTone: 'border-teal-200/70 dark:border-teal-950/60',
      tagline: 'Tech Console',
      icon: Cpu,
    };
  }
  if (k.includes('beauty')) {
    return {
      key: 'botanical',
      headerBg: 'from-[#23413A] via-[#3A6356] to-[#6B8F71]',
      accentText: 'text-emerald-800 dark:text-emerald-300',
      accentBg: 'bg-[#2F6354]',
      surfaceBg: 'bg-[#F4F9F5] dark:bg-[#121A16]',
      borderTone: 'border-emerald-200/70 dark:border-emerald-950/60',
      tagline: 'Apothecary Pebble',
      icon: Sparkles,
    };
  }
  if (k.includes('grocery')) {
    return {
      key: 'botanical',
      headerBg: 'from-[#2B4621] via-[#4A6B2A] to-[#7D9436]',
      accentText: 'text-lime-800 dark:text-lime-300',
      accentBg: 'bg-[#4A6B2A]',
      surfaceBg: 'bg-[#F7FAF1] dark:bg-[#151A10]',
      borderTone: 'border-lime-200/80 dark:border-lime-950/60',
      tagline: 'Fresh Pantry Edit',
      icon: Leaf,
    };
  }
  if (k.includes('footwear') || k.includes('sport')) {
    return {
      key: 'kinetic',
      headerBg: 'from-[#102A43] via-[#1E4E79] to-[#D97706]',
      accentText: 'text-sky-800 dark:text-amber-300',
      accentBg: 'bg-[#1E4E79]',
      surfaceBg: 'bg-[#F3F7FB] dark:bg-[#111720]',
      borderTone: 'border-sky-200/80 dark:border-sky-950/60',
      tagline: 'Kinetic Track',
      icon: Zap,
    };
  }
  if (k.includes('toy')) {
    return {
      key: 'joy',
      headerBg: 'from-[#9A3412] via-[#EA580C] to-[#F59E0B]',
      accentText: 'text-orange-700 dark:text-amber-300',
      accentBg: 'bg-[#EA580C]',
      surfaceBg: 'bg-[#FFF9ED] dark:bg-[#1D160F]',
      borderTone: 'border-amber-200/90 dark:border-amber-900/50',
      tagline: 'Joy Stack',
      icon: Package,
    };
  }
  return {
    key: 'living',
    headerBg: 'from-[#3F2A1D] via-[#784421] to-[#C26D2D]',
    accentText: 'text-amber-800 dark:text-amber-300',
    accentBg: 'bg-[#8C4A22]',
    surfaceBg: 'bg-[#FCF6EE] dark:bg-[#1B1510]',
    borderTone: 'border-amber-200/75 dark:border-amber-950/60',
    tagline: 'Living Tile Edit',
    icon: Home,
  };
}

function formatLiveCountdown(endIso: string | null | undefined, nowMs: number): string {
  if (!endIso) return '';
  const target = new Date(endIso).getTime();
  if (Number.isNaN(target) || target <= nowMs) return '';
  const diffSec = Math.floor((target - nowMs) / 1000);
  const d = Math.floor(diffSec / 86400);
  const h = Math.floor((diffSec % 86400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d)}d : ${pad(h)}h : ${pad(m)}m : ${pad(s)}s`;
}

export const CategoryHomeShelf: React.FC<CategoryHomeShelfProps> = ({
  categoryId,
  categoryLabel,
  products,
  merchConfig,
  nowMs,
  wishlistIds,
  onSelectProduct,
  onAddToCart,
  onToggleWishlist,
  onBackToAll,
}) => {
  const [sortMode, setSortMode] = useState<CategorySortMode>('featured');
  const theme = useMemo(() => resolveCategoryTheme(categoryId), [categoryId]);
  const ThemeIcon = theme.icon;

  const isAdminPublishedActive = merchConfig
    ? isMerchandisingSectionActive(merchConfig, nowMs)
    : false;
  const overrides = merchConfig?.itemOverrides || {};
  const pinnedIds = isAdminPublishedActive ? merchConfig?.pinnedProductIds || [] : [];

  const pinnedProducts = useMemo(() => {
    if (pinnedIds.length === 0) return [];
    const byId = new Map(products.map((p) => [p.id, p]));
    return pinnedIds.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p));
  }, [pinnedIds, products]);

  const sortedProducts = useMemo(() => {
    let base = [...products];
    if (sortMode === 'under_999') {
      base = base.filter((p) => p.price <= 999);
    } else if (sortMode === 'price_asc') {
      base.sort((a, b) => a.price - b.price);
    } else if (sortMode === 'price_desc') {
      base.sort((a, b) => b.price - a.price);
    } else if (sortMode === 'rating') {
      base.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (pinnedIds.length > 0) {
      const rank = new Map(pinnedIds.map((id, idx) => [id, idx]));
      base.sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
    }
    return base;
  }, [products, sortMode, pinnedIds]);

  const wishlistSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);
  const realBannerUrl = isAdminPublishedActive ? merchConfig?.bannerImageUrl?.trim() || '' : '';
  const countdownText = isAdminPublishedActive
    ? formatLiveCountdown(merchConfig?.scheduleEndsAt, nowMs)
    : '';
  const headerTitle =
    isAdminPublishedActive && merchConfig?.title?.trim()
      ? merchConfig.title.trim()
      : categoryLabel;
  const headerSubtitle =
    isAdminPublishedActive && merchConfig?.subtitle?.trim()
      ? merchConfig.subtitle.trim()
      : `${products.length} published ${products.length === 1 ? 'item' : 'items'}`;

  const renderSignatureCard = (product: Product, index: number) => {
    const pct = getRealDiscountPercent(product);
    const isFav = wishlistSet.has(product.id);
    const ov = isAdminPublishedActive ? overrides[product.id] : undefined;
    const isAd = Boolean(ov?.isAd);
    const ribbon = ov?.ribbonText?.trim() || '';
    const brandTag = ov?.brandLabel?.trim() || '';

    // 1) FASHION — AARVO "Atelier Arch"
    if (theme.key === 'fashion') {
      return (
        <div
          key={`cat-card-${product.id}`}
          onClick={() => {
            haptics.light();
            onSelectProduct(product);
          }}
          className={`group flex flex-col cursor-pointer rounded-t-[28px] rounded-b-2xl bg-white dark:bg-[#1E1617] border ${theme.borderTone} overflow-hidden shadow-2xs active:scale-[0.985] transition-transform`}
        >
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-t-[26px] bg-[#FAF0ED] dark:bg-stone-900">
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <button
              type="button"
              aria-label="Toggle wishlist"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product);
              }}
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/90 dark:bg-[#1A1314]/85 flex items-center justify-center shadow-xs cursor-pointer"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-600 dark:text-slate-300'
                }`}
              />
            </button>
            {isAd && (
              <span className="absolute top-2.5 left-2.5 bg-slate-900/60 text-white text-[8px] font-bold px-1.5 py-0.5 rounded">
                AD
              </span>
            )}
            {(ribbon || pct > 0) && (
              <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-[#3B1D2A]/85 text-white text-[10px] font-bold backdrop-blur-xs">
                {ribbon || `${pct}% off`}
              </div>
            )}
          </div>
          <div className="p-2.5 flex flex-col flex-1 justify-between gap-1.5">
            <div>
              {brandTag && (
                <p className="text-[9px] font-bold uppercase tracking-wider text-[#B45348] dark:text-rose-300 truncate">
                  {brandTag}
                </p>
              )}
              <h4 className="text-[12px] font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                {ov?.caption?.trim() || product.name}
              </h4>
            </div>
            <div className="flex items-center justify-between gap-1 pt-0.5">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="text-[13px] font-black text-slate-950 dark:text-white tabular-nums">
                  ₹{product.price.toLocaleString('en-IN')}
                </span>
                {product.originalPrice > product.price && (
                  <span className="text-[10px] text-slate-400 line-through tabular-nums truncate">
                    ₹{product.originalPrice.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              <button
                type="button"
                aria-label={`Add ${product.name} to cart`}
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToCart(product);
                }}
                className="w-7 h-7 rounded-full bg-[#B45348] hover:bg-[#9C3F35] text-white flex items-center justify-center shrink-0 cursor-pointer active:scale-90 transition-transform"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      );
    }

    // 2) ELECTRONICS & MOBILES — AARVO "Tech Console"
    if (theme.key === 'tech') {
      return (
        <div
          key={`cat-card-${product.id}`}
          onClick={() => {
            haptics.light();
            onSelectProduct(product);
          }}
          className={`group flex flex-col cursor-pointer rounded-2xl bg-white dark:bg-[#141923] border ${theme.borderTone} overflow-hidden shadow-2xs active:scale-[0.985] transition-transform`}
        >
          <div className="flex items-center justify-between px-2.5 py-1.5 bg-slate-900 text-white text-[9px] font-mono">
            <span className="truncate opacity-85">
              {brandTag || product.category.toUpperCase()}
            </span>
            <span className="flex items-center gap-1 shrink-0">
              {isAd && <span className="px-1 rounded bg-white/20 text-[8px] font-bold">AD</span>}
              {pct > 0 && <span className="text-emerald-300 font-bold">-{pct}%</span>}
            </span>
          </div>
          <div className="relative aspect-square w-full bg-[#F2F5FA] dark:bg-[#0D111A] p-2">
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain rounded-lg group-hover:scale-105 transition-transform duration-300"
            />
            <button
              type="button"
              aria-label="Toggle wishlist"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product);
              }}
              className="absolute bottom-2 right-2 w-7 h-7 rounded-lg bg-white/95 dark:bg-[#1A202D] border border-slate-200/80 dark:border-slate-700 flex items-center justify-center cursor-pointer"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-500 dark:text-slate-300'
                }`}
              />
            </button>
          </div>
          <div className="p-2.5 flex flex-col flex-1 justify-between gap-2">
            <div>
              <h4 className="text-[12px] font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                {ov?.caption?.trim() || product.name}
              </h4>
              <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {product.rating.toFixed(1)}
                </span>
                {ribbon && <span className="truncate font-semibold text-indigo-600 dark:text-indigo-300">&middot; {ribbon}</span>}
              </div>
            </div>
            <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div className="min-w-0">
                <span className="block font-mono text-[13px] font-black text-slate-950 dark:text-white tabular-nums leading-none">
                  ₹{product.price.toLocaleString('en-IN')}
                </span>
                {product.originalPrice > product.price && (
                  <span className="block font-mono text-[10px] text-slate-400 line-through tabular-nums mt-0.5">
                    ₹{product.originalPrice.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToCart(product);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-[10px] font-bold cursor-pointer shrink-0 active:scale-95 transition-colors"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      );
    }

    // 3) BEAUTY & GROCERY — AARVO "Apothecary Pebble"
    if (theme.key === 'botanical') {
      return (
        <div
          key={`cat-card-${product.id}`}
          onClick={() => {
            haptics.light();
            onSelectProduct(product);
          }}
          className={`group flex flex-col cursor-pointer rounded-[22px] bg-white dark:bg-[#171F1B] border ${theme.borderTone} p-1.5 shadow-2xs active:scale-[0.985] transition-transform`}
        >
          <div className="relative aspect-square w-full rounded-[17px] overflow-hidden bg-[#F1F6F1] dark:bg-[#111814]">
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            {isAd && (
              <span className="absolute top-2 left-2 bg-slate-900/55 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full">
                AD
              </span>
            )}
            <button
              type="button"
              aria-label="Toggle wishlist"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product);
              }}
              className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 dark:bg-[#141C18]/90 flex items-center justify-center shadow-2xs cursor-pointer"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  isFav ? 'fill-rose-500 text-rose-500' : 'text-emerald-800/70 dark:text-slate-300'
                }`}
              />
            </button>
          </div>
          <div className="px-1.5 pt-2 pb-1 flex flex-col flex-1 justify-between gap-1.5">
            <div>
              <div className="flex items-center gap-1 text-[10px] text-emerald-800 dark:text-emerald-300 font-semibold">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                <span className="tabular-nums">{product.rating.toFixed(1)}</span>
                {ribbon ? (
                  <span className="truncate text-emerald-700 dark:text-emerald-400">&middot; {ribbon}</span>
                ) : pct > 0 ? (
                  <span className="text-emerald-700 dark:text-emerald-400">&middot; Save {pct}%</span>
                ) : null}
              </div>
              <h4 className="text-[12px] font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug mt-0.5">
                {ov?.caption?.trim() || product.name}
              </h4>
            </div>
            <div className="flex items-center justify-between gap-1 pt-1">
              <div className="flex items-baseline gap-1">
                <span className="text-[13px] font-black text-slate-950 dark:text-white tabular-nums">
                  ₹{product.price.toLocaleString('en-IN')}
                </span>
                {product.originalPrice > product.price && (
                  <span className="text-[10px] text-slate-400 line-through tabular-nums">
                    ₹{product.originalPrice.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              <button
                type="button"
                aria-label={`Add ${product.name} to cart`}
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToCart(product);
                }}
                className={`w-7 h-7 rounded-full ${theme.accentBg} text-white flex items-center justify-center shrink-0 cursor-pointer active:scale-90 transition-transform shadow-2xs`}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      );
    }

    // 4) FOOTWEAR — AARVO "Kinetic Track"
    if (theme.key === 'kinetic') {
      return (
        <div
          key={`cat-card-${product.id}`}
          onClick={() => {
            haptics.light();
            onSelectProduct(product);
          }}
          className={`group flex flex-col cursor-pointer rounded-tl-3xl rounded-br-3xl rounded-tr-xl rounded-bl-xl bg-white dark:bg-[#141B24] border ${theme.borderTone} overflow-hidden shadow-2xs active:scale-[0.985] transition-transform`}
        >
          <div className="h-1 w-full bg-gradient-to-r from-[#1E4E79] via-[#2563EB] to-[#F59E0B]" />
          <div className="relative aspect-[4/3] w-full bg-[#EEF4FA] dark:bg-[#0E141C] overflow-hidden">
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            {isAd && (
              <span className="absolute top-2 left-2 bg-slate-900/60 text-white text-[8px] font-bold px-1.5 py-0.5 rounded">
                AD
              </span>
            )}
            <button
              type="button"
              aria-label="Toggle wishlist"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product);
              }}
              className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 dark:bg-[#18202B] flex items-center justify-center cursor-pointer"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-600 dark:text-slate-300'
                }`}
              />
            </button>
          </div>
          <div className="p-2.5 flex flex-col flex-1 justify-between gap-2">
            <div>
              {brandTag && (
                <span className="text-[9px] font-black uppercase tracking-wider text-sky-700 dark:text-amber-300 block">
                  {brandTag}
                </span>
              )}
              <h4 className="text-[12px] font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                {ov?.caption?.trim() || product.name}
              </h4>
            </div>
            <div className="flex items-center justify-between gap-1">
              <div>
                <span className="text-[13px] font-black text-slate-950 dark:text-white tabular-nums">
                  ₹{product.price.toLocaleString('en-IN')}
                </span>
                {pct > 0 && (
                  <span className="ml-1 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    -{pct}%
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToCart(product);
                }}
                className="px-2.5 py-1 rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm bg-[#1E4E79] hover:bg-[#163B5C] text-white text-[10px] font-bold cursor-pointer active:scale-95"
              >
                + Bag
              </button>
            </div>
          </div>
        </div>
      );
    }

    // 5) TOYS — AARVO "Joy Stack"
    if (theme.key === 'joy') {
      return (
        <div
          key={`cat-card-${product.id}`}
          onClick={() => {
            haptics.light();
            onSelectProduct(product);
          }}
          className="group flex flex-col cursor-pointer rounded-3xl bg-white dark:bg-[#211810] border-2 border-amber-200 dark:border-amber-900/60 border-b-4 overflow-hidden active:scale-[0.98] transition-transform"
        >
          <div className="relative aspect-square w-full bg-[#FFF7E6] dark:bg-[#19120B] overflow-hidden">
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            {isAd && (
              <span className="absolute top-2 left-2 bg-slate-900/60 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full">
                AD
              </span>
            )}
          </div>
          <div className="p-2.5 flex flex-col flex-1 justify-between gap-1.5">
            <h4 className="text-[12px] font-bold text-slate-900 dark:text-amber-50 line-clamp-2 leading-snug">
              {ov?.caption?.trim() || product.name}
            </h4>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[13px] font-black text-[#EA580C] dark:text-amber-300 tabular-nums">
                ₹{product.price.toLocaleString('en-IN')}
              </span>
              <button
                type="button"
                aria-label={`Add ${product.name} to cart`}
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToCart(product);
                }}
                className="w-7 h-7 rounded-xl bg-[#EA580C] text-white flex items-center justify-center cursor-pointer active:scale-90"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      );
    }

    // 6) HOME & APPLIANCES — AARVO "Living Tile" (first item spans 2 cols as wide editorial feature when >= 3 items)
    const isLeadTile = index === 0 && sortedProducts.length >= 3;
    return (
      <div
        key={`cat-card-${product.id}`}
        onClick={() => {
          haptics.light();
          onSelectProduct(product);
        }}
        className={`group cursor-pointer rounded-2xl bg-white dark:bg-[#1E1712] border ${theme.borderTone} overflow-hidden shadow-2xs active:scale-[0.985] transition-transform ${
          isLeadTile ? 'col-span-2 grid grid-cols-[124px_1fr] items-stretch' : 'flex flex-col'
        }`}
      >
        <div
          className={`relative bg-[#FAF1E4] dark:bg-[#140F0B] overflow-hidden ${
            isLeadTile ? 'h-full min-h-[124px]' : 'aspect-square w-full'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          {isAd && (
            <span className="absolute top-2 left-2 bg-slate-900/60 text-white text-[8px] font-bold px-1.5 py-0.5 rounded">
              AD
            </span>
          )}
          <button
            type="button"
            aria-label="Toggle wishlist"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product);
            }}
            className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-white/90 dark:bg-[#1E1712]/90 flex items-center justify-center cursor-pointer"
          >
            <Heart
              className={`w-3.5 h-3.5 ${
                isFav ? 'fill-rose-500 text-rose-500' : 'text-amber-900/65 dark:text-slate-300'
              }`}
            />
          </button>
        </div>
        <div className="p-2.5 flex flex-col flex-1 justify-between gap-2 min-w-0">
          <div>
            <p className="text-[10px] font-semibold text-amber-800/80 dark:text-amber-300/80 truncate">
              {brandTag || product.seller}
            </p>
            <h4
              className={`font-bold text-slate-900 dark:text-white leading-snug ${
                isLeadTile ? 'text-[13px] line-clamp-2' : 'text-[12px] line-clamp-2'
              }`}
            >
              {ov?.caption?.trim() || product.name}
            </h4>
            {(ribbon || pct > 0) && (
              <p className="mt-1 text-[10px] font-bold text-[#8C4A22] dark:text-amber-300 truncate">
                {ribbon || `${pct}% lower than MRP`}
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-amber-100 dark:border-amber-950/60">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-[13px] font-black text-slate-950 dark:text-white tabular-nums">
                ₹{product.price.toLocaleString('en-IN')}
              </span>
              {product.originalPrice > product.price && (
                <span className="text-[10px] text-slate-400 line-through tabular-nums truncate">
                  ₹{product.originalPrice.toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddToCart(product);
              }}
              className={`px-2.5 py-1 rounded-lg ${theme.accentBg} text-white text-[10px] font-bold cursor-pointer shrink-0 active:scale-95`}
            >
              Add
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="px-2 pt-1.5 pb-6 space-y-3 animate-in fade-in duration-200">
      {/* Original AARVO Category Storefront Header */}
      <div
        className={`relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br ${theme.headerBg} text-white shadow-sm`}
      >
        <div className="pointer-events-none absolute -right-8 -bottom-10 w-36 h-36 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute right-14 -top-6 w-20 h-20 rounded-full bg-white/5" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  onBackToAll();
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[10px] font-semibold text-white cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>All</span>
              </button>
              <span className="text-[10px] font-semibold text-white/80 truncate">
                {theme.tagline}
              </span>
            </div>
            <h2 className="font-display font-black text-lg leading-tight truncate">
              {headerTitle}
            </h2>
            <p className="text-[11px] text-white/85 truncate">{headerSubtitle}</p>
            {countdownText && (
              <div className="pt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white text-slate-950 font-mono text-[10px] font-black tabular-nums">
                <Clock className="w-3 h-3 text-[#FF5722]" />
                <span>{countdownText}</span>
              </div>
            )}
          </div>
          <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
            <ThemeIcon className="w-5 h-5 text-white" />
          </div>
        </div>
      </div>

      {/* Optional Admin-Published Category Banner (ONLY shown when Admin saves a real bannerImageUrl) */}
      {realBannerUrl && (
        <button
          type="button"
          onClick={() => {
            if (pinnedProducts[0]) {
              onSelectProduct(pinnedProducts[0]);
            }
          }}
          className="relative w-full h-[156px] rounded-2xl overflow-hidden shadow-sm text-left cursor-pointer group block"
        >
          <img
            src={realBannerUrl}
            alt={merchConfig?.bannerTitle || headerTitle}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent" />
          {merchConfig?.showAdBadge && (
            <span className="absolute top-2.5 right-2.5 bg-slate-900/65 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
              AD
            </span>
          )}
          <div className="absolute left-3.5 inset-y-0 flex flex-col justify-center max-w-[68%]">
            {merchConfig?.bannerTitle && (
              <span className="font-display font-black text-base text-white leading-snug">
                {merchConfig.bannerTitle}
              </span>
            )}
            {merchConfig?.bannerSubtitle && (
              <span className="text-[11px] text-white/90 mt-1 line-clamp-2">
                {merchConfig.bannerSubtitle}
              </span>
            )}
            {merchConfig?.bannerCtaText && (
              <span className="mt-2.5 w-fit inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-slate-950 text-[10px] font-black">
                <span>{merchConfig.bannerCtaText}</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            )}
          </div>
        </button>
      )}

      {/* Optional Admin-Pinned Category Spotlight Row (Only when Admin explicitly enables & pins items) */}
      {isAdminPublishedActive && pinnedProducts.length > 0 && (
        <div className={`rounded-2xl p-3 border ${theme.borderTone} ${theme.surfaceBg} space-y-2`}>
          <div className="flex items-center justify-between px-0.5">
            <h3 className="font-display font-black text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className={`w-3.5 h-3.5 ${theme.accentText}`} />
              <span>Featured in {categoryLabel}</span>
            </h3>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              {pinnedProducts.length} picked
            </span>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5 snap-x">
            {pinnedProducts.map((item) => {
              const ov = overrides[item.id];
              return (
                <button
                  key={`cat-pin-${item.id}`}
                  type="button"
                  onClick={() => {
                    haptics.light();
                    onSelectProduct(item);
                  }}
                  className="w-[42%] shrink-0 snap-start rounded-xl bg-white dark:bg-[#181311] border border-orange-100/80 dark:border-stone-800 overflow-hidden text-left cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <div className="relative aspect-[4/3] w-full bg-slate-100 dark:bg-stone-900 overflow-hidden">
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {ov?.isAd && (
                      <span className="absolute top-1.5 right-1.5 bg-slate-900/60 text-white text-[8px] font-bold px-1 py-0.5 rounded">
                        AD
                      </span>
                    )}
                    {ov?.ribbonText && (
                      <span
                        className={`absolute bottom-0 inset-x-0 px-1.5 py-0.5 text-[9px] font-bold text-white truncate ${theme.accentBg}`}
                      >
                        {ov.ribbonText}
                      </span>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="text-[11px] font-semibold text-slate-900 dark:text-white truncate">
                      {ov?.caption?.trim() || item.name}
                    </p>
                    <p className="text-[11px] font-black text-slate-950 dark:text-white tabular-nums mt-0.5">
                      ₹{item.price.toLocaleString('en-IN')}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sort & Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { id: 'featured', label: 'Featured' },
            { id: 'price_asc', label: 'Low Price' },
            { id: 'price_desc', label: 'High Price' },
            { id: 'rating', label: 'Top Rated' },
            { id: 'under_999', label: 'Under ₹999' },
          ] as Array<{ id: CategorySortMode; label: string }>
        ).map((chip) => {
          const active = sortMode === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                haptics.selection();
                setSortMode(chip.id);
              }}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 cursor-pointer transition-colors ${
                active
                  ? `${theme.accentBg} text-white shadow-2xs`
                  : `bg-white dark:bg-[#1E1916] text-slate-700 dark:text-slate-300 border ${theme.borderTone}`
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Category Signature Product Grid */}
      {sortedProducts.length === 0 ? (
        <div
          className={`rounded-2xl p-8 text-center border ${theme.borderTone} ${theme.surfaceBg} space-y-2.5`}
        >
          <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#1F1A17] mx-auto flex items-center justify-center shadow-2xs">
            <ThemeIcon className={`w-6 h-6 ${theme.accentText}`} />
          </div>
          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
            {sortMode === 'under_999'
              ? `No ${categoryLabel} items under ₹999`
              : `No published products in ${categoryLabel} yet`}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
            {sortMode === 'under_999'
              ? 'Switch back to Featured to view all available items in this category.'
              : 'Real seller products will appear here automatically once published for this category.'}
          </p>
          <button
            type="button"
            onClick={() => {
              if (sortMode === 'under_999') {
                setSortMode('featured');
              } else {
                onBackToAll();
              }
            }}
            className="px-4 py-2 rounded-xl bg-[#FF5722] hover:bg-[#E64A19] text-white text-xs font-bold cursor-pointer"
          >
            {sortMode === 'under_999' ? 'Show All Items' : 'Browse All Categories'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {sortedProducts.map((product, idx) => renderSignatureCard(product, idx))}
        </div>
      )}
    </section>
  );
};

export default CategoryHomeShelf;
