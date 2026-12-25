import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Home,
  LogOut,
  Sun,
  Moon,
  Monitor,
  Film,
  Droplets,
  Bot,
  Power,
  Lightbulb,
  Trash2,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Check,
  Minus,
  Plus,
} from 'lucide-react';
import type { PresetScene, PresetSceneAction, PresetSceneIcon, SceneModel } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { TogglePill } from '@/components/ui/TogglePill';
import { cn, HVAC_MODE_LABELS } from '@/lib/utils';

export const PRESET_SCENE_ICONS: Record<PresetSceneIcon, typeof Home> = {
  home: Home,
  'log-out': LogOut,
  sun: Sun,
  moon: Moon,
  monitor: Monitor,
  film: Film,
  droplets: Droplets,
  bot: Bot,
  power: Power,
};

export const PRESET_ACCENT_STYLES: Record<SceneModel['accent'], string> = {
  amber: 'bg-amber-500/15 text-amber-500 border-amber-500/25',
  blue: 'bg-sky-500/15 text-sky-500 border-sky-500/25',
  emerald: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/25',
  violet: 'bg-violet-500/15 text-violet-500 border-violet-500/25',
  rose: 'bg-rose-500/15 text-rose-500 border-rose-500/25',
};

const HUMIDIFIER_MODES = [
  'smart_humidity',
  'quiet_humidity',
  'intensive_dry',
  'rapid_humidity',
  'clothes_dry',
  'air_clean',
];

const AUTO_OFF_OPTIONS = [0, 1, 2, 4, 6, 8];

const VACUUM_COMMANDS: Array<{ id: 'whole_home' | 'rooms' | 'return_to_base' | 'pause' | 'stop'; label: string }> = [
  { id: 'whole_home', label: '全屋清掃' },
  { id: 'rooms', label: '指定房間' },
  { id: 'return_to_base', label: '返回充電' },
  { id: 'pause', label: '暫停' },
  { id: 'stop', label: '停止' },
];

// Room switches and entity IDs are dynamically discovered from connected Home Assistant entities.

export function summarizePresetAction(
  action: PresetSceneAction,
  entities: Array<{ entityId: string; friendlyName: string; attributes?: { roomSwitches?: Array<{ entityId: string; label: string }> } }>,
  scenes: SceneModel[]
): string {
  if (action.type === 'all_lights_off') return '全屋關燈';
  if (action.type === 'light') {
    const name = entities.find((e) => e.entityId === action.entityId)?.friendlyName ?? action.entityId;
    return `${name} ${action.state === 'on' ? (action.brightness ? `開 ${action.brightness}%` : '開') : '關'}`;
  }
  if (action.type === 'humidifier') {
    if (action.state === 'off') return '關閉除濕機';
    const parts = [`除濕機 ${action.humidity ?? 50}%`];
    if (action.autoOffHours) parts.push(`${action.autoOffHours}h 關機`);
    return parts.join(' · ');
  }
  if (action.type === 'vacuum') {
    if (action.command === 'whole_home') return '掃地機全屋清掃';
    if (action.command === 'rooms') return `掃地機掃 ${action.roomEntityIds?.length ?? 0} 間`;
    if (action.command === 'return_to_base') return '掃地機回充';
    if (action.command === 'pause') return '掃地機暫停';
    return '掃地機停止';
  }
  const sName = scenes.find((s) => s.entityId === action.sceneEntityId)?.name ?? action.sceneEntityId;
  return `情境：${sName}`;
}

interface PresetSceneEditorModalProps {
  scene: PresetScene | null;
  onClose: () => void;
}

export function PresetSceneEditorModal({ scene, onClose }: PresetSceneEditorModalProps) {
  const {
    entities,
    scenes,
    isOffline,
    updatePresetScene,
    resetPresetScene,
    executePresetScene,
  } = useHome();

  const [draft, setDraft] = useState<PresetScene | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(scene ? structuredClone(scene) : null);
  }, [scene]);

  const lightEntities = entities.filter((e) => e.deviceType === 'light');
  const humidifierEntity = entities.find((e) => e.deviceType === 'humidifier');
  const vacuumEntity = entities.find((e) => e.deviceType === 'vacuum');

  const roomSwitchOptions = (vacuumEntity?.attributes.roomSwitches ?? []).map((r) => ({
    entityId: r.entityId,
    label: r.label,
  }));

  const updateActionAt = (index: number, next: PresetSceneAction) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const actions = prev.actions.slice();
      actions[index] = next;
      return { ...prev, actions };
    });
  };

  const removeActionAt = (index: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return { ...prev, actions: prev.actions.filter((_, i) => i !== index) };
    });
  };

  const addAction = (kind: PresetSceneAction['type']) => {
    setDraft((prev) => {
      if (!prev) return prev;
      let newAction: PresetSceneAction;
      if (kind === 'all_lights_off') {
        newAction = { type: 'all_lights_off' };
      } else if (kind === 'light') {
        const firstLight = lightEntities[0];
        if (!firstLight) return prev;
        newAction = {
          type: 'light',
          entityId: firstLight.entityId,
          state: 'on',
          brightness: firstLight.supportedFeatures.light?.brightness ? 80 : undefined,
        };
      } else if (kind === 'humidifier') {
        newAction = {
          type: 'humidifier',
          entityId: humidifierEntity?.entityId ?? '',
          state: 'on',
          humidity: 50,
          mode: 'smart_humidity',
          autoOffHours: 4,
        };
      } else if (kind === 'vacuum') {
        newAction = {
          type: 'vacuum',
          entityId: vacuumEntity?.entityId ?? '',
          command: 'rooms',
          roomEntityIds: [],
        };
      } else {
        const firstScene = scenes[0];
        if (!firstScene) return prev;
        newAction = { type: 'ha_scene', sceneEntityId: firstScene.entityId };
      }
      return { ...prev, actions: [...prev.actions, newAction] };
    });
  };

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await updatePresetScene({
        ...draft,
        name: draft.name.trim() || '未命名情境',
        description: draft.description.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!draft) return;
    if (!window.confirm(`確定要將「${draft.name}」還原成系統預設值嗎？`)) return;
    await resetPresetScene(draft.id);
    onClose();
  };

  const Icon = draft ? PRESET_SCENE_ICONS[draft.icon] : Home;

  return (
    <AnimatePresence>
      {draft && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`設定 ${draft.name}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, y: 36, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.97 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="relative z-10 flex w-full max-w-2xl max-h-[90dvh] flex-col rounded-t-[2rem] md:rounded-[2rem] glass-surface-strong border border-border/15 shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border/10">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border',
                    PRESET_ACCENT_STYLES[draft.accent]
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-ink truncate">設定情境：{draft.name}</h2>
                  <p className="text-[11px] text-ink-muted">
                    自訂點擊後要執行的設備動作（門鎖、NAS 開關與 LG 電源已安全排除）
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-ink-muted hover:text-ink"
                aria-label="關閉視窗"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Basic Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-ink-muted font-medium">情境名稱</span>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="w-full rounded-2xl border border-border/15 bg-surface-subtle/80 px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                  />
                </label>

                <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/10 bg-surface-subtle/70 px-3.5 py-2.5">
                  <div>
                    <p className="text-xs font-medium text-ink">釘選至首頁</p>
                    <p className="text-[10px] text-ink-muted">顯示在首頁「常用情境模式」膠囊列</p>
                  </div>
                  <TogglePill
                    checked={draft.pinnedOnHome}
                    label="釘選至首頁"
                    onChange={() => setDraft({ ...draft, pinnedOnHome: !draft.pinnedOnHome })}
                  />
                </div>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-ink-muted font-medium">情境說明</span>
                <input
                  type="text"
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  placeholder="輸入簡短說明..."
                  className="w-full rounded-2xl border border-border/15 bg-surface-subtle/80 px-3.5 py-2.5 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </label>

              {/* Quick Add Action Bar */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink">加入執行動作</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => addAction('all_lights_off')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/15 bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink hover:border-amber-400/60"
                  >
                    <Power className="h-3.5 w-3.5 text-amber-500" /> + 全屋關燈
                  </button>
                  <button
                    type="button"
                    disabled={lightEntities.length === 0}
                    onClick={() => addAction('light')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/15 bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink hover:border-amber-400/60 disabled:opacity-40"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-400" /> + 燈光控制
                  </button>
                  <button
                    type="button"
                    onClick={() => addAction('humidifier')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/15 bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink hover:border-sky-400/60"
                  >
                    <Droplets className="h-3.5 w-3.5 text-sky-500" /> + 除濕機
                  </button>
                  <button
                    type="button"
                    onClick={() => addAction('vacuum')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/15 bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink hover:border-emerald-400/60"
                  >
                    <Bot className="h-3.5 w-3.5 text-emerald-500" /> + 掃地機器人
                  </button>
                  <button
                    type="button"
                    disabled={scenes.length === 0}
                    onClick={() => addAction('ha_scene')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/15 bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink hover:border-violet-400/60 disabled:opacity-40"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-violet-500" /> + Hue/HA 情境
                  </button>
                </div>
              </div>

              {/* Action List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-ink">
                    已設定動作（{draft.actions.length}）
                  </p>
                </div>

                {draft.actions.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border/20 bg-surface-subtle/50 p-5 text-center text-xs text-ink-muted">
                    尚未加入任何動作，請點擊上方「+ 加入執行動作」按鈕選擇設備。
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {draft.actions.map((action, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-border/10 bg-surface-subtle/75 p-3.5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink">
                            #{idx + 1}{' '}
                            {action.type === 'all_lights_off'
                              ? '全屋關燈'
                              : action.type === 'light'
                                ? '燈光控制'
                                : action.type === 'humidifier'
                                  ? 'LG 除濕機'
                                  : action.type === 'vacuum'
                                    ? 'Dyson 掃地機器人'
                                    : 'Hue / HA 情境'}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeActionAt(idx)}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-rose-500/15 hover:text-rose-500"
                            aria-label="刪除此動作"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {action.type === 'all_lights_off' && (
                          <p className="text-[11px] text-ink-muted">
                            執行時會關閉所有燈具與 Apple Home 輔助燈光開關。
                          </p>
                        )}

                        {action.type === 'light' && (() => {
                          const targetLight = lightEntities.find((l) => l.entityId === action.entityId);
                          const supportsBrightness = Boolean(targetLight?.supportedFeatures.light?.brightness);
                          return (
                            <div className="space-y-2.5">
                              <div className="flex flex-col sm:flex-row gap-2">
                                <select
                                  value={action.entityId}
                                  onChange={(e) => {
                                    const nextL = lightEntities.find((l) => l.entityId === e.target.value);
                                    updateActionAt(idx, {
                                      ...action,
                                      entityId: e.target.value,
                                      brightness: nextL?.supportedFeatures.light?.brightness
                                        ? (action.brightness ?? 80)
                                        : undefined,
                                    });
                                  }}
                                  className="flex-1 rounded-xl border border-border/15 bg-surface-elevated px-3 py-2 text-xs text-ink"
                                >
                                  {lightEntities.map((l) => (
                                    <option key={l.entityId} value={l.entityId}>
                                      {l.friendlyName}（{l.brand}）
                                    </option>
                                  ))}
                                </select>
                                <div className="flex gap-1.5 shrink-0">
                                  {(['on', 'off'] as const).map((st) => (
                                    <button
                                      key={st}
                                      type="button"
                                      onClick={() => updateActionAt(idx, { ...action, state: st })}
                                      className={cn(
                                        'rounded-full px-3.5 py-1.5 text-xs font-medium border',
                                        action.state === st
                                          ? st === 'on'
                                            ? 'bg-amber-500 text-white border-amber-400'
                                            : 'bg-surface-elevated text-ink border-border/30'
                                          : 'bg-surface-subtle text-ink-muted border-border/10'
                                      )}
                                    >
                                      {st === 'on' ? '開啟' : '關閉'}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {action.state === 'on' && supportsBrightness && (
                                <div className="flex items-center gap-3 text-xs">
                                  <span className="text-ink-muted shrink-0">亮度</span>
                                  <input
                                    type="range"
                                    min={5}
                                    max={100}
                                    step={5}
                                    value={action.brightness ?? 80}
                                    onChange={(e) =>
                                      updateActionAt(idx, {
                                        ...action,
                                        brightness: Number(e.target.value),
                                      })
                                    }
                                    className="flex-1 accent-amber-500"
                                  />
                                  <span className="w-10 text-right tabular-nums font-semibold text-ink">
                                    {action.brightness ?? 80}%
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {action.type === 'humidifier' && (
                          <div className="space-y-2.5">
                            <div className="flex gap-2">
                              {(['on', 'off'] as const).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => updateActionAt(idx, { ...action, state: st })}
                                  className={cn(
                                    'rounded-full px-4 py-1.5 text-xs font-medium border',
                                    action.state === st
                                      ? st === 'on'
                                        ? 'bg-sky-500 text-white border-sky-400'
                                        : 'bg-surface-elevated text-ink border-border/30'
                                      : 'bg-surface-subtle text-ink-muted border-border/10'
                                  )}
                                >
                                  {st === 'on' ? '開啟除濕機' : '關閉除濕機'}
                                </button>
                              ))}
                            </div>

                            {action.state === 'on' && (
                              <div className="space-y-2.5 pt-1">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="text-ink-muted">目標濕度</span>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateActionAt(idx, {
                                          ...action,
                                          humidity: Math.max(30, (action.humidity ?? 50) - 5),
                                        })
                                      }
                                      className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-elevated border border-border/15 text-ink"
                                    >
                                      <Minus className="h-3 w-3" />
                                    </button>
                                    <span className="w-10 text-center font-semibold tabular-nums text-ink">
                                      {action.humidity ?? 50}%
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateActionAt(idx, {
                                          ...action,
                                          humidity: Math.min(70, (action.humidity ?? 50) + 5),
                                        })
                                      }
                                      className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-elevated border border-border/15 text-ink"
                                    >
                                      <Plus className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                  {HUMIDIFIER_MODES.map((m) => (
                                    <button
                                      key={m}
                                      type="button"
                                      onClick={() => updateActionAt(idx, { ...action, mode: m })}
                                      className={cn(
                                        'rounded-full px-2.5 py-1 text-[11px] font-medium border',
                                        (action.mode ?? 'smart_humidity') === m
                                          ? 'bg-sky-500 text-white border-sky-400'
                                          : 'bg-surface-elevated text-ink-muted border-border/10'
                                      )}
                                    >
                                      {HVAC_MODE_LABELS[m] ?? m}
                                    </button>
                                  ))}
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="text-ink-muted mr-1">定時關機：</span>
                                  {AUTO_OFF_OPTIONS.map((h) => (
                                    <button
                                      key={h}
                                      type="button"
                                      onClick={() =>
                                        updateActionAt(idx, {
                                          ...action,
                                          autoOffHours: h === 0 ? undefined : h,
                                        })
                                      }
                                      className={cn(
                                        'rounded-full px-2.5 py-1 font-medium border',
                                        (action.autoOffHours ?? 0) === h
                                          ? 'bg-amber-500 text-white border-amber-400'
                                          : 'bg-surface-elevated text-ink-muted border-border/10'
                                      )}
                                    >
                                      {h === 0 ? '不設定' : `${h}h`}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {action.type === 'vacuum' && (
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap gap-1.5">
                              {VACUUM_COMMANDS.map((cmd) => (
                                <button
                                  key={cmd.id}
                                  type="button"
                                  onClick={() => updateActionAt(idx, { ...action, command: cmd.id })}
                                  className={cn(
                                    'rounded-full px-3 py-1.5 text-[11px] font-medium border',
                                    action.command === cmd.id
                                      ? 'bg-emerald-500 text-white border-emerald-400'
                                      : 'bg-surface-elevated text-ink-muted border-border/10'
                                  )}
                                >
                                  {cmd.label}
                                </button>
                              ))}
                            </div>

                            {action.command === 'rooms' && (
                              roomSwitchOptions.length > 0 ? (
                                <div className="grid grid-cols-2 gap-1.5 pt-1">
                                  {roomSwitchOptions.map((room) => {
                                    const checked = action.roomEntityIds?.includes(room.entityId) ?? false;
                                    return (
                                      <button
                                        key={room.entityId}
                                        type="button"
                                        onClick={() => {
                                          const cur = action.roomEntityIds ?? [];
                                          const nextRooms = checked
                                            ? cur.filter((id) => id !== room.entityId)
                                            : [...cur, room.entityId];
                                          updateActionAt(idx, { ...action, roomEntityIds: nextRooms });
                                        }}
                                        className={cn(
                                          'flex items-center justify-between gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium',
                                          checked
                                            ? 'bg-sky-500 text-white border-sky-400'
                                            : 'bg-surface-elevated text-ink border-border/15'
                                        )}
                                      >
                                        <span className="truncate">{room.label}</span>
                                        {checked && <Check className="h-3 w-3 shrink-0" />}
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : (
                                <p className="rounded-xl bg-surface-elevated/70 border border-border/10 px-3 py-2 text-[11px] text-ink-muted">
                                  尚未偵測到掃地機器人分區開關，連接真實 Home Assistant 後會自動列出你的房間清單。
                                </p>
                              )
                            )}
                          </div>
                        )}

                        {action.type === 'ha_scene' && (
                          <select
                            value={action.sceneEntityId}
                            onChange={(e) =>
                              updateActionAt(idx, { ...action, sceneEntityId: e.target.value })
                            }
                            className="w-full rounded-xl border border-border/15 bg-surface-elevated px-3 py-2 text-xs text-ink"
                          >
                            {scenes.map((s) => (
                              <option key={s.entityId} value={s.entityId}>
                                {s.name}（{s.entityId}）
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 pb-safe md:pb-3.5 border-t border-border/10">
              <button
                type="button"
                onClick={() => void handleReset()}
                className="inline-flex items-center gap-1.5 rounded-full border border-border/15 bg-surface-subtle px-3.5 py-2 text-xs font-medium text-ink-muted hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" /> 還原預設
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isOffline || draft.actions.length === 0}
                  onClick={() => void executePresetScene(draft.id, draft)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 disabled:opacity-40"
                >
                  <Play className="h-3.5 w-3.5" /> 測試執行
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-40"
                >
                  <Save className="h-3.5 w-3.5" /> {saving ? '儲存中...' : '儲存設定'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
