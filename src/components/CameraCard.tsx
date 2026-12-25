import { useState } from 'react';
import { Camera, RefreshCw, Video, Image as ImageIcon } from 'lucide-react';
import type { SmartEntity } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { GlassCard } from '@/components/ui/GlassCard';
import { cn, getAreaName } from '@/lib/utils';

interface CameraCardProps {
  entity: SmartEntity;
  showArea?: boolean;
}

export function CameraCard({ entity, showArea = true }: CameraCardProps) {
  const { areas, openEntityDetail } = useHome();
  const [viewMode, setViewMode] = useState<'stream' | 'snapshot'>('stream');
  const [nonce, setNonce] = useState(0);
  const [imgError, setImgError] = useState(false);

  const hasLiveStream = Boolean(entity.attributes.streamUrl) && entity.state !== 'no_stream';
  const src =
    viewMode === 'stream'
      ? `${entity.attributes.streamUrl}?r=${nonce}`
      : `${entity.attributes.snapshotUrl}?r=${nonce}`;

  return (
    <GlassCard className="rounded-3xl overflow-hidden p-0">
      <div
        onClick={() => openEntityDetail(entity.entityId)}
        className="relative aspect-video w-full bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 flex flex-col items-center justify-center cursor-pointer overflow-hidden"
      >
        {hasLiveStream && !imgError ? (
          <img
            src={src}
            alt={entity.friendlyName}
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="px-5 text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-slate-300">
              <Camera className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-white">{entity.friendlyName}</p>
            <p className="text-[11px] text-slate-300/90 leading-relaxed max-w-xs mx-auto">
              {imgError
                ? '暫時無法讀取攝影機串流，請確認攝影機在線或點擊重新整理。'
                : entity.attributes.note || '尚未提供即時影像串流。'}
            </p>
          </div>
        )}

        {/* Top badge */}
        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] text-white backdrop-blur-md">
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              hasLiveStream && !imgError ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
            )}
          />
          {showArea ? `${getAreaName(entity.areaId, areas)} · ` : ''}
          {hasLiveStream && !imgError
            ? viewMode === 'stream'
              ? '即時串流'
              : '快照預覽'
            : '待開啟串流'}
        </span>

        {/* Controls */}
        {hasLiveStream && (
          <div
            className="absolute bottom-3 right-3 flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setImgError(false);
                setViewMode((prev) => (prev === 'stream' ? 'snapshot' : 'stream'));
                setNonce((n) => n + 1);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] text-white hover:bg-black/80 backdrop-blur-md"
              title="切換即時串流 / 快照"
            >
              {viewMode === 'stream' ? (
                <>
                  <ImageIcon className="h-3 w-3" /> 快照
                </>
              ) : (
                <>
                  <Video className="h-3 w-3" /> 串流
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setImgError(false);
                setNonce((n) => n + 1);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 backdrop-blur-md"
              aria-label="重新載入畫面"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
        <span className="font-medium text-ink truncate">{entity.friendlyName}</span>
        <span className="text-[11px] text-ink-muted shrink-0">{entity.brand}</span>
      </div>
    </GlassCard>
  );
}
