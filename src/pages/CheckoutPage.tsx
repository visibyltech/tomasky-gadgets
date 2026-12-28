import React, { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, doc, getDoc, serverTimestamp, updateDoc } from '../lib/supabase-data';
import { getDownloadURL, ref, uploadBytes } from '../lib/supabase-storage';
import { AlertCircle, CheckCircle2, CreditCard, MessageCircle, ShieldCheck, Store, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, storage, handleFirestoreError, OperationType } from '../lib/supabase';
import {
  buildOrderNumber,
  buildWhatsAppLink,
  formatNaira,
  INSTALLMENT_MIN_PRICE,
  SHIPPING_ZONES,
} from '../lib/format';
import type { DiscountCodeRecord, PaymentMethod } from '../types/store';

export const CheckoutPage: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    clearCart,
    navigate,
    user,
    profile,
    signInWithGoogle,
    gatewayConfig,
    settings,
    notify,
  } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'delivery' | 'pickup'>('delivery');
  const [zoneId, setZoneId] = useState('lagos-island');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('paystack');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const [promoInput, setPromoInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<DiscountCodeRecord | null>(null);
  const [applyingPromo, setApplyingPromo] = useState(false);

  const [placing, setPlacing] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    orderNumber: string;
    reference?: string;
    method: PaymentMethod;
    total: number;
    gatewayNotice?: string;
  } | null>(null);

  useEffect(() => {
    setCustomerName(profile?.displayName || user?.displayName || '');
    setCustomerEmail(profile?.email || user?.email || '');
    setCustomerPhone(profile?.phone || '');
    setDeliveryAddress(profile?.address || '');
  }, [profile, user]);

  const activeZone = useMemo(
    () => (deliveryMethod === 'pickup' ? SHIPPING_ZONES[0] : SHIPPING_ZONES.find((z) => z.id === zoneId) || SHIPPING_ZONES[1]),
    [deliveryMethod, zoneId],
  );

  const discountAmount = useMemo(() => {
    if (!appliedDiscount) return 0;
    if (cartSubtotal < appliedDiscount.minOrder) return 0;
    if (appliedDiscount.type === 'percent') {
      return Math.round((cartSubtotal * appliedDiscount.value) / 100);
    }
    return Math.min(cartSubtotal, Math.round(appliedDiscount.value));
  }, [appliedDiscount, cartSubtotal]);

  const shippingFee = deliveryMethod === 'pickup' ? 0 : activeZone.fee;
  const totalAmount = Math.max(0, cartSubtotal - discountAmount + shippingFee);

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setApplyingPromo(true);
    try {
      const snap = await getDoc(doc(db, 'discounts', code));
      if (!snap.exists()) {
        notify('Discount code not found.', 'error');
        setAppliedDiscount(null);
      } else {
        const dc = snap.data() as DiscountCodeRecord;
        if (!dc.active) {
          notify('This discount code is no longer active.', 'error');
        } else if (cartSubtotal < dc.minOrder) {
          notify(`Minimum order of ${formatNaira(dc.minOrder)} required for ${dc.code}.`, 'error');
        } else {
          setAppliedDiscount(dc);
          notify(`Code ${dc.code} applied!`, 'orange');
        }
      }
    } catch {
      notify('Unable to verify discount code right now.', 'error');
    } finally {
      setApplyingPromo(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      notify('Your shopping bag is empty.', 'error');
      return;
    }

    if (paymentMethod === 'bank_transfer' && !receiptFile) {
      notify('Please upload your bank transfer receipt before placing the order.', 'error');
      return;
    }
    if (paymentMethod === 'bank_transfer' && receiptFile && (receiptFile.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(receiptFile.type))) {
      notify('Receipt must be a JPG, PNG, WEBP, or PDF file under 5 MB.', 'error');
      return;
    }

    if (paymentMethod === 'pay_small_small') {
      navigate({ view: 'installments', productSlug: cart[0].slug });
      return;
    }

    let currentUser = user;
    if (!currentUser) {
      currentUser = await signInWithGoogle();
      if (!currentUser) return;
    }

    if (!customerName.trim() || !customerPhone.trim() || (deliveryMethod === 'delivery' && !deliveryAddress.trim())) {
      notify('Please complete your contact and delivery address details.', 'error');
      return;
    }

    setPlacing(true);
    try {
      const orderNumber = buildOrderNumber();
      const orderRef = await addDoc(collection(db, 'orders'), {
        orderNumber,
        userId: currentUser.uid,
        customerName: customerName.trim().slice(0, 120),
        customerEmail: (customerEmail.trim() || currentUser.email || '').slice(0, 200),
        customerPhone: customerPhone.trim().slice(0, 40),
        deliveryMethod,
        deliveryAddress: deliveryMethod === 'pickup' ? settings.address.slice(0, 300) : deliveryAddress.trim().slice(0, 300),
        deliveryZone: activeZone.label.slice(0, 100),
        itemsCount: cart.reduce((s, i) => s + i.quantity, 0),
        items: cart.slice(0, 30).map((i) => ({
          productId: i.productId,
          name: i.name,
          variantTitle: i.variantTitle || '',
          image: i.image,
          unitPrice: i.unitPrice,
          quantity: i.quantity,
        })),
        subtotal: cartSubtotal,
        discountCode: appliedDiscount?.code || '',
        discountAmount,
        shippingFee,
        totalAmount,
        paymentMethod,
        paymentStatus: 'pending',
        fulfillmentStatus: 'placed',
        notes: notes.trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      let reference: string | undefined;
      let gatewayNotice: string | undefined;

      if (paymentMethod === 'paystack') {
        const resp = await fetch('/api/payments/paystack/initialize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: customerEmail.trim() || currentUser.email,
            amountNaira: totalAmount,
            purpose: 'full_order',
            orderNumber,
          }),
        });
        const data = await resp.json();
        reference = data.reference;

        await addDoc(collection(db, 'transactions'), {
          reference: reference || `TMK-PS-${orderNumber}`,
          userId: currentUser.uid,
          orderId: orderRef.id,
          provider: 'paystack',
          purpose: 'full_order',
          amount: totalAmount,
          currency: 'NGN',
          status: data.configured ? 'initialized' : 'pending_config',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await updateDoc(doc(db, 'orders', orderRef.id), {
          paymentReference: reference || '',
          paymentStatus: data.configured ? 'awaiting_verification' : 'pending',
          updatedAt: serverTimestamp(),
        });

        if (data.configured && data.authorizationUrl) {
          clearCart();
          window.location.href = data.authorizationUrl;
          return;
        }
        gatewayNotice =
          data.message ||
          'Paystack live merchant credentials are not configured on the server yet. Your order has been saved securely as Pending Payment.';
      } else if (paymentMethod === 'credpal') {
        const resp = await fetch('/api/payments/credpal/initialize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: customerName.trim(),
            customerEmail: customerEmail.trim() || currentUser.email,
            customerPhone: customerPhone.trim(),
            amountNaira: totalAmount,
            orderNumber,
            productSummary: cart.map((i) => i.name).join(', ').slice(0, 280),
          }),
        });
        const data = await resp.json();
        reference = data.reference;

        await addDoc(collection(db, 'transactions'), {
          reference: reference || `TMK-CP-${orderNumber}`,
          userId: currentUser.uid,
          orderId: orderRef.id,
          provider: 'credpal',
          purpose: 'full_order',
          amount: totalAmount,
          currency: 'NGN',
          status: data.configured ? 'initialized' : 'pending_config',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await updateDoc(doc(db, 'orders', orderRef.id), {
          paymentReference: reference || '',
          paymentStatus: data.configured ? 'awaiting_verification' : 'pending',
          updatedAt: serverTimestamp(),
        });

        if (data.configured && data.checkoutUrl) {
          clearCart();
          window.location.href = data.checkoutUrl;
          return;
        }
        gatewayNotice =
          data.message ||
          'CredPal live merchant credentials are not configured yet. Financing approval has NOT been simulated; your order is saved as Pending.';
      } else if (paymentMethod === 'bank_transfer') {
        if (!receiptFile) throw new Error('Bank transfer receipt is required.');
        const receiptRef = ref(storage, `payment-receipts/${currentUser.uid}/${orderRef.id}/${Date.now()}-${receiptFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
        await uploadBytes(receiptRef, receiptFile, { contentType: receiptFile.type });
        const receiptUrl = await getDownloadURL(receiptRef);
        await updateDoc(doc(db, 'orders', orderRef.id), {
          paymentStatus: 'awaiting_verification',
          paymentReference: 'BANK-TRANSFER-RECEIPT-UPLOADED',
          paymentReceiptUrl: receiptUrl,
          paymentReceiptName: receiptFile.name.slice(0, 180),
          updatedAt: serverTimestamp(),
        });
        gatewayNotice = 'Your bank transfer receipt has been submitted. Your order will be confirmed after the admin verifies the payment.';
      } else {
        gatewayNotice =
          'Your reservation is recorded for pickup and inspection at No. 5 Saka Tinubu Street, Victoria Island, Lagos.';
      }

      clearCart();
      setConfirmation({
        orderNumber,
        reference,
        method: paymentMethod,
        total: totalAmount,
        gatewayNotice,
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'orders');
      } catch {
        // logged cleanly
      }
      notify('Could not complete order creation. Please try again.', 'error');
    } finally {
      setPlacing(false);
    }
  };

  if (confirmation) {
    const waFollowup = buildWhatsAppLink(
      settings.whatsappNumber,
      `Hello Tomasky Gadgets, I just placed order ${confirmation.orderNumber} (${formatNaira(confirmation.total)})${confirmation.reference ? ` ref: ${confirmation.reference}` : ''}. Please confirm fulfillment details.`,
    );

    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="mt-5 text-3xl font-extrabold text-[#0A0A0A]">Order Saved</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Order Number:{' '}
          <span className="font-mono font-bold text-[#0A0A0A]">{confirmation.orderNumber}</span>
          {confirmation.reference && (
            <>
              {' · '}Ref:{' '}
              <span className="font-mono font-semibold text-[#0A0A0A]">{confirmation.reference}</span>
            </>
          )}
        </p>
        <p className="mt-2 font-mono text-2xl font-extrabold text-[#0A0A0A] tabular-nums">
          {formatNaira(confirmation.total)}
        </p>
        {confirmation.gatewayNotice && (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-left text-xs leading-relaxed text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{confirmation.gatewayNotice}</p>
          </div>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate({ view: 'account', tab: 'orders' })}
            className="h-11 rounded-lg bg-[#0A0A0A] px-6 text-sm font-semibold text-white hover:bg-[#F25C05]"
          >
            Track Order
          </button>
          <a
            href={waFollowup}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#E6E6E3] px-6 text-sm font-semibold text-[#0A0A0A]"
          >
            <MessageCircle className="h-4 w-4 text-[#25D366]" />
            Confirm on WhatsApp
          </a>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-2xl font-bold text-[#0A0A0A]">Your bag is empty</h1>
        <p className="mt-2 text-sm text-neutral-600">Add a phone, laptop, or accessory to begin checkout.</p>
        <button
          type="button"
          onClick={() => navigate({ view: 'shop' })}
          className="mt-6 rounded-lg bg-[#0A0A0A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#F25C05]"
        >
          Browse Catalog
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#F7F7F5] py-10 sm:py-14">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#0A0A0A]">Checkout</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Choose Paystack, direct bank transfer with receipt upload, CredPal BNPL, Pay Small Small, or showroom pickup.
        </p>

        <form onSubmit={handlePlaceOrder} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Forms */}
          <div className="space-y-6 lg:col-span-7">
            {/* Customer Info */}
            <div className="rounded-2xl border border-[#E6E6E3] bg-white p-6">
              <h2 className="text-base font-bold text-[#0A0A0A]">1. Contact Information</h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-[#0A0A0A]">Full Name *</label>
                  <input
                    required
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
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
                  <label className="text-xs font-semibold text-[#0A0A0A]">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
              </div>
            </div>

            {/* Delivery Method */}
            <div className="rounded-2xl border border-[#E6E6E3] bg-white p-6">
              <h2 className="text-base font-bold text-[#0A0A0A]">2. Delivery or Showroom Pickup</h2>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('delivery')}
                  className={`flex items-center gap-2.5 rounded-xl border p-4 text-left transition ${
                    deliveryMethod === 'delivery'
                      ? 'border-[#F25C05] bg-[#FFF6F0]'
                      : 'border-[#E6E6E3] hover:border-[#0A0A0A]'
                  }`}
                >
                  <Truck className="h-5 w-5 text-[#F25C05]" />
                  <div>
                    <p className="text-sm font-bold text-[#0A0A0A]">Doorstep Delivery</p>
                    <p className="text-xs text-neutral-500">Lagos &amp; Nationwide</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('pickup')}
                  className={`flex items-center gap-2.5 rounded-xl border p-4 text-left transition ${
                    deliveryMethod === 'pickup'
                      ? 'border-[#F25C05] bg-[#FFF6F0]'
                      : 'border-[#E6E6E3] hover:border-[#0A0A0A]'
                  }`}
                >
                  <Store className="h-5 w-5 text-[#F25C05]" />
                  <div>
                    <p className="text-sm font-bold text-[#0A0A0A]">VI Showroom Pickup</p>
                    <p className="text-xs text-neutral-500">Free · Same day</p>
                  </div>
                </button>
              </div>

              {deliveryMethod === 'delivery' ? (
                <div className="mt-4 space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-[#0A0A0A]">Shipping Zone</label>
                    <select
                      value={zoneId}
                      onChange={(e) => setZoneId(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] bg-white px-3 text-sm outline-none focus:border-[#F25C05]"
                    >
                      {SHIPPING_ZONES.filter((z) => z.id !== 'pickup').map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.label} — {formatNaira(z.fee)} ({z.eta})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#0A0A0A]">Street Address *</label>
                    <input
                      required
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="House number, street, estate, landmark"
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                    />
                  </div>
                </div>
              ) : (
                <p className="mt-4 rounded-lg bg-[#F7F7F5] p-3 text-xs text-neutral-700">
                  Pickup at <strong>{settings.address}</strong> ({settings.hours}).
                </p>
              )}

              <div className="mt-4">
                <label className="text-xs font-semibold text-[#0A0A0A]">Order Notes (Optional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferred color note, delivery timing..."
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                />
              </div>
            </div>

            {/* Payment Method */}
            <div className="rounded-2xl border border-[#E6E6E3] bg-white p-6">
              <h2 className="text-base font-bold text-[#0A0A0A]">3. Payment Method</h2>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {[
                  {
                    id: 'paystack' as PaymentMethod,
                    title: 'Paystack',
                    desc: 'Card, bank transfer or USSD. Pay securely online.',
                  },
                  {
                    id: 'credpal' as PaymentMethod,
                    title: 'CredPal · Buy Now, Pay Later',
                    desc: 'Split your purchase into flexible payments.',
                    disabled: totalAmount < INSTALLMENT_MIN_PRICE,
                  },
                  {
                    id: 'bank_transfer' as PaymentMethod,
                    title: 'Direct Bank Transfer',
                    desc: 'Transfer to Tomasky Gadgets and upload your payment receipt.',
                  },
                  {
                    id: 'pay_small_small' as PaymentMethod,
                    title: 'Pay Small Small',
                    desc: 'Daily, weekly or monthly plans from ₦5,000.',
                    disabled: cartSubtotal < INSTALLMENT_MIN_PRICE,
                  },
                  {
                    id: 'pay_on_pickup' as PaymentMethod,
                    title: 'Reserve at Showroom',
                    desc: 'See your gadget in person and pay in-store.',
                  },
                ].map((m) => (
                  <label
                    key={m.id}
                    className={`flex min-h-[112px] cursor-pointer items-start gap-2 rounded-xl border p-3 transition sm:min-h-[104px] sm:gap-3 sm:p-4 ${
                      paymentMethod === m.id
                        ? 'border-[#F25C05] bg-[#FFF6F0]'
                        : 'border-[#E6E6E3] hover:border-[#0A0A0A]'
                    } ${m.disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      disabled={m.disabled}
                      checked={paymentMethod === m.id}
                      onChange={() => setPaymentMethod(m.id)}
                      className="mt-1 h-4 w-4 accent-[#F25C05]"
                    />
                    <div className="flex-1">
                      <p className="text-[13px] font-bold leading-snug text-[#0A0A0A] sm:text-sm">{m.title}</p>
                      <p className="mt-1 text-[11px] leading-snug text-neutral-600 sm:text-xs">{m.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
              {paymentMethod === 'bank_transfer' && (
                <div className="mt-5 rounded-xl border border-orange-200 bg-orange-50 p-4">
                  <h3 className="text-sm font-bold text-[#0A0A0A]">Bank Transfer Details</h3>
                  <div className="mt-2 space-y-1 text-sm text-neutral-700">
                    <p><span className="font-semibold">Bank:</span> Fidelity Bank</p>
                    <p><span className="font-semibold">Account Name:</span> TOMASKY GADGETS</p>
                    <p><span className="font-semibold">Account Number:</span> 5601195624</p>
                    <p className="mt-2 font-bold">Transfer exactly {formatNaira(totalAmount)} and upload your receipt below.</p>
                  </div>
                  <label className="mt-4 block text-xs font-semibold text-[#0A0A0A]">Payment Receipt (image or PDF) *</label>
                  <input
                    required
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                    className="mt-2 block w-full rounded-lg border border-orange-200 bg-white p-2 text-sm"
                  />
                  <p className="mt-1 text-[11px] text-neutral-600">Maximum 5 MB. Order remains pending until payment is verified.</p>
                </div>
              )}
            </div>
          </div>

          {/* Right Order Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-2xl border border-[#E6E6E3] bg-white p-6">
              <h2 className="text-base font-bold text-[#0A0A0A]">Order Summary</h2>
              <ul className="mt-4 divide-y divide-[#E6E6E3]">
                {cart.map((item) => (
                  <li key={item.key} className="flex items-center gap-3 py-3">
                    <div className="h-14 w-14 shrink-0 rounded-lg bg-[#F7F7F5] p-1.5">
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain mix-blend-multiply"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-sm font-semibold text-[#0A0A0A]">{item.name}</p>
                      <p className="text-xs text-neutral-500">
                        Qty {item.quantity}
                        {item.variantTitle ? ` · ${item.variantTitle}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">
                      {formatNaira(item.unitPrice * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Promo Code */}
              <div className="mt-5 flex gap-2 border-t border-[#E6E6E3] pt-5">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Promo code"
                  className="h-10 flex-1 rounded-lg border border-[#E6E6E3] px-3 text-sm uppercase outline-none focus:border-[#F25C05]"
                />
                <button
                  type="button"
                  disabled={applyingPromo}
                  onClick={handleApplyPromo}
                  className="h-10 rounded-lg border border-[#0A0A0A] px-4 text-xs font-semibold text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white"
                >
                  Apply
                </button>
              </div>

              <dl className="mt-5 space-y-2.5 border-t border-[#E6E6E3] pt-5 text-sm tabular-nums">
                <div className="flex justify-between">
                  <dt className="text-neutral-600">Subtotal</dt>
                  <dd className="font-mono font-semibold">{formatNaira(cartSubtotal)}</dd>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <dt>Discount ({appliedDiscount?.code})</dt>
                    <dd className="font-mono font-semibold">-{formatNaira(discountAmount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-neutral-600">Shipping</dt>
                  <dd className="font-mono font-semibold">
                    {shippingFee === 0 ? 'Free' : formatNaira(shippingFee)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-[#E6E6E3] pt-3">
                  <dt className="text-base font-bold text-[#0A0A0A]">Total</dt>
                  <dd className="font-mono text-xl font-extrabold text-[#0A0A0A]">
                    {formatNaira(totalAmount)}
                  </dd>
                </div>
              </dl>

              <button
                type="submit"
                disabled={placing}
                className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0A0A0A] text-sm font-semibold text-white transition hover:bg-[#F25C05] disabled:opacity-50"
              >
                {paymentMethod === 'pay_small_small' ? (
                  <>
                    <CreditCard className="h-4 w-4" />
                    Continue to Pay Small Small Application
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    {placing ? 'Processing…' : `Place Order · ${formatNaira(totalAmount)}`}
                  </>
                )}
              </button>
              <p className="mt-3 text-center text-[11px] text-neutral-500">
                Payments are verified server-side. No secret keys ever touch your browser.
              </p>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
