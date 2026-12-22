import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { formatNaira } from '../lib/format';

const PAGE_SIZE = 24;

export const ShopPage: React.FC = () => {
  const { route, navigate, products, categories, brands } = useStore();

  const initialCategory = route.view === 'shop' ? route.category || '' : '';
  const initialBrand = route.view === 'shop' ? route.brand || '' : '';
  const initialCondition = route.view === 'shop' ? route.condition || '' : '';
  const initialSearch = route.view === 'shop' ? route.search || '' : '';
  const initialMinPrice = route.view === 'shop' && route.minPrice !== undefined ? String(route.minPrice) : '';
  const initialMaxPrice = route.view === 'shop' && route.maxPrice !== undefined ? String(route.maxPrice) : '';
  const initialSort = route.view === 'shop' ? route.sort || 'featured' : 'featured';

  const [category, setCategory] = useState(initialCategory);
  const [brand, setBrand] = useState(initialBrand);
  const [condition, setCondition] = useState(initialCondition);
  const [search, setSearch] = useState(initialSearch);
  const [minPrice, setMinPrice] = useState(initialMinPrice);
  const [maxPrice, setMaxPrice] = useState(initialMaxPrice);
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Sync URL filter changes
  useEffect(() => {
    if (route.view !== 'shop') return;
    setCategory(route.category || '');
    setBrand(route.brand || '');
    setCondition(route.condition || '');
    setSearch(route.search || '');
    setMinPrice(route.minPrice !== undefined ? String(route.minPrice) : '');
    setMaxPrice(route.maxPrice !== undefined ? String(route.maxPrice) : '');
    setSort(route.sort || 'featured');
    setPage(1);
  }, [route]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minP = minPrice ? Number(minPrice) : null;
    const maxP = maxPrice ? Number(maxPrice) : null;

    let list = products.filter((p) => {
      if (category && p.category !== category) return false;
      if (brand && p.brand.toLowerCase() !== brand.toLowerCase()) return false;
      if (condition && p.condition !== condition) return false;
      if (minP !== null && Number.isFinite(minP) && p.price < minP) return false;
      if (maxP !== null && Number.isFinite(maxP) && p.price > maxP) return false;
      if (q) {
        const hay = `${p.name} ${p.brand} ${p.category} ${p.conditionLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sort === 'price_asc') list = [...list].sort((a, b) => (a.price || 999999999) - (b.price || 999999999));
    else if (sort === 'price_desc') list = [...list].sort((a, b) => (b.price || 0) - (a.price || 0));
    else if (sort === 'name_asc') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === 'newest') list = [...list].sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival));

    return list;
  }, [products, category, brand, condition, search, minPrice, maxPrice, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  const resetFilters = () => {
    setCategory('');
    setBrand('');
    setCondition('');
    setSearch('');
    setMinPrice('');
    setMaxPrice('');
    setSort('featured');
    setPage(1);
    navigate({ view: 'shop' });
  };

  const activeFilterCount = [category, brand, condition, search, minPrice, maxPrice].filter(Boolean).length;

  const headingTitle = category
    ? categories.find((c) => c.slug === category)?.name || 'Catalog'
    : condition === 'uk_used'
      ? 'UK-Used Certified Gadgets'
      : brand
        ? `${brand} Gadgets`
        : 'All Gadgets';

  const FilterControls = (
    <div className="space-y-6">
      {/* Search */}
      <div>
        <label className="text-xs font-semibold text-[#0A0A0A]">Search</label>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Model, brand, storage..."
            className="h-10 w-full rounded-lg border border-[#E6E6E3] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#F25C05]"
          />
        </div>
      </div>

      {/* Categories */}
      <div>
        <p className="text-xs font-semibold text-[#0A0A0A]">Category</p>
        <div className="mt-2 space-y-1">
          <button
            type="button"
            onClick={() => {
              setCategory('');
              setPage(1);
            }}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
              !category ? 'bg-[#0A0A0A] font-semibold text-white' : 'text-neutral-700 hover:bg-[#F7F7F5]'
            }`}
          >
            <span>All Categories</span>
            <span className="font-mono text-xs opacity-70 tabular-nums">{products.length}</span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => {
                setCategory(cat.slug);
                setPage(1);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
                category === cat.slug
                  ? 'bg-[#0A0A0A] font-semibold text-white'
                  : 'text-neutral-700 hover:bg-[#F7F7F5]'
              }`}
            >
              <span>{cat.name}</span>
              <span className="font-mono text-xs opacity-70 tabular-nums">{cat.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Condition */}
      <div>
        <p className="text-xs font-semibold text-[#0A0A0A]">Condition</p>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-[#F7F7F5] p-1">
          {[
            { value: '', label: 'All' },
            { value: 'brand_new', label: 'New' },
            { value: 'uk_used', label: 'UK Used' },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => {
                setCondition(opt.value);
                setPage(1);
              }}
              className={`rounded-md py-1.5 text-xs font-semibold transition ${
                condition === opt.value
                  ? 'bg-white text-[#0A0A0A] shadow-sm'
                  : 'text-neutral-500 hover:text-[#0A0A0A]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Brand */}
      <div>
        <label htmlFor="shop-brand-filter" className="text-xs font-semibold text-[#0A0A0A]">
          Brand
        </label>
        <select
          id="shop-brand-filter"
          value={brand}
          onChange={(e) => {
            setBrand(e.target.value);
            setPage(1);
          }}
          className="mt-2 h-10 w-full rounded-lg border border-[#E6E6E3] bg-white px-3 text-sm outline-none focus:border-[#F25C05]"
        >
          <option value="">All Brands ({brands.length})</option>
          {brands.map((b) => (
            <option key={b.name} value={b.name}>
              {b.name} ({b.count})
            </option>
          ))}
        </select>
      </div>

      {/* Price Range */}
      <div>
        <p className="text-xs font-semibold text-[#0A0A0A]">Price Range (₦)</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            className="h-10 w-full rounded-lg border border-[#E6E6E3] bg-white px-3 text-sm tabular-nums outline-none focus:border-[#F25C05]"
          />
          <input
            type="number"
            min={0}
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            className="h-10 w-full rounded-lg border border-[#E6E6E3] bg-white px-3 text-sm tabular-nums outline-none focus:border-[#F25C05]"
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            { label: '₦5k–₦50k', min: '5000', max: '50000' },
            { label: 'Under ₦250k', min: '', max: '250000' },
            { label: '₦250k–₦1M', min: '250000', max: '1000000' },
            { label: '₦1M+', min: '1000000', max: '' },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setMinPrice(preset.min);
                setMaxPrice(preset.max);
                setPage(1);
              }}
              className="rounded-md border border-[#E6E6E3] px-2.5 py-1 text-xs font-medium text-neutral-700 transition hover:border-[#0A0A0A]"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={resetFilters}
          className="w-full rounded-lg border border-[#E6E6E3] py-2 text-xs font-semibold text-neutral-700 transition hover:border-[#F25C05] hover:text-[#F25C05]"
        >
          Clear All Filters ({activeFilterCount})
        </button>
      )}
    </div>
  );

  return (
    <div className="bg-white">
      <div className="border-b border-[#E6E6E3] bg-[#F7F7F5]">
        <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
          <p className="text-xs font-semibold text-neutral-500">
            Tomasky Catalog · {filtered.length} matching item{filtered.length === 1 ? '' : 's'}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0A0A0A] sm:text-4xl">
            {headingTitle}
          </h1>
          {(minPrice || maxPrice) && (
            <p className="mt-1 text-sm text-neutral-600 tabular-nums">
              Price filter: {minPrice ? formatNaira(Number(minPrice)) : '₦0'} — {maxPrice ? formatNaira(Number(maxPrice)) : 'Any'}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Desktop Sidebar Filters */}
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-24">{FilterControls}</div>
          </aside>

          {/* Main Product Grid */}
          <div className="lg:col-span-9">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E6E3] pb-4">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E6E6E3] px-3.5 text-sm font-semibold text-[#0A0A0A] lg:hidden"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
              </button>

              <p className="hidden text-sm text-neutral-600 tabular-nums sm:block">
                Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} products
              </p>

              <select
                aria-label="Sort products"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="h-10 rounded-lg border border-[#E6E6E3] bg-white px-3 text-sm font-medium text-[#0A0A0A] outline-none focus:border-[#F25C05]"
              >
                <option value="featured">Sort: Featured</option>
                <option value="newest">Sort: New Arrivals</option>
                <option value="price_asc">Sort: Price Low to High</option>
                <option value="price_desc">Sort: Price High to Low</option>
                <option value="name_asc">Sort: Name A–Z</option>
              </select>
            </div>

            {pageItems.length === 0 ? (
              <div className="rounded-xl border border-[#E6E6E3] bg-[#F7F7F5] px-6 py-16 text-center">
                <h2 className="text-lg font-bold text-[#0A0A0A]">No matching gadgets found</h2>
                <p className="mt-1 text-sm text-neutral-600">
                  Try widening your price range or clearing filters to view all {products.length} products.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 rounded-lg bg-[#0A0A0A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#F25C05]"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 xl:grid-cols-4">
                {pageItems.map((p) => (
                  <ProductCard key={p.slug} product={p} />
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-12 flex items-center justify-center gap-3 border-t border-[#E6E6E3] pt-8">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex h-10 items-center gap-1 rounded-lg border border-[#E6E6E3] px-3.5 text-sm font-semibold text-[#0A0A0A] transition hover:border-[#0A0A0A] disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <span className="px-2 font-mono text-sm font-medium text-neutral-700 tabular-nums">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex h-10 items-center gap-1 rounded-lg border border-[#E6E6E3] px-3.5 text-sm font-semibold text-[#0A0A0A] transition hover:border-[#0A0A0A] disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileFiltersOpen(false)} />
          <div className="relative flex h-full w-full max-w-xs flex-col bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E6E6E3] pb-3">
              <h2 className="text-base font-bold text-[#0A0A0A]">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F7F7F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{FilterControls}</div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-4 h-11 w-full rounded-lg bg-[#0A0A0A] text-sm font-semibold text-white"
            >
              Show {filtered.length} Products
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
