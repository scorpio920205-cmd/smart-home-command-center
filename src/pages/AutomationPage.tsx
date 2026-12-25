import { useState } from 'react';
import { Settings2, Play, RotateCcw } from 'lucide-react';
import type { PresetScene } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { GlassCard } from '@/components/ui/GlassCard';
import { SceneCard } from '@/components/SceneCard';
import { AutomationCard, ScriptCard } from '@/components/AutomationCard';
import {
  PRESET_ACCENT_STYLES,
  PRESET_SCENE_ICONS,
  PresetSceneEditorModal,
  summarizePresetAction,
} from '@/components/PresetSceneEditorModal';
import { cn } from '@/lib/utils';

export function AutomationPage() {
  const {
    presetScenes,
    entities,
    scenes,
    scripts,
    automations,
    isOffline,
    executePresetScene,
    resetAllPresetScenes,
  } = useHome();
  const [editingScene, setEditingScene] = useState<PresetScene | null>(null);
  const enabledCount = automations.filter((a) => a.enabled).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink">情境與自動化</h2>
        <p className="text-xs text-ink-muted mt-1">
          自訂 9 組常用預設情境（可自由搭配燈光、除濕機定時、Dyson 分區清掃與 Hue 情境），並管理 HA 自動化。
        </p>
      </div>

      {/* 9 Editable Preset Scenes */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">預設情境（9 組 · 點擊「設定」自訂動作）</h3>
            <p className="text-[11px] text-ink-muted mt-0.5">
              設定自動同步儲存至後端，手機與電腦皆可使用同一組情境。
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('確定要將全部 9 個預設情境還原為初始狀態嗎？')) {
                void resetAllPresetScenes();
              }
            }}
            className="inline-flex items-center gap-1 rounded-full border border-border/15 bg-surface-subtle px-3 py-1.5 text-[11px] font-medium text-ink-muted hover:text-ink"
          >
            <RotateCcw className="h-3 w-3" /> 全部還原預設
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {presetScenes.map((preset) => {
            const Icon = PRESET_SCENE_ICONS[preset.icon];
            const actionSummaries = preset.actions.map((a) =>
              summarizePresetAction(a, entities, scenes)
            );

            return (
              <GlassCard
                key={preset.id}
                className="rounded-bubble p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border',
                      PRESET_ACCENT_STYLES[preset.accent]
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-semibold text-ink">{preset.name}</p>
                      {preset.pinnedOnHome && (
                        <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-500">
                          首頁
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-ink-muted leading-relaxed line-clamp-2">
                      {preset.description}
                    </p>
                  </div>
                </div>

                {/* Action summary pills */}
                <div className="flex flex-wrap gap-1.5 min-h-[1.5rem]">
                  {actionSummaries.length > 0 ? (
                    actionSummaries.slice(0, 3).map((label, i) => (
                      <span
                        key={i}
                        className="rounded-full bg-surface-subtle border border-border/10 px-2.5 py-0.5 text-[10px] text-ink-muted truncate max-w-full"
                      >
                        {label}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-amber-500/90">
                      尚未設定動作（點擊「設定」加入設備）
                    </span>
                  )}
                  {actionSummaries.length > 3 && (
                    <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[10px] text-ink-muted">
                      +{actionSummaries.length - 3}
                    </span>
                  )}
                </div>

                {/* Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/10">
                  <button
                    type="button"
                    disabled={isOffline}
                    onClick={() => void executePresetScene(preset.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-sky-500 py-2 text-xs font-semibold text-white hover:bg-sky-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Play className="h-3.5 w-3.5" /> 執行
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingScene(preset)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-border/15 bg-surface-subtle py-2 text-xs font-medium text-ink hover:bg-surface-elevated transition-colors"
                  >
                    <Settings2 className="h-3.5 w-3.5" /> 設定
                  </button>
                </div>
              </GlassCard>
            );
          })}
        </div>
      </section>

      {/* HA / Hue Scenes */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">Hue / HA 原始情境（Scenes）</h3>
          <span className="text-xs text-ink-muted">{scenes.length} 個情境</span>
        </div>
        {scenes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {scenes.map((scene) => (
              <SceneCard key={scene.id} scene={scene} />
            ))}
          </div>
        ) : (
          <GlassCard className="rounded-3xl p-4 text-xs text-ink-muted">
            Home Assistant 目前尚無 `scene.*` 實體。
          </GlassCard>
        )}
      </section>

      {/* Scripts */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">執行腳本（Scripts）</h3>
          <span className="text-xs text-ink-muted">{scripts.length} 個腳本</span>
        </div>
        {scripts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {scripts.map((script) => (
              <ScriptCard key={script.id} script={script} />
            ))}
          </div>
        ) : (
          <GlassCard className="rounded-3xl p-4 text-xs text-ink-muted">
            Home Assistant 目前尚無 `script.*` 實體。
          </GlassCard>
        )}
      </section>

      {/* Automations */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">自動化規則（Automations）</h3>
          <span className="text-xs text-ink-muted">
            啟用 {enabledCount} / {automations.length}
          </span>
        </div>
        {automations.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {automations.map((auto) => (
              <AutomationCard key={auto.id} automation={auto} />
            ))}
          </div>
        ) : (
          <GlassCard className="rounded-3xl p-4 text-xs text-ink-muted">
            Home Assistant 目前尚無 `automation.*` 實體。
          </GlassCard>
        )}
      </section>

      <PresetSceneEditorModal scene={editingScene} onClose={() => setEditingScene(null)} />
    </div>
  );
}
