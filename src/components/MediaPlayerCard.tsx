import { Play, Pause, Tv, Speaker, Volume2, VolumeX } from 'lucide-react';
import type { SmartEntity } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { GlassCard } from '@/components/ui/GlassCard';
import { BubbleSlider } from '@/components/ui/BubbleSlider';
import { cn, getAreaName } from '@/lib/utils';

interface MediaPlayerCardProps {
  entity: SmartEntity;
  showArea?: boolean;
}

export function MediaPlayerCard({ entity, showArea = true }: MediaPlayerCardProps) {
  const { areas, isOffline, toggleEntity, setMediaVolume, toggleMediaMute, openEntityDetail } =
    useHome();
  const isPlaying = entity.state === 'playing';
  const disabled = isOffline || entity.availability === 'unavailable';
  const isTv = entity.brand === 'LG webOS';
  const Icon = isTv ? Tv : Speaker;
  const vol = entity.attributes.volumeLevel ?? 30;
  const muted = Boolean(entity.attributes.isMuted);

  return (
    <GlassCard
      interactive
      onClick={() => openEntityDetail(entity.entityId)}
      className={cn(
        'rounded-3xl p-4 space-y-3',
        isPlaying && 'border-violet-500/30 bg-violet-500/[0.06]'
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
              isPlaying
                ? 'bg-violet-500/20 text-violet-500 dark:text-violet-400'
                : 'bg-surface-subtle text-ink-muted'
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink truncate">{entity.friendlyName}</p>
            <p className="text-xs text-ink-muted truncate">
              {entity.attributes.mediaTitle ?? '未播放內容'}
              {showArea ? ` · ${getAreaName(entity.areaId, areas)}` : ''}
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
          aria-label={isPlaying ? '暫停' : '播放'}
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors',
            disabled
              ? 'border-border/10 bg-surface-subtle text-ink-muted/50 cursor-not-allowed'
              : isPlaying
                ? 'border-violet-500/40 bg-violet-500 text-white hover:bg-violet-600'
                : 'border-border/15 bg-surface-subtle text-ink hover:bg-surface-elevated'
          )}
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
        </button>
      </div>

      {entity.supportedFeatures.mediaVolume && (
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              toggleMediaMute(entity.entityId);
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/10 bg-surface-subtle text-ink-muted hover:text-ink disabled:opacity-40"
            aria-label={muted ? '取消靜音' : '靜音'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-500" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <div className="flex-1">
            <BubbleSlider
              value={muted ? 0 : vol}
              disabled={disabled}
              fillColor="bg-violet-400/40"
              onChange={(v) => setMediaVolume(entity.entityId, v)}
            />
          </div>
          <span className="text-xs font-semibold tabular-nums text-ink w-9 text-right">
            {muted ? '靜音' : `${vol}%`}
          </span>
        </div>
      )}
    </GlassCard>
  );
}
