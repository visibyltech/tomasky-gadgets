import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from '../lib/supabase-data';
import { Calendar, CreditCard, LogOut, Package, User as UserIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/supabase';
import { formatNaira } from '../lib/format';
import type { InstallmentPaymentRow, InstallmentPlanRecord, OrderRecord } from '../types/store';

interface AccountPageProps {
  initialTab?: 'orders' | 'installments' | 'profile';
}

export const AccountPage: React.FC<AccountPageProps> = ({ initialTab = 'orders' }) => {
  const { user, profile, authReady, signInWithGoogle, logout, refreshProfile, navigate, notify } = useStore();

  const [tab, setTab] = useState<'orders' | 'installments' | 'profile'>(initialTab);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [plans, setPlans] = useState<InstallmentPlanRecord[]>([]);
  const [planSchedules, setPlanSchedules] = useState<Record<string, InstallmentPaymentRow[]>>({});
  const [loadingData, setLoadingData] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Lagos');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setPhone(profile?.phone || '');
    setAddress(profile?.address || '');
    setCity(profile?.city || '');
    setStateName(profile?.state || 'Lagos');
  }, [profile, user]);

  useEffect(() => {
    if (!authReady || !user) return;
    setLoadingData(true);

    const loadAll = async () => {
      try {
        const ordersSnap = await getDocs(
          query(collection(db, 'orders'), where('userId', '==', user.uid), limit(50)),
        );
        const orderList: OrderRecord[] = [];
        ordersSnap.forEach((d) => orderList.push({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
        orderList.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setOrders(orderList);

        const plansSnap = await getDocs(
          query(collection(db, 'installments'), where('userId', '==', user.uid), limit(30)),
        );
        const planList: InstallmentPlanRecord[] = [];
        plansSnap.forEach((d) => planList.push({ id: d.id, ...(d.data() as Omit<InstallmentPlanRecord, 'id'>) }));
        planList.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setPlans(planList);

        const schedMap: Record<string, InstallmentPaymentRow[]> = {};
        for (const p of planList) {
          const paySnap = await getDocs(
            query(collection(db, 'installments', p.id, 'payments'), orderBy('installmentNumber', 'asc'), limit(60)),
          );
          const rows: InstallmentPaymentRow[] = [];
          paySnap.forEach((d) => rows.push({ id: d.id, ...(d.data() as Omit<InstallmentPaymentRow, 'id'>) }));
          schedMap[p.id] = rows;
        }
        setPlanSchedules(schedMap);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, 'orders/installments');
        } catch {
          // logged cleanly
        }
      } finally {
        setLoadingData(false);
      }
    };
    loadAll();
  }, [authReady, user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: displayName.trim().slice(0, 120),
        phone: phone.trim().slice(0, 40),
        address: address.trim().slice(0, 300),
        city: city.trim().slice(0, 100),
        state: stateName.trim().slice(0, 100),
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
      notify('Profile updated.', 'orange');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      } catch {
        // logged
      }
      notify('Could not save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePayInstallment = async (plan: InstallmentPlanRecord, row: InstallmentPaymentRow) => {
    if (!user) return;
    try {
      const resp = await fetch('/api/payments/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          amountNaira: row.amount,
          purpose: row.installmentNumber === 0 ? 'installment_deposit' : 'installment_repayment',
          planNumber: plan.planNumber,
        }),
      });
      const data = await resp.json();
      if (data.configured && data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
      } else {
        notify(
          data.message || 'Live Paystack keys are not configured yet. Contact Tomasky showroom to settle this payment.',
          'dark',
        );
      }
    } catch {
      notify('Unable to reach payment service.', 'error');
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="text-2xl font-bold text-[#0A0A0A]">Customer Account</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Sign in to track your orders, manage delivery details, and monitor Pay Small Small installment schedules.
        </p>
        <button
          type="button"
          onClick={() => signInWithGoogle()}
          className="mt-6 h-11 rounded-lg bg-[#0A0A0A] px-6 text-sm font-semibold text-white hover:bg-[#F25C05]"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#F7F7F5] py-10 sm:py-14">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-[#0A0A0A]">
              Welcome, {profile?.displayName || user.displayName || 'Customer'}
            </h1>
            <p className="mt-0.5 text-sm text-neutral-600">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E6E6E3] bg-white px-4 text-sm font-semibold text-[#0A0A0A] hover:border-[#0A0A0A]"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-8 flex gap-1 overflow-x-auto rounded-lg bg-white p-1 border border-[#E6E6E3] w-fit">
          {[
            { id: 'orders' as const, label: `Orders (${orders.length})`, icon: Package },
            { id: 'installments' as const, label: `Pay Small Small (${plans.length})`, icon: CreditCard },
            { id: 'profile' as const, label: 'Profile & Address', icon: UserIcon },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-4 py-2 text-sm font-semibold transition ${
                  tab === item.id ? 'bg-[#0A0A0A] text-white' : 'text-neutral-600 hover:text-[#0A0A0A]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="mt-8">
          {loadingData && <p className="text-sm text-neutral-500">Loading your records…</p>}

          {/* Orders Tab */}
          {tab === 'orders' && !loadingData && (
            orders.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E6E3] bg-white p-12 text-center">
                <p className="text-base font-bold text-[#0A0A0A]">No orders yet</p>
                <p className="mt-1 text-sm text-neutral-500">When you checkout, your orders and tracking status will appear here.</p>
                <button
                  type="button"
                  onClick={() => navigate({ view: 'shop' })}
                  className="mt-5 rounded-lg bg-[#0A0A0A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#F25C05]"
                >
                  Shop Gadgets
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((ord) => (
                  <div key={ord.id} className="rounded-2xl border border-[#E6E6E3] bg-white p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E6E3] pb-4">
                      <div>
                        <p className="font-mono text-sm font-bold text-[#0A0A0A]">{ord.orderNumber}</p>
                        <p className="mt-0.5 text-xs text-neutral-500">
                          {ord.itemsCount} item{ord.itemsCount === 1 ? '' : 's'} · {ord.paymentMethod.replace(/_/g, ' ')} ·{' '}
                          {ord.deliveryMethod === 'pickup' ? 'VI Showroom Pickup' : 'Delivery'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-lg font-extrabold text-[#0A0A0A] tabular-nums">
                          {formatNaira(ord.totalAmount)}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold capitalize text-[#F25C05]">
                          {ord.fulfillmentStatus} · Payment: {ord.paymentStatus.replace(/_/g, ' ')}
                        </p>
                      </div>
                    </div>

                    {/* Simple fulfillment progression bar */}
                    <div className="mt-4 grid grid-cols-5 gap-2 text-[11px] font-medium">
                      {['placed', 'confirmed', 'processing', 'shipped', 'delivered'].map((step, i) => {
                        const steps = ['placed', 'confirmed', 'processing', 'shipped', 'delivered'];
                        const activeIdx = steps.indexOf(ord.fulfillmentStatus);
                        const done = activeIdx >= i;
                        return (
                          <div key={step}>
                            <div className={`h-1.5 rounded-full ${done ? 'bg-[#F25C05]' : 'bg-[#E6E6E3]'}`} />
                            <p className={`mt-1 capitalize ${done ? 'text-[#0A0A0A]' : 'text-neutral-400'}`}>
                              {step}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-5 divide-y divide-[#E6E6E3]">
                      {ord.items.map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-4 py-2 text-sm">
                          <span className="truncate font-medium text-[#0A0A0A]">
                            {it.quantity}× {it.name}
                          </span>
                          <span className="shrink-0 font-mono tabular-nums text-neutral-700">
                            {formatNaira(it.unitPrice * it.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {/* Installments Tab */}
          {tab === 'installments' && !loadingData && (
            plans.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E6E3] bg-white p-12 text-center">
                <p className="text-base font-bold text-[#0A0A0A]">No Pay Small Small plans yet</p>
                <p className="mt-1 text-sm text-neutral-500">Spread payments daily, weekly, or monthly on gadgets from ₦5,000.</p>
                <button
                  type="button"
                  onClick={() => navigate({ view: 'installments' })}
                  className="mt-5 rounded-lg bg-[#F25C05] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Apply for Installments
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {plans.map((p) => {
                  const rows = planSchedules[p.id] || [];
                  return (
                    <div key={p.id} className="rounded-2xl border border-[#E6E6E3] bg-white p-6">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E6E3] pb-4">
                        <div className="flex items-center gap-4">
                          {p.productImage && (
                            <img
                              src={p.productImage}
                              alt={p.productName}
                              referrerPolicy="no-referrer"
                              className="h-14 w-14 rounded-lg bg-[#F7F7F5] object-contain p-1"
                            />
                          )}
                          <div>
                            <p className="font-mono text-xs text-neutral-500">{p.planNumber}</p>
                            <h3 className="text-base font-bold text-[#0A0A0A]">{p.productName}</h3>
                            <p className="text-xs font-semibold capitalize text-[#F25C05]">
                              Status: {p.status.replace(/_/g, ' ')} · {p.frequency}
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-5 text-right tabular-nums">
                          <div>
                            <p className="text-[11px] text-neutral-500">Paid</p>
                            <p className="font-mono text-sm font-bold text-emerald-700">{formatNaira(p.amountPaid)}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-neutral-500">Outstanding</p>
                            <p className="font-mono text-sm font-bold text-[#0A0A0A]">{formatNaira(p.outstandingBalance)}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-neutral-500">Total Plan</p>
                            <p className="font-mono text-sm font-bold text-[#0A0A0A]">{formatNaira(p.totalRepayment)}</p>
                          </div>
                        </div>
                      </div>

                      {rows.length > 0 && (
                        <div className="mt-4 overflow-x-auto">
                          <table className="w-full text-left text-xs tabular-nums">
                            <thead className="border-b border-[#E6E6E3] text-neutral-500">
                              <tr>
                                <th className="py-2 font-medium">Installment</th>
                                <th className="py-2 font-medium">Due Date</th>
                                <th className="py-2 font-medium">Amount</th>
                                <th className="py-2 font-medium">Status</th>
                                <th className="py-2 text-right font-medium">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E6E6E3]">
                              {rows.map((row) => (
                                <tr key={row.id}>
                                  <td className="py-2.5 font-medium text-[#0A0A0A]">{row.label}</td>
                                  <td className="py-2.5 font-mono text-neutral-500">
                                    <span className="inline-flex items-center gap-1">
                                      <Calendar className="h-3 w-3" />
                                      {row.dueDate}
                                    </span>
                                  </td>
                                  <td className="py-2.5 font-mono font-semibold text-[#0A0A0A]">{formatNaira(row.amount)}</td>
                                  <td className="py-2.5 capitalize text-neutral-700">{row.status}</td>
                                  <td className="py-2.5 text-right">
                                    {row.status !== 'paid' && (p.status === 'approved' || p.status === 'active') ? (
                                      <button
                                        type="button"
                                        onClick={() => handlePayInstallment(p, row)}
                                        className="rounded-md bg-[#0A0A0A] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#F25C05]"
                                      >
                                        Pay via Paystack
                                      </button>
                                    ) : row.status === 'paid' ? (
                                      <span className="text-emerald-700 font-semibold">Paid</span>
                                    ) : (
                                      <span className="text-neutral-400">Awaiting approval</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          )}

          {/* Profile Tab */}
          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="max-w-2xl rounded-2xl border border-[#E6E6E3] bg-white p-6">
              <h2 className="text-lg font-bold text-[#0A0A0A]">Saved Delivery Profile</h2>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-[#0A0A0A]">Full Name</label>
                  <input
                    required
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0A0A0A]">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#0A0A0A]">Street Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0A0A0A]">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0A0A0A]">State</label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="mt-6 h-11 rounded-lg bg-[#0A0A0A] px-6 text-sm font-semibold text-white hover:bg-[#F25C05]"
              >
                {savingProfile ? 'Saving…' : 'Save Changes'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
