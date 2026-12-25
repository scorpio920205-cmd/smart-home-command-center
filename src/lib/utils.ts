import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function rgbToCss(rgb?: [number, number, number], alpha = 1): string {
  if (!rgb) return `rgba(245, 158, 11, ${alpha})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return '剛剛';
  if (diffMin < 60) return `${diffMin} 分鐘前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} 小時前`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay} 天前`;
}

export function getAreaName(areaId: string, areas: Array<{ areaId: string; name: string }>): string {
  return areas.find((a) => a.areaId === areaId)?.name ?? '未分類';
}

export function formatClockDate(date: Date): { time: string; dateStr: string; greeting: string } {
  const hours = date.getHours();
  const greeting =
    hours < 6 ? '夜深了' : hours < 12 ? '早安' : hours < 18 ? '午安' : '晚安';
  const time = date.toLocaleTimeString('zh-TW', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const dateStr = date.toLocaleDateString('zh-TW', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
  return { time, dateStr, greeting };
}

export const HVAC_MODE_LABELS: Record<string, string> = {
  off: '關閉',
  cool: '冷氣',
  heat: '暖氣',
  dry: '除濕',
  fan_only: '送風',
  auto: '自動',
  // LG ThinQ dehumidifier modes
  quiet_humidity: '靜音除濕',
  clothes_dry: '乾衣',
  intensive_dry: '強力除濕',
  rapid_humidity: '快速除濕',
  air_clean: '空氣淨化',
  smart_humidity: '智慧除濕',
};

export const LG_STATUS_LABELS: Record<string, string> = {
  power_off: '電源關閉',
  initial: '待機中',
  running: '運轉中',
  pause: '已暫停',
  end: '已完成',
  error: '異常',
  drying: '烘乾中',
  washing: '洗衣中',
  rinsing: '洗清中',
  spinning: '脫水中',
};

export const VACUUM_STATE_LABELS: Record<string, string> = {
  docked: '充電座待機',
  cleaning: '清掃中',
  returning: '返回充電中',
  paused: '已暫停',
  idle: '待機中',
  error: '異常',
};

export const VACUUM_MODE_LABELS: Record<string, string> = {
  'Room settings': '依房間設定',
  Vacuum: '純吸塵',
  'Vacuum and Mop': '邊吸邊拖',
  Mop: '純拖地',
  'Vacuum then Mop': '先吸後拖',
};

export const DYSON_STRATEGY_LABELS: Record<string, string> = {
  Auto: '自動',
  Boost: '強力',
  Quiet: '靜音',
  Quick: '快速',
};

export const DYSON_WATER_LABELS: Record<string, string> = {
  'Very Low': '極低',
  Low: '低',
  Medium: '中',
  High: '高',
};

export const DYSON_PASS_LABELS: Record<string, string> = {
  'One Pass': '單次',
  'Two Passes': '兩次',
};

export const DYSON_SELF_CLEAN_LABELS: Record<string, string> = {
  'After each room': '每間清掃後',
  'Every 15 minutes': '每 15 分鐘',
  'Every 30 minutes': '每 30 分鐘',
  'Only as needed': '視需要',
};

export const DYSON_DRYING_LABELS: Record<string, string> = {
  '3 hours': '3 小時',
  '4 hours': '4 小時',
  '5 hours': '5 小時',
};

export const WEATHER_CONDITION_LABELS: Record<string, string> = {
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

export function translateWeatherCondition(condition: string): string {
  const raw = String(condition || '').trim();
  const key = raw.toLowerCase();
  return WEATHER_CONDITION_LABELS[key] ?? raw;
}

export function formatCountdown(endTimeIso: string, nowMs: number = Date.now()): string {
  const remainMs = new Date(endTimeIso).getTime() - nowMs;
  if (!Number.isFinite(remainMs) || remainMs <= 0) return '即將關閉';
  const totalSec = Math.ceil(remainMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${hours} 小時 ${mins} 分`;
  }
  if (mins > 0) {
    return `${mins} 分 ${secs.toString().padStart(2, '0')} 秒`;
  }
  return `${secs} 秒`;
}
