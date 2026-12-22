import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink } from '../lib/format';

export const WhatsAppFloat: React.FC = () => {
  const { settings, route } = useStore();
  if (route.view === 'admin') return null;

  const href = buildWhatsAppLink(
    settings.whatsappNumber,
    'Hello Tomasky Gadgets! I am browsing your online store and would love to make an inquiry.',
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Tomasky Gadgets on WhatsApp"
      className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl transition duration-200 hover:-translate-y-0.5 hover:bg-[#1FB858] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366] sm:h-auto sm:w-auto sm:gap-2.5 sm:px-5 sm:py-3.5"
    >
      <MessageCircle className="h-6 w-6 shrink-0" strokeWidth={2.2} />
      <span className="hidden text-sm font-semibold sm:inline">WhatsApp Us</span>
    </a>
  );
};
