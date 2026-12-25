import { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  Home,
  Square,
  Battery,
  BatteryCharging,
  MapPin,
  RefreshCw,
  Check,
  Trash2,
  Droplets,
  Wind,
  SlidersHorizontal,
  Map as MapIcon,
  Wrench,
  Volume2,
  Lock,
  Moon,
  Flame,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { SelectControlAttr, SmartEntity, SwitchControlAttr } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { TogglePill } from '@/components/ui/TogglePill';
import {
  cn,
  DYSON_DRYING_LABELS,
  DYSON_PASS_LABELS,
  DYSON_SELF_CLEAN_LABELS,
  DYSON_STRATEGY_LABELS,
  DYSON_WATER_LABELS,
  VACUUM_MODE_LABELS,
  VACUUM_STATE_LABELS,
} from '@/lib/utils';

type DysonTab = 'clean' | 'rooms' | 'dock';

interface DysonAppPanelProps {
  entity: SmartEntity;
  disabled: boolean;
}

export function DysonAppPanel({ entity, disabled }: DysonAppPanelProps) {
  const { callRawService } = useHome();
  const [tab, setTab] = useState<DysonTab>('clean');
  const [mapTs, setMapTs] = useState(() => Date.now());
  const [mapError, setMapError] = useState(false);
  const [expandedRoomId, setExpandedRoomId] = useState<string | null>(null);

  const roomSwitches = entity.attributes.roomSwitches ?? [];
  const selectedRooms = roomSwitches.filter((r) => r.state === 'on');
  const dockButtons = entity.attributes.dockButtons ?? {};
  const dockSettings = entity.attributes.dockSettings ?? {};
  const consumables = entity.attributes.consumables;
  const vacuumModes = entity.attributes.vacuumModes ?? [];
  const vacuumModeEntityId = entity.attributes.vacuumModeEntityId;
  const floorMapUrl = entity.attributes.floorMapUrl;

  // Auto-refresh floor map every 10s while actively cleaning/returning
  useEffect(() => {
    if (!floorMapUrl) return;
    if (entity.state !== 'cleaning' && entity.state !== 'returning') return;
    const id = window.setInterval(() => {
      setMapError(false);
      setMapTs(Date.now());
    }, 10_000);
    return () => window.clearInterval(id);
  }, [floorMapUrl, entity.state]);

  const setSelectOption = (attr: SelectControlAttr | undefined, option: string, title: string) => {
    if (!attr) return;
    void callRawService('select', 'select_option', { entity_id: attr.entityId, option }, title);
  };

  const toggleSwitchAttr = (attr: SwitchControlAttr | undefined, label: string) => {
    if (!attr) return;
    void callRawService(
      'switch',
      'toggle',
      { entity_id: attr.entityId },
      `${label}已${attr.on ? '關閉' : '開啟'}`
    );
  };

  const formatTimeForInput = (val?: string) => {
    if (!val) return '22:00';
    return val.slice(0, 5);
  };

  const renderSettingToggleRow = (
    icon: typeof Flame,
    label: string,
    desc: string,
    attr: SwitchControlAttr | undefined,
    iconColor = 'text-sky-500'
  ) => {
    if (!attr) return null;
    const Icon = icon;
    return (
      <div className="flex items-center justify-between gap-3 py-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface-elevated border border-border/10', iconColor)}>
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink truncate">{label}</p>
            <p className="text-[10px] text-ink-muted truncate">{desc}</p>
          </div>
        </div>
        <TogglePill
          checked={attr.on}
          disabled={disabled}
          label={label}
          onChange={() => toggleSwitchAttr(attr, label)}
        />
      </div>
    );
  };

  const renderSelectPills = (
    label: string,
    attr: SelectControlAttr | undefined,
    labelsMap: Record<string, string>,
    activeColor = 'bg-sky-500 text-white border-sky-400'
  ) => {
    if (!attr || attr.options.length === 0) return null;
    return (
      <div className="space-y-1.5">
        <p className="text-[11px] text-ink-muted font-medium">{label}</p>
        <div className="flex flex-wrap gap-1.5">
          {attr.options.map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={disabled}
              onClick={() =>
                setSelectOption(attr, opt, `${label}已設為「${labelsMap[opt] ?? opt}」`)
              }
              className={cn(
                'rounded-full px-3 py-1.5 text-[11px] font-medium border transition-colors disabled:opacity-40',
                attr.value === opt
                  ? activeColor
                  : 'bg-surface-elevated text-ink-muted border-border/10 hover:text-ink'
              )}
            >
              {labelsMap[opt] ?? opt}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* App-style segmented tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-subtle/80 p-1 border border-border/10">
        {[
          { id: 'clean' as const, label: '清掃與地圖', icon: MapIcon },
          { id: 'rooms' as const, label: '房間細部', icon: SlidersHorizontal },
          { id: 'dock' as const, label: '基座與機身', icon: Wrench },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all',
                active
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Clean & Live Map */}
      {tab === 'clean' && (
        <div className="space-y-4">
          {/* Live Floor Map */}
          {floorMapUrl && (
            <div className="relative overflow-hidden rounded-2xl border border-border/15 bg-slate-950/80">
              {!mapError ? (
                <img
                  src={`${floorMapUrl}?t=${mapTs}`}
                  alt="Dyson 即時平面地圖"
                  onError={() => setMapError(true)}
                  className="w-full max-h-56 object-contain bg-slate-950"
                />
              ) : (
                <div className="flex h-36 items-center justify-center text-xs text-ink-muted">
                  平面地圖暫時無法載入（請確認 NAS 容器已更新）
                </div>
              )}
              <div className="absolute top-2.5 left-2.5 rounded-full bg-black/60 backdrop-blur-sm px-2.5 py-1 text-[10px] font-medium text-white border border-white/15">
                地圖：{dockSettings.map?.value || '預設地圖'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setMapError(false);
                  setMapTs(Date.now());
                }}
                aria-label="重新整理地圖"
                className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 backdrop-blur-sm text-white border border-white/15 hover:bg-black/80"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Status Summary */}
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-2xl bg-surface-subtle/75 p-2.5 text-center border border-border/10">
              <p className="text-[10px] text-ink-muted">狀態</p>
              <p className="font-semibold text-ink mt-0.5 truncate">
                {VACUUM_STATE_LABELS[entity.state] ?? entity.state}
              </p>
            </div>
            <div className="rounded-2xl bg-surface-subtle/75 p-2.5 text-center border border-border/10">
              <p className="text-[10px] text-ink-muted inline-flex items-center gap-0.5">
                {entity.attributes.charging ? (
                  <BatteryCharging className="h-3 w-3 text-emerald-500" />
                ) : (
                  <Battery className="h-3 w-3" />
                )}
                電量
              </p>
              <p className="font-semibold tabular-nums text-ink mt-0.5">
                {entity.attributes.battery ?? '--'}%
                {entity.attributes.charging ? ' · 充電' : ''}
              </p>
            </div>
            <div className="rounded-2xl bg-surface-subtle/75 p-2.5 text-center border border-border/10">
              <p className="text-[10px] text-ink-muted inline-flex items-center gap-0.5">
                <MapPin className="h-3 w-3" />
                目前位置
              </p>
              <p className="font-semibold text-ink mt-0.5 truncate">
                {entity.attributes.currentRoom
                  ? (VACUUM_STATE_LABELS[entity.attributes.currentRoom] ??
                    entity.attributes.currentRoom)
                  : '充電座'}
              </p>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                if (dockButtons.wholeHome) {
                  void callRawService(
                    'button',
                    'press',
                    { entity_id: dockButtons.wholeHome },
                    '已啟動全屋清掃'
                  );
                } else {
                  void callRawService(
                    'vacuum',
                    'start',
                    { entity_id: entity.entityId },
                    '已啟動清掃'
                  );
                }
              }}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 py-2.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 disabled:opacity-40"
            >
              <Play className="h-4 w-4" />
              全屋清掃
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                void callRawService('vacuum', 'pause', { entity_id: entity.entityId }, '已暫停清掃')
              }
              className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-surface-subtle border border-border/10 py-2.5 text-[11px] font-semibold text-ink hover:bg-surface-elevated disabled:opacity-40"
            >
              <Pause className="h-4 w-4" />
              暫停
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                void callRawService(
                  'vacuum',
                  'return_to_base',
                  { entity_id: entity.entityId },
                  '正在返回充電座'
                )
              }
              className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-sky-500/15 border border-sky-500/30 py-2.5 text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/25 disabled:opacity-40"
            >
              <Home className="h-4 w-4" />
              返回充電
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                void callRawService('vacuum', 'stop', { entity_id: entity.entityId }, '已停止清掃')
              }
              className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-rose-500/15 border border-rose-500/30 py-2.5 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/25 disabled:opacity-40"
            >
              <Square className="h-4 w-4" />
              停止
            </button>
          </div>

          {/* 7 Room Cleaning Switches */}
          {roomSwitches.length > 0 && (
            <div className="rounded-2xl bg-surface-subtle/70 border border-border/10 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-ink">
                    指定房間清掃（{roomSwitches.length} 間）
                  </p>
                  <p className="text-[10px] text-ink-muted">
                    勾選房間後開始清掃（可切換「房間細部」設定每間吸力與出水量）
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      void callRawService(
                        'switch',
                        'turn_on',
                        { entity_id: roomSwitches.map((r) => r.entityId) },
                        '已全選 7 個房間'
                      )
                    }
                    className="rounded-full bg-surface-elevated border border-border/15 px-2.5 py-1 text-[10px] font-medium text-ink hover:border-sky-400 disabled:opacity-40"
                  >
                    全選
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      void callRawService(
                        'switch',
                        'turn_off',
                        { entity_id: roomSwitches.map((r) => r.entityId) },
                        '已清除選取房間'
                      )
                    }
                    className="rounded-full bg-surface-elevated border border-border/15 px-2.5 py-1 text-[10px] font-medium text-ink-muted hover:text-ink disabled:opacity-40"
                  >
                    清除
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {roomSwitches.map((room) => {
                  const checked = room.state === 'on';
                  const modeLabel = room.mode?.value
                    ? (VACUUM_MODE_LABELS[room.mode.value] ?? room.mode.value)
                    : null;
                  return (
                    <button
                      key={room.entityId}
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        void callRawService(
                          'switch',
                          'toggle',
                          { entity_id: room.entityId },
                          `${room.label}已${checked ? '取消選取' : '加入清掃清單'}`
                        )
                      }
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left transition-colors disabled:opacity-40',
                        checked
                          ? 'bg-sky-500 border-sky-400 text-white'
                          : 'bg-surface-elevated border-border/15 text-ink hover:border-sky-400/50'
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{room.label}</p>
                        <p
                          className={cn(
                            'text-[10px] truncate mt-0.5',
                            checked ? 'text-white/85' : 'text-ink-muted'
                          )}
                        >
                          {room.areaM2 !== undefined ? `${room.areaM2} m²` : ''}
                          {room.areaM2 !== undefined && modeLabel ? ' · ' : ''}
                          {modeLabel ?? ''}
                        </p>
                      </div>
                      {checked ? (
                        <Check className="h-4 w-4 shrink-0" />
                      ) : (
                        <span className="h-4 w-4 rounded-full border border-border/35 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={disabled || selectedRooms.length === 0}
                onClick={() => {
                  if (dockButtons.start) {
                    void callRawService(
                      'button',
                      'press',
                      { entity_id: dockButtons.start },
                      `開始清掃已選 ${selectedRooms.length} 個房間`
                    );
                  } else {
                    void callRawService(
                      'vacuum',
                      'start',
                      { entity_id: entity.entityId },
                      `開始清掃已選 ${selectedRooms.length} 個房間`
                    );
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-sky-500 py-2.5 text-xs font-semibold text-white hover:bg-sky-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Play className="h-3.5 w-3.5" />
                開始清掃已選房間 ({selectedRooms.length})
              </button>
            </div>
          )}

          {/* Global Vacuum Cleaning Mode */}
          {vacuumModeEntityId && vacuumModes.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-ink-muted font-medium">全域清掃模式</p>
              <div className="flex flex-wrap gap-1.5">
                {vacuumModes.map((m) => (
                  <button
                    key={m}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      void callRawService(
                        'select',
                        'select_option',
                        { entity_id: vacuumModeEntityId, option: m },
                        `清掃模式已切換為「${VACUUM_MODE_LABELS[m] ?? m}」`
                      )
                    }
                    className={cn(
                      'rounded-full px-3 py-1.5 text-[11px] font-medium border transition-colors disabled:opacity-40',
                      entity.attributes.vacuumMode === m
                        ? 'bg-violet-500 text-white border-violet-400'
                        : 'bg-surface-subtle text-ink-muted border-border/10 hover:text-ink'
                    )}
                  >
                    {VACUUM_MODE_LABELS[m] ?? m}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Per-Room Fine Settings (My Dyson parity) */}
      {tab === 'rooms' && (
        <div className="space-y-2.5">
          <p className="text-[11px] text-ink-muted">
            仿照 My Dyson App：針對每個房間獨立調整「模式、吸力策略、出水量與清掃次數」（全域模式選「依房間設定」時生效）。
          </p>
          {roomSwitches.map((room, idx) => {
            const isExpanded = expandedRoomId === room.entityId || (expandedRoomId === null && idx === 0);
            const summary = [
              room.mode?.value ? (VACUUM_MODE_LABELS[room.mode.value] ?? room.mode.value) : null,
              room.strategy?.value
                ? (DYSON_STRATEGY_LABELS[room.strategy.value] ?? room.strategy.value)
                : null,
              room.waterLevel?.value
                ? `水量${DYSON_WATER_LABELS[room.waterLevel.value] ?? room.waterLevel.value}`
                : null,
              room.repetitions?.value
                ? (DYSON_PASS_LABELS[room.repetitions.value] ?? room.repetitions.value)
                : null,
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={room.entityId}
                className="rounded-2xl border border-border/10 bg-surface-subtle/70 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedRoomId(isExpanded ? '__none__' : room.entityId)
                  }
                  className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-surface-subtle transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-ink">{room.label}</span>
                      {room.areaM2 !== undefined && (
                        <span className="rounded-full bg-surface-elevated border border-border/10 px-2 py-0.5 text-[10px] text-ink-muted tabular-nums">
                          {room.areaM2} m²
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-ink-muted mt-0.5 truncate">{summary}</p>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 text-ink-muted shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-ink-muted shrink-0" />
                  )}
                </button>

                {isExpanded && (
                  <div className="px-4 pb-3.5 pt-2 border-t border-border/10 space-y-3">
                    {renderSelectPills(
                      '清掃模式',
                      room.mode,
                      VACUUM_MODE_LABELS,
                      'bg-violet-500 text-white border-violet-400'
                    )}
                    {renderSelectPills(
                      '吸力策略',
                      room.strategy,
                      DYSON_STRATEGY_LABELS,
                      'bg-sky-500 text-white border-sky-400'
                    )}
                    {renderSelectPills(
                      '出水量',
                      room.waterLevel,
                      DYSON_WATER_LABELS,
                      'bg-cyan-500 text-white border-cyan-400'
                    )}
                    {renderSelectPills(
                      '清掃次數',
                      room.repetitions,
                      DYSON_PASS_LABELS,
                      'bg-emerald-500 text-white border-emerald-400'
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: Dock, Robot Settings & Consumables */}
      {tab === 'dock' && (
        <div className="space-y-4">
          {/* Dock Maintenance Buttons */}
          {(dockButtons.emptyBin || dockButtons.washMop || dockButtons.dryMop) && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink">基座即時維護</p>
              <div className="grid grid-cols-3 gap-2">
                {dockButtons.emptyBin && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      void callRawService(
                        'button',
                        'press',
                        { entity_id: dockButtons.emptyBin },
                        '已啟動集塵清空'
                      )
                    }
                    className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-surface-subtle border border-border/10 py-3 text-[11px] font-medium text-ink hover:bg-surface-elevated disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4 text-ink-muted" />
                    集塵清空
                  </button>
                )}
                {dockButtons.washMop && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      void callRawService(
                        'button',
                        'press',
                        { entity_id: dockButtons.washMop },
                        '已啟動清洗滾筒'
                      )
                    }
                    className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-surface-subtle border border-border/10 py-3 text-[11px] font-medium text-ink hover:bg-surface-elevated disabled:opacity-40"
                  >
                    <Droplets className="h-4 w-4 text-sky-500" />
                    清洗滾筒
                  </button>
                )}
                {dockButtons.dryMop && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      void callRawService(
                        'button',
                        'press',
                        { entity_id: dockButtons.dryMop },
                        '已啟動烘乾滾筒'
                      )
                    }
                    className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-surface-subtle border border-border/10 py-3 text-[11px] font-medium text-ink hover:bg-surface-elevated disabled:opacity-40"
                  >
                    <Wind className="h-4 w-4 text-amber-500" />
                    烘乾滾筒
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Wash / Mop & Dock Switches */}
          <div className="rounded-2xl bg-surface-subtle/70 border border-border/10 px-3.5 py-2 divide-y divide-border/10">
            {renderSettingToggleRow(
              Flame,
              '熱水拖地',
              '拖地時使用溫熱水增強去污',
              dockSettings.hotWaterMopping,
              'text-amber-500'
            )}
            {renderSettingToggleRow(
              Sparkles,
              '自動添加清潔液',
              '洗拖時自動混合 Dyson 清潔液',
              dockSettings.cleaningSolutionSwitch,
              'text-emerald-500'
            )}
            {renderSettingToggleRow(
              Droplets,
              '延長滾筒預濕',
              '出發前加長滾筒浸潤準備時間',
              dockSettings.extendedRollerPrep,
              'text-sky-500'
            )}
            {renderSettingToggleRow(
              Flame,
              '熱水自清潔',
              '回基座後以熱水清洗拖地滾筒',
              dockSettings.hotWaterSelfCleaning,
              'text-rose-500'
            )}
          </div>

          {/* Dock Frequency & Drying Duration */}
          <div className="rounded-2xl bg-surface-subtle/70 border border-border/10 p-3.5 space-y-3">
            {renderSelectPills(
              '滾筒自清潔頻率',
              dockSettings.selfCleaningFreq,
              DYSON_SELF_CLEAN_LABELS,
              'bg-sky-500 text-white border-sky-400'
            )}
            {renderSelectPills(
              '滾筒烘乾時長',
              dockSettings.rollerDryingDuration,
              DYSON_DRYING_LABELS,
              'bg-amber-500 text-white border-amber-400'
            )}
          </div>

          {/* Robot Preferences */}
          <div className="rounded-2xl bg-surface-subtle/70 border border-border/10 px-3.5 py-2 divide-y divide-border/10">
            {renderSettingToggleRow(
              Volume2,
              '機身語音提示',
              '清掃與異常時播放語音播報',
              dockSettings.voicePrompts,
              'text-violet-500'
            )}
            {dockSettings.volume && (
              <div className="py-2.5 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-ink">語音音量</span>
                  <span className="tabular-nums text-ink-muted font-semibold">
                    {dockSettings.volume.value}%
                  </span>
                </div>
                <input
                  type="range"
                  min={dockSettings.volume.min}
                  max={dockSettings.volume.max}
                  step={dockSettings.volume.step}
                  value={dockSettings.volume.value}
                  disabled={disabled}
                  onChange={(e) =>
                    void callRawService(
                      'number',
                      'set_value',
                      { entity_id: dockSettings.volume!.entityId, value: Number(e.target.value) },
                      `機身音量已設為 ${e.target.value}%`
                    )
                  }
                  className="w-full accent-violet-500"
                />
              </div>
            )}
            {renderSettingToggleRow(
              Lock,
              '兒童安全鎖',
              '防止誤觸機身實體按鍵',
              dockSettings.childLock,
              'text-rose-500'
            )}
            {renderSettingToggleRow(
              Moon,
              '勿擾模式',
              '指定時段內不自動清掃與語音播報',
              dockSettings.doNotDisturb,
              'text-indigo-400'
            )}
            {(dockSettings.dndStart || dockSettings.dndEnd) && (
              <div className="py-2.5 grid grid-cols-2 gap-2 text-xs">
                {dockSettings.dndStart && (
                  <label className="space-y-1">
                    <span className="text-[10px] text-ink-muted">勿擾開始</span>
                    <input
                      type="time"
                      disabled={disabled}
                      value={formatTimeForInput(dockSettings.dndStart.value)}
                      onChange={(e) =>
                        void callRawService(
                          'time',
                          'set_value',
                          {
                            entity_id: dockSettings.dndStart!.entityId,
                            time: `${e.target.value}:00`,
                          },
                          `勿擾開始時間已設為 ${e.target.value}`
                        )
                      }
                      className="w-full rounded-xl border border-border/15 bg-surface-elevated px-2.5 py-1.5 text-xs text-ink"
                    />
                  </label>
                )}
                {dockSettings.dndEnd && (
                  <label className="space-y-1">
                    <span className="text-[10px] text-ink-muted">勿擾結束</span>
                    <input
                      type="time"
                      disabled={disabled}
                      value={formatTimeForInput(dockSettings.dndEnd.value)}
                      onChange={(e) =>
                        void callRawService(
                          'time',
                          'set_value',
                          {
                            entity_id: dockSettings.dndEnd!.entityId,
                            time: `${e.target.value}:00`,
                          },
                          `勿擾結束時間已設為 ${e.target.value}`
                        )
                      }
                      className="w-full rounded-xl border border-border/15 bg-surface-elevated px-2.5 py-1.5 text-xs text-ink"
                    />
                  </label>
                )}
              </div>
            )}
          </div>

          {/* Consumables Usage */}
          {consumables && (
            <div className="rounded-2xl bg-surface-subtle/60 border border-border/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">耗材使用率</span>
                {entity.attributes.cleaningSolution && (
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                      entity.attributes.cleaningSolution === 'ok'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-amber-500/15 text-amber-500'
                    )}
                  >
                    清潔液：{entity.attributes.cleaningSolution === 'ok' ? '充足' : '需補充'}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                {[
                  { label: '主滾刷', val: consumables.brushBar },
                  { label: '拖地滾筒', val: consumables.mopRoller },
                  { label: '邊刷', val: consumables.sideBrushes },
                  { label: '機身濾網', val: consumables.robotFilter },
                  { label: '基座濾網', val: consumables.dockFilter },
                ]
                  .filter((x) => x.val !== undefined)
                  .map((item) => (
                    <div key={item.label} className="space-y-0.5">
                      <div className="flex justify-between text-ink-muted">
                        <span>{item.label}</span>
                        <span className="tabular-nums font-medium text-ink">{item.val}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-border/15 overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full',
                            (item.val ?? 0) >= 85
                              ? 'bg-rose-500'
                              : (item.val ?? 0) >= 60
                                ? 'bg-amber-500'
                                : 'bg-sky-500'
                          )}
                          style={{ width: `${Math.min(100, item.val ?? 0)}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
