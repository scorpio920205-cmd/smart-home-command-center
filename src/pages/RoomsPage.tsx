import { useMemo, useState } from 'react';
import { ArrowLeft, SlidersHorizontal, Check, RotateCcw, ChevronUp, ChevronDown } from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { useLayoutPrefs, sortByOrder } from '@/hooks/useLayoutPrefs';
import { GlassCard } from '@/components/ui/GlassCard';
import { RoomCard } from '@/components/RoomCard';
import { LightControlCard } from '@/components/LightControlCard';
import { ClimateCard } from '@/components/ClimateCard';
import { VacuumStatusCard } from '@/components/VacuumStatusCard';
import { SensorCard } from '@/components/SensorCard';
import { MediaPlayerCard } from '@/components/MediaPlayerCard';
import { CameraCard } from '@/components/CameraCard';
import { DeviceCard } from '@/components/DeviceCard';
import { NASStatusCard } from '@/components/NASStatusCard';
import { cn } from '@/lib/utils';

const NAS_CARD_ID = '__nas__';

interface RoomRenderCard {
  id: string;
  label: string;
  wide?: boolean;
  render: () => React.ReactNode;
}

export function RoomsPage() {
  const { areas, entities, nas } = useHome();
  const { prefs, moveRoom, toggleRoomVisibility, moveRoomCard, resetLayout } = useLayoutPrefs();

  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);
  const [editRooms, setEditRooms] = useState(false);
  const [editCards, setEditCards] = useState(false);

  const orderedAreas = useMemo(
    () => sortByOrder(areas, (a) => a.areaId, prefs.roomOrder),
    [areas, prefs.roomOrder]
  );

  const visibleAreas = editRooms
    ? orderedAreas
    : orderedAreas.filter((a) => !prefs.hiddenRooms.includes(a.areaId));

  const selectedArea = areas.find((a) => a.areaId === selectedAreaId) ?? null;

  if (selectedArea) {
    // Include every primary device in this room (exclude raw 'other' sub-entities)
    const roomEntities = entities.filter(
      (e) => e.areaId === selectedArea.areaId && e.deviceType !== 'other'
    );
    const hasNasInRoom = Boolean(nas && nas.areaId === selectedArea.areaId);

    const rawCards: RoomRenderCard[] = [];

    for (const e of roomEntities) {
      if (e.deviceType === 'light') {
        rawCards.push({
          id: e.entityId,
          label: e.friendlyName,
          render: () => <LightControlCard entity={e} showArea={false} />,
        });
      } else if (e.deviceType === 'camera') {
        rawCards.push({
          id: e.entityId,
          label: e.friendlyName,
          render: () => <CameraCard entity={e} showArea={false} />,
        });
      } else if (['climate', 'fan', 'humidifier'].includes(e.deviceType)) {
        rawCards.push({
          id: e.entityId,
          label: e.friendlyName,
          render: () => <ClimateCard entity={e} showArea={false} />,
        });
      } else if (e.deviceType === 'vacuum') {
        rawCards.push({
          id: e.entityId,
          label: e.friendlyName,
          render: () => <VacuumStatusCard entity={e} showArea={false} />,
        });
      } else if (e.deviceType === 'media_player') {
        rawCards.push({
          id: e.entityId,
          label: e.friendlyName,
          render: () => <MediaPlayerCard entity={e} showArea={false} />,
        });
      } else if (['sensor', 'binary_sensor'].includes(e.deviceType)) {
        rawCards.push({
          id: e.entityId,
          label: e.friendlyName,
          render: () => <SensorCard entity={e} showArea={false} />,
        });
      } else {
        rawCards.push({
          id: e.entityId,
          label: e.friendlyName,
          render: () => <DeviceCard entity={e} showArea={false} />,
        });
      }
    }

    if (hasNasInRoom && nas) {
      rawCards.push({
        id: NAS_CARD_ID,
        label: `Synology ${nas.model}`,
        render: () => <NASStatusCard nas={nas} compact />,
      });
    }

    const customCardOrder = prefs.roomCardOrder[selectedArea.areaId] ?? [];
    const orderedCards = sortByOrder(rawCards, (c) => c.id, customCardOrder);
    const orderedCardIds = orderedCards.map((c) => c.id);

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setEditCards(false);
                setSelectedAreaId(null);
              }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full glass-surface text-ink hover:bg-surface-elevated transition-colors"
              aria-label="返回房間列表"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-ink truncate">{selectedArea.name}</h2>
              <p className="text-xs text-ink-muted truncate">
                {selectedArea.description} · 共 {orderedCards.length} 張卡片
              </p>
            </div>
          </div>

          {orderedCards.length > 1 && (
            <button
              type="button"
              onClick={() => setEditCards((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors',
                editCards
                  ? 'bg-sky-500 border-sky-400 text-white'
                  : 'glass-surface border-border/10 text-ink hover:bg-surface-elevated'
              )}
            >
              {editCards ? (
                <>
                  <Check className="h-3.5 w-3.5" /> 完成排序
                </>
              ) : (
                <>
                  <SlidersHorizontal className="h-3.5 w-3.5" /> 調整卡片順序
                </>
              )}
            </button>
          )}
        </div>

        {orderedCards.length === 0 ? (
          <GlassCard className="rounded-3xl p-5 text-xs text-ink-muted leading-relaxed">
            此房間目前尚未指派主要裝置。請在 Home Assistant 將家電指派至「{selectedArea.name}」後重新整理即會顯示。
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {orderedCards.map((card, idx) => (
              <div
                key={card.id}
                className={cn(
                  'relative space-y-1.5',
                  editCards && 'rounded-[1.6rem] ring-1 ring-sky-500/35 p-1.5 bg-sky-500/[0.04]'
                )}
              >
                {editCards && (
                  <div className="flex items-center justify-between gap-2 px-2 py-1 text-[11px]">
                    <span className="font-medium text-sky-600 dark:text-sky-400 truncate">
                      #{idx + 1} · {card.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          moveRoomCard(selectedArea.areaId, card.id, orderedCardIds, 'up')
                        }
                        aria-label={`前移 ${card.label}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-elevated border border-border/15 text-ink disabled:opacity-30"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedCards.length - 1}
                        onClick={() =>
                          moveRoomCard(selectedArea.areaId, card.id, orderedCardIds, 'down')
                        }
                        aria-label={`後移 ${card.label}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-elevated border border-border/15 text-ink disabled:opacity-30"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
                {card.render()}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const orderedAreaIds = orderedAreas.map((a) => a.areaId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink">房間控制</h2>
          <p className="text-xs text-ink-muted mt-1">
            顯示全部 {visibleAreas.length} / {areas.length} 個區域與所有設備卡片，點擊可進入調整順序。
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {editRooms && (
            <button
              type="button"
              onClick={resetLayout}
              className="inline-flex items-center gap-1.5 rounded-full glass-surface border border-border/10 px-3.5 py-2 text-xs font-medium text-ink-muted hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" /> 重設排序
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditRooms((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors',
              editRooms
                ? 'bg-sky-500 border-sky-400 text-white'
                : 'glass-surface border-border/10 text-ink hover:bg-surface-elevated'
            )}
          >
            {editRooms ? (
              <>
                <Check className="h-3.5 w-3.5" /> 完成設定
              </>
            ) : (
              <>
                <SlidersHorizontal className="h-3.5 w-3.5" /> 調整位置
              </>
            )}
          </button>
        </div>
      </div>

      {areas.length === 0 ? (
        <GlassCard className="rounded-3xl p-5 text-xs text-ink-muted">
          尚未從 Home Assistant 載入區域資訊，請確認代理連線狀態或稍候重試。
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleAreas.map((area) => {
            const visible = entities.filter(
              (e) => e.areaId === area.areaId && e.deviceType !== 'other'
            );
            const hasNasInArea = Boolean(nas && nas.areaId === area.areaId);
            const fullIdx = orderedAreaIds.indexOf(area.areaId);
            return (
              <RoomCard
                key={area.areaId}
                area={area}
                entities={visible}
                hasNas={hasNasInArea}
                nasLabel={nas ? `Synology ${nas.model}` : undefined}
                onSelect={setSelectedAreaId}
                editMode={editRooms}
                isFirst={fullIdx === 0}
                isLast={fullIdx === orderedAreaIds.length - 1}
                isHidden={prefs.hiddenRooms.includes(area.areaId)}
                onMoveUp={() => moveRoom(area.areaId, orderedAreaIds, 'up')}
                onMoveDown={() => moveRoom(area.areaId, orderedAreaIds, 'down')}
                onToggleHide={() => toggleRoomVisibility(area.areaId)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
