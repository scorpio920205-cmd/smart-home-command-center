import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sun, Moon, WifiOff } from 'lucide-react';
import type { NavTabId } from '@/types/smartHome';
import { HomeProvider, useHome } from '@/context/HomeContext';
import { GlobalNavigation, NAV_ITEMS } from '@/components/GlobalNavigation';
import { ConnectionStatus } from '@/components/ConnectionStatus';
import { DeviceDetailPopup } from '@/components/DeviceDetailPopup';
import { AssistDrawer } from '@/components/AssistDrawer';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { HomePage } from '@/pages/HomePage';
import { RoomsPage } from '@/pages/RoomsPage';
import { LightingPage } from '@/pages/LightingPage';
import { DevicesPage } from '@/pages/DevicesPage';
import { SecurityPage } from '@/pages/SecurityPage';
import { SystemPage } from '@/pages/SystemPage';
import { AutomationPage } from '@/pages/AutomationPage';

function DashboardShell() {
  const [activeTab, setActiveTab] = useState<NavTabId>('home');
  const { theme, toggleTheme, isOffline } = useHome();

  const currentLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? '首頁總覽';

  const renderPage = () => {
    switch (activeTab) {
      case 'home':
        return <HomePage onNavigate={setActiveTab} />;
      case 'rooms':
        return <RoomsPage />;
      case 'lighting':
        return <LightingPage />;
      case 'devices':
        return <DevicesPage />;
      case 'security':
        return <SecurityPage />;
      case 'system':
        return <SystemPage />;
      case 'automation':
        return <AutomationPage />;
    }
  };

  return (
    <div className="min-h-dvh flex w-full">
      <GlobalNavigation activeTab={activeTab} onSelectTab={setActiveTab} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar for mobile / tablet & quick status */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 py-3 md:px-6 lg:hidden glass-surface border-b border-border/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icon.svg" alt="" className="h-8 w-8 rounded-xl md:hidden shrink-0" />
            <h1 className="text-sm font-bold text-ink truncate">{currentLabel}</h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ConnectionStatus compact />
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border/10 bg-surface-subtle text-ink"
              aria-label="切換深淺色模式"
            >
              {theme === 'dark' ? (
                <Moon className="h-4 w-4 text-sky-400" />
              ) : (
                <Sun className="h-4 w-4 text-amber-500" />
              )}
            </button>
          </div>
        </header>

        {/* Global offline banner */}
        {isOffline && (
          <div className="mx-4 mt-4 md:mx-6 lg:mx-8 flex items-center gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/15 px-4 py-2.5 text-xs font-medium text-amber-600 dark:text-amber-300">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>目前為離線模式：顯示最後快取資訊，所有設備控制已鎖定。</span>
          </div>
        )}

        {/* Main scrollable page area */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 pt-4 pb-28 md:px-6 md:py-6 lg:px-8 lg:py-7 min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="min-w-0"
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <DeviceDetailPopup />
      <AssistDrawer />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <HomeProvider>
      <DashboardShell />
    </HomeProvider>
  );
}
