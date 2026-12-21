import React from 'react';

interface ProductCardSkeletonProps {
  variant?: 'detailed' | 'compact';
  className?: string;
}

export const ProductCardSkeleton: React.FC<ProductCardSkeletonProps> = ({
  variant = 'compact',
  className = '',
}) => {
  void variant;

  return (
    <div
      aria-hidden="true"
      className={`flex flex-col select-none ${className}`}
    >
      {/* Product Image Placeholder (Flipkart 4:5 proportion, edge-to-edge rounded-xl) */}
      <div className="relative aspect-[4/5] w-full rounded-xl overflow-hidden bg-orange-50/80 dark:bg-stone-900">
        <div className="w-full h-full bg-gradient-to-br from-orange-100/60 via-orange-50/40 to-amber-100/50 dark:from-stone-800 dark:via-stone-900 dark:to-stone-800 animate-pulse" />

        {/* Wishlist circle placeholder */}
        <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/85 dark:bg-stone-800/90 animate-pulse" />

        {/* Rating badge placeholder */}
        <span className="absolute bottom-1.5 left-1.5 w-12 h-4 rounded-md bg-white/90 dark:bg-stone-800/90 animate-pulse" />
      </div>

      {/* Compact Title & Price Placeholders */}
      <div className="pt-1.5 px-0.5 pb-0.5 space-y-1">
        <div className="h-3 w-11/12 rounded bg-slate-200/90 dark:bg-stone-700/80 animate-pulse" />
        <div className="flex items-center gap-1.5">
          <div className="h-3.5 w-12 rounded bg-slate-300/85 dark:bg-stone-600/85 animate-pulse" />
          <div className="h-2.5 w-9 rounded bg-slate-200/75 dark:bg-stone-700/65 animate-pulse" />
        </div>
      </div>
    </div>
  );
};

interface ProductGridSkeletonProps {
  count?: number;
  columns?: 2 | 3;
  variant?: 'detailed' | 'compact';
  gapClass?: string;
  label?: string;
  className?: string;
}

export const ProductGridSkeleton: React.FC<ProductGridSkeletonProps> = ({
  count = 4,
  columns = 2,
  variant = 'compact',
  gapClass = 'gap-1.5',
  label = 'Loading products',
  className = '',
}) => {
  const gridColsClass = columns === 3 ? 'grid-cols-3' : 'grid-cols-2';

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={`grid ${gridColsClass} ${gapClass} ${className}`}
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} variant={variant} />
      ))}
    </div>
  );
};
