import { Server, CheckCircle2, AlertTriangle, Sparkles } from 'lucide-react';
import type { HASystemMetrics } from '@/types/smartHome';
import { GlassCard } from '@/components/ui/GlassCard';

export function SystemStatusCard({ system }: { system: HASystemMetrics }) {
  return (
    <GlassCard className="rounded-bubble p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
            <Server className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">Home Assistant</p>
            <p className="text-[11px] text-ink-muted">
              版本 {system.version} · {system.timezone}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
          <CheckCircle2 className="h-3 w-3" />
          {system.status}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-2xl bg-surface-subtle/70 p-3">
          <p className="text-[11px] text-ink-muted">區域 Areas</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-ink">{system.areaCount}</p>
        </div>
        <div className="rounded-2xl bg-surface-subtle/70 p-3">
          <p className="text-[11px] text-ink-muted">設備數</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-ink">{system.deviceCount}</p>
        </div>
        <div className="rounded-2xl bg-surface-subtle/70 p-3">
          <p className="text-[11px] text-ink-muted">Entities</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-ink">{system.entityCount}</p>
        </div>
        <div className="rounded-2xl bg-surface-subtle/70 p-3">
          <p className="text-[11px] text-ink-muted">自動化</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-ink">{system.automationCount}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 text-rose-500 font-medium">
          <AlertTriangle className="h-3 w-3" />
          離線 {system.unavailableCount}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-600 dark:text-amber-400 font-medium">
          未知狀態 {system.unknownCount}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2.5 py-1 text-ink-muted">
          <Sparkles className="h-3 w-3" />
          MCP Server：{system.mcpEnabled ? '已啟用' : '尚未啟用'}
        </span>
      </div>

      <p className="text-[11px] text-ink-muted leading-relaxed">{system.note}</p>
    </GlassCard>
  );
}
