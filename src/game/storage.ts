import { SaveData } from './types';

const STORAGE_KEY = 'snowbound_valley_save_v1';

let memoryFallback: string | null = null;

export function createDefaultSave(): SaveData {
  return {
    coins: 120,
    unlockedLevel: 1,
    records: {},
    upgrades: {
      blade: 1,
      engine: 1,
      tires: 1,
      boost: 1,
      headlights: 1,
    },
    ownedPaints: ['cinnabar'],
    equippedPaint: 'cinnabar',
    ownedHats: ['none'],
    equippedHat: 'none',
    audio: {
      muted: false,
      master: 0.72,
      sfx: 0.85,
      music: 0.55,
    },
    dayCycleEnabled: true,
  };
}

function canUseLocalStorage(): boolean {
  try {
    const testKey = '__sbv_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function loadSave(): SaveData {
  const defaults = createDefaultSave();
  let raw: string | null = null;

  if (canUseLocalStorage()) {
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      raw = memoryFallback;
    }
  } else {
    raw = memoryFallback;
  }

  if (!raw) return defaults;

  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : defaults.coins,
      unlockedLevel: typeof parsed.unlockedLevel === 'number' ? Math.max(1, Math.min(5, Math.floor(parsed.unlockedLevel))) : defaults.unlockedLevel,
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      upgrades: {
        blade: clampTier(parsed.upgrades?.blade),
        engine: clampTier(parsed.upgrades?.engine),
        tires: clampTier(parsed.upgrades?.tires),
        boost: clampTier(parsed.upgrades?.boost),
        headlights: clampTier(parsed.upgrades?.headlights),
      },
      ownedPaints: Array.isArray(parsed.ownedPaints) && parsed.ownedPaints.length > 0 ? Array.from(new Set(['cinnabar', ...parsed.ownedPaints])) : defaults.ownedPaints,
      equippedPaint: typeof parsed.equippedPaint === 'string' ? parsed.equippedPaint : defaults.equippedPaint,
      ownedHats: Array.isArray(parsed.ownedHats) && parsed.ownedHats.length > 0 ? Array.from(new Set(['none', ...parsed.ownedHats])) : defaults.ownedHats,
      equippedHat: (parsed.equippedHat as SaveData['equippedHat']) || defaults.equippedHat,
      audio: {
        muted: Boolean(parsed.audio?.muted),
        master: clampUnit(parsed.audio?.master, defaults.audio.master),
        sfx: clampUnit(parsed.audio?.sfx, defaults.audio.sfx),
        music: clampUnit(parsed.audio?.music, defaults.audio.music),
      },
      dayCycleEnabled: typeof parsed.dayCycleEnabled === 'boolean' ? parsed.dayCycleEnabled : true,
    };
  } catch {
    return defaults;
  }
}

export function writeSave(data: SaveData): void {
  const serialized = JSON.stringify(data);
  memoryFallback = serialized;
  if (canUseLocalStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // Fallback already updated in memory
    }
  }
}

function clampTier(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 1;
  return Math.max(1, Math.min(4, Math.floor(v)));
}

function clampUnit(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(1, v));
}
