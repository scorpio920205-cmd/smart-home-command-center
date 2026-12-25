import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, WifiOff, X } from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { cn } from '@/lib/utils';

export function ToastContainer() {
  const { toasts, dismissToast } = useHome();

  return (
    <div className="pointer-events-none fixed bottom-24 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 md:bottom-6 md:right-6">
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon =
            toast.variant === 'success'
              ? CheckCircle2
              : toast.variant === 'warning'
                ? WifiOff
                : toast.variant === 'error'
                  ? AlertCircle
                  : Info;
          const color =
            toast.variant === 'success'
              ? 'text-emerald-500'
              : toast.variant === 'warning'
                ? 'text-amber-500'
                : toast.variant === 'error'
                  ? 'text-rose-500'
                  : 'text-sky-500';
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-auto glass-surface-strong flex items-start gap-3 rounded-2xl p-3.5 shadow-lg"
            >
              <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', color)} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-ink-muted">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="rounded-full p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink"
                aria-label="關閉通知"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
