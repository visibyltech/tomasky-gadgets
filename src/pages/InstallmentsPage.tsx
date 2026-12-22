import React, { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, Info, Search, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  buildPlanNumber,
  calculateInstallmentPlan,
  formatNaira,
  INSTALLMENT_MIN_PRICE,
  INSTALLMENT_TERM_OPTIONS,
} from '../lib/format';
import type { InstallmentFrequency } from '../types/store';

interface InstallmentsPageProps {
  initialProductSlug?: string;
}

export const InstallmentsPage: React.FC<InstallmentsPageProps> = ({ initialProductSlug }) => {
  const { products, user, profile, signInWithGoogle, navigate, notify } = useStore();

  const eligibleProducts = useMemo(
    () => products.filter((p) => p.price >= INSTALLMENT_MIN_PRICE && p.inStock),
    [products],
  );

  const [selectedSlug, setSelectedSlug] = useState(
    initialProductSlug || eligibleProducts[0]?.slug || '',
  );
  const [productQuery, setProductQuery] = useState('');
  const [frequency, setFrequency] = useState<InstallmentFrequency>('monthly');
  const [installmentCount, setInstallmentCount] = useState(3);
  const [depositPercent, setDepositPercent] = useState(30);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [employment, setEmployment] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedPlanNumber, setSubmittedPlanNumber] = useState<string | null>(null);

  useEffect(() => {
    if (initialProductSlug) setSelectedSlug(initialProductSlug);
  }, [initialProductSlug]);

  useEffect(() => {
    setCustomerName(profile?.displayName || user?.displayName || '');
    setCustomerPhone(profile?.phone || '');
  }, [profile, user]);

  useEffect(() => {
    const valid = INSTALLMENT_TERM_OPTIONS[frequency];
    if (!valid.some((o) => o.count === installmentCount)) {
      setInstallmentCount(valid[Math.min(1, valid.length - 1)].count);
    }
  }, [frequency, installmentCount]);

  const selectedProduct = useMemo(
    () => eligibleProducts.find((p) => p.slug === selectedSlug) || eligibleProducts[0],
    [eligibleProducts, selectedSlug],
  );

  const filteredPicker = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return eligibleProducts.slice(0, 12);
    return eligibleProducts
      .filter((p) => p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q))
      .slice(0, 12);
  }, [eligibleProducts, productQuery]);

  const plan = useMemo(
    () =>
      calculateInstallmentPlan({
        productPrice: selectedProduct?.price || 0,
        depositPercent,
        frequency,
        installmentCount,
      }),
    [selectedProduct, depositPercent, frequency, installmentCount],
  );

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !plan.eligible) {
      notify('Please select an eligible gadget priced ₦5,000 or above.', 'error');
      return;
    }
    if (!termsAccepted) {
      notify('Please confirm you have reviewed the payment terms.', 'error');
      return;
    }

    let currentUser = user;
    if (!currentUser) {
      currentUser = await signInWithGoogle();
      if (!currentUser) return;
    }
    if (!customerName.trim() || customerPhone.trim().length < 7) {
      notify('Please enter your full name and phone number.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const planNumber = buildPlanNumber();
      const firstInstallmentDue = plan.schedulePreview[1]?.dueDate || plan.schedulePreview[0]?.dueDate || '';

      const planRef = await addDoc(collection(db, 'installments'), {
        planNumber,
        userId: currentUser.uid,
        customerName: customerName.trim().slice(0, 120),
        customerEmail: (currentUser.email || '').slice(0, 200),
        customerPhone: customerPhone.trim().slice(0, 40),
        employmentOrBusiness: employment.trim().slice(0, 160),
        productId: selectedProduct.slug,
        productName: selectedProduct.name.slice(0, 200),
        productImage: selectedProduct.image.slice(0, 500),
        productPrice: plan.productPrice,
        depositPercent: plan.depositPercent,
        depositAmount: plan.depositAmount,
        financedPrincipal: plan.financedPrincipal,
        feeRate: plan.feeRate,
        feeAmount: plan.feeAmount,
        totalRepayment: plan.totalRepayment,
        frequency: plan.frequency,
        installmentCount: plan.installmentCount,
        installmentAmount: plan.installmentAmount,
        amountPaid: 0,
        outstandingBalance: plan.totalRepayment,
        nextDueDate: firstInstallmentDue,
        status: 'pending_review',
        termsAccepted: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Write full repayment schedule rows to subcollection
      await Promise.all(
        plan.schedulePreview.map((row) =>
          setDoc(doc(db, 'installments', planRef.id, 'payments', `pay-${row.number}`), {
            planId: planRef.id,
            userId: currentUser!.uid,
            installmentNumber: row.number,
            label: row.label.slice(0, 80),
            dueDate: row.dueDate,
            amount: row.amount,
            status: row.number === 0 ? 'due' : 'upcoming',
            createdAt: serverTimestamp(),
          }),
        ),
      );

      setSubmittedPlanNumber(planNumber);
      notify(`Application ${planNumber} submitted for review.`, 'orange');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'installments');
      } catch {
        // logged cleanly
      }
      notify('Unable to submit installment application. Please sign in and retry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedPlanNumber) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="mt-5 text-3xl font-extrabold text-[#0A0A0A]">
          Installment Application Submitted
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          Reference:{' '}
          <span className="font-mono font-bold text-[#0A0A0A]">{submittedPlanNumber}</span>
        </p>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-neutral-600">
          Your Pay Small Small plan is now <strong>pending review</strong> by the Tomasky Gadgets admin team. No payment has been charged and approval is not automatic. Track your schedule and approval status in your account dashboard.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate({ view: 'account', tab: 'installments' })}
            className="h-11 rounded-lg bg-[#0A0A0A] px-6 text-sm font-semibold text-white transition hover:bg-[#F25C05]"
          >
            View My Installment Plans
          </button>
          <button
            type="button"
            onClick={() => setSubmittedPlanNumber(null)}
            className="h-11 rounded-lg border border-[#E6E6E3] px-6 text-sm font-semibold text-[#0A0A0A]"
          >
            Apply for Another Gadget
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white">
      <div className="border-b border-[#E6E6E3] bg-[#0A0A0A] text-white">
        <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F25C05]">
            Pay Small Small · Eligible from ₦5,000
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Flexible Daily, Weekly &amp; Monthly Installments
          </h1>
          <p className="mt-3 max-w-2xl text-base text-neutral-300">
            Review the exact product price, deposit, fees, due dates, and total repayment below before submitting your application for admin approval.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left: Product Selection & Application Form */}
          <form onSubmit={handleApply} className="space-y-8 lg:col-span-7">
            {/* Step 1: Select Eligible Product */}
            <div className="rounded-2xl border border-[#E6E6E3] p-6">
              <h2 className="text-lg font-bold text-[#0A0A0A]">1. Choose an Eligible Gadget</h2>
              <div className="relative mt-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="search"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search catalog (e.g. iPhone, MacBook, Samsung, JBL)..."
                  className="h-11 w-full rounded-lg border border-[#E6E6E3] bg-[#F7F7F5] pl-9 pr-3 text-sm outline-none focus:border-[#F25C05] focus:bg-white"
                />
              </div>

              <div className="mt-3 grid max-h-60 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredPicker.map((p) => (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() => setSelectedSlug(p.slug)}
                    className={`flex items-center gap-3 rounded-lg border p-2.5 text-left transition ${
                      selectedProduct?.slug === p.slug
                        ? 'border-[#F25C05] bg-[#FFF6F0]'
                        : 'border-[#E6E6E3] bg-white hover:border-[#0A0A0A]'
                    }`}
                  >
                    <img
                      src={p.image}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 shrink-0 rounded bg-[#F7F7F5] object-contain p-1"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#0A0A0A]">{p.name}</p>
                      <p className="font-mono text-xs text-neutral-600 tabular-nums">
                        {formatNaira(p.price)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Configure Plan */}
            <div className="rounded-2xl border border-[#E6E6E3] p-6">
              <h2 className="text-lg font-bold text-[#0A0A0A]">2. Configure Repayment Schedule</h2>

              <div className="mt-5">
                <p className="text-xs font-semibold text-[#0A0A0A]">Payment Frequency</p>
                <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg bg-[#F7F7F5] p-1">
                  {(['daily', 'weekly', 'monthly'] as InstallmentFrequency[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFrequency(f)}
                      className={`rounded-md py-2.5 text-sm font-semibold capitalize transition ${
                        frequency === f ? 'bg-[#0A0A0A] text-white' : 'text-neutral-600 hover:text-[#0A0A0A]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <p className="text-xs font-semibold text-[#0A0A0A]">Duration &amp; Service Fee</p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {INSTALLMENT_TERM_OPTIONS[frequency].map((opt) => (
                    <button
                      key={opt.count}
                      type="button"
                      onClick={() => setInstallmentCount(opt.count)}
                      className={`rounded-lg border p-3 text-left transition ${
                        installmentCount === opt.count
                          ? 'border-[#F25C05] bg-[#FFF6F0]'
                          : 'border-[#E6E6E3] hover:border-[#0A0A0A]'
                      }`}
                    >
                      <p className="text-xs font-bold text-[#0A0A0A]">{opt.label}</p>
                      <p className="mt-1 text-[11px] text-neutral-500">
                        {opt.feeRate}% service fee on balance
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#0A0A0A]">Initial Deposit Percentage</span>
                  <span className="font-mono text-[#F25C05] tabular-nums">
                    {depositPercent}% ({formatNaira(plan.depositAmount)})
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={70}
                  step={5}
                  value={depositPercent}
                  onChange={(e) => setDepositPercent(Number(e.target.value))}
                  className="mt-2 h-2 w-full cursor-pointer accent-[#F25C05]"
                />
                <div className="mt-1 flex justify-between font-mono text-[11px] text-neutral-400">
                  <span>20% min</span>
                  <span>50%</span>
                  <span>70% max</span>
                </div>
              </div>
            </div>

            {/* Step 3: Applicant Details */}
            <div className="rounded-2xl border border-[#E6E6E3] p-6">
              <h2 className="text-lg font-bold text-[#0A0A0A]">3. Applicant Details</h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-[#0A0A0A]">Full Name *</label>
                  <input
                    required
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Adebayo Ogunleye"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0A0A0A]">Phone / WhatsApp *</label>
                  <input
                    required
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="080..."
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#0A0A0A]">Employment or Business (Optional)</label>
                  <input
                    type="text"
                    value={employment}
                    onChange={(e) => setEmployment(e.target.value)}
                    placeholder="e.g. Product Designer / Business Owner in Lekki"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
              </div>

              <div className="mt-5 flex items-start gap-2.5 rounded-lg bg-[#F7F7F5] p-3.5 text-xs leading-relaxed text-neutral-600">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F25C05]" />
                <p>
                  <strong>Important Terms:</strong> Submitting this application does not automatically approve financing or trigger recurring card debits. Every plan is reviewed manually by Tomasky Gadgets before deposit payment is requested via Paystack or in-store verification.
                </p>
              </div>

              <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs text-neutral-700">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#F25C05]"
                />
                <span>
                  I have reviewed the product price, deposit, fees, repayment schedule, and total repayment shown above, and understand admin approval is required.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting || !termsAccepted}
                className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#F25C05] text-sm font-semibold text-white transition hover:bg-[#D94E00] disabled:bg-neutral-300"
              >
                <ShieldCheck className="h-4 w-4" />
                {submitting
                  ? 'Submitting Application…'
                  : user
                    ? 'Submit Application for Review'
                    : 'Sign In & Submit Application'}
              </button>
            </div>
          </form>

          {/* Right: Live Full Breakdown & Schedule Table */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 space-y-6">
              <div className="rounded-2xl border border-[#E6E6E3] bg-[#0A0A0A] p-6 text-white">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F25C05]">
                  Full Repayment Breakdown
                </p>
                {selectedProduct && (
                  <div className="mt-4 flex items-center gap-4 border-b border-neutral-800 pb-4">
                    <div className="h-16 w-16 shrink-0 rounded-lg bg-white p-1.5">
                      <img
                        src={selectedProduct.image}
                        alt={selectedProduct.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-bold">{selectedProduct.name}</p>
                      <p className="mt-0.5 text-xs text-neutral-400">
                        {selectedProduct.conditionLabel}
                      </p>
                    </div>
                  </div>
                )}

                <dl className="mt-5 space-y-2.5 text-sm tabular-nums">
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Product Price</dt>
                    <dd className="font-mono font-semibold">{formatNaira(plan.productPrice)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Deposit Due on Approval ({plan.depositPercent}%)</dt>
                    <dd className="font-mono font-semibold text-white">{formatNaira(plan.depositAmount)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Outstanding Principal</dt>
                    <dd className="font-mono">{formatNaira(plan.financedPrincipal)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Service Fee ({plan.feeRate}%)</dt>
                    <dd className="font-mono">{formatNaira(plan.feeAmount)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Repayment Frequency</dt>
                    <dd className="capitalize">{plan.frequency}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-neutral-400">Duration</dt>
                    <dd>{plan.installmentCount} payments</dd>
                  </div>
                  <div className="flex justify-between border-t border-neutral-800 pt-3">
                    <dt className="font-semibold">Installment Amount</dt>
                    <dd className="font-mono text-2xl font-extrabold text-[#F25C05]">
                      {formatNaira(plan.installmentAmount)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-xs text-neutral-400">
                    <dt>Total Repayment (incl. deposit &amp; fee)</dt>
                    <dd className="font-mono font-semibold text-white">{formatNaira(plan.totalRepayment)}</dd>
                  </div>
                </dl>
              </div>

              {/* Payment Schedule Preview */}
              <div className="rounded-2xl border border-[#E6E6E3] bg-white p-6">
                <h3 className="text-sm font-bold text-[#0A0A0A]">Indicative Payment Schedule</h3>
                <div className="mt-3 max-h-72 overflow-y-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="sticky top-0 bg-white text-neutral-500">
                      <tr className="border-b border-[#E6E6E3]">
                        <th className="py-2 font-medium">Payment</th>
                        <th className="py-2 font-medium">Target Date</th>
                        <th className="py-2 text-right font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E6E3]">
                      {plan.schedulePreview.map((row) => (
                        <tr key={row.number}>
                          <td className="py-2.5 font-medium text-[#0A0A0A]">{row.label}</td>
                          <td className="py-2.5 font-mono text-neutral-500">{row.dueDate}</td>
                          <td className="py-2.5 text-right font-mono font-semibold text-[#0A0A0A]">
                            {formatNaira(row.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
