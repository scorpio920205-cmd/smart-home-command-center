import { useState } from 'react';
import { Lightbulb, PowerOff } from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { GlassCard } from '@/components/ui/GlassCard';
import { LightControlCard } from '@/components/LightControlCard';
import { cn } from '@/lib/utils';

const BRAND_FILTERS = ['全部', 'Philips Hue', 'Apple Home', 'Xiaomi / Mi Home', 'Aqara Home'] as const;

export function LightingPage() {
  const { areas, entities, turnOffAllLights, isOffline } = useHome();
  const [brandFilter, setBrandFilter] = useState<(typeof BRAND_FILTERS)[number]>('全部');

  const allLights = entities.filter((e) => e.deviceType === 'light');
  const activeCount = allLights.filter((e) => e.state === 'on').length;
  const filteredLights =
    brandFilter === '全部' ? allLights : allLights.filter((l) => l.brand === brandFilter);

  const groupedByArea = areas
    .map((area) => ({
      area,
      lights: filteredLights.filter((l) => l.areaId === area.areaId),
    }))
    .filter((g) => g.lights.length > 0);

  const unassignedLights = filteredLights.filter(
    (l) => !areas.some((a) => a.areaId === l.areaId)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink">燈光控制</h2>
          <p className="text-xs text-ink-muted mt-1">
            依設備支援能力自動顯示亮度、色溫與 RGB 調整（不支援的功能自動隱藏）。
          </p>
        </div>

        <button
          type="button"
          disabled={isOffline || activeCount === 0}
          onClick={turnOffAllLights}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-amber-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 transition-colors disabled:opacity-45 disabled:cursor-not-allowed self-start sm:self-auto"
        >
          <PowerOff className="h-4 w-4" />
          全屋關燈（{activeCount}）
        </button>
      </div>

      <GlassCard className="rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-400/20 text-amber-500">
            <Lightbulb className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">
              目前有 {activeCount} / {allLights.length} 盞燈具開啟
            </p>
            <p className="text-xs text-ink-muted">
              {allLights.length === 0
                ? '尚未整合燈具；請於 HA 加入 Philips Hue、Xiaomi 或 Aqara。'
                : '拖曳膠囊卡片即可快速調光，點擊卡片可開啟色溫 / RGB 詳細設定。'}
            </p>
          </div>
        </div>
      </GlassCard>

      {allLights.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {BRAND_FILTERS.map((brand) => (
            <button
              key={brand}
              type="button"
              onClick={() => setBrandFilter(brand)}
              className={cn(
                'rounded-full px-4 py-2 text-xs font-medium border whitespace-nowrap transition-colors',
                brandFilter === brand
                  ? 'bg-sky-500 text-white border-sky-400'
                  : 'glass-surface text-ink-muted hover:text-ink border-border/10'
              )}
            >
              {brand}
            </button>
          ))}
        </div>
      )}

      {allLights.length === 0 ? (
        <GlassCard className="rounded-3xl p-6 text-center text-xs text-ink-muted space-y-1.5">
          <p className="text-sm font-medium text-ink">目前尚無燈光實體</p>
          <p>整合 Philips Hue、Xiaomi Home 或 Aqara 後，這裡會依照實際支援的亮度/色溫/RGB 動態產生控制卡片。</p>
        </GlassCard>
      ) : (
        <div className="space-y-5">
          {groupedByArea.map(({ area, lights }) => (
            <section key={area.areaId} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">{area.name}</h3>
                <span className="text-xs text-ink-muted">
                  {lights.filter((l) => l.state === 'on').length} / {lights.length} 開啟
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {lights.map((light) => (
                  <LightControlCard key={light.entityId} entity={light} showArea={false} />
                ))}
              </div>
            </section>
          ))}
          {unassignedLights.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-ink">未分配區域</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {unassignedLights.map((light) => (
                  <LightControlCard key={light.entityId} entity={light} showArea={false} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
