import { HardDrive, Cpu, MemoryStick, Thermometer, ArrowDown, ArrowUp } from 'lucide-react';
import type { NASMetrics } from '@/types/smartHome';
import { GlassCard } from '@/components/ui/GlassCard';
import { cn } from '@/lib/utils';

interface NASStatusCardProps {
  nas: NASMetrics | null;
  compact?: boolean;
}

function MetricBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-ink-muted">{label}</span>
        <span className="font-semibold text-ink tabular-nums">{value}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
        <div
          className={cn('h-full rounded-full transition-all duration-300', color)}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  );
}

export function NASStatusCard({ nas, compact = false }: NASStatusCardProps) {
  if (!nas) {
    return (
      <GlassCard className="rounded-bubble p-4 space-y-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-subtle text-ink-muted">
            <HardDrive className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">Synology NAS</p>
            <p className="text-[11px] text-ink-muted">尚未加入 Synology DSM 整合</p>
          </div>
        </div>
        <p className="text-xs text-ink-muted leading-relaxed">
          請至 Home Assistant「設定 ➔ 裝置與服務」加入 Synology DSM 整合，即可顯示即時 CPU、記憶體與硬碟狀態。
        </p>
      </GlassCard>
    );
  }

  const storagePct =
    nas.storagePercent !== undefined
      ? Math.round(nas.storagePercent)
      : nas.storageTotalTb > 0
        ? Math.round((nas.storageUsedTb / nas.storageTotalTb) * 100)
        : 0;

  return (
    <GlassCard className="rounded-bubble p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-500 dark:text-sky-400">
            <HardDrive className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink truncate">{nas.model}</p>
            <p className="text-[11px] text-ink-muted truncate">
              {nas.ip ? `${nas.ip} · ` : ''}
              {nas.dsmVersion}
            </p>
          </div>
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium shrink-0',
            nas.status === 'healthy'
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              : 'bg-amber-500/15 text-amber-500'
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              nas.status === 'healthy' ? 'bg-emerald-500' : 'bg-amber-500'
            )}
          />
          {nas.status === 'healthy' ? '健康' : '注意'}
        </span>
      </div>

      <div className="space-y-2.5">
        <MetricBar label="CPU 使用率" value={nas.cpuPercent} color="bg-sky-500" />
        <MetricBar
          label={
            nas.memoryTotalGb > 0
              ? `記憶體 (${nas.memoryUsedGb}/${nas.memoryTotalGb} GB)`
              : '記憶體使用率'
          }
          value={nas.memoryPercent}
          color="bg-violet-500"
        />
        {(nas.storageTotalTb > 0 || storagePct > 0) && (
          <MetricBar
            label={
              nas.storageTotalTb > 0
                ? `Volume 1 (${nas.storageUsedTb}/${nas.storageTotalTb} TB)`
                : `Volume 1 已使用 (${nas.storageUsedTb} TB)`
            }
            value={storagePct}
            color="bg-emerald-500"
          />
        )}
      </div>

      {!compact && (
        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border/10 text-[11px]">
          <div className="flex items-center gap-1.5 text-ink-muted" title="平均磁碟溫度 / 系統溫度">
            <Thermometer className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span className="tabular-nums text-ink font-medium">
              {nas.diskTempC}°C
              {nas.systemTempC ? ` / ${nas.systemTempC}°C` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1 text-ink-muted">
            <ArrowDown className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span className="tabular-nums text-ink font-medium">{nas.networkDownMbps}</span>
            <span>Mb</span>
          </div>
          <div className="flex items-center gap-1 text-ink-muted">
            <ArrowUp className="h-3.5 w-3.5 text-sky-500 shrink-0" />
            <span className="tabular-nums text-ink font-medium">{nas.networkUpMbps}</span>
            <span>Mb</span>
          </div>
        </div>
      )}

      {!compact && nas.disks && nas.disks.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-2 border-t border-border/10">
          {nas.disks.map((disk) => (
            <div
              key={disk.name}
              className="flex items-center justify-between gap-1 rounded-xl bg-surface-subtle/70 px-2.5 py-1.5 text-[10px]"
            >
              <span className="text-ink-muted truncate">{disk.name}</span>
              <span
                className={cn(
                  'font-semibold tabular-nums shrink-0',
                  /normal/i.test(disk.status) ? 'text-emerald-500' : 'text-amber-500'
                )}
              >
                {disk.tempC}°C
              </span>
            </div>
          ))}
        </div>
      )}

      {!compact && (
        <div className="flex items-center justify-between text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <Cpu className="h-3 w-3" /> {nas.uptime}
          </span>
          <span className="inline-flex items-center gap-1">
            <MemoryStick className="h-3 w-3" /> {nas.history.length > 0 ? 'Mock 示意數據' : 'HA 即時資料'}
          </span>
        </div>
      )}
    </GlassCard>
  );
}
