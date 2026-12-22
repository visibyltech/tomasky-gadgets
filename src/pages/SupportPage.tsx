import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ArrowUpRight, Clock, Mail, MapPin, MessageCircle, Phone, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { buildWhatsAppLink, formatNaira, sanitizeHref, SHIPPING_ZONES } from '../lib/format';

export const SupportPage: React.FC = () => {
  const { settings, user, notify } = useStore();
  const [name, setName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const whatsappUrl = buildWhatsAppLink(
    settings.whatsappNumber,
    'Hello Tomasky Gadgets Support, I need assistance with my order or a product.',
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !subject.trim() || message.trim().length < 5) {
      notify('Please fill in all required fields.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'supportMessages'), {
        name: name.trim().slice(0, 120),
        email: email.trim().slice(0, 200),
        phone: phone.trim().slice(0, 40),
        subject: subject.trim().slice(0, 160),
        message: message.trim().slice(0, 1500),
        status: 'open',
        createdAt: serverTimestamp(),
      });
      setSent(true);
      setSubject('');
      setMessage('');
      notify('Message received. Our team will respond shortly.', 'orange');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'supportMessages');
      } catch {
        // surfaced cleanly
      }
      notify('Could not send message right now. Please reach us on WhatsApp.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      <div className="border-b border-[#E6E6E3] bg-[#0A0A0A] text-white">
        <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F25C05]">
            Showroom &amp; Customer Care
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            How can we help you today?
          </h1>
          <p className="mt-3 max-w-2xl text-base text-neutral-300">
            Visit us in Victoria Island, message our sales desk directly on WhatsApp, or check delivery pricing across Nigeria.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Contact & Shipping Details */}
          <div className="space-y-8 lg:col-span-5">
            <div className="rounded-2xl border border-[#E6E6E3] bg-[#F7F7F5] p-6">
              <h2 className="text-lg font-bold text-[#0A0A0A]">Verified Showroom Contact</h2>
              <div className="mt-5 space-y-4 text-sm text-neutral-700">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#F25C05]" />
                  <div>
                    <p className="font-semibold text-[#0A0A0A]">Address</p>
                    <p>{settings.address}</p>
                    <a
                      href={sanitizeHref(settings.mapsUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#F25C05] hover:underline"
                    >
                      Get directions on Google Maps
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#F25C05]" />
                  <div>
                    <p className="font-semibold text-[#0A0A0A]">Click to Call</p>
                    <a href={`tel:+${settings.whatsappNumber.replace(/\D/g, '')}`} className="hover:text-[#F25C05]">
                      {settings.phoneDisplay}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#25D366]" />
                  <div>
                    <p className="font-semibold text-[#0A0A0A]">WhatsApp Sales &amp; Support</p>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#0A0A0A] underline-offset-4 hover:underline"
                    >
                      Message +{settings.whatsappNumber}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#F25C05]" />
                  <div>
                    <p className="font-semibold text-[#0A0A0A]">Email</p>
                    <a href={`mailto:${settings.email}`} className="hover:text-[#F25C05]">
                      {settings.email}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#F25C05]" />
                  <div>
                    <p className="font-semibold text-[#0A0A0A]">Opening Hours</p>
                    <p>{settings.hours}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6E6E3] bg-white p-6">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-[#F25C05]" />
                <h2 className="text-lg font-bold text-[#0A0A0A]">Delivery Zones &amp; Fees</h2>
              </div>
              <div className="mt-4 divide-y divide-[#E6E6E3] text-sm">
                {SHIPPING_ZONES.map((z) => (
                  <div key={z.id} className="flex items-start justify-between gap-4 py-3">
                    <div>
                      <p className="font-medium text-[#0A0A0A]">{z.label}</p>
                      <p className="text-xs text-neutral-500">{z.eta}</p>
                    </div>
                    <span className="shrink-0 font-mono font-semibold text-[#0A0A0A] tabular-nums">
                      {z.fee === 0 ? 'Free' : formatNaira(z.fee)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Inquiry Form */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#E6E6E3] bg-white p-6 sm:p-8">
              <h2 className="text-xl font-bold text-[#0A0A0A]">Send a Message</h2>
              <p className="mt-1 text-sm text-neutral-600">
                Ask about product availability, bulk business orders, CredPal BNPL, or Pay Small Small terms.
              </p>

              {sent && (
                <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                  Thank you — your message has been saved for our Victoria Island support team.
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-[#0A0A0A]">Full Name *</label>
                    <input
                      required
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#0A0A0A]">Phone Number</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="080..."
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0A0A0A]">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0A0A0A]">Subject *</label>
                  <input
                    required
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. UK-used iPhone 15 Pro availability"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6E6E3] px-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0A0A0A]">Message *</label>
                  <textarea
                    required
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can our team help?"
                    className="mt-1.5 w-full rounded-lg border border-[#E6E6E3] p-3.5 text-sm outline-none focus:border-[#F25C05]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-12 rounded-lg bg-[#0A0A0A] px-7 text-sm font-semibold text-white transition hover:bg-[#F25C05] disabled:opacity-50"
                >
                  {submitting ? 'Sending…' : 'Send Message'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
