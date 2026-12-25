import type {
  AreaModel,
  AutoOffTimer,
  AutomationModel,
  EnergyPoint,
  HASystemMetrics,
  NASMetrics,
  PresetScene,
  SceneModel,
  ScriptModel,
  SmartEntity,
  WeatherInfo,
} from '@/types/smartHome';
import {
  MOCK_AREAS,
  MOCK_AUTOMATIONS,
  MOCK_ENERGY_TODAY,
  MOCK_ENTITIES,
  MOCK_HA_SYSTEM,
  MOCK_NAS_METRICS,
  MOCK_SCENES,
  MOCK_SCRIPTS,
  MOCK_WEATHER,
} from '@/data/mockHomeData';

export interface HomeSnapshot {
  areas: AreaModel[];
  entities: SmartEntity[];
  scenes: SceneModel[];
  scripts: ScriptModel[];
  automations: AutomationModel[];
  nas: NASMetrics | null;
  system: HASystemMetrics;
  energyToday: EnergyPoint[];
  weather: WeatherInfo | null;
  timers?: Record<string, AutoOffTimer>;
  presetScenes?: PresetScene[] | null;
}

/**
 * Unified provider interface.
 * MockHomeProvider serves Phase 2 prototype data; live mode uses haLiveClient (/api + /ws).
 */
export interface HomeDataProvider {
  readonly mode: 'mock' | 'ha-live';
  loadSnapshot(): HomeSnapshot;
}

export class MockHomeProvider implements HomeDataProvider {
  readonly mode = 'mock' as const;

  loadSnapshot(): HomeSnapshot {
    return {
      areas: structuredClone(MOCK_AREAS),
      entities: structuredClone(MOCK_ENTITIES),
      scenes: structuredClone(MOCK_SCENES),
      scripts: structuredClone(MOCK_SCRIPTS),
      automations: structuredClone(MOCK_AUTOMATIONS),
      nas: structuredClone(MOCK_NAS_METRICS),
      system: structuredClone(MOCK_HA_SYSTEM),
      energyToday: structuredClone(MOCK_ENERGY_TODAY),
      weather: structuredClone(MOCK_WEATHER),
    };
  }
}

export const mockHomeProvider = new MockHomeProvider();
