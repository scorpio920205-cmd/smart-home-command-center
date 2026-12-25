import { useState } from 'react';
import { useHome } from '@/context/HomeContext';
import { GlassCard } from '@/components/ui/GlassCard';
import { ClimateCard } from '@/components/ClimateCard';
import { VacuumStatusCard } from '@/components/VacuumStatusCard';
import { MediaPlayerCard } from '@/components/MediaPlayerCard';
import { DeviceCard } from '@/components/DeviceCard';
import { cn } from '@/lib/utils';

const CATEGORIES = [
  { id: 'all', label: '全部家電' },
  { id: 'dyson', label: 'My Dyson' },
  { id: 'lg', label: 'LG ThinQ / webOS' },
  { id: 'greenbank', label: 'Greenbank' },
  { id: 'apple', label: 'Apple Home' },
] as const;

export function DevicesPage() {
  const { entities } = useHome();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]['id']>('all');

  const appliances = entities.filter((e) =>
    ['climate', 'fan', 'humidifier', 'vacuum', 'media_player', 'switch'].includes(e.deviceType)
  );

  const filtered = appliances.filter((e) => {
    if (category === 'all') return true;
    if (category === 'dyson') return e.brand === 'My Dyson';
    if (category === 'lg') return e.brand === 'LG ThinQ' || e.brand === 'LG webOS';
    if (category === 'greenbank') return e.brand === 'Greenbank';
    if (category === 'apple') return e.brand === 'Apple Home';
    return true;
  });

  const climateItems = filtered.filter((e) =>
    ['climate', 'fan', 'humidifier'].includes(e.deviceType)
  );
  const vacuumItems = filtered.filter((e) => e.deviceType === 'vacuum');
  const mediaItems = filtered.filter((e) => e.deviceType === 'media_player');
  const switchItems = filtered.filter((e) => e.deviceType === 'switch');

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-ink">智慧家電</h2>
        <p className="text-xs text-ink-muted mt-1">
          依設備類型與品牌產生專屬控制卡片；離線設備將自動鎖定操作。
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={cn(
              'rounded-full px-4 py-2 text-xs font-medium border whitespace-nowrap transition-colors',
              category === c.id
                ? 'bg-sky-500 text-white border-sky-400'
                : 'glass-surface text-ink-muted hover:text-ink border-border/10'
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <GlassCard className="rounded-3xl p-6 text-center text-xs text-ink-muted space-y-1.5">
          <p className="text-sm font-medium text-ink">此分類目前尚無已整合家電</p>
          <p>待於 Home Assistant 加入 Dyson、LG ThinQ、LG webOS TV、HomePod Mini 或 Greenbank 後會自動顯示。</p>
        </GlassCard>
      ) : (
        <>
          {climateItems.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-ink">空調、空氣清淨與除濕</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {climateItems.map((e) => (
                  <ClimateCard key={e.entityId} entity={e} />
                ))}
              </div>
            </section>
          )}

          {vacuumItems.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-ink">掃地機器人（點擊卡片可控制與選擇房間）</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {vacuumItems.map((e) => (
                  <VacuumStatusCard key={e.entityId} entity={e} />
                ))}
              </div>
            </section>
          )}

          {mediaItems.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-ink">影音媒體設備</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {mediaItems.map((e) => (
                  <MediaPlayerCard key={e.entityId} entity={e} />
                ))}
              </div>
            </section>
          )}

          {switchItems.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-ink">智慧插座與開關</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {switchItems.map((e) => (
                  <DeviceCard key={e.entityId} entity={e} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
