import { useCallback, useEffect, useRef, useState } from 'react';
import { ArsenalSheet } from './components/ArsenalSheet';
import { HudOverlay } from './components/HudOverlay';
import { InventorySheet } from './components/InventorySheet';
import { LevelUpModal } from './components/LevelUpModal';
import { MetaHubModal, type MetaHubTab } from './components/MetaHubModal';
import { RotateDeviceOverlay } from './components/RotateDeviceOverlay';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { audioEngine } from './game/core/AudioEngine';
import { EventBus } from './game/core/EventBus';
import { COMBAT_CONFIG, SURVIVOR_CONFIG, WORLD_CONFIG } from './game/core/GameConfig';
import { DEFAULT_PROGRESS, DEFAULT_SETTINGS, StorageService } from './game/core/StorageService';
import {
  BASE_FACILITIES,
  getBaseFacilityCost,
  getBaseFacilityLevel,
  MAX_BASE_FACILITY_LEVEL,
} from './game/data/BaseCatalog';
import { getCharacterById } from './game/data/CharacterCatalog';
import { getSectorMeta } from './game/maps/SectorCatalog';
import {
  createEmptyWeaponMods,
  getWeaponModCost,
  MAX_WEAPON_MOD_LEVEL,
  WEAPON_MOD_META,
} from './game/data/WeaponModCatalog';
import { GameEngine } from './game/GameEngine';
import type {
  AimMode,
  AudioSettings,
  BaseFacilityId,
  GamePhase,
  GraphicsPreset,
  MinimapData,
  PersistedSettings,
  PlayerProgress,
  RunEndReport,
  SupplyPurchaseKind,
  SurvivorSnapshot,
  UpgradeOffer,
  WeaponModKey,
} from './game/types';

const INITIAL_SURVIVOR: SurvivorSnapshot = {
  x: 1200,
  y: 900,
  angle: -Math.PI / 4,
  hp: SURVIVOR_CONFIG.MAX_HP,
  maxHp: SURVIVOR_CONFIG.MAX_HP,
  armor: SURVIVOR_CONFIG.MAX_ARMOR,
  maxArmor: SURVIVOR_CONFIG.MAX_ARMOR,
  stamina: SURVIVOR_CONFIG.MAX_STAMINA,
  maxStamina: SURVIVOR_CONFIG.MAX_STAMINA,
  isMoving: false,
  isSprinting: false,
  speed: 0,
  zoneName: WORLD_CONFIG.DISTRICT_NAME,
  weapon: {
    id: 'pistol_pm9',
    name: 'ПМ-9',
    category: 'pistol',
    rarity: 'common',
    ammo: COMBAT_CONFIG.PISTOL_MAG_SIZE,
    magSize: COMBAT_CONFIG.PISTOL_MAG_SIZE,
    reserve: COMBAT_CONFIG.PISTOL_RESERVE_START,
    isReloading: false,
    reloadProgress: 0,
    grenades: 4,
    mines: 3,
  },
  aimMode: 'auto',
  autoFire: true,
  hasLockedTarget: false,
  shotsFired: 0,
  targetsHit: 0,
  kills: 0,
  aliveZombies: 0,
  wave: 1,
  timeSurvived: 0,
  damageFlash: 0,
  level: 1,
  xp: 0,
  xpToNext: 70,
  pendingLevelUps: 0,
  upgradesCount: 0,
  money: 60,
  medkits: 2,
  scrap: 0,
  openedContainers: 0,
  totalContainers: 14,
  nearbyContainerLabel: null,
};

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const settingsRef = useRef<PersistedSettings>(DEFAULT_SETTINGS);
  const progressRef = useRef<PlayerProgress>(DEFAULT_PROGRESS);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [minimapData, setMinimapData] = useState<MinimapData | null>(null);
  const [survivor, setSurvivor] = useState<SurvivorSnapshot>(INITIAL_SURVIVOR);
  const [zoneName, setZoneName] = useState<string>('Центральный перекрёсток');
  const [audio, setAudio] = useState<AudioSettings>(() => audioEngine.getSettings());
  const [settings, setSettings] = useState<PersistedSettings>(DEFAULT_SETTINGS);
  const [progress, setProgress] = useState<PlayerProgress>(DEFAULT_PROGRESS);
  const [arsenalOpen, setArsenalOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [metaHubOpen, setMetaHubOpen] = useState(false);
  const [metaHubTab, setMetaHubTab] = useState<MetaHubTab>('characters');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rendererName, setRendererName] = useState<'WebGL' | 'Canvas'>('WebGL');
  const [lastRunReport, setLastRunReport] = useState<RunEndReport | null>(null);
  const [levelUpState, setLevelUpState] = useState<{ level: number; offers: UpgradeOffer[] } | null>(
    null
  );
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 768;
      setIsPortraitMobile(portrait);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const engine = new GameEngine();
    engineRef.current = engine;

    const unsubReady = EventBus.on('engine:ready', (data) => {
      if (active) {
        setMinimapData(data);
        setRendererName(engine.getRendererName());
        engine.applyGraphicsPreset(settingsRef.current.graphicsPreset);
        engine.setTargetFps(settingsRef.current.targetFps);
        engine.setAimMode(settingsRef.current.aimMode);
        engine.setAutoFire(settingsRef.current.autoFire);
        engine.setWeaponMods(progressRef.current.weaponMods);
        engine.applyCharacter(progressRef.current.selectedCharacterId, true);
        engine.applyBaseBonuses(progressRef.current.baseLevels);
        if (progressRef.current.selectedDistrictId) {
          engine.loadDistrict(progressRef.current.selectedDistrictId);
        }
      }
    });
    const unsubSurvivor = EventBus.on('survivor:update', (snap) => {
      if (active) setSurvivor({ ...snap, weapon: { ...snap.weapon } });
    });
    const unsubZone = EventBus.on('scene:zone', (name) => {
      if (active) setZoneName(name);
    });
    const unsubAudio = EventBus.on('audio:change', (nextAudio) => {
      if (active) setAudio(nextAudio);
    });
    const unsubPhase = EventBus.on('game:phase', (nextPhase) => {
      if (active) setPhase(nextPhase);
    });
    const unsubLevelUp = EventBus.on('levelup:offers', (payload) => {
      if (active) setLevelUpState(payload);
    });
    const unsubRunEnded = EventBus.on('run:ended', (report) => {
      if (!active) return;
      setLastRunReport(report);
      const prev = progressRef.current;
      const next: PlayerProgress = {
        ...prev,
        bankCash: prev.bankCash + report.earnedCash + report.bonusCash,
        bankScrap: prev.bankScrap + report.earnedScrap + report.bonusScrap,
        bestWave: Math.max(prev.bestWave, report.wave),
        bestKills: Math.max(prev.bestKills, report.kills),
        totalKills: prev.totalKills + report.kills,
        totalRuns: prev.totalRuns + 1,
      };
      progressRef.current = next;
      setProgress(next);
      void StorageService.saveProgress(next);
    });

    void Promise.all([StorageService.loadSettings(), StorageService.loadProgress()]).then(
      ([loadedSettings, loadedProgress]) => {
        if (!active) return;
        settingsRef.current = loadedSettings;
        setSettings(loadedSettings);
        progressRef.current = loadedProgress;
        setProgress(loadedProgress);
        audioEngine.applySettings(loadedSettings.audio);
        if (containerRef.current) {
          engine.mount(
            containerRef.current,
            loadedSettings.graphicsPreset,
            loadedSettings.targetFps
          );
        }
      }
    );

    return () => {
      active = false;
      unsubReady();
      unsubSurvivor();
      unsubZone();
      unsubAudio();
      unsubPhase();
      unsubLevelUp();
      unsubRunEnded();
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, []);

  const handleTogglePause = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    setPhase((prev) => {
      const next: GamePhase = prev === 'paused' ? 'playing' : 'paused';
      engineRef.current?.setPhase(next);
      return next;
    });
  }, []);

  const commitSettings = useCallback((next: PersistedSettings) => {
    settingsRef.current = next;
    setSettings(next);
    void StorageService.saveSettings(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    audioEngine.unlock();
    const muted = audioEngine.toggleMute();
    if (!muted) audioEngine.playUiTap();
    commitSettings({
      ...settingsRef.current,
      audio: audioEngine.getSettings(),
    });
  }, [commitSettings]);

  const handleUpdateAudio = useCallback(
    (patch: Partial<AudioSettings>) => {
      audioEngine.applySettings(patch);
      commitSettings({
        ...settingsRef.current,
        audio: audioEngine.getSettings(),
      });
    },
    [commitSettings]
  );

  const handleSetGraphicsPreset = useCallback(
    (preset: GraphicsPreset) => {
      engineRef.current?.applyGraphicsPreset(preset);
      commitSettings({ ...settingsRef.current, graphicsPreset: preset });
    },
    [commitSettings]
  );

  const handleSetTargetFps = useCallback(
    (fps: 30 | 45 | 60) => {
      engineRef.current?.setTargetFps(fps);
      commitSettings({ ...settingsRef.current, targetFps: fps });
    },
    [commitSettings]
  );

  const handleSetAimMode = useCallback(
    (mode: AimMode) => {
      engineRef.current?.setAimMode(mode);
      commitSettings({ ...settingsRef.current, aimMode: mode });
    },
    [commitSettings]
  );

  const handleSetAutoFire = useCallback(
    (enabled: boolean) => {
      engineRef.current?.setAutoFire(enabled);
      commitSettings({ ...settingsRef.current, autoFire: enabled });
    },
    [commitSettings]
  );

  const handleToggleAimMode = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    handleSetAimMode(settingsRef.current.aimMode === 'auto' ? 'manual' : 'auto');
  }, [handleSetAimMode]);

  const handleToggleAutoFire = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    handleSetAutoFire(!settingsRef.current.autoFire);
  }, [handleSetAutoFire]);

  const handleOpenArsenal = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    setInventoryOpen(false);
    setArsenalOpen(true);
    engineRef.current?.setPhase('paused');
    setPhase((prev) => (prev === 'playing' ? 'paused' : prev));
  }, []);

  const handleCloseArsenal = useCallback(() => {
    setArsenalOpen(false);
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, []);

  const handleOpenInventory = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    setArsenalOpen(false);
    setInventoryOpen(true);
    engineRef.current?.setPhase('paused');
    setPhase((prev) => (prev === 'playing' ? 'paused' : prev));
  }, []);

  const handleCloseInventory = useCallback(() => {
    setInventoryOpen(false);
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, []);

  const handleUseMedkit = useCallback(() => {
    engineRef.current?.useMedkit();
  }, []);

  const handleBuySupply = useCallback((kind: SupplyPurchaseKind) => {
    engineRef.current?.buySupply(kind);
  }, []);

  const handleEquipWeapon = useCallback((id: string) => {
    engineRef.current?.equipWeapon(id);
    setArsenalOpen(false);
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, []);

  const handleSelectUpgrade = useCallback((id: string) => {
    setLevelUpState(null);
    engineRef.current?.selectUpgrade(id);
  }, []);

  const handleOpenMetaHub = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    setArsenalOpen(false);
    setInventoryOpen(false);
    setMetaHubTab('characters');
    setMetaHubOpen(true);
  }, []);

  const handleOpenBase = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    setArsenalOpen(false);
    setInventoryOpen(false);
    setMetaHubTab('base');
    setMetaHubOpen(true);
  }, []);

  const handleCloseMetaHub = useCallback(() => {
    setMetaHubOpen(false);
  }, []);

  const handleOpenSettings = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    setArsenalOpen(false);
    setInventoryOpen(false);
    setMetaHubOpen(false);
    setSettingsOpen(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const handleForceSave = useCallback(async () => {
    await Promise.all([
      StorageService.saveSettings(settingsRef.current),
      StorageService.saveProgress(progressRef.current),
    ]);
  }, []);

  const handleResetSettings = useCallback(() => {
    void StorageService.resetSettings().then((fresh) => {
      settingsRef.current = fresh;
      setSettings(fresh);
      audioEngine.applySettings(fresh.audio);
      engineRef.current?.applyGraphicsPreset(fresh.graphicsPreset);
      engineRef.current?.setTargetFps(fresh.targetFps);
      engineRef.current?.setAimMode(fresh.aimMode);
      engineRef.current?.setAutoFire(fresh.autoFire);
    });
  }, []);

  const handleResetProgress = useCallback(() => {
    void StorageService.resetProgress().then((fresh) => {
      progressRef.current = fresh;
      setProgress(fresh);
      setPhase('title');
      engineRef.current?.setWeaponMods(fresh.weaponMods);
      engineRef.current?.applyCharacter(fresh.selectedCharacterId, true);
      engineRef.current?.applyBaseBonuses(fresh.baseLevels);
      engineRef.current?.loadDistrict(fresh.selectedDistrictId);
    });
  }, []);

  const handleReturnToTitle = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    setArsenalOpen(false);
    setInventoryOpen(false);
    setMetaHubOpen(false);
    setSettingsOpen(false);
    setLevelUpState(null);
    setLastRunReport(null);
    engineRef.current?.applyCharacter(progressRef.current.selectedCharacterId, true);
    engineRef.current?.applyBaseBonuses(progressRef.current.baseLevels);
    engineRef.current?.restartRun();
    engineRef.current?.setPhase('title');
    setPhase('title');
  }, []);

  const commitProgress = useCallback((next: PlayerProgress) => {
    progressRef.current = next;
    setProgress(next);
    void StorageService.saveProgress(next);
  }, []);

  const handleUnlockCharacter = useCallback(
    (charId: string) => {
      const prev = progressRef.current;
      if (prev.unlockedCharacterIds.includes(charId)) return;
      const char = getCharacterById(charId);
      if (prev.bankCash < char.unlockCost) return;
      const next: PlayerProgress = {
        ...prev,
        bankCash: prev.bankCash - char.unlockCost,
        unlockedCharacterIds: [...prev.unlockedCharacterIds, char.id],
        selectedCharacterId: char.id,
      };
      commitProgress(next);
      engineRef.current?.applyCharacter(char.id, true);
    },
    [commitProgress]
  );

  const handleSelectCharacter = useCallback(
    (charId: string) => {
      const prev = progressRef.current;
      if (!prev.unlockedCharacterIds.includes(charId)) return;
      const next: PlayerProgress = { ...prev, selectedCharacterId: charId };
      commitProgress(next);
      engineRef.current?.applyCharacter(charId, true);
    },
    [commitProgress]
  );

  const handleSelectDistrict = useCallback(
    (districtId: string) => {
      audioEngine.unlock();
      audioEngine.playUiTap();
      const prev = progressRef.current;
      if (prev.unlockedDistrictIds.includes(districtId)) {
        const next: PlayerProgress = { ...prev, selectedDistrictId: districtId };
        commitProgress(next);
        engineRef.current?.loadDistrict(districtId);
        return;
      }
      const meta = getSectorMeta(districtId);
      if (prev.bankCash < meta.unlockCost) return;
      audioEngine.playQuestComplete();
      const next: PlayerProgress = {
        ...prev,
        bankCash: prev.bankCash - meta.unlockCost,
        unlockedDistrictIds: [...prev.unlockedDistrictIds, districtId],
        selectedDistrictId: districtId,
      };
      commitProgress(next);
      engineRef.current?.loadDistrict(districtId);
    },
    [commitProgress]
  );

  const handleUpgradeWeaponMod = useCallback(
    (weaponId: string, modKey: WeaponModKey) => {
      const prev = progressRef.current;
      const meta = WEAPON_MOD_META.find((m) => m.key === modKey);
      if (!meta) return;
      const curMods = prev.weaponMods[weaponId] ?? createEmptyWeaponMods();
      const lv = curMods[modKey];
      if (lv >= MAX_WEAPON_MOD_LEVEL) return;
      const cost = getWeaponModCost(meta, lv);
      if (prev.bankCash < cost.cash || prev.bankScrap < cost.scrap) return;
      const updatedWeaponMods = {
        ...prev.weaponMods,
        [weaponId]: { ...curMods, [modKey]: lv + 1 },
      };
      const next: PlayerProgress = {
        ...prev,
        bankCash: prev.bankCash - cost.cash,
        bankScrap: prev.bankScrap - cost.scrap,
        weaponMods: updatedWeaponMods,
      };
      commitProgress(next);
      engineRef.current?.setWeaponMods(updatedWeaponMods);
    },
    [commitProgress]
  );

  const handleUpgradeBaseFacility = useCallback(
    (facilityId: BaseFacilityId) => {
      const prev = progressRef.current;
      const def = BASE_FACILITIES.find((f) => f.id === facilityId);
      if (!def) return;
      const lv = getBaseFacilityLevel(prev.baseLevels, facilityId);
      if (lv >= MAX_BASE_FACILITY_LEVEL) return;
      const cost = getBaseFacilityCost(def, lv);
      if (prev.bankCash < cost.cash || prev.bankScrap < cost.scrap) return;
      const nextBaseLevels = { ...prev.baseLevels, [facilityId]: lv + 1 };
      const next: PlayerProgress = {
        ...prev,
        bankCash: prev.bankCash - cost.cash,
        bankScrap: prev.bankScrap - cost.scrap,
        baseLevels: nextBaseLevels,
      };
      commitProgress(next);
      engineRef.current?.applyBaseBonuses(nextBaseLevels);
    },
    [commitProgress]
  );

  const handleRestart = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    setArsenalOpen(false);
    setInventoryOpen(false);
    setMetaHubOpen(false);
    setLastRunReport(null);
    setLevelUpState(null);
    setPhase('playing');
    engineRef.current?.applyCharacter(progressRef.current.selectedCharacterId, true);
    engineRef.current?.applyBaseBonuses(progressRef.current.baseLevels);
    engineRef.current?.restartRun();
  }, []);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0d0f12] select-none">
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Игровой мир DEAD CITY: LAST SURVIVOR"
      />

      {phase === 'title' && (
        <TitleScreen
          audio={audio}
          progress={progress}
          onStart={handleStart}
          onSelectDistrict={handleSelectDistrict}
          onOpenMetaHub={handleOpenMetaHub}
          onOpenBase={handleOpenBase}
          onOpenSettings={handleOpenSettings}
          onToggleMute={handleToggleMute}
        />
      )}

      {phase !== 'title' && (
        <>
          <HudOverlay
            survivor={survivor}
            minimapData={minimapData}
            zoneName={zoneName}
            audio={audio}
            isPaused={
              phase === 'paused' &&
              !arsenalOpen &&
              !inventoryOpen &&
              !levelUpState &&
              !metaHubOpen &&
              !settingsOpen
            }
            isGameOver={phase === 'gameover'}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
            onToggleAimMode={handleToggleAimMode}
            onToggleAutoFire={handleToggleAutoFire}
            onOpenArsenal={handleOpenArsenal}
            onOpenInventory={handleOpenInventory}
            onOpenMetaHub={handleOpenMetaHub}
            onOpenSettings={handleOpenSettings}
            onReturnToTitle={handleReturnToTitle}
            lastRunReport={lastRunReport}
            onRestart={handleRestart}
          />
          {phase === 'playing' &&
            !arsenalOpen &&
            !inventoryOpen &&
            !levelUpState &&
            !metaHubOpen &&
            !settingsOpen && (
            <TouchControls
              stamina={survivor.stamina}
              maxStamina={survivor.maxStamina}
              isSprinting={survivor.isSprinting}
              weapon={survivor.weapon}
              aimMode={survivor.aimMode}
              hasLockedTarget={survivor.hasLockedTarget}
              medkits={survivor.medkits}
              hp={survivor.hp}
              maxHp={survivor.maxHp}
            />
          )}
          <InventorySheet
            visible={inventoryOpen && phase !== 'gameover' && !levelUpState && !metaHubOpen}
            survivor={survivor}
            onUseMedkit={handleUseMedkit}
            onBuySupply={handleBuySupply}
            onOpenArsenal={handleOpenArsenal}
            onClose={handleCloseInventory}
          />
          <ArsenalSheet
            visible={arsenalOpen && phase !== 'gameover' && !levelUpState && !metaHubOpen}
            activeWeaponId={survivor.weapon.id}
            onEquipWeapon={handleEquipWeapon}
            onClose={handleCloseArsenal}
          />
          {levelUpState && phase !== 'gameover' && (
            <LevelUpModal
              level={levelUpState.level}
              offers={levelUpState.offers}
              onSelect={handleSelectUpgrade}
            />
          )}
        </>
      )}

      <MetaHubModal
        visible={metaHubOpen}
        initialTab={metaHubTab}
        progress={progress}
        onUnlockCharacter={handleUnlockCharacter}
        onSelectCharacter={handleSelectCharacter}
        onUpgradeWeaponMod={handleUpgradeWeaponMod}
        onUpgradeBaseFacility={handleUpgradeBaseFacility}
        onClose={handleCloseMetaHub}
      />

      <SettingsModal
        visible={settingsOpen}
        settings={settings}
        progress={progress}
        rendererName={rendererName}
        onUpdateAudio={handleUpdateAudio}
        onSetGraphicsPreset={handleSetGraphicsPreset}
        onSetTargetFps={handleSetTargetFps}
        onSetAimMode={handleSetAimMode}
        onSetAutoFire={handleSetAutoFire}
        onResetSettings={handleResetSettings}
        onResetProgress={handleResetProgress}
        onForceSave={handleForceSave}
        onClose={handleCloseSettings}
      />

      <RotateDeviceOverlay visible={isPortraitMobile} />
    </main>
  );
}
