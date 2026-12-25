export type Availability = 'online' | 'unavailable' | 'unknown';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline' | 'error';

export type NavTabId =
  | 'home'
  | 'rooms'
  | 'lighting'
  | 'devices'
  | 'security'
  | 'system'
  | 'automation';

export type Brand =
  | 'Philips Hue'
  | 'Xiaomi / Mi Home'
  | 'Aqara Home'
  | 'My Dyson'
  | 'LG ThinQ'
  | 'LG webOS'
  | 'Greenbank'
  | 'Apple Home'
  | 'Synology'
  | 'Home Assistant'
  | (string & {});

export type DeviceType =
  | 'light'
  | 'switch'
  | 'sensor'
  | 'binary_sensor'
  | 'climate'
  | 'fan'
  | 'humidifier'
  | 'media_player'
  | 'lock'
  | 'camera'
  | 'alarm_control_panel'
  | 'vacuum'
  | 'other';

export interface LightCapabilities {
  brightness?: boolean;
  colorTemp?: boolean;
  rgb?: boolean;
  minColorTempK?: number;
  maxColorTempK?: number;
}

export interface SupportedFeatures {
  onOff?: boolean;
  light?: LightCapabilities;
  climateModes?: string[];
  minTemp?: number;
  maxTemp?: number;
  fanSpeed?: boolean;
  oscillate?: boolean;
  mediaVolume?: boolean;
  mediaSeek?: boolean;
  lockControl?: boolean;
  vacuumControl?: boolean;
}

export interface SelectControlAttr {
  entityId: string;
  value: string;
  options: string[];
}

export interface SwitchControlAttr {
  entityId: string;
  on: boolean;
}

export interface NumberControlAttr {
  entityId: string;
  value: number;
  min: number;
  max: number;
  step: number;
}

export interface TimeControlAttr {
  entityId: string;
  value: string;
}

export interface VacuumRoomSwitch {
  entityId: string;
  label: string;
  state: string;
  areaM2?: number;
  mode?: SelectControlAttr;
  strategy?: SelectControlAttr;
  waterLevel?: SelectControlAttr;
  repetitions?: SelectControlAttr;
}

export interface VacuumDockSettings {
  map?: SelectControlAttr;
  hotWaterMopping?: SwitchControlAttr;
  cleaningSolutionSwitch?: SwitchControlAttr;
  extendedRollerPrep?: SwitchControlAttr;
  hotWaterSelfCleaning?: SwitchControlAttr;
  selfCleaningFreq?: SelectControlAttr;
  rollerDryingDuration?: SelectControlAttr;
  voicePrompts?: SwitchControlAttr;
  volume?: NumberControlAttr;
  childLock?: SwitchControlAttr;
  doNotDisturb?: SwitchControlAttr;
  dndStart?: TimeControlAttr;
  dndEnd?: TimeControlAttr;
}

export interface VacuumDockButtons {
  start?: string;
  wholeHome?: string;
  emptyBin?: string;
  washMop?: string;
  dryMop?: string;
}

export interface VacuumConsumables {
  brushBar?: number;
  mopRoller?: number;
  sideBrushes?: number;
  robotFilter?: number;
  dockFilter?: number;
}

export interface AutoOffTimer {
  entityId: string;
  endTimeIso: string;
  hours: number;
  createdAt: string;
}

export interface EntityAttributes {
  // Light
  brightness?: number; // 0 - 100
  colorTempK?: number; // 2000 - 6500
  rgbColor?: [number, number, number];
  // Climate / Fan / Air purifier / Humidifier
  currentTemp?: number;
  targetTemp?: number;
  hvacMode?: string;
  fanSpeed?: number; // 0 - 100
  oscillating?: boolean;
  pm25?: number;
  filterLife?: number; // %
  speed?: string;
  speedOptions?: string[];
  speedEntityId?: string;
  powerEntityId?: string;
  powerState?: string;
  humidifierAction?: string;
  waterFullEventType?: string;
  waterFullLastTime?: string;
  // Vacuum (Dyson SpotScrub AI)
  charging?: boolean;
  fault?: boolean;
  dockState?: string;
  currentRoom?: string;
  schedules?: number;
  mopDryingSec?: number;
  cleaningSolution?: string;
  floorMapUrl?: string;
  vacuumMode?: string;
  vacuumModes?: string[];
  vacuumModeEntityId?: string;
  roomSwitches?: VacuumRoomSwitch[];
  dockButtons?: VacuumDockButtons;
  dockSettings?: VacuumDockSettings;
  consumables?: VacuumConsumables;
  // LG appliances
  currentStatus?: string;
  remainingTime?: string;
  cycles?: number;
  fridgeTempC?: number;
  freshAirFilter?: string;
  // Sensor
  deviceClass?: string;
  unit?: string;
  battery?: number; // %
  // Media player
  mediaTitle?: string;
  mediaArtist?: string;
  source?: string;
  volumeLevel?: number; // 0 - 100
  isMuted?: boolean;
  // Energy / misc
  powerW?: number;
  todayKwh?: number;
  streamUrl?: string;
  snapshotUrl?: string;
  note?: string;
}

export interface SmartEntity {
  entityId: string;
  friendlyName: string;
  brand: Brand;
  areaId: string;
  deviceType: DeviceType;
  state: string;
  attributes: EntityAttributes;
  supportedFeatures: SupportedFeatures;
  lastUpdated: string;
  availability: Availability;
}

export interface AreaModel {
  areaId: string;
  name: string;
  icon:
    | 'sofa'
    | 'utensils'
    | 'bed'
    | 'archive'
    | 'bed-double'
    | 'monitor'
    | 'route'
    | 'home'
    | 'wind'
    | 'book-open'
    | 'door-closed';
  description: string;
}

export interface SceneModel {
  id: string;
  entityId: string;
  name: string;
  description: string;
  icon: 'power' | 'home' | 'log-out' | 'moon' | 'film' | 'sun';
  accent: 'amber' | 'blue' | 'emerald' | 'violet' | 'rose';
  favorite?: boolean;
}

export type PresetSceneIcon =
  | 'home'
  | 'log-out'
  | 'sun'
  | 'moon'
  | 'monitor'
  | 'film'
  | 'droplets'
  | 'bot'
  | 'power';

export type PresetSceneAction =
  | { type: 'all_lights_off' }
  | { type: 'light'; entityId: string; state: 'on' | 'off'; brightness?: number }
  | {
      type: 'humidifier';
      entityId: string;
      state: 'on' | 'off';
      humidity?: number;
      mode?: string;
      autoOffHours?: number;
    }
  | {
      type: 'vacuum';
      entityId: string;
      command: 'whole_home' | 'rooms' | 'return_to_base' | 'pause' | 'stop';
      roomEntityIds?: string[];
    }
  | { type: 'ha_scene'; sceneEntityId: string };

export interface PresetScene {
  id: string;
  name: string;
  description: string;
  icon: PresetSceneIcon;
  accent: SceneModel['accent'];
  pinnedOnHome: boolean;
  actions: PresetSceneAction[];
}

export interface ScriptModel {
  id: string;
  entityId: string;
  name: string;
  description: string;
  lastTriggered: string | null;
  running: boolean;
}

export interface AutomationModel {
  id: string;
  entityId: string;
  name: string;
  description: string;
  enabled: boolean;
  lastTriggered: string;
  triggerSummary: string;
}

export interface NASDiskInfo {
  name: string;
  status: string;
  tempC: number;
}

export interface NASMetrics {
  areaId?: string;
  model: string;
  hostname: string;
  ip: string;
  dsmVersion: string;
  status: 'healthy' | 'warning' | 'offline';
  uptime: string;
  cpuPercent: number;
  memoryPercent: number;
  memoryUsedGb: number;
  memoryTotalGb: number;
  storageUsedTb: number;
  storageTotalTb: number;
  storagePercent?: number;
  diskTempC: number;
  systemTempC?: number;
  networkUpMbps: number;
  networkDownMbps: number;
  disks?: NASDiskInfo[];
  history: Array<{ time: string; cpu: number; ram: number }>;
}

export interface HASystemMetrics {
  version: string;
  status: 'RUNNING' | 'DEGRADED' | 'OFFLINE';
  timezone: string;
  locationName: string;
  areaCount: number;
  deviceCount: number;
  entityCount: number;
  automationCount: number;
  unavailableCount: number;
  unknownCount: number;
  mcpEnabled: boolean;
  note: string;
}

export interface EnergyPoint {
  hour: string;
  kwh: number;
  kw: number;
}

export interface WeatherInfo {
  location: string;
  condition: string;
  tempC: number;
  humidity: number;
  feelsLikeC: number;
  windMs: number;
  icon: 'cloud-sun' | 'sun' | 'cloud-rain' | 'moon';
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}
