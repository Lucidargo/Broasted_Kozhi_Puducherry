import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Sidebar from './components/Sidebar/Sidebar';
import ItemsGrid from './components/ItemsGrid';
import CartPanel from './components/CartPanel';
import InvoiceModal from './components/InvoiceModal';
import TableHoldModal from './components/TableHoldModal';
import TokenizationPage from './components/Tokenization/TokenizationPage';
import LiveOrdersPage from './components/LiveOrders/LiveOrdersPage';
import InsightsPage from './components/Insights/InsightsPage';
import MenuInventoryPage from './components/MenuInventory/MenuInventoryPage';
import StaffManagementPage from './components/StaffManagement/StaffManagementPage';
import SettingsPage from './components/Settings/SettingsPage';
import ExpensesPage from './components/Expenses/ExpensesPage';
import LoginPage from './components/LoginPage';
import DashboardPage from './Dashboard/DashboardPage';
import ChromeTabBar from './components/TabBar/ChromeTabBar';
import NewTabLaunchpad from './components/TabBar/NewTabLaunchpad';
import { ZoomToastHud } from './components/ZoomControl';
import AppErrorBoundary from './components/AppErrorBoundary';
import { BillingProvider } from './context/BillingContext';
import { useBilling } from './context/useBilling';
import { CATEGORIES } from './data/menuData';
import type {
  AppTab,
  ExpensesSubView,
  FinalizeOrderMeta,
  Order,
  TokenFilterMode,
  ViewId,
} from './types/billing';

function createTabId() {
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function AppShell({ onLogout }: { onLogout: () => void }) {
  const [collapsed, setCollapsed] = useState<boolean>(() => window.innerWidth < 768);
  const [tabs, setTabs] = useState<AppTab[]>(() => [
    {
      id: 'tab-initial',
      view: 'billing',
      category: CATEGORIES[0].id,
    },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('tab-initial');
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  const { finalizeOrder, clearCart, switchBillingTab, removeBillingTabDraft } = useBilling();

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  const updateActiveTab = useCallback(
    (patch: Partial<Omit<AppTab, 'id'>>) => {
      setTabs((prev) =>
        prev.map((tab) => (tab.id === activeTab.id ? { ...tab, ...patch } : tab))
      );
    },
    [activeTab.id]
  );

  const setActiveView = useCallback(
    (view: ViewId) => {
      updateActiveTab({ view });
    },
    [updateActiveTab]
  );

  const setActiveTokenFilter = useCallback(
    (tokenFilter: TokenFilterMode) => {
      updateActiveTab({ tokenFilter });
    },
    [updateActiveTab]
  );

  const setActiveExpensesTab = useCallback(
    (expensesTab: ExpensesSubView) => {
      updateActiveTab({ expensesTab });
    },
    [updateActiveTab]
  );

  const setActiveCategory = useCallback(
    (category: string) => {
      updateActiveTab({ category });
    },
    [updateActiveTab]
  );

  const selectTab = useCallback(
    (tabId: string) => {
      switchBillingTab(tabId);
      setActiveTabId(tabId);
    },
    [switchBillingTab]
  );

  const openNewTab = useCallback(
    (view: ViewId = 'new-tab') => {
      const id = createTabId();
      const newTab: AppTab = {
        id,
        view,
        category: activeTab.category || CATEGORIES[0].id,
      };
      switchBillingTab(id);
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(id);
    },
    [activeTab.category, switchBillingTab]
  );

  const closeTab = useCallback(
    (tabId: string) => {
      if (tabs.length <= 1) return;
      const idx = tabs.findIndex((t) => t.id === tabId);
      if (idx === -1) return;
      const nextTabs = tabs.filter((t) => t.id !== tabId);
      if (tabId === activeTab.id) {
        const fallback = nextTabs[Math.max(0, idx - 1)] || nextTabs[0];
        if (fallback) {
          switchBillingTab(fallback.id);
          setActiveTabId(fallback.id);
        }
      }
      removeBillingTabDraft(tabId);
      setTabs(nextTabs);
    },
    [activeTab.id, removeBillingTabDraft, switchBillingTab, tabs]
  );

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

  useEffect(() => {
    const handleTabKeys = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 't') {
        e.preventDefault();
        openNewTab('new-tab');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === 'w') {
        if (tabs.length > 1) {
          e.preventDefault();
          closeTab(activeTab.id);
        }
        return;
      }
      if (e.ctrlKey && e.key === 'Tab' && tabs.length > 1) {
        e.preventDefault();
        const currIdx = tabs.findIndex((t) => t.id === activeTab.id);
        const delta = e.shiftKey ? -1 : 1;
        const nextIdx = (currIdx + delta + tabs.length) % tabs.length;
        selectTab(tabs[nextIdx].id);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key)) {
        const index = Number(e.key) - 1;
        if (tabs[index]) {
          e.preventDefault();
          selectTab(tabs[index].id);
        }
      }
    };

    window.addEventListener('keydown', handleTabKeys);
    return () => window.removeEventListener('keydown', handleTabKeys);
  }, [activeTab.id, closeTab, openNewTab, selectTab, tabs]);

  const handleGenerateInvoice = (meta: FinalizeOrderMeta) => {
    const order = finalizeOrder(meta);
    setInvoiceOrder(order);
    clearCart();
  };

  const handleToggleSidebar = () => {
    setCollapsed((v) => !v);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-gradient-to-br from-[#FFFDF8] via-[#FFF9E8] to-[#FFF4D6] relative print:h-auto print:w-auto print:overflow-visible print:bg-white">
      <div id="pos-main-screen" className="flex h-full w-full overflow-hidden print:hidden">
        <Sidebar
          collapsed={collapsed}
          onToggle={handleToggleSidebar}
          activeView={activeTab.view}
          setActiveView={setActiveView}
          activeCategory={activeTab.category}
          setActiveCategory={setActiveCategory}
          activeTokenFilter={activeTab.tokenFilter || 'all'}
          setActiveTokenFilter={setActiveTokenFilter}
          activeExpensesTab={activeTab.expensesTab || 'dashboard'}
          setActiveExpensesTab={setActiveExpensesTab}
          onOpenInNewTab={openNewTab}
          onLogout={onLogout}
        />

        <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          <ChromeTabBar
            tabs={tabs}
            activeTabId={activeTab.id}
            onSelectTab={selectTab}
            onCloseTab={closeTab}
            onNewTab={() => openNewTab('new-tab')}
            onReorderTabs={setTabs}
          />

          <div className="flex-1 min-h-0 w-full flex overflow-hidden relative">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${activeTab.id}-${activeTab.view}`}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="flex-1 min-w-0 h-full flex overflow-hidden"
              >
                {activeTab.view === 'new-tab' && (
                  <NewTabLaunchpad
                    onToggleSidebar={handleToggleSidebar}
                    onNavigate={(view) => {
                      updateActiveTab({ view });
                    }}
                  />
                )}

                {activeTab.view === 'dashboard' && (
                  <DashboardPage
                    onViewOrder={setInvoiceOrder}
                    onToggleSidebar={handleToggleSidebar}
                    onNavigateOrders={() => setActiveView('orders')}
                    onNavigateMenu={() => setActiveView('menu')}
                    onNavigateTokens={() => setActiveView('tokenization')}
                  />
                )}

                {activeTab.view === 'billing' && (
                  <>
                    <ItemsGrid
                      activeCategory={activeTab.category}
                      setActiveCategory={setActiveCategory}
                      onToggleSidebar={handleToggleSidebar}
                      collapsed={collapsed}
                      onViewOrder={setInvoiceOrder}
                      onOpenParcelConfig={() =>
                        updateActiveTab({
                          view: 'tokenization',
                          tokenFilter: 'parcel',
                        })
                      }
                    />
                    <CartPanel
                      onGenerateInvoice={handleGenerateInvoice}
                      onPreviewOrder={setInvoiceOrder}
                    />
                  </>
                )}

                {activeTab.view === 'tokenization' && (
                  <TokenizationPage
                    activeFilter={activeTab.tokenFilter || 'all'}
                    setActiveFilter={setActiveTokenFilter}
                    onNavigateToBilling={() => openNewTab('billing')}
                    onViewOrder={setInvoiceOrder}
                    onToggleSidebar={handleToggleSidebar}
                    collapsed={collapsed}
                  />
                )}

                {activeTab.view === 'orders' && (
                  <LiveOrdersPage
                    onViewOrder={setInvoiceOrder}
                    onToggleSidebar={handleToggleSidebar}
                    collapsed={collapsed}
                    onEditOrder={() => setActiveView('billing')}
                  />
                )}

                {activeTab.view === 'expenses' && (
                  <ExpensesPage
                    activeSubTab={activeTab.expensesTab || 'dashboard'}
                    setActiveSubTab={setActiveExpensesTab}
                    onToggleSidebar={handleToggleSidebar}
                  />
                )}

                {activeTab.view === 'insights' && (
                  <InsightsPage
                    onViewOrder={setInvoiceOrder}
                    onToggleSidebar={handleToggleSidebar}
                    collapsed={collapsed}
                  />
                )}

                {activeTab.view === 'menu' && (
                  <MenuInventoryPage
                    onToggleSidebar={handleToggleSidebar}
                    collapsed={collapsed}
                  />
                )}

                {activeTab.view === 'staff' && (
                  <StaffManagementPage
                    onToggleSidebar={handleToggleSidebar}
                    collapsed={collapsed}
                  />
                )}

                {activeTab.view === 'settings' && (
                  <SettingsPage
                    onToggleSidebar={handleToggleSidebar}
                    collapsed={collapsed}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {invoiceOrder && (
        <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      )}
      <TableHoldModal />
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
