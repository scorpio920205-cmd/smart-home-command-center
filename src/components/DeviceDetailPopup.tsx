import { AnimatePresence, motion } from 'framer-motion';
import { X, Power, WifiOff, Minus, Plus, RotateCw } from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { BubbleSlider } from '@/components/ui/BubbleSlider';
import { DehumidifierAppPanel } from '@/components/DehumidifierAppPanel';
import { DysonAppPanel } from '@/components/DysonAppPanel';
import { cn, formatRelativeTime, getAreaName, HVAC_MODE_LABELS, rgbToCss } from '@/lib/utils';

const RGB_SWATCHES: Array<{ label: string; rgb: [number, number, number] }> = [
  { label: '暖白', rgb: [255, 224, 178] },
  { label: '柔橘', rgb: [255, 166, 94] },
  { label: '天藍', rgb: [56, 189, 248] },
  { label: '紫羅蘭', rgb: [139, 92, 246] },
  { label: '翠綠', rgb: [16, 185, 129] },
  { label: '玫紅', rgb: [244, 63, 94] },
];

export function DeviceDetailPopup() {
  const {
    selectedEntity,
    closeEntityDetail,
    areas,
    isOffline,
    timers,
    toggleEntity,
    setBrightness,
    setColorTemp,
    setRgbColor,
    setClimateTemp,
    setClimateMode,
    setFanSpeed,
    toggleOscillate,
    setMediaVolume,
  } = useHome();

  const activeTimer = selectedEntity ? timers[selectedEntity.entityId] : undefined;
  const isUnavailable = selectedEntity?.availability === 'unavailable';
  const disabled = Boolean(isOffline || isUnavailable);
  const isOn =
    selectedEntity?.state === 'on' ||
    selectedEntity?.state === 'playing' ||
    selectedEntity?.state === 'locked';
  const isWideAppPopup =
    selectedEntity?.deviceType === 'vacuum' || selectedEntity?.deviceType === 'humidifier';

  return (
    <AnimatePresence>
      {selectedEntity && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={selectedEntity.friendlyName}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            onClick={closeEntityDetail}
          />

          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 32, scale: 0.97 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className={cn(
              'relative z-10 w-full max-h-[90dvh] overflow-y-auto rounded-t-[2rem] md:rounded-[2rem] glass-surface-strong border border-border/15 p-5 pb-safe md:p-6 shadow-2xl space-y-5',
              isWideAppPopup ? 'max-w-xl' : 'max-w-md'
            )}
          >
            {/* Drag handle on mobile */}
            <div className="mx-auto h-1 w-10 rounded-full bg-border/25 md:hidden" />

            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-ink truncate">
                  {selectedEntity.friendlyName}
                </h2>
                <p className="text-xs text-ink-muted">
                  {getAreaName(selectedEntity.areaId, areas)} · {selectedEntity.brand}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEntityDetail}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-ink-muted hover:text-ink"
                aria-label="關閉視窗"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Offline / unavailable alert */}
            {(isOffline || isUnavailable) && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500">
                <WifiOff className="h-4 w-4 shrink-0" />
                <span>
                  {isOffline
                    ? '目前處於離線預覽模式，所有控制已停用。'
                    : '此設備目前為離線狀態（Unavailable），無法執行操作。'}
                </span>
              </div>
            )}

            {/* Main power button if controllable */}
            {(selectedEntity.supportedFeatures.onOff ||
              selectedEntity.supportedFeatures.lockControl) && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (selectedEntity.deviceType === 'lock' && selectedEntity.state === 'locked') {
                    if (!window.confirm(`確定要解鎖「${selectedEntity.friendlyName}」嗎？`)) return;
                  }
                  toggleEntity(selectedEntity.entityId);
                }}
                className={cn(
                  'flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold transition-colors',
                  disabled
                    ? 'bg-surface-subtle text-ink-muted cursor-not-allowed'
                    : selectedEntity.state !== 'off' && selectedEntity.state !== 'unlocked'
                      ? 'bg-amber-500 text-white hover:bg-amber-600'
                      : 'bg-surface-subtle text-ink hover:bg-border/15'
                )}
              >
                <Power className="h-4 w-4" />
                {selectedEntity.deviceType === 'lock'
                  ? selectedEntity.state === 'locked'
                    ? '目前上鎖（點擊解鎖）'
                    : '目前解鎖（點擊上鎖）'
                  : selectedEntity.deviceType === 'media_player'
                    ? selectedEntity.state === 'playing'
                      ? '播放中（點擊暫停）'
                      : '已暫停（點擊播放）'
                    : selectedEntity.state !== 'off'
                      ? '開啟中（點擊關閉）'
                      : '已關閉（點擊開啟）'}
              </button>
            )}

            {/* Light Capability-Driven Controls */}
            {selectedEntity.deviceType === 'light' && (
              <div className="space-y-4">
                {selectedEntity.supportedFeatures.light?.brightness && (
                  <BubbleSlider
                    label="亮度"
                    valueText={`${selectedEntity.state === 'on' ? (selectedEntity.attributes.brightness ?? 100) : 0}%`}
                    value={selectedEntity.state === 'on' ? (selectedEntity.attributes.brightness ?? 100) : 0}
                    disabled={disabled}
                    fillColor="bg-amber-400/40"
                    onChange={(v) => setBrightness(selectedEntity.entityId, v)}
                  />
                )}

                {selectedEntity.supportedFeatures.light?.colorTemp && (
                  <BubbleSlider
                    label="色溫"
                    min={selectedEntity.supportedFeatures.light.minColorTempK ?? 2700}
                    max={selectedEntity.supportedFeatures.light.maxColorTempK ?? 6500}
                    step={50}
                    valueText={`${selectedEntity.attributes.colorTempK ?? 4000} K`}
                    value={selectedEntity.attributes.colorTempK ?? 4000}
                    disabled={disabled}
                    fillColor="bg-gradient-to-r from-amber-400/60 to-sky-300/60"
                    onChange={(v) => setColorTemp(selectedEntity.entityId, v)}
                  />
                )}

                {selectedEntity.supportedFeatures.light?.rgb && (
                  <div className="space-y-2">
                    <p className="text-xs text-ink-muted">RGB 色彩預設</p>
                    <div className="grid grid-cols-6 gap-2">
                      {RGB_SWATCHES.map((sw) => {
                        const active =
                          selectedEntity.attributes.rgbColor?.join(',') === sw.rgb.join(',');
                        return (
                          <button
                            key={sw.label}
                            type="button"
                            disabled={disabled}
                            onClick={() => setRgbColor(selectedEntity.entityId, sw.rgb)}
                            title={sw.label}
                            className={cn(
                              'h-10 rounded-full border-2 transition-transform hover:scale-105 disabled:opacity-40',
                              active ? 'border-white ring-2 ring-sky-400' : 'border-transparent'
                            )}
                            style={{ backgroundColor: rgbToCss(sw.rgb) }}
                            aria-label={`設定顏色 ${sw.label}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {!selectedEntity.supportedFeatures.light?.brightness &&
                  !selectedEntity.supportedFeatures.light?.colorTemp &&
                  !selectedEntity.supportedFeatures.light?.rgb && (
                    <p className="rounded-2xl bg-surface-subtle/70 p-3 text-xs text-ink-muted">
                      此燈具僅支援開關功能（不支援亮度、色溫與 RGB 調整，介面已自動隱藏）。
                    </p>
                  )}
              </div>
            )}

            {/* Climate controls */}
            {selectedEntity.deviceType === 'climate' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-2xl bg-surface-subtle/70 p-4">
                  <div>
                    <p className="text-xs text-ink-muted">
                      室內 {selectedEntity.attributes.currentTemp ?? '--'}°C
                    </p>
                    <p className="text-3xl font-bold tabular-nums text-ink">
                      {selectedEntity.attributes.targetTemp ?? 24}°C
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={disabled || selectedEntity.state === 'off'}
                      onClick={() =>
                        setClimateTemp(
                          selectedEntity.entityId,
                          (selectedEntity.attributes.targetTemp ?? 24) - 1
                        )
                      }
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-elevated border border-border/15 text-ink disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={disabled || selectedEntity.state === 'off'}
                      onClick={() =>
                        setClimateTemp(
                          selectedEntity.entityId,
                          (selectedEntity.attributes.targetTemp ?? 24) + 1
                        )
                      }
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-elevated border border-border/15 text-ink disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {selectedEntity.supportedFeatures.climateModes && (
                  <div className="space-y-2">
                    <p className="text-xs text-ink-muted">運轉模式</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedEntity.supportedFeatures.climateModes.map((m) => (
                        <button
                          key={m}
                          type="button"
                          disabled={disabled}
                          onClick={() => setClimateMode(selectedEntity.entityId, m)}
                          className={cn(
                            'rounded-full px-3.5 py-2 text-xs font-medium border transition-colors',
                            selectedEntity.state === m
                              ? 'bg-sky-500 text-white border-sky-400'
                              : 'bg-surface-subtle text-ink-muted border-border/10 hover:text-ink'
                          )}
                        >
                          {HVAC_MODE_LABELS[m] ?? m}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* LG ThinQ App-grade Dehumidifier Panel */}
            {selectedEntity.deviceType === 'humidifier' && (
              <DehumidifierAppPanel
                entity={selectedEntity}
                disabled={disabled}
                activeTimer={activeTimer}
              />
            )}

            {/* My Dyson App-grade Vacuum Panel */}
            {selectedEntity.deviceType === 'vacuum' && (
              <DysonAppPanel entity={selectedEntity} disabled={disabled} />
            )}

            {/* Fan controls */}
            {selectedEntity.deviceType === 'fan' && (
              <div className="space-y-3">
                {selectedEntity.supportedFeatures.fanSpeed && (
                  <BubbleSlider
                    label="風速"
                    valueText={`${selectedEntity.attributes.fanSpeed ?? 0}%`}
                    value={selectedEntity.attributes.fanSpeed ?? 0}
                    disabled={disabled}
                    fillColor="bg-sky-400/40"
                    onChange={(v) => setFanSpeed(selectedEntity.entityId, v)}
                  />
                )}
                {selectedEntity.supportedFeatures.oscillate && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleOscillate(selectedEntity.entityId)}
                    className={cn(
                      'flex w-full items-center justify-center gap-2 rounded-2xl border py-2.5 text-xs font-medium transition-colors',
                      selectedEntity.attributes.oscillating
                        ? 'bg-sky-500/15 border-sky-500/30 text-sky-500'
                        : 'bg-surface-subtle border-border/10 text-ink-muted'
                    )}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    左右擺頭：{selectedEntity.attributes.oscillating ? '開啟' : '關閉'}
                  </button>
                )}
              </div>
            )}

            {/* Media Player controls */}
            {selectedEntity.deviceType === 'media_player' &&
              selectedEntity.supportedFeatures.mediaVolume && (
                <BubbleSlider
                  label="音量"
                  valueText={`${selectedEntity.attributes.volumeLevel ?? 0}%`}
                  value={selectedEntity.attributes.volumeLevel ?? 0}
                  disabled={disabled}
                  fillColor="bg-violet-400/40"
                  onChange={(v) => setMediaVolume(selectedEntity.entityId, v)}
                />
              )}

            {/* Metadata footer */}
            <div className="rounded-2xl bg-surface-subtle/70 p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Entity ID</span>
                <span className="font-mono text-[11px] text-ink truncate">
                  {selectedEntity.entityId}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">目前狀態</span>
                <span className="font-medium text-ink">{selectedEntity.state}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">可用性</span>
                <span
                  className={cn(
                    'font-medium',
                    isUnavailable
                      ? 'text-rose-500'
                      : isOn
                        ? 'text-emerald-500'
                        : 'text-ink'
                  )}
                >
                  {selectedEntity.availability}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">最後更新</span>
                <span className="text-ink">{formatRelativeTime(selectedEntity.lastUpdated)}</span>
              </div>
              {selectedEntity.attributes.note && (
                <p className="pt-1 text-[11px] text-amber-500">{selectedEntity.attributes.note}</p>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
