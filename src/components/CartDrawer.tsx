import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatNaira, INSTALLMENT_MIN_PRICE } from '../lib/format';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    navigate,
  } = useStore();

  if (!isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={() => setCartOpen(false)}
      />

      <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E6E6E3] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#0A0A0A]" />
            <h2 className="text-base font-bold text-[#0A0A0A]">
              Your Bag ({cartCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close shopping bag"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-[#F7F7F5] hover:text-[#0A0A0A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F7F7F5] text-neutral-400">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0A0A0A]">Your bag is empty</h3>
              <p className="mt-1 max-w-xs text-sm text-neutral-500">
                Explore 629+ brand-new and UK-used gadgets ready for pickup or delivery across Nigeria.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate({ view: 'shop' });
                }}
                className="mt-6 rounded-lg bg-[#0A0A0A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#F25C05]"
              >
                Browse Catalog
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E6E6E3]">
              {cart.map((item) => (
                <li key={item.key} className="flex gap-4 py-4">
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate({ view: 'product', slug: item.slug });
                    }}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[#F7F7F5] p-2"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain mix-blend-multiply"
                    />
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCartOpen(false);
                          navigate({ view: 'product', slug: item.slug });
                        }}
                        className="line-clamp-2 text-left text-sm font-semibold text-[#0A0A0A] hover:text-[#F25C05]"
                      >
                        {item.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.key)}
                        aria-label={`Remove ${item.name}`}
                        className="shrink-0 p-1 text-neutral-400 transition hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {item.variantTitle ? `${item.variantTitle} · ` : ''}
                      {item.condition === 'uk_used' ? 'UK Used' : 'Brand New'}
                    </p>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <div className="inline-flex items-center rounded-lg border border-[#E6E6E3]">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.key, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="flex h-8 w-8 items-center justify-center text-neutral-700 hover:bg-[#F7F7F5]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.key, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="flex h-8 w-8 items-center justify-center text-neutral-700 hover:bg-[#F7F7F5]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#0A0A0A] tabular-nums">
                        {formatNaira(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#E6E6E3] bg-[#F7F7F5] px-6 py-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-600">Subtotal</span>
              <span className="font-mono text-lg font-bold text-[#0A0A0A] tabular-nums">
                {formatNaira(cartSubtotal)}
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              Free showroom pickup in Victoria Island. Shipping calculated at checkout.
            </p>
            {cartSubtotal >= INSTALLMENT_MIN_PRICE && (
              <p className="mt-2 text-xs font-medium text-[#F25C05]">
                Eligible for CredPal BNPL &amp; Pay Small Small installment checkout.
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                navigate({ view: 'checkout' });
              }}
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0A0A0A] text-sm font-semibold text-white transition hover:bg-[#F25C05]"
            >
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
