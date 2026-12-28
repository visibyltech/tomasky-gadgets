import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithGoogle as supabaseGoogleSignIn, signOutUser, type User } from '../lib/supabase';
import { collection, doc, getDoc, getDocs, limit, serverTimestamp, setDoc } from '../lib/supabase-data';
import rawCatalog from '../data/catalog.json';
import storefrontMeta from '../data/storefront.json';
import { auth, db, handleFirestoreError, OperationType, testFirestoreConnection } from '../lib/supabase';
import { BOOTSTRAP_ADMIN_EMAIL, DEFAULT_STORE_SETTINGS } from '../lib/format';
import type {
  AppRoute,
  CartItem,
  CategorySlug,
  PaymentGatewayConfig,
  Product,
  StoreSettings,
  UserProfile,
} from '../types/store';

interface ToastItem {
  id: number;
  message: string;
  tone: 'dark' | 'orange' | 'error';
}

interface StoreContextValue {
  route: AppRoute;
  navigate: (next: AppRoute) => void;
  products: Product[];
  categories: { slug: CategorySlug; name: string; count: number }[];
  brands: { name: string; count: number }[];
  featuredProducts: Product[];
  newArrivalProducts: Product[];
  bestSellerProducts: Product[];
  ukUsedProducts: Product[];
  affordableProducts: Product[];
  settings: StoreSettings;
  refreshSettings: () => Promise<void>;
  refreshCatalogOverrides: () => Promise<void>;
  gatewayConfig: PaymentGatewayConfig;
  // Cart
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: Product, opts?: { variantId?: string; variantTitle?: string; sku?: string; unitPrice?: number; quantity?: number; openDrawer?: boolean }) => void;
  updateCartQty: (key: string, quantity: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  // Auth
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<User | null>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  // UI Feedback
  notify: (message: string, tone?: 'dark' | 'orange' | 'error') => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = 'tomasky_cart_v1';

function parseRouteFromHash(): AppRoute {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash || hash === '/') return { view: 'home' };
  const [pathPart, queryPart] = hash.split('?');
  const params = new URLSearchParams(queryPart || '');

  if (pathPart === '/shop') {
    return {
      view: 'shop',
      category: params.get('category') || undefined,
      brand: params.get('brand') || undefined,
      condition: params.get('condition') || undefined,
      search: params.get('search') || undefined,
      minPrice: params.get('minPrice') ? Number(params.get('minPrice')) : undefined,
      maxPrice: params.get('maxPrice') ? Number(params.get('maxPrice')) : undefined,
      sort: params.get('sort') || undefined,
    };
  }
  if (pathPart.startsWith('/product/')) {
    const slug = decodeURIComponent(pathPart.slice('/product/'.length));
    if (slug) return { view: 'product', slug };
  }
  if (pathPart === '/installments') {
    return { view: 'installments', productSlug: params.get('product') || undefined };
  }
  if (pathPart === '/checkout') return { view: 'checkout' };
  if (pathPart === '/account') {
    const tab = params.get('tab');
    return {
      view: 'account',
      tab: tab === 'installments' || tab === 'profile' ? tab : 'orders',
    };
  }
  if (pathPart === '/admin') {
    const tab = params.get('tab');
    const validTabs = ['overview', 'products', 'orders', 'installments', 'transactions', 'customers', 'messages', 'settings'] as const;
    return {
      view: 'admin',
      tab: validTabs.includes(tab as any) ? (tab as any) : 'overview',
    };
  }
  if (pathPart === '/support') return { view: 'support' };
  if (pathPart === '/swap') return { view: 'swap' };
  return { view: 'home' };
}

function serializeRouteToHash(route: AppRoute): string {
  switch (route.view) {
    case 'home':
      return '#/';
    case 'shop': {
      const p = new URLSearchParams();
      if (route.category) p.set('category', route.category);
      if (route.brand) p.set('brand', route.brand);
      if (route.condition) p.set('condition', route.condition);
      if (route.search) p.set('search', route.search);
      if (route.minPrice !== undefined) p.set('minPrice', String(route.minPrice));
      if (route.maxPrice !== undefined) p.set('maxPrice', String(route.maxPrice));
      if (route.sort) p.set('sort', route.sort);
      const q = p.toString();
      return q ? `#/shop?${q}` : '#/shop';
    }
    case 'product':
      return `#/product/${encodeURIComponent(route.slug)}`;
    case 'installments':
      return route.productSlug ? `#/installments?product=${encodeURIComponent(route.productSlug)}` : '#/installments';
    case 'checkout':
      return '#/checkout';
    case 'account':
      return route.tab ? `#/account?tab=${route.tab}` : '#/account';
    case 'admin':
      return route.tab ? `#/admin?tab=${route.tab}` : '#/admin';
    case 'support':
      return '#/support';
    case 'swap':
      return '#/swap';
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromHash());
  const [overrides, setOverrides] = useState<Record<string, Partial<Product>>>({});
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig>({
    paystackConfigured: false,
    paystackPublicKey: null,
    credpalConfigured: false,
    credpalMerchantId: null,
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as CartItem[];
    } catch {
      // ignore
    }
    return [];
  });
  const [isCartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const notify = useCallback((message: string, tone: 'dark' | 'orange' | 'error' = 'dark') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const hash = serializeRouteToHash(next);
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    setRoute(next);
    setSearchOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHashChange = () => setRoute(parseRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  // Boot Firestore connection probe + gateway config + public settings + catalog overrides
  const refreshSettings = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'settings', 'store'));
      if (snap.exists()) {
        setSettings({ ...DEFAULT_STORE_SETTINGS, ...(snap.data() as Partial<StoreSettings>) });
      }
    } catch {
      // Keep default verified contact settings from tomaskygadgets.com
    }
  }, []);

  const refreshCatalogOverrides = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, 'catalogOverrides'));
      const map: Record<string, Partial<Product>> = {};
      snap.forEach((d) => {
        map[d.id] = d.data() as Partial<Product>;
      });
      setOverrides(map);
    } catch {
      // Catalog falls back cleanly to migrated 629 items
    }
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    refreshSettings();
    refreshCatalogOverrides();
    fetch('/api/payments/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (cfg) setGatewayConfig(cfg as PaymentGatewayConfig);
      })
      .catch(() => {});
  }, [refreshSettings, refreshCatalogOverrides]);

  const loadUserProfileAndRole = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setProfile(null);
      setIsAdmin(false);
      return;
    }

    const emailMatch =
      currentUser.emailVerified &&
      currentUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    let adminFlag = emailMatch;
    if (!adminFlag && currentUser.emailVerified) {
      try {
        const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
        if (adminDoc.exists()) adminFlag = true;
      } catch {
        // non-admin
      }
    }
    setIsAdmin(adminFlag);

    if (!currentUser.emailVerified) {
      setProfile(null);
      return;
    }

    try {
      const userRef = doc(db, 'users', currentUser.uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        setProfile(userSnap.data() as UserProfile);
      } else {
        const initial: Record<string, any> = {
          uid: currentUser.uid,
          displayName: (currentUser.displayName || currentUser.email?.split('@')[0] || 'Customer').slice(0, 120),
          email: (currentUser.email || '').slice(0, 200),
          role: 'customer',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, initial);
        const reloaded = await getDoc(userRef);
        if (reloaded.exists()) setProfile(reloaded.data() as UserProfile);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `users/${currentUser.uid}`);
      } catch {
        // Logged structured error cleanly without breaking storefront browsing
      }
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      await loadUserProfileAndRole(u);
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserProfileAndRole]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    try {
      await supabaseGoogleSignIn();\n      const cred = { user: auth.currentUser };
      notify(`Welcome back, ${cred.user.displayName || cred.user.email}`, 'dark');
      return cred.user;
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        notify('Sign-in could not be completed. Please try again.', 'error');
      }
      return null;
    }
  }, [notify]);

  const logout = useCallback(async () => {
    await signOutUser();
    setProfile(null);
    setIsAdmin(false);
    notify('You have been signed out.', 'dark');
    if (route.view === 'admin' || route.view === 'account') {
      navigate({ view: 'home' });
    }
  }, [navigate, notify, route.view]);

  const refreshProfile = useCallback(async () => {
    await loadUserProfileAndRole(auth.currentUser);
  }, [loadUserProfileAndRole]);

  // Merge 629 migrated products + Firestore admin overrides / custom additions
  const products = useMemo<Product[]>(() => {
    const base = rawCatalog as Product[];
    const seen = new Set<string>();
    const merged: Product[] = [];

    for (const p of base) {
      seen.add(p.slug);
      const ov = overrides[p.slug];
      if (ov?.deleted) continue;
      if (ov) {
        merged.push({
          ...p,
          ...ov,
          categoryLabel: (ov.category || p.category).charAt(0).toUpperCase() + (ov.category || p.category).slice(1),
          conditionLabel:
            (ov.condition || p.condition) === 'uk_used'
              ? 'UK Used (tested & graded by Tomasky)'
              : 'Brand New (sealed)',
        });
      } else {
        merged.push(p);
      }
    }

    // Append custom products added by admin
    for (const [id, ov] of Object.entries(overrides)) {
      if (seen.has(id) || ov.deleted || !ov.name) continue;
      const cat = (ov.category || 'accessories') as CategorySlug;
      const cond = ov.condition || 'brand_new';
      merged.unshift({
        id,
        slug: ov.slug || id,
        name: ov.name,
        brand: ov.brand || 'Other',
        category: cat,
        categoryLabel: cat.charAt(0).toUpperCase() + cat.slice(1),
        condition: cond,
        conditionLabel: cond === 'uk_used' ? 'UK Used (tested & graded by Tomasky)' : 'Brand New (sealed)',
        price: Number(ov.price || 0),
        compareAtPrice: ov.compareAtPrice ?? null,
        hasMultipleVariants: false,
        image: ov.image || '',
        imageLarge: ov.image || '',
        inStock: ov.inStock ?? true,
        stock: Number(ov.stock ?? 1),
        isFeatured: Boolean(ov.isFeatured),
        isNewArrival: Boolean(ov.isNewArrival ?? true),
        isBestSeller: Boolean(ov.isBestSeller),
        sourceUrl: '',
        shortDescription: ov.shortDescription || `${ov.name} from Tomasky Gadgets, Victoria Island, Lagos.`,
      });
    }

    return merged;
  }, [overrides]);

  const categories = useMemo(() => {
    const counts = new Map<CategorySlug, number>();
    for (const p of products) counts.set(p.category, (counts.get(p.category) || 0) + 1);
    const order: CategorySlug[] = ['phones', 'laptops', 'accessories', 'power', 'audio', 'wearables'];
    return order.map((slug) => ({
      slug,
      name: slug.charAt(0).toUpperCase() + slug.slice(1),
      count: counts.get(slug) || 0,
    }));
  }, [products]);

  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) counts.set(p.brand, (counts.get(p.brand) || 0) + 1);
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [products]);

  const featuredProducts = useMemo(() => {
    const explicit = products.filter((p) => p.isFeatured);
    const extras = products.filter(
      (p) =>
        !p.isFeatured &&
        p.condition === 'brand_new' &&
        (p.brand === 'Apple' || p.brand === 'Samsung' || p.brand === 'Sony') &&
        p.price >= 150000,
    );
    return [...explicit, ...extras].slice(0, 14);
  }, [products]);

  const newArrivalProducts = useMemo(() => {
    const explicit = products.filter((p) => p.isNewArrival);
    const rest = products.filter((p) => !p.isNewArrival).slice(0, 14);
    return [...explicit, ...rest].slice(0, 14);
  }, [products]);

  const bestSellerProducts = useMemo(() => {
    const list = products.filter((p) => p.isBestSeller && p.price > 0);
    return (list.length >= 10 ? list : products).slice(0, 14);
  }, [products]);

  const ukUsedProducts = useMemo(
    () => products.filter((p) => p.condition === 'uk_used').slice(0, 16),
    [products],
  );

  const affordableProducts = useMemo(
    () =>
      products
        .filter((p) => p.price >= 5000 && p.price <= 65000)
        .sort((a, b) => a.price - b.price)
        .slice(0, 16),
    [products],
  );

  // Cart actions
  const addToCart = useCallback(
    (
      product: Product,
      opts?: { variantId?: string; variantTitle?: string; sku?: string; unitPrice?: number; quantity?: number; openDrawer?: boolean },
    ) => {
      const qty = Math.max(1, opts?.quantity || 1);
      const unitPrice = opts?.unitPrice ?? product.price;
      const key = `${product.slug}::${opts?.variantId || 'default'}`;

      setCart((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          return prev.map((i) => (i.key === key ? { ...i, quantity: Math.min(20, i.quantity + qty) } : i));
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            slug: product.slug,
            name: product.name,
            brand: product.brand,
            category: product.category,
            condition: product.condition,
            image: product.image,
            variantId: opts?.variantId,
            variantTitle: opts?.variantTitle,
            sku: opts?.sku,
            unitPrice,
            quantity: qty,
          },
        ];
      });
      notify(`Added ${product.name} to bag`, 'orange');
      if (opts?.openDrawer !== false) setCartOpen(true);
    },
    [notify],
  );

  const updateCartQty = useCallback((key: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setCart((prev) => prev.map((i) => (i.key === key ? { ...i, quantity: Math.min(20, quantity) } : i)));
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0), [cart]);

  // Unused import guard for limit on storefront meta
  void storefrontMeta;
  void limit;

  return (
    <StoreContext.Provider
      value={{
        route,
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
        refreshSettings,
        refreshCatalogOverrides,
        gatewayConfig,
        cart,
        cartCount,
        cartSubtotal,
        isCartOpen,
        setCartOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        user,
        profile,
        authReady,
        isAdmin,
        signInWithGoogle,
        logout,
        refreshProfile,
        notify,
        searchOpen,
        setSearchOpen,
      }}
    >
      {children}

      {/* Toast notifications */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-24 right-4 z-[90] flex flex-col items-end gap-2 sm:bottom-6 sm:right-24"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-lg px-4 py-2.5 text-sm font-medium shadow-xl transition-all ${
              t.tone === 'orange'
                ? 'bg-[#F25C05] text-white'
                : t.tone === 'error'
                  ? 'bg-red-700 text-white'
                  : 'bg-[#0A0A0A] text-white'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
