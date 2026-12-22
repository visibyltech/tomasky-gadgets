import React, { useState } from 'react';
import { Plus, Smartphone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatNaira } from '../lib/format';
import type { Product } from '../types/store';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, compact = false }) => {
  const { navigate, addToCart } = useStore();
  const [imgFailed, setImgFailed] = useState(false);

  const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;

  return (
    <article
      className={`group flex h-full flex-col ${
        compact ? 'w-[210px] sm:w-[248px] lg:w-[268px] shrink-0 snap-start' : 'w-full'
      }`}
    >
      {/* Crisp uniform image container */}
      <div className="relative overflow-hidden rounded-xl bg-[#F7F7F5] aspect-[4/5]">
        <button
          type="button"
          onClick={() => navigate({ view: 'product', slug: product.slug })}
          className="flex h-full w-full items-center justify-center p-5 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#F25C05] sm:p-6"
          aria-label={`View ${product.name}`}
        >
          {product.image && !imgFailed ? (
            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-contain mix-blend-multiply transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-center text-neutral-400">
              <Smartphone className="h-10 w-10 stroke-[1.5]" />
              <span className="mt-2 text-xs font-medium text-neutral-500">{product.brand}</span>
            </div>
          )}
        </button>

        {/* Quiet single quick-add trigger on hover / mobile */}
        {product.inStock && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              addToCart(product);
            }}
            aria-label={`Quick add ${product.name} to bag`}
            className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#0A0A0A] text-white shadow-md transition duration-200 hover:bg-[#F25C05] sm:translate-y-1 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} />
          </button>
        )}
      </div>

      {/* Zero-pill clean typographic metadata */}
      <div className="mt-3.5 flex flex-1 flex-col">
        <p className="truncate text-[12px] font-medium text-neutral-500">
          {product.brand}
          <span aria-hidden="true" className="mx-1.5 text-neutral-300">
            ·
          </span>
          <span className={product.condition === 'uk_used' ? 'font-semibold text-[#F25C05]' : ''}>
            {product.condition === 'uk_used' ? 'UK Used' : 'Brand New'}
          </span>
        </p>

        <h3 className="mt-1 line-clamp-2 min-h-[2.6em] text-[15px] font-semibold leading-snug text-[#0A0A0A]">
          <button
            type="button"
            onClick={() => navigate({ view: 'product', slug: product.slug })}
            className="text-left transition-colors hover:text-[#F25C05]"
          >
            {product.name}
          </button>
        </h3>

        <div className="mt-auto flex items-baseline gap-2 pt-2 tabular-nums">
          {product.hasMultipleVariants && (
            <span className="text-xs font-medium text-neutral-500">From</span>
          )}
          <span className="font-mono text-[15px] font-semibold text-[#0A0A0A]">
            {product.price > 0 ? formatNaira(product.price) : 'Ask for price'}
          </span>
          {hasDiscount && product.compareAtPrice && (
            <span className="font-mono text-xs text-neutral-400 line-through">
              {formatNaira(product.compareAtPrice)}
            </span>
          )}
        </div>

        {!product.inStock && (
          <p className="mt-1 text-xs font-medium text-red-700">Out of stock</p>
        )}
      </div>
    </article>
  );
};
