import Phaser from 'phaser';
import { audioEngine } from '../core/AudioEngine';
import { EventBus } from '../core/EventBus';
import {
  CAMERA_CONFIG,
  DEPTH_LAYERS,
  GRAPHICS_PROFILES,
  WORLD_CONFIG,
} from '../core/GameConfig';
import { computeBaseBonuses } from '../data/BaseCatalog';
import { getCharacterById } from '../data/CharacterCatalog';
import { ZOMBIE_XP_REWARDS } from '../data/UpgradeCatalog';
import { Survivor } from '../entities/Survivor';
import { DISTRICT_ONE_MAP } from '../maps/DistrictOneMap';
import { getSectorMap, getSectorMeta } from '../maps/SectorCatalog';
import { CollisionSystem } from '../systems/CollisionSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { InputSystem } from '../systems/InputSystem';
import { LightingSystem } from '../systems/LightingSystem';
import { LootSystem } from '../systems/LootSystem';
import { MissionSystem } from '../systems/MissionSystem';
import { ProgressionSystem } from '../systems/ProgressionSystem';
import { XpOrbSystem } from '../systems/XpOrbSystem';
import { ZombieManager } from '../systems/ZombieManager';
import type {
  AimMode,
  BuildingDef,
  GamePhase,
  GraphicsPreset,
  MapDistrictData,
  PropDef,
  SupplyPurchaseKind,
  WeaponModLevels,
} from '../types';

export class CityScene extends Phaser.Scene {
  private mapData: MapDistrictData = DISTRICT_ONE_MAP;
  private sectorId: string = DISTRICT_ONE_MAP.id;
  private collisionSystem!: CollisionSystem;
  private lightingSystem!: LightingSystem;
  private combatSystem!: CombatSystem;
  private zombieManager!: ZombieManager;
  private progressionSystem = new ProgressionSystem();
  private xpOrbSystem!: XpOrbSystem;
  private lootSystem!: LootSystem;
  private missionSystem!: MissionSystem;
  private survivor!: Survivor;
  private phase: GamePhase = 'title';
  private graphicsPreset: GraphicsPreset = 'high';

  private camTargetX = 0;
  private camTargetY = 0;
  private snapshotAccum = 0;
  private timeSurvived = 0;
  private lastZoneName = '';
  private baseXpMult = 1;
  private baseXpMagnetBonus = 0;
  private baseCashRewardMult = 1;
  private ashEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  private fireEmitters: Phaser.GameObjects.Particles.ParticleEmitter[] = [];

  constructor() {
    super({ key: 'CityScene' });
  }

  init(data?: { graphicsPreset?: GraphicsPreset; districtId?: string }): void {
    if (data?.graphicsPreset) {
      this.graphicsPreset = data.graphicsPreset;
    }
    if (data?.districtId) {
      this.sectorId = data.districtId;
      this.mapData = getSectorMap(data.districtId);
    } else {
      this.sectorId = this.mapData.id;
    }
    this.timeSurvived = 0;
    this.fireEmitters = [];
  }

  loadDistrict(districtId: string): void {
    if (districtId === this.sectorId) return;
    this.phase = 'title';
    this.scene.restart({ graphicsPreset: this.graphicsPreset, districtId });
  }

  create(): void {
    const sectorMeta = getSectorMeta(this.sectorId);
    const { worldWidth, worldHeight } = this.mapData;
    this.physics.world.setBounds(0, 0, worldWidth, worldHeight);
    this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
    this.cameras.main.setBackgroundColor(sectorMeta.ambientTint);

    this.collisionSystem = new CollisionSystem(this);
    this.lightingSystem = new LightingSystem(this);

    this.buildGroundAndRoads();
    this.buildSidewalks();
    this.buildRoadMarkingsAndCrosswalks();
    this.buildDecals();
    this.buildBuildings();
    this.buildVehicles();
    this.buildProps();
    this.buildAmbientAtmosphere();

    // Spawn articulated survivor in the central crossroads plaza
    this.survivor = new Survivor(this, this.mapData.spawn.x, this.mapData.spawn.y);
    this.collisionSystem.bindSurvivor(this.survivor.container);

    // Initialize Stage 5 XP crystal orbs
    this.xpOrbSystem = new XpOrbSystem(this);
    this.xpOrbSystem.setOnCollect((amount) => this.handleXpCollected(amount));

    // Initialize Stage 6 interactive loot containers & drops
    this.lootSystem = new LootSystem(this, {
      onAmmoRefill: (fraction) => this.combatSystem.refillAllReserves(fraction),
      onAddExplosives: (g, m) => this.combatSystem.addExplosives(g, m),
      onAddArmor: (amount) => this.survivor.addArmor(amount),
      onHealPlayer: (amount) => this.survivor.healIfDamaged(amount),
      onContainerOpened: () => this.missionSystem?.onContainerOpened(),
    });

    // Initialize Stage 8 quests, dynamic events & evacuation zone
    this.missionSystem = new MissionSystem(this, {
      onQuestReward: (cash, scrap, xp, title) => {
        this.lootSystem.addReward(cash, scrap, this.survivor.x, this.survivor.y, `✓ ${title} +$${cash}`);
        this.handleXpCollected(xp);
      },
      onEventReward: (cash, scrap, xp) => {
        this.lootSystem.addReward(cash, scrap, this.survivor.x, this.survivor.y);
        this.handleXpCollected(xp);
      },
      onAirdropOpen: (x, y) => {
        this.lootSystem.spawnSupplyDrop(x, y);
      },
      onHordeSurge: (count) => {
        this.zombieManager.spawnSurgePack(this.survivor.x, this.survivor.y, count);
      },
      onExtractionComplete: (bonusCash, bonusScrap, questsCompleted) => {
        this.handleExtractionSuccess(bonusCash, bonusScrap, questsCompleted);
      },
    });

    // Initialize Stage 3/9 Zombie AI, Special Infected & Bosses
    this.zombieManager = new ZombieManager(
      this,
      this.collisionSystem,
      this.mapData,
      {
        onPlayerDamaged: (damage) => this.handlePlayerDamaged(damage),
        onZombieKilled: (killed) => {
          this.xpOrbSystem.spawn(killed.x, killed.y, ZOMBIE_XP_REWARDS[killed.kind]);
          this.lootSystem.spawnZombieDrop(killed.x, killed.y, killed.kind);
          this.missionSystem?.onZombieKilled();
          if (this.progressionSystem.stats.lifestealOnKill > 0) {
            this.survivor.heal(this.progressionSystem.stats.lifestealOnKill);
          }
        },
        onBossKilled: (boss) => {
          audioEngine.playQuestComplete();
          this.lootSystem.addReward(120, 5, boss.x, boss.y, 'БОСС ПОВЕРЖЕН! +$120');
          this.lootSystem.spawnSupplyDrop(boss.x, boss.y);
        },
      },
      sectorMeta.hpScale,
      sectorMeta.bossWave
    );
    this.zombieManager.populateInitialHorde(this.survivor.x, this.survivor.y);

    // Initialize pooled combat & aiming system targeting live zombies
    this.combatSystem = new CombatSystem(this, this.collisionSystem, this.survivor);
    this.combatSystem.setTargets(this.zombieManager.zombies);
    this.combatSystem.setUpgrades(this.progressionSystem.stats);
    this.combatSystem.setOnShotFired((sx, sy, noiseRadius) => {
      this.zombieManager.notifyGunshot(sx, sy, noiseRadius);
    });
    this.combatSystem.setOnExplode((ex, ey, radius, damage, affectPlayer) => {
      this.zombieManager.triggerBlast(ex, ey, radius, damage, affectPlayer);
    });

    // Camera starts centered right over the atmospheric crossroads
    this.camTargetX = this.mapData.spawn.x;
    this.camTargetY = this.mapData.spawn.y;
    this.cameras.main.centerOn(this.camTargetX, this.camTargetY);
    this.adjustZoomForViewport(this.scale.width, this.scale.height);

    // Resize listener for mobile orientation / safe viewport adjustments
    this.scale.on('resize', this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.onResize, this);
      this.combatSystem.destroy();
      this.zombieManager.destroy();
      this.xpOrbSystem.destroy();
      this.lootSystem.destroy();
      this.missionSystem.destroy();
    });

    // Notify React shell that world geometry & minimap are ready
    EventBus.emit('engine:ready', this.collisionSystem.buildMinimapData(this.mapData));
    this.emitSurvivorSnapshot(true);
  }

  private handleXpCollected(amount: number): void {
    const gainedLevels = this.progressionSystem.addXp(Math.round(amount * this.baseXpMult));
    if (gainedLevels > 0 && this.phase === 'playing') {
      audioEngine.playLevelUp();
      this.survivor.playLevelUpBurst();
      this.presentNextLevelUp();
    }
    this.emitSurvivorSnapshot(false);
  }

  private presentNextLevelUp(): boolean {
    if (this.progressionSystem.pendingLevelUps <= 0) return false;
    const offers = this.progressionSystem.rollOffers(3);
    if (offers.length === 0) {
      this.progressionSystem.pendingLevelUps = 0;
      return false;
    }
    this.phase = 'paused';
    this.physics.pause();
    InputSystem.resetAll();
    EventBus.emit('game:phase', 'paused');
    EventBus.emit('levelup:offers', {
      level: this.progressionSystem.level,
      offers,
    });
    this.emitSurvivorSnapshot(true);
    return true;
  }

  selectUpgrade(id: string): void {
    const def = this.progressionSystem.applyUpgrade(id);
    if (def) {
      switch (id) {
        case 'upg_hp':
          this.survivor.upgradeMaxHp(25);
          break;
        case 'upg_armor':
          this.survivor.upgradeMaxArmor(25);
          break;
        case 'upg_speed':
          this.survivor.setMoveSpeedMultiplier(this.progressionSystem.stats.moveSpeedMult);
          this.survivor.upgradeMaxStamina(20);
          break;
        case 'upg_mag':
          this.combatSystem.topUpActiveMagazine();
          break;
        case 'upg_sapper':
          this.combatSystem.addExplosives(2, 1);
          break;
        case 'upg_ammo':
          this.combatSystem.refillAllReserves(0.4);
          break;
        default:
          break;
      }
    }

    if (this.progressionSystem.pendingLevelUps > 0) {
      const hasMore = this.presentNextLevelUp();
      if (hasMore) return;
    }

    this.phase = 'playing';
    this.physics.resume();
    EventBus.emit('game:phase', 'playing');
    this.emitSurvivorSnapshot(true);
  }

  private handleExtractionSuccess(bonusCash: number, bonusScrap: number, questsCompleted: number): void {
    if (this.phase !== 'playing') return;
    this.phase = 'gameover';
    this.physics.pause();
    InputSystem.resetAll();
    this.survivor.playLevelUpBurst();
    const mult = getSectorMeta(this.sectorId).rewardMult;
    EventBus.emit('run:ended', {
      earnedCash: Math.round(this.lootSystem.money * mult * this.baseCashRewardMult),
      earnedScrap: Math.round(this.lootSystem.scrap * mult),
      bonusCash: Math.round(bonusCash * mult * this.baseCashRewardMult),
      bonusScrap,
      extracted: true,
      questsCompleted,
      wave: this.zombieManager.wave,
      kills: this.zombieManager.kills,
      level: this.progressionSystem.level,
    });
    EventBus.emit('game:phase', 'gameover');
    this.emitSurvivorSnapshot(true);
  }

  private handlePlayerDamaged(damage: number): void {
    if (this.phase !== 'playing') return;
    this.cameras.main.shake(120, 0.0065, false);
    const { died } = this.survivor.takeDamage(damage);
    if (died) {
      this.phase = 'gameover';
      this.physics.pause();
      const mult = getSectorMeta(this.sectorId).rewardMult;
      EventBus.emit('run:ended', {
        earnedCash: Math.round(this.lootSystem.money * mult * this.baseCashRewardMult),
        earnedScrap: Math.round(this.lootSystem.scrap * mult),
        bonusCash: 0,
        bonusScrap: 0,
        extracted: false,
        questsCompleted: this.missionSystem.getQuestsCompleted(),
        wave: this.zombieManager.wave,
        kills: this.zombieManager.kills,
        level: this.progressionSystem.level,
      });
      EventBus.emit('game:phase', 'gameover');
      this.emitSurvivorSnapshot(true);
    }
  }

  applyBaseBonuses(baseLevels: Record<string, number>): void {
    const bonuses = computeBaseBonuses(baseLevels);
    this.baseXpMult = bonuses.xpMult;
    this.baseXpMagnetBonus = bonuses.xpMagnetBonus;
    this.baseCashRewardMult = bonuses.cashRewardMult;
    this.survivor?.setBaseBonuses(bonuses);
    this.combatSystem?.setBaseDamageBonus(bonuses.damageMult, bonuses.extraGrenades);
    this.lootSystem?.setBaseEconomy(bonuses.startCashBonus, bonuses.extraMedkits);
    this.emitSurvivorSnapshot(true);
  }

  applyCharacter(charId: string, resetStartWeapon = true): void {
    const char = getCharacterById(charId);
    this.survivor?.applyCharacterProfile(char);
    this.lootSystem?.setStartingMedkits(char.startMedkits);
    this.combatSystem?.setCharacterCombatProfile(
      char.damageMult,
      char.startGrenades,
      resetStartWeapon ? char.startWeaponId : undefined
    );
    this.emitSurvivorSnapshot(true);
  }

  setWeaponMods(mods: Record<string, WeaponModLevels>): void {
    this.combatSystem?.setWeaponMods(mods);
    this.emitSurvivorSnapshot(true);
  }

  useMedkit(): boolean {
    const ok = this.lootSystem?.useMedkit(this.survivor.x, this.survivor.y) ?? false;
    if (ok) this.emitSurvivorSnapshot(true);
    return ok;
  }

  buySupply(kind: SupplyPurchaseKind): boolean {
    const costs: Record<SupplyPurchaseKind, number> = {
      medkit: 80,
      ammo: 60,
      armor: 90,
      grenade: 70,
      mine: 75,
    };
    const cost = costs[kind];
    if (!this.lootSystem.spendMoney(cost)) return false;

    switch (kind) {
      case 'medkit':
        this.lootSystem.medkits += 1;
        break;
      case 'ammo':
        this.combatSystem.refillAllReserves(0.45);
        break;
      case 'armor':
        this.survivor.addArmor(35);
        break;
      case 'grenade':
        this.combatSystem.addExplosives(2, 0);
        break;
      case 'mine':
        this.combatSystem.addExplosives(0, 2);
        break;
    }
    audioEngine.playLootPickup();
    this.emitSurvivorSnapshot(true);
    return true;
  }

  restartRun(): void {
    this.timeSurvived = 0;
    this.progressionSystem.reset();
    this.xpOrbSystem.reset();
    this.lootSystem.reset();
    this.missionSystem.reset();
    this.survivor.reset(this.mapData.spawn.x, this.mapData.spawn.y);
    this.combatSystem.setUpgrades(this.progressionSystem.stats);
    this.combatSystem.reset();
    this.zombieManager.reset(this.survivor.x, this.survivor.y);
    this.camTargetX = this.survivor.x;
    this.camTargetY = this.survivor.y;
    this.cameras.main.centerOn(this.camTargetX, this.camTargetY);
    this.phase = 'playing';
    this.physics.resume();
    EventBus.emit('game:phase', 'playing');
    this.emitSurvivorSnapshot(true);
  }

  setGamePhase(next: GamePhase): void {
    this.phase = next;
    if (next === 'paused' || next === 'gameover') {
      this.physics.pause();
    } else {
      this.physics.resume();
    }
    this.emitSurvivorSnapshot(true);
  }

  setAimMode(mode: AimMode): void {
    this.combatSystem?.setAimMode(mode);
    this.emitSurvivorSnapshot(true);
  }

  setAutoFire(enabled: boolean): void {
    this.combatSystem?.setAutoFire(enabled);
    this.emitSurvivorSnapshot(true);
  }

  equipWeapon(id: string): void {
    this.combatSystem?.equipWeapon(id);
    this.emitSurvivorSnapshot(true);
  }

  cycleWeapon(): void {
    this.combatSystem?.cycleWeapon();
    this.emitSurvivorSnapshot(true);
  }

  applyGraphicsPreset(preset: GraphicsPreset): void {
    this.graphicsPreset = preset;
    const profile = GRAPHICS_PROFILES[preset];
    this.lightingSystem.setEnabled(profile.dynamicLighting);
    this.survivor.setFlashlightVisible(profile.dynamicLighting);
    if (this.ashEmitter) {
      if (profile.particlesEnabled && profile.ashDensity > 0) {
        this.ashEmitter.frequency = Math.max(60, Math.round(3200 / profile.ashDensity));
        this.ashEmitter.start();
      } else {
        this.ashEmitter.stop();
      }
    }
    for (const fe of this.fireEmitters) {
      if (profile.particlesEnabled) fe.start();
      else fe.stop();
    }
  }

  private onResize(gameSize: Phaser.Structs.Size): void {
    const w = gameSize.width;
    const h = gameSize.height;
    this.adjustZoomForViewport(w, h);
    this.lightingSystem.handleResize(w, h, this.cameras.main.zoom);
  }

  private adjustZoomForViewport(w: number, h: number): void {
    // Keep consistent visible tactical area on both compact phones and larger screens
    const shortest = Math.min(w, h);
    const targetZoom = Phaser.Math.Clamp(shortest / 490, CAMERA_CONFIG.MIN_ZOOM, CAMERA_CONFIG.MAX_ZOOM);
    this.cameras.main.setZoom(targetZoom);
    this.lightingSystem.handleResize(w, h, targetZoom);
  }

  private buildGroundAndRoads(): void {
    const { worldWidth, worldHeight, roads } = this.mapData;

    // Base overgrown earth
    this.add
      .tileSprite(0, 0, worldWidth, worldHeight, 'tile_ground')
      .setOrigin(0, 0)
      .setDepth(DEPTH_LAYERS.GROUND);

    // Asphalt road network
    for (const r of roads) {
      this.add
        .tileSprite(r.x, r.y, r.w, r.h, 'tile_asphalt')
        .setOrigin(0, 0)
        .setDepth(DEPTH_LAYERS.ROADS);
    }
  }

  private buildSidewalks(): void {
    const g = this.add.graphics().setDepth(DEPTH_LAYERS.SIDEWALKS + 1);

    for (const s of this.mapData.sidewalks) {
      // Soft curb drop shadow onto asphalt
      g.fillStyle(0x0b0c0e, 0.52);
      g.fillRect(s.x - 4, s.y - 3, s.w + 10, s.h + 10);

      // Concrete slab tile fill
      this.add
        .tileSprite(s.x, s.y, s.w, s.h, 'tile_sidewalk')
        .setOrigin(0, 0)
        .setDepth(DEPTH_LAYERS.SIDEWALKS);

      // Concrete curb bevel edge
      g.lineStyle(4, 0x676963, 0.9);
      g.strokeRect(s.x, s.y, s.w, s.h);
      g.lineStyle(1.5, 0x262825, 0.85);
      g.strokeRect(s.x - 2, s.y - 2, s.w + 4, s.h + 4);
    }
  }

  private buildRoadMarkingsAndCrosswalks(): void {
    const g = this.add.graphics().setDepth(DEPTH_LAYERS.ROADS + 2);

    // Faded yellow double centerline on main horizontal avenue (y: 760..1040, center 900)
    g.fillStyle(0xa8863c, 0.52);
    const hGaps = [
      [0, 240],
      [470, 1020],
      [1380, 1940],
      [2170, 2400],
    ];
    for (const [x1, x2] of hGaps) {
      g.fillRect(x1, 893, x2 - x1, 4);
      g.fillRect(x1, 903, x2 - x1, 4);
    }

    // Main vertical avenue dashed centerlines (x: 1050..1350, center 1200)
    const vGaps = [
      [0, 185],
      [355, 735],
      [1065, 1445],
      [1615, 1800],
    ];
    for (const [y1, y2] of vGaps) {
      g.fillRect(1193, y1, 4, y2 - y1);
      g.fillRect(1203, y1, 4, y2 - y1);
    }

    // Secondary lane dashes
    g.fillStyle(0xa6a294, 0.32);
    for (let y = 30; y < 1780; y += 68) {
      if ((y > 720 && y < 1070) || (y > 180 && y < 360) || (y > 1440 && y < 1620)) continue;
      g.fillRect(353, y, 4, 34);
      g.fillRect(2053, y, 4, 34);
    }
    for (let x = 30; x < 2380; x += 68) {
      if ((x > 1030 && x < 1370) || (x > 240 && x < 470) || (x > 1940 && x < 2170)) continue;
      g.fillRect(x, 268, 34, 4);
      g.fillRect(x, 1528, 34, 4);
    }

    // Faded zebra crosswalks around central crossroads
    g.fillStyle(0xc8c3b4, 0.44);
    // West crosswalk
    for (let y = 780; y <= 1015; y += 28) {
      g.fillRect(1002, y, 40, 15);
    }
    // East crosswalk
    for (let y = 780; y <= 1015; y += 28) {
      g.fillRect(1358, y, 40, 15);
    }
    // North crosswalk
    for (let x = 1072; x <= 1320; x += 28) {
      g.fillRect(x, 712, 15, 40);
    }
    // South crosswalk
    for (let x = 1072; x <= 1320; x += 28) {
      g.fillRect(x, 1048, 15, 40);
    }
  }

  private buildDecals(): void {
    for (const d of this.mapData.decals) {
      const key = `decal_${d.kind}`;
      if (!this.textures.exists(key)) continue;
      this.add
        .image(d.x, d.y, key)
        .setRotation(d.rotation ?? 0)
        .setScale(d.scale ?? 1)
        .setAlpha(d.alpha ?? 0.9)
        .setDepth(DEPTH_LAYERS.DECALS);
    }
  }

  private buildBuildings(): void {
    const shadowG = this.add.graphics().setDepth(DEPTH_LAYERS.GROUND_SHADOWS);

    for (const b of this.mapData.buildings) {
      this.collisionSystem.registerBuilding(b);

      // Long dusk angled shadow cast down-right
      shadowG.fillStyle(0x090b0d, 0.42);
      shadowG.beginPath();
      shadowG.moveTo(b.x + b.w, b.y);
      shadowG.lineTo(b.x + b.w + 26, b.y + 30);
      shadowG.lineTo(b.x + b.w + 26, b.y + b.h + 30);
      shadowG.lineTo(b.x + 26, b.y + b.h + 30);
      shadowG.lineTo(b.x, b.y + b.h);
      shadowG.closePath();
      shadowG.fill();

      this.drawExtrudedBuilding(b);
    }
  }

  private drawExtrudedBuilding(b: BuildingDef): void {
    const roofH = b.h - b.facadeHeight;
    const facadeY = b.y + roofH;

    // 1. South-facing 2.5D facade wall
    const wallG = this.add.graphics().setDepth(DEPTH_LAYERS.BUILDINGS_FACADE);
    wallG.fillStyle(b.wallColor, 1);
    wallG.fillRect(b.x, facadeY, b.w, b.facadeHeight);

    // Subtle darker shading toward bottom of wall
    wallG.fillStyle(0x000000, 0.25);
    wallG.fillRect(b.x, facadeY + b.facadeHeight - 10, b.w, 10);

    // Left/right corner outline
    wallG.lineStyle(2, 0x1a1c1f, 0.9);
    wallG.strokeRect(b.x, facadeY, b.w, b.facadeHeight);

    // Facade windows & boarded planks
    const winCount = Math.max(2, Math.floor((b.w - 30) / 48));
    const spacing = b.w / (winCount + 1);
    for (let i = 1; i <= winCount; i++) {
      const wx = b.x + spacing * i - 13;
      const wy = facadeY + 8;
      const isBoarded = (i + b.x) % 3 === 0;
      const isDoor = i === Math.ceil(winCount / 2) && b.label;

      if (isDoor) {
        wallG.fillStyle(0x1f2226, 1);
        wallG.fillRect(wx + 2, wy + 2, 22, b.facadeHeight - 10);
        wallG.lineStyle(1.5, 0x5c5347, 0.9);
        wallG.strokeRect(wx + 2, wy + 2, 22, b.facadeHeight - 10);
      } else {
        wallG.fillStyle(0x1a222a, 1);
        wallG.fillRect(wx, wy, 26, 15);
        // Glass glint
        wallG.fillStyle(0x526b7a, 0.26);
        wallG.fillRect(wx + 3, wy + 2, 8, 11);
        if (isBoarded) {
          wallG.fillStyle(0x6e5134, 0.92);
          wallG.fillRect(wx - 2, wy + 3, 30, 3.5);
          wallG.fillRect(wx - 1, wy + 9, 28, 3.5);
        }
        wallG.lineStyle(1.2, 0x121417, 0.9);
        wallG.strokeRect(wx, wy, 26, 15);
      }
    }

    // Storefront awning overhang
    if (b.awning) {
      const awningColor = b.awningColor ?? 0x5e342d;
      wallG.fillStyle(awningColor, 0.96);
      wallG.fillRect(b.x + 12, facadeY - 2, b.w - 24, 9);
      wallG.fillStyle(0x000000, 0.24);
      for (let sx = b.x + 18; sx < b.x + b.w - 20; sx += 18) {
        wallG.fillRect(sx, facadeY - 2, 7, 9);
      }
      wallG.lineStyle(1.2, 0x181312, 0.85);
      wallG.strokeRect(b.x + 12, facadeY - 2, b.w - 24, 9);
    }

    // 2. Rooftop textured slab
    const roofKey = `roof_${b.roofStyle}`;
    this.add
      .tileSprite(b.x, b.y, b.w, roofH, roofKey)
      .setOrigin(0, 0)
      .setDepth(DEPTH_LAYERS.BUILDINGS_ROOF);

    // Parapet border & inner depth rim
    const roofG = this.add.graphics().setDepth(DEPTH_LAYERS.BUILDINGS_ROOF + 1);
    roofG.lineStyle(6, b.accentColor, 0.35);
    roofG.strokeRect(b.x + 4, b.y + 4, b.w - 8, roofH - 8);
    roofG.lineStyle(3, 0x242629, 0.92);
    roofG.strokeRect(b.x + 1, b.y + 1, b.w - 2, roofH - 2);
    // Warm dusk rim highlight along north-west edge
    roofG.lineStyle(1.5, 0xc2aa8c, 0.24);
    roofG.beginPath();
    roofG.moveTo(b.x + 2, b.y + roofH - 2);
    roofG.lineTo(b.x + 2, b.y + 2);
    roofG.lineTo(b.x + b.w - 2, b.y + 2);
    roofG.stroke();

    // Rooftop details (HVAC AC units, vents, hatches, skylights)
    if (b.w >= 170 && roofH >= 100) {
      // AC unit 1
      const ux = b.x + 28;
      const uy = b.y + 28;
      roofG.fillStyle(0x000000, 0.36);
      roofG.fillRect(ux + 4, uy + 5, 36, 28);
      roofG.fillStyle(0x63686d, 1);
      roofG.fillRect(ux, uy, 36, 28);
      roofG.fillStyle(0x282b2e, 1);
      roofG.fillCircle(ux + 18, uy + 14, 9);
      roofG.lineStyle(1.2, 0x454a4f, 1);
      roofG.strokeCircle(ux + 18, uy + 14, 7);

      // Hatch / duct
      const hx = b.x + b.w - 64;
      const hy = b.y + 34;
      roofG.fillStyle(0x000000, 0.3);
      roofG.fillRect(hx + 3, hy + 4, 30, 30);
      roofG.fillStyle(0x3a3e42, 1);
      roofG.fillRect(hx, hy, 30, 30);
      roofG.lineStyle(1.5, 0x202225, 1);
      roofG.strokeRect(hx, hy, 30, 30);

      // Skylight on larger buildings
      if (b.w >= 230 && roofH >= 150) {
        const sx = b.x + b.w / 2 - 28;
        const sy = b.y + roofH / 2 - 18;
        roofG.fillStyle(0x263440, 0.92);
        roofG.fillRect(sx, sy, 56, 36);
        roofG.fillStyle(0x527385, 0.25);
        roofG.fillRect(sx + 4, sy + 4, 22, 28);
        roofG.lineStyle(2, 0x1b1e21, 1);
        roofG.strokeRect(sx, sy, 56, 36);
        roofG.beginPath();
        roofG.moveTo(sx + 28, sy);
        roofG.lineTo(sx + 28, sy + 36);
        roofG.stroke();
      }
    }

    // Subtle weathered rooftop sign text
    if (b.label) {
      this.add
        .text(b.x + b.w / 2, facadeY - 12, b.label, {
          fontFamily: 'Oswald, sans-serif',
          fontSize: '13px',
          color: '#d4cab5',
          letterSpacing: 1.8,
        })
        .setOrigin(0.5)
        .setAlpha(0.72)
        .setDepth(DEPTH_LAYERS.BUILDINGS_ROOF + 3);
    }
  }

  private buildVehicles(): void {
    for (const v of this.mapData.vehicles) {
      const sprite = this.add
        .image(v.x, v.y, v.bodyColor)
        .setRotation(v.rotation)
        .setDepth(DEPTH_LAYERS.VEHICLES);
      sprite.setScale(1.0);
      this.collisionSystem.registerVehicle(v);
    }
  }

  private buildProps(): void {
    for (const p of this.mapData.props) {
      this.collisionSystem.registerProp(p);
      this.createPropVisual(p);
    }
  }

  private createPropVisual(p: PropDef): void {
    const key = `prop_${p.kind}`;
    const isHigh = p.kind === 'lamp';
    const isTree = p.kind === 'tree';
    const depth = isTree
      ? DEPTH_LAYERS.TREES_CANOPY
      : isHigh
        ? DEPTH_LAYERS.PROPS_HIGH
        : DEPTH_LAYERS.PROPS_LOW;

    const sprite = this.add
      .image(p.x, p.y, key)
      .setRotation(p.rotation ?? 0)
      .setScale(p.scale ?? 1)
      .setDepth(depth);

    if (p.kind === 'barrel_fire') {
      this.lightingSystem.addFireLight(p.x, p.y);
      const profile = GRAPHICS_PROFILES[this.graphicsPreset];

      const smoke = this.add.particles(p.x, p.y - 4, 'fx_smoke', {
        lifespan: { min: 900, max: 1600 },
        speedY: { min: -28, max: -12 },
        speedX: { min: -8, max: 14 },
        scale: { start: 0.35, end: 1.45 },
        alpha: { start: 0.34, end: 0 },
        frequency: 260,
        emitting: profile.particlesEnabled,
      });
      smoke.setDepth(DEPTH_LAYERS.PARTICLES);
      this.fireEmitters.push(smoke);

      const embers = this.add.particles(p.x, p.y, 'fx_ember', {
        lifespan: { min: 380, max: 750 },
        speedY: { min: -55, max: -22 },
        speedX: { min: -16, max: 16 },
        scale: { start: 0.55, end: 0.08 },
        alpha: { start: 0.9, end: 0 },
        tint: [0xffd27a, 0xff8524, 0xff4e1f],
        frequency: 140,
        blendMode: Phaser.BlendModes.ADD,
        emitting: profile.particlesEnabled,
      });
      embers.setDepth(DEPTH_LAYERS.PARTICLES + 1);
      this.fireEmitters.push(embers);
    } else if (p.kind === 'lamp') {
      this.lightingSystem.addLampHalo(p.x, p.y);
    } else if (isTree) {
      // Gentle wind sway
      this.tweens.add({
        targets: sprite,
        angle: sprite.angle + 2.2,
        duration: 3800 + Math.random() * 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private buildAmbientAtmosphere(): void {
    const profile = GRAPHICS_PROFILES[this.graphicsPreset];
    const { worldWidth, worldHeight } = this.mapData;

    // Slowly drifting ash & dust motes floating through the dusk city air
    this.ashEmitter = this.add.particles(0, 0, 'fx_ember', {
      x: { min: 0, max: worldWidth },
      y: { min: 0, max: worldHeight },
      lifespan: { min: 4000, max: 6800 },
      speedX: { min: 10, max: 24 },
      speedY: { min: 6, max: 18 },
      scale: { start: 0.38, end: 0.12 },
      alpha: { start: 0.32, end: 0 },
      tint: [0xcbc3b4, 0xe8d5b5],
      frequency: profile.ashDensity > 0 ? Math.max(85, Math.round(3200 / profile.ashDensity)) : 500,
      emitting: profile.particlesEnabled,
    });
    this.ashEmitter.setDepth(DEPTH_LAYERS.PARTICLES + 2);
  }

  update(time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);

    if (this.phase === 'paused' || this.phase === 'gameover') {
      return;
    }

    const allowInput = this.phase === 'playing';
    if (allowInput) {
      this.timeSurvived += dt;
    }

    this.zombieManager.update(dt, time, this.survivor.x, this.survivor.y, allowInput);
    const { aimOverrideAngle } = this.combatSystem.update(dt, time, allowInput);
    this.survivor.update(dt, allowInput, aimOverrideAngle);
    if (allowInput) {
      if (InputSystem.consumeMedkit()) {
        this.lootSystem.useMedkit(this.survivor.x, this.survivor.y);
      }
      this.xpOrbSystem.update(
        dt,
        this.survivor.x,
        this.survivor.y,
        this.progressionSystem.stats.xpMagnetRadius + this.baseXpMagnetBonus
      );
      this.lootSystem.update(dt, time, this.survivor.x, this.survivor.y);
      this.missionSystem.update(dt, time, this.survivor.x, this.survivor.y, this.timeSurvived);
    }
    this.lightingSystem.update(time);
    this.updateCamera(time);

    // Emit HUD snapshots at ~20Hz to keep React super lean at 60 FPS
    this.snapshotAccum += dt;
    if (this.snapshotAccum >= 0.05) {
      this.snapshotAccum = 0;
      this.emitSurvivorSnapshot(false);
    }
  }

  private updateCamera(time: number): void {
    const cam = this.cameras.main;

    if (this.phase === 'title') {
      // Atmospheric gentle orbital drift over the central crossroads on title screen
      const driftX = Math.sin(time * CAMERA_CONFIG.TITLE_DRIFT_SPEED) * 110;
      const driftY = Math.cos(time * CAMERA_CONFIG.TITLE_DRIFT_SPEED * 0.85) * 65;
      const tx = this.mapData.spawn.x + driftX;
      const ty = this.mapData.spawn.y + driftY;
      this.camTargetX = Phaser.Math.Linear(this.camTargetX, tx, 0.03);
      this.camTargetY = Phaser.Math.Linear(this.camTargetY, ty, 0.03);
      cam.centerOn(this.camTargetX, this.camTargetY);
      return;
    }

    // Smooth tactical follow with directional look-ahead
    const vel = this.survivor.getVelocity();
    const speed = Math.hypot(vel.x, vel.y);
    const lookRatio = Math.min(1, speed / 220);
    const aheadX = Math.cos(this.survivor.angle) * CAMERA_CONFIG.LOOK_AHEAD_DISTANCE * lookRatio;
    const aheadY = Math.sin(this.survivor.angle) * CAMERA_CONFIG.LOOK_AHEAD_DISTANCE * lookRatio;

    const desiredX = this.survivor.x + aheadX;
    const desiredY = this.survivor.y + aheadY;

    this.camTargetX = Phaser.Math.Linear(this.camTargetX, desiredX, CAMERA_CONFIG.LERP_X);
    this.camTargetY = Phaser.Math.Linear(this.camTargetY, desiredY, CAMERA_CONFIG.LERP_Y);
    cam.centerOn(this.camTargetX, this.camTargetY);
  }

  private getZoneName(x: number, y: number): string {
    if (x > 980 && x < 1420 && y > 690 && y < 1110) return 'Центральный перекрёсток';
    if (x < 1050 && y < 760) return 'Северо-западный квартал';
    if (x >= 1350 && y < 760) return 'Район кафе и сервиса';
    if (x < 1050 && y >= 1040) return 'Южный маркет';
    if (x >= 1350 && y >= 1040) return 'Жилой двор и склад';
    if (y >= 760 && y <= 1040) return 'Главный проспект';
    if (x >= 1050 && x <= 1350) return 'Северная аллея';
    return WORLD_CONFIG.DISTRICT_NAME;
  }

  private emitSurvivorSnapshot(forceZone: boolean): void {
    const zone = this.getZoneName(this.survivor.x, this.survivor.y);
    if (forceZone || zone !== this.lastZoneName) {
      this.lastZoneName = zone;
      EventBus.emit('scene:zone', zone);
    }
    EventBus.emit(
      'survivor:update',
      this.survivor.getSnapshot(
        zone,
        this.combatSystem.getWeaponHudSnapshot(),
        this.combatSystem.getAimMode(),
        this.combatSystem.getAutoFire(),
        this.combatSystem.hasLockedTarget(),
        this.combatSystem.shotsFired,
        this.combatSystem.targetsHit,
        this.zombieManager.kills,
        this.zombieManager.zombies.length,
        this.zombieManager.wave,
        this.timeSurvived,
        this.progressionSystem.level,
        this.progressionSystem.xp,
        this.progressionSystem.xpToNext,
        this.progressionSystem.pendingLevelUps,
        this.progressionSystem.getTotalUpgradesPicked(),
        this.lootSystem.money,
        this.lootSystem.medkits,
        this.lootSystem.scrap,
        this.lootSystem.openedCount,
        this.lootSystem.totalContainers,
        this.lootSystem.nearbyContainerLabel,
        this.lootSystem.getMinimapContainers(),
        this.zombieManager.getEnemyPositions(),
        this.missionSystem?.getQuestsSnapshot(),
        this.missionSystem?.getBeaconPositions(),
        this.missionSystem?.getActiveEventSnapshot(),
        this.missionSystem?.getEvacuationSnapshot(this.survivor.x, this.survivor.y),
        this.zombieManager?.getActiveBossSnapshot(),
        this.mapData.name,
        this.mapData.sectorLabel
      )
    );
  }
}
