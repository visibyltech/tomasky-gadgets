import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from '../lib/supabase-data';
import {
  CreditCard,
  LayoutDashboard,
  MessageSquare,
  Package,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Upload,
  Users,
  CheckCircle2,
  XCircle,
  Wallet,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/supabase';
import { formatNaira } from '../lib/format';
import type {
  CategorySlug,
  FulfillmentStatus,
  InstallmentPaymentRow,
  InstallmentPlanRecord,
  OrderRecord,
  PaymentStatus,
  Product,
  ProductCondition,
  SupportMessageRecord,
  TransactionRecord,
  UserProfile,
} from '../types/store';

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'installments'
  | 'transactions'
  | 'customers'
  | 'messages'
  | 'settings';

interface AdminPageProps {
  initialTab?: AdminTab;
}

export const AdminPage: React.FC<AdminPageProps> = ({ initialTab = 'overview' }) => {
  const {
    user,
    isAdmin,
    authReady,
    signInWithGoogle,
    products,
    refreshCatalogOverrides,
    settings,
    refreshSettings,
    gatewayConfig,
    notify,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [installments, setInstallments] = useState<InstallmentPlanRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [messages, setMessages] = useState<SupportMessageRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Product editor state
  const [productSearch, setProductSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editInStock, setEditInStock] = useState(true);
  const [editName, setEditName] = useState('');
  const [editBrand, setEditBrand] = useState('');
  const [editCategory, setEditCategory] = useState<CategorySlug>('phones');
  const [editCondition, setEditCondition] = useState<ProductCondition>('brand_new');
  const [editImage, setEditImage] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Bulk import state
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);

  // New discount form
  const [discountCode, setDiscountCode] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('5');
  const [discountMinOrder, setDiscountMinOrder] = useState('20000');

  // Store settings form
  const [sForm, setSForm] = useState(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Selected installment schedule
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null);
  const [expandedPayments, setExpandedPayments] = useState<InstallmentPaymentRow[]>([]);

  useEffect(() => {
    setSForm(settings);
  }, [settings]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadAdminData = async () => {
    if (!authReady || !isAdmin) return;
    setLoading(true);
    try {
      const [ordSnap, insSnap, txSnap, usrSnap, msgSnap] = await Promise.all([
        getDocs(query(collection(db, 'orders'), limit(100))),
        getDocs(query(collection(db, 'installments'), limit(100))),
        getDocs(query(collection(db, 'transactions'), limit(100))),
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'supportMessages'), limit(100))),
      ]);

      const ordList: OrderRecord[] = [];
      ordSnap.forEach((d) => ordList.push({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
      ordList.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setOrders(ordList);

      const insList: InstallmentPlanRecord[] = [];
      insSnap.forEach((d) => insList.push({ id: d.id, ...(d.data() as Omit<InstallmentPlanRecord, 'id'>) }));
      insList.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setInstallments(insList);

      const txList: TransactionRecord[] = [];
      txSnap.forEach((d) => txList.push({ id: d.id, ...(d.data() as Omit<TransactionRecord, 'id'>) }));
      txList.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setTransactions(txList);

      const usrList: UserProfile[] = [];
      usrSnap.forEach((d) => usrList.push(d.data() as UserProfile));
      setCustomers(usrList);

      const msgList: SupportMessageRecord[] = [];
      msgSnap.forEach((d) => msgList.push({ id: d.id, ...(d.data() as Omit<SupportMessageRecord, 'id'>) }));
      msgList.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setMessages(msgList);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'admin');
      } catch {
        // logged cleanly
      }
      notify('Unable to load all admin records.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [authReady, isAdmin]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = q
      ? products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q),
        )
      : products;
    return list.slice(0, 40);
  }, [products, productSearch]);

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setEditName(p.name);
    setEditBrand(p.brand);
    setEditCategory(p.category);
    setEditCondition(p.condition);
    setEditPrice(String(p.price));
    setEditStock(String(p.stock));
    setEditInStock(p.inStock);
    setEditImage(p.image);
  };

  const openNewProduct = () => {
    const slug = `custom-${Date.now()}`;
    setEditingProduct({
      id: slug,
      slug,
      name: '',
      brand: 'Apple',
      category: 'phones',
      categoryLabel: 'Phones',
      condition: 'brand_new',
      conditionLabel: 'Brand New (sealed)',
      price: 0,
      compareAtPrice: null,
      hasMultipleVariants: false,
      image: '',
      imageLarge: '',
      inStock: true,
      stock: 5,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      sourceUrl: '',
      shortDescription: '',
    });
    setEditName('');
    setEditBrand('Apple');
    setEditCategory('phones');
    setEditCondition('brand_new');
    setEditPrice('0');
    setEditStock('5');
    setEditInStock(true);
    setEditImage('');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editName.trim()) return;
    setSavingProduct(true);
    try {
      const safeId = editingProduct.slug.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 180);
      await setDoc(doc(db, 'catalogOverrides', safeId), {
        slug: safeId,
        name: editName.trim().slice(0, 240),
        brand: editBrand.trim().slice(0, 100) || 'Other',
        category: editCategory,
        condition: editCondition,
        price: Math.max(0, Number(editPrice) || 0),
        stock: Math.max(0, Math.round(Number(editStock) || 0)),
        inStock: editInStock,
        image: editImage.trim().slice(0, 600),
        isNew: editingProduct.isNewArrival,
        updatedAt: serverTimestamp(),
      });
      await refreshCatalogOverrides();
      setEditingProduct(null);
      notify('Product saved to catalog.', 'orange');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'catalogOverrides');
      } catch {
        // logged
      }
      notify('Could not save product override.', 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleBulkImport = async () => {
    if (!importText.trim()) return;
    setImporting(true);
    try {
      let rows: any[] = [];
      const trimmed = importText.trim();
      if (trimmed.startsWith('[')) {
        rows = JSON.parse(trimmed);
      } else {
        // Simple CSV parser: name,brand,category,condition,price,stock,image
        const lines = trimmed.split(/\r?\n/).filter(Boolean);
        for (let i = 0; i < lines.length; i++) {
          if (i === 0 && lines[i].toLowerCase().includes('name')) continue;
          const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
          if (cols.length < 5) continue;
          rows.push({
            name: cols[0],
            brand: cols[1] || 'Other',
            category: cols[2] || 'accessories',
            condition: cols[3]?.toLowerCase().includes('uk') ? 'uk_used' : 'brand_new',
            price: Number(cols[4]) || 0,
            stock: Number(cols[5]) || 5,
            image: cols[6] || '',
          });
        }
      }

      const validCats: CategorySlug[] = ['phones', 'laptops', 'accessories', 'power', 'audio', 'wearables'];
      let importedCount = 0;
      for (const r of rows.slice(0, 50)) {
        if (!r?.name) continue;
        const slug = String(r.slug || r.name)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 120);
        if (!slug) continue;
        const cat: CategorySlug = validCats.includes(r.category) ? r.category : 'accessories';
        await setDoc(doc(db, 'catalogOverrides', slug), {
          slug,
          name: String(r.name).slice(0, 240),
          brand: String(r.brand || 'Other').slice(0, 100),
          category: cat,
          condition: r.condition === 'uk_used' ? 'uk_used' : 'brand_new',
          price: Math.max(0, Number(r.price) || 0),
          stock: Math.max(0, Math.round(Number(r.stock ?? 5))),
          inStock: Number(r.stock ?? 5) > 0,
          image: String(r.image || '').slice(0, 600),
          updatedAt: serverTimestamp(),
        });
        importedCount++;
      }
      await refreshCatalogOverrides();
      setImportText('');
      notify(`Imported ${importedCount} catalog item(s).`, 'orange');
    } catch {
      notify('Invalid JSON or CSV format. Expected JSON array or CSV rows.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    fulfillmentStatus: FulfillmentStatus,
    paymentStatus: PaymentStatus,
  ) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        fulfillmentStatus,
        paymentStatus,
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, fulfillmentStatus, paymentStatus } : o)),
      );
      notify('Order updated.', 'orange');
    } catch {
      notify('Failed to update order status.', 'error');
    }
  };

  const handleUpdateInstallmentStatus = async (planId: string, status: InstallmentPlanRecord['status']) => {
    try {
      await updateDoc(doc(db, 'installments', planId), {
        status,
        updatedAt: serverTimestamp(),
      });
      setInstallments((prev) => prev.map((p) => (p.id === planId ? { ...p, status } : p)));
      notify(`Plan marked as ${status.replace(/_/g, ' ')}.`, 'orange');
    } catch {
      notify('Unable to update installment status.', 'error');
    }
  };

  const toggleExpandPlan = async (planId: string) => {
    if (expandedPlanId === planId) {
      setExpandedPlanId(null);
      return;
    }
    setExpandedPlanId(planId);
    try {
      const snap = await getDocs(
        query(collection(db, 'installments', planId, 'payments'), orderBy('installmentNumber', 'asc'), limit(60)),
      );
      const rows: InstallmentPaymentRow[] = [];
      snap.forEach((d) => rows.push({ id: d.id, ...(d.data() as Omit<InstallmentPaymentRow, 'id'>) }));
      setExpandedPayments(rows);
    } catch {
      setExpandedPayments([]);
    }
  };

  const handleMarkPaymentPaid = async (plan: InstallmentPlanRecord, row: InstallmentPaymentRow) => {
    try {
      const paidAt = new Date().toISOString().slice(0, 10);
      await updateDoc(doc(db, 'installments', plan.id, 'payments', row.id), {
        status: 'paid',
        paidAt,
        reference: row.reference || `ADMIN-REC-${Date.now()}`,
      });
      const newPaid = Math.min(plan.totalRepayment, plan.amountPaid + row.amount);
      const newBalance = Math.max(0, plan.totalRepayment - newPaid);
      const newStatus: InstallmentPlanRecord['status'] = newBalance <= 0 ? 'completed' : 'active';

      await updateDoc(doc(db, 'installments', plan.id), {
        amountPaid: newPaid,
        outstandingBalance: newBalance,
        status: newStatus,
        updatedAt: serverTimestamp(),
      });

      setExpandedPayments((prev) => prev.map((r) => (r.id === row.id ? { ...r, status: 'paid', paidAt } : r)));
      setInstallments((prev) =>
        prev.map((p) =>
          p.id === plan.id
            ? { ...p, amountPaid: newPaid, outstandingBalance: newBalance, status: newStatus }
            : p,
        ),
      );
      notify(`Recorded payment of ${formatNaira(row.amount)}.`, 'orange');
    } catch {
      notify('Could not record payment.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'settings', 'store'), {
        businessName: sForm.businessName.trim().slice(0, 120),
        tagline: sForm.tagline.trim().slice(0, 120),
        phoneDisplay: sForm.phoneDisplay.trim().slice(0, 40),
        whatsappNumber: sForm.whatsappNumber.replace(/\D/g, '').slice(0, 20),
        email: sForm.email.trim().slice(0, 200),
        address: sForm.address.trim().slice(0, 300),
        mapsUrl: sForm.mapsUrl.trim().slice(0, 500),
        hours: sForm.hours.trim().slice(0, 120),
        promoBannerText: sForm.promoBannerText.trim().slice(0, 240),
        heroTitle: sForm.heroTitle.trim().slice(0, 120),
        heroSubtitle: sForm.heroSubtitle.trim().slice(0, 280),
        updatedAt: serverTimestamp(),
      });
      await refreshSettings();
      notify('Store settings published live.', 'orange');
    } catch {
      notify('Failed to save store settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = discountCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 3) {
      notify('Discount code must be at least 3 characters.', 'error');
      return;
    }
    try {
      await setDoc(doc(db, 'discounts', code), {
        code,
        type: discountType,
        value: Math.max(1, Number(discountValue) || 0),
        minOrder: Math.max(0, Number(discountMinOrder) || 0),
        active: true,
        updatedAt: serverTimestamp(),
      });
      setDiscountCode('');
      notify(`Discount code ${code} created.`, 'orange');
    } catch {
      notify('Could not create discount code.', 'error');
    }
  };

  const handleResolveMessage = async (msgId: string) => {
    try {
      await updateDoc(doc(db, 'supportMessages', msgId), { status: 'resolved' });
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, status: 'resolved' } : m)));
      notify('Message marked resolved.', 'dark');
    } catch {
      notify('Failed to update message.', 'error');
    }
  };

  if (!authReady) {
    return <div className="py-24 text-center text-sm text-neutral-500">Checking admin access…</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="text-2xl font-bold text-[#0A0A0A]">Tomasky Admin Console</h1>
        <p className="mt-2 text-sm text-neutral-600">Sign in with your authorized administrator Google account.</p>
        <button
          type="button"
          onClick={() => signInWithGoogle()}
          className="mt-6 h-11 rounded-lg bg-[#0A0A0A] px-6 text-sm font-semibold text-white hover:bg-[#F25C05]"
        >
          Sign in as Admin
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="text-2xl font-bold text-[#0A0A0A]">Access Restricted</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Your account ({user.email}) does not have administrator permissions.
        </p>
      </div>
    );
  }

  const paidRevenue = orders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const outstandingInstallments = installments
    .filter((p) => p.status === 'active' || p.status === 'approved' || p.status === 'pending_review')
    .reduce((sum, p) => sum + (p.outstandingBalance || 0), 0);

  const navTabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'installments', label: 'Installments', icon: CreditCard },
    { id: 'transactions', label: 'Transactions', icon: Wallet },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F7F7F5]">
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F25C05]">
              Tomasky Operations
            </p>
            <h1 className="text-2xl font-extrabold text-[#0A0A0A] sm:text-3xl">Admin Dashboard</h1>
          </div>
          <button
            type="button"
            onClick={loadAdminData}
            className="h-9 rounded-lg border border-[#E6E6E3] bg-white px-4 text-xs font-semibold text-[#0A0A0A] hover:border-[#0A0A0A]"
          >
            {loading ? 'Refreshing…' : 'Refresh Data'}
          </button>
        </div>

        {/* Navigation Strip */}
        <div className="mb-8 flex gap-1 overflow-x-auto rounded-xl border border-[#E6E6E3] bg-white p-1.5">
          {navTabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  tab === t.id ? 'bg-[#0A0A0A] text-white' : 'text-neutral-600 hover:bg-[#F7F7F5] hover:text-[#0A0A0A]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                { label: 'Live Catalog Items', value: products.length.toLocaleString(), sub: `${products.filter((p) => p.condition === 'uk_used').length} UK Used` },
                { label: 'Total Orders', value: String(orders.length), sub: `Paid Revenue: ${formatNaira(paidRevenue)}` },
                { label: 'Installment Applications', value: String(installments.length), sub: `Balance Tracked: ${formatNaira(outstandingInstallments)}` },
                { label: 'Support Messages', value: String(messages.filter((m) => m.status === 'open').length), sub: 'Open inquiries' },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-2xl border border-[#E6E6E3] bg-white p-5">
                  <p className="text-xs font-medium text-neutral-500">{kpi.label}</p>
                  <p className="mt-2 font-mono text-2xl font-extrabold text-[#0A0A0A] tabular-nums">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500 tabular-nums">{kpi.sub}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-[#E6E6E3] bg-white p-6">
                <h2 className="text-base font-bold text-[#0A0A0A]">Paystack Integration Status</h2>
                <p className="mt-1 text-sm text-neutral-600">
                  {gatewayConfig.paystackConfigured
                    ? 'Connected — Server secret key detected and live initialization active.'
                    : 'Not yet live — Add PAYSTACK_SECRET_KEY (and optional PAYSTACK_PUBLIC_KEY) in server secrets to activate live card/transfer payments and webhooks.'}
                </p>
                <p className="mt-3 font-mono text-xs text-neutral-500">
                  Webhook endpoint: /api/webhooks/paystack
                </p>
              </div>
              <div className="rounded-2xl border border-[#E6E6E3] bg-white p-6">
                <h2 className="text-base font-bold text-[#0A0A0A]">CredPal BNPL Integration Status</h2>
                <p className="mt-1 text-sm text-neutral-600">
                  {gatewayConfig.credpalConfigured
                    ? 'Connected — Live CredPal merchant credentials detected.'
                    : 'Not yet live — Add CREDPAL_API_KEY, CREDPAL_SECRET_KEY, CREDPAL_MERCHANT_ID, and CREDPAL_WEBHOOK_SECRET in server secrets.'}
                </p>
                <p className="mt-3 font-mono text-xs text-neutral-500">
                  Webhook endpoint: /api/webhooks/credpal
                </p>
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS & CATALOG IMPORT */}
        {tab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="search"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder={`Search ${products.length} products…`}
                  className="h-10 w-full rounded-lg border border-[#E6E6E3] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#F25C05]"
                />
              </div>
              <button
                type="button"
                onClick={openNewProduct}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-4 text-xs font-semibold text-white hover:bg-[#F25C05]"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E6E6E3] bg-white">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="border-b border-[#E6E6E3] bg-[#F7F7F5] text-neutral-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Product</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Condition</th>
                    <th className="px-4 py-3 font-semibold">Price</th>
                    <th className="px-4 py-3 font-semibold">Stock</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E6E3]">
                  {filteredProducts.map((p) => (
                    <tr key={p.slug}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.image}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="h-10 w-10 rounded bg-[#F7F7F5] object-contain p-0.5"
                          />
                          <div>
                            <p className="max-w-xs truncate font-semibold text-[#0A0A0A]">{p.name}</p>
                            <p className="text-[11px] text-neutral-500">{p.brand}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 capitalize text-neutral-600">{p.category}</td>
                      <td className="px-4 py-3">{p.condition === 'uk_used' ? 'UK Used' : 'Brand New'}</td>
                      <td className="px-4 py-3 font-mono font-semibold text-[#0A0A0A]">{formatNaira(p.price)}</td>
                      <td className="px-4 py-3">{p.inStock ? p.stock : 'Out'}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditProduct(p)}
                          className="rounded border border-[#E6E6E3] px-3 py-1 font-semibold text-[#0A0A0A] hover:border-[#0A0A0A]"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bulk JSON / CSV Import */}
            <div className="rounded-2xl border border-[#E6E6E3] bg-white p-6">
              <div className="flex items-center gap-2">
                <Upload className="h-5 w-5 text-[#F25C05]" />
                <h2 className="text-base font-bold text-[#0A0A0A]">Bulk Catalog Import (JSON or CSV)</h2>
              </div>
              <p className="mt-1 text-xs text-neutral-600">
                Paste a JSON array or CSV lines formatted as: <code>name,brand,category,condition,price,stock,image</code> (up to 50 items per batch).
              </p>
              <textarea
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'name,brand,category,condition,price,stock,image\n"Sample Charger",UGREEN,accessories,brand_new,15000,10,https://...'}
                className="mt-3 w-full rounded-lg border border-[#E6E6E3] p-3 font-mono text-xs outline-none focus:border-[#F25C05]"
              />
              <button
                type="button"
                disabled={importing || !importText.trim()}
                onClick={handleBulkImport}
                className="mt-3 h-10 rounded-lg bg-[#0A0A0A] px-5 text-xs font-semibold text-white hover:bg-[#F25C05] disabled:opacity-40"
              >
                {importing ? 'Importing…' : 'Run Catalog Import'}
              </button>
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E6E3] bg-white p-12 text-center text-sm text-neutral-500">
                No customer orders recorded yet.
              </div>
            ) : (
              orders.map((ord) => (
                <div key={ord.id} className="rounded-2xl border border-[#E6E6E3] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-sm font-bold text-[#0A0A0A]">{ord.orderNumber}</p>
                      <p className="text-xs text-neutral-600">
                        {ord.customerName} · {ord.customerEmail} · {ord.customerPhone}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        {ord.deliveryMethod === 'pickup' ? 'VI Showroom Pickup' : `${ord.deliveryAddress} (${ord.deliveryZone})`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-lg font-extrabold text-[#0A0A0A] tabular-nums">
                        {formatNaira(ord.totalAmount)}
                      </p>
                      <p className="text-[11px] uppercase text-neutral-500">
                        {ord.paymentMethod.replace(/_/g, ' ')} {ord.paymentReference ? `· ${ord.paymentReference}` : ''}
                      </p>
                      {ord.paymentReceiptUrl && (
                        <a href={ord.paymentReceiptUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex text-xs font-semibold text-blue-700 underline">
                          View uploaded bank transfer receipt{ord.paymentReceiptName ? ` · ${ord.paymentReceiptName}` : ''}
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3 border-t border-[#E6E6E3] pt-4">
                    <select
                      aria-label="Fulfillment status"
                      value={ord.fulfillmentStatus}
                      onChange={(e) =>
                        handleUpdateOrderStatus(ord.id, e.target.value as FulfillmentStatus, ord.paymentStatus)
                      }
                      className="h-9 rounded-lg border border-[#E6E6E3] px-3 text-xs font-semibold"
                    >
                      {['placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => (
                        <option key={s} value={s}>Fulfillment: {s}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Payment status"
                      value={ord.paymentStatus}
                      onChange={(e) =>
                        handleUpdateOrderStatus(ord.id, ord.fulfillmentStatus, e.target.value as PaymentStatus)
                      }
                      className="h-9 rounded-lg border border-[#E6E6E3] px-3 text-xs font-semibold"
                    >
                      {['pending', 'awaiting_verification', 'paid', 'failed', 'refunded'].map((s) => (
                        <option key={s} value={s}>Payment: {s}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* INSTALLMENTS */}
        {tab === 'installments' && (
          <div className="space-y-4">
            {installments.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E6E3] bg-white p-12 text-center text-sm text-neutral-500">
                No Pay Small Small applications yet.
              </div>
            ) : (
              installments.map((plan) => (
                <div key={plan.id} className="rounded-2xl border border-[#E6E6E3] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-xs text-neutral-500">{plan.planNumber}</p>
                      <h3 className="text-base font-bold text-[#0A0A0A]">{plan.productName}</h3>
                      <p className="text-xs text-neutral-600">
                        {plan.customerName} · {plan.customerPhone} · {plan.frequency} ({plan.installmentCount} payments)
                      </p>
                      <p className="mt-1 text-xs font-semibold capitalize text-[#F25C05]">
                        Status: {plan.status.replace(/_/g, ' ')}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-mono text-sm font-bold text-[#0A0A0A]">
                        Balance: {formatNaira(plan.outstandingBalance)}
                      </p>
                      <p className="text-xs text-neutral-500">
                        Paid: {formatNaira(plan.amountPaid)} of {formatNaira(plan.totalRepayment)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E6E6E3] pt-4">
                    <button
                      type="button"
                      onClick={() => handleUpdateInstallmentStatus(plan.id, 'approved')}
                      className="inline-flex h-8 items-center gap-1 rounded bg-emerald-700 px-3 text-xs font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateInstallmentStatus(plan.id, 'rejected')}
                      className="inline-flex h-8 items-center gap-1 rounded bg-red-700 px-3 text-xs font-semibold text-white"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleExpandPlan(plan.id)}
                      className="h-8 rounded border border-[#E6E6E3] px-3 text-xs font-semibold text-[#0A0A0A] hover:border-[#0A0A0A]"
                    >
                      {expandedPlanId === plan.id ? 'Hide Schedule' : 'Manage Repayment Schedule'}
                    </button>
                  </div>

                  {expandedPlanId === plan.id && (
                    <div className="mt-4 overflow-x-auto border-t border-[#E6E6E3] pt-3">
                      <table className="w-full text-left text-xs tabular-nums">
                        <thead className="text-neutral-500">
                          <tr>
                            <th className="py-2">Payment</th>
                            <th className="py-2">Due Date</th>
                            <th className="py-2">Amount</th>
                            <th className="py-2">Status</th>
                            <th className="py-2 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E6E6E3]">
                          {expandedPayments.map((row) => (
                            <tr key={row.id}>
                              <td className="py-2 font-medium">{row.label}</td>
                              <td className="py-2 font-mono">{row.dueDate}</td>
                              <td className="py-2 font-mono font-semibold">{formatNaira(row.amount)}</td>
                              <td className="py-2 capitalize">{row.status}</td>
                              <td className="py-2 text-right">
                                {row.status !== 'paid' ? (
                                  <button
                                    type="button"
                                    onClick={() => handleMarkPaymentPaid(plan, row)}
                                    className="rounded bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#F25C05]"
                                  >
                                    Mark Paid
                                  </button>
                                ) : (
                                  <span className="font-semibold text-emerald-700">Paid {row.paidAt || ''}</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* TRANSACTIONS */}
        {tab === 'transactions' && (
          <div className="overflow-x-auto rounded-2xl border border-[#E6E6E3] bg-white">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="border-b border-[#E6E6E3] bg-[#F7F7F5] text-neutral-600">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Purpose</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E6E3]">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-neutral-500">
                      No Paystack or CredPal transactions logged yet.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-4 py-3 font-mono font-semibold">{tx.reference}</td>
                      <td className="px-4 py-3 uppercase">{tx.provider}</td>
                      <td className="px-4 py-3 capitalize">{tx.purpose.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3 font-mono font-semibold">{formatNaira(tx.amount)}</td>
                      <td className="px-4 py-3 capitalize">{tx.status.replace(/_/g, ' ')}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* CUSTOMERS */}
        {tab === 'customers' && (
          <div className="overflow-x-auto rounded-2xl border border-[#E6E6E3] bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6E6E3] bg-[#F7F7F5] text-neutral-600">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E6E3]">
                {customers.map((c) => (
                  <tr key={c.uid}>
                    <td className="px-4 py-3 font-semibold text-[#0A0A0A]">{c.displayName}</td>
                    <td className="px-4 py-3">{c.email}</td>
                    <td className="px-4 py-3 font-mono">{c.phone || '—'}</td>
                    <td className="px-4 py-3">{[c.city, c.state].filter(Boolean).join(', ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* MESSAGES */}
        {tab === 'messages' && (
          <div className="space-y-3">
            {messages.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E6E3] bg-white p-12 text-center text-sm text-neutral-500">
                No support messages yet.
              </div>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="rounded-2xl border border-[#E6E6E3] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-[#0A0A0A]">{m.subject}</p>
                      <p className="text-xs text-neutral-500">
                        {m.name} · {m.email} {m.phone ? `· ${m.phone}` : ''}
                      </p>
                    </div>
                    {m.status === 'open' ? (
                      <button
                        type="button"
                        onClick={() => handleResolveMessage(m.id)}
                        className="rounded border border-[#0A0A0A] px-3 py-1 text-xs font-semibold"
                      >
                        Mark Resolved
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-700">Resolved</span>
                    )}
                  </div>
                  <p className="mt-3 text-sm text-neutral-700">{m.message}</p>
                </div>
              ))
            )}
          </div>
        )}

        {/* SETTINGS & BANNERS */}
        {tab === 'settings' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form onSubmit={handleSaveSettings} className="rounded-2xl border border-[#E6E6E3] bg-white p-6 lg:col-span-8">
              <h2 className="text-lg font-bold text-[#0A0A0A]">Contact Info, Banners &amp; Hero Copy</h2>
              <p className="mt-1 text-xs text-neutral-500">Changes update the live storefront immediately without editing source code.</p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold">Business Name</label>
                  <input
                    required
                    value={sForm.businessName}
                    onChange={(e) => setSForm({ ...sForm, businessName: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Tagline</label>
                  <input
                    value={sForm.tagline}
                    onChange={(e) => setSForm({ ...sForm, tagline: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Phone Display</label>
                  <input
                    required
                    value={sForm.phoneDisplay}
                    onChange={(e) => setSForm({ ...sForm, phoneDisplay: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">WhatsApp Number (international digits)</label>
                  <input
                    required
                    value={sForm.whatsappNumber}
                    onChange={(e) => setSForm({ ...sForm, whatsappNumber: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Support Email</label>
                  <input
                    required
                    type="email"
                    value={sForm.email}
                    onChange={(e) => setSForm({ ...sForm, email: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Opening Hours</label>
                  <input
                    value={sForm.hours}
                    onChange={(e) => setSForm({ ...sForm, hours: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold">Showroom Address</label>
                  <input
                    required
                    value={sForm.address}
                    onChange={(e) => setSForm({ ...sForm, address: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold">Google Maps Directions URL</label>
                  <input
                    value={sForm.mapsUrl}
                    onChange={(e) => setSForm({ ...sForm, mapsUrl: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold">Top Promotional Banner Text</label>
                  <input
                    value={sForm.promoBannerText}
                    onChange={(e) => setSForm({ ...sForm, promoBannerText: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold">Hero Headline</label>
                  <input
                    value={sForm.heroTitle}
                    onChange={(e) => setSForm({ ...sForm, heroTitle: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold">Hero Subtitle</label>
                  <textarea
                    rows={2}
                    value={sForm.heroSubtitle}
                    onChange={(e) => setSForm({ ...sForm, heroSubtitle: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#E6E6E3] p-3 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="mt-5 h-11 rounded-lg bg-[#F25C05] px-6 text-sm font-semibold text-white hover:bg-[#D94E00]"
              >
                {savingSettings ? 'Saving…' : 'Save Live Settings'}
              </button>
            </form>

            <form onSubmit={handleCreateDiscount} className="h-fit rounded-2xl border border-[#E6E6E3] bg-white p-6 lg:col-span-4">
              <h2 className="text-base font-bold text-[#0A0A0A]">Create Discount Code</h2>
              <div className="mt-4 space-y-3">
                <div>
                  <label className="text-xs font-semibold">Code</label>
                  <input
                    required
                    value={discountCode}
                    onChange={(e) => setDiscountCode(e.target.value)}
                    placeholder="TOMASKY5"
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 font-mono text-sm uppercase"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold">Type</label>
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed')}
                      className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-2 text-sm"
                    >
                      <option value="percent">Percent (%)</option>
                      <option value="fixed">Fixed (₦)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Value</label>
                    <input
                      type="number"
                      min={1}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold">Minimum Order (₦)</label>
                  <input
                    type="number"
                    min={0}
                    value={discountMinOrder}
                    onChange={(e) => setDiscountMinOrder(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 w-full rounded-lg bg-[#0A0A0A] text-xs font-semibold text-white hover:bg-[#F25C05]"
                >
                  Save Promo Code
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-[#0A0A0A]">
              {editingProduct.name ? 'Edit Product' : 'Add New Product'}
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-semibold">Product Name</label>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold">Brand</label>
                  <input
                    required
                    value={editBrand}
                    onChange={(e) => setEditBrand(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Category</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as CategorySlug)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-2 text-sm"
                  >
                    {['phones', 'laptops', 'accessories', 'power', 'audio', 'wearables'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold">Condition</label>
                  <select
                    value={editCondition}
                    onChange={(e) => setEditCondition(e.target.value as ProductCondition)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-2 text-sm"
                  >
                    <option value="brand_new">Brand New</option>
                    <option value="uk_used">UK Used</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold">Price (₦)</label>
                  <input
                    type="number"
                    min={0}
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Stock Qty</label>
                  <input
                    type="number"
                    min={0}
                    value={editStock}
                    onChange={(e) => setEditStock(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 font-mono text-sm"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={editInStock}
                      onChange={(e) => setEditInStock(e.target.checked)}
                      className="h-4 w-4 accent-[#F25C05]"
                    />
                    In Stock
                  </label>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold">Image URL</label>
                <input
                  value={editImage}
                  onChange={(e) => setEditImage(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E6E6E3] px-3 text-xs"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="h-10 rounded-lg border border-[#E6E6E3] px-4 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="h-10 rounded-lg bg-[#0A0A0A] px-5 text-xs font-semibold text-white hover:bg-[#F25C05]"
              >
                {savingProduct ? 'Saving…' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
