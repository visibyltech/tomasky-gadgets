import React, { useMemo, useState } from 'react';
import { Menu, Search, ShoppingBag, User, X, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatNaira, OFFICIAL_LOGO_URL } from '../lib/format';

export const Header: React.FC = () => {
  const {
    route,
    navigate,
    products,
    cartCount,
    setCartOpen,
    user,
    isAdmin,
    signInWithGoogle,
    searchOpen,
    setSearchOpen,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState('');

  const quickResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [products, query]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate({ view: 'shop', search: q || undefined });
    setSearchOpen(false);
  };

  const navItems: { label: string; active: boolean; action: () => void }[] = [
    { label: 'Shop', active: route.view === 'shop' && !route.category && !route.condition, action: () => navigate({ view: 'shop' }) },
    { label: 'Phones', active: route.view === 'shop' && route.category === 'phones', action: () => navigate({ view: 'shop', category: 'phones' }) },
    { label: 'Laptops', active: route.view === 'shop' && route.category === 'laptops', action: () => navigate({ view: 'shop', category: 'laptops' }) },
    { label: 'UK Used', active: route.view === 'shop' && route.condition === 'uk_used', action: () => navigate({ view: 'shop', condition: 'uk_used' }) },
    { label: 'Installments', active: route.view === 'installments', action: () => navigate({ view: 'installments' }) },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6E6E3] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-10">
        {/* Zone 1: Official Tomasky Brand Logo */}
        <button
          type="button"
          onClick={() => navigate({ view: 'home' })}
          aria-label="Tomasky Gadgets home"
          className="flex shrink-0 items-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F25C05]"
        >
          <img
            src={OFFICIAL_LOGO_URL}
            alt="Tomasky Gadgets"
            className="h-9 w-auto object-contain sm:h-10"
          />
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className={`relative shrink-0 whitespace-nowrap py-1 text-sm font-semibold transition-colors ${
                item.active ? 'text-[#F25C05]' : 'text-[#161618] hover:text-[#F25C05]'
              }`}
            >
              {item.label}
              {item.active && (
                <span className="absolute inset-x-0 -bottom-[19px] h-0.5 bg-[#F25C05]" />
              )}
            </button>
          ))}
        </nav>

        {/* Zone 3: Search, Account, Bag */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen(!searchOpen)}
            aria-label="Search catalog"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#0A0A0A] transition hover:bg-[#F7F7F5]"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={2} />
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate({ view: 'admin', tab: 'overview' })}
              aria-label="Admin Dashboard"
              className="hidden h-10 items-center gap-1.5 rounded-lg border border-[#E6E6E3] px-3 text-xs font-semibold text-[#0A0A0A] whitespace-nowrap shrink-0 transition hover:border-[#0A0A0A] sm:inline-flex"
            >
              <ShieldCheck className="h-4 w-4 text-[#F25C05]" />
              Admin
            </button>
          )}

          <button
            type="button"
            onClick={() => (user ? navigate({ view: 'account', tab: 'orders' }) : signInWithGoogle())}
            aria-label={user ? 'My Account' : 'Sign in'}
            className="flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-[#0A0A0A] whitespace-nowrap shrink-0 transition hover:bg-[#F7F7F5]"
          >
            <User className="h-[18px] w-[18px]" strokeWidth={2} />
            <span className="hidden sm:inline">{user ? (user.displayName?.split(' ')[0] || 'Account') : 'Sign in'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`Shopping bag with ${cartCount} items`}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#0A0A0A] px-3.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition hover:bg-[#F25C05]"
          >
            <ShoppingBag className="h-4 w-4" strokeWidth={2} />
            <span className="tabular-nums">{cartCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#0A0A0A] hover:bg-[#F7F7F5] lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Expandable Search Panel */}
      {searchOpen && (
        <div className="border-t border-[#E6E6E3] bg-white px-4 py-4 shadow-lg sm:px-6 lg:px-10">
          <div className="mx-auto max-w-3xl">
            <form onSubmit={submitSearch} className="flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  autoFocus
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search 629 gadgets — iPhone 17, MacBook Air, Samsung S25, JBL, Starlink..."
                  className="h-11 w-full rounded-lg border border-[#E6E6E3] bg-[#F7F7F5] pl-10 pr-4 text-sm text-[#0A0A0A] outline-none transition focus:border-[#F25C05] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                className="h-11 shrink-0 rounded-lg bg-[#0A0A0A] px-5 text-sm font-semibold text-white transition hover:bg-[#F25C05]"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-[#F7F7F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </form>

            {quickResults.length > 0 && (
              <div className="mt-4 divide-y divide-[#E6E6E3] border-t border-[#E6E6E3]">
                {quickResults.map((p) => (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() => {
                      navigate({ view: 'product', slug: p.slug });
                      setSearchOpen(false);
                    }}
                    className="flex w-full items-center gap-4 py-3 text-left transition hover:bg-[#F7F7F5]"
                  >
                    <img
                      src={p.image}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 shrink-0 rounded-md bg-[#F7F7F5] object-contain p-1"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#0A0A0A]">{p.name}</p>
                      <p className="text-xs text-neutral-500">
                        {p.brand} · {p.condition === 'uk_used' ? 'UK Used' : 'Brand New'}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-semibold text-[#0A0A0A] tabular-nums">
                      {formatNaira(p.price)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-[#E6E6E3] bg-white px-4 pb-5 pt-3 lg:hidden">
          <div className="flex flex-col divide-y divide-[#E6E6E3]">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  item.action();
                  setMobileMenuOpen(false);
                }}
                className="flex items-center justify-between py-3 text-left text-base font-semibold text-[#0A0A0A]"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                navigate({ view: 'support' });
                setMobileMenuOpen(false);
              }}
              className="py-3 text-left text-base font-semibold text-[#0A0A0A]"
            >
              Showroom &amp; Support
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  navigate({ view: 'admin', tab: 'overview' });
                  setMobileMenuOpen(false);
                }}
                className="py-3 text-left text-base font-semibold text-[#F25C05]"
              >
                Admin Dashboard
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
