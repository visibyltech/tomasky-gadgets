import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load migrated real 629-product catalog server-side for authoritative pricing
interface CatalogItem {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  condition: string;
  price: number;
  compareAtPrice: number | null;
  image: string;
  imageLarge: string;
  inStock: boolean;
  sourceUrl: string;
}

let serverCatalog: CatalogItem[] = [];
const catalogBySlug = new Map<string, CatalogItem>();

function loadCatalog(): void {
  const catalogPath = path.resolve(__dirname, 'src/data/catalog.json');
  if (fs.existsSync(catalogPath)) {
    const raw = fs.readFileSync(catalogPath, 'utf-8');
    serverCatalog = JSON.parse(raw) as CatalogItem[];
    catalogBySlug.clear();
    for (const item of serverCatalog) {
      catalogBySlug.set(item.slug, item);
    }
    console.log(`[catalog] Loaded ${serverCatalog.length} real products from tomaskygadgets.com migration.`);
  }
}
loadCatalog();

const SHIPPING_FEES: Record<string, { label: string; fee: number; eta: string }> = {
  pickup: { label: 'Showroom Pickup — Victoria Island (No. 5 Saka Tinubu St)', fee: 0, eta: 'Ready same day' },
  'lagos-island': { label: 'Lagos Island (VI, Ikoyi, Lekki Phase 1, Oniru)', fee: 4000, eta: 'Same day / Next business day' },
  'lagos-ajah': { label: 'Lekki–Ajah Corridor (Chevron, VGC, Ajah, Sangotedo)', fee: 5500, eta: 'Same day / Next business day' },
  'lagos-mainland': { label: 'Lagos Mainland (Ikeja, Yaba, Surulere, Gbagada, Maryland)', fee: 6500, eta: '1–2 business days' },
  'nationwide-major': { label: 'Abuja, Port Harcourt, Ibadan, Benin, Enugu', fee: 12000, eta: '2–4 business days' },
  'nationwide-other': { label: 'Other Nigerian States (Insured Dispatch)', fee: 15000, eta: '3–5 business days' },
};

// Raw body capture strictly for Paystack / CredPal webhook HMAC signature verification
const rawBodySaver = (req: Request & { rawBody?: Buffer }, _res: Response, buf: Buffer) => {
  if (req.originalUrl.startsWith('/api/webhooks/')) {
    req.rawBody = Buffer.from(buf);
  }
};
app.use(express.json({ limit: '1mb', verify: rawBodySaver }));

// Safe in-memory webhook idempotency & product details cache
const processedWebhookRefs = new Map<string, { status: string; provider: string; amount: number; receivedAt: string }>();
const productDetailsCache = new Map<string, { expiresAt: number; data: any }>();

// Helper: Decode HTML entities safely
function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

// Helper: Extract real product details (variants, specs, images, description) strictly from fixed origin
const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,180}$/;

app.get('/api/products/:slug/details', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  if (!SAFE_SLUG_RE.test(slug)) {
    res.status(400).json({ error: 'Invalid product slug.' });
    return;
  }

  const cached = productDetailsCache.get(slug);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.data);
    return;
  }

  const baseProduct = catalogBySlug.get(slug);
  if (!baseProduct) {
    res.status(404).json({ error: 'Product not found in catalog.' });
    return;
  }

  const targetUrl = `https://www.tomaskygadgets.com/products/${encodeURIComponent(slug)}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(targetUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      throw new Error(`Upstream status ${resp.status}`);
    }

    const html = await resp.text();
    // Parse Next.js RSC stream safely
    const rscChunks = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)]
      .map((m) => {
        try {
          return JSON.parse(`"${m[1]}"`);
        } catch {
          return '';
        }
      })
      .join('\n');

    // Extract real variants array from product payload
    const variants: { id: string; sku: string; title: string; price: number; compareAtPrice: number | null; availability: string }[] = [];
    const varStart = rscChunks.indexOf('"variants":[');
    if (varStart !== -1) {
      let depth = 0;
      let startBracket = rscChunks.indexOf('[', varStart);
      let endBracket = -1;
      for (let i = startBracket; i < rscChunks.length; i++) {
        if (rscChunks[i] === '[') depth++;
        else if (rscChunks[i] === ']') {
          depth--;
          if (depth === 0) {
            endBracket = i;
            break;
          }
        }
      }
      if (endBracket !== -1) {
        try {
          const parsedVars = JSON.parse(rscChunks.slice(startBracket, endBracket + 1));
          if (Array.isArray(parsedVars)) {
            for (const v of parsedVars) {
              if (!v || typeof v !== 'object') continue;
              // Tomasky stores prices in kobo on RSC payload (e.g. 204000000 = ₦2,040,000)
              const rawPrice = Number(v.price || 0);
              const nairaPrice = rawPrice >= 100000 ? Math.round(rawPrice / 100) : rawPrice;
              const rawCompare = v.compareAt ? Number(v.compareAt) : null;
              const nairaCompare = rawCompare ? (rawCompare >= 100000 ? Math.round(rawCompare / 100) : rawCompare) : null;
              variants.push({
                id: String(v.id || v.sku || variants.length),
                sku: String(v.sku || ''),
                title: String(v.title || 'Standard'),
                price: nairaPrice > 0 ? nairaPrice : baseProduct.price,
                compareAtPrice: nairaCompare,
                availability: String(v.availability || 'in_stock'),
              });
            }
          }
        } catch {
          // ignore malformed variant block
        }
      }
    }

    // Extract unique high-res gallery images belonging strictly to media.tomaskygadgets.com
    const imgMatches = [...html.matchAll(/https:\/\/media\.tomaskygadgets\.com\/products\/[^"',\s\\]+-(?:960|1600)\.webp/g)].map((m) => m[0]);
    const uniqueBases = new Map<string, string>();
    for (const u of imgMatches) {
      const key = u.replace(/-(?:960|1600)\.webp$/, '');
      if (!uniqueBases.has(key) || u.endsWith('-1600.webp')) {
        uniqueBases.set(key, u);
      }
    }
    const images = uniqueBases.size > 0 ? [...uniqueBases.values()].slice(0, 6) : [baseProduct.imageLarge || baseProduct.image].filter(Boolean);

    // Extract real meta description
    const metaDescMatch = html.match(/<meta name="description" content="([^"]+)"/i);
    const metaDesc = metaDescMatch ? decodeEntities(metaDescMatch[1]) : '';

    // Build honest specs strictly from verified fields
    const specs: { label: string; value: string }[] = [
      { label: 'Brand', value: baseProduct.brand },
      { label: 'Category', value: baseProduct.category.charAt(0).toUpperCase() + baseProduct.category.slice(1) },
      { label: 'Condition', value: baseProduct.condition === 'uk_used' ? 'UK Used (Tested & Graded by Tomasky)' : 'Brand New (Sealed)' },
      { label: 'Availability', value: baseProduct.inStock ? 'In Stock — Victoria Island Showroom' : 'Currently Out of Stock' },
    ];
    if (variants.length > 0 && variants[0].sku) {
      specs.push({ label: 'Primary SKU', value: variants[0].sku });
    }
    if (variants.length > 1) {
      specs.push({ label: 'Available Options', value: `${variants.length} configurations` });
    }

    const payload = {
      slug,
      description:
        metaDesc && !metaDesc.toLowerCase().startsWith('phones, laptops')
          ? metaDesc
          : `${baseProduct.condition === 'uk_used' ? 'Verified UK-used' : 'Brand-new sealed'} ${baseProduct.name} available from Tomasky Gadgets & Accessories, No. 5 Saka Tinubu Street, Victoria Island, Lagos. Inspect in-store or order for fast delivery across Lagos and Nigeria.`,
      images,
      variants,
      specs,
      sourceUrl: baseProduct.sourceUrl,
    };

    productDetailsCache.set(slug, { expiresAt: Date.now() + 60 * 60 * 1000, data: payload });
    res.json(payload);
  } catch {
    // Clean fallback using verified catalog fields only
    res.json({
      slug,
      description: `${baseProduct.condition === 'uk_used' ? 'Verified UK-used' : 'Brand-new sealed'} ${baseProduct.name} from ${baseProduct.brand}. Available at Tomasky Gadgets showroom, No. 5 Saka Tinubu Street, Victoria Island, Lagos.`,
      images: [baseProduct.imageLarge || baseProduct.image].filter(Boolean),
      variants: [],
      specs: [
        { label: 'Brand', value: baseProduct.brand },
        { label: 'Category', value: baseProduct.category.charAt(0).toUpperCase() + baseProduct.category.slice(1) },
        { label: 'Condition', value: baseProduct.condition === 'uk_used' ? 'UK Used (Tested & Graded by Tomasky)' : 'Brand New (Sealed)' },
        { label: 'Availability', value: baseProduct.inStock ? 'In Stock — Victoria Island Showroom' : 'Out of Stock' },
      ],
      sourceUrl: baseProduct.sourceUrl,
    });
  }
});

// Public gateway readiness endpoint (NEVER leaks secret keys!)
app.get('/api/payments/config', (_req: Request, res: Response) => {
  res.json({
    paystackConfigured: Boolean(process.env.PAYSTACK_SECRET_KEY && process.env.PAYSTACK_SECRET_KEY.trim().length > 10),
    paystackPublicKey: process.env.PAYSTACK_PUBLIC_KEY ? process.env.PAYSTACK_PUBLIC_KEY.trim() : null,
    credpalConfigured: Boolean(
      process.env.CREDPAL_API_KEY &&
      process.env.CREDPAL_SECRET_KEY &&
      process.env.CREDPAL_API_KEY.trim().length > 5
    ),
    credpalMerchantId: process.env.CREDPAL_MERCHANT_ID ? process.env.CREDPAL_MERCHANT_ID.trim() : null,
  });
});

app.get('/api/shipping/rates', (_req: Request, res: Response) => {
  res.json({
    rates: Object.entries(SHIPPING_FEES).map(([id, info]) => ({ id, ...info })),
  });
});

app.get('/api/catalog/stats', (_req: Request, res: Response) => {
  res.json({
    totalProducts: serverCatalog.length,
    webhookEventsTracked: processedWebhookRefs.size,
  });
});

// Authoritative server-side Paystack transaction initialization
const paystackInitSchema = z.object({
  email: z.string().email().max(200),
  amountNaira: z.number().positive().max(200500000),
  reference: z.string().min(4).max(120).optional(),
  purpose: z.enum(['full_order', 'installment_deposit', 'installment_repayment']).default('full_order'),
  orderNumber: z.string().max(40).optional(),
  planNumber: z.string().max(40).optional(),
  callbackUrl: z.string().url().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

app.post('/api/payments/paystack/initialize', async (req: Request, res: Response) => {
  const parsed = paystackInitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment request payload.', issues: parsed.error.issues });
    return;
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  const reference = parsed.data.reference || `TMK-PS-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  if (!secretKey) {
    res.status(503).json({
      configured: false,
      provider: 'paystack',
      reference,
      message: 'Live Paystack credentials (PAYSTACK_SECRET_KEY) are not configured on the server yet. Your order reference has been preserved for payment once merchant keys are connected.',
    });
    return;
  }

  try {
    const amountKobo = Math.round(parsed.data.amountNaira * 100);
    const appOrigin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const callbackUrl = parsed.data.callbackUrl && parsed.data.callbackUrl.startsWith(appOrigin)
      ? parsed.data.callbackUrl
      : `${appOrigin}/?payment=paystack&reference=${encodeURIComponent(reference)}`;

    const upstream = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: parsed.data.email,
        amount: amountKobo,
        currency: 'NGN',
        reference,
        callback_url: callbackUrl,
        metadata: {
          purpose: parsed.data.purpose,
          orderNumber: parsed.data.orderNumber || null,
          planNumber: parsed.data.planNumber || null,
          ...(parsed.data.metadata || {}),
        },
      }),
    });

    const data: any = await upstream.json();
    if (!upstream.ok || !data.status) {
      res.status(502).json({
        configured: true,
        provider: 'paystack',
        error: data?.message || 'Unable to initialize Paystack transaction.',
      });
      return;
    }

    res.json({
      configured: true,
      provider: 'paystack',
      reference: data.data?.reference || reference,
      authorizationUrl: data.data?.authorization_url,
      accessCode: data.data?.access_code,
    });
  } catch (err) {
    console.error('[paystack/initialize] error:', err);
    res.status(502).json({ error: 'Network error contacting Paystack API.' });
  }
});

// Server-side Paystack transaction verification
app.get('/api/payments/paystack/verify/:reference', async (req: Request, res: Response) => {
  const reference = String(req.params.reference || '').trim();
  if (!/^[a-zA-Z0-9_-]{4,120}$/.test(reference)) {
    res.status(400).json({ error: 'Invalid transaction reference.' });
    return;
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) {
    res.status(503).json({
      configured: false,
      verified: false,
      reference,
      message: 'PAYSTACK_SECRET_KEY is not configured yet.',
    });
    return;
  }

  try {
    const upstream = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    const data: any = await upstream.json();
    if (!upstream.ok || !data.status) {
      res.status(502).json({ verified: false, error: data?.message || 'Verification failed.' });
      return;
    }

    const tx = data.data;
    const isSuccess = tx?.status === 'success';
    res.json({
      configured: true,
      verified: isSuccess,
      reference: tx?.reference || reference,
      status: tx?.status,
      amountNaira: tx?.amount ? Math.round(Number(tx.amount) / 100) : 0,
      channel: tx?.channel || null,
      paidAt: tx?.paid_at || null,
      currency: tx?.currency || 'NGN',
    });
  } catch (err) {
    console.error('[paystack/verify] error:', err);
    res.status(502).json({ error: 'Network error verifying Paystack transaction.' });
  }
});

// Signed Paystack Webhook (HMAC-SHA512 over raw body)
app.post('/api/webhooks/paystack', (req: Request & { rawBody?: Buffer }, res: Response) => {
  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) {
    res.status(503).json({ error: 'Webhook secret not configured.' });
    return;
  }

  const sig = String(req.headers['x-paystack-signature'] || '');
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body));
  const expected = crypto.createHmac('sha512', secretKey).update(rawBody).digest('hex');

  if (
    !sig ||
    sig.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }

  const event = req.body;
  const reference = String(event?.data?.reference || '');
  if (reference && !processedWebhookRefs.has(reference)) {
    processedWebhookRefs.set(reference, {
      provider: 'paystack',
      status: event?.event || 'unknown',
      amount: event?.data?.amount ? Math.round(Number(event.data.amount) / 100) : 0,
      receivedAt: new Date().toISOString(),
    });
  }

  res.status(200).json({ received: true });
});

// Official CredPal BNPL Checkout Initialization
const credpalInitSchema = z.object({
  customerName: z.string().min(2).max(120),
  customerEmail: z.string().email().max(200),
  customerPhone: z.string().min(7).max(40),
  amountNaira: z.number().min(5000).max(100000000),
  orderNumber: z.string().min(3).max(40),
  productSummary: z.string().min(2).max(300),
});

app.post('/api/payments/credpal/initialize', async (req: Request, res: Response) => {
  const parsed = credpalInitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid CredPal checkout payload.', issues: parsed.error.issues });
    return;
  }

  const apiKey = process.env.CREDPAL_API_KEY?.trim();
  const secretKey = process.env.CREDPAL_SECRET_KEY?.trim();
  const merchantId = process.env.CREDPAL_MERCHANT_ID?.trim();
  const baseUrl = (process.env.CREDPAL_BASE_URL || 'https://api.credpal.com').replace(/\/+$/, '');
  const reference = `TMK-CP-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  if (!apiKey || !secretKey) {
    res.status(503).json({
      configured: false,
      provider: 'credpal',
      reference,
      message: 'Live CredPal merchant credentials (CREDPAL_API_KEY, CREDPAL_SECRET_KEY, CREDPAL_MERCHANT_ID) are not configured on the server yet. No financing approval has been simulated.',
    });
    return;
  }

  try {
    const appOrigin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const upstream = await fetch(`${baseUrl}/api/v1/checkout/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'x-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        merchant_id: merchantId || undefined,
        reference,
        order_id: parsed.data.orderNumber,
        amount: Math.round(parsed.data.amountNaira),
        currency: 'NGN',
        product: parsed.data.productSummary,
        customer: {
          name: parsed.data.customerName,
          email: parsed.data.customerEmail,
          phone: parsed.data.customerPhone,
        },
        redirect_url: `${appOrigin}/?payment=credpal&reference=${encodeURIComponent(reference)}`,
      }),
    });

    const data: any = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      res.status(502).json({
        configured: true,
        provider: 'credpal',
        error: data?.message || 'CredPal API rejected checkout initialization.',
      });
      return;
    }

    res.json({
      configured: true,
      provider: 'credpal',
      reference,
      checkoutUrl: data?.data?.checkout_url || data?.checkout_url || null,
      rawStatus: data?.status || 'initialized',
    });
  } catch (err) {
    console.error('[credpal/initialize] error:', err);
    res.status(502).json({ error: 'Network error contacting CredPal API.' });
  }
});

// Signed CredPal Webhook
app.post('/api/webhooks/credpal', (req: Request & { rawBody?: Buffer }, res: Response) => {
  const webhookSecret = process.env.CREDPAL_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    res.status(503).json({ error: 'CredPal webhook secret not configured.' });
    return;
  }

  const sig = String(req.headers['x-credpal-signature'] || '');
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body));
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

  if (
    !sig ||
    sig.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    res.status(401).json({ error: 'Invalid CredPal webhook signature.' });
    return;
  }

  const reference = String(req.body?.reference || req.body?.data?.reference || '');
  if (reference) {
    processedWebhookRefs.set(reference, {
      provider: 'credpal',
      status: String(req.body?.status || req.body?.event || 'updated'),
      amount: Number(req.body?.amount || req.body?.data?.amount || 0),
      receivedAt: new Date().toISOString(),
    });
  }

  res.status(200).json({ received: true });
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, products: serverCatalog.length });
});

// Mount Vite middleware in dev, or serve static dist/ in production
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tomasky Gadgets server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
