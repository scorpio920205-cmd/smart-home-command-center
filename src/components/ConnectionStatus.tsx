import { Wifi, WifiOff, FlaskConical, RefreshCw, AlertCircle } from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { cn, formatRelativeTime } from '@/lib/utils';

interface ConnectionStatusProps {
  compact?: boolean;
  showOfflineToggle?: boolean;
}

export function ConnectionStatus({
  compact = false,
  showOfflineToggle = false,
}: ConnectionStatusProps) {
  const {
    mode,
    switchMode,
    connectionState,
    connectionError,
    isOffline,
    setOfflinePreview,
    lastSynced,
  } = useHome();

  const statusMeta = isOffline
    ? {
        text:
          connectionState === 'reconnecting'
            ? '重新連線中...'
            : connectionState === 'error'
              ? 'HA 連線異常'
              : '離線（已鎖定控制）',
        Icon:
          connectionState === 'reconnecting'
            ? RefreshCw
            : connectionState === 'error'
              ? AlertCircle
              : WifiOff,
        tone: 'amber' as const,
      }
    : mode === 'mock'
      ? { text: 'Mock 展示模式', Icon: FlaskConical, tone: 'sky' as const }
      : connectionState === 'connecting'
        ? { text: '連線 HA 中...', Icon: RefreshCw, tone: 'sky' as const }
        : { text: '已連線至 HA', Icon: Wifi, tone: 'emerald' as const };

  const Icon = statusMeta.Icon;

  const badgeTone =
    statusMeta.tone === 'amber'
      ? 'border-amber-500/30 bg-amber-500/15 text-amber-500'
      : statusMeta.tone === 'sky'
        ? 'border-sky-500/30 bg-sky-500/15 text-sky-500'
        : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-500';

  if (compact) {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
          badgeTone
        )}
        title={connectionError || `最後同步：${formatRelativeTime(lastSynced)}`}
      >
        <Icon
          className={cn(
            'h-3.5 w-3.5 shrink-0',
            (connectionState === 'connecting' || connectionState === 'reconnecting') && 'animate-spin'
          )}
        />
        <span className="truncate">{statusMeta.text}</span>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/10 bg-surface-subtle/60 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              'h-2 w-2 rounded-full shrink-0',
              statusMeta.tone === 'amber'
                ? 'bg-amber-500'
                : statusMeta.tone === 'sky'
                  ? 'bg-sky-500 animate-pulse'
                  : 'bg-emerald-500'
            )}
          />
          <span className="text-xs font-semibold text-ink truncate">{statusMeta.text}</span>
        </div>
        <Icon
          className={cn(
            'h-3.5 w-3.5 shrink-0',
            statusMeta.tone === 'amber'
              ? 'text-amber-500'
              : statusMeta.tone === 'sky'
                ? 'text-sky-500'
                : 'text-emerald-500',
            (connectionState === 'connecting' || connectionState === 'reconnecting') && 'animate-spin'
          )}
        />
      </div>

      <p className="text-[11px] text-ink-muted leading-snug">
        {isOffline
          ? connectionError || '顯示最後快取資訊，裝置操作已停用。'
          : mode === 'mock'
            ? `Phase 2 展示資料 · ${formatRelativeTime(lastSynced)}`
            : `即時同步 · ${formatRelativeTime(lastSynced)}`}
      </p>

      {/* Mode Switch: Real HA vs Mock Prototype */}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-elevated/80 p-0.5 border border-border/10">
        <button
          type="button"
          onClick={() => switchMode('ha-live')}
          className={cn(
            'rounded-lg py-1 text-[11px] font-medium transition-colors',
            mode === 'ha-live'
              ? 'bg-emerald-500 text-white'
              : 'text-ink-muted hover:text-ink'
          )}
        >
          真實 HA
        </button>
        <button
          type="button"
          onClick={() => switchMode('mock')}
          className={cn(
            'rounded-lg py-1 text-[11px] font-medium transition-colors',
            mode === 'mock' ? 'bg-sky-500 text-white' : 'text-ink-muted hover:text-ink'
          )}
        >
          Mock 展示
        </button>
      </div>

      {showOfflineToggle && (
        <button
          type="button"
          onClick={() => setOfflinePreview(isOffline && connectionState === 'connected' ? false : !isOffline)}
          className={cn(
            'w-full rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors border',
            isOffline
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25'
              : 'bg-surface-elevated border-border/10 text-ink-muted hover:text-ink'
          )}
        >
          {isOffline ? '解除離線模擬' : '模擬離線狀態'}
        </button>
      )}
    </div>
  );
}
