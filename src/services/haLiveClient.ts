import type { AutoOffTimer, ConnectionState, PresetScene, SmartEntity } from '@/types/smartHome';
import type { HomeSnapshot } from '@/services/homeProvider';

export type LiveWsMessage =
  | { type: 'ha_status'; connected: boolean; version?: string | null; error?: string | null }
  | { type: 'state_changed'; entity: SmartEntity }
  | { type: 'timers_updated'; timers: Record<string, AutoOffTimer> }
  | { type: 'preset_scenes_updated'; presetScenes: PresetScene[] };

export async function fetchLiveSnapshot(): Promise<HomeSnapshot> {
  const res = await fetch('/api/snapshot', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    let msg = `無法取得 Home Assistant 資料（HTTP ${res.status}）`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody?.error) msg = errBody.error;
    } catch {}
    throw new Error(msg);
  }
  return (await res.json()) as HomeSnapshot;
}

export async function callHaService(
  domain: string,
  service: string,
  payload: Record<string, unknown> = {}
): Promise<unknown> {
  const res = await fetch(`/api/services/${encodeURIComponent(domain)}/${encodeURIComponent(service)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let json: { ok?: boolean; data?: unknown; error?: string } | null = null;
  try {
    json = text ? (JSON.parse(text) as { ok?: boolean; data?: unknown; error?: string }) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    throw new Error(json?.error || `Home Assistant 服務呼叫失敗（HTTP ${res.status}）`);
  }
  return json?.data ?? json;
}

export async function setAutoOffTimerApi(
  entityId: string,
  hours: number,
  autoTurnOn = true
): Promise<Record<string, AutoOffTimer>> {
  const res = await fetch('/api/timers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ entityId, hours, autoTurnOn }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    timers?: Record<string, AutoOffTimer>;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(json.error || `設定定時關機失敗（HTTP ${res.status}）`);
  }
  return json.timers ?? {};
}

export async function cancelAutoOffTimerApi(
  entityId: string
): Promise<Record<string, AutoOffTimer>> {
  const res = await fetch(`/api/timers/${encodeURIComponent(entityId)}`, {
    method: 'DELETE',
  });
  const json = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    timers?: Record<string, AutoOffTimer>;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(json.error || `取消定時關機失敗（HTTP ${res.status}）`);
  }
  return json.timers ?? {};
}

export async function savePresetScenesApi(presetScenes: PresetScene[]): Promise<PresetScene[]> {
  const res = await fetch('/api/preset-scenes', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ presetScenes }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    presetScenes?: PresetScene[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(json.error || `儲存預設情境失敗（HTTP ${res.status}）`);
  }
  return json.presetScenes ?? presetScenes;
}

export function connectLiveWebSocket(
  onMessage: (msg: LiveWsMessage) => void,
  onStatusChange: (state: ConnectionState, error?: string | null) => void,
  onReconnected: () => void
): () => void {
  let ws: WebSocket | null = null;
  let closedByCaller = false;
  let attempt = 0;
  let reconnectTimer: number | null = null;
  let hadConnectedOnce = false;

  const getWsUrl = () => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  };

  const scheduleReconnect = () => {
    if (closedByCaller || reconnectTimer !== null) return;
    if (!navigator.onLine) {
      onStatusChange('offline', '瀏覽器目前無網路連線');
      return;
    }
    const delay = Math.min(15000, 1000 * Math.pow(2, attempt));
    attempt++;
    onStatusChange('reconnecting', `將在 ${Math.round(delay / 1000)} 秒後重新連線`);
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  };

  const connect = () => {
    if (closedByCaller) return;
    if (!navigator.onLine) {
      onStatusChange('offline', '瀏覽器目前無網路連線');
      return;
    }
    onStatusChange(attempt === 0 ? 'connecting' : 'reconnecting');
    try {
      ws = new WebSocket(getWsUrl());
    } catch (err) {
      onStatusChange('error', err instanceof Error ? err.message : 'WebSocket 建立失敗');
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      attempt = 0;
      if (hadConnectedOnce) {
        onReconnected();
      }
      hadConnectedOnce = true;
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as LiveWsMessage;
        if (msg.type === 'ha_status') {
          if (msg.connected) {
            onStatusChange('connected', null);
          } else {
            onStatusChange('error', msg.error || '後端尚未連上 Home Assistant');
          }
        }
        onMessage(msg);
      } catch {}
    };

    ws.onerror = () => {
      onStatusChange('error', '無法連線至本地代理伺服器 (/ws)');
    };

    ws.onclose = () => {
      ws = null;
      if (!closedByCaller) scheduleReconnect();
    };
  };

  const handleOnline = () => {
    attempt = 0;
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    connect();
  };

  const handleOffline = () => {
    if (ws) ws.close();
    onStatusChange('offline', '瀏覽器目前無網路連線');
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  connect();

  return () => {
    closedByCaller = true;
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    if (ws) ws.close();
  };
}
