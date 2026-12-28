import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp, updateDoc } from '../lib/supabase-data';
import { ref, uploadBytes, getDownloadURL } from '../lib/supabase-storage';
import { ArrowLeft, Smartphone, ShieldCheck, Camera } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, storage } from '../lib/supabase';

export const SwapPage: React.FC = () => {
  const { user, authReady, signInWithGoogle, notify, navigate } = useStore();
  const [busy, setBusy] = useState(false);
  const [sentId, setSentId] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', email: '', brand: '', model: '', storage: '', simType: 'Physical SIM', usageDuration: '', batteryHealth: '', screenCondition: 'No cracks', bodyCondition: 'Good', faults: '', worksProperly: 'Yes', notes: '' });
  const [deviceMedia, setDeviceMedia] = useState<FileList | null>(null);
  const [ownershipProof, setOwnershipProof] = useState<File | null>(null);
  const update = (key: keyof typeof form, value: string) => setForm((p) => ({ ...p, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim() || !form.brand.trim() || !form.model.trim()) { notify('Please complete your name, phone number, brand and model.', 'error'); return; }
    if (!deviceMedia?.length) { notify('Please upload at least one photo or video of your phone.', 'error'); return; }
    if (!ownershipProof) { notify('Upload either your purchase receipt or an ID card as proof of ownership.', 'error'); return; }
    if ([...deviceMedia].some((f) => f.size > 30 * 1024 * 1024) || ownershipProof.size > 10 * 1024 * 1024) { notify('Device media must be under 30MB each and proof under 10MB.', 'error'); return; }
    setBusy(true);
    try {
      let currentUser = user;
      if (!currentUser) currentUser = await signInWithGoogle();
      if (!currentUser) throw new Error('Please sign in with Google to securely submit your swap request.');
      const applicationRef = await addDoc(collection(db, 'swapApplications'), { ...form, userId: currentUser.uid, customerEmail: form.email || currentUser.email || '', status: 'submitted', adminNote: '', createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      const mediaUrls: string[] = [];
      for (const file of Array.from(deviceMedia)) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const fileRef = ref(storage, `swap-uploads/${currentUser.uid}/${applicationRef.id}/device/${safeName}`);
        await uploadBytes(fileRef, file); mediaUrls.push(await getDownloadURL(fileRef));
      }
      const proofName = ownershipProof.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const proofRef = ref(storage, `swap-uploads/${currentUser.uid}/${applicationRef.id}/ownership/${proofName}`);
      await uploadBytes(proofRef, ownershipProof);
      const ownershipProofUrl = await getDownloadURL(proofRef);
      await updateDoc(applicationRef, { deviceMediaUrls: mediaUrls, ownershipProofUrl, updatedAt: serverTimestamp() });
      setSentId(applicationRef.id); notify('Swap request submitted. Our team will review it.', 'orange');
    } catch (err: any) { console.error('Swap submission failed:', err); notify(err?.message || 'Could not submit your swap request. Please try again.', 'error'); }
    finally { setBusy(false); }
  };

  if (sentId) return <section className="mx-auto max-w-3xl px-4 py-16 text-center"><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-700"><ShieldCheck className="h-8 w-8" /></div><h1 className="mt-5 text-3xl font-extrabold">Swap request received</h1><p className="mt-3 text-neutral-600">Application reference: <strong>{sentId}</strong></p><p className="mt-2 text-sm text-neutral-500">Our team will review your device details and contact you. Any offer is subject to physical inspection at the showroom.</p><button onClick={() => navigate({ view: 'home' })} className="mt-7 rounded-xl bg-[#F25C05] px-5 py-3 font-bold text-white">Back to store</button></section>;

  const inputClass = 'mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-3 text-sm outline-none focus:border-[#F25C05]';
  const labelClass = 'block text-sm font-semibold text-neutral-700';
  return <section className="bg-[#F7F7F5] px-4 py-10 sm:py-14"><div className="mx-auto max-w-4xl"><button type="button" onClick={() => navigate({ view: 'home' })} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-neutral-600"><ArrowLeft className="h-4 w-4" /> Back to store</button><div className="rounded-3xl bg-white p-5 shadow-sm sm:p-9"><div className="flex items-start gap-4"><div className="rounded-2xl bg-orange-50 p-3 text-[#F25C05]"><Smartphone className="h-7 w-7" /></div><div><p className="text-xs font-extrabold uppercase tracking-widest text-[#F25C05]">Tomasky Gadgets Trade-in</p><h1 className="mt-1 text-3xl font-extrabold">Swap Your Phone</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-600">Tell us about your current device and upload clear photos or a video. Our team will review it and invite you to the showroom for physical inspection and final valuation.</p></div></div>
  <form onSubmit={submit} className="mt-8 space-y-7">
  <div><h2 className="mb-4 text-lg font-bold">Your contact details</h2><div className="grid gap-4 sm:grid-cols-2"><label className={labelClass}>Full name<input className={inputClass} value={form.name} onChange={e=>update('name',e.target.value)} required /></label><label className={labelClass}>Phone / WhatsApp<input className={inputClass} type="tel" value={form.phone} onChange={e=>update('phone',e.target.value)} required /></label><label className={labelClass}>Email (optional)<input className={inputClass} type="email" value={form.email} onChange={e=>update('email',e.target.value)} /></label></div></div>
  <div><h2 className="mb-4 text-lg font-bold">Your current phone</h2><div className="grid gap-4 sm:grid-cols-2"><label className={labelClass}>Brand<input className={inputClass} placeholder="Apple, Samsung, Tecno..." value={form.brand} onChange={e=>update('brand',e.target.value)} required /></label><label className={labelClass}>Model / name<input className={inputClass} placeholder="iPhone 14 Pro Max..." value={form.model} onChange={e=>update('model',e.target.value)} required /></label><label className={labelClass}>Storage capacity<select className={inputClass} value={form.storage} onChange={e=>update('storage',e.target.value)}><option value="">Select storage</option>{['32GB','64GB','128GB','256GB','512GB','1TB','Other / not sure'].map(v=><option key={v}>{v}</option>)}</select></label><label className={labelClass}>SIM type<select className={inputClass} value={form.simType} onChange={e=>update('simType',e.target.value)}>{['Physical SIM','eSIM','Both'].map(v=><option key={v}>{v}</option>)}</select></label><label className={labelClass}>How long have you used it?<input className={inputClass} placeholder="e.g. 8 months" value={form.usageDuration} onChange={e=>update('usageDuration',e.target.value)} /></label><label className={labelClass}>Battery health % (if applicable)<input className={inputClass} type="number" min="0" max="100" placeholder="e.g. 86" value={form.batteryHealth} onChange={e=>update('batteryHealth',e.target.value)} /></label><label className={labelClass}>Screen condition<select className={inputClass} value={form.screenCondition} onChange={e=>update('screenCondition',e.target.value)}>{['No cracks','Minor scratches','Cracked','Replaced screen','Other'].map(v=><option key={v}>{v}</option>)}</select></label><label className={labelClass}>Body condition<select className={inputClass} value={form.bodyCondition} onChange={e=>update('bodyCondition',e.target.value)}>{['Excellent','Good','Scratches','Dents / damage','Other'].map(v=><option key={v}>{v}</option>)}</select></label><label className={labelClass}>Does it work properly?<select className={inputClass} value={form.worksProperly} onChange={e=>update('worksProperly',e.target.value)}>{['Yes','No','Partially'].map(v=><option key={v}>{v}</option>)}</select></label><label className={labelClass}>Faults / damaged parts<textarea className={inputClass} rows={2} value={form.faults} onChange={e=>update('faults',e.target.value)} placeholder="Camera, charging port, Face ID, speaker..." /></label></div><label className={labelClass+' mt-4'}>Additional notes<textarea className={inputClass} rows={3} value={form.notes} onChange={e=>update('notes',e.target.value)} /></label></div>
  <div><h2 className="mb-2 text-lg font-bold">Photos / video and proof of ownership</h2><p className="mb-4 text-sm text-neutral-600">Upload at least one clear device photo or video, plus either your purchase receipt OR an ID card. Proof is for review only.</p><div className="grid gap-4 sm:grid-cols-2"><label className={labelClass}><span className="flex items-center gap-2"><Camera className="h-4 w-4 text-[#F25C05]" /> Device photos or video (required)</span><input className={inputClass} type="file" accept="image/*,video/mp4,video/quicktime" multiple onChange={e=>setDeviceMedia(e.target.files)} required /></label><label className={labelClass}><span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#F25C05]" /> Receipt OR ID card (required)</span><input className={inputClass} type="file" accept="image/*,application/pdf" onChange={e=>setOwnershipProof(e.target.files?.[0]||null)} required /></label></div><p className="mt-3 text-xs text-neutral-500">Device media: up to 30MB each. Ownership proof: up to 10MB. Secure sign-in is required to attach files.</p></div>
  <button type="submit" disabled={busy || !authReady} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F25C05] px-6 font-bold text-white transition hover:bg-[#D94E00] disabled:opacity-60">{busy?'Submitting your swap request…':'Submit Swap Request'}</button><p className="text-center text-xs text-neutral-500">Final valuation is subject to in-store physical inspection.</p></form></div></div></section>;
};
