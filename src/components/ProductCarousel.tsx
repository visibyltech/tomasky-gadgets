import React, { useRef, useState, useEffect } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface ProductCarouselProps {
  title: string;
  subtitle?: string;
  products: Product[];
  onViewAll?: () => void;
  viewAllLabel?: string;
  tone?: 'light' | 'muted';
}

export const ProductCarousel: React.FC<ProductCarouselProps> = ({
  title,
  subtitle,
  products,
  onViewAll,
  viewAllLabel = 'View all',
  tone = 'light',
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const updateScrollState = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    updateScrollState();
    const onResize = () => updateScrollState();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [products.length]);

  const scrollByCards = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  if (products.length === 0) return null;

  return (
    <section className={tone === 'muted' ? 'bg-[#FFF4EC] py-9 sm:py-12' : 'bg-white py-9 sm:py-12'}>
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1.5 text-sm text-neutral-600 sm:text-[15px]">{subtitle}</p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="mr-2 hidden items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-[#0A0A0A] transition hover:text-[#F25C05] sm:inline-flex"
              >
                {viewAllLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              disabled={!canPrev}
              aria-label={`Scroll ${title} left`}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E6E3] bg-white text-[#0A0A0A] transition hover:border-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCards(1)}
              disabled={!canNext}
              aria-label={`Scroll ${title} right`}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E6E3] bg-white text-[#0A0A0A] transition hover:border-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          onScroll={updateScrollState}
          className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto rounded-2xl border border-[#F0D8C8] bg-white/70 p-3 pb-3 shadow-sm sm:gap-4 sm:p-4"
        >
          {products.map((product) => (
            <ProductCard key={product.slug} product={product} compact />
          ))}
        </div>

        {onViewAll && (
          <div className="mt-6 sm:hidden">
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A0A0A]"
            >
              {viewAllLabel}
              <ArrowRight className="h-4 w-4 text-[#F25C05]" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
