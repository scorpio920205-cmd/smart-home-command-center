import { useEffect, useState } from 'react';
import {
  Droplets,
  Minus,
  Plus,
  Timer,
  Wind,
  Sparkles,
  VolumeX,
  Zap,
  Shirt,
  AlertTriangle,
  Gauge,
} from 'lucide-react';
import type { AutoOffTimer, SmartEntity } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { cn, formatCountdown, formatRelativeTime, HVAC_MODE_LABELS } from '@/lib/utils';

const TIMER_PRESETS = [1, 2, 4, 6, 8];
const HUMIDITY_PRESETS = [40, 50, 55, 60];

const MODE_ICONS: Record<string, typeof Droplets> = {
  smart_humidity: Sparkles,
  quiet_humidity: VolumeX,
  intensive_dry: Zap,
  rapid_humidity: Gauge,
  clothes_dry: Shirt,
  air_clean: Wind,
};

interface DehumidifierAppPanelProps {
  entity: SmartEntity;
  disabled: boolean;
  activeTimer?: AutoOffTimer;
}

export function DehumidifierAppPanel({
  entity,
  disabled,
  activeTimer,
}: DehumidifierAppPanelProps) {
  const {
    setHumidifierHumidity,
    setHumidifierMode,
    setAutoOffTimer,
    cancelAutoOffTimer,
    callRawService,
  } = useHome();

  const [customHours, setCustomHours] = useState(2);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!activeTimer) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  const isOn = entity.state !== 'off';
  const currentHum = entity.attributes.currentTemp;
  const targetHum = entity.attributes.targetTemp ?? 50;
  const actionState = entity.attributes.humidifierAction;

  const comfortLabel =
    currentHum === undefined
      ? null
      : currentHum >= 65
        ? { text: '偏潮濕', cls: 'bg-sky-500/15 text-sky-500' }
        : currentHum <= 40
          ? { text: '偏乾燥', cls: 'bg-amber-500/15 text-amber-500' }
          : { text: '舒適', cls: 'bg-emerald-500/15 text-emerald-500' };

  const formatEndClock = (iso: string) =>
    new Date(iso).toLocaleTimeString('zh-TW', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

  return (
    <div className="space-y-4">
      {/* LG ThinQ Style Hero Humidity Display */}
      <div
        className={cn(
          'rounded-3xl border p-4 sm:p-5 space-y-4 transition-colors',
          isOn
            ? 'border-sky-500/30 bg-gradient-to-br from-sky-500/15 via-surface-subtle/60 to-cyan-500/10'
            : 'border-border/10 bg-surface-subtle/70'
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-ink-muted">目前室內濕度</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-4xl font-bold tabular-nums text-ink">
                {currentHum ?? '--'}
                <span className="text-lg font-medium text-ink-muted">%</span>
              </span>
              {comfortLabel && (
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                    comfortLabel.cls
                  )}
                >
                  {comfortLabel.text}
                </span>
              )}
            </div>
            <p className="text-[11px] text-ink-muted mt-1">
              {isOn
                ? actionState === 'drying'
                  ? '運轉中 · 正在除濕'
                  : actionState === 'idle'
                    ? '待命中 · 已達目標濕度'
                    : '開機中'
                : '電源已關閉'}
            </p>
          </div>

          <div className="text-right">
            <p className="text-[11px] text-ink-muted">目標濕度</p>
            <p className="text-2xl font-bold tabular-nums text-sky-500 mt-0.5">
              {targetHum}%
            </p>
          </div>
        </div>

        {/* Target Humidity Stepper & Quick Presets */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={disabled || !isOn}
            onClick={() => setHumidifierHumidity(entity.entityId, targetHum - 5)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-elevated border border-border/15 text-ink hover:border-sky-400 disabled:opacity-40"
            aria-label="降低目標濕度"
          >
            <Minus className="h-4 w-4" />
          </button>

          <div className="flex flex-1 justify-center gap-1.5 flex-wrap">
            {HUMIDITY_PRESETS.map((val) => (
              <button
                key={val}
                type="button"
                disabled={disabled || !isOn}
                onClick={() => setHumidifierHumidity(entity.entityId, val)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors disabled:opacity-40',
                  targetHum === val && isOn
                    ? 'bg-sky-500 text-white border-sky-400'
                    : 'bg-surface-elevated/80 border-border/15 text-ink-muted hover:text-ink'
                )}
              >
                {val}%
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={disabled || !isOn}
            onClick={() => setHumidifierHumidity(entity.entityId, targetHum + 5)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-elevated border border-border/15 text-ink hover:border-sky-400 disabled:opacity-40"
            aria-label="提高目標濕度"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Water Tank Notification Bar */}
      {entity.attributes.waterFullEventType === 'water_is_full' && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-medium text-amber-600 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            最近一次水箱滿水通知
          </span>
          <span className="text-ink-muted">
            {entity.attributes.waterFullLastTime
              ? formatRelativeTime(entity.attributes.waterFullLastTime)
              : '曾滿水'}
          </span>
        </div>
      )}

      {/* 6 Operating Modes Grid (LG ThinQ style) */}
      {entity.supportedFeatures.climateModes && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-ink">除濕模式</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {entity.supportedFeatures.climateModes.map((m) => {
              const Icon = MODE_ICONS[m] ?? Droplets;
              const active = entity.attributes.hvacMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  disabled={disabled}
                  onClick={() => setHumidifierMode(entity.entityId, m)}
                  className={cn(
                    'flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-medium transition-colors disabled:opacity-40',
                    active
                      ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
                      : 'bg-surface-subtle text-ink border-border/10 hover:bg-surface-elevated'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{HVAC_MODE_LABELS[m] ?? m}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Wind Speed */}
      {entity.attributes.speedEntityId && entity.attributes.speedOptions && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-ink">風速切換</p>
          <div className="grid grid-cols-2 gap-2">
            {entity.attributes.speedOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={disabled}
                onClick={() =>
                  void callRawService(
                    'select',
                    'select_option',
                    { entity_id: entity.attributes.speedEntityId, option: opt },
                    `風速已切換為「${opt === 'high' ? '高風速' : opt === 'low' ? '低風速' : opt}」`
                  )
                }
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-semibold border transition-colors disabled:opacity-40',
                  entity.attributes.speed === opt
                    ? 'bg-sky-500 text-white border-sky-400'
                    : 'bg-surface-subtle text-ink-muted border-border/10 hover:text-ink'
                )}
              >
                <Wind className="h-3.5 w-3.5" />
                {opt === 'high' ? '高風速' : opt === 'low' ? '低風速' : opt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Auto-Off Timer (Scheduled Shutdown) */}
      <div className="rounded-2xl bg-surface-subtle/75 border border-border/10 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <Timer className="h-4 w-4 text-amber-500" />
            定時自動關機
          </div>
          {activeTimer && (
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-amber-600 dark:text-amber-300">
              {formatEndClock(activeTimer.endTimeIso)} 關閉（剩 {formatCountdown(activeTimer.endTimeIso, nowMs)}）
            </span>
          )}
        </div>

        <p className="text-[11px] text-ink-muted">
          {!isOn
            ? '目前為關機狀態，啟動定時後會自動開機並開始倒數關機。'
            : '由後端持續倒數計時，關閉視窗或手機休眠仍會準時關機。'}
        </p>

        <div className="grid grid-cols-5 gap-1.5">
          {TIMER_PRESETS.map((h) => (
            <button
              key={h}
              type="button"
              disabled={disabled}
              onClick={() => {
                setCustomHours(h);
                void setAutoOffTimer(entity.entityId, h);
              }}
              className={cn(
                'rounded-full py-2 text-xs font-semibold border transition-colors disabled:opacity-40',
                activeTimer?.hours === h
                  ? 'bg-amber-500 text-white border-amber-400'
                  : 'bg-surface-elevated border-border/15 text-ink hover:border-amber-400/50'
              )}
            >
              {h}h
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={disabled || customHours <= 0.5}
              onClick={() => setCustomHours((v) => Math.max(0.5, Number((v - 0.5).toFixed(1))))}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated border border-border/15 text-ink disabled:opacity-40"
              aria-label="減少 0.5 小時"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[4.5rem] text-center text-xs font-semibold tabular-nums text-ink">
              {customHours} 小時
            </span>
            <button
              type="button"
              disabled={disabled || customHours >= 12}
              onClick={() => setCustomHours((v) => Math.min(12, Number((v + 0.5).toFixed(1))))}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated border border-border/15 text-ink disabled:opacity-40"
              aria-label="增加 0.5 小時"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={() => void setAutoOffTimer(entity.entityId, customHours)}
              className="rounded-full bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-40"
            >
              啟動定時
            </button>
            {activeTimer && (
              <button
                type="button"
                onClick={() => void cancelAutoOffTimer(entity.entityId)}
                className="rounded-full bg-rose-500/15 border border-rose-500/30 px-3 py-1.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/25"
              >
                取消定時
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
