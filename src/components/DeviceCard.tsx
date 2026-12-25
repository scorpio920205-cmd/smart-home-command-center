import { Plug, Lock, Unlock, Camera, ShieldAlert, WifiOff, Power, Battery, Eye } from 'lucide-react';
import type { SmartEntity } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { GlassCard } from '@/components/ui/GlassCard';
import { cn, getAreaName, LG_STATUS_LABELS } from '@/lib/utils';

interface DeviceCardProps {
  entity: SmartEntity;
  showArea?: boolean;
}

export function DeviceCard({ entity, showArea = true }: DeviceCardProps) {
  const { areas, isOffline, toggleEntity, openEntityDetail } = useHome();

  const isUnavailable = entity.availability === 'unavailable';
  const isLock = entity.deviceType === 'lock';
  const isOn = entity.state === 'on' || entity.state === 'locked' || entity.state === 'playing';
  const canToggle = Boolean(entity.supportedFeatures.onOff || entity.supportedFeatures.lockControl);
  const disabled = isOffline || isUnavailable;

  const Icon = isLock
    ? entity.state === 'locked'
      ? Lock
      : Unlock
    : entity.deviceType === 'camera'
      ? Camera
      : entity.deviceType === 'alarm_control_panel'
        ? ShieldAlert
        : Plug;

  const extraParts: string[] = [];
  if (entity.attributes.currentStatus) {
    extraParts.push(LG_STATUS_LABELS[entity.attributes.currentStatus] ?? entity.attributes.currentStatus);
  }
  if (entity.attributes.cycles !== undefined) {
    extraParts.push(`累計 ${entity.attributes.cycles} 次`);
  }
  if (entity.attributes.todayKwh !== undefined && entity.attributes.todayKwh > 0) {
    extraParts.push(`今日 ${entity.attributes.todayKwh} kWh`);
  }
  if (entity.attributes.fridgeTempC !== undefined) {
    extraParts.push(`冷藏 ${entity.attributes.fridgeTempC}°C`);
  }
  if (entity.attributes.freshAirFilter) {
    extraParts.push(`新風 ${entity.attributes.freshAirFilter}`);
  }

  const stateLabel = isUnavailable
    ? '離線（Unavailable）'
    : isLock
      ? entity.state === 'locked'
        ? '已上鎖'
        : '已解鎖'
      : entity.deviceType === 'camera'
        ? entity.state === 'idle'
          ? '待機中'
          : entity.state
        : extraParts.length > 0
          ? extraParts.join(' · ')
          : entity.state === 'on'
            ? entity.attributes.powerW !== undefined
              ? `開啟 · ${entity.attributes.powerW} W`
              : '開啟'
            : '關閉';

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isLock && entity.state === 'locked') {
      if (!window.confirm(`確定要解鎖開門「${entity.friendlyName}」嗎？`)) return;
    }
    toggleEntity(entity.entityId);
  };

  return (
    <GlassCard
      interactive
      onClick={() => openEntityDetail(entity.entityId)}
      className={cn(
        'flex items-center justify-between gap-3 rounded-3xl p-3.5',
        isUnavailable && 'border-rose-500/25 bg-rose-500/5 opacity-80',
        !isUnavailable && isOn && 'border-emerald-500/25 bg-emerald-500/[0.06]'
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors',
            isUnavailable
              ? 'bg-rose-500/15 text-rose-500'
              : isOn
                ? 'bg-emerald-500/20 text-emerald-500 dark:text-emerald-400'
                : 'bg-surface-subtle text-ink-muted'
          )}
        >
          {isUnavailable ? <WifiOff className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink truncate">{entity.friendlyName}</p>
          <p className="text-xs text-ink-muted truncate flex items-center gap-1.5">
            <span>
              {showArea ? `${getAreaName(entity.areaId, areas)} · ` : ''}
              {entity.brand}
            </span>
            {entity.attributes.battery !== undefined && (
              <span className="inline-flex items-center gap-0.5 tabular-nums">
                · <Battery className="h-3 w-3" /> {entity.attributes.battery}%
              </span>
            )}
          </p>
          <p
            className={cn(
              'mt-0.5 text-[11px] font-medium truncate',
              isUnavailable
                ? 'text-rose-500'
                : isOn
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-ink-muted'
            )}
          >
            {stateLabel}
          </p>
        </div>
      </div>

      {canToggle ? (
        isLock ? (
          <button
            type="button"
            disabled={disabled}
            onClick={handleToggle}
            className={cn(
              'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all',
              disabled
                ? 'border-border/10 bg-surface-subtle text-ink-muted/50 cursor-not-allowed'
                : entity.state === 'locked'
                  ? 'border-amber-500/40 bg-amber-500 text-white hover:bg-amber-600'
                  : 'border-emerald-500/40 bg-emerald-500 text-white hover:bg-emerald-600'
            )}
          >
            {entity.state === 'locked' ? (
              <>
                <Unlock className="h-3.5 w-3.5" /> 解鎖開門
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" /> 上鎖
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={handleToggle}
            aria-label={`切換 ${entity.friendlyName}`}
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all',
              disabled
                ? 'border-border/10 bg-surface-subtle text-ink-muted/50 cursor-not-allowed'
                : isOn
                  ? 'border-emerald-500/40 bg-emerald-500 text-white hover:bg-emerald-600'
                  : 'border-border/15 bg-surface-subtle text-ink-muted hover:text-ink hover:bg-surface-elevated'
            )}
          >
            <Power className="h-4 w-4" />
          </button>
        )
      ) : (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-subtle px-2.5 py-1 text-[10px] font-medium text-ink-muted border border-border/10">
          <Eye className="h-3 w-3" /> 僅檢視
        </span>
      )}
    </GlassCard>
  );
}
