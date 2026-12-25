import { Sparkles, Play, Loader2 } from 'lucide-react';
import type { AutomationModel, ScriptModel } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { GlassCard } from '@/components/ui/GlassCard';
import { TogglePill } from '@/components/ui/TogglePill';
import { formatRelativeTime } from '@/lib/utils';

export function AutomationCard({ automation }: { automation: AutomationModel }) {
  const { isOffline, toggleAutomation } = useHome();

  return (
    <GlassCard className="rounded-3xl p-4 flex items-start justify-between gap-4">
      <div className="flex items-start gap-3 min-w-0">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
            automation.enabled
              ? 'bg-emerald-500/15 text-emerald-500'
              : 'bg-surface-subtle text-ink-muted'
          }`}
        >
          <Sparkles className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">{automation.name}</p>
          <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">{automation.description}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
            <span className="rounded-full bg-surface-subtle px-2 py-0.5">
              {automation.triggerSummary}
            </span>
            <span>上次觸發：{formatRelativeTime(automation.lastTriggered)}</span>
          </div>
        </div>
      </div>

      <TogglePill
        checked={automation.enabled}
        disabled={isOffline}
        label={`切換自動化 ${automation.name}`}
        onChange={() => toggleAutomation(automation.id)}
      />
    </GlassCard>
  );
}

export function ScriptCard({ script }: { script: ScriptModel }) {
  const { isOffline, runScript } = useHome();

  return (
    <GlassCard className="rounded-3xl p-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink truncate">{script.name}</p>
        <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">{script.description}</p>
        <p className="mt-1.5 text-[11px] text-ink-muted">
          上次執行：{script.lastTriggered ? formatRelativeTime(script.lastTriggered) : '尚未執行'}
        </p>
      </div>
      <button
        type="button"
        disabled={isOffline || script.running}
        onClick={() => runScript(script.id)}
        className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-sky-500 px-4 text-xs font-semibold text-white hover:bg-sky-600 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
      >
        {script.running ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            執行中
          </>
        ) : (
          <>
            <Play className="h-3.5 w-3.5" />
            執行
          </>
        )}
      </button>
    </GlassCard>
  );
}
