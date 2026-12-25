import { RefreshCw } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useHome } from '@/context/HomeContext';
import { NASStatusCard } from '@/components/NASStatusCard';
import { SystemStatusCard } from '@/components/SystemStatusCard';
import { ConnectionStatus } from '@/components/ConnectionStatus';
import { GlassCard } from '@/components/ui/GlassCard';
import { cn, formatRelativeTime } from '@/lib/utils';

export function SystemPage() {
  const { nas, system, entities, theme, mode, refreshSnapshot, openEntityDetail } = useHome();
  const unavailable = entities.filter((e) => e.availability === 'unavailable');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-bold text-ink">NAS 與系統監控</h2>
          <p className="text-xs text-ink-muted mt-1">
            監控 Home Assistant 中樞與 Synology NAS 運作狀態。
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshSnapshot()}
          className="inline-flex items-center gap-2 rounded-full glass-surface px-4 py-2 text-xs font-medium text-ink hover:bg-surface-elevated transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          重新同步資料
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SystemStatusCard system={system} />
        <NASStatusCard nas={nas} />
      </div>

      {/* NAS CPU / RAM history chart when available */}
      {nas && nas.history.length > 0 && (
        <GlassCard className="rounded-bubble p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">{nas.model} 負載趨勢</h3>
              <p className="text-xs text-ink-muted">CPU 與記憶體使用率（Mock 示意曲線）</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sky-500" /> CPU
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-violet-500" /> RAM
              </span>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={nas.history} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)'}
                />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 16,
                    border: '1px solid rgba(148,163,184,0.2)',
                    backgroundColor:
                      theme === 'dark' ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.95)',
                    color: theme === 'dark' ? '#f8fafc' : '#0f172a',
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="cpu"
                  name="CPU (%)"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="ram"
                  name="RAM (%)"
                  stroke="#8b5cf6"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      )}

      {/* Diagnostics & Offline Guard tester */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GlassCard className="rounded-bubble p-4 space-y-3">
          <h3 className="text-sm font-semibold text-ink">連線模式與離線保護</h3>
          <p className="text-xs text-ink-muted">
            可切換「真實 HA / Mock 展示」或測試「模擬離線狀態」，驗證斷線鎖定保護機制。
          </p>
          <ConnectionStatus showOfflineToggle />
        </GlassCard>

        <GlassCard className="rounded-bubble p-4 space-y-3">
          <h3 className="text-sm font-semibold text-ink">系統異常清單</h3>
          {unavailable.length === 0 ? (
            <p className="text-xs text-emerald-500">所有設備狀態皆無 unavailable 異常。</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {unavailable.map((e) => (
                <li
                  key={e.entityId}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-rose-500/10 border border-rose-500/20 px-3 py-2"
                >
                  <span className="font-medium text-ink truncate">{e.friendlyName}</span>
                  <span className="font-mono text-[10px] text-rose-500 shrink-0">unavailable</span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>

      {/* Live HA Entity Overview Table */}
      {mode === 'ha-live' && (
        <GlassCard className="rounded-bubble p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                目前 HA 實體總覽（即時串流）
              </h3>
              <p className="text-xs text-ink-muted">
                共 {entities.length} 個真實 Home Assistant 實體，透過 WebSocket 即時更新。
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border/10 text-ink-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">Entity ID</th>
                  <th className="py-2 pr-3 font-medium">名稱</th>
                  <th className="py-2 pr-3 font-medium">狀態</th>
                  <th className="py-2 font-medium whitespace-nowrap">最後更新</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/5">
                {entities.map((e) => (
                  <tr
                    key={e.entityId}
                    onClick={() => openEntityDetail(e.entityId)}
                    className="cursor-pointer hover:bg-surface-subtle/50 transition-colors"
                  >
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-ink-muted whitespace-nowrap">
                      {e.entityId}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-ink max-w-[200px] truncate">
                      {e.friendlyName}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-medium',
                          e.availability === 'unavailable'
                            ? 'bg-rose-500/15 text-rose-500'
                            : e.availability === 'unknown'
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        )}
                      >
                        {e.state}
                      </span>
                    </td>
                    <td className="py-2.5 text-ink-muted whitespace-nowrap">
                      {formatRelativeTime(e.lastUpdated)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}
    </div>
  );
}
