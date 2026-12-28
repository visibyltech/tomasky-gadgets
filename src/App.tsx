import React from 'react';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { WhatsAppFloat } from './components/WhatsAppFloat';
import { StoreProvider, useStore } from './context/StoreContext';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { InstallmentsPage } from './pages/InstallmentsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopPage } from './pages/ShopPage';
import { SupportPage } from './pages/SupportPage';
import { SwapPage } from './pages/SwapPage';

const AppShell: React.FC = () => {
  const { route } = useStore();

  let page: React.ReactNode;
  switch (route.view) {
    case 'home':
      page = <HomePage />;
      break;
    case 'shop':
      page = <ShopPage />;
      break;
    case 'product':
      page = <ProductDetailPage slug={route.slug} />;
      break;
    case 'installments':
      page = <InstallmentsPage initialProductSlug={route.productSlug} />;
      break;
    case 'checkout':
      page = <CheckoutPage />;
      break;
    case 'account':
      page = <AccountPage initialTab={route.tab} />;
      break;
    case 'admin':
      page = <AdminPage initialTab={route.tab} />;
      break;
    case 'support':
      page = <SupportPage />;
      break;
    case 'swap':
      page = <SwapPage />;
      break;
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0A0A0A]">
      <Header />
      <main className="flex-1">{page}</main>
      <Footer />
      <CartDrawer />
      <WhatsAppFloat />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
