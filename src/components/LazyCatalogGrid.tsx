import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ProductGridSkeleton } from './ProductGridSkeleton';

interface LazyProductImageProps {
  src: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  eager?: boolean;
  fallbackSrc?: string;
  onClick?: () => void;
}

/**
 * Viewport-aware lazy product image that defers network fetches and async
 * decoding for offscreen cards, showing a lightweight shimmer until ready.
 */
export const LazyProductImage: React.FC<LazyProductImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  wrapperClassName = 'relative w-full h-full overflow-hidden',
  eager = false,
  fallbackSrc,
  onClick,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState<boolean>(() => eager);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    setIsLoaded(false);
    setHasError(false);
  }, [src]);

  useEffect(() => {
    if (eager || shouldLoad) return;
    const node = hostRef.current;
    if (!node) return;

    if (typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px 0px', threshold: 0.01 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [eager, shouldLoad]);

  const activeSrc = hasError && fallbackSrc ? fallbackSrc : src;

  return (
    <div ref={hostRef} onClick={onClick} className={wrapperClassName}>
      {!isLoaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-orange-100/55 via-orange-50/40 to-amber-100/45 dark:from-stone-800 dark:via-stone-900 dark:to-stone-800 animate-pulse"
        />
      )}
      {shouldLoad && activeSrc ? (
        <img
          src={activeSrc}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={eager ? 'high' : 'low'}
          onLoad={() => setIsLoaded(true)}
          onError={() => {
            if (!hasError && fallbackSrc && activeSrc !== fallbackSrc) {
              setHasError(true);
            } else {
              setIsLoaded(true);
            }
          }}
          className={`${className} transition-opacity duration-200 ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : null}
    </div>
  );
};

interface LazyCatalogGridProps<T> {
  items: T[];
  getKey: (item: T) => string | number;
  renderItem: (item: T, index: number) => React.ReactNode;
  resetKey: string;
  initialCount?: number;
  batchSize?: number;
  columnsClassName?: string;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  skeletonVariant?: 'detailed' | 'compact';
  skeletonGapClass?: string;
}

/**
 * Incrementally renders product catalog grid items as the user scrolls
 * so initial page paint stays fast and DOM/memory stays low on mobile.
 */
export function LazyCatalogGrid<T>({
  items,
  getKey,
  renderItem,
  resetKey,
  initialCount = 8,
  batchSize = 8,
  columnsClassName = 'grid grid-cols-2 gap-1.5',
  scrollContainerRef,
  skeletonVariant = 'compact',
  skeletonGapClass = 'gap-1.5',
}: LazyCatalogGridProps<T>) {
  const [visibleCount, setVisibleCount] = useState<number>(initialCount);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(initialCount);
  }, [resetKey, initialCount]);

  const cappedVisibleCount = Math.min(visibleCount, items.length);
  const hasMore = cappedVisibleCount < items.length;
  const remainingCount = items.length - cappedVisibleCount;

  const visibleItems = useMemo(
    () => items.slice(0, cappedVisibleCount),
    [items, cappedVisibleCount]
  );

  useEffect(() => {
    if (!hasMore) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisibleCount((prev) => Math.min(items.length, prev + batchSize));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(items.length, prev + batchSize));
        }
      },
      {
        root: scrollContainerRef?.current ?? null,
        rootMargin: '260px 0px',
        threshold: 0.01,
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, items.length, batchSize, scrollContainerRef, cappedVisibleCount]);

  return (
    <div className="space-y-2.5">
      <div className={columnsClassName}>
        {visibleItems.map((item, idx) => (
          <div key={getKey(item)} className="catalog-lazy-card flex flex-col">
            {renderItem(item, idx)}
          </div>
        ))}
      </div>

      {hasMore && (
        <div ref={sentinelRef} className="space-y-2 pt-1">
          <ProductGridSkeleton
            count={Math.min(2, remainingCount)}
            variant={skeletonVariant}
            gapClass={skeletonGapClass}
            label={`Loading more products (${remainingCount} remaining)`}
          />
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() =>
                setVisibleCount((prev) => Math.min(items.length, prev + batchSize))
              }
              className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#211A17] border border-orange-200/80 dark:border-stone-700 text-[11px] font-bold text-[#FF5722] shadow-2xs hover:bg-orange-50 dark:hover:bg-stone-800 active:scale-95 transition-all cursor-pointer"
            >
              Load {Math.min(batchSize, remainingCount)} more ({remainingCount} left)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
