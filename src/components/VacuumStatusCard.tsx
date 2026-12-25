import {
  Bot,
  Battery,
  BatteryCharging,
  Clock,
  AlertTriangle,
  ChevronRight,
  MapPin,
} from 'lucide-react';
import type { SmartEntity } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { GlassCard } from '@/components/ui/GlassCard';
import { cn, formatRelativeTime, getAreaName, VACUUM_STATE_LABELS } from '@/lib/utils';

interface VacuumStatusCardProps {
  entity: SmartEntity;
  showArea?: boolean;
}

export function VacuumStatusCard({ entity, showArea = true }: VacuumStatusCardProps) {
  const { areas, openEntityDetail } = useHome();
  const stateText = VACUUM_STATE_LABELS[entity.state] ?? entity.state;
  const battery = entity.attributes.battery;
  const charging = Boolean(entity.attributes.charging);
  const fault = Boolean(entity.attributes.fault);
  const mopDryingSec = entity.attributes.mopDryingSec;
  const schedules = entity.attributes.schedules ?? 0;
  const roomSwitches = entity.attributes.roomSwitches ?? [];
  const selectedRoomsCount = roomSwitches.filter((r) => r.state === 'on').length;

  return (
    <GlassCard
      interactive
      onClick={() => openEntityDetail(entity.entityId)}
      className={cn(
        'rounded-3xl p-4 space-y-3',
        fault && 'border-rose-500/35 bg-rose-500/[0.06]',
        entity.state === 'cleaning' && 'border-emerald-500/30 bg-emerald-500/[0.05]'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
              fault
                ? 'bg-rose-500/20 text-rose-500'
                : entity.state === 'cleaning'
                  ? 'bg-emerald-500/20 text-emerald-500'
                  : 'bg-sky-500/15 text-sky-500 dark:text-sky-400'
            )}
          >
            <Bot className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink truncate">{entity.friendlyName}</p>
            <p className="text-xs text-ink-muted truncate">
              {showArea ? `${getAreaName(entity.areaId, areas)} · ` : ''}
              {entity.brand}
            </p>
          </div>
        </div>

        <span
          className={cn(
            'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium',
            fault
              ? 'bg-rose-500/15 text-rose-500'
              : entity.state === 'cleaning'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-surface-subtle text-ink'
          )}
        >
          {stateText}
        </span>
      </div>

      {/* Battery + Time / Room */}
      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-2xl bg-surface-subtle/75 p-2.5 flex items-center gap-2">
          {charging ? (
            <BatteryCharging className="h-4 w-4 text-emerald-500 shrink-0" />
          ) : (
            <Battery className="h-4 w-4 text-ink-muted shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-[10px] text-ink-muted">電量狀態</p>
            <p className="font-semibold tabular-nums text-ink truncate">
              {battery !== undefined ? `${battery}%` : '--'}
              {charging ? ' · 充電中' : ''}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-surface-subtle/75 p-2.5 flex items-center gap-2">
          <Clock className="h-4 w-4 text-sky-500 shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] text-ink-muted">排程 / 更新</p>
            <p className="font-semibold text-ink truncate">
              {mopDryingSec !== undefined
                ? `烘乾 ${Math.ceil(mopDryingSec / 60)} 分`
                : schedules > 0
                  ? `${schedules} 組排程`
                  : formatRelativeTime(entity.lastUpdated)}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted border-t border-border/10 pt-2">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3 w-3" />
          目前位置：{entity.attributes.currentRoom ? (VACUUM_STATE_LABELS[entity.attributes.currentRoom] ?? entity.attributes.currentRoom) : '未知'}
        </span>
        <span className="inline-flex items-center gap-1">
          {fault ? (
            <span className="text-rose-500 inline-flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" /> 異常警告
            </span>
          ) : (
            <span className="text-sky-500 font-medium inline-flex items-center gap-0.5">
              {selectedRoomsCount > 0 ? `已選 ${selectedRoomsCount} 間 · ` : ''}
              點擊展開分區控制 <ChevronRight className="h-3.5 w-3.5" />
            </span>
          )}
        </span>
      </div>
    </GlassCard>
  );
}
