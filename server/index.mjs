import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket, { WebSocketServer } from 'ws';
import { Readable } from 'node:stream';
import { buildHomeSnapshot, mapSingleState } from './haMapper.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT_DIR, '.env.local');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

function loadEnvLocal() {
  if (!fs.existsSync(ENV_PATH)) return {};
  const raw = fs.readFileSync(ENV_PATH, 'utf8');
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).trim();
    }
    out[key] = val;
  }
  return out;
}

const fileEnv = loadEnvLocal();
const HA_URL = (process.env.HA_URL || fileEnv.HA_URL || '').replace(/\/+$/, '');
const HA_TOKEN = process.env.HA_TOKEN || fileEnv.HA_TOKEN || '';
const NAS_IP = process.env.NAS_IP || fileEnv.NAS_IP || (() => {
  try { return new URL(HA_URL).hostname; } catch { return ''; }
})();
const PORT = Number(process.env.PORT || 3001);

if (!HA_URL || !HA_TOKEN) {
  console.error('[HA Proxy] ERROR: Missing HA_URL or HA_TOKEN in environment or .env.local');
  process.exit(1);
}

const HA_WS_URL = HA_URL.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:') + '/api/websocket';

// Server-side connection state (never exposes HA_TOKEN)
let haConnected = false;
let haError = null;
let haVersion = null;
let upstreamWs = null;
let wsIdCounter = 1;
let pendingWs = new Map();
let reconnectAttempt = 0;
let reconnectTimer = null;
let heartbeatTimer = null;

// Cached registries and raw states for enriched single state_changed mapping
let cachedRegistries = {
  deviceMap: new Map(),
  entityMap: new Map(),
};
let cachedStatesMap = new Map();

// Persistent Auto-Off Timers (works across restarts inside /tmp or OS temp dir)
const TIMERS_FILE = path.join(os.tmpdir(), 'smart-home-timers.json');
const PRESET_SCENES_FILE = path.join(os.tmpdir(), 'smart-home-preset-scenes.json');
const TIMER_ALLOWED_DOMAINS = new Set(['humidifier', 'switch', 'light', 'fan', 'climate']);
const activeTimers = new Map(); // entityId -> { entityId, endTimeIso, hours, createdAt, timeoutId }
let cachedPresetScenes = null;

function loadPresetScenesFromDisk() {
  if (!fs.existsSync(PRESET_SCENES_FILE)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(PRESET_SCENES_FILE, 'utf8'));
    if (Array.isArray(raw) && raw.length >= 1 && raw.length <= 20) {
      cachedPresetScenes = raw;
      console.log(`[PresetScenes] Loaded ${raw.length} custom preset scene(s) from disk`);
      return cachedPresetScenes;
    }
  } catch (err) {
    console.error('[PresetScenes] Failed to load preset scenes from disk:', err.message);
  }
  return null;
}

function savePresetScenesToDisk(presetScenes) {
  cachedPresetScenes = presetScenes;
  try {
    fs.writeFileSync(PRESET_SCENES_FILE, JSON.stringify(presetScenes, null, 2), 'utf8');
  } catch (err) {
    console.error('[PresetScenes] Failed to persist preset scenes:', err.message);
  }
}

function getPublicTimers() {
  const out = {};
  const now = Date.now();
  for (const [id, entry] of activeTimers.entries()) {
    if (new Date(entry.endTimeIso).getTime() > now) {
      out[id] = {
        entityId: entry.entityId,
        endTimeIso: entry.endTimeIso,
        hours: entry.hours,
        createdAt: entry.createdAt,
      };
    }
  }
  return out;
}

function saveTimersToDisk() {
  try {
    fs.writeFileSync(TIMERS_FILE, JSON.stringify(getPublicTimers(), null, 2), 'utf8');
  } catch (err) {
    console.error('[Timer] Failed to persist timers:', err.message);
  }
}

function clearAutoOffTimer(entityId, shouldBroadcast = true) {
  const existing = activeTimers.get(entityId);
  if (existing?.timeoutId) {
    clearTimeout(existing.timeoutId);
  }
  const existed = activeTimers.delete(entityId);
  if (existed) {
    saveTimersToDisk();
    if (shouldBroadcast) {
      broadcast({ type: 'timers_updated', timers: getPublicTimers() });
    }
  }
  return existed;
}

async function turnOffEntityForTimer(entityId) {
  const domain = entityId.split('.')[0];
  console.log(`[Timer] Auto-off triggered for ${entityId}`);
  try {
    const res = await haFetch(`/api/services/${domain}/turn_off`, {
      method: 'POST',
      body: JSON.stringify({ entity_id: entityId }),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    console.log(`[Timer] Turned off ${entityId} successfully`);
  } catch (err) {
    console.error(`[Timer] Failed to turn off ${entityId} via ${domain}.turn_off:`, err.message);
    if (entityId === 'humidifier.chu_shi_ji') {
      try {
        const fb = await haFetch('/api/services/switch/turn_off', {
          method: 'POST',
          body: JSON.stringify({ entity_id: 'switch.chu_shi_ji_power' }),
        });
        if (fb.ok) {
          console.log('[Timer] Fallback switch.chu_shi_ji_power turn_off succeeded');
        }
      } catch (fbErr) {
        console.error('[Timer] Fallback switch.chu_shi_ji_power turn_off failed:', fbErr.message);
      }
    }
  } finally {
    clearAutoOffTimer(entityId, true);
  }
}

function scheduleAutoOffTimer(entityId, endTimeIso, hours, createdAt) {
  const existing = activeTimers.get(entityId);
  if (existing?.timeoutId) clearTimeout(existing.timeoutId);

  const delayMs = new Date(endTimeIso).getTime() - Date.now();
  if (delayMs <= 0) {
    activeTimers.delete(entityId);
    saveTimersToDisk();
    return false;
  }

  const timeoutId = setTimeout(() => {
    void turnOffEntityForTimer(entityId);
  }, delayMs);

  activeTimers.set(entityId, {
    entityId,
    endTimeIso,
    hours,
    createdAt,
    timeoutId,
  });
  saveTimersToDisk();
  return true;
}

function loadTimersFromDisk() {
  if (!fs.existsSync(TIMERS_FILE)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(TIMERS_FILE, 'utf8'));
    if (!raw || typeof raw !== 'object') return;
    let restored = 0;
    for (const [id, item] of Object.entries(raw)) {
      if (item && item.endTimeIso && new Date(item.endTimeIso).getTime() > Date.now()) {
        if (scheduleAutoOffTimer(id, item.endTimeIso, item.hours || 1, item.createdAt || new Date().toISOString())) {
          restored++;
        }
      }
    }
    saveTimersToDisk();
    if (restored > 0) {
      console.log(`[Timer] Restored ${restored} active auto-off timer(s)`);
    }
  } catch (err) {
    console.error('[Timer] Failed to load timers from disk:', err.message);
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

async function haFetch(endpoint, options = {}) {
  const url = `${HA_URL}${endpoint}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${HA_TOKEN}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { message: text };
  }
  return { ok: res.ok, status: res.status, statusText: res.statusText, data: json };
}

function sendUpstreamCommand(payload, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    if (!upstreamWs || upstreamWs.readyState !== WebSocket.OPEN || !haConnected) {
      reject(new Error('Upstream HA WebSocket is not connected'));
      return;
    }
    const id = wsIdCounter++;
    const timer = setTimeout(() => {
      pendingWs.delete(id);
      reject(new Error(`HA WS command timed out: ${payload.type}`));
    }, timeoutMs);

    pendingWs.set(id, (msg) => {
      clearTimeout(timer);
      if (msg.success) resolve(msg.result);
      else reject(new Error(msg.error?.message || `HA WS command failed: ${payload.type}`));
    });
    upstreamWs.send(JSON.stringify({ id, ...payload }));
  });
}

async function fetchRegistries() {
  const safeCmd = async (type) => {
    try {
      return await sendUpstreamCommand({ type });
    } catch {
      return [];
    }
  };
  const [areas, devices, entities, configEntries] = await Promise.all([
    safeCmd('config/area_registry/list'),
    safeCmd('config/device_registry/list'),
    safeCmd('config/entity_registry/list'),
    safeCmd('config_entries/get'),
  ]);

  cachedRegistries = {
    deviceMap: new Map((Array.isArray(devices) ? devices : []).map((d) => [d.id, d])),
    entityMap: new Map((Array.isArray(entities) ? entities : []).map((e) => [e.entity_id, e])),
  };

  return {
    areas: Array.isArray(areas) ? areas : [],
    devices: Array.isArray(devices) ? devices : [],
    entities: Array.isArray(entities) ? entities : [],
    configEntries: Array.isArray(configEntries) ? configEntries : [],
  };
}

async function fetchLiveSnapshot() {
  const [cfgRes, statesRes] = await Promise.all([haFetch('/api/config'), haFetch('/api/states')]);
  if (!cfgRes.ok) {
    throw new Error(`HA /api/config HTTP ${cfgRes.status}: ${cfgRes.statusText}`);
  }
  if (!statesRes.ok) {
    throw new Error(`HA /api/states HTTP ${statesRes.status}: ${statesRes.statusText}`);
  }
  haVersion = cfgRes.data?.version || null;
  const rawStates = Array.isArray(statesRes.data) ? statesRes.data : [];
  cachedStatesMap = new Map(rawStates.map((s) => [s.entity_id, s]));

  let regs = { areas: [], devices: [], entities: [], configEntries: [] };
  if (haConnected) {
    regs = await fetchRegistries();
  }

  return {
    ...buildHomeSnapshot({
      config: cfgRes.data || {},
      states: rawStates,
      areas: regs.areas,
      devices: regs.devices,
      entities: regs.entities,
      configEntries: regs.configEntries,
      nasIp: NAS_IP,
    }),
    timers: getPublicTimers(),
    presetScenes: cachedPresetScenes,
  };
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = reqUrl.pathname;

  // Health endpoint
  if (req.method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      haConnected,
      haUrl: HA_URL,
      version: haVersion,
      error: haError,
    });
  }

  // Snapshot endpoint
  if (req.method === 'GET' && pathname === '/api/snapshot') {
    try {
      const snapshot = await fetchLiveSnapshot();
      return sendJson(res, 200, snapshot);
    } catch (err) {
      return sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Failed to fetch HA snapshot',
      });
    }
  }

  // Secure camera stream & snapshot proxy (never exposes HA_TOKEN to browser)
  const camMatch = pathname.match(/^\/api\/camera\/([^/]+)\/(stream|snapshot)$/);
  if (req.method === 'GET' && camMatch) {
    const entityId = decodeURIComponent(camMatch[1]);
    const kind = camMatch[2];
    if (!/^camera\.[a-z0-9_]+$/i.test(entityId)) {
      return sendJson(res, 400, { error: 'Invalid camera entity_id' });
    }
    const endpoint =
      kind === 'stream'
        ? `/api/camera_proxy_stream/${encodeURIComponent(entityId)}`
        : `/api/camera_proxy/${encodeURIComponent(entityId)}`;
    try {
      const upstream = await fetch(`${HA_URL}${endpoint}`, {
        headers: { Authorization: `Bearer ${HA_TOKEN}` },
      });
      if (!upstream.ok || !upstream.body) {
        return sendJson(res, upstream.status || 502, {
          error: `Camera proxy failed (HTTP ${upstream.status})`,
        });
      }
      res.writeHead(200, {
        'Content-Type':
          upstream.headers.get('content-type') ||
          (kind === 'stream' ? 'multipart/x-mixed-replace; boundary=frame' : 'image/jpeg'),
        'Cache-Control': 'no-store',
      });
      const nodeStream = Readable.fromWeb(upstream.body);
      req.on('close', () => {
        try {
          nodeStream.destroy();
        } catch {}
      });
      nodeStream.pipe(res);
      return;
    } catch (err) {
      return sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Camera stream error',
      });
    }
  }

  // Home Assistant Assist / Gemini AI chat proxy (uses HA's configured Google Generative AI agent)
  if (req.method === 'POST' && pathname === '/api/assist') {
    let bodyText = '';
    for await (const chunk of req) {
      bodyText += chunk;
      if (bodyText.length > 64_000) {
        return sendJson(res, 413, { error: 'Request payload too large' });
      }
    }
    let body = {};
    try {
      body = bodyText.trim() ? JSON.parse(bodyText) : {};
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text) {
      return sendJson(res, 400, { error: '請輸入對話內容' });
    }
    const payload = {
      text,
      language: typeof body.language === 'string' ? body.language : 'zh-Hant',
      agent_id:
        typeof body.agentId === 'string' && body.agentId.startsWith('conversation.')
          ? body.agentId
          : 'conversation.google_ai_conversation',
    };
    if (typeof body.conversationId === 'string' && body.conversationId) {
      payload.conversation_id = body.conversationId;
    }
    try {
      const result = await haFetch('/api/conversation/process', {
        method: 'POST',
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000),
      });
      if (!result.ok) {
        return sendJson(res, result.status, {
          error: result.data?.message || `AI 對話服務失敗（HTTP ${result.status}）`,
        });
      }
      const reply =
        result.data?.response?.speech?.plain?.speech ||
        '已收到指令，但未回傳文字內容。';
      return sendJson(res, 200, {
        ok: true,
        reply,
        conversationId: result.data?.conversation_id || payload.conversation_id || null,
        responseType: result.data?.response?.response_type || null,
      });
    } catch (err) {
      return sendJson(res, 502, {
        error: err instanceof Error ? err.message : '無法連線至 Home Assistant AI 助理',
      });
    }
  }

  // Auto-off Timers API
  if (req.method === 'GET' && pathname === '/api/timers') {
    return sendJson(res, 200, { ok: true, timers: getPublicTimers() });
  }

  if (req.method === 'POST' && pathname === '/api/timers') {
    let bodyText = '';
    for await (const chunk of req) {
      bodyText += chunk;
      if (bodyText.length > 16_000) {
        return sendJson(res, 413, { error: 'Request payload too large' });
      }
    }
    let body = {};
    try {
      body = bodyText.trim() ? JSON.parse(bodyText) : {};
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
    const entityId = typeof body.entityId === 'string' ? body.entityId.trim() : '';
    const domain = entityId.split('.')[0];
    if (!/^[a-z0-9_]+\.[a-z0-9_]+$/i.test(entityId) || !TIMER_ALLOWED_DOMAINS.has(domain)) {
      return sendJson(res, 400, { error: '不支援的設備 entityId' });
    }
    const hours = Number(body.hours);
    if (!Number.isFinite(hours)) {
      return sendJson(res, 400, { error: '請提供有效的小時數' });
    }
    if (hours <= 0) {
      clearAutoOffTimer(entityId, true);
      return sendJson(res, 200, { ok: true, timers: getPublicTimers() });
    }
    if (hours < 0.5 || hours > 12) {
      return sendJson(res, 400, { error: '定時關機範圍需為 0.5 至 12 小時' });
    }

    const autoTurnOn = body.autoTurnOn !== false;
    if (autoTurnOn) {
      const currentState = cachedStatesMap.get(entityId)?.state;
      if (currentState === 'off') {
        try {
          const turnOnRes = await haFetch(`/api/services/${domain}/turn_on`, {
            method: 'POST',
            body: JSON.stringify({ entity_id: entityId }),
          });
          if (!turnOnRes.ok) {
            console.warn(`[Timer] Auto turn-on failed for ${entityId}: HTTP ${turnOnRes.status}`);
          }
        } catch (err) {
          console.warn(`[Timer] Auto turn-on error for ${entityId}:`, err.message);
        }
      }
    }

    const createdAt = new Date().toISOString();
    const endTimeIso = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    scheduleAutoOffTimer(entityId, endTimeIso, hours, createdAt);
    const timers = getPublicTimers();
    broadcast({ type: 'timers_updated', timers });
    return sendJson(res, 200, { ok: true, timer: timers[entityId], timers });
  }

  const timerDeleteMatch = pathname.match(/^\/api\/timers\/([^/]+)$/);
  if (req.method === 'DELETE' && timerDeleteMatch) {
    const entityId = decodeURIComponent(timerDeleteMatch[1]);
    clearAutoOffTimer(entityId, true);
    return sendJson(res, 200, { ok: true, timers: getPublicTimers() });
  }

  // Preset Scenes persistence API (cross-device sync)
  if (req.method === 'GET' && pathname === '/api/preset-scenes') {
    return sendJson(res, 200, { ok: true, presetScenes: cachedPresetScenes });
  }

  if (req.method === 'PUT' && pathname === '/api/preset-scenes') {
    let bodyText = '';
    for await (const chunk of req) {
      bodyText += chunk;
      if (bodyText.length > 128_000) {
        return sendJson(res, 413, { error: 'Request payload too large' });
      }
    }
    let body = {};
    try {
      body = bodyText.trim() ? JSON.parse(bodyText) : {};
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
    const list = Array.isArray(body) ? body : body.presetScenes;
    if (!Array.isArray(list) || list.length < 1 || list.length > 20) {
      return sendJson(res, 400, { error: '預設情境必須為 1 至 20 筆的陣列' });
    }
    savePresetScenesToDisk(list);
    broadcast({ type: 'preset_scenes_updated', presetScenes: list });
    return sendJson(res, 200, { ok: true, presetScenes: list });
  }

  // Service call proxy
  const svcMatch = pathname.match(/^\/api\/services\/([a-z0-9_]+)\/([a-z0-9_]+)$/i);
  if (req.method === 'POST' && svcMatch) {
    const [, domain, service] = svcMatch;
    let bodyText = '';
    for await (const chunk of req) {
      bodyText += chunk;
      if (bodyText.length > 1_000_000) {
        return sendJson(res, 413, { error: 'Request payload too large' });
      }
    }
    let payload = {};
    if (bodyText.trim()) {
      try {
        payload = JSON.parse(bodyText);
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON body' });
      }
    }
    try {
      const result = await haFetch(`/api/services/${domain}/${service}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!result.ok) {
        return sendJson(res, result.status, {
          error: result.data?.message || `HA service failed (HTTP ${result.status})`,
        });
      }
      return sendJson(res, 200, { ok: true, data: result.data });
    } catch (err) {
      return sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Failed to reach Home Assistant',
      });
    }
  }

  // Static PWA serving in production (when dist/ exists)
  if (req.method === 'GET' && fs.existsSync(DIST_DIR)) {
    const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    const baseName = path.basename(filePath);
    const cacheControl =
      baseName === 'sw.js' || baseName === 'index.html' || baseName === 'manifest.webmanifest'
        ? 'no-cache'
        : filePath.includes(`${path.sep}assets${path.sep}`)
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=3600';
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': cacheControl,
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

// Frontend WebSocket broadcast server
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(message) {
  const payload = JSON.stringify(message);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

wss.on('connection', (client) => {
  client.send(
    JSON.stringify({
      type: 'ha_status',
      connected: haConnected,
      version: haVersion,
      error: haError,
    })
  );
  client.send(
    JSON.stringify({
      type: 'timers_updated',
      timers: getPublicTimers(),
    })
  );
  if (cachedPresetScenes) {
    client.send(
      JSON.stringify({
        type: 'preset_scenes_updated',
        presetScenes: cachedPresetScenes,
      })
    );
  }
});

function scheduleReconnect() {
  if (reconnectTimer) return;
  const delay = Math.min(15000, 1000 * Math.pow(2, reconnectAttempt));
  reconnectAttempt++;
  console.log(`[HA Proxy] Reconnecting to HA WS in ${delay}ms...`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectUpstream();
  }, delay);
}

function connectUpstream() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }

  console.log(`[HA Proxy] Connecting upstream WebSocket to ${HA_URL}...`);
  const ws = new WebSocket(HA_WS_URL);
  upstreamWs = ws;

  ws.on('message', async (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'auth_required') {
      ws.send(JSON.stringify({ type: 'auth', access_token: HA_TOKEN }));
      return;
    }

    if (msg.type === 'auth_invalid') {
      haConnected = false;
      haError = msg.message || 'Home Assistant authentication failed';
      console.error(`[HA Proxy] Auth invalid: ${haError}`);
      broadcast({ type: 'ha_status', connected: false, version: haVersion, error: haError });
      ws.close();
      return;
    }

    if (msg.type === 'auth_ok') {
      haConnected = true;
      haError = null;
      haVersion = msg.ha_version || haVersion;
      reconnectAttempt = 0;
      console.log(`[HA Proxy] Authenticated with Home Assistant ${haVersion || ''}`);

      // Subscribe to state_changed events
      const subId = wsIdCounter++;
      ws.send(JSON.stringify({ id: subId, type: 'subscribe_events', event_type: 'state_changed' }));

      // Start heartbeat ping every 25s
      heartbeatTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ id: wsIdCounter++, type: 'ping' }));
        }
      }, 25000);

      // Refresh registries and broadcast live status
      try {
        await fetchRegistries();
      } catch {}
      broadcast({ type: 'ha_status', connected: true, version: haVersion, error: null });
      return;
    }

    if (msg.type === 'result' && pendingWs.has(msg.id)) {
      const handler = pendingWs.get(msg.id);
      pendingWs.delete(msg.id);
      handler(msg);
      return;
    }

    if (msg.type === 'event' && msg.event?.event_type === 'state_changed') {
      const newState = msg.event?.data?.new_state;
      if (newState && newState.entity_id) {
        cachedStatesMap.set(newState.entity_id, newState);
        const mapped = mapSingleState(newState, cachedRegistries, cachedStatesMap);
        broadcast({ type: 'state_changed', entity: mapped });

        // Dynamically re-map parent vacuum entity when any of its sub-entities update
        for (const [eid, rawObj] of cachedStatesMap.entries()) {
          if (!eid.startsWith('vacuum.')) continue;
          const prefix = eid.slice('vacuum.'.length);
          if (newState.entity_id !== eid && newState.entity_id.includes(`${prefix}_`)) {
            broadcast({
              type: 'state_changed',
              entity: mapSingleState(rawObj, cachedRegistries, cachedStatesMap),
            });
          }
        }

        // Dynamically re-map parent humidifier entity when its power/speed/mode/humidity/event updates
        for (const [eid, rawObj] of cachedStatesMap.entries()) {
          if (!eid.startsWith('humidifier.')) continue;
          const prefix = eid.slice('humidifier.'.length);
          if (
            newState.entity_id === `switch.${prefix}_power` ||
            newState.entity_id === `select.${prefix}_speed` ||
            newState.entity_id === `select.${prefix}_operating_mode` ||
            newState.entity_id === `sensor.${prefix}_humidity` ||
            newState.entity_id === `event.${prefix}_notification`
          ) {
            broadcast({
              type: 'state_changed',
              entity: mapSingleState(rawObj, cachedRegistries, cachedStatesMap),
            });
          }
        }
      }
    }
  });

  ws.on('error', (err) => {
    haError = err.message || 'Upstream WebSocket error';
    console.error(`[HA Proxy] Upstream WS error: ${haError}`);
  });

  ws.on('close', () => {
    haConnected = false;
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    for (const handler of pendingWs.values()) {
      handler({ success: false, error: { message: 'WebSocket closed' } });
    }
    pendingWs.clear();
    broadcast({ type: 'ha_status', connected: false, version: haVersion, error: haError });
    scheduleReconnect();
  });
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[HA Proxy] Listening on http://0.0.0.0:${PORT} (HA target: ${HA_URL})`);
  loadTimersFromDisk();
  loadPresetScenesFromDisk();
  connectUpstream();
});
