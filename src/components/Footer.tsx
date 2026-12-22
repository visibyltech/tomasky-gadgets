import React from 'react';
import { ArrowUpRight, Mail, MapPin, Phone, Clock, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, OFFICIAL_LOGO_URL, sanitizeHref } from '../lib/format';

export const Footer: React.FC = () => {
  const { navigate, settings, categories } = useStore();

  const whatsappUrl = buildWhatsAppLink(
    settings.whatsappNumber,
    'Hello Tomasky Gadgets, I would like assistance with an order or product inquiry.',
  );

  return (
    <footer className="bg-[#0A0A0A] text-white">
      <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <div className="inline-flex rounded-lg bg-white px-3 py-2">
              <img src={OFFICIAL_LOGO_URL} alt="Tomasky Gadgets" className="h-8 w-auto object-contain" />
            </div>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-neutral-400">
              {settings.tagline} Genuine brand-new and UK-used smartphones, laptops, audio equipment, power solutions, and accessories directly from our Victoria Island showroom.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-[#F25C05] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#D94E00]"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>
              <a
                href={`tel:+${settings.whatsappNumber.replace(/\D/g, '')}`}
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-neutral-600"
              >
                <Phone className="h-4 w-4" />
                {settings.phoneDisplay}
              </a>
            </div>
          </div>

          {/* Categories */}
          <div className="lg:col-span-2">
            <h3 className="text-sm font-semibold text-white">Shop</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-neutral-400">
              <li>
                <button type="button" onClick={() => navigate({ view: 'shop' })} className="transition hover:text-white">
                  All Gadgets
                </button>
              </li>
              {categories.map((cat) => (
                <li key={cat.slug}>
                  <button
                    type="button"
                    onClick={() => navigate({ view: 'shop', category: cat.slug })}
                    className="transition hover:text-white"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Services */}
          <div className="lg:col-span-2">
            <h3 className="text-sm font-semibold text-white">Services</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-neutral-400">
              <li>
                <button type="button" onClick={() => navigate({ view: 'shop', condition: 'uk_used' })} className="transition hover:text-white">
                  UK-Used Deals
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ view: 'installments' })} className="transition hover:text-white">
                  Pay Small Small
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ view: 'checkout' })} className="transition hover:text-white">
                  CredPal BNPL
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ view: 'account', tab: 'orders' })} className="transition hover:text-white">
                  Track Order
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ view: 'support' })} className="transition hover:text-white">
                  Customer Support
                </button>
              </li>
            </ul>
          </div>

          {/* Showroom Details */}
          <div className="lg:col-span-4">
            <h3 className="text-sm font-semibold text-white">Victoria Island Showroom</h3>
            <div className="mt-4 space-y-3 text-sm text-neutral-400">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F25C05]" />
                <span>{settings.address}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-[#F25C05]" />
                <span>{settings.hours}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#F25C05]" />
                <a href={`mailto:${settings.email}`} className="transition hover:text-white">
                  {settings.email}
                </a>
              </div>
              <a
                href={sanitizeHref(settings.mapsUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 pt-1 text-sm font-semibold text-white underline-offset-4 hover:underline"
              >
                Get directions on Google Maps
                <ArrowUpRight className="h-4 w-4 text-[#F25C05]" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-neutral-800 pt-8 text-xs text-neutral-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {settings.businessName}. All rights reserved.</p>
          <p>Lagos, Nigeria · Secure Checkout via Paystack, CredPal BNPL &amp; Pay Small Small</p>
        </div>
      </div>
    </footer>
  );
};
