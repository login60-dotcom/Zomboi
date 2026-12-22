import type { GraphicsPreset } from '../types';

export const WORLD_CONFIG = {
  WIDTH: 2400,
  HEIGHT: 1800,
  DISTRICT_ID: 'district_01_streets',
  DISTRICT_NAME: 'Городские улицы',
  SECTOR_LABEL: 'Сектор 1',
} as const;

export const SURVIVOR_CONFIG = {
  BASE_SPEED: 205,
  SPRINT_MULTIPLIER: 1.52,
  ACCELERATION: 1450,
  DRAG: 1550,
  COLLIDER_RADIUS: 15,
  MAX_HP: 100,
  MAX_ARMOR: 50,
  MAX_STAMINA: 100,
  STAMINA_DRAIN_PER_SEC: 28,
  STAMINA_REGEN_PER_SEC: 22,
  STAMINA_REGEN_DELAY: 0.65,
  STEP_INTERVAL_WALK: 0.36,
  STEP_INTERVAL_SPRINT: 0.24,
} as const;

export const COMBAT_CONFIG = {
  PISTOL_DAMAGE: 24,
  PISTOL_CRIT_CHANCE: 0.16,
  PISTOL_CRIT_MULTIPLIER: 1.85,
  PISTOL_FIRE_RATE: 4.5, // shots per second
  PISTOL_MAG_SIZE: 12,
  PISTOL_RESERVE_START: 96,
  PISTOL_RELOAD_TIME: 1.15,
  PISTOL_BULLET_SPEED: 1080,
  PISTOL_RANGE: 540,
  PISTOL_SPREAD_DEG: 2.8,
  AUTO_AIM_RANGE: 470,
  MAX_POOLED_BULLETS: 48,
  MAX_POOLED_CASINGS: 36,
  MAX_DECALS: 60,
} as const;

export const ZOMBIE_CONFIG = {
  MAX_ACTIVE: 28,
  INITIAL_SPAWN_COUNT: 12,
  GUNSHOT_ALERT_RADIUS: 560,
  MIN_SPAWN_DIST: 440,
  MAX_SPAWN_DIST: 900,
  MAX_BLOOD_DECALS: 48,
} as const;

export interface ZombieArchetypeStats {
  texture: string;
  hp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  detectRange: number;
  radius: number;
  scale: number;
  knockbackResist: number;
  armor?: number;
  explosionRadius?: number;
  explosionDamage?: number;
  tintBlood: number;
  isBoss?: boolean;
  displayName?: string;
}

export const ZOMBIE_ARCHETYPES = {
  walker: {
    texture: 'zmb_walker',
    hp: 65,
    speed: 78,
    damage: 10,
    attackRange: 34,
    attackCooldown: 1.05,
    detectRange: 380,
    radius: 15,
    scale: 1.0,
    knockbackResist: 0.25,
    tintBlood: 0x5c1816,
  },
  runner: {
    texture: 'zmb_runner',
    hp: 44,
    speed: 152,
    damage: 8,
    attackRange: 32,
    attackCooldown: 0.72,
    detectRange: 440,
    radius: 14,
    scale: 0.96,
    knockbackResist: 0.15,
    tintBlood: 0x6b1a17,
  },
  brute: {
    texture: 'zmb_brute',
    hp: 195,
    speed: 58,
    damage: 22,
    attackRange: 44,
    attackCooldown: 1.45,
    detectRange: 360,
    radius: 22,
    scale: 1.15,
    knockbackResist: 0.72,
    tintBlood: 0x4b5922,
  },
  bomber: {
    texture: 'zmb_bomber',
    hp: 52,
    speed: 112,
    damage: 12,
    attackRange: 46,
    attackCooldown: 0.9,
    detectRange: 420,
    radius: 17,
    scale: 1.04,
    knockbackResist: 0.3,
    explosionRadius: 128,
    explosionDamage: 42,
    tintBlood: 0x70581b,
  },
  armored: {
    texture: 'zmb_armored',
    hp: 165,
    speed: 72,
    damage: 14,
    attackRange: 36,
    attackCooldown: 1.1,
    detectRange: 390,
    radius: 17,
    scale: 1.06,
    knockbackResist: 0.65,
    armor: 0.32,
    tintBlood: 0x591b19,
  },
  crawler: {
    texture: 'zmb_crawler',
    hp: 36,
    speed: 108,
    damage: 7,
    attackRange: 28,
    attackCooldown: 0.82,
    detectRange: 330,
    radius: 12,
    scale: 0.95,
    knockbackResist: 0.1,
    tintBlood: 0x521616,
  },
  spitter: {
    texture: 'zmb_spitter',
    hp: 76,
    speed: 88,
    damage: 12,
    attackRange: 260,
    attackCooldown: 2.2,
    detectRange: 480,
    radius: 15,
    scale: 1.02,
    knockbackResist: 0.2,
    tintBlood: 0x4d7c0f,
    displayName: 'Плевун',
  },
  screamer: {
    texture: 'zmb_screamer',
    hp: 62,
    speed: 118,
    damage: 9,
    attackRange: 34,
    attackCooldown: 0.95,
    detectRange: 460,
    radius: 14,
    scale: 0.98,
    knockbackResist: 0.18,
    tintBlood: 0x991b1b,
    displayName: 'Крикун',
  },
  boss_juggernaut: {
    texture: 'zmb_boss_jugg',
    hp: 980,
    speed: 74,
    damage: 28,
    attackRange: 54,
    attackCooldown: 1.25,
    detectRange: 720,
    radius: 28,
    scale: 1.38,
    knockbackResist: 0.92,
    armor: 0.26,
    tintBlood: 0x3f1d1d,
    isBoss: true,
    displayName: 'БОСС: ДЖАГГЕРНАУТ',
  },
  boss_abomination: {
    texture: 'zmb_boss_alpha',
    hp: 860,
    speed: 92,
    damage: 22,
    attackRange: 50,
    attackCooldown: 1.1,
    detectRange: 760,
    radius: 26,
    scale: 1.32,
    knockbackResist: 0.85,
    armor: 0.18,
    tintBlood: 0x365314,
    isBoss: true,
    displayName: 'БОСС: МУТАНТ-АЛЬФА',
  },
} as const satisfies Record<string, ZombieArchetypeStats>;

export const CAMERA_CONFIG = {
  LERP_X: 0.085,
  LERP_Y: 0.085,
  LOOK_AHEAD_DISTANCE: 68,
  DEFAULT_ZOOM: 1.0,
  MIN_ZOOM: 0.85,
  MAX_ZOOM: 1.18,
  TITLE_DRIFT_SPEED: 0.00018,
} as const;

/** Strict depth ordering for 2.5D angled top-down layering */
export const DEPTH_LAYERS = {
  GROUND: 0,
  ROADS: 5,
  SIDEWALKS: 10,
  DECALS: 15,
  GROUND_SHADOWS: 20,
  GRASS_LOW: 25,
  PROPS_LOW: 30,
  VEHICLES: 40,
  SURVIVOR_SHADOW: 45,
  SURVIVOR: 50,
  BUILDINGS_FACADE: 60,
  BUILDINGS_ROOF: 70,
  PROPS_HIGH: 80,
  TREES_CANOPY: 90,
  LIGHTING_GLOW: 110,
  PARTICLES: 120,
  ATMOSPHERE: 140,
  VIGNETTE: 150,
} as const;

export interface GraphicsQualityProfile {
  maxDpr: number;
  particlesEnabled: boolean;
  ashDensity: number;
  dynamicLighting: boolean;
  shadowsEnabled: boolean;
  antialias: boolean;
}

export const GRAPHICS_PROFILES: Record<GraphicsPreset, GraphicsQualityProfile> = {
  low: {
    maxDpr: 1,
    particlesEnabled: false,
    ashDensity: 0,
    dynamicLighting: false,
    shadowsEnabled: true,
    antialias: false,
  },
  medium: {
    maxDpr: 1.5,
    particlesEnabled: true,
    ashDensity: 18,
    dynamicLighting: true,
    shadowsEnabled: true,
    antialias: true,
  },
  high: {
    maxDpr: 2,
    particlesEnabled: true,
    ashDensity: 32,
    dynamicLighting: true,
    shadowsEnabled: true,
    antialias: true,
  },
  ultra: {
    maxDpr: 2,
    particlesEnabled: true,
    ashDensity: 46,
    dynamicLighting: true,
    shadowsEnabled: true,
    antialias: true,
  },
};

export function detectInitialGraphicsPreset(): GraphicsPreset {
  if (typeof navigator === 'undefined') return 'high';
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  if (memory <= 2 || cores <= 2) return 'medium';
  if (memory >= 6 && cores >= 6) return 'high';
  return 'medium';
}
