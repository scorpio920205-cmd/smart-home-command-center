import { Thermometer, Droplets, DoorOpen, DoorClosed, Activity, Battery, Flame } from 'lucide-react';
import type { SmartEntity } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { GlassCard } from '@/components/ui/GlassCard';
import { cn, getAreaName } from '@/lib/utils';

interface SensorCardProps {
  entity: SmartEntity;
  showArea?: boolean;
}

export function SensorCard({ entity, showArea = true }: SensorCardProps) {
  const { areas, openEntityDetail } = useHome();
  const deviceClass = entity.attributes.deviceClass;
  const isBinary = entity.deviceType === 'binary_sensor';
  const isAlert =
    isBinary && entity.state === 'on' && (deviceClass === 'door' || deviceClass === 'smoke');
  const isActive = isBinary && entity.state === 'on';

  const Icon =
    deviceClass === 'smoke'
      ? Flame
      : deviceClass === 'temperature'
        ? Thermometer
        : deviceClass === 'humidity'
          ? Droplets
          : deviceClass === 'door'
            ? isActive
              ? DoorOpen
              : DoorClosed
            : Activity;

  const valueText = isBinary
    ? deviceClass === 'smoke'
      ? isActive
        ? '偵測到煙霧！'
        : '正常'
      : deviceClass === 'door'
        ? isActive
          ? '已開啟'
          : '已關閉'
        : isActive
          ? '偵測到有人'
          : '無人移動'
    : `${entity.state}${entity.attributes.unit ?? ''}`;

  return (
    <GlassCard
      interactive
      onClick={() => openEntityDetail(entity.entityId)}
      className={cn(
        'rounded-3xl p-3.5 flex items-center justify-between gap-3',
        isAlert && 'border-amber-500/40 bg-amber-500/10'
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
            isAlert
              ? 'bg-amber-500/20 text-amber-500'
              : deviceClass === 'temperature'
                ? 'bg-rose-500/15 text-rose-500'
                : deviceClass === 'humidity'
                  ? 'bg-sky-500/15 text-sky-500'
                  : isActive
                    ? 'bg-emerald-500/20 text-emerald-500'
                    : 'bg-surface-subtle text-ink-muted'
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink truncate">{entity.friendlyName}</p>
          <p className="text-[11px] text-ink-muted truncate flex items-center gap-1.5">
            {showArea && <span>{getAreaName(entity.areaId, areas)}</span>}
            {entity.attributes.battery !== undefined && (
              <span className="inline-flex items-center gap-0.5 tabular-nums">
                · <Battery className="h-3 w-3" /> {entity.attributes.battery}%
              </span>
            )}
          </p>
        </div>
      </div>

      <span
        className={cn(
          'shrink-0 text-sm font-bold tabular-nums',
          isAlert
            ? 'text-amber-500'
            : isActive && isBinary
              ? 'text-emerald-500 dark:text-emerald-400'
              : 'text-ink'
        )}
      >
        {valueText}
      </span>
    </GlassCard>
  );
}
