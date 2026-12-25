import { useEffect, useState } from 'react';
import { Fan, Droplets, Snowflake, Minus, Plus, Power, Flame, Wind, Timer } from 'lucide-react';
import type { SmartEntity } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { GlassCard } from '@/components/ui/GlassCard';
import { BubbleSlider } from '@/components/ui/BubbleSlider';
import { cn, formatCountdown, getAreaName, HVAC_MODE_LABELS } from '@/lib/utils';

interface ClimateCardProps {
  entity: SmartEntity;
  showArea?: boolean;
}

export function ClimateCard({ entity, showArea = true }: ClimateCardProps) {
  const {
    areas,
    isOffline,
    timers,
    toggleEntity,
    setClimateTemp,
    setHumidifierHumidity,
    setFanSpeed,
    openEntityDetail,
  } = useHome();
  const activeTimer = timers[entity.entityId];
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!activeTimer) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [activeTimer]);
  const isUnavailable = entity.availability === 'unavailable';
  const disabled = isOffline || isUnavailable;
  const isClimate = entity.deviceType === 'climate';
  const isFan = entity.deviceType === 'fan';
  const isHumidifier = entity.deviceType === 'humidifier';
  const isActive = entity.state !== 'off' && !isUnavailable;

  const Icon = isFan
    ? Fan
    : isHumidifier
      ? Droplets
      : entity.state === 'heat'
        ? Flame
        : entity.state === 'fan_only'
          ? Wind
          : Snowflake;

  const accentBg = isActive
    ? entity.state === 'heat'
      ? 'border-amber-500/30 bg-amber-500/[0.06]'
      : 'border-sky-500/30 bg-sky-500/[0.06]'
    : '';

  return (
    <GlassCard
      interactive
      onClick={() => openEntityDetail(entity.entityId)}
      className={cn('rounded-3xl p-4 space-y-3', accentBg)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
              isActive
                ? entity.state === 'heat'
                  ? 'bg-amber-500/20 text-amber-500'
                  : 'bg-sky-500/20 text-sky-500 dark:text-sky-400'
                : 'bg-surface-subtle text-ink-muted'
            )}
          >
            <Icon className={cn('h-5 w-5', isFan && isActive && 'animate-[spin_6s_linear_infinite]')} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink truncate">{entity.friendlyName}</p>
            <p className="text-xs text-ink-muted truncate">
              {showArea ? `${getAreaName(entity.areaId, areas)} · ` : ''}
              {entity.brand}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            toggleEntity(entity.entityId);
          }}
          aria-label={`切換 ${entity.friendlyName}`}
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors',
            disabled
              ? 'border-border/10 bg-surface-subtle text-ink-muted/50 cursor-not-allowed'
              : isActive
                ? 'border-sky-500/40 bg-sky-500 text-white hover:bg-sky-600'
                : 'border-border/15 bg-surface-subtle text-ink-muted hover:text-ink'
          )}
        >
          <Power className="h-4 w-4" />
        </button>
      </div>

      {/* Climate temp stepper */}
      {isClimate && (
        <div className="flex items-center justify-between gap-2 pt-1">
          <div>
            <p className="text-[11px] text-ink-muted">
              {HVAC_MODE_LABELS[entity.state] ?? entity.state} · 室內 {entity.attributes.currentTemp ?? '--'}°C
            </p>
            <p className="text-2xl font-bold tabular-nums text-ink">
              {isActive ? `${entity.attributes.targetTemp ?? '--'}°C` : '已關閉'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={disabled || !isActive}
              onClick={(e) => {
                e.stopPropagation();
                setClimateTemp(entity.entityId, (entity.attributes.targetTemp ?? 24) - 1);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border/15 bg-surface-subtle text-ink hover:bg-surface-elevated disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="降低溫度"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={disabled || !isActive}
              onClick={(e) => {
                e.stopPropagation();
                setClimateTemp(entity.entityId, (entity.attributes.targetTemp ?? 24) + 1);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border/15 bg-surface-subtle text-ink hover:bg-surface-elevated disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="提高溫度"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Fan / Air purifier speed & PM2.5 */}
      {isFan && (
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap gap-2 text-[11px]">
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-medium text-emerald-600 dark:text-emerald-400">
              PM2.5 {entity.attributes.pm25 ?? '--'} µg/m³
            </span>
            <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-ink-muted">
              濾網 {entity.attributes.filterLife ?? '--'}%
            </span>
            {entity.attributes.oscillating && (
              <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-sky-500 dark:text-sky-400">
                擺頭中
              </span>
            )}
          </div>
          {entity.supportedFeatures.fanSpeed && (
            <BubbleSlider
              label="風速"
              valueText={isActive ? `${entity.attributes.fanSpeed ?? 0}%` : '關閉'}
              value={isActive ? (entity.attributes.fanSpeed ?? 0) : 0}
              disabled={disabled}
              fillColor="bg-sky-400/40"
              onChange={(val) => setFanSpeed(entity.entityId, val)}
            />
          )}
        </div>
      )}

      {/* Dehumidifier */}
      {isHumidifier && (
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-ink-muted">
                {entity.attributes.hvacMode ? (HVAC_MODE_LABELS[entity.attributes.hvacMode] ?? entity.attributes.hvacMode) : '除濕'}
                {' · '}目前濕度 {entity.attributes.currentTemp ?? '--'}%
              </p>
              <p className="text-2xl font-bold tabular-nums text-ink">
                {isActive ? `目標 ${entity.attributes.targetTemp ?? '--'}%` : '已關機'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={disabled || !isActive}
                onClick={(e) => {
                  e.stopPropagation();
                  setHumidifierHumidity(entity.entityId, (entity.attributes.targetTemp ?? 50) - 5);
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border/15 bg-surface-subtle text-ink hover:bg-surface-elevated disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="降低目標濕度"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={disabled || !isActive}
                onClick={(e) => {
                  e.stopPropagation();
                  setHumidifierHumidity(entity.entityId, (entity.attributes.targetTemp ?? 50) + 5);
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border/15 bg-surface-subtle text-ink hover:bg-surface-elevated disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="提高目標濕度"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-t border-border/10 pt-2">
            {activeTimer ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-medium text-amber-600 dark:text-amber-300">
                <Timer className="h-3 w-3" /> {formatCountdown(activeTimer.endTimeIso, nowMs)}後自動關機
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-ink-muted">
                <Timer className="h-3 w-3" /> 未設定定時關機
              </span>
            )}
            <span className="text-sky-500 font-medium">點擊設定定時關機與模式</span>
          </div>
        </div>
      )}
    </GlassCard>
  );
}
