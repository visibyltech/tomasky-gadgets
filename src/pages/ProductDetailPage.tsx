import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { ProductCarousel } from '../components/ProductCarousel';
import { useStore } from '../context/StoreContext';
import {
  buildWhatsAppLink,
  calculateInstallmentPlan,
  formatNaira,
  INSTALLMENT_MIN_PRICE,
} from '../lib/format';
import type { ProductDetails, ProductVariant } from '../types/store';

interface ProductDetailPageProps {
  slug: string;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ slug }) => {
  const { products, navigate, addToCart, settings } = useStore();

  const product = useMemo(() => products.find((p) => p.slug === slug), [products, slug]);

  const [details, setDetails] = useState<ProductDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [activeImage, setActiveImage] = useState('');
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!product) return;
    setActiveImage(product.imageLarge || product.image);
    setSelectedVariant(null);
    setQty(1);
    setLoadingDetails(true);

    fetch(`/api/products/${encodeURIComponent(product.slug)}/details`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ProductDetails | null) => {
        if (!data) return;
        setDetails(data);
        if (data.images?.length > 0) setActiveImage(data.images[0]);
        if (data.variants?.length > 0) setSelectedVariant(data.variants[0]);
      })
      .catch(() => {})
      .finally(() => setLoadingDetails(false));
  }, [product]);

  const related = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.slug !== product.slug && (p.category === product.category || p.brand === product.brand))
      .slice(0, 10);
  }, [product, products]);

  if (!product) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-2xl font-bold text-[#0A0A0A]">Product not found</h1>
        <p className="mt-2 text-sm text-neutral-600">
          This item may have been removed or renamed in the catalog.
        </p>
        <button
          type="button"
          onClick={() => navigate({ view: 'shop' })}
          className="mt-6 rounded-lg bg-[#0A0A0A] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Catalog
        </button>
      </div>
    );
  }

  const displayPrice = selectedVariant?.price || product.price;
  const compareAt = selectedVariant?.compareAtPrice || product.compareAtPrice;
  const gallery = details?.images?.length ? details.images : [product.imageLarge || product.image].filter(Boolean);
  const isAvailable = (selectedVariant ? selectedVariant.availability !== 'out_of_stock' : product.inStock);
  const installmentEligible = displayPrice >= INSTALLMENT_MIN_PRICE;
  const sampleMonthly = calculateInstallmentPlan({
    productPrice: displayPrice,
    depositPercent: 30,
    frequency: 'monthly',
    installmentCount: 3,
  });

  const whatsappInquiry = buildWhatsAppLink(
    settings.whatsappNumber,
    `Hello Tomasky Gadgets, I am interested in: ${product.name}${selectedVariant ? ` (${selectedVariant.title})` : ''} priced at ${formatNaira(displayPrice)}. Is it currently available at the VI showroom?`,
  );

  const handleAddToBag = (goCheckout = false) => {
    addToCart(product, {
      variantId: selectedVariant?.id,
      variantTitle: selectedVariant?.title,
      sku: selectedVariant?.sku,
      unitPrice: displayPrice,
      quantity: qty,
      openDrawer: !goCheckout,
    });
    if (goCheckout) navigate({ view: 'checkout' });
  };

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        {/* Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs font-medium text-neutral-500">
          <button
            type="button"
            onClick={() => navigate({ view: 'shop' })}
            className="inline-flex items-center gap-1 hover:text-[#0A0A0A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Shop
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => navigate({ view: 'shop', category: product.category })}
            className="hover:text-[#0A0A0A]"
          >
            {product.categoryLabel}
          </button>
          <span>/</span>
          <span className="truncate text-[#0A0A0A]">{product.name}</span>
        </div>

        {/* Main Split Layout */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Gallery Left */}
          <div className="lg:col-span-7">
            <div className="sticky top-24">
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-[#F7F7F5] p-8 sm:aspect-[4/3] sm:p-12">
                <img
                  src={activeImage || product.imageLarge || product.image}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain mix-blend-multiply"
                />
              </div>

              {gallery.length > 1 && (
                <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                  {gallery.map((imgUrl, idx) => (
                    <button
                      key={imgUrl}
                      type="button"
                      onClick={() => setActiveImage(imgUrl)}
                      aria-label={`View image ${idx + 1}`}
                      className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border bg-[#F7F7F5] p-2 transition ${
                        activeImage === imgUrl
                          ? 'border-[#F25C05]'
                          : 'border-[#E6E6E3] hover:border-[#0A0A0A]'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`${product.name} view ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain mix-blend-multiply"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Contiguous Purchase Module Right */}
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold text-neutral-500">
              {product.brand}
              <span aria-hidden="true" className="mx-2 text-neutral-300">·</span>
              <span className={product.condition === 'uk_used' ? 'text-[#F25C05]' : ''}>
                {product.condition === 'uk_used' ? 'UK Used (Tested & Graded)' : 'Brand New (Sealed)'}
              </span>
            </p>

            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0A0A0A] sm:text-3xl">
              {product.name}
            </h1>

            <div className="mt-4 flex items-baseline gap-3 tabular-nums">
              <span className="font-mono text-3xl font-extrabold text-[#0A0A0A]">
                {formatNaira(displayPrice)}
              </span>
              {compareAt && compareAt > displayPrice && (
                <span className="font-mono text-base text-neutral-400 line-through">
                  {formatNaira(compareAt)}
                </span>
              )}
            </div>

            {selectedVariant?.sku && (
              <p className="mt-1 font-mono text-xs text-neutral-400">
                SKU: {selectedVariant.sku}
              </p>
            )}

            <p className="mt-5 text-sm leading-relaxed text-neutral-600">
              {details?.description || product.shortDescription}
            </p>

            {/* Real Variants Selector */}
            {loadingDetails && product.hasMultipleVariants && (
              <p className="mt-5 text-xs text-neutral-500">Loading available configurations…</p>
            )}

            {details && details.variants.length > 1 && (
              <div className="mt-6">
                <p className="text-xs font-semibold text-[#0A0A0A]">
                  Configuration: <span className="font-normal text-neutral-600">{selectedVariant?.title}</span>
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {details.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariant(v)}
                      className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                        selectedVariant?.id === v.id
                          ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                          : 'border-[#E6E6E3] bg-white text-[#0A0A0A] hover:border-[#0A0A0A]'
                      }`}
                    >
                      {v.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & Primary Actions */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <div className="inline-flex h-12 items-center rounded-lg border border-[#E6E6E3]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-full w-11 items-center justify-center hover:bg-[#F7F7F5]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(20, q + 1))}
                  aria-label="Increase quantity"
                  className="flex h-full w-11 items-center justify-center hover:bg-[#F7F7F5]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!isAvailable}
                onClick={() => handleAddToBag(false)}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[#0A0A0A] px-6 text-sm font-semibold text-white transition hover:bg-[#F25C05] disabled:bg-neutral-300"
              >
                <ShoppingBag className="h-4 w-4" />
                {isAvailable ? 'Add to Bag' : 'Out of Stock'}
              </button>
            </div>

            {isAvailable && (
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleAddToBag(true)}
                  className="h-11 rounded-lg bg-[#F25C05] text-sm font-semibold text-white transition hover:bg-[#D94E00]"
                >
                  Buy Now
                </button>
                <a
                  href={whatsappInquiry}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#E6E6E3] text-sm font-semibold text-[#0A0A0A] transition hover:border-[#25D366]"
                >
                  <MessageCircle className="h-4 w-4 text-[#25D366]" />
                  Ask on WhatsApp
                </a>
              </div>
            )}

            {/* Pay Small Small & CredPal Box */}
            {installmentEligible && (
              <div className="mt-7 rounded-xl border border-[#E6E6E3] bg-[#F7F7F5] p-5">
                <div className="flex items-start gap-3">
                  <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-[#F25C05]" />
                  <div className="flex-1">
                    <h2 className="text-sm font-bold text-[#0A0A0A]">
                      Flexible Payment Options Available
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-600 tabular-nums">
                      Pay Small Small from{' '}
                      <strong className="font-mono text-[#0A0A0A]">
                        {formatNaira(sampleMonthly.installmentAmount)}/mo
                      </strong>{' '}
                      after 30% deposit ({formatNaira(sampleMonthly.depositAmount)}), or select CredPal BNPL at checkout.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate({ view: 'installments', productSlug: product.slug })}
                      className="mt-3 text-xs font-semibold text-[#F25C05] underline-offset-4 hover:underline"
                    >
                      View Daily / Weekly / Monthly Plan &amp; Apply →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Trust Points */}
            <div className="mt-6 space-y-2.5 border-t border-[#E6E6E3] pt-5 text-xs text-neutral-600">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F25C05]" />
                <span>{isAvailable ? 'Available for pickup at No. 5 Saka Tinubu St, Victoria Island' : 'Contact showroom for restock date'}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Truck className="h-4 w-4 shrink-0 text-[#F25C05]" />
                <span>Same-day Lagos Island delivery · Insured nationwide shipping</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#F25C05]" />
                <span>Secure checkout with Paystack, CredPal BNPL &amp; verified receipts</span>
              </div>
            </div>

            {/* Specifications Table */}
            <div className="mt-8 border-t border-[#E6E6E3] pt-6">
              <h2 className="text-sm font-bold text-[#0A0A0A]">Specifications</h2>
              <dl className="mt-3 divide-y divide-[#E6E6E3] text-sm">
                {(details?.specs || [
                  { label: 'Brand', value: product.brand },
                  { label: 'Category', value: product.categoryLabel },
                  { label: 'Condition', value: product.conditionLabel },
                ]).map((row) => (
                  <div key={row.label} className="flex justify-between gap-4 py-2.5">
                    <dt className="text-neutral-500">{row.label}</dt>
                    <dd className="text-right font-medium text-[#0A0A0A]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products Carousel */}
      <ProductCarousel
        title="You May Also Like"
        subtitle={`More ${product.categoryLabel.toLowerCase()} and ${product.brand} gadgets in stock.`}
        products={related}
        onViewAll={() => navigate({ view: 'shop', category: product.category })}
        tone="muted"
      />
    </div>
  );
};
