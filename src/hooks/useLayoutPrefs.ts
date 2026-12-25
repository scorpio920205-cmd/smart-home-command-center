import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'smart-home-layout-v1';

export type HomeSectionId = 'scenes' | 'lights' | 'appliances' | 'energy';

export const DEFAULT_HOME_SECTION_ORDER: HomeSectionId[] = [
  'scenes',
  'lights',
  'appliances',
  'energy',
];

export const HOME_SECTION_LABELS: Record<HomeSectionId, string> = {
  scenes: '常用情境模式',
  lights: '常用燈光控制',
  appliances: '重要設備狀態',
  energy: '今日能源使用量',
};

export interface LayoutPrefs {
  roomOrder: string[];
  hiddenRooms: string[];
  roomCardOrder: Record<string, string[]>;
  homeSectionOrder: HomeSectionId[];
}

const DEFAULT_PREFS: LayoutPrefs = {
  roomOrder: [],
  hiddenRooms: [],
  roomCardOrder: {},
  homeSectionOrder: DEFAULT_HOME_SECTION_ORDER,
};

function loadPrefs(): LayoutPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<LayoutPrefs>;
    return {
      roomOrder: Array.isArray(parsed.roomOrder) ? parsed.roomOrder : [],
      hiddenRooms: Array.isArray(parsed.hiddenRooms) ? parsed.hiddenRooms : [],
      roomCardOrder:
        parsed.roomCardOrder && typeof parsed.roomCardOrder === 'object'
          ? parsed.roomCardOrder
          : {},
      homeSectionOrder:
        Array.isArray(parsed.homeSectionOrder) && parsed.homeSectionOrder.length > 0
          ? parsed.homeSectionOrder.filter((id): id is HomeSectionId =>
              DEFAULT_HOME_SECTION_ORDER.includes(id as HomeSectionId)
            )
          : DEFAULT_HOME_SECTION_ORDER,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function sortByOrder<T>(items: T[], getId: (item: T) => string, order: string[]): T[] {
  if (order.length === 0) return items;
  const indexMap = new Map(order.map((id, idx) => [id, idx]));
  return [...items].sort((a, b) => {
    const idxA = indexMap.get(getId(a));
    const idxB = indexMap.get(getId(b));
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;
    return 0;
  });
}

export function moveItem(list: string[], id: string, direction: 'up' | 'down'): string[] {
  const idx = list.indexOf(id);
  if (idx === -1) return list;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= list.length) return list;
  const next = [...list];
  [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
  return next;
}

export function useLayoutPrefs() {
  const [prefs, setPrefs] = useState<LayoutPrefs>(() => loadPrefs());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {}
  }, [prefs]);

  const moveRoom = useCallback((areaId: string, currentOrderedIds: string[], dir: 'up' | 'down') => {
    setPrefs((prev) => ({
      ...prev,
      roomOrder: moveItem(currentOrderedIds, areaId, dir),
    }));
  }, []);

  const toggleRoomVisibility = useCallback((areaId: string) => {
    setPrefs((prev) => {
      const exists = prev.hiddenRooms.includes(areaId);
      return {
        ...prev,
        hiddenRooms: exists
          ? prev.hiddenRooms.filter((id) => id !== areaId)
          : [...prev.hiddenRooms, areaId],
      };
    });
  }, []);

  const moveRoomCard = useCallback(
    (areaId: string, cardId: string, currentOrderedIds: string[], dir: 'up' | 'down') => {
      setPrefs((prev) => ({
        ...prev,
        roomCardOrder: {
          ...prev.roomCardOrder,
          [areaId]: moveItem(currentOrderedIds, cardId, dir),
        },
      }));
    },
    []
  );

  const moveHomeSection = useCallback(
    (sectionId: HomeSectionId, currentOrderedIds: HomeSectionId[], dir: 'up' | 'down') => {
      const next = moveItem(currentOrderedIds, sectionId, dir) as HomeSectionId[];
      setPrefs((prev) => ({
        ...prev,
        homeSectionOrder: next,
      }));
    },
    []
  );

  const resetLayout = useCallback(() => {
    setPrefs(DEFAULT_PREFS);
  }, []);

  return {
    prefs,
    moveRoom,
    toggleRoomVisibility,
    moveRoomCard,
    moveHomeSection,
    resetLayout,
  };
}
