import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Home,
  LayoutGrid,
  Lightbulb,
  Cpu,
  ShieldCheck,
  Server,
  Sparkles,
  Sun,
  Moon,
  MoreHorizontal,
  X,
} from 'lucide-react';
import type { NavTabId } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { ConnectionStatus } from '@/components/ConnectionStatus';
import { cn } from '@/lib/utils';

export const NAV_ITEMS: Array<{
  id: NavTabId;
  label: string;
  shortLabel: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: '首頁總覽', shortLabel: '首頁', icon: Home },
  { id: 'rooms', label: '房間控制', shortLabel: '房間', icon: LayoutGrid },
  { id: 'lighting', label: '燈光控制', shortLabel: '燈光', icon: Lightbulb },
  { id: 'devices', label: '智慧家電', shortLabel: '家電', icon: Cpu },
  { id: 'security', label: '居家安全', shortLabel: '安全', icon: ShieldCheck },
  { id: 'system', label: 'NAS 與系統', shortLabel: '系統', icon: Server },
  { id: 'automation', label: '情境與自動化', shortLabel: '自動化', icon: Sparkles },
];

interface GlobalNavigationProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
}

export function GlobalNavigation({ activeTab, onSelectTab }: GlobalNavigationProps) {
  const { theme, toggleTheme } = useHome();
  const [moreOpen, setMoreOpen] = useState(false);

  const primaryMobile = NAV_ITEMS.slice(0, 4);
  const secondaryMobile = NAV_ITEMS.slice(4);
  const isSecondaryActive = secondaryMobile.some((item) => item.id === activeTab);

  return (
    <>
      {/* Desktop & Tablet Sidebar */}
      <aside className="hidden md:flex md:w-[80px] lg:w-[252px] shrink-0 flex-col justify-between border-r border-border/10 glass-surface sticky top-0 h-dvh p-3 lg:p-4 z-30">
        <div className="space-y-6">
          {/* Brand Header */}
          <div className="flex items-center gap-3 px-1">
            <img
              src="/icon.svg"
              alt="智慧家庭指揮中心"
              className="h-10 w-10 rounded-2xl shrink-0 shadow-sm"
            />
            <div className="hidden lg:block min-w-0">
              <h1 className="text-sm font-bold text-ink leading-tight truncate">
                智慧家庭指揮中心
              </h1>
              <p className="text-[11px] text-ink-muted truncate">
                Command Center
              </p>
            </div>
          </div>

          {/* Nav List */}
          <nav className="space-y-1.5" aria-label="主導覽">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  title={item.label}
                  className={cn(
                    'relative flex w-full items-center justify-center lg:justify-start gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors',
                    active
                      ? 'text-ink'
                      : 'text-ink-muted hover:text-ink hover:bg-surface-subtle/60'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-2xl bg-sky-500/15 border border-sky-500/25 dark:bg-sky-400/15 dark:border-sky-400/25"
                    />
                  )}
                  <Icon
                    className={cn(
                      'relative z-10 h-5 w-5 shrink-0',
                      active ? 'text-sky-500 dark:text-sky-400' : ''
                    )}
                  />
                  <span className="relative z-10 hidden lg:inline truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Controls */}
        <div className="space-y-3">
          <div className="hidden lg:block">
            <ConnectionStatus showOfflineToggle />
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center justify-center lg:justify-between gap-2 rounded-2xl border border-border/10 bg-surface-subtle/60 px-3 py-2.5 text-xs font-medium text-ink hover:bg-surface-subtle transition-colors"
            title="切換深色/淺色模式"
          >
            <span className="hidden lg:inline">
              {theme === 'dark' ? '深色模式' : '淺色模式'}
            </span>
            {theme === 'dark' ? (
              <Moon className="h-4 w-4 text-sky-400 shrink-0" />
            ) : (
              <Sun className="h-4 w-4 text-amber-500 shrink-0" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="行動版導覽"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 glass-surface-strong border-t border-border/10 px-2 pt-1.5 pb-safe"
      >
        <div className="grid grid-cols-5 gap-1">
          {primaryMobile.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 min-h-[52px] transition-colors',
                  active
                    ? 'bg-sky-500/15 text-sky-500 dark:text-sky-400'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-medium">{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 min-h-[52px] transition-colors',
              isSecondaryActive || moreOpen
                ? 'bg-sky-500/15 text-sky-500 dark:text-sky-400'
                : 'text-ink-muted hover:text-ink'
            )}
          >
            <MoreHorizontal className="h-5 w-5" />
            <span className="text-[11px] font-medium">更多</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      <AnimatePresence>
        {moreOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex items-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setMoreOpen(false)}
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="relative w-full rounded-t-[2rem] glass-surface-strong p-5 pb-safe space-y-4 border-t border-border/15"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-ink">更多功能</h2>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className="rounded-full p-2 text-ink-muted hover:bg-surface-subtle hover:text-ink"
                  aria-label="關閉選單"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {secondaryMobile.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        setMoreOpen(false);
                      }}
                      className={cn(
                        'flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm font-medium border transition-colors',
                        active
                          ? 'bg-sky-500/15 border-sky-500/30 text-sky-500 dark:text-sky-400'
                          : 'bg-surface-subtle/60 border-border/10 text-ink hover:bg-surface-subtle'
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <ConnectionStatus showOfflineToggle />
              <button
                type="button"
                onClick={toggleTheme}
                className="flex w-full items-center justify-between rounded-2xl border border-border/10 bg-surface-subtle/60 px-4 py-3 text-sm font-medium text-ink"
              >
                <span>外觀主題</span>
                <span className="flex items-center gap-2 text-ink-muted">
                  {theme === 'dark' ? '深色模式' : '淺色模式'}
                  {theme === 'dark' ? (
                    <Moon className="h-4 w-4 text-sky-400" />
                  ) : (
                    <Sun className="h-4 w-4 text-amber-500" />
                  )}
                </span>
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
