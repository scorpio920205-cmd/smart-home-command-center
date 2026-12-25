/**
 * Maps real Home Assistant REST/WebSocket payloads into the frontend's unified HomeSnapshot.
 * Enriches primary device cards with sibling sensors while hiding raw sub-entity clutter:
 * - Dyson / Robot Vacuum: 1 clean vacuum card with dynamic per-room switches, floor map, dock & robot settings.
 * - LG Washer / Mini Washer / Dryer / Fridge: 1 read-only status card each (no accidental power toggle).
 * - Synology NAS: 1 clean NASStatusCard (placed in its real HA area); hides raw sensors/updates/buttons.
 * - Aqara Lock / Smoke / Camera: battery merged into Lock & Smoke cards; diagnostic sub-entities hidden;
 *   real camera.* entities proxied via /api/camera/:entityId/stream, and Matter-only G3 emits an honest placeholder card.
 */

const AREA_ICON_RULES = [
  { test: /客廳|living/i, icon: 'sofa' },
  { test: /廚房|kitchen/i, icon: 'utensils' },
  { test: /次臥|客房|長輩|guest/i, icon: 'bed-double' },
  { test: /臥|bed|sleep/i, icon: 'bed' },
  { test: /儲藏|倉庫|storage/i, icon: 'archive' },
  { test: /電腦|desk/i, icon: 'monitor' },
  { test: /書房|工作|office|study/i, icon: 'book-open' },
  { test: /走廊|走道|hall|corridor/i, icon: 'route' },
  { test: /陽台|balcony|terrace/i, icon: 'wind' },
  { test: /大門|玄關|entry|door/i, icon: 'door-closed' },
  { test: /家|home/i, icon: 'home' },
];

const KNOWN_DEVICE_TYPES = new Set([
  'light',
  'switch',
  'sensor',
  'binary_sensor',
  'climate',
  'fan',
  'humidifier',
  'media_player',
  'lock',
  'camera',
  'alarm_control_panel',
  'vacuum',
]);

const READONLY_LG_APPLIANCE_NAMES = {
  'switch.xi_yi_ji_power': '洗衣機',
  'switch.mi_ni_xi_yi_ji_power': '迷你洗衣機',
  'switch.9kggan_yi_ji_power': '9Kg 乾衣機',
  'switch.bing_xiang_express_mode': 'LG 冰箱',
};

function pickAreaIcon(area) {
  const haystack = `${area.name || ''} ${area.area_id || ''} ${area.icon || ''}`;
  for (const rule of AREA_ICON_RULES) {
    if (rule.test.test(haystack)) return rule.icon;
  }
  return 'sofa';
}

function normalizeBrand(device, entityReg, domain) {
  const raw = device?.manufacturer || entityReg?.platform || domain || 'Home Assistant';
  if (/hue|signify/i.test(raw)) return 'Philips Hue';
  if (/xiaomi|mijia|miot|yeelight/i.test(raw)) return 'Xiaomi / Mi Home';
  if (/aqara|lumi/i.test(raw)) return 'Aqara Home';
  if (/dyson/i.test(raw)) return 'My Dyson';
  if (/webos/i.test(raw)) return 'LG webOS';
  if (/lge|lg|thinq/i.test(raw)) return 'LG ThinQ';
  if (/greenbank/i.test(raw)) return 'Greenbank';
  if (/apple|homekit|homepod|apple_tv/i.test(raw)) return 'Apple Home';
  if (/synology/i.test(raw)) return 'Synology';
  if (/sun|backup|person|zone|shopping_list|conversation|google_translate/i.test(raw)) {
    return 'Home Assistant';
  }
  return raw;
}

function decodeAvailability(state) {
  if (state === 'unavailable') return 'unavailable';
  if (state === 'unknown') return 'unknown';
  return 'online';
}

function isInputBooleanLight(entityId, friendlyName) {
  if (!entityId.startsWith('input_boolean.')) return false;
  return /deng|light|燈/i.test(`${entityId} ${friendlyName || ''}`);
}

function isHiddenSubEntity(entityId, domain) {
  // Hide all raw Synology entities (consolidated into NASStatusCard)
  if (/synology/i.test(entityId)) return true;

  // Hide Dyson floor map camera & all internal Dyson switches/sensors/buttons/selects (only keep vacuum.*)
  if (/dyson_spotscrub/i.test(entityId) && domain !== 'vacuum') return true;

  // Hide LG duplicate power switch & raw sub-sensors (consolidated into primary LG cards)
  if (entityId === 'switch.chu_shi_ji_power') return true;
  if (
    (domain === 'sensor' || domain === 'binary_sensor') &&
    /(xi_yi_ji|mi_ni_xi_yi_ji|9kggan_yi_ji|bing_xiang|chu_shi_ji)/i.test(entityId)
  ) {
    return true;
  }

  // Hide Aqara diagnostic sub-entities (battery merged into Lock & Smoke primary cards)
  if (/aqara_smart_lock_a100/i.test(entityId) && domain !== 'lock') return true;
  if (
    /aqara_smart_smoke_detector_eu/i.test(entityId) &&
    entityId !== 'binary_sensor.aqara_smart_smoke_detector_eu_yan_wu'
  ) {
    return true;
  }
  if (/aqara_camera_hub_g3/i.test(entityId) && domain !== 'camera') return true;

  // Hide Apple TV / HomePod remote companion duplicate inside room view
  if (domain === 'remote') return true;

  return false;
}

function decodeLightFeatures(attrs) {
  const modes = Array.isArray(attrs.supported_color_modes) ? attrs.supported_color_modes : [];
  const hasRgb = modes.some((m) => ['rgb', 'rgbw', 'rgbww', 'hs', 'xy'].includes(m));
  const hasColorTemp = modes.includes('color_temp');
  const hasBrightness =
    hasRgb || hasColorTemp || modes.includes('brightness') || typeof attrs.brightness === 'number';
  return {
    onOff: true,
    light: {
      brightness: hasBrightness,
      colorTemp: hasColorTemp,
      rgb: hasRgb,
      minColorTempK: attrs.min_color_temp_kelvin ?? undefined,
      maxColorTempK: attrs.max_color_temp_kelvin ?? undefined,
    },
  };
}

function parseFiniteNumber(val) {
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function getStateById(statesMap, entityId) {
  return statesMap ? statesMap.get(entityId) || null : null;
}

function findStateMatching(statesMap, regex) {
  if (!statesMap) return null;
  for (const s of statesMap.values()) {
    if (regex.test(s.entity_id)) return s;
  }
  return null;
}

function discoverVacuumRoomSwitches(prefix, vacFriendlyName, statesMap, roomAreaMap) {
  if (!statesMap) return [];
  const swPrefix = `switch.${prefix}_`;
  const roomSwitches = [];

  for (const s of statesMap.values()) {
    if (!s.entity_id.startsWith(swPrefix)) continue;
    const key = s.entity_id.slice(swPrefix.length);
    if (!key) continue;

    const modeRaw = getStateById(statesMap, `select.${prefix}_${key}_cleaning_mode`);
    const isRoomSwitch =
      s.state !== 'unavailable' &&
      Boolean(modeRaw) &&
      modeRaw.state !== 'unavailable' &&
      modeRaw.state !== 'unknown';
    if (!isRoomSwitch) continue;

    const rawName = String(s.attributes?.friendly_name || key);
    let label = rawName;
    if (vacFriendlyName && rawName.startsWith(vacFriendlyName)) {
      label = rawName.slice(vacFriendlyName.length).trim() || key;
    }

    const modeAttr = extractSelectAttr(statesMap, `select.${prefix}_${key}_cleaning_mode`);
    const strategyAttr = extractSelectAttr(statesMap, `select.${prefix}_${key}_cleaning_strategy`);
    const waterAttr = extractSelectAttr(statesMap, `select.${prefix}_${key}_water_level`);
    const repAttr = extractSelectAttr(statesMap, `select.${prefix}_${key}_clean_repetitions`);
    const roomId = modeRaw?.attributes?.room_id;
    const areaVal = roomId != null ? parseFiniteNumber(roomAreaMap[String(roomId)]) : null;

    roomSwitches.push({
      entityId: s.entity_id,
      label,
      state: s.state,
      areaM2: areaVal !== null ? Number(areaVal.toFixed(1)) : undefined,
      mode: modeAttr,
      strategy: strategyAttr,
      waterLevel: waterAttr,
      repetitions: repAttr,
    });
  }

  return roomSwitches;
}

function extractSelectAttr(statesMap, entityId) {
  const s = getStateById(statesMap, entityId);
  if (!s) return undefined;
  return {
    entityId: s.entity_id,
    value: s.state !== 'unknown' && s.state !== 'unavailable' ? s.state : '',
    options: Array.isArray(s.attributes?.options) ? s.attributes.options : [],
  };
}

function extractSwitchAttr(statesMap, entityId) {
  const s = getStateById(statesMap, entityId);
  if (!s) return undefined;
  return {
    entityId: s.entity_id,
    on: s.state === 'on',
  };
}

function extractNumberAttr(statesMap, entityId) {
  const s = getStateById(statesMap, entityId);
  if (!s) return undefined;
  const val = parseFiniteNumber(s.state);
  return {
    entityId: s.entity_id,
    value: val ?? 0,
    min: parseFiniteNumber(s.attributes?.min) ?? 0,
    max: parseFiniteNumber(s.attributes?.max) ?? 100,
    step: parseFiniteNumber(s.attributes?.step) ?? 1,
  };
}

function extractTimeAttr(statesMap, entityId) {
  const s = getStateById(statesMap, entityId);
  if (!s) return undefined;
  return {
    entityId: s.entity_id,
    value: s.state !== 'unknown' && s.state !== 'unavailable' ? s.state : '00:00:00',
  };
}

function enrichVacuumAttributes(out, entityId, attrs, statesMap) {
  const prefix = entityId.replace(/^vacuum\./, '');
  const battery = getStateById(statesMap, `sensor.${prefix}_battery`);
  const charging = getStateById(statesMap, `binary_sensor.${prefix}_charging`);
  const fault = getStateById(statesMap, `binary_sensor.${prefix}_fault`);
  const currentRoom = getStateById(statesMap, `sensor.${prefix}_current_room`);
  const schedules = getStateById(statesMap, `sensor.${prefix}_schedules`);
  const mopDrying = getStateById(statesMap, `sensor.${prefix}_mop_drying_time_remaining`);
  const solution = getStateById(statesMap, `sensor.${prefix}_cleaning_solution`);
  const modeSel = getStateById(statesMap, `select.${prefix}_vacuum_mode`);
  const floorMapCam = getStateById(statesMap, `camera.${prefix}_floor_map`);

  if (battery) {
    const b = parseFiniteNumber(battery.state);
    if (b !== null) out.battery = b;
  }
  if (charging) out.charging = charging.state === 'on';
  if (fault) out.fault = fault.state === 'on';
  if (attrs?.dock_state && attrs.dock_state !== 'unknown' && attrs.dock_state !== 'unavailable') {
    out.dockState = String(attrs.dock_state);
  }
  if (currentRoom && currentRoom.state !== 'unknown' && currentRoom.state !== 'unavailable') {
    out.currentRoom = currentRoom.state;
  }
  if (schedules) {
    const count = parseFiniteNumber(schedules.state);
    if (count !== null) out.schedules = count;
  }
  if (mopDrying && mopDrying.state !== 'unavailable' && mopDrying.state !== 'unknown') {
    const sec = parseFiniteNumber(mopDrying.state);
    if (sec !== null) out.mopDryingSec = sec;
  }
  if (solution && solution.state !== 'unknown' && solution.state !== 'unavailable') {
    out.cleaningSolution = solution.state;
  }

  // Floor map proxy URL + room areas (m²)
  let roomAreaMap = {};
  if (floorMapCam) {
    out.floorMapUrl = `/api/camera/${encodeURIComponent(floorMapCam.entity_id)}/snapshot`;
    const areas = floorMapCam.attributes?.room_areas?.rooms;
    if (areas && typeof areas === 'object') {
      roomAreaMap = areas;
    }
  }

  // Vacuum cleaning mode select
  if (modeSel) {
    out.vacuumModeEntityId = modeSel.entity_id;
    if (modeSel.state !== 'unknown' && modeSel.state !== 'unavailable') {
      out.vacuumMode = modeSel.state;
    }
    if (Array.isArray(modeSel.attributes?.options)) {
      out.vacuumModes = modeSel.attributes.options;
    }
  }

  // Dynamically discovered room cleaning switches + per-room settings + area (m²)
  const vacFriendlyName = String(attrs?.friendly_name || '');
  const roomSwitches = discoverVacuumRoomSwitches(prefix, vacFriendlyName, statesMap, roomAreaMap);
  if (roomSwitches.length > 0) {
    out.roomSwitches = roomSwitches;
  }

  // Dock maintenance & start buttons
  const buttonMap = {
    start: `button.${prefix}_vacuum_start`,
    wholeHome: `button.${prefix}_clean_whole_home`,
    emptyBin: `button.${prefix}_empty_bin`,
    washMop: `button.${prefix}_wash_mop`,
    dryMop: `button.${prefix}_dry_mop`,
  };
  const dockButtons = {};
  for (const [k, id] of Object.entries(buttonMap)) {
    if (getStateById(statesMap, id)) {
      dockButtons[k] = id;
    }
  }
  if (Object.keys(dockButtons).length > 0) {
    out.dockButtons = dockButtons;
  }

  // Dock & robot advanced settings (My Dyson App parity)
  const dockSettings = {
    map: extractSelectAttr(statesMap, `select.${prefix}_map`),
    hotWaterMopping: extractSwitchAttr(statesMap, `switch.${prefix}_hot_water_mopping`),
    cleaningSolutionSwitch: extractSwitchAttr(statesMap, `switch.${prefix}_cleaning_solution`),
    extendedRollerPrep: extractSwitchAttr(statesMap, `switch.${prefix}_extended_roller_preparation`),
    hotWaterSelfCleaning: extractSwitchAttr(statesMap, `switch.${prefix}_hot_water_self_cleaning`),
    selfCleaningFreq: extractSelectAttr(statesMap, `select.${prefix}_self_cleaning_frequency`),
    rollerDryingDuration: extractSelectAttr(statesMap, `select.${prefix}_roller_drying_duration`),
    voicePrompts: extractSwitchAttr(statesMap, `switch.${prefix}_voice_prompts`),
    volume: extractNumberAttr(statesMap, `number.${prefix}_volume`),
    childLock: extractSwitchAttr(statesMap, `switch.${prefix}_child_lock`),
    doNotDisturb: extractSwitchAttr(statesMap, `switch.${prefix}_do_not_disturb`),
    dndStart: extractTimeAttr(statesMap, `time.${prefix}_do_not_disturb_start`),
    dndEnd: extractTimeAttr(statesMap, `time.${prefix}_do_not_disturb_end`),
  };
  if (Object.values(dockSettings).some((v) => v !== undefined)) {
    out.dockSettings = dockSettings;
  }

  // Consumables usage percentages
  const consumableMap = {
    brushBar: `sensor.${prefix}_brush_bar_usage`,
    mopRoller: `sensor.${prefix}_mop_roller_usage`,
    sideBrushes: `sensor.${prefix}_side_brushes_usage`,
    robotFilter: `sensor.${prefix}_robot_filter_usage`,
    dockFilter: `sensor.${prefix}_dock_filter_usage`,
  };
  const consumables = {};
  for (const [k, id] of Object.entries(consumableMap)) {
    const s = getStateById(statesMap, id);
    if (s) {
      const n = parseFiniteNumber(s.state);
      if (n !== null) consumables[k] = n;
    }
  }
  if (Object.keys(consumables).length > 0) {
    out.consumables = consumables;
  }

  out.note = '點擊卡片開啟完整控制（地圖、分區房間設定、基座與機身）';
}

function enrichLgApplianceAttributes(out, entityId, statesMap) {
  const match = entityId.match(/^switch\.(xi_yi_ji|mi_ni_xi_yi_ji|9kggan_yi_ji)_power$/);
  if (match) {
    const p = match[1];
    const status = getStateById(statesMap, `sensor.${p}_current_status`);
    const rem = getStateById(statesMap, `sensor.${p}_remaining_time`);
    const cycles = getStateById(statesMap, `sensor.${p}_cycles`);
    const energyToday = getStateById(statesMap, `sensor.${p}_energy_today`);
    if (status && status.state !== 'unknown' && status.state !== 'unavailable') {
      out.currentStatus = status.state;
    }
    if (rem && rem.state !== 'unknown' && rem.state !== 'unavailable') {
      out.remainingTime = rem.state;
    }
    if (cycles) {
      const c = parseFiniteNumber(cycles.state);
      if (c !== null) out.cycles = c;
    }
    if (energyToday) {
      const wh = parseFiniteNumber(energyToday.state);
      if (wh !== null) out.todayKwh = Number((wh / 1000).toFixed(2));
    }
    out.note = '僅供檢視運轉狀態（請手動操作電源）';
    return;
  }

  if (entityId === 'switch.bing_xiang_express_mode') {
    const temp = getStateById(statesMap, 'number.bing_xiang_fridge_temperature');
    const filter = getStateById(statesMap, 'select.bing_xiang_fresh_air_filter');
    if (temp) {
      const t = parseFiniteNumber(temp.state);
      if (t !== null) out.fridgeTempC = t;
    }
    if (filter && filter.state !== 'unknown' && filter.state !== 'unavailable') {
      out.freshAirFilter = filter.state;
    }
    out.note = '僅供檢視溫度與狀態（請手動操作設定）';
  }
}

function buildAttributes(domain, entityId, attrs, statesMap) {
  const out = {};
  if (domain === 'light') {
    if (typeof attrs.brightness === 'number') {
      out.brightness = Math.round((attrs.brightness / 255) * 100);
    }
    if (typeof attrs.color_temp_kelvin === 'number') {
      out.colorTempK = Math.round(attrs.color_temp_kelvin);
    }
    if (Array.isArray(attrs.rgb_color) && attrs.rgb_color.length === 3) {
      out.rgbColor = attrs.rgb_color.map((n) => Math.round(n));
    }
    if (attrs.is_hue_group) {
      out.note = 'Hue 房間群組';
    }
  } else if (domain === 'climate') {
    if (typeof attrs.current_temperature === 'number') out.currentTemp = attrs.current_temperature;
    if (typeof attrs.temperature === 'number') out.targetTemp = attrs.temperature;
    if (typeof attrs.hvac_mode === 'string') out.hvacMode = attrs.hvac_mode;
    if (typeof attrs.fan_mode === 'string') out.note = `風速模式：${attrs.fan_mode}`;
  } else if (domain === 'fan') {
    if (typeof attrs.percentage === 'number') out.fanSpeed = attrs.percentage;
    if (typeof attrs.oscillating === 'boolean') out.oscillating = attrs.oscillating;
  } else if (domain === 'humidifier') {
    const prefix = entityId.replace(/^humidifier\./, '');
    if (typeof attrs.current_humidity === 'number') out.currentTemp = attrs.current_humidity;
    if (typeof attrs.humidity === 'number') out.targetTemp = attrs.humidity;
    if (typeof attrs.mode === 'string') out.hvacMode = attrs.mode;
    const speedSel = getStateById(statesMap, `select.${prefix}_speed`);
    if (speedSel) {
      out.speedEntityId = speedSel.entity_id;
      if (Array.isArray(speedSel.attributes?.options)) {
        out.speedOptions = speedSel.attributes.options;
      }
      if (speedSel.state !== 'unknown' && speedSel.state !== 'unavailable') {
        out.speed = speedSel.state;
        out.note = `風速：${speedSel.state === 'high' ? '高風速' : speedSel.state === 'low' ? '低風速' : speedSel.state}`;
      }
    }
    const powerSw = getStateById(statesMap, `switch.${prefix}_power`);
    if (powerSw) {
      out.powerEntityId = powerSw.entity_id;
      out.powerState = powerSw.state;
    }
    if (typeof attrs.action === 'string') {
      out.humidifierAction = attrs.action;
    }
    const notif = getStateById(statesMap, `event.${prefix}_notification`);
    if (notif) {
      if (typeof notif.attributes?.event_type === 'string') {
        out.waterFullEventType = notif.attributes.event_type;
      }
      if (notif.last_changed || notif.state) {
        out.waterFullLastTime = notif.last_changed || notif.state;
      }
    }
  } else if (domain === 'media_player') {
    if (attrs.media_title) out.mediaTitle = String(attrs.media_title);
    if (attrs.media_artist) out.mediaArtist = String(attrs.media_artist);
    if (attrs.source) out.source = String(attrs.source);
    if (typeof attrs.volume_level === 'number') {
      out.volumeLevel = Math.round(attrs.volume_level * 100);
    }
    if (typeof attrs.is_volume_muted === 'boolean') out.isMuted = attrs.is_volume_muted;
  } else if (domain === 'sensor' || domain === 'binary_sensor') {
    if (attrs.device_class) out.deviceClass = String(attrs.device_class);
    if (attrs.unit_of_measurement) out.unit = String(attrs.unit_of_measurement);
    if (typeof attrs.battery_level === 'number') out.battery = attrs.battery_level;
    if (entityId === 'binary_sensor.aqara_smart_smoke_detector_eu_yan_wu') {
      const bat = getStateById(statesMap, 'sensor.aqara_smart_smoke_detector_eu_dian_liang');
      if (bat) {
        const b = parseFiniteNumber(bat.state);
        if (b !== null) out.battery = b;
      }
    }
  } else if (domain === 'lock') {
    if (typeof attrs.battery_level === 'number') out.battery = attrs.battery_level;
    const batSensor =
      getStateById(statesMap, `sensor.${entityId.replace(/^lock\./, '')}_dian_liang`) ||
      findStateMatching(statesMap, new RegExp(`^sensor\\.${entityId.replace(/^lock\./, '')}.*battery`, 'i'));
    if (batSensor) {
      const b = parseFiniteNumber(batSensor.state);
      if (b !== null) out.battery = b;
    }
  } else if (domain === 'camera') {
    out.streamUrl = `/api/camera/${encodeURIComponent(entityId)}/stream`;
    out.snapshotUrl = `/api/camera/${encodeURIComponent(entityId)}/snapshot`;
  } else if (domain === 'vacuum') {
    enrichVacuumAttributes(out, entityId, attrs, statesMap);
  } else if (domain === 'switch') {
    enrichLgApplianceAttributes(out, entityId, statesMap);
  }
  return out;
}

function buildSupportedFeatures(domain, entityId, attrs, isBoolLight) {
  if (isBoolLight) {
    return {
      onOff: true,
      light: { brightness: false, colorTemp: false, rgb: false },
    };
  }
  // LG Washer / Mini Washer / Dryer / Fridge are read-only per user instruction
  if (entityId in READONLY_LG_APPLIANCE_NAMES) {
    return {};
  }
  const bitmask = typeof attrs.supported_features === 'number' ? attrs.supported_features : 0;
  if (domain === 'light') return decodeLightFeatures(attrs);
  if (domain === 'switch') return { onOff: true };
  if (domain === 'humidifier') {
    return {
      onOff: true,
      climateModes: Array.isArray(attrs.available_modes) ? attrs.available_modes : undefined,
      minTemp: typeof attrs.min_humidity === 'number' ? attrs.min_humidity : 30,
      maxTemp: typeof attrs.max_humidity === 'number' ? attrs.max_humidity : 70,
    };
  }
  if (domain === 'climate') {
    return {
      onOff: true,
      climateModes: Array.isArray(attrs.hvac_modes) ? attrs.hvac_modes : undefined,
      minTemp: typeof attrs.min_temp === 'number' ? attrs.min_temp : 16,
      maxTemp: typeof attrs.max_temp === 'number' ? attrs.max_temp : 30,
      fanSpeed: Array.isArray(attrs.fan_modes) && attrs.fan_modes.length > 0,
    };
  }
  if (domain === 'fan') {
    return {
      onOff: true,
      fanSpeed: (bitmask & 1) !== 0 || typeof attrs.percentage === 'number',
      oscillate: (bitmask & 2) !== 0 || typeof attrs.oscillating === 'boolean',
    };
  }
  if (domain === 'media_player') {
    return {
      onOff: true,
      mediaVolume: (bitmask & 4) !== 0 || typeof attrs.volume_level === 'number',
      mediaSeek: (bitmask & 2) !== 0,
    };
  }
  if (domain === 'lock') return { lockControl: true };
  if (domain === 'alarm_control_panel') return { onOff: true };
  if (domain === 'vacuum') return { vacuumControl: true };
  return {};
}

export function mapSingleState(stateObj, registries, statesMap = null) {
  const entityId = stateObj.entity_id;
  const domain = entityId.split('.')[0];
  const attrs = stateObj.attributes || {};
  const entityReg = registries?.entityMap?.get(entityId) || null;
  const device = entityReg?.device_id ? registries?.deviceMap?.get(entityReg.device_id) || null : null;
  const areaId = entityReg?.area_id || device?.area_id || 'unassigned';
  const rawName = attrs.friendly_name || entityReg?.name || entityReg?.original_name || entityId;
  const friendlyName = READONLY_LG_APPLIANCE_NAMES[entityId] || rawName;

  const isBoolLight = isInputBooleanLight(entityId, friendlyName);
  const hidden = isHiddenSubEntity(entityId, domain);

  let deviceType = isBoolLight
    ? 'light'
    : hidden
      ? 'other'
      : KNOWN_DEVICE_TYPES.has(domain)
        ? domain
        : 'other';

  const brand = isBoolLight ? 'Apple Home' : normalizeBrand(device, entityReg, domain);

  return {
    entityId,
    friendlyName,
    brand,
    areaId,
    deviceType,
    state: stateObj.state,
    attributes: buildAttributes(domain, entityId, attrs, statesMap),
    supportedFeatures: buildSupportedFeatures(domain, entityId, attrs, isBoolLight),
    lastUpdated: stateObj.last_updated || stateObj.last_changed || new Date().toISOString(),
    availability: decodeAvailability(stateObj.state),
  };
}

const WEATHER_CONDITION_LABELS = {
  'clear-night': '晴朗（夜間）',
  cloudy: '陰天',
  exceptional: '特殊天氣',
  fog: '有霧',
  hail: '冰雹',
  lightning: '雷電',
  'lightning-rainy': '雷陣雨',
  partlycloudy: '多雲時晴',
  'partly-cloudy': '多雲時晴',
  pouring: '豪雨',
  rainy: '下雨',
  snowy: '下雪',
  'snowy-rainy': '雨夾雪',
  sunny: '晴朗',
  windy: '強風',
  'windy-variant': '陰時多雲強風',
};

function extractWeather(states) {
  const w = states.find((s) => s.entity_id.startsWith('weather.') && s.state !== 'unavailable');
  if (!w) return null;
  const a = w.attributes || {};
  const state = String(w.state || '').trim().toLowerCase();
  const icon = /rain|pouring|lightning/i.test(state)
    ? 'cloud-rain'
    : /sunny|clear-day/i.test(state)
      ? 'sun'
      : /clear-night/i.test(state)
        ? 'moon'
        : 'cloud-sun';
  return {
    location: a.friendly_name || 'Home',
    condition: WEATHER_CONDITION_LABELS[state] || state,
    tempC: typeof a.temperature === 'number' ? a.temperature : 0,
    humidity: typeof a.humidity === 'number' ? a.humidity : 0,
    feelsLikeC:
      typeof a.apparent_temperature === 'number'
        ? a.apparent_temperature
        : typeof a.temperature === 'number'
          ? a.temperature
          : 0,
    windMs: typeof a.wind_speed === 'number' ? a.wind_speed : 0,
    icon,
  };
}

function extractSynologyNas(states, configEntries, devices, nasIp = '') {
  const synoEntry = configEntries.find((e) => /synology/i.test(`${e.domain} ${e.title}`));
  const synoSensors = states.filter((s) => /synology/i.test(s.entity_id));
  if (!synoEntry && synoSensors.length === 0) return null;

  const synoDevice = devices.find(
    (d) =>
      /synology/i.test(`${d.manufacturer || ''} ${d.model || ''} ${d.name || ''}`) &&
      d.area_id
  ) || devices.find((d) => /synology/i.test(`${d.manufacturer || ''} ${d.model || ''} ${d.name || ''}`));

  const findNum = (re) => {
    const match = synoSensors.find((s) => re.test(s.entity_id));
    if (!match) return null;
    return parseFiniteNumber(match.state);
  };

  const memTotalMb = findNum(/memory_total_real/i);
  const memPct = findNum(/memory_usage_real|memory_usage/i) ?? 0;
  const memoryTotalGb = memTotalMb !== null ? Number((memTotalMb / 1024).toFixed(1)) : 0;
  const memoryUsedGb =
    memoryTotalGb > 0 ? Number(((memoryTotalGb * memPct) / 100).toFixed(1)) : 0;

  const storageUsedTb = findNum(/volume_1_used_space/i);
  const storagePercent = findNum(/volume_1_volume_used/i);
  const storageTotalTb =
    storageUsedTb !== null && storagePercent !== null && storagePercent > 0
      ? Number((storageUsedTb / (storagePercent / 100)).toFixed(1))
      : 0;

  const upKbs = findNum(/upload_throughput/i);
  const downKbs = findNum(/download_throughput/i);
  const networkUpMbps = upKbs !== null ? Number(((upKbs * 8) / 1000).toFixed(2)) : 0;
  const networkDownMbps = downKbs !== null ? Number(((downKbs * 8) / 1000).toFixed(2)) : 0;

  const diskMap = new Map();
  for (const s of synoSensors) {
    const m = s.entity_id.match(/^sensor\.([a-z0-9_]+?)_(m_2_ying_die_\d+|ying_die_\d+|drive_\d+)_(status|temperature)$/i);
    if (!m) continue;
    const [, prefix, key, field] = m;
    if (!diskMap.has(key)) diskMap.set(key, { prefix, key, status: 'unknown', tempC: 0 });
    const entry = diskMap.get(key);
    if (field === 'status') entry.status = s.state || 'unknown';
    if (field === 'temperature') entry.tempC = parseFiniteNumber(s.state) ?? 0;
  }
  const disks = Array.from(diskMap.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ key, status, tempC }) => {
      const label = key.startsWith('m_2_')
        ? `M.2 硬碟 ${key.replace('m_2_ying_die_', '')}`
        : key.startsWith('drive_')
          ? `硬碟 ${key.replace('drive_', '')}`
          : `硬碟 ${key.replace('ying_die_', '')}`;
      return { name: label, status, tempC };
    });

  return {
    areaId: synoDevice?.area_id || undefined,
    model: synoDevice?.model || synoEntry?.title || 'Synology NAS',
    hostname: synoDevice?.name || 'Synology NAS',
    ip: nasIp || '',
    dsmVersion: synoDevice?.sw_version || 'DSM',
    status: disks.some((d) => !/normal/i.test(d.status)) ? 'warning' : 'healthy',
    uptime: '即時監控中',
    cpuPercent: findNum(/cpu_utilization_total|cpu_load/i) ?? 0,
    memoryPercent: memPct,
    memoryUsedGb,
    memoryTotalGb,
    storageUsedTb: storageUsedTb !== null ? Number(storageUsedTb.toFixed(2)) : 0,
    storageTotalTb,
    storagePercent: storagePercent !== null ? Number(storagePercent.toFixed(1)) : 0,
    diskTempC: findNum(/volume_1_average_disk_temp/i) ?? 0,
    systemTempC: findNum(/_temperature$/i) ?? 0,
    networkUpMbps,
    networkDownMbps,
    disks,
    history: [],
  };
}

function buildAqaraG3PlaceholderIfMissing(devices, mappedEntities) {
  const hasRealG3Camera = mappedEntities.some(
    (e) => e.deviceType === 'camera' && /g3|aqara/i.test(`${e.entityId} ${e.friendlyName}`)
  );
  if (hasRealG3Camera) return null;

  const g3Device = devices.find((d) =>
    /camera hub g3|aqara.*g3/i.test(`${d.model || ''} ${d.name || ''}`)
  );
  if (!g3Device) return null;

  return {
    entityId: 'camera.aqara_g3_matter_pending',
    friendlyName: g3Device.name_by_user || g3Device.name || 'Aqara Camera Hub G3',
    brand: 'Aqara Home',
    areaId: g3Device.area_id || 'unassigned',
    deviceType: 'camera',
    state: 'no_stream',
    attributes: {
      note: '目前透過 Matter 橋接（不含即時影像串流）。請在 Home Assistant 透過「HomeKit Device」或 RTSP / go2rtc 接入 G3，本卡片即會自動顯示即時監視畫面。',
    },
    supportedFeatures: {},
    lastUpdated: new Date().toISOString(),
    availability: 'online',
  };
}

function extractScenes(states) {
  return states
    .filter((s) => s.entity_id.startsWith('scene.'))
    .map((s) => {
      const name = s.attributes?.friendly_name || s.entity_id;
      const icon = /關燈|off/i.test(name)
        ? 'power'
        : /回家|home/i.test(name)
          ? 'home'
          : /離家|away/i.test(name)
            ? 'log-out'
            : /睡|sleep|晚安|夜燈/i.test(name)
              ? 'moon'
              : /電影|movie|劇院/i.test(name)
                ? 'film'
                : 'sun';
      return {
        id: s.entity_id,
        entityId: s.entity_id,
        name,
        description: `Hue / HA 情境 (${s.entity_id})`,
        icon,
        accent: icon === 'moon' ? 'violet' : icon === 'sun' ? 'amber' : 'blue',
        favorite: true,
      };
    });
}

function extractScripts(states) {
  return states
    .filter((s) => s.entity_id.startsWith('script.'))
    .map((s) => ({
      id: s.entity_id,
      entityId: s.entity_id,
      name: s.attributes?.friendly_name || s.entity_id,
      description: `Home Assistant 腳本 (${s.entity_id})`,
      lastTriggered: s.attributes?.last_triggered || null,
      running: s.state === 'on',
    }));
}

function extractAutomations(states) {
  return states
    .filter((s) => s.entity_id.startsWith('automation.'))
    .map((s) => ({
      id: s.entity_id,
      entityId: s.entity_id,
      name: s.attributes?.friendly_name || s.entity_id,
      description: `Home Assistant 自動化 (${s.entity_id})`,
      enabled: s.state === 'on',
      lastTriggered: s.attributes?.last_triggered || s.last_updated || new Date().toISOString(),
      triggerSummary: s.state === 'on' ? '啟用中' : '已停用',
    }));
}

export function buildHomeSnapshot({ config, states, areas, devices, entities, configEntries, nasIp = '' }) {
  const deviceMap = new Map(devices.map((d) => [d.id, d]));
  const entityMap = new Map(entities.map((e) => [e.entity_id, e]));
  const statesMap = new Map(states.map((s) => [s.entity_id, s]));
  const registries = { deviceMap, entityMap };

  const mappedAreas = areas.map((a) => ({
    areaId: a.area_id,
    name: a.name,
    icon: pickAreaIcon(a),
    description: a.aliases?.length ? a.aliases.join('、') : `Area ID: ${a.area_id}`,
  }));

  const mappedEntities = states.map((s) => mapSingleState(s, registries, statesMap));
  const g3Placeholder = buildAqaraG3PlaceholderIfMissing(devices, mappedEntities);
  if (g3Placeholder) mappedEntities.push(g3Placeholder);

  const scenes = extractScenes(states);
  const scripts = extractScripts(states);
  const automations = extractAutomations(states);
  const nas = extractSynologyNas(states, configEntries, devices, nasIp);
  const weather = extractWeather(states);

  const unavailableCount = states.filter((s) => s.state === 'unavailable').length;
  const unknownCount = states.filter((s) => s.state === 'unknown').length;
  const mcpEnabled =
    configEntries.some((e) => /mcp|model_context_protocol/i.test(`${e.domain} ${e.title}`)) ||
    (Array.isArray(config.components) && config.components.includes('mcp_server'));

  const system = {
    version: config.version || 'unknown',
    status: config.state === 'RUNNING' ? 'RUNNING' : 'DEGRADED',
    timezone: config.time_zone || 'Asia/Taipei',
    locationName: config.location_name || '家',
    areaCount: areas.length,
    deviceCount: devices.length,
    entityCount: states.length,
    automationCount: automations.length,
    unavailableCount,
    unknownCount,
    mcpEnabled,
    note: '即時資料來自 Home Assistant REST / WebSocket API（透過本地安全代理隔離 Token）。',
  };

  return {
    areas: mappedAreas,
    entities: mappedEntities,
    scenes,
    scripts,
    automations,
    nas,
    system,
    energyToday: [],
    weather,
  };
}
