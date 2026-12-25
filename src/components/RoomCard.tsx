import {
  Sofa,
  Utensils,
  Bed,
  Archive,
  BedDouble,
  Monitor,
  Route,
  Home,
  Wind,
  BookOpen,
  DoorClosed,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Lightbulb,
  Thermometer,
  Droplets,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { AreaModel, SmartEntity } from '@/types/smartHome';
import { GlassCard } from '@/components/ui/GlassCard';
import { cn } from '@/lib/utils';

const AREA_ICONS = {
  sofa: Sofa,
  utensils: Utensils,
  bed: Bed,
  archive: Archive,
  'bed-double': BedDouble,
  monitor: Monitor,
  route: Route,
  home: Home,
  wind: Wind,
  'book-open': BookOpen,
  'door-closed': DoorClosed,
};

interface RoomCardProps {
  area: AreaModel;
  entities: SmartEntity[];
  hasNas?: boolean;
  nasLabel?: string;
  onSelect: (areaId: string) => void;
  editMode?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  isHidden?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onToggleHide?: () => void;
}

export function RoomCard({
  area,
  entities,
  hasNas = false,
  nasLabel,
  onSelect,
  editMode = false,
  isFirst = false,
  isLast = false,
  isHidden = false,
  onMoveUp,
  onMoveDown,
  onToggleHide,
}: RoomCardProps) {
  const Icon = AREA_ICONS[area.icon] ?? Home;
  const lights = entities.filter((e) => e.deviceType === 'light');
  const activeLights = lights.filter((e) => e.state === 'on').length;
  const tempSensor = entities.find((e) => e.attributes.deviceClass === 'temperature');
  const humSensor = entities.find((e) => e.attributes.deviceClass === 'humidity');
  const onlineCount = entities.filter((e) => e.availability === 'online').length + (hasNas ? 1 : 0);
  const totalCount = entities.length + (hasNas ? 1 : 0);
  const offlineCount = entities.filter((e) => e.availability === 'unavailable').length;

  const deviceNames = [
    ...entities.map((e) => e.friendlyName),
    ...(hasNas && nasLabel ? [nasLabel] : []),
  ];

  return (
    <GlassCard
      interactive={!editMode}
      onClick={() => {
        if (!editMode) onSelect(area.areaId);
      }}
      className={cn(
        'rounded-bubble p-4 space-y-3.5 transition-opacity',
        activeLights > 0 && !isHidden && 'border-amber-400/25',
        editMode && 'border-sky-500/35 ring-1 ring-sky-500/15',
        isHidden && 'opacity-50'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors',
              activeLights > 0
                ? 'bg-amber-400/20 text-amber-500 dark:text-amber-400'
                : 'bg-surface-subtle text-ink-muted'
            )}
          >
            <Icon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-ink truncate">{area.name}</h3>
            <p className="text-xs text-ink-muted truncate">{area.description}</p>
          </div>
        </div>

        {editMode ? (
          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              disabled={isFirst}
              onClick={onMoveUp}
              aria-label={`上移 ${area.name}`}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-subtle border border-border/10 text-ink hover:bg-surface-elevated disabled:opacity-30"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={isLast}
              onClick={onMoveDown}
              aria-label={`下移 ${area.name}`}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-subtle border border-border/10 text-ink hover:bg-surface-elevated disabled:opacity-30"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleHide}
              aria-label={isHidden ? `顯示 ${area.name}` : `隱藏 ${area.name}`}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full border transition-colors',
                isHidden
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-500'
                  : 'bg-surface-subtle border-border/10 text-ink-muted hover:text-ink'
              )}
            >
              {isHidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        ) : (
          <ChevronRight className="h-5 w-5 text-ink-muted shrink-0 mt-1" />
        )}
      </div>

      {/* Quick status badges */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {lights.length > 0 && (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium',
              activeLights > 0
                ? 'bg-amber-400/15 text-amber-600 dark:text-amber-400'
                : 'bg-surface-subtle text-ink-muted'
            )}
          >
            <Lightbulb className="h-3.5 w-3.5" />
            {activeLights}/{lights.length} 盞開啟
          </span>
        )}

        {tempSensor && (
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2.5 py-1 text-ink tabular-nums">
            <Thermometer className="h-3.5 w-3.5 text-rose-500" />
            {tempSensor.state}°C
          </span>
        )}

        {humSensor && (
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2.5 py-1 text-ink tabular-nums">
            <Droplets className="h-3.5 w-3.5 text-sky-500" />
            {humSensor.state}%
          </span>
        )}
      </div>

      {/* Compact preview pills of all devices in this room */}
      {deviceNames.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {deviceNames.slice(0, 5).map((name, idx) => (
            <span
              key={`${name}-${idx}`}
              className="rounded-full bg-surface-subtle/85 border border-border/10 px-2 py-0.5 text-[10px] text-ink-muted max-w-[140px] truncate"
            >
              {name}
            </span>
          ))}
          {deviceNames.length > 5 && (
            <span className="rounded-full bg-surface-subtle/60 px-2 py-0.5 text-[10px] text-ink-muted">
              +{deviceNames.length - 5}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-border/10 pt-2.5 text-[11px] text-ink-muted">
        <span>
          在線 {onlineCount} / {totalCount} 台設備
        </span>
        {offlineCount > 0 ? (
          <span className="font-medium text-rose-500">{offlineCount} 台離線</span>
        ) : totalCount === 0 ? (
          <span className="text-ink-muted">尚無裝置</span>
        ) : (
          <span className="text-emerald-500 font-medium">全部正常</span>
        )}
      </div>
    </GlassCard>
  );
}
