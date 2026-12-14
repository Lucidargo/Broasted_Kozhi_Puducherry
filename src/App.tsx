import { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar/Sidebar';
import ItemsGrid from './components/ItemsGrid';
import CartPanel from './components/CartPanel';
import InvoiceModal from './components/InvoiceModal';
import LiveOrdersPage from './components/LiveOrders/LiveOrdersPage';
import InsightsPage from './components/Insights/InsightsPage';
import MenuInventoryPage from './components/MenuInventory/MenuInventoryPage';
import StaffManagementPage from './components/StaffManagement/StaffManagementPage';
import SettingsPage from './components/Settings/SettingsPage';
import LoginPage from './components/LoginPage';
import DashboardPage from './Dashboard/DashboardPage';
import { ZoomToastHud } from './components/ZoomControl';
import AppErrorBoundary from './components/AppErrorBoundary';
import { BillingProvider } from './context/BillingContext';
import { useBilling } from './context/useBilling';
import { CATEGORIES } from './data/menuData';
import type { FinalizeOrderMeta, Order, ViewId } from './types/billing';

function AppShell({ onLogout }: { onLogout: () => void }) {
  const [collapsed, setCollapsed] = useState<boolean>(() => window.innerWidth < 768);
  const [activeView, setActiveView] = useState<ViewId>('billing');
  const [activeCategory, setActiveCategory] = useState<string>(CATEGORIES[0].id);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  const { finalizeOrder, clearCart } = useBilling();

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setCollapsed(true);
      } else {
        setCollapsed(false);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleGenerateInvoice = (meta: FinalizeOrderMeta) => {
    const order = finalizeOrder(meta);
    setInvoiceOrder(order);
    clearCart();
  };

  const handleToggleSidebar = () => {
    setCollapsed((v) => !v);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bk-cream relative print:h-auto print:w-auto print:overflow-visible print:bg-white">
      <div id="pos-main-screen" className="flex h-full w-full overflow-hidden print:hidden">
        <Sidebar
          collapsed={collapsed}
          onToggle={handleToggleSidebar}
          activeView={activeView}
          setActiveView={setActiveView}
          activeCategory={activeCategory}
          setActiveCategory={setActiveCategory}
          onLogout={onLogout}
        />

        <div
          key={activeView}
          className="flex-1 min-w-0 h-full flex overflow-hidden animate-view-switch"
        >
          {activeView === 'dashboard' && (
            <DashboardPage
              onViewOrder={setInvoiceOrder}
              onToggleSidebar={handleToggleSidebar}
              onNavigateOrders={() => setActiveView('orders')}
            />
          )}

          {activeView === 'billing' && (
            <>
              <ItemsGrid
                activeCategory={activeCategory}
                setActiveCategory={setActiveCategory}
                onToggleSidebar={handleToggleSidebar}
                collapsed={collapsed}
                onViewOrder={setInvoiceOrder}
              />
              <CartPanel onGenerateInvoice={handleGenerateInvoice} />
            </>
          )}

          {activeView === 'orders' && (
            <LiveOrdersPage
              onViewOrder={setInvoiceOrder}
              onToggleSidebar={handleToggleSidebar}
              collapsed={collapsed}
              onEditOrder={() => setActiveView('billing')}
            />
          )}

          {activeView === 'insights' && (
            <InsightsPage
              onViewOrder={setInvoiceOrder}
              onToggleSidebar={handleToggleSidebar}
              collapsed={collapsed}
            />
          )}

          {activeView === 'menu' && (
            <MenuInventoryPage
              onToggleSidebar={handleToggleSidebar}
              collapsed={collapsed}
            />
          )}

          {activeView === 'staff' && (
            <StaffManagementPage
              onToggleSidebar={handleToggleSidebar}
              collapsed={collapsed}
            />
          )}

          {activeView === 'settings' && (
            <SettingsPage
              onToggleSidebar={handleToggleSidebar}
              collapsed={collapsed}
            />
          )}
        </div>
      </div>

      {invoiceOrder && (
        <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      )}
    </div>
  );
}

function AppContent() {
  const [authed, setAuthed] = useState<boolean>(() => localStorage.getItem('bk_auth') === '1');
  const { setCurrentUser } = useBilling();

  const handleLogout = () => {
    localStorage.removeItem('bk_auth');
    setCurrentUser(null);
    setAuthed(false);
  };

  return authed ? (
    <AppShell onLogout={handleLogout} />
  ) : (
    <LoginPage onLogin={() => setAuthed(true)} />
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BillingProvider>
        <AppContent />
        <ZoomToastHud />
      </BillingProvider>
    </AppErrorBoundary>
  );
}

