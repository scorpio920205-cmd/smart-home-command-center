import fs from 'node:fs';
import path from 'node:path';

const WORKSPACE_ROOT = process.cwd();
const ENV_PATH = path.join(WORKSPACE_ROOT, '.env.local');
const OUTPUT_PATH = path.join(WORKSPACE_ROOT, 'scratch', 'ha-inventory.json');

function parseEnvFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1).trim();
    }
    env[key] = value;
  }
  return env;
}

const SENSITIVE_KEY_RE = /token|password|secret|api_key/i;

function redactSensitive(value) {
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitive(v);
      }
    }
    return out;
  }
  return value;
}

async function fetchJson(baseUrl, endpoint, token) {
  const url = `${baseUrl}${endpoint}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`GET ${endpoint} failed with HTTP ${res.status} ${res.statusText}`);
  }
  return res.json();
}

function queryWebSocket(wsUrl, token, commands) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    const results = {};
    let nextId = 1;
    let settled = false;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          ws.close();
        } catch {}
        reject(new Error('WebSocket connection timed out after 25s'));
      }
    }, 25000);

    const finish = (err, data) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      try {
        ws.close();
      } catch {}
      if (err) reject(err);
      else resolve(data);
    };

    const sendCommand = (key, payload) =>
      new Promise((res) => {
        const id = nextId++;
        pending.set(id, (msg) => {
          if (msg.success) {
            results[key] = { ok: true, data: msg.result };
          } else {
            results[key] = {
              ok: false,
              error: msg.error ? `${msg.error.code}: ${msg.error.message}` : 'Unknown WS error',
            };
          }
          res();
        });
        ws.send(JSON.stringify({ id, ...payload }));
      });

    ws.addEventListener('error', (event) => {
      finish(new Error(`WebSocket error: ${event?.message || 'connection failed'}`));
    });

    ws.addEventListener('close', (event) => {
      if (!settled) {
        finish(new Error(`WebSocket closed unexpectedly (code ${event.code})`));
      }
    });

    ws.addEventListener('message', async (event) => {
      let msg;
      try {
        msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
      } catch (e) {
        return;
      }

      if (msg.type === 'auth_required') {
        ws.send(JSON.stringify({ type: 'auth', access_token: token }));
        return;
      }

      if (msg.type === 'auth_invalid') {
        finish(new Error(`WebSocket authentication invalid: ${msg.message || 'rejected'}`));
        return;
      }

      if (msg.type === 'auth_ok') {
        try {
          for (const [key, payload] of Object.entries(commands)) {
            await sendCommand(key, payload);
          }
          finish(null, results);
        } catch (err) {
          finish(err);
        }
        return;
      }

      if (msg.type === 'result' && pending.has(msg.id)) {
        const handler = pending.get(msg.id);
        pending.delete(msg.id);
        handler(msg);
      }
    });
  });
}

async function main() {
  if (!fs.existsSync(ENV_PATH)) {
    throw new Error(`.env.local not found at ${ENV_PATH}`);
  }
  const env = parseEnvFile(ENV_PATH);
  const haUrl = (env.HA_URL || '').replace(/\/+$/, '');
  const haToken = env.HA_TOKEN || '';

  if (!haUrl || !haToken) {
    throw new Error('HA_URL or HA_TOKEN is missing in .env.local');
  }

  const wsUrl = haUrl.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:') + '/api/websocket';

  console.log(`Connecting to Home Assistant at ${haUrl} (read-only)...`);

  const config = await fetchJson(haUrl, '/api/config', haToken);
  const states = await fetchJson(haUrl, '/api/states', haToken);
  const services = await fetchJson(haUrl, '/api/services', haToken);

  const wsCommands = {
    areas: { type: 'config/area_registry/list' },
    devices: { type: 'config/device_registry/list' },
    entities: { type: 'config/entity_registry/list' },
    config_entries: { type: 'config_entries/get' },
    lovelace_dashboards: { type: 'lovelace/dashboards/list' },
    lovelace_resources: { type: 'lovelace/resources' },
    lovelace_config: { type: 'lovelace/config', force: false },
  };

  let wsResults = {};
  try {
    wsResults = await queryWebSocket(wsUrl, haToken, wsCommands);
  } catch (err) {
    wsResults = { _connection_error: { ok: false, error: err.message } };
  }

  const rawInventory = {
    collected_at: new Date().toISOString(),
    ha_url: haUrl,
    rest: {
      config,
      states,
      services,
    },
    ws: wsResults,
  };

  const sanitized = redactSensitive(rawInventory);

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(sanitized, null, 2), 'utf8');

  // Build concise summary
  const domainCounts = {};
  let unavailableCount = 0;
  let unknownCount = 0;
  for (const s of states) {
    const domain = s.entity_id.split('.')[0];
    domainCounts[domain] = (domainCounts[domain] || 0) + 1;
    if (s.state === 'unavailable') unavailableCount++;
    if (s.state === 'unknown') unknownCount++;
  }

  const configEntries = wsResults.config_entries?.ok ? wsResults.config_entries.data : [];
  const areas = wsResults.areas?.ok ? wsResults.areas.data : [];
  const devices = wsResults.devices?.ok ? wsResults.devices.data : [];
  const entities = wsResults.entities?.ok ? wsResults.entities.data : [];
  const resources = wsResults.lovelace_resources?.ok ? wsResults.lovelace_resources.data : [];
  const dashboards = wsResults.lovelace_dashboards?.ok ? wsResults.lovelace_dashboards.data : [];

  const mcpEntries = configEntries.filter((e) =>
    /mcp|model_context_protocol/i.test(`${e.domain} ${e.title}`)
  );
  const synologyEntries = configEntries.filter((e) => /synology/i.test(`${e.domain} ${e.title}`));
  const bubbleResources = Array.isArray(resources)
    ? resources.filter((r) => /bubble/i.test(JSON.stringify(r)))
    : [];

  console.log('\n=== Home Assistant Inventory Summary ===');
  console.log(`Saved to: ${OUTPUT_PATH}`);
  console.log(`HA Version: ${config.version}`);
  console.log(`Location Name: ${config.location_name}`);
  console.log(`Timezone: ${config.time_zone}`);
  console.log(`State: ${config.state}`);
  console.log(`Components count: ${Array.isArray(config.components) ? config.components.length : 0}`);
  console.log(`Config Entries (Integrations): ${wsResults.config_entries?.ok ? configEntries.length : 'ERROR: ' + (wsResults.config_entries?.error || wsResults._connection_error?.error)}`);
  console.log(`Areas: ${wsResults.areas?.ok ? areas.length : 'ERROR: ' + (wsResults.areas?.error || wsResults._connection_error?.error)}`);
  console.log(`Devices: ${wsResults.devices?.ok ? devices.length : 'ERROR: ' + (wsResults.devices?.error || wsResults._connection_error?.error)}`);
  console.log(`Entity Registry entries: ${wsResults.entities?.ok ? entities.length : 'ERROR: ' + (wsResults.entities?.error || wsResults._connection_error?.error)}`);
  console.log(`Active States count: ${states.length}`);
  console.log(`Unavailable: ${unavailableCount}, Unknown: ${unknownCount}`);
  console.log(`Scenes: ${domainCounts.scene || 0}, Scripts: ${domainCounts.script || 0}, Automations: ${domainCounts.automation || 0}`);
  console.log(`Domains: ${Object.entries(domainCounts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(', ')}`);
  console.log(`Lovelace Dashboards: ${wsResults.lovelace_dashboards?.ok ? dashboards.length : 'ERROR'}`);
  console.log(`Lovelace Resources: ${wsResults.lovelace_resources?.ok ? resources.length : 'ERROR'} (Bubble Card matches: ${bubbleResources.length})`);
  console.log(`Lovelace Default Config: ${wsResults.lovelace_config?.ok ? 'OK' : 'ERROR: ' + (wsResults.lovelace_config?.error || wsResults._connection_error?.error)}`);
  console.log(`MCP Server entries: ${mcpEntries.length}`);
  console.log(`Synology entries: ${synologyEntries.length}`);
  if (wsResults._connection_error) {
    console.log(`WS Connection Error: ${wsResults._connection_error.error}`);
  }
}

main().catch((err) => {
  console.error('Inventory failed:', err.message);
  process.exit(1);
});
