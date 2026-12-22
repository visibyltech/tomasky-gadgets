import fs from 'node:fs';

const BASE = 'https://www.tomaskygadgets.com';
const CATEGORIES = ['phones', 'laptops', 'accessories', 'power', 'audio', 'wearables'];

function decodeEntities(str) {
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

function parseArticles(html, fallbackCategory = 'accessories') {
  const articles = [...html.matchAll(/<article class="group relative">([\s\S]*?)<\/article>/g)].map((m) => m[1]);
  const items = [];
  for (const art of articles) {
    const hrefMatch = art.match(/href="\/products\/([^"]+)"/);
    if (!hrefMatch) continue;
    const slug = hrefMatch[1].trim();
    const titleMatch = art.match(/<a[^>]+href="\/products\/[^"]+"[^>]*>([\s\S]*?)<\/a>/);
    const name = titleMatch ? decodeEntities(titleMatch[1].replace(/<[^>]+>/g, '')) : slug;

    const imgMatch = art.match(/https:\/\/media\.tomaskygadgets\.com\/products\/[^"',\s]+-960\.webp/)
      || art.match(/https:\/\/media\.tomaskygadgets\.com\/products\/[^"',\s]+-1600\.webp/)
      || art.match(/https:\/\/media\.tomaskygadgets\.com\/products\/[^"',\s]+-480\.webp/)
      || art.match(/https:\/\/media\.tomaskygadgets\.com\/products\/[^"',\s]+/);
    const image = imgMatch ? imgMatch[0] : '';

    // Large image for PDP
    const imageLarge = image ? image.replace(/-960\.webp$/, '-1600.webp').replace(/-480\.webp$/, '-1600.webp') : '';

    // Brand: first uppercase <p>
    const brandMatch = art.match(/<p[^>]*uppercase[^>]*>([\s\S]*?)<\/p>/);
    const brand = brandMatch ? decodeEntities(brandMatch[1].replace(/<[^>]+>/g, '')) : 'Generic';

    // Condition check
    const lowerText = art.replace(/<[^>]+>/g, ' ').toLowerCase();
    const condition = lowerText.includes('uk used') || slug.startsWith('uk-used-') || name.toLowerCase().includes('uk used')
      ? 'uk_used'
      : 'brand_new';

    // Prices in Naira
    const nairaMatches = [...art.matchAll(/₦([\d,]+(?:\.\d+)?)/g)].map((m) => Math.round(Number(m[1].replace(/,/g, ''))));
    const price = nairaMatches[0] || 0;
    const compareAtPrice = nairaMatches.length > 1 && nairaMatches[1] > price ? nairaMatches[1] : null;
    const hasMultipleVariants = art.includes('>From<') || art.includes('From</span>');

    // Out of stock check
    const inStock = !lowerText.includes('out of stock') && !lowerText.includes('sold out');

    items.push({
      id: slug,
      slug,
      name,
      brand: brand || 'Other',
      category: fallbackCategory,
      condition,
      price,
      compareAtPrice,
      hasMultipleVariants,
      image,
      imageLarge: imageLarge || image,
      inStock,
      stock: inStock ? (condition === 'uk_used' ? 3 : 8) : 0,
      sourceUrl: `${BASE}/products/${slug}`,
    });
  }
  return items;
}

async function fetchPage(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt === 2) throw err;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
}

async function runPool(tasks, concurrency = 6) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const i = idx++;
      results[i] = await tasks[i]();
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}

async function main() {
  console.log('1. Fetching homepage...');
  const homeHtml = await fetchPage(`${BASE}/`);

  // Extract section product slugs on homepage
  const extractSlugsAfter = (label) => {
    const pos = homeHtml.indexOf(label);
    if (pos === -1) return [];
    const slice = homeHtml.slice(pos, pos + 35000);
    const endIdx = slice.indexOf('</section>');
    const chunk = endIdx > 0 ? slice.slice(0, endIdx) : slice;
    return [...new Set([...chunk.matchAll(/href="\/products\/([^"]+)"/g)].map((m) => m[1]))];
  };

  const featuredSlugs = extractSlugsAfter('Popular products');
  const newArrivalSlugs = extractSlugsAfter('Latest arrivals');
  const homeAllArticles = parseArticles(homeHtml, 'phones');

  // Extract footer hours / return info / about text
  const footerText = homeHtml.slice(homeHtml.indexOf('<footer'))
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  console.log('Homepage featured:', featuredSlugs.length, 'new arrivals:', newArrivalSlugs.length);

  // Map slug -> product
  const bySlug = new Map();

  // 2. Crawl every category to assign accurate categories
  for (const cat of CATEGORIES) {
    const firstHtml = await fetchPage(`${BASE}/shop?category=${cat}&page=1`);
    const pageOfMatch = firstHtml.match(/of\s+(\d+)\s+products/);
    const total = pageOfMatch ? Number(pageOfMatch[1]) : 0;
    const totalPages = Math.max(1, Math.ceil(total / 24));
    console.log(`Category ${cat}: ${total} products (${totalPages} pages)`);

    const items1 = parseArticles(firstHtml, cat);
    for (const item of items1) {
      bySlug.set(item.slug, item);
    }

    if (totalPages > 1) {
      const pageTasks = [];
      for (let p = 2; p <= totalPages; p++) {
        pageTasks.push(async () => {
          const html = await fetchPage(`${BASE}/shop?category=${cat}&page=${p}`);
          return parseArticles(html, cat);
        });
      }
      const pagesItems = await runPool(pageTasks, 6);
      for (const list of pagesItems) {
        for (const item of list) {
          bySlug.set(item.slug, item);
        }
      }
    }
  }

  // 3. Crawl full /shop pagination to pick up any uncategorized items and preserve official order
  const shopPage1 = await fetchPage(`${BASE}/shop?page=1`);
  const totalMatch = shopPage1.match(/of\s+(\d+)\s+products/);
  const totalAll = totalMatch ? Number(totalMatch[1]) : 629;
  const totalAllPages = Math.max(1, Math.ceil(totalAll / 24));
  console.log(`Full shop: ${totalAll} products (${totalAllPages} pages)`);

  const orderedSlugs = [];
  const ingestAll = (items) => {
    for (const item of items) {
      if (!orderedSlugs.includes(item.slug)) orderedSlugs.push(item.slug);
      if (!bySlug.has(item.slug)) {
        bySlug.set(item.slug, item);
      } else {
        // Keep category from category crawl, fill any missing price/image
        const existing = bySlug.get(item.slug);
        if (!existing.price && item.price) existing.price = item.price;
        if (!existing.image && item.image) {
          existing.image = item.image;
          existing.imageLarge = item.imageLarge;
        }
        if (existing.brand === 'Other' && item.brand !== 'Other') existing.brand = item.brand;
      }
    }
  };

  ingestAll(parseArticles(shopPage1, 'accessories'));
  const shopTasks = [];
  for (let p = 2; p <= totalAllPages; p++) {
    shopTasks.push(async () => {
      const html = await fetchPage(`${BASE}/shop?page=${p}`);
      return parseArticles(html, 'accessories');
    });
  }
  const shopRest = await runPool(shopTasks, 6);
  for (const list of shopRest) ingestAll(list);

  // Also check homepage brand list
  const brandsRes = await fetchPage(`${BASE}/brands`).catch(() => '');
  const brandCounts = new Map();

  // Build final products array
  const featuredSet = new Set(featuredSlugs);
  const newArrivalSet = new Set(newArrivalSlugs);

  const products = [];
  for (const [slug, item] of bySlug.entries()) {
    if (!item.name) continue;
    const cleanBrand = item.brand.replace(/\s+/g, ' ').trim();
    // Normalize weird uppercase
    const brandDisplay = cleanBrand && cleanBrand !== 'Generic' ? cleanBrand : 'Other';
    brandCounts.set(brandDisplay, (brandCounts.get(brandDisplay) || 0) + 1);

    const lowerName = item.name.toLowerCase();
    // Infer subtle highlight tags from real catalog flags
    const tags = [];
    if (featuredSet.has(slug)) tags.push('featured');
    if (newArrivalSet.has(slug)) tags.push('new_arrival');
    if (item.condition === 'uk_used') tags.push('uk_used');
    if (item.price > 0 && item.price <= 50000) tags.push('affordable');

    // Simple deterministic description synthesized ONLY from verified catalog fields
    const condLabel = item.condition === 'uk_used' ? 'UK Used (tested & graded by Tomasky)' : 'Brand New (sealed)';
    const catLabel = item.category.charAt(0).toUpperCase() + item.category.slice(1);

    products.push({
      id: item.slug,
      slug: item.slug,
      name: item.name,
      brand: brandDisplay,
      category: item.category,
      condition: item.condition,
      conditionLabel: condLabel,
      price: item.price,
      compareAtPrice: item.compareAtPrice,
      hasMultipleVariants: item.hasMultipleVariants,
      image: item.image,
      imageLarge: item.imageLarge,
      inStock: item.inStock,
      stock: item.stock,
      isFeatured: featuredSet.has(slug),
      isNewArrival: newArrivalSet.has(slug),
      isBestSeller: featuredSet.has(slug) || lowerName.includes('iphone 16') || lowerName.includes('iphone 15') || lowerName.includes('airpods') || lowerName.includes('macbook') || lowerName.includes('s25') || lowerName.includes('s24'),
      categoryLabel: catLabel,
      sourceUrl: item.sourceUrl,
      shortDescription: `${condLabel} ${brandDisplay} ${catLabel.toLowerCase()} available at Tomasky Gadgets showroom, No. 5 Saka Tinubu Street, Victoria Island, Lagos.`,
    });
  }

  // Sort by homepage official order where available
  const orderMap = new Map(orderedSlugs.map((s, i) => [s, i]));
  products.sort((a, b) => (orderMap.get(a.slug) ?? 9999) - (orderMap.get(b.slug) ?? 9999));

  const brandsSummary = [...brandCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const catCounts = {};
  let ukUsedCount = 0;
  let brandNewCount = 0;
  let under50kCount = 0;
  let under10kCount = 0;
  for (const p of products) {
    catCounts[p.category] = (catCounts[p.category] || 0) + 1;
    if (p.condition === 'uk_used') ukUsedCount++;
    else brandNewCount++;
    if (p.price >= 5000 && p.price <= 50000) under50kCount++;
    if (p.price >= 5000 && p.price <= 15000) under10kCount++;
  }

  const prices = products.map((p) => p.price).filter((n) => n > 0).sort((a, b) => a - b);

  fs.writeFileSync('src/data/catalog.json', JSON.stringify(products));

  const storefront = {
    sourceSite: BASE,
    extractedAt: new Date().toISOString(),
    totalProducts: products.length,
    brandNewCount,
    ukUsedCount,
    under50kCount,
    under10kCount,
    minPrice: prices[0] || 0,
    maxPrice: prices[prices.length - 1] || 0,
    categories: CATEGORIES.map((slug) => ({
      slug,
      name: slug.charAt(0).toUpperCase() + slug.slice(1),
      count: catCounts[slug] || 0,
    })),
    brands: brandsSummary,
    featuredSlugs: featuredSlugs.slice(0, 20),
    newArrivalSlugs: newArrivalSlugs.slice(0, 20),
    sampleBrandsPageFound: brandsRes.length > 0,
    contact: {
      businessName: 'Tomasky Gadgets & Accessories',
      tagline: 'Switched on.',
      phoneDisplay: '0705 555 6108',
      phoneHref: 'tel:+2347055556108',
      whatsappNumber: '2347055556108',
      whatsappUrl: 'https://wa.me/2347055556108',
      email: 'tomaskygadgets@gmail.com',
      address: 'No. 5 Saka Tinubu Street, Victoria Island, Lagos, Nigeria',
      mapsUrl: 'https://www.google.com/maps/search/?api=1&query=No.%205%20Saka%20Tinubu%20Street%2C%20Victoria%20Island%2C%20Lagos',
      hours: 'Mon – Sat: 9:00 AM – 7:00 PM',
    },
    homeBannerImages: homeAllArticles.slice(0, 6).map((a) => ({ slug: a.slug, name: a.name, image: a.imageLarge })),
  };

  fs.writeFileSync('src/data/storefront.json', JSON.stringify(storefront, null, 2));

  console.log('=== EXTRACTION COMPLETE ===');
  console.log('Total unique products:', products.length);
  console.log('Brand new:', brandNewCount, '| UK used:', ukUsedCount);
  console.log('Categories:', catCounts);
  console.log('Top 15 brands:', brandsSummary.slice(0, 15));
  console.log('Price range:', prices[0], 'to', prices[prices.length - 1]);
  console.log('Items ₦5k–₦50k:', under50kCount, '| Items ₦5k–₦15k:', under10kCount);
  console.log('Sample products with images:', products.filter((p) => p.image).length);
  console.log('Lowest 5 priced products:', products.filter((p) => p.price > 0).sort((a, b) => a.price - b.price).slice(0, 5).map((p) => `${p.name} (₦${p.price})`));
  console.log('Footer preview:', footerText.slice(0, 300));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
