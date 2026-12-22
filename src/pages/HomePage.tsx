import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CreditCard,
  Headphones,
  Laptop,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Smartphone,
  Truck,
  Watch,
  BatteryCharging,
  Cable,
} from 'lucide-react';
import { ProductCarousel } from '../components/ProductCarousel';
import { useStore } from '../context/StoreContext';
import {
  buildWhatsAppLink,
  calculateInstallmentPlan,
  formatNaira,
  sanitizeHref,
} from '../lib/format';
import type { CategorySlug, InstallmentFrequency } from '../types/store';

const CATEGORY_ICONS: Record<CategorySlug, React.ReactNode> = {
  phones: <Smartphone className="h-5 w-5" strokeWidth={1.8} />,
  laptops: <Laptop className="h-5 w-5" strokeWidth={1.8} />,
  accessories: <Cable className="h-5 w-5" strokeWidth={1.8} />,
  power: <BatteryCharging className="h-5 w-5" strokeWidth={1.8} />,
  audio: <Headphones className="h-5 w-5" strokeWidth={1.8} />,
  wearables: <Watch className="h-5 w-5" strokeWidth={1.8} />,
};

export const HomePage: React.FC = () => {
  const {
    navigate,
    products,
    categories,
    brands,
    featuredProducts,
    newArrivalProducts,
    bestSellerProducts,
    ukUsedProducts,
    affordableProducts,
    settings,
  } = useStore();

  const [heroIdx, setHeroIdx] = useState(0);
  const [calcAmount, setCalcAmount] = useState(450000);
  const [calcFreq, setCalcFreq] = useState<InstallmentFrequency>('monthly');

  const heroProducts = useMemo(() => {
    const picks = featuredProducts.filter((p) => p.imageLarge || p.image).slice(0, 4);
    return picks.length > 0 ? picks : products.slice(0, 4);
  }, [featuredProducts, products]);

  const activeHero = heroProducts[heroIdx] || heroProducts[0];

  const brandNewCount = useMemo(() => products.filter((p) => p.condition === 'brand_new').length, [products]);
  const ukUsedCount = useMemo(() => products.filter((p) => p.condition === 'uk_used').length, [products]);

  const calcPlan = useMemo(
    () =>
      calculateInstallmentPlan({
        productPrice: calcAmount,
        depositPercent: 30,
        frequency: calcFreq,
        installmentCount: calcFreq === 'daily' ? 30 : calcFreq === 'weekly' ? 8 : 3,
      }),
    [calcAmount, calcFreq],
  );

  const topBrands = useMemo(
    () => brands.filter((b) => b.name !== 'Other' && b.name !== 'Generic').slice(0, 12),
    [brands],
  );

  const whatsappUrl = buildWhatsAppLink(
    settings.whatsappNumber,
    'Hello Tomasky Gadgets, I have a question about a gadget on your website.',
  );

  return (
    <div className="bg-white">
      {/* Slim editorial top announcement strip */}
      <div className="bg-[#0A0A0A] px-4 py-2 text-center text-xs font-medium text-neutral-300">
        {settings.promoBannerText}
      </div>

      {/* HERO BANNER — Split Editorial Luxury Electronics Showcase */}
      <section className="border-b border-[#E6E6E3] bg-[#0A0A0A] text-white">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-stretch gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-10 lg:py-20">
          {/* Left Copy Column */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F25C05]">
              Victoria Island, Lagos · {products.length} Devices in Catalog
            </p>
            <h1 className="mt-4 max-w-xl text-balance text-4xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-6xl">
              {settings.heroTitle}
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-neutral-300 sm:text-lg">
              {settings.heroSubtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate({ view: 'shop' })}
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#F25C05] px-6 text-sm font-semibold text-white transition hover:bg-[#D94E00]"
              >
                Shop All Gadgets
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate({ view: 'installments' })}
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-neutral-700 bg-[#161618] px-6 text-sm font-semibold text-white transition hover:border-white"
              >
                Pay Small Small
              </button>
            </div>

            {/* Quiet key figures */}
            <div className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-neutral-800 pt-6 tabular-nums">
              <div>
                <p className="font-mono text-2xl font-bold text-white">{brandNewCount}</p>
                <p className="mt-0.5 text-xs text-neutral-400">Brand New</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-white">{ukUsedCount}</p>
                <p className="mt-0.5 text-xs text-neutral-400">UK Used Graded</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-[#F25C05]">₦5k+</p>
                <p className="mt-0.5 text-xs text-neutral-400">Installment Start</p>
              </div>
            </div>
          </div>

          {/* Right Product Spotlight Column */}
          {activeHero && (
            <div className="flex flex-col justify-between lg:col-span-6">
              <div className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-2xl bg-[#F7F7F5] p-6 text-[#0A0A0A] sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-neutral-500">
                      {activeHero.brand} · {activeHero.condition === 'uk_used' ? 'UK Used' : 'Brand New'}
                    </p>
                    <h2 className="mt-1 max-w-md text-xl font-bold tracking-tight text-[#0A0A0A] sm:text-2xl">
                      {activeHero.name}
                    </h2>
                  </div>
                  <span className="shrink-0 font-mono text-lg font-bold text-[#0A0A0A] tabular-nums">
                    {formatNaira(activeHero.price)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => navigate({ view: 'product', slug: activeHero.slug })}
                  className="group my-6 flex h-[260px] w-full items-center justify-center sm:h-[320px]"
                >
                  <img
                    src={activeHero.imageLarge || activeHero.image}
                    alt={activeHero.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.05]"
                  />
                </button>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E6E3] pt-4">
                  <div className="flex items-center gap-1.5">
                    {heroProducts.map((hp, i) => (
                      <button
                        key={hp.slug}
                        type="button"
                        onClick={() => setHeroIdx(i)}
                        aria-label={`Spotlight ${hp.name}`}
                        className={`h-2 rounded-full transition-all ${
                          i === heroIdx ? 'w-7 bg-[#F25C05]' : 'w-2 bg-neutral-300 hover:bg-neutral-400'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate({ view: 'product', slug: activeHero.slug })}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A0A0A] transition hover:text-[#F25C05]"
                  >
                    View specifications
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SHOP BY CATEGORY — Phones, Laptops, Accessories, Power, Audio, Wearables + All */}
      <section className="border-b border-[#E6E6E3] bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
                Shop by Category
              </h2>
              <p className="mt-1 text-sm text-neutral-600">
                Complete migrated inventory — every listing clearly marks Brand New or UK Used.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ view: 'shop' })}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A0A0A] transition hover:text-[#F25C05]"
            >
              All {products.length} Gadgets
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((cat) => {
              const categoryProduct = products.find((p) => p.category === cat.slug && (p.imageLarge || p.image));
              const categoryImage = categoryProduct?.imageLarge || categoryProduct?.image;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => navigate({ view: 'shop', category: cat.slug })}
                  className="category-tile group relative flex min-h-[150px] flex-col justify-end overflow-hidden rounded-2xl border border-white/15 bg-[#18191c] p-4 text-left shadow-lg transition duration-300 hover:-translate-y-1 hover:shadow-xl sm:min-h-[180px] sm:p-5"
                >
                  {categoryImage && <img src={categoryImage} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover opacity-75 transition duration-500 group-hover:scale-110 group-hover:opacity-90" />}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/5" />
                  <span className="relative z-10 flex items-center justify-between gap-2 text-white">
                    <span>
                      <span className="block text-base font-extrabold tracking-tight sm:text-lg">{cat.name}</span>
                      <span className="mt-1 block text-xs font-medium text-white/75">{cat.count} products</span>
                    </span>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F25C05] text-white shadow-md transition group-hover:bg-white group-hover:text-[#F25C05]">{CATEGORY_ICONS[cat.slug]}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* NEW ARRIVALS CAROUSEL */}
      <ProductCarousel
        title="New Arrivals"
        subtitle="Fresh stock just added at our Victoria Island showroom."
        products={newArrivalProducts}
        onViewAll={() => navigate({ view: 'shop', sort: 'newest' })}
        viewAllLabel="Shop new arrivals"
        tone="light"
      />

      {/* BEST SELLERS & FEATURED CAROUSEL */}
      <ProductCarousel
        title="Featured & Best Sellers"
        subtitle="Our most requested Apple, Samsung, HP, and audio flagships."
        products={[...featuredProducts, ...bestSellerProducts.filter((b) => !featuredProducts.some((f) => f.slug === b.slug))].slice(0, 14)}
        onViewAll={() => navigate({ view: 'shop' })}
        viewAllLabel="Browse full catalog"
        tone="muted"
      />

      {/* UK-USED DEALS CAROUSEL */}
      <ProductCarousel
        title="UK-Used Deals"
        subtitle={`${ukUsedCount} previously owned devices imported from the UK, tested and graded by Tomasky.`}
        products={ukUsedProducts}
        onViewAll={() => navigate({ view: 'shop', condition: 'uk_used' })}
        viewAllLabel={`View all ${ukUsedCount} UK-Used`}
        tone="light"
      />

      {/* SHOP BY BRAND */}
      <section className="border-y border-[#E6E6E3] bg-[#F7F7F5] py-14 sm:py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
                Shop by Brand
              </h2>
              <p className="mt-1 text-sm text-neutral-600">
                Authentic hardware from {brands.length} trusted manufacturers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ view: 'shop' })}
              className="hidden items-center gap-1.5 text-sm font-semibold text-[#0A0A0A] transition hover:text-[#F25C05] sm:inline-flex"
            >
              View all brands
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {topBrands.map((b) => (
              <button
                key={b.name}
                type="button"
                onClick={() => navigate({ view: 'shop', brand: b.name })}
                className="flex items-center justify-between rounded-xl border border-[#E6E6E3] bg-white px-4 py-4 text-left transition hover:border-[#0A0A0A]"
              >
                <span className="truncate text-sm font-bold text-[#0A0A0A]">{b.name}</span>
                <span className="ml-2 shrink-0 font-mono text-xs text-neutral-400 tabular-nums">
                  {b.count}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* AFFORDABLE GADGETS FROM ₦5,000 */}
      <ProductCarousel
        title="Affordable Gadgets from ₦5,000"
        subtitle="Essential chargers, cables, power banks, earbuds, and everyday tech at honest prices."
        products={affordableProducts}
        onViewAll={() => navigate({ view: 'shop', minPrice: 5000, maxPrice: 65000, sort: 'price_asc' })}
        viewAllLabel="Shop from ₦5,000"
        tone="light"
      />

      {/* CREDPAL BNPL & PAY SMALL SMALL FLEXIBLE PAYMENTS SECTION */}
      <section className="bg-[#0A0A0A] py-16 text-white sm:py-24">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-stretch lg:gap-12 lg:px-10">
          {/* Left: CredPal BNPL + Pay Small Small Overview */}
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F25C05]">
                Flexible Financing
              </p>
              <h2 className="mt-3 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
                Buy Now, Pay Later with CredPal or Pay Small Small.
              </h2>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-neutral-300">
                Spread the cost of eligible gadgets starting from ₦5,000 with full transparency on deposit, fees, schedule, and total repayment before you commit.
              </p>

              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-neutral-800 bg-[#161618] p-5">
                  <CreditCard className="h-5 w-5 text-[#F25C05]" />
                  <h3 className="mt-3 text-base font-bold text-white">CredPal BNPL</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">
                    Official merchant checkout option for instant eligibility review directly inside checkout once live merchant keys are connected.
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-800 bg-[#161618] p-5">
                  <ShieldCheck className="h-5 w-5 text-[#F25C05]" />
                  <h3 className="mt-3 text-base font-bold text-white">Pay Small Small</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">
                    Choose Daily, Weekly, or Monthly schedules from ₦5,000. All applications are reviewed and approved by Tomasky admin before release.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate({ view: 'installments' })}
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#F25C05] px-6 text-sm font-semibold text-white transition hover:bg-[#D94E00]"
              >
                Apply for Pay Small Small
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate({ view: 'shop', minPrice: 5000 })}
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-neutral-700 px-6 text-sm font-semibold text-white transition hover:border-white"
              >
                Browse Eligible Gadgets
              </button>
            </div>
          </div>

          {/* Right: Live Interactive Pay Small Small Estimator */}
          <div className="rounded-2xl border border-neutral-800 bg-[#161618] p-6 sm:p-8 lg:col-span-6">
            <h3 className="text-lg font-bold text-white">Pay Small Small Estimator</h3>
            <p className="mt-1 text-sm text-neutral-400">
              Preview indicative repayment terms (30% deposit shown). No hidden fees.
            </p>

            <div className="mt-6">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="home-calc-amount" className="font-medium text-neutral-300">
                  Gadget Price
                </label>
                <span className="font-mono text-lg font-bold text-white tabular-nums">
                  {formatNaira(calcAmount)}
                </span>
              </div>
              <input
                id="home-calc-amount"
                type="range"
                min={5000}
                max={3000000}
                step={5000}
                value={calcAmount}
                onChange={(e) => setCalcAmount(Number(e.target.value))}
                className="mt-3 h-2 w-full cursor-pointer accent-[#F25C05]"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-neutral-500">
                <span>₦5,000</span>
                <span>₦1,500,000</span>
                <span>₦3,000,000</span>
              </div>
            </div>

            {/* Frequency Tabs */}
            <div className="mt-6 grid grid-cols-3 gap-1 rounded-lg bg-[#0A0A0A] p-1">
              {(['daily', 'weekly', 'monthly'] as InstallmentFrequency[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setCalcFreq(f)}
                  className={`rounded-md py-2 text-xs font-semibold capitalize transition ${
                    calcFreq === f ? 'bg-[#F25C05] text-white' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="mt-6 space-y-3 border-t border-neutral-800 pt-5 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-neutral-400">Initial Deposit (30%)</span>
                <span className="font-mono font-semibold text-white">{formatNaira(calcPlan.depositAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Financed Balance</span>
                <span className="font-mono text-neutral-200">{formatNaira(calcPlan.financedPrincipal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Service Fee ({calcPlan.feeRate}%)</span>
                <span className="font-mono text-neutral-200">{formatNaira(calcPlan.feeAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-neutral-800 pt-3">
                <span className="font-semibold text-white">
                  {calcPlan.installmentCount} {calcFreq} payments of
                </span>
                <span className="font-mono text-xl font-extrabold text-[#F25C05]">
                  {formatNaira(calcPlan.installmentAmount)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-neutral-400">
                <span>Total Repayment</span>
                <span className="font-mono">{formatNaira(calcPlan.totalRepayment)}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SHOWROOM, DELIVERY & CUSTOMER SUPPORT */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="rounded-xl border border-[#E6E6E3] bg-[#F7F7F5] p-6">
              <MapPin className="h-5 w-5 text-[#F25C05]" />
              <h3 className="mt-4 text-base font-bold text-[#0A0A0A]">Visit Our Showroom</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">{settings.address}</p>
              <p className="mt-1 text-xs text-neutral-500">{settings.hours}</p>
              <a
                href={sanitizeHref(settings.mapsUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#0A0A0A] hover:text-[#F25C05]"
              >
                Open directions
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>

            <div className="rounded-xl border border-[#E6E6E3] bg-[#F7F7F5] p-6">
              <Truck className="h-5 w-5 text-[#F25C05]" />
              <h3 className="mt-4 text-base font-bold text-[#0A0A0A]">Lagos &amp; Nationwide Delivery</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                Free same-day pickup in Victoria Island, rapid Lagos Island &amp; Mainland dispatch, and insured shipping across Nigeria.
              </p>
              <button
                type="button"
                onClick={() => navigate({ view: 'support' })}
                className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#0A0A0A] hover:text-[#F25C05]"
              >
                View delivery rates
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[#E6E6E3] bg-[#F7F7F5] p-6">
              <MessageCircle className="h-5 w-5 text-[#F25C05]" />
              <h3 className="mt-4 text-base font-bold text-[#0A0A0A]">Direct Support</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                Speak directly with our team to confirm live color/storage stock, UK-used grading photos, or installment guidance.
              </p>
              <div className="mt-4 flex flex-wrap gap-4">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A0A0A] hover:text-[#F25C05]"
                >
                  <MessageCircle className="h-4 w-4 text-[#25D366]" />
                  WhatsApp
                </a>
                <a
                  href={`tel:+${settings.whatsappNumber.replace(/\D/g, '')}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A0A0A] hover:text-[#F25C05]"
                >
                  <Phone className="h-4 w-4 text-[#F25C05]" />
                  {settings.phoneDisplay}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
