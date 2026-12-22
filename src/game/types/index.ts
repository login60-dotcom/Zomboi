export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export type AimMode = 'auto' | 'manual';

export type ZombieKind =
  | 'walker'
  | 'runner'
  | 'brute'
  | 'bomber'
  | 'armored'
  | 'crawler'
  | 'spitter'
  | 'screamer'
  | 'boss_juggernaut'
  | 'boss_abomination';

export interface Vector2 {
  x: number;
  y: number;
}

export interface JoystickState {
  active: boolean;
  x: number;
  y: number;
  magnitude: number;
  angle: number;
}

export type ObstacleMaterial = 'concrete' | 'metal' | 'wood';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type WeaponCategory = 'pistol' | 'shotgun' | 'auto' | 'sniper' | 'special';

export type WeaponAudioProfile =
  | 'pistol'
  | 'heavy_pistol'
  | 'revolver'
  | 'shotgun'
  | 'smg'
  | 'rifle'
  | 'sniper'
  | 'flame'
  | 'minigun'
  | 'tesla';

export type WeaponProjectileKind = 'bullet' | 'flame' | 'electric';

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  rarity: Rarity;
  texture: string;
  projectileKind: WeaponProjectileKind;
  audioProfile: WeaponAudioProfile;
  damage: number;
  critChance: number;
  critMultiplier: number;
  fireRate: number; // shots per second
  magSize: number;
  reserveStart: number;
  reloadTime: number;
  bulletSpeed: number;
  range: number;
  spreadDeg: number;
  pellets: number;
  pierce: number;
  chainCount?: number;
  recoilKick: number;
  shakeIntensity: number;
  muzzleLength: number;
  tracerTint: number;
  noiseRadius: number;
  cost: number;
}

export interface TouchInputState {
  move: JoystickState;
  sprint: boolean;
  fire: boolean;
  aim: JoystickState;
  reload: boolean;
  grenade: boolean;
  mine: boolean;
  switchWeapon: boolean;
  medkit: boolean;
}

export interface WeaponHudSnapshot {
  id: string;
  name: string;
  category: WeaponCategory;
  rarity: Rarity;
  ammo: number;
  magSize: number;
  reserve: number;
  isReloading: boolean;
  reloadProgress: number;
  grenades: number;
  mines: number;
}

export interface SurvivorSnapshot {
  x: number;
  y: number;
  angle: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  maxStamina: number;
  isMoving: boolean;
  isSprinting: boolean;
  speed: number;
  zoneName: string;
  weapon: WeaponHudSnapshot;
  aimMode: AimMode;
  autoFire: boolean;
  hasLockedTarget: boolean;
  shotsFired: number;
  targetsHit: number;
  kills: number;
  aliveZombies: number;
  wave: number;
  timeSurvived: number;
  damageFlash: number;
  level: number;
  xp: number;
  xpToNext: number;
  pendingLevelUps: number;
  upgradesCount: number;
  money: number;
  medkits: number;
  scrap: number;
  openedContainers: number;
  totalContainers: number;
  nearbyContainerLabel?: string | null;
  containers?: Array<{ x: number; y: number; kind: ContainerKind }>;
  enemies?: Vector2[];
  quests?: QuestSnapshot[];
  questBeacons?: Vector2[];
  activeEvent?: DynamicEventSnapshot | null;
  evacuation?: EvacuationSnapshot;
  boss?: BossHudSnapshot | null;
  districtName?: string;
  sectorLabel?: string;
}

export interface MinimapRect {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'building' | 'vehicle' | 'barrier' | 'park' | 'road';
  rotation?: number;
}

export interface MinimapData {
  worldWidth: number;
  worldHeight: number;
  obstacles: MinimapRect[];
  roads: MinimapRect[];
  fires: Vector2[];
  targets?: Vector2[];
  spawn: Vector2;
}

export interface BuildingDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  facadeHeight: number;
  roofStyle: 'concrete' | 'tar' | 'metal' | 'brick';
  wallColor: number;
  roofColor: number;
  accentColor: number;
  label?: string;
  awning?: boolean;
  awningColor?: number;
}

export type VehicleKind = 'sedan' | 'police' | 'ambulance' | 'van' | 'taxi';

export interface VehicleDef {
  id: string;
  kind: VehicleKind;
  x: number;
  y: number;
  rotation: number;
  bodyColor: string;
  wrecked?: boolean;
}

export type PropKind =
  | 'barrier'
  | 'dumpster'
  | 'crate'
  | 'barrel_fire'
  | 'barrel_rust'
  | 'lamp'
  | 'bush'
  | 'cone'
  | 'sandbags'
  | 'trash'
  | 'tree'
  | 'fence_h'
  | 'fence_v';

export interface PropDef {
  id: string;
  kind: PropKind;
  x: number;
  y: number;
  rotation?: number;
  scale?: number;
  collidable: boolean;
}

export interface RoadSegment {
  x: number;
  y: number;
  w: number;
  h: number;
  orientation: 'h' | 'v' | 'intersection';
}

export interface SidewalkZone {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DecalDef {
  x: number;
  y: number;
  kind: 'crack' | 'skid' | 'stain' | 'paper' | 'manhole' | 'crosswalk_h' | 'crosswalk_v' | 'weeds' | 'gravel';
  rotation?: number;
  scale?: number;
  alpha?: number;
}

export interface MapDistrictData {
  id: string;
  name: string;
  sectorLabel: string;
  worldWidth: number;
  worldHeight: number;
  spawn: Vector2;
  roads: RoadSegment[];
  sidewalks: SidewalkZone[];
  buildings: BuildingDef[];
  vehicles: VehicleDef[];
  props: PropDef[];
  decals: DecalDef[];
}

export interface AudioSettings {
  muted: boolean;
  masterVolume: number;
  effectsVolume: number;
  ambienceVolume: number;
  musicVolume: number;
}

export interface PersistedSettings {
  audio: AudioSettings;
  graphicsPreset: GraphicsPreset;
  aimMode: AimMode;
  autoFire: boolean;
  targetFps: 30 | 45 | 60;
}

export interface CombatObstacleRect {
  x: number;
  y: number;
  w: number;
  h: number;
  material: ObstacleMaterial;
}

/** Shared target interface for Stage 2 practice targets AND Stage 3 zombies */
export interface DamageableTarget {
  id: string;
  x: number;
  y: number;
  radius: number;
  alive: boolean;
  applyDamage(amount: number, hitAngle: number, isCrit: boolean): void;
}

export type UpgradeIconKey =
  | 'damage'
  | 'mag'
  | 'reload'
  | 'firerate'
  | 'crit'
  | 'hp'
  | 'armor'
  | 'speed'
  | 'explosive'
  | 'pierce'
  | 'vamp'
  | 'magnet'
  | 'ammo';

export interface PlayerUpgrades {
  damageMult: number;
  magSizeMult: number;
  reloadTimeMult: number;
  fireRateMult: number;
  critChanceBonus: number;
  critMultBonus: number;
  moveSpeedMult: number;
  pierceBonus: number;
  lifestealOnKill: number;
  xpMagnetRadius: number;
  blastRadiusMult: number;
  blastDamageMult: number;
}

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  statLabel: string;
  rarity: Rarity;
  icon: UpgradeIconKey;
  maxStacks: number;
  weight: number;
}

export interface UpgradeOffer {
  def: UpgradeDef;
  currentStacks: number;
}

export type LootKind = 'money' | 'medkit' | 'ammo' | 'armor' | 'grenade' | 'mine' | 'scrap';

export type ContainerKind = 'supply_crate' | 'ammo_box' | 'med_case' | 'secret_stash';

export type SupplyPurchaseKind = 'medkit' | 'ammo' | 'grenade' | 'mine' | 'armor';

export type WeaponModKey = 'damage' | 'mag' | 'reload' | 'fireRate';

export interface WeaponModLevels {
  damage: number;
  mag: number;
  reload: number;
  fireRate: number;
}

export interface CharacterDef {
  id: string;
  name: string;
  role: string;
  description: string;
  unlockCost: number;
  startWeaponId: string;
  maxHpBonus: number;
  maxArmorBonus: number;
  speedMult: number;
  damageMult: number;
  startMedkits: number;
  startGrenades: number;
  accentColor: string;
  torsoTint: number;
}

export interface PlayerProgress {
  bankCash: number;
  bankScrap: number;
  bestWave: number;
  bestKills: number;
  totalKills: number;
  totalRuns: number;
  unlockedCharacterIds: string[];
  selectedCharacterId: string;
  unlockedDistrictIds: string[];
  selectedDistrictId: string;
  weaponMods: Record<string, WeaponModLevels>;
  baseLevels: Record<string, number>;
}

export type BaseFacilityId = 'medbay' | 'armory' | 'workshop' | 'training' | 'warehouse' | 'radio';

export interface BaseFacilityDef {
  id: BaseFacilityId;
  name: string;
  description: string;
  perLevelLabel: string;
  baseCashCost: number;
  baseScrapCost: number;
  cashStep: number;
  scrapStep: number;
  accentColor: string;
}

export interface BaseBonuses {
  maxHpBonus: number;
  extraMedkits: number;
  maxArmorBonus: number;
  extraGrenades: number;
  damageMult: number;
  speedMult: number;
  maxStaminaBonus: number;
  startCashBonus: number;
  cashRewardMult: number;
  xpMagnetBonus: number;
  xpMult: number;
}

export interface BossHudSnapshot {
  name: string;
  kind: ZombieKind;
  hp: number;
  maxHp: number;
}

export interface SectorMeta {
  id: string;
  name: string;
  sectorLabel: string;
  subtitle: string;
  unlockCost: number;
  rewardMult: number;
  hpScale: number;
  bossWave: number;
  ambientTint: string;
  accentColor: string;
}

export type QuestKind = 'kill_zombies' | 'open_containers' | 'collect_beacons' | 'survive_time';

export interface QuestSnapshot {
  id: string;
  title: string;
  kind: QuestKind;
  current: number;
  target: number;
  rewardCash: number;
  rewardScrap: number;
  rewardXp: number;
  completed: boolean;
}

export type DynamicEventKind = 'airdrop' | 'horde_surge' | 'radio_beacon';

export interface DynamicEventSnapshot {
  kind: DynamicEventKind;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  progress: number;
  timeLeft: number;
  totalTime: number;
}

export type EvacuationState = 'locked' | 'available' | 'holding' | 'complete';

export interface EvacuationSnapshot {
  state: EvacuationState;
  x: number;
  y: number;
  holdProgress: number;
  holdSeconds: number;
  requiredSeconds: number;
  questsDone: number;
  questsRequired: number;
  questsTotal: number;
  distMeters: number;
}

export interface RunEndReport {
  earnedCash: number;
  earnedScrap: number;
  bonusCash: number;
  bonusScrap: number;
  extracted: boolean;
  questsCompleted: number;
  wave: number;
  kills: number;
  level: number;
}

export interface GameEventMap {
  'engine:ready': MinimapData;
  'game:phase': GamePhase;
  'survivor:update': SurvivorSnapshot;
  'scene:zone': string;
  'audio:change': AudioSettings;
  'levelup:offers': { level: number; offers: UpgradeOffer[] };
  'run:ended': RunEndReport;
}
