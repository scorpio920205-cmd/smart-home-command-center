import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  AreaModel,
  AutoOffTimer,
  AutomationModel,
  ConnectionState,
  EnergyPoint,
  HASystemMetrics,
  NASMetrics,
  PresetScene,
  SceneModel,
  ScriptModel,
  SmartEntity,
  ToastItem,
  WeatherInfo,
} from '@/types/smartHome';
import { DEFAULT_PRESET_SCENES } from '@/data/presetScenes';
import { mockHomeProvider } from '@/services/homeProvider';
import {
  callHaService,
  cancelAutoOffTimerApi,
  connectLiveWebSocket,
  fetchLiveSnapshot,
  savePresetScenesApi,
  setAutoOffTimerApi,
} from '@/services/haLiveClient';

const PRESET_SCENES_STORAGE_KEY = 'smart-home-preset-scenes-v1';

function loadLocalPresetScenes(): PresetScene[] {
  try {
    const raw = localStorage.getItem(PRESET_SCENES_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PRESET_SCENES);
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as PresetScene[];
    }
  } catch {}
  return structuredClone(DEFAULT_PRESET_SCENES);
}

function saveLocalPresetScenes(list: PresetScene[]) {
  try {
    localStorage.setItem(PRESET_SCENES_STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

const SNAPSHOT_CACHE_KEY = 'smart-home-last-snapshot-v1';

function saveCachedSnapshot(snap: ReturnType<typeof mockHomeProvider.loadSnapshot>) {
  try {
    localStorage.setItem(SNAPSHOT_CACHE_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data: snap }));
  } catch {}
}

function loadCachedSnapshot(): { savedAt: string; data: ReturnType<typeof mockHomeProvider.loadSnapshot> } | null {
  try {
    const raw = localStorage.getItem(SNAPSHOT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: string; data?: ReturnType<typeof mockHomeProvider.loadSnapshot> };
    if (parsed?.data && Array.isArray(parsed.data.entities)) {
      return { savedAt: parsed.savedAt || new Date().toISOString(), data: parsed.data };
    }
    return null;
  } catch {
    return null;
  }
}

const EMPTY_LIVE_SYSTEM: HASystemMetrics = {
  version: '連線中...',
  status: 'DEGRADED',
  timezone: 'Asia/Taipei',
  locationName: '家',
  areaCount: 0,
  deviceCount: 0,
  entityCount: 0,
  automationCount: 0,
  unavailableCount: 0,
  unknownCount: 0,
  mcpEnabled: false,
  note: '正在透過本地安全代理連線至 Home Assistant...',
};

interface HomeContextValue {
  mode: 'mock' | 'ha-live';
  switchMode: (nextMode: 'mock' | 'ha-live') => void;
  connectionState: ConnectionState;
  connectionError: string | null;
  isOffline: boolean;
  setOfflinePreview: (offline: boolean) => void;
  lastSynced: string;
  refreshSnapshot: () => Promise<void>;
  theme: 'dark' | 'light';
  toggleTheme: () => void;

  areas: AreaModel[];
  entities: SmartEntity[];
  scenes: SceneModel[];
  scripts: ScriptModel[];
  automations: AutomationModel[];
  nas: NASMetrics | null;
  system: HASystemMetrics;
  energyToday: EnergyPoint[];
  weather: WeatherInfo | null;
  timers: Record<string, AutoOffTimer>;
  presetScenes: PresetScene[];

  selectedEntityId: string | null;
  selectedEntity: SmartEntity | null;
  openEntityDetail: (entityId: string) => void;
  closeEntityDetail: () => void;

  toasts: ToastItem[];
  dismissToast: (id: string) => void;

  // Actions
  toggleEntity: (entityId: string) => void;
  setBrightness: (entityId: string, brightness: number) => void;
  setColorTemp: (entityId: string, colorTempK: number) => void;
  setRgbColor: (entityId: string, rgb: [number, number, number]) => void;
  setClimateTemp: (entityId: string, targetTemp: number) => void;
  setClimateMode: (entityId: string, mode: string) => void;
  setHumidifierHumidity: (entityId: string, humidity: number) => void;
  setHumidifierMode: (entityId: string, mode: string) => void;
  setFanSpeed: (entityId: string, speed: number) => void;
  toggleOscillate: (entityId: string) => void;
  setMediaVolume: (entityId: string, volume: number) => void;
  toggleMediaMute: (entityId: string) => void;
  setAlarmState: (state: 'disarmed' | 'armed_home' | 'armed_away') => void;
  triggerScene: (sceneId: string) => void;
  runScript: (scriptId: string) => void;
  toggleAutomation: (automationId: string) => void;
  turnOffAllLights: () => void;
  setAutoOffTimer: (entityId: string, hours: number) => Promise<void>;
  cancelAutoOffTimer: (entityId: string) => Promise<void>;
  updatePresetScene: (scene: PresetScene) => Promise<void>;
  resetPresetScene: (id: string) => Promise<void>;
  resetAllPresetScenes: () => Promise<void>;
  executePresetScene: (id: string, draftOverride?: PresetScene) => Promise<void>;
  callRawService: (
    domain: string,
    service: string,
    payload: Record<string, unknown>,
    successTitle: string,
    description?: string
  ) => Promise<void>;
}

const HomeContext = createContext<HomeContextValue | null>(null);

export function HomeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<'mock' | 'ha-live'>(() => {
    const saved = localStorage.getItem('smart-home-mode');
    return saved === 'mock' ? 'mock' : 'ha-live';
  });

  const mockInitial = useMemo(() => mockHomeProvider.loadSnapshot(), []);

  const [areas, setAreas] = useState<AreaModel[]>(mode === 'mock' ? mockInitial.areas : []);
  const [entities, setEntities] = useState<SmartEntity[]>(
    mode === 'mock' ? mockInitial.entities : []
  );
  const [scenes, setScenes] = useState<SceneModel[]>(mode === 'mock' ? mockInitial.scenes : []);
  const [scripts, setScripts] = useState<ScriptModel[]>(
    mode === 'mock' ? mockInitial.scripts : []
  );
  const [automations, setAutomations] = useState<AutomationModel[]>(
    mode === 'mock' ? mockInitial.automations : []
  );
  const [nas, setNas] = useState<NASMetrics | null>(mode === 'mock' ? mockInitial.nas : null);
  const [system, setSystem] = useState<HASystemMetrics>(
    mode === 'mock' ? mockInitial.system : EMPTY_LIVE_SYSTEM
  );
  const [energyToday, setEnergyToday] = useState<EnergyPoint[]>(
    mode === 'mock' ? mockInitial.energyToday : []
  );
  const [weather, setWeather] = useState<WeatherInfo | null>(
    mode === 'mock' ? mockInitial.weather : null
  );
  const [timers, setTimers] = useState<Record<string, AutoOffTimer>>({});
  const [presetScenes, setPresetScenes] = useState<PresetScene[]>(() => loadLocalPresetScenes());
  const mockTimerRefs = useRef<Map<string, number>>(new Map());

  const [offlinePreview, setOfflinePreview] = useState(false);
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    mode === 'mock' ? 'connected' : 'connecting'
  );
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState(() => new Date().toISOString());
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('smart-home-theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const isOffline =
    offlinePreview ||
    (mode === 'ha-live' &&
      (connectionState === 'offline' ||
        connectionState === 'error' ||
        connectionState === 'reconnecting'));

  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('smart-home-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b0f17' : '#f5f7fb');
  }, [theme]);

  const pushToast = useCallback(
    (title: string, description?: string, variant: ToastItem['variant'] = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const applySnapshot = useCallback((snap: ReturnType<typeof mockHomeProvider.loadSnapshot>) => {
    setAreas(snap.areas);
    setEntities(snap.entities);
    setScenes(snap.scenes);
    setScripts(snap.scripts);
    setAutomations(snap.automations);
    setNas(snap.nas);
    setSystem(snap.system);
    setEnergyToday(snap.energyToday);
    setWeather(snap.weather);
    if (snap.timers) setTimers(snap.timers);
    if (Array.isArray(snap.presetScenes) && snap.presetScenes.length > 0) {
      setPresetScenes(snap.presetScenes);
      saveLocalPresetScenes(snap.presetScenes);
    }
    setLastSynced(new Date().toISOString());
  }, []);

  const refreshSnapshot = useCallback(async () => {
    if (modeRef.current === 'mock') {
      applySnapshot(mockHomeProvider.loadSnapshot());
      setConnectionState('connected');
      setConnectionError(null);
      return;
    }
    try {
      const snap = await fetchLiveSnapshot();
      if (modeRef.current !== 'ha-live') return;
      applySnapshot(snap);
      saveCachedSnapshot(snap);
      setConnectionError(null);
    } catch (err) {
      if (modeRef.current !== 'ha-live') return;
      const msg = err instanceof Error ? err.message : '無法連線至 Home Assistant 代理';
      setConnectionError(msg);
      setConnectionState((prev) => (prev === 'offline' ? 'offline' : 'error'));
    }
  }, [applySnapshot]);

  // Manage live WebSocket & initial snapshot sync
  useEffect(() => {
    if (mode === 'mock') {
      applySnapshot(mockHomeProvider.loadSnapshot());
      setConnectionState('connected');
      setConnectionError(null);
      return;
    }

    const cached = loadCachedSnapshot();
    if (cached) {
      applySnapshot(cached.data);
      setLastSynced(cached.savedAt);
    } else {
      setAreas([]);
      setEntities([]);
      setScenes([]);
      setScripts([]);
      setAutomations([]);
      setNas(null);
      setWeather(null);
      setEnergyToday([]);
      setSystem(EMPTY_LIVE_SYSTEM);
    }
    setConnectionState('connecting');

    void refreshSnapshot();

    const cleanup = connectLiveWebSocket(
      (msg) => {
        if (modeRef.current !== 'ha-live') return;
        if (msg.type === 'timers_updated') {
          setTimers(msg.timers || {});
          return;
        }
        if (msg.type === 'preset_scenes_updated' && Array.isArray(msg.presetScenes) && msg.presetScenes.length > 0) {
          setPresetScenes(msg.presetScenes);
          saveLocalPresetScenes(msg.presetScenes);
          return;
        }
        if (msg.type === 'state_changed' && msg.entity) {
          const updated = msg.entity;
          setEntities((prev) => {
            const idx = prev.findIndex((e) => e.entityId === updated.entityId);
            if (idx === -1) return [...prev, updated];
            const next = prev.slice();
            next[idx] = updated;
            return next;
          });
          setLastSynced(new Date().toISOString());
          if (updated.entityId.startsWith('automation.')) {
            setAutomations((prev) =>
              prev.map((a) =>
                a.entityId === updated.entityId
                  ? {
                      ...a,
                      enabled: updated.state === 'on',
                      lastTriggered: updated.lastUpdated,
                      triggerSummary: updated.state === 'on' ? '啟用中' : '已停用',
                    }
                  : a
              )
            );
          }
          if (updated.entityId.startsWith('script.')) {
            setScripts((prev) =>
              prev.map((s) =>
                s.entityId === updated.entityId ? { ...s, running: updated.state === 'on' } : s
              )
            );
          }
        }
      },
      (state, error) => {
        if (modeRef.current !== 'ha-live') return;
        setConnectionState(state);
        setConnectionError(error ?? null);
      },
      () => {
        if (modeRef.current !== 'ha-live') return;
        void refreshSnapshot();
        pushToast('已重新連線至 Home Assistant', '已同步最新設備狀態', 'info');
      }
    );

    return cleanup;
  }, [mode, applySnapshot, refreshSnapshot, pushToast]);

  const switchMode = useCallback((nextMode: 'mock' | 'ha-live') => {
    setSelectedEntityId(null);
    setOfflinePreview(false);
    localStorage.setItem('smart-home-mode', nextMode);
    setMode(nextMode);
  }, []);

  const ensureControllable = useCallback(
    (entity?: SmartEntity): boolean => {
      if (isOffline) {
        pushToast('目前處於離線狀態', '已停用控制操作以防止狀態誤判。', 'warning');
        return false;
      }
      if (entity && entity.availability === 'unavailable') {
        pushToast('設備離線中', `${entity.friendlyName} 目前無法控制。`, 'error');
        return false;
      }
      return true;
    },
    [isOffline, pushToast]
  );

  // Strict non-optimistic service runner for ha-live mode
  const executeLiveService = useCallback(
    async (
      domain: string,
      service: string,
      payload: Record<string, unknown>,
      successTitle: string,
      description?: string
    ) => {
      try {
        await callHaService(domain, service, payload);
        pushToast(successTitle, description ?? '已送出至 Home Assistant', 'success');
      } catch (err) {
        const message = err instanceof Error ? err.message : '操作失敗';
        pushToast('控制指令失敗', message, 'error');
      }
    },
    [pushToast]
  );

  const updateMockEntity = useCallback(
    (entityId: string, updater: (entity: SmartEntity) => SmartEntity) => {
      const now = new Date().toISOString();
      setEntities((prev) =>
        prev.map((e) => (e.entityId === entityId ? { ...updater(e), lastUpdated: now } : e))
      );
      setLastSynced(now);
    },
    []
  );

  const toggleEntity = useCallback(
    (entityId: string) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;

      if (mode === 'ha-live') {
        const domain = entityId.split('.')[0];
        if (target.deviceType === 'lock') {
          const service = target.state === 'locked' ? 'unlock' : 'lock';
          void executeLiveService('lock', service, { entity_id: entityId }, `${target.friendlyName}${service === 'lock' ? '上鎖指令已送出' : '解鎖指令已送出'}`);
          return;
        }
        if (target.deviceType === 'media_player') {
          void executeLiveService('media_player', 'media_play_pause', { entity_id: entityId }, `${target.friendlyName}已切換播放狀態`);
          return;
        }
        if (target.deviceType === 'climate') {
          const isOff = target.state === 'off';
          void executeLiveService('climate', isOff ? 'turn_on' : 'turn_off', { entity_id: entityId }, `${target.friendlyName}${isOff ? '開啟指令已送出' : '關閉指令已送出'}`);
          return;
        }
        if (target.deviceType === 'humidifier') {
          const isOff = target.state === 'off';
          void executeLiveService(
            'humidifier',
            isOff ? 'turn_on' : 'turn_off',
            { entity_id: entityId },
            `${target.friendlyName}${isOff ? '開啟指令已送出' : '關閉指令已送出'}`
          );
          return;
        }
        void executeLiveService(domain, 'toggle', { entity_id: entityId }, `${target.friendlyName}狀態切換中`);
        return;
      }

      if (target.deviceType === 'lock') {
        const next = target.state === 'locked' ? 'unlocked' : 'locked';
        updateMockEntity(entityId, (e) => ({ ...e, state: next }));
        pushToast(`${target.friendlyName}${next === 'locked' ? '已上鎖' : '已解鎖'}`, 'Mock 展示操作');
        return;
      }
      if (target.deviceType === 'media_player') {
        const next = target.state === 'playing' ? 'paused' : 'playing';
        updateMockEntity(entityId, (e) => ({ ...e, state: next }));
        pushToast(`${target.friendlyName}${next === 'playing' ? '播放中' : '已暫停'}`, 'Mock 展示操作', 'info');
        return;
      }
      if (target.deviceType === 'climate') {
        const isOff = target.state === 'off';
        const nextMode = isOff ? 'cool' : 'off';
        updateMockEntity(entityId, (e) => ({
          ...e,
          state: nextMode,
          attributes: { ...e.attributes, hvacMode: nextMode },
        }));
        pushToast(`${target.friendlyName}${isOff ? '已開啟（冷氣）' : '已關閉'}`, 'Mock 展示操作');
        return;
      }
      const next = target.state === 'on' ? 'off' : 'on';
      updateMockEntity(entityId, (e) => ({ ...e, state: next }));
      pushToast(`${target.friendlyName}${next === 'on' ? '已開啟' : '已關閉'}`, 'Mock 展示操作');
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity, pushToast]
  );

  const setBrightness = useCallback(
    (entityId: string, brightness: number) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;
      const clamped = Math.max(0, Math.min(100, Math.round(brightness)));
      if (mode === 'ha-live') {
        void executeLiveService(
          'light',
          clamped === 0 ? 'turn_off' : 'turn_on',
          clamped === 0 ? { entity_id: entityId } : { entity_id: entityId, brightness_pct: clamped },
          `${target.friendlyName}亮度設定為 ${clamped}%`
        );
        return;
      }
      updateMockEntity(entityId, (e) => ({
        ...e,
        state: clamped > 0 ? 'on' : 'off',
        attributes: { ...e.attributes, brightness: clamped },
      }));
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity]
  );

  const setColorTemp = useCallback(
    (entityId: string, colorTempK: number) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;
      const kelvin = Math.round(colorTempK);
      if (mode === 'ha-live') {
        void executeLiveService(
          'light',
          'turn_on',
          { entity_id: entityId, color_temp_kelvin: kelvin },
          `${target.friendlyName}色溫設定為 ${kelvin}K`
        );
        return;
      }
      updateMockEntity(entityId, (e) => ({
        ...e,
        state: 'on',
        attributes: { ...e.attributes, colorTempK: kelvin },
      }));
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity]
  );

  const setRgbColor = useCallback(
    (entityId: string, rgb: [number, number, number]) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;
      if (mode === 'ha-live') {
        void executeLiveService(
          'light',
          'turn_on',
          { entity_id: entityId, rgb_color: rgb },
          `${target.friendlyName}顏色已更新`
        );
        return;
      }
      updateMockEntity(entityId, (e) => ({
        ...e,
        state: 'on',
        attributes: { ...e.attributes, rgbColor: rgb },
      }));
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity]
  );

  const setClimateTemp = useCallback(
    (entityId: string, targetTemp: number) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;
      const min = target.supportedFeatures.minTemp ?? 16;
      const max = target.supportedFeatures.maxTemp ?? 30;
      const clamped = Math.max(min, Math.min(max, targetTemp));
      if (mode === 'ha-live') {
        void executeLiveService(
          'climate',
          'set_temperature',
          { entity_id: entityId, temperature: clamped },
          `${target.friendlyName}目標溫度設定為 ${clamped}°C`
        );
        return;
      }
      updateMockEntity(entityId, (e) => ({
        ...e,
        attributes: { ...e.attributes, targetTemp: clamped },
      }));
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity]
  );

  const setClimateMode = useCallback(
    (entityId: string, hvacMode: string) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;
      if (mode === 'ha-live') {
        void executeLiveService(
          'climate',
          'set_hvac_mode',
          { entity_id: entityId, hvac_mode: hvacMode },
          `${target.friendlyName}模式已切換`
        );
        return;
      }
      updateMockEntity(entityId, (e) => ({
        ...e,
        state: hvacMode,
        attributes: { ...e.attributes, hvacMode },
      }));
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity]
  );

  const setHumidifierHumidity = useCallback(
    (entityId: string, humidity: number) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;
      const min = target.supportedFeatures.minTemp ?? 30;
      const max = target.supportedFeatures.maxTemp ?? 70;
      const clamped = Math.max(min, Math.min(max, Math.round(humidity)));
      if (mode === 'ha-live') {
        void executeLiveService(
          'humidifier',
          'set_humidity',
          { entity_id: entityId, humidity: clamped },
          `${target.friendlyName}目標濕度設定為 ${clamped}%`
        );
        return;
      }
      updateMockEntity(entityId, (e) => ({
        ...e,
        attributes: { ...e.attributes, targetTemp: clamped },
      }));
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity]
  );

  const setHumidifierMode = useCallback(
    (entityId: string, humMode: string) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;
      if (mode === 'ha-live') {
        void executeLiveService(
          'humidifier',
          'set_mode',
          { entity_id: entityId, mode: humMode },
          `${target.friendlyName}模式已切換`
        );
        return;
      }
      updateMockEntity(entityId, (e) => ({
        ...e,
        attributes: { ...e.attributes, hvacMode: humMode },
      }));
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity]
  );

  const setFanSpeed = useCallback(
    (entityId: string, speed: number) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;
      const clamped = Math.max(0, Math.min(100, Math.round(speed)));
      if (mode === 'ha-live') {
        void executeLiveService(
          'fan',
          clamped === 0 ? 'turn_off' : 'set_percentage',
          clamped === 0 ? { entity_id: entityId } : { entity_id: entityId, percentage: clamped },
          `${target.friendlyName}風速設定為 ${clamped}%`
        );
        return;
      }
      updateMockEntity(entityId, (e) => ({
        ...e,
        state: clamped > 0 ? 'on' : 'off',
        attributes: { ...e.attributes, fanSpeed: clamped },
      }));
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity]
  );

  const toggleOscillate = useCallback(
    (entityId: string) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;
      const next = !target.attributes.oscillating;
      if (mode === 'ha-live') {
        void executeLiveService(
          'fan',
          'oscillate',
          { entity_id: entityId, oscillating: next },
          `${target.friendlyName}擺頭${next ? '已開啟' : '已關閉'}`
        );
        return;
      }
      updateMockEntity(entityId, (e) => ({
        ...e,
        attributes: { ...e.attributes, oscillating: next },
      }));
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity]
  );

  const setMediaVolume = useCallback(
    (entityId: string, volume: number) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;
      const clamped = Math.max(0, Math.min(100, Math.round(volume)));
      if (mode === 'ha-live') {
        void executeLiveService(
          'media_player',
          'volume_set',
          { entity_id: entityId, volume_level: clamped / 100 },
          `${target.friendlyName}音量設定為 ${clamped}%`
        );
        return;
      }
      updateMockEntity(entityId, (e) => ({
        ...e,
        attributes: { ...e.attributes, volumeLevel: clamped, isMuted: clamped === 0 },
      }));
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity]
  );

  const toggleMediaMute = useCallback(
    (entityId: string) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!target || !ensureControllable(target)) return;
      const next = !target.attributes.isMuted;
      if (mode === 'ha-live') {
        void executeLiveService(
          'media_player',
          'volume_mute',
          { entity_id: entityId, is_volume_muted: next },
          `${target.friendlyName}${next ? '已靜音' : '已取消靜音'}`
        );
        return;
      }
      updateMockEntity(entityId, (e) => ({
        ...e,
        attributes: { ...e.attributes, isMuted: next },
      }));
    },
    [entities, ensureControllable, mode, executeLiveService, updateMockEntity]
  );

  const setAlarmState = useCallback(
    (state: 'disarmed' | 'armed_home' | 'armed_away') => {
      if (!ensureControllable()) return;
      if (mode === 'ha-live') {
        const panel = entities.find((e) => e.deviceType === 'alarm_control_panel');
        if (!panel) {
          pushToast('尚未整合保全系統', 'Home Assistant 目前無 alarm_control_panel 實體。', 'warning');
          return;
        }
        const service =
          state === 'disarmed'
            ? 'alarm_disarm'
            : state === 'armed_home'
              ? 'alarm_arm_home'
              : 'alarm_arm_away';
        void executeLiveService('alarm_control_panel', service, { entity_id: panel.entityId }, '保全狀態指令已送出');
        return;
      }
      updateMockEntity('alarm_control_panel.mock_home', (e) => ({ ...e, state }));
      const label =
        state === 'disarmed' ? '已解除警戒' : state === 'armed_home' ? '在家警戒中' : '離家警戒中';
      pushToast('保全狀態已更新', `目前為：${label}`, 'info');
    },
    [ensureControllable, mode, entities, executeLiveService, updateMockEntity, pushToast]
  );

  const turnOffAllLights = useCallback(() => {
    if (!ensureControllable()) return;
    if (mode === 'ha-live') {
      const boolLights = entities
        .filter((e) => e.deviceType === 'light' && e.entityId.startsWith('input_boolean.') && e.state === 'on')
        .map((e) => e.entityId);
      void (async () => {
        try {
          await callHaService('light', 'turn_off', { entity_id: 'all' });
          if (boolLights.length > 0) {
            await callHaService('input_boolean', 'turn_off', { entity_id: boolLights });
          }
          pushToast('已送出全屋關燈指令', `已同步關閉燈光與 ${boolLights.length} 個輔助燈光開關`, 'success');
        } catch (err) {
          pushToast('全屋關燈失敗', err instanceof Error ? err.message : '操作失敗', 'error');
        }
      })();
      return;
    }
    const now = new Date().toISOString();
    setEntities((prev) =>
      prev.map((e) =>
        e.deviceType === 'light' && e.availability === 'online'
          ? { ...e, state: 'off', lastUpdated: now }
          : e
      )
    );
    setLastSynced(now);
    pushToast('已執行全屋關燈', '所有在線燈具已關閉（Mock 展示）');
  }, [ensureControllable, mode, executeLiveService, pushToast]);

  const triggerScene = useCallback(
    (sceneId: string) => {
      if (!ensureControllable()) return;
      if (mode === 'ha-live') {
        void executeLiveService('scene', 'turn_on', { entity_id: sceneId }, '情境執行指令已送出');
        return;
      }
      const now = new Date().toISOString();
      if (sceneId === 'all_off') {
        turnOffAllLights();
        return;
      }
      setEntities((prev) =>
        prev.map((e) => {
          if (e.availability !== 'online') return e;
          if (sceneId === 'home') {
            if (e.entityId === 'light.mock_living_hue_main') {
              return { ...e, state: 'on', attributes: { ...e.attributes, brightness: 85 }, lastUpdated: now };
            }
            if (e.entityId === 'fan.mock_living_dyson_purifier') {
              return { ...e, state: 'on', attributes: { ...e.attributes, fanSpeed: 40 }, lastUpdated: now };
            }
            if (e.entityId === 'climate.mock_living_lg_ac') {
              return { ...e, state: 'cool', attributes: { ...e.attributes, hvacMode: 'cool', targetTemp: 24 }, lastUpdated: now };
            }
            if (e.entityId === 'alarm_control_panel.mock_home') {
              return { ...e, state: 'disarmed', lastUpdated: now };
            }
          } else if (sceneId === 'away') {
            if (e.deviceType === 'light' || e.deviceType === 'climate') {
              return { ...e, state: 'off', attributes: { ...e.attributes, hvacMode: 'off' }, lastUpdated: now };
            }
            if (e.deviceType === 'lock') return { ...e, state: 'locked', lastUpdated: now };
            if (e.entityId === 'alarm_control_panel.mock_home') {
              return { ...e, state: 'armed_away', lastUpdated: now };
            }
          } else if (sceneId === 'sleep') {
            if (e.deviceType === 'light' && e.areaId !== 'wo_shi') {
              return { ...e, state: 'off', lastUpdated: now };
            }
            if (e.entityId === 'light.mock_bedroom_bedside') {
              return { ...e, state: 'on', attributes: { ...e.attributes, brightness: 15 }, lastUpdated: now };
            }
            if (e.entityId === 'light.mock_bedroom_ceiling') {
              return { ...e, state: 'off', lastUpdated: now };
            }
            if (e.entityId === 'humidifier.mock_bedroom_lg_dehumidifier') {
              return { ...e, state: 'on', lastUpdated: now };
            }
            if (e.entityId === 'alarm_control_panel.mock_home') {
              return { ...e, state: 'armed_home', lastUpdated: now };
            }
          } else if (sceneId === 'movie') {
            if (e.entityId === 'light.mock_living_hue_main') {
              return { ...e, state: 'on', attributes: { ...e.attributes, brightness: 15 }, lastUpdated: now };
            }
            if (e.entityId === 'light.mock_living_hue_strip') {
              return {
                ...e,
                state: 'on',
                attributes: { ...e.attributes, brightness: 60, rgbColor: [139, 92, 246] },
                lastUpdated: now,
              };
            }
            if (e.entityId === 'media_player.mock_living_lg_tv') {
              return { ...e, state: 'playing', lastUpdated: now };
            }
          }
          return e;
        })
      );
      setLastSynced(now);
      const sceneName = scenes.find((s) => s.id === sceneId)?.name ?? '情境';
      pushToast(`已執行「${sceneName}」`, '已更新相關設備狀態（Mock 展示）');
    },
    [ensureControllable, mode, executeLiveService, scenes, pushToast, turnOffAllLights]
  );

  const runScript = useCallback(
    (scriptId: string) => {
      if (!ensureControllable()) return;
      if (mode === 'ha-live') {
        const objectId = scriptId.replace(/^script\./, '');
        void executeLiveService('script', objectId, {}, '腳本執行指令已送出');
        return;
      }
      const now = new Date().toISOString();
      const target = scripts.find((s) => s.id === scriptId);
      setScripts((prev) =>
        prev.map((s) => (s.id === scriptId ? { ...s, running: true, lastTriggered: now } : s))
      );
      pushToast(`正在執行「${target?.name ?? '腳本'}」`, 'Mock 展示操作', 'info');
      window.setTimeout(() => {
        setScripts((prev) => prev.map((s) => (s.id === scriptId ? { ...s, running: false } : s)));
      }, 1500);
    },
    [ensureControllable, mode, executeLiveService, scripts, pushToast]
  );

  const toggleAutomation = useCallback(
    (automationId: string) => {
      if (!ensureControllable()) return;
      const target = automations.find((a) => a.id === automationId);
      if (mode === 'ha-live') {
        void executeLiveService(
          'automation',
          'toggle',
          { entity_id: automationId },
          `${target?.name ?? '自動化'}切換指令已送出`
        );
        return;
      }
      setAutomations((prev) =>
        prev.map((a) => (a.id === automationId ? { ...a, enabled: !a.enabled } : a))
      );
      if (target) {
        pushToast(`${target.name}${target.enabled ? '已停用' : '已啟用'}`, 'Mock 展示操作', 'info');
      }
    },
    [ensureControllable, mode, executeLiveService, automations, pushToast]
  );

  const callRawService = useCallback(
    async (
      domain: string,
      service: string,
      payload: Record<string, unknown>,
      successTitle: string,
      description?: string
    ) => {
      if (!ensureControllable()) return;
      if (mode === 'ha-live') {
        await executeLiveService(domain, service, payload, successTitle, description);
        return;
      }
      pushToast(successTitle, description ?? 'Mock 展示操作', 'info');
    },
    [ensureControllable, mode, executeLiveService, pushToast]
  );

  const setAutoOffTimer = useCallback(
    async (entityId: string, hours: number) => {
      const target = entities.find((e) => e.entityId === entityId);
      if (!ensureControllable(target)) return;
      if (mode === 'ha-live') {
        try {
          const nextTimers = await setAutoOffTimerApi(entityId, hours, true);
          setTimers(nextTimers);
          pushToast(
            `已設定 ${hours} 小時後自動關機`,
            `${target?.friendlyName ?? entityId}${target?.state === 'off' ? '已同步開啟並開始倒數' : '正在倒數計時'}`,
            'success'
          );
        } catch (err) {
          pushToast('設定定時關機失敗', err instanceof Error ? err.message : '操作失敗', 'error');
        }
        return;
      }

      // Mock mode local countdown
      const prevTimeout = mockTimerRefs.current.get(entityId);
      if (prevTimeout) window.clearTimeout(prevTimeout);
      const createdAt = new Date().toISOString();
      const endTimeIso = new Date(Date.now() + hours * 3600 * 1000).toISOString();
      setTimers((prev) => ({
        ...prev,
        [entityId]: { entityId, endTimeIso, hours, createdAt },
      }));
      if (target && target.state === 'off') {
        updateMockEntity(entityId, (e) => ({ ...e, state: 'on' }));
      }
      const timeoutId = window.setTimeout(() => {
        updateMockEntity(entityId, (e) => ({ ...e, state: 'off' }));
        setTimers((prev) => {
          const copy = { ...prev };
          delete copy[entityId];
          return copy;
        });
        mockTimerRefs.current.delete(entityId);
      }, hours * 3600 * 1000);
      mockTimerRefs.current.set(entityId, timeoutId);
      pushToast(`已設定 ${hours} 小時後自動關機`, 'Mock 展示倒數', 'success');
    },
    [entities, ensureControllable, mode, updateMockEntity, pushToast]
  );

  const cancelAutoOffTimer = useCallback(
    async (entityId: string) => {
      if (mode === 'ha-live') {
        try {
          const nextTimers = await cancelAutoOffTimerApi(entityId);
          setTimers(nextTimers);
          pushToast('已取消定時關機', undefined, 'info');
        } catch (err) {
          pushToast('取消定時關機失敗', err instanceof Error ? err.message : '操作失敗', 'error');
        }
        return;
      }
      const prevTimeout = mockTimerRefs.current.get(entityId);
      if (prevTimeout) {
        window.clearTimeout(prevTimeout);
        mockTimerRefs.current.delete(entityId);
      }
      setTimers((prev) => {
        const copy = { ...prev };
        delete copy[entityId];
        return copy;
      });
      pushToast('已取消定時關機', 'Mock 展示', 'info');
    },
    [mode, pushToast]
  );

  const persistPresetScenes = useCallback(
    async (next: PresetScene[], toastTitle?: string) => {
      setPresetScenes(next);
      saveLocalPresetScenes(next);
      if (mode === 'ha-live') {
        try {
          await savePresetScenesApi(next);
          if (toastTitle) pushToast(toastTitle, '已同步儲存至後端（跨裝置生效）', 'success');
        } catch (err) {
          pushToast(
            '本地已更新，但後端同步失敗',
            err instanceof Error ? err.message : '無法儲存至伺服器',
            'warning'
          );
        }
      } else if (toastTitle) {
        pushToast(toastTitle, '已儲存至本機（Mock 模式）', 'success');
      }
    },
    [mode, pushToast]
  );

  const updatePresetScene = useCallback(
    async (scene: PresetScene) => {
      const idx = presetScenes.findIndex((s) => s.id === scene.id);
      const next =
        idx === -1
          ? [...presetScenes, scene]
          : presetScenes.map((s) => (s.id === scene.id ? scene : s));
      await persistPresetScenes(next, `已儲存「${scene.name}」設定`);
    },
    [presetScenes, persistPresetScenes]
  );

  const resetPresetScene = useCallback(
    async (id: string) => {
      const def = DEFAULT_PRESET_SCENES.find((s) => s.id === id);
      if (!def) return;
      const next = presetScenes.map((s) => (s.id === id ? structuredClone(def) : s));
      await persistPresetScenes(next, `已還原「${def.name}」預設設定`);
    },
    [presetScenes, persistPresetScenes]
  );

  const resetAllPresetScenes = useCallback(async () => {
    await persistPresetScenes(structuredClone(DEFAULT_PRESET_SCENES), '已還原全部 9 個預設情境');
  }, [persistPresetScenes]);

  const executePresetScene = useCallback(
    async (id: string, draftOverride?: PresetScene) => {
      if (!ensureControllable()) return;
      const scene = draftOverride ?? presetScenes.find((s) => s.id === id);
      if (!scene) return;
      if (!scene.actions || scene.actions.length === 0) {
        pushToast(`「${scene.name}」尚未設定動作`, '請點選卡片上的「設定」加入要執行的設備', 'warning');
        return;
      }

      if (mode !== 'ha-live') {
        pushToast(`已執行「${scene.name}」`, `包含 ${scene.actions.length} 個動作（Mock 展示）`, 'info');
        return;
      }

      let failedCount = 0;
      for (const action of scene.actions) {
        try {
          if (action.type === 'all_lights_off') {
            await callHaService('light', 'turn_off', { entity_id: 'all' });
            const boolLights = entities
              .filter(
                (e) =>
                  e.deviceType === 'light' &&
                  e.entityId.startsWith('input_boolean.') &&
                  e.state === 'on'
              )
              .map((e) => e.entityId);
            if (boolLights.length > 0) {
              await callHaService('input_boolean', 'turn_off', { entity_id: boolLights });
            }
          } else if (action.type === 'light') {
            const domain = action.entityId.split('.')[0];
            if (action.state === 'off') {
              await callHaService(domain, 'turn_off', { entity_id: action.entityId });
            } else if (domain === 'light' && typeof action.brightness === 'number') {
              await callHaService('light', 'turn_on', {
                entity_id: action.entityId,
                brightness_pct: Math.max(1, Math.min(100, Math.round(action.brightness))),
              });
            } else {
              await callHaService(domain, 'turn_on', { entity_id: action.entityId });
            }
          } else if (action.type === 'humidifier') {
            const humEntity =
              entities.find((e) => e.entityId === action.entityId) ??
              entities.find((e) => e.deviceType === 'humidifier');
            if (!humEntity) continue;
            const humId = humEntity.entityId;
            if (action.state === 'off') {
              await callHaService('humidifier', 'turn_off', { entity_id: humId });
              await cancelAutoOffTimerApi(humId).then((t) => setTimers(t)).catch(() => {});
            } else {
              await callHaService('humidifier', 'turn_on', { entity_id: humId });
              if (typeof action.humidity === 'number') {
                await callHaService('humidifier', 'set_humidity', {
                  entity_id: humId,
                  humidity: Math.max(30, Math.min(70, Math.round(action.humidity))),
                });
              }
              if (action.mode) {
                await callHaService('humidifier', 'set_mode', {
                  entity_id: humId,
                  mode: action.mode,
                });
              }
              if (typeof action.autoOffHours === 'number' && action.autoOffHours > 0) {
                const nextTimers = await setAutoOffTimerApi(
                  humId,
                  action.autoOffHours,
                  false
                );
                setTimers(nextTimers);
              }
            }
          } else if (action.type === 'vacuum') {
            const vacEntity =
              entities.find((e) => e.entityId === action.entityId) ??
              entities.find((e) => e.deviceType === 'vacuum');
            if (!vacEntity) continue;
            const vacId = vacEntity.entityId;
            const dockButtons = vacEntity.attributes.dockButtons;
            const roomSwitches = vacEntity.attributes.roomSwitches ?? [];
            if (action.command === 'whole_home') {
              if (dockButtons?.wholeHome) {
                await callHaService('button', 'press', { entity_id: dockButtons.wholeHome });
              } else {
                await callHaService('vacuum', 'start', { entity_id: vacId });
              }
            } else if (action.command === 'rooms') {
              const chosen = action.roomEntityIds ?? [];
              if (roomSwitches.length > 0) {
                await callHaService('switch', 'turn_off', {
                  entity_id: roomSwitches.map((r) => r.entityId),
                });
              }
              if (chosen.length > 0) {
                await callHaService('switch', 'turn_on', { entity_id: chosen });
              }
              if (dockButtons?.start) {
                await callHaService('button', 'press', { entity_id: dockButtons.start });
              } else {
                await callHaService('vacuum', 'start', { entity_id: vacId });
              }
            } else {
              await callHaService('vacuum', action.command, { entity_id: vacId });
            }
          } else if (action.type === 'ha_scene') {
            await callHaService('scene', 'turn_on', { entity_id: action.sceneEntityId });
          }
        } catch (err) {
          failedCount++;
          console.error('[PresetScene] Action failed:', action, err);
        }
      }

      void refreshSnapshot();
      if (failedCount === 0) {
        pushToast(`已執行「${scene.name}」`, `完成 ${scene.actions.length} 個設備動作`, 'success');
      } else {
        pushToast(
          `「${scene.name}」部分完成`,
          `有 ${failedCount} / ${scene.actions.length} 個動作執行失敗`,
          'warning'
        );
      }
    },
    [ensureControllable, presetScenes, mode, entities, refreshSnapshot, pushToast]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const selectedEntity = useMemo(
    () => entities.find((e) => e.entityId === selectedEntityId) ?? null,
    [entities, selectedEntityId]
  );

  const value: HomeContextValue = {
    mode,
    switchMode,
    connectionState,
    connectionError,
    isOffline,
    setOfflinePreview,
    lastSynced,
    refreshSnapshot,
    theme,
    toggleTheme,
    areas,
    entities,
    scenes,
    scripts,
    automations,
    nas,
    system: {
      ...system,
      entityCount: entities.length || system.entityCount,
      unavailableCount: entities.filter((e) => e.availability === 'unavailable').length,
      unknownCount: entities.filter((e) => e.availability === 'unknown').length,
      automationCount: automations.length,
    },
    energyToday,
    weather,
    timers,
    presetScenes,
    selectedEntityId,
    selectedEntity,
    openEntityDetail: (id) => setSelectedEntityId(id),
    closeEntityDetail: () => setSelectedEntityId(null),
    toasts,
    dismissToast,
    toggleEntity,
    setBrightness,
    setColorTemp,
    setRgbColor,
    setClimateTemp,
    setClimateMode,
    setHumidifierHumidity,
    setHumidifierMode,
    setFanSpeed,
    toggleOscillate,
    setMediaVolume,
    toggleMediaMute,
    setAlarmState,
    triggerScene,
    runScript,
    toggleAutomation,
    turnOffAllLights,
    setAutoOffTimer,
    cancelAutoOffTimer,
    updatePresetScene,
    resetPresetScene,
    resetAllPresetScenes,
    executePresetScene,
    callRawService,
  };

  return <HomeContext.Provider value={value}>{children}</HomeContext.Provider>;
}

export function useHome(): HomeContextValue {
  const ctx = useContext(HomeContext);
  if (!ctx) throw new Error('useHome must be used within HomeProvider');
  return ctx;
}
