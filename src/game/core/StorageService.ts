import type { PersistedSettings, PlayerProgress } from '../types';
import { detectInitialGraphicsPreset } from './GameConfig';

const DB_NAME = 'dead_city_last_survivor';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const KEY_SETTINGS = 'settings_v1';
const KEY_PROGRESS = 'progress_v1';
const KEY_SAVED_AT = 'meta_saved_at_v1';

export interface SaveStatus {
  available: boolean;
  lastSavedAt: number | null;
  approxBytes: number;
}

export const DEFAULT_SETTINGS: PersistedSettings = {
  audio: {
    muted: false,
    masterVolume: 0.75,
    effectsVolume: 0.85,
    ambienceVolume: 0.5,
    musicVolume: 0.45,
  },
  graphicsPreset: detectInitialGraphicsPreset(),
  aimMode: 'auto',
  autoFire: true,
  targetFps: 60,
};

export const DEFAULT_PROGRESS: PlayerProgress = {
  bankCash: 100,
  bankScrap: 4,
  bestWave: 1,
  bestKills: 0,
  totalKills: 0,
  totalRuns: 0,
  unlockedCharacterIds: ['char_viktor'],
  selectedCharacterId: 'char_viktor',
  unlockedDistrictIds: ['district_01_streets'],
  selectedDistrictId: 'district_01_streets',
  weaponMods: {},
  baseLevels: {},
};

export function cloneDefaultSettings(): PersistedSettings {
  return {
    ...DEFAULT_SETTINGS,
    audio: { ...DEFAULT_SETTINGS.audio },
  };
}

export function cloneDefaultProgress(): PlayerProgress {
  return {
    ...DEFAULT_PROGRESS,
    unlockedCharacterIds: [...DEFAULT_PROGRESS.unlockedCharacterIds],
    unlockedDistrictIds: [...DEFAULT_PROGRESS.unlockedDistrictIds],
    weaponMods: {},
    baseLevels: {},
  };
}

/**
 * IndexedDB storage service persisting audio/graphics settings and
 * permanent player progression (banked resources, records, characters, weapon mods).
 */
class StorageServiceImpl {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.dbPromise;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const db = await this.open();
      return await new Promise<T | null>((resolve, reject) => {
        const tx = db.transaction(STORE_KV, 'readonly');
        const store = tx.objectStore(STORE_KV);
        const req = store.get(key);
        req.onsuccess = () => resolve((req.result as T) ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    try {
      const db = await this.open();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_KV, 'readwrite');
        const store = tx.objectStore(STORE_KV);
        const req = store.put(value, key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Silently ignore quota or restricted browsing context errors
    }
  }

  async loadSettings(): Promise<PersistedSettings> {
    const saved = await this.get<Partial<PersistedSettings>>(KEY_SETTINGS);
    if (!saved) return cloneDefaultSettings();
    return {
      audio: { ...DEFAULT_SETTINGS.audio, ...(saved.audio ?? {}) },
      graphicsPreset: saved.graphicsPreset ?? DEFAULT_SETTINGS.graphicsPreset,
      aimMode: saved.aimMode ?? DEFAULT_SETTINGS.aimMode,
      autoFire: saved.autoFire ?? DEFAULT_SETTINGS.autoFire,
      targetFps: saved.targetFps ?? DEFAULT_SETTINGS.targetFps,
    };
  }

  async saveSettings(settings: PersistedSettings): Promise<void> {
    await this.set(KEY_SETTINGS, settings);
    await this.set(KEY_SAVED_AT, Date.now());
  }

  async loadProgress(): Promise<PlayerProgress> {
    const saved = await this.get<Partial<PlayerProgress>>(KEY_PROGRESS);
    if (!saved) return cloneDefaultProgress();
    return {
      bankCash: saved.bankCash ?? DEFAULT_PROGRESS.bankCash,
      bankScrap: saved.bankScrap ?? DEFAULT_PROGRESS.bankScrap,
      bestWave: saved.bestWave ?? DEFAULT_PROGRESS.bestWave,
      bestKills: saved.bestKills ?? DEFAULT_PROGRESS.bestKills,
      totalKills: saved.totalKills ?? DEFAULT_PROGRESS.totalKills,
      totalRuns: saved.totalRuns ?? DEFAULT_PROGRESS.totalRuns,
      unlockedCharacterIds:
        Array.isArray(saved.unlockedCharacterIds) && saved.unlockedCharacterIds.length > 0
          ? saved.unlockedCharacterIds
          : [...DEFAULT_PROGRESS.unlockedCharacterIds],
      selectedCharacterId: saved.selectedCharacterId ?? DEFAULT_PROGRESS.selectedCharacterId,
      unlockedDistrictIds:
        Array.isArray(saved.unlockedDistrictIds) && saved.unlockedDistrictIds.length > 0
          ? saved.unlockedDistrictIds
          : [...DEFAULT_PROGRESS.unlockedDistrictIds],
      selectedDistrictId: saved.selectedDistrictId ?? DEFAULT_PROGRESS.selectedDistrictId,
      weaponMods: saved.weaponMods ?? {},
      baseLevels: saved.baseLevels ?? {},
    };
  }

  async saveProgress(progress: PlayerProgress): Promise<void> {
    await this.set(KEY_PROGRESS, progress);
    await this.set(KEY_SAVED_AT, Date.now());
  }

  async resetSettings(): Promise<PersistedSettings> {
    const fresh = cloneDefaultSettings();
    await this.saveSettings(fresh);
    return fresh;
  }

  async resetProgress(): Promise<PlayerProgress> {
    const fresh = cloneDefaultProgress();
    await this.saveProgress(fresh);
    return fresh;
  }

  async getSaveStatus(): Promise<SaveStatus> {
    if (typeof indexedDB === 'undefined') {
      return { available: false, lastSavedAt: null, approxBytes: 0 };
    }
    try {
      const [settings, progress, lastSavedAt] = await Promise.all([
        this.get<PersistedSettings>(KEY_SETTINGS),
        this.get<PlayerProgress>(KEY_PROGRESS),
        this.get<number>(KEY_SAVED_AT),
      ]);
      const payload = JSON.stringify({ settings, progress });
      const approxBytes = new TextEncoder().encode(payload).length;
      return {
        available: true,
        lastSavedAt: typeof lastSavedAt === 'number' ? lastSavedAt : null,
        approxBytes,
      };
    } catch {
      return { available: false, lastSavedAt: null, approxBytes: 0 };
    }
  }
}

export const StorageService = new StorageServiceImpl();
