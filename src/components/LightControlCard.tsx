import { Lightbulb, SlidersHorizontal, WifiOff } from 'lucide-react';
import type { SmartEntity } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { cn, getAreaName, rgbToCss } from '@/lib/utils';

interface LightControlCardProps {
  entity: SmartEntity;
  showArea?: boolean;
}

export function LightControlCard({ entity, showArea = true }: LightControlCardProps) {
  const { areas, isOffline, toggleEntity, setBrightness, openEntityDetail } = useHome();

  const isUnavailable = entity.availability === 'unavailable';
  const isOn = entity.state === 'on';
  const lightCaps = entity.supportedFeatures.light;
  const supportsBrightness = Boolean(lightCaps?.brightness);
  const brightness = entity.attributes.brightness ?? (isOn ? 100 : 0);
  const disabled = isOffline || isUnavailable;

  const activeColor = rgbToCss(entity.attributes.rgbColor, isOn ? 0.24 : 0);
  const iconColor = entity.attributes.rgbColor
    ? rgbToCss(entity.attributes.rgbColor, 1)
    : '#f59e0b';

  return (
    <div
      onClick={() => openEntityDetail(entity.entityId)}
      className={cn(
        'group relative overflow-hidden rounded-full glass-surface p-2 pr-3 shadow-glass-light dark:shadow-glass transition-all cursor-pointer select-none',
        isOn && 'border-amber-400/30',
        isUnavailable && 'border-rose-500/30 opacity-75'
      )}
    >
      {/* Bubble Card style progress fill behind slider */}
      {supportsBrightness && isOn && !isUnavailable && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 transition-all duration-150"
          style={{
            width: `${brightness}%`,
            background: activeColor,
          }}
        />
      )}

      {/* Subtle tint for on/off-only lights when on */}
      {!supportsBrightness && isOn && !isUnavailable && (
        <div className="pointer-events-none absolute inset-0 bg-amber-400/15" />
      )}

      <div className="relative z-10 flex items-center gap-3 min-h-[48px]">
        {/* Circular toggle button */}
        <button
          type="button"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            toggleEntity(entity.entityId);
          }}
          aria-label={`切換 ${entity.friendlyName}`}
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-all',
            disabled
              ? 'bg-surface-subtle border-border/10 text-ink-muted/50 cursor-not-allowed'
              : isOn
                ? 'bg-white/90 dark:bg-slate-900/75 border-white/40 shadow-sm'
                : 'bg-surface-subtle border-border/10 text-ink-muted hover:text-ink'
          )}
        >
          {isUnavailable ? (
            <WifiOff className="h-5 w-5 text-rose-500" />
          ) : (
            <Lightbulb
              className="h-5 w-5 transition-colors"
              style={isOn ? { color: iconColor } : undefined}
            />
          )}
        </button>

        {/* Name & status */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-ink truncate">{entity.friendlyName}</p>
            {!supportsBrightness && (
              <span className="hidden sm:inline shrink-0 rounded-full bg-surface-subtle/90 px-2 py-0.5 text-[10px] text-ink-muted border border-border/10">
                僅開關
              </span>
            )}
          </div>
          <p className="text-xs text-ink-muted truncate">
            {showArea ? `${getAreaName(entity.areaId, areas)} · ` : ''}
            {entity.brand}
            {entity.attributes.colorTempK && isOn && !entity.attributes.rgbColor
              ? ` · ${entity.attributes.colorTempK}K`
              : ''}
          </p>
        </div>

        {/* Right brightness readout or controls */}
        <div className="flex items-center gap-2 shrink-0">
          {supportsBrightness && (
            <span className="text-xs font-semibold tabular-nums text-ink w-9 text-right">
              {isOn ? `${brightness}%` : '關'}
            </span>
          )}
          {!supportsBrightness && (
            <span className="text-xs font-medium text-ink-muted pr-1">
              {isOn ? '開' : '關'}
            </span>
          )}
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-subtle/80 text-ink-muted group-hover:text-ink transition-colors"
            aria-hidden="true"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>

      {/* Transparent overlay range input for quick brightness drag */}
      {supportsBrightness && !disabled && (
        <input
          type="range"
          min={0}
          max={100}
          value={isOn ? brightness : 0}
          aria-label={`${entity.friendlyName} 亮度`}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => setBrightness(entity.entityId, Number(e.target.value))}
          className="absolute inset-y-0 left-14 right-12 z-20 cursor-ew-resize opacity-0"
        />
      )}
    </div>
  );
}
