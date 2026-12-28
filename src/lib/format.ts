import type { InstallmentFrequency, ShippingZone, StoreSettings } from '../types/store';

export const OFFICIAL_LOGO_URL = '/assets/aistudio/file_000000005eb882108026db1c3575b307_09c5f8f8.png';

export const BOOTSTRAP_ADMIN_EMAIL = 'tomaskygadgets@gmail.com';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  businessName: 'Tomasky Gadgets & Accessories',
  tagline: 'Switched on.',
  phoneDisplay: '0705 555 6108',
  whatsappNumber: '2347055556108',
  email: 'tomaskygadgets@gmail.com',
  address: 'No. 5 Saka Tinubu Street, Victoria Island, Lagos, Nigeria',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=No.%205%20Saka%20Tinubu%20Street%2C%20Victoria%20Island%2C%20Lagos',
  hours: 'Mon – Sat: 9:00 AM – 7:00 PM',
  promoBannerText: 'Victoria Island Showroom Open · Paystack, CredPal BNPL & Pay Small Small from ₦5,000',
  heroTitle: 'Flagship tech. Built for Lagos.',
  heroSubtitle: 'Shop 629+ verified brand-new and UK-used phones, MacBooks, audio, and power essentials directly from our Saka Tinubu showroom.',
};

export const SHIPPING_ZONES: ShippingZone[] = [
  { id: 'pickup', label: 'Showroom Pickup — Victoria Island (No. 5 Saka Tinubu St)', eta: 'Ready same day', fee: 0 },
  { id: 'lagos-island', label: 'Lagos Island (VI, Ikoyi, Lekki Phase 1, Oniru)', eta: 'Same day / Next business day', fee: 4000 },
  { id: 'lagos-ajah', label: 'Lekki–Ajah Corridor (Chevron, VGC, Ajah, Sangotedo)', eta: 'Same day / Next business day', fee: 5500 },
  { id: 'lagos-mainland', label: 'Lagos Mainland (Ikeja, Yaba, Surulere, Gbagada, Maryland)', eta: '1–2 business days', fee: 6500 },
  { id: 'nationwide-major', label: 'Abuja, Port Harcourt, Ibadan, Benin, Enugu', eta: '2–4 business days', fee: 12000 },
  { id: 'nationwide-other', label: 'Other Nigerian States (Insured Dispatch)', eta: '3–5 business days', fee: 15000 },
];

export function formatNaira(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₦${safe.toLocaleString('en-NG')}`;
}

export function sanitizeHref(url: string | undefined, fallback = '#'): string {
  if (!url) return fallback;
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:' || parsed.protocol === 'tel:') {
      return parsed.href;
    }
  } catch {
    // fall through
  }
  return fallback;
}

export function buildWhatsAppLink(whatsappNumber: string, message: string): string {
  const digits = (whatsappNumber || '2347055556108').replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildOrderNumber(): string {
  const d = new Date();
  const yymm = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `TMK-${yymm}-${rand}`;
}

export function buildPlanNumber(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `PSS-${rand}`;
}

export interface InstallmentCalcInput {
  productPrice: number;
  depositPercent: number;
  frequency: InstallmentFrequency;
  installmentCount: number;
}

export interface InstallmentCalcResult {
  eligible: boolean;
  productPrice: number;
  depositPercent: number;
  depositAmount: number;
  financedPrincipal: number;
  feeRate: number;
  feeAmount: number;
  totalRepayment: number;
  frequency: InstallmentFrequency;
  installmentCount: number;
  installmentAmount: number;
  durationLabel: string;
  schedulePreview: { number: number; label: string; dueDate: string; amount: number }[];
}

export const INSTALLMENT_MIN_PRICE = 5000;

export const INSTALLMENT_TERM_OPTIONS: Record<InstallmentFrequency, { label: string; count: number; feeRate: number }[]> = {
  daily: [
    { label: '7 Daily Payments (1 Week)', count: 7, feeRate: 3 },
    { label: '14 Daily Payments (2 Weeks)', count: 14, feeRate: 5 },
    { label: '30 Daily Payments (1 Month)', count: 30, feeRate: 8 },
  ],
  weekly: [
    { label: '4 Weekly Payments (1 Month)', count: 4, feeRate: 5 },
    { label: '8 Weekly Payments (2 Months)', count: 8, feeRate: 8 },
    { label: '12 Weekly Payments (3 Months)', count: 12, feeRate: 12 },
  ],
  monthly: [
    { label: '2 Monthly Payments', count: 2, feeRate: 6 },
    { label: '3 Monthly Payments', count: 3, feeRate: 10 },
    { label: '6 Monthly Payments', count: 6, feeRate: 16 },
  ],
};

/**
 * Transparent Pay Small Small estimator.
 * All rates are clearly displayed before the customer applies.
 * Plans require merchant review & approval — no automatic approval or auto-debit is assumed.
 */
export function calculateInstallmentPlan(input: InstallmentCalcInput): InstallmentCalcResult {
  const price = Math.max(0, Math.round(input.productPrice || 0));
  const depositPercent = Math.min(80, Math.max(20, input.depositPercent));
  const options = INSTALLMENT_TERM_OPTIONS[input.frequency];
  const matched = options.find((o) => o.count === input.installmentCount) || options[0];

  const depositAmount = Math.round((price * depositPercent) / 100);
  const financedPrincipal = Math.max(0, price - depositAmount);
  const feeRate = matched.feeRate;
  const feeAmount = Math.round((financedPrincipal * feeRate) / 100);
  const totalBalanceWithFee = financedPrincipal + feeAmount;
  const totalRepayment = depositAmount + totalBalanceWithFee;
  const installmentAmount = matched.count > 0 ? Math.ceil(totalBalanceWithFee / matched.count) : totalBalanceWithFee;

  const start = new Date();
  const schedulePreview: { number: number; label: string; dueDate: string; amount: number }[] = [
    {
      number: 0,
      label: `Initial Deposit (${depositPercent}%)`,
      dueDate: start.toISOString().slice(0, 10),
      amount: depositAmount,
    },
  ];

  let remaining = totalBalanceWithFee;
  for (let i = 1; i <= matched.count; i++) {
    const due = new Date(start);
    if (input.frequency === 'daily') due.setDate(due.getDate() + i);
    else if (input.frequency === 'weekly') due.setDate(due.getDate() + i * 7);
    else due.setMonth(due.getMonth() + i);

    const rowAmount = i === matched.count ? Math.max(0, remaining) : Math.min(installmentAmount, remaining);
    remaining -= rowAmount;
    schedulePreview.push({
      number: i,
      label: `Payment ${i} of ${matched.count}`,
      dueDate: due.toISOString().slice(0, 10),
      amount: rowAmount,
    });
  }

  return {
    eligible: price >= INSTALLMENT_MIN_PRICE,
    productPrice: price,
    depositPercent,
    depositAmount,
    financedPrincipal,
    feeRate,
    feeAmount,
    totalRepayment,
    frequency: input.frequency,
    installmentCount: matched.count,
    installmentAmount,
    durationLabel: matched.label,
    schedulePreview,
  };
}
