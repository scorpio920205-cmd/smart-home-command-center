import { ShieldCheck, ShieldAlert, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { GlassCard } from '@/components/ui/GlassCard';
import { SensorCard } from '@/components/SensorCard';
import { DeviceCard } from '@/components/DeviceCard';
import { CameraCard } from '@/components/CameraCard';
import { cn, getAreaName } from '@/lib/utils';

const ALARM_MODES = [
  { id: 'disarmed', label: '解除警戒' },
  { id: 'armed_home', label: '在家警戒' },
  { id: 'armed_away', label: '離家警戒' },
] as const;

export function SecurityPage() {
  const { areas, entities, isOffline, setAlarmState, openEntityDetail } = useHome();

  const alarm = entities.find((e) => e.deviceType === 'alarm_control_panel');
  const doors = entities.filter(
    (e) => e.deviceType === 'binary_sensor' && e.attributes.deviceClass === 'door'
  );
  const smokeSensors = entities.filter(
    (e) => e.deviceType === 'binary_sensor' && e.attributes.deviceClass === 'smoke'
  );
  const motion = entities.filter(
    (e) =>
      e.deviceType === 'binary_sensor' &&
      (e.attributes.deviceClass === 'motion' || e.attributes.deviceClass === 'occupancy')
  );
  const locks = entities.filter((e) => e.deviceType === 'lock');
  const cameras = entities.filter((e) => e.deviceType === 'camera');
  const unavailable = entities.filter((e) => e.availability === 'unavailable');
  const openDoors = doors.filter((d) => d.state === 'on');

  const isArmed = alarm && alarm.state !== 'disarmed';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-ink">居家安全</h2>
        <p className="text-xs text-ink-muted mt-1">
          即時監控門窗、人體感應、門鎖、攝影機與離線設備異常。
        </p>
      </div>

      {/* Alarm Banner */}
      <GlassCard
        className={cn(
          'rounded-bubble p-5 space-y-4',
          openDoors.length > 0
            ? 'border-amber-500/35 bg-amber-500/[0.06]'
            : isArmed
              ? 'border-emerald-500/35 bg-emerald-500/[0.06]'
              : ''
        )}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'flex h-12 w-12 items-center justify-center rounded-2xl',
                openDoors.length > 0
                  ? 'bg-amber-500/20 text-amber-500'
                  : isArmed
                    ? 'bg-emerald-500/20 text-emerald-500'
                    : 'bg-surface-subtle text-ink-muted'
              )}
            >
              {openDoors.length > 0 ? (
                <ShieldAlert className="h-6 w-6" />
              ) : (
                <ShieldCheck className="h-6 w-6" />
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-ink">
                {!alarm
                  ? '尚未整合保全主機'
                  : alarm.state === 'armed_away'
                    ? '離家警戒中'
                    : alarm.state === 'armed_home'
                      ? '在家警戒中'
                      : '已解除警戒'}
              </h3>
              <p className="text-xs text-ink-muted">
                {!alarm
                  ? '目前無 alarm_control_panel 實體。'
                  : openDoors.length > 0
                    ? `提醒：有 ${openDoors.length} 個門窗目前開啟（${openDoors.map((d) => d.friendlyName).join('、')}）`
                    : '所有門窗皆已關閉'}
              </p>
            </div>
          </div>

          {alarm && (
            <div className="flex gap-1.5 rounded-full bg-surface-subtle/80 p-1 border border-border/10 self-start sm:self-auto">
              {ALARM_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={isOffline}
                  onClick={() => setAlarmState(m.id)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40',
                    alarm.state === m.id
                      ? m.id === 'disarmed'
                        ? 'bg-surface-elevated text-ink shadow-sm'
                        : 'bg-emerald-500 text-white shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </GlassCard>

      {/* Locks & Cameras */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-ink">智慧門鎖</h3>
          {locks.length > 0 ? (
            <div className="space-y-3">
              {locks.map((l) => (
                <DeviceCard key={l.entityId} entity={l} />
              ))}
            </div>
          ) : (
            <GlassCard className="rounded-3xl p-4 text-xs text-ink-muted">尚無門鎖實體。</GlassCard>
          )}
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-ink">攝影機畫面</h3>
          {cameras.length > 0 ? (
            <div className="space-y-3">
              {cameras.map((cam) => (
                <CameraCard key={cam.entityId} entity={cam} />
              ))}
            </div>
          ) : (
            <GlassCard className="rounded-3xl p-4 text-xs text-ink-muted">尚無攝影機實體。</GlassCard>
          )}
        </section>
      </div>

      {/* Smoke & Fire Detection */}
      {smokeSensors.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-ink">煙霧與火災偵測</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {smokeSensors.map((s) => (
              <SensorCard key={s.entityId} entity={s} />
            ))}
          </div>
        </section>
      )}

      {/* Door & Motion Sensors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-ink">門窗感應器</h3>
          {doors.length > 0 ? (
            <div className="space-y-2.5">
              {doors.map((d) => (
                <SensorCard key={d.entityId} entity={d} />
              ))}
            </div>
          ) : (
            <GlassCard className="rounded-3xl p-4 text-xs text-ink-muted">尚無門窗感應器。</GlassCard>
          )}
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-ink">人體與存在感應器</h3>
          {motion.length > 0 ? (
            <div className="space-y-2.5">
              {motion.map((m) => (
                <SensorCard key={m.entityId} entity={m} />
              ))}
            </div>
          ) : (
            <GlassCard className="rounded-3xl p-4 text-xs text-ink-muted">尚無人體/存在感應器。</GlassCard>
          )}
        </section>
      </div>

      {/* Abnormal / Offline devices */}
      <section className="space-y-2.5">
        <h3 className="text-sm font-semibold text-ink">設備異常與離線提示</h3>
        {unavailable.length === 0 ? (
          <GlassCard className="rounded-3xl p-4 flex items-center gap-2.5 text-sm text-emerald-500">
            <CheckCircle2 className="h-5 w-5" />
            目前無離線（unavailable）實體。
          </GlassCard>
        ) : (
          <div className="space-y-2.5">
            {unavailable.map((e) => (
              <GlassCard
                key={e.entityId}
                interactive
                onClick={() => openEntityDetail(e.entityId)}
                className="rounded-3xl p-4 border-rose-500/30 bg-rose-500/[0.06] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AlertTriangle className="h-5 w-5 text-rose-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">{e.friendlyName}</p>
                    <p className="text-xs text-ink-muted truncate">
                      {getAreaName(e.areaId, areas)} · {e.brand} · {e.entityId}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-500">
                  離線
                </span>
              </GlassCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
