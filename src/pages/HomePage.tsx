import { useEffect, useState } from 'react';
import {
  CloudSun,
  Sun,
  CloudRain,
  Moon,
  Thermometer,
  Droplets,
  Lightbulb,
  Wifi,
  Zap,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  SlidersHorizontal,
  Check,
  RotateCcw,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type { NavTabId } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import {
  useLayoutPrefs,
  HOME_SECTION_LABELS,
  type HomeSectionId,
} from '@/hooks/useLayoutPrefs';
import { GlassCard } from '@/components/ui/GlassCard';
import { SceneCard } from '@/components/SceneCard';
import { PRESET_ACCENT_STYLES, PRESET_SCENE_ICONS } from '@/components/PresetSceneEditorModal';
import { LightControlCard } from '@/components/LightControlCard';
import { ClimateCard } from '@/components/ClimateCard';
import { VacuumStatusCard } from '@/components/VacuumStatusCard';
import { MediaPlayerCard } from '@/components/MediaPlayerCard';
import { NASStatusCard } from '@/components/NASStatusCard';
import { cn, formatClockDate, translateWeatherCondition } from '@/lib/utils';

export function HomePage({ onNavigate }: { onNavigate: (tab: NavTabId) => void }) {
  const {
    entities,
    scenes,
    presetScenes,
    executePresetScene,
    isOffline,
    weather,
    energyToday,
    nas,
    theme,
    mode,
  } = useHome();
  const { prefs, moveHomeSection, resetLayout } = useLayoutPrefs();
  const [now, setNow] = useState(() => new Date());
  const [editOrder, setEditOrder] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const { time, dateStr, greeting } = formatClockDate(now);

  const lights = entities.filter((e) => e.deviceType === 'light');
  const activeLights = lights.filter((e) => e.state === 'on').length;
  const onlineDevices = entities.filter((e) => e.availability === 'online').length;
  const tempSensors = entities.filter((e) => e.attributes.deviceClass === 'temperature');
  const humSensors = entities.filter((e) => e.attributes.deviceClass === 'humidity');

  const avgTemp =
    tempSensors.length > 0
      ? (
          tempSensors.reduce((sum, s) => sum + Number(s.state || 0), 0) / tempSensors.length
        ).toFixed(1)
      : '--';
  const avgHum =
    humSensors.length > 0
      ? Math.round(
          humSensors.reduce((sum, s) => sum + Number(s.state || 0), 0) / humSensors.length
        )
      : '--';

  const latestEnergy = energyToday.length > 0 ? energyToday[energyToday.length - 1].kwh : null;
  const favoriteLights = lights.slice(0, 4);
  const keyClimate = entities.filter(
    (e) => e.deviceType === 'fan' || e.deviceType === 'climate' || e.deviceType === 'humidifier'
  );
  const keyVacuums = entities.filter((e) => e.deviceType === 'vacuum');
  const keyMedia = entities.filter((e) => e.deviceType === 'media_player');

  const renderSection = (id: HomeSectionId) => {
    if (id === 'scenes') {
      const pinnedPresets = presetScenes.filter((p) => p.pinnedOnHome);
      return (
        <section key="scenes" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">常用情境模式</h2>
            <button
              type="button"
              onClick={() => onNavigate('automation')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-sky-500 hover:text-sky-400"
            >
              管理全部 <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {pinnedPresets.length > 0 || scenes.length > 0 ? (
            <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-1 px-1">
              {pinnedPresets.map((preset) => {
                const Icon = PRESET_SCENE_ICONS[preset.icon];
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isOffline}
                    onClick={() => void executePresetScene(preset.id)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0',
                      'glass-surface text-ink hover:bg-surface-elevated active:scale-95',
                      isOffline && 'opacity-50 cursor-not-allowed'
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-full border',
                        PRESET_ACCENT_STYLES[preset.accent]
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span>{preset.name}</span>
                  </button>
                );
              })}
              {scenes.map((scene) => (
                <SceneCard key={scene.id} scene={scene} compact />
              ))}
            </div>
          ) : (
            <GlassCard className="rounded-3xl p-4 text-xs text-ink-muted">
              Home Assistant 目前尚未建立情境（Scenes）。可先於 HA 建立情境，或切至左下角「Mock 展示」預覽完整情境按鈕。
            </GlassCard>
          )}
        </section>
      );
    }

    if (id === 'lights') {
      return (
        <section key="lights" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">常用燈光控制</h2>
            <button
              type="button"
              onClick={() => onNavigate('lighting')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-sky-500 hover:text-sky-400"
            >
              所有燈光 <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {favoriteLights.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {favoriteLights.map((light) => (
                <LightControlCard key={light.entityId} entity={light} />
              ))}
            </div>
          ) : (
            <GlassCard className="rounded-3xl p-4 text-xs text-ink-muted">
              尚未整合燈光設備（`light.*`）。將 Philips Hue、Xiaomi 或 Aqara 加入 Home Assistant 後，會自動在此即時顯示。
            </GlassCard>
          )}
        </section>
      );
    }

    if (id === 'appliances') {
      return (
        <section key="appliances" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">重要設備狀態</h2>
            <button
              type="button"
              onClick={() => onNavigate('devices')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-sky-500 hover:text-sky-400"
            >
              所有家電 <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {keyClimate.length > 0 || keyVacuums.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {keyClimate.map((item) => (
                <ClimateCard key={item.entityId} entity={item} />
              ))}
              {keyVacuums.map((vac) => (
                <VacuumStatusCard key={vac.entityId} entity={vac} />
              ))}
            </div>
          ) : (
            <GlassCard className="rounded-3xl p-4 text-xs text-ink-muted">
              尚未整合空調或空氣清淨設備（`climate.*` / `fan.*` / `humidifier.*`）。
            </GlassCard>
          )}
        </section>
      );
    }

    if (id === 'energy' && energyToday.length > 0) {
      return (
        <GlassCard key="energy" className="rounded-bubble p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink">今日能源使用量</h2>
              <p className="text-xs text-ink-muted">累積用電趨勢（Mock 示意數據）</p>
            </div>
            <span className="rounded-full bg-sky-500/15 px-3 py-1 text-xs font-semibold tabular-nums text-sky-500 dark:text-sky-400">
              {latestEnergy} kWh
            </span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={energyToday} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="energyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)'}
                />
                <XAxis
                  dataKey="hour"
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 16,
                    border: '1px solid rgba(148,163,184,0.2)',
                    backgroundColor:
                      theme === 'dark' ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.95)',
                    color: theme === 'dark' ? '#f8fafc' : '#0f172a',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="kwh"
                  name="累積用電 (kWh)"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  fill="url(#energyFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      );
    }

    return null;
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5">
      {/* Main Column */}
      <div className="space-y-5 min-w-0">
        {/* Hero Time & Weather Banner */}
        <GlassCard className="rounded-[2rem] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-ink-muted">{dateStr}</p>
            <div className="mt-1 flex items-baseline gap-3 flex-wrap">
              <span className="text-4xl sm:text-5xl font-bold tracking-tight tabular-nums text-ink">
                {time}
              </span>
              <span className="text-base font-medium text-ink-muted">
                {greeting}，歡迎回家
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {weather ? (
              <div className="flex items-center gap-3.5 rounded-3xl bg-surface-subtle/75 border border-border/10 px-4 py-3">
                {weather.icon === 'sun' ? (
                  <Sun className="h-9 w-9 text-amber-400 shrink-0" />
                ) : weather.icon === 'cloud-rain' ? (
                  <CloudRain className="h-9 w-9 text-sky-400 shrink-0" />
                ) : weather.icon === 'moon' ? (
                  <Moon className="h-9 w-9 text-indigo-300 shrink-0" />
                ) : (
                  <CloudSun className="h-9 w-9 text-amber-400 shrink-0" />
                )}
                <div>
                  <p className="text-xl font-bold tabular-nums text-ink leading-none">
                    {weather.tempC}°C
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {translateWeatherCondition(weather.condition)} · 濕度 {weather.humidity}%
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-3xl bg-surface-subtle/60 border border-border/10 px-3.5 py-2.5 text-xs text-ink-muted">
                <Info className="h-4 w-4 shrink-0" />
                <span>尚未整合天氣實體</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setEditOrder((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors',
                editOrder
                  ? 'bg-sky-500 border-sky-400 text-white'
                  : 'bg-surface-subtle/70 border-border/10 text-ink hover:bg-surface-subtle'
              )}
            >
              {editOrder ? (
                <>
                  <Check className="h-3.5 w-3.5" /> 完成排序
                </>
              ) : (
                <>
                  <SlidersHorizontal className="h-3.5 w-3.5" /> 版面排序
                </>
              )}
            </button>
          </div>
        </GlassCard>

        {/* Inline Home Section Reorder Bar */}
        {editOrder && (
          <GlassCard className="rounded-3xl p-4 border-sky-500/35 bg-sky-500/[0.05] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                調整首頁區塊顯示順序（自動儲存）
              </p>
              <button
                type="button"
                onClick={resetLayout}
                className="inline-flex items-center gap-1 rounded-full bg-surface-elevated border border-border/15 px-2.5 py-1 text-[11px] text-ink-muted hover:text-ink"
              >
                <RotateCcw className="h-3 w-3" /> 重設全部
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {prefs.homeSectionOrder.map((secId, idx) => (
                <div
                  key={secId}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-surface-elevated/80 border border-border/10 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-ink">
                    #{idx + 1} · {HOME_SECTION_LABELS[secId]}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveHomeSection(secId, prefs.homeSectionOrder, 'up')}
                      aria-label={`上移 ${HOME_SECTION_LABELS[secId]}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle border border-border/10 text-ink disabled:opacity-30"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === prefs.homeSectionOrder.length - 1}
                      onClick={() => moveHomeSection(secId, prefs.homeSectionOrder, 'down')}
                      aria-label={`下移 ${HOME_SECTION_LABELS[secId]}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle border border-border/10 text-ink disabled:opacity-30"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        )}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <GlassCard className="p-4 rounded-3xl">
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <Thermometer className="h-4 w-4 text-rose-500" />
              室內均溫 / 濕度
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
              {avgTemp === '--' ? '--' : `${avgTemp}°C`}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted inline-flex items-center gap-1">
              <Droplets className="h-3 w-3 text-sky-500" />{' '}
              {avgHum === '--' ? '尚無感測器' : `平均濕度 ${avgHum}%`}
            </p>
          </GlassCard>

          <GlassCard
            interactive
            onClick={() => onNavigate('lighting')}
            className="p-4 rounded-3xl"
          >
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              全屋燈光
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
              {activeLights}{' '}
              <span className="text-sm font-medium text-ink-muted">/ {lights.length}</span>
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {lights.length === 0 ? '尚未整合燈具' : '盞目前開啟中'}
            </p>
          </GlassCard>

          <GlassCard
            interactive
            onClick={() => onNavigate('system')}
            className="p-4 rounded-3xl"
          >
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <Wifi className="h-4 w-4 text-emerald-500" />
              在線實體
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
              {onlineDevices}{' '}
              <span className="text-sm font-medium text-ink-muted">/ {entities.length}</span>
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {entities.length - onlineDevices} 個離線/未知
            </p>
          </GlassCard>

          <GlassCard className="p-4 rounded-3xl">
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <Zap className="h-4 w-4 text-sky-500" />
              今日累積用電
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
              {latestEnergy !== null ? (
                <>
                  {latestEnergy} <span className="text-sm font-medium text-ink-muted">kWh</span>
                </>
              ) : (
                '--'
              )}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {latestEnergy !== null ? 'Mock 示意曲線' : '尚無能源感測器'}
            </p>
          </GlassCard>
        </div>

        {/* User-ordered Sections */}
        {prefs.homeSectionOrder.map((secId) => renderSection(secId))}

        {mode === 'ha-live' && (
          <GlassCard
            interactive
            onClick={() => onNavigate('system')}
            className="rounded-3xl p-4 flex items-center justify-between gap-3 border-emerald-500/25 bg-emerald-500/[0.05]"
          >
            <div className="text-xs text-ink">
              <p className="font-semibold">真實 HA 模式運行中（已接收 {entities.length} 個實體）</p>
              <p className="text-ink-muted mt-0.5">點擊前往「NAS 與系統」查看所有即時實體清單與狀態。</p>
            </div>
            <ChevronRight className="h-5 w-5 text-ink-muted shrink-0" />
          </GlassCard>
        )}
      </div>

      {/* Right Summary Sidebar (desktop wide screens) */}
      <div className="space-y-4 min-w-0">
        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-ink">Synology NAS 摘要</h2>
          <NASStatusCard nas={nas} compact />
        </div>

        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-ink">正在播放媒體</h2>
          {keyMedia.length > 0 ? (
            <div className="space-y-3">
              {keyMedia.map((m) => (
                <MediaPlayerCard key={m.entityId} entity={m} />
              ))}
            </div>
          ) : (
            <GlassCard className="rounded-3xl p-4 text-xs text-ink-muted">
              尚未整合播放器（可於 HA 加入已掃描的 HomePod Mini 與 LG webOS TV）。
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}
