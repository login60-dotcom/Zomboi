import Phaser from 'phaser';
import { audioEngine } from '../core/AudioEngine';
import { COMBAT_CONFIG, DEPTH_LAYERS } from '../core/GameConfig';
import { createDefaultUpgrades } from '../data/UpgradeCatalog';
import { getWeaponById, WEAPON_CATALOG } from '../data/WeaponCatalog';
import { getWeaponModLevels } from '../data/WeaponModCatalog';
import type { Survivor } from '../entities/Survivor';
import type {
  AimMode,
  DamageableTarget,
  ObstacleMaterial,
  PlayerUpgrades,
  WeaponDef,
  WeaponHudSnapshot,
  WeaponModLevels,
} from '../types';
import type { CollisionSystem } from './CollisionSystem';
import { InputSystem } from './InputSystem';

interface BulletInstance {
  active: boolean;
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  distTraveled: number;
  maxRange: number;
  damage: number;
  isCrit: boolean;
  pierceLeft: number;
  hitIds: Set<string>;
}

interface FlameInstance {
  active: boolean;
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  life: number;
  maxLife: number;
  damage: number;
  isCrit: boolean;
  pierceLeft: number;
  hitIds: Set<string>;
}

interface CasingInstance {
  active: boolean;
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  spin: number;
  life: number;
  maxLife: number;
}

interface GrenadeInstance {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  spin: number;
}

interface MineInstance {
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  armTimer: number;
  blinkPhase: number;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
}

interface WeaponAmmoState {
  ammo: number;
  reserve: number;
}

const QUICK_SWITCH_IDS = [
  'pistol_pm9',
  'shotgun_pump',
  'ar_ak',
  'sniper_hunt',
  'spec_flame',
  'spec_tesla',
];

const START_GRENADES = 4;
const START_MINES = 3;
const MAX_POOLED_FLAMES = 48;
const GRENADE_BLAST_RADIUS = 138;
const GRENADE_BLAST_DAMAGE = 125;
const MINE_BLAST_RADIUS = 132;
const MINE_BLAST_DAMAGE = 145;
const MINE_TRIGGER_RADIUS = 50;

/**
 * Full Stage 4 CombatSystem:
 * - Complete 17-weapon arsenal with per-weapon ammo/reserve maps & quick switching
 * - Multi-pellet shotgun fans, piercing rounds (tracking hitIds per projectile)
 * - Flamethrower pooled fire puffs with burn spread
 * - Tesla gun instant chain-lightning bolts with multi-target arcing
 * - Throwable bouncing grenades with parabolic height & shadow + Proximity mines with arming LED
 * - Material-aware bullet impacts, brass casings, laser sight, auto-aim lock, weapon-specific audio
 */
export class CombatSystem {
  private readonly scene: Phaser.Scene;
  private readonly collision: CollisionSystem;
  private readonly survivor: Survivor;

  private bullets: BulletInstance[] = [];
  private flames: FlameInstance[] = [];
  private casings: CasingInstance[] = [];
  private decals: Phaser.GameObjects.Image[] = [];
  private grenades: GrenadeInstance[] = [];
  private mines: MineInstance[] = [];
  private bolts: LightningBolt[] = [];

  private readonly sparkEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly dustEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly muzzleLight: Phaser.GameObjects.Image;
  private readonly laserGraphics: Phaser.GameObjects.Graphics;
  private readonly fxGraphics: Phaser.GameObjects.Graphics;
  private readonly lockReticle: Phaser.GameObjects.Image;

  private aimMode: AimMode = 'auto';
  private autoFire = true;
  private targets: DamageableTarget[] = [];
  private lockedTarget: DamageableTarget | null = null;
  private manualAimAngle: number | null = null;

  // Arsenal state
  private weaponStates = new Map<string, WeaponAmmoState>();
  private activeWeapon: WeaponDef = WEAPON_CATALOG[0];
  private grenadesLeft = START_GRENADES;
  private minesLeft = START_MINES;
  private baseStartGrenades = START_GRENADES;
  private charDamageMult = 1;
  private shelterDamageMult = 1;
  private shelterExtraGrenades = 0;
  private weaponMods: Record<string, WeaponModLevels> = {};
  private upgrades: PlayerUpgrades = createDefaultUpgrades();

  private fireCooldown = 0;
  private isReloading = false;
  private reloadElapsed = 0;
  private dryFireCooldown = 0;
  private muzzleLightTimer = 0;
  private onShotFired?: (x: number, y: number, noiseRadius: number) => void;
  private onExplode?: (
    x: number,
    y: number,
    radius: number,
    damage: number,
    affectPlayer: boolean
  ) => void;

  // Session feedback counters
  shotsFired = 0;
  targetsHit = 0;

  constructor(scene: Phaser.Scene, collision: CollisionSystem, survivor: Survivor) {
    this.scene = scene;
    this.collision = collision;
    this.survivor = survivor;

    this.initWeaponStates();
    this.survivor.equipWeapon(
      this.activeWeapon.texture,
      this.activeWeapon.muzzleLength,
      this.activeWeapon.recoilKick
    );

    // Pre-allocate pooled bullets (sized generously for shotgun fans + minigun)
    const bulletPoolSize = Math.max(COMBAT_CONFIG.MAX_POOLED_BULLETS, 72);
    for (let i = 0; i < bulletPoolSize; i++) {
      const sprite = scene.add
        .image(0, 0, 'fx_bullet')
        .setVisible(false)
        .setActive(false)
        .setDepth(DEPTH_LAYERS.PARTICLES + 3)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.bullets.push({
        active: false,
        sprite,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: 0,
        distTraveled: 0,
        maxRange: 540,
        damage: 24,
        isCrit: false,
        pierceLeft: 1,
        hitIds: new Set<string>(),
      });
    }

    // Pre-allocate pooled flamethrower puffs
    for (let i = 0; i < MAX_POOLED_FLAMES; i++) {
      const sprite = scene.add
        .image(0, 0, 'fx_flame')
        .setVisible(false)
        .setActive(false)
        .setDepth(DEPTH_LAYERS.PARTICLES + 4)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.flames.push({
        active: false,
        sprite,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: 0,
        life: 0,
        maxLife: 0.55,
        damage: 14,
        isCrit: false,
        pierceLeft: 4,
        hitIds: new Set<string>(),
      });
    }

    // Pre-allocate pooled brass casings
    for (let i = 0; i < COMBAT_CONFIG.MAX_POOLED_CASINGS; i++) {
      const sprite = scene.add
        .image(0, 0, 'fx_casing')
        .setVisible(false)
        .setActive(false)
        .setDepth(DEPTH_LAYERS.DECALS + 3);
      this.casings.push({
        active: false,
        sprite,
        vx: 0,
        vy: 0,
        spin: 0,
        life: 0,
        maxLife: 1,
      });
    }

    this.sparkEmitter = scene.add.particles(0, 0, 'fx_spark', {
      lifespan: { min: 130, max: 250 },
      speed: { min: 110, max: 290 },
      scale: { start: 0.9, end: 0.1 },
      alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
      rotate: {
        onEmit: (particle) =>
          particle ? Math.atan2(particle.velocityY, particle.velocityX) * (180 / Math.PI) : 0,
      },
      emitting: false,
    });
    this.sparkEmitter.setDepth(DEPTH_LAYERS.PARTICLES + 4);

    this.dustEmitter = scene.add.particles(0, 0, 'fx_smoke', {
      lifespan: { min: 220, max: 420 },
      speed: { min: 22, max: 85 },
      scale: { start: 0.25, end: 0.85 },
      alpha: { start: 0.5, end: 0 },
      emitting: false,
    });
    this.dustEmitter.setDepth(DEPTH_LAYERS.PARTICLES + 2);

    this.muzzleLight = scene.add
      .image(0, 0, 'light_glow_warm')
      .setDepth(DEPTH_LAYERS.LIGHTING_GLOW + 2)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.75)
      .setVisible(false);

    this.laserGraphics = scene.add.graphics().setDepth(DEPTH_LAYERS.LIGHTING_GLOW - 2);
    this.fxGraphics = scene.add.graphics().setDepth(DEPTH_LAYERS.PARTICLES + 7);

    this.lockReticle = scene.add
      .image(0, 0, 'fx_target_lock')
      .setDepth(DEPTH_LAYERS.PROPS_HIGH + 2)
      .setVisible(false)
      .setAlpha(0.92);
  }

  private initWeaponStates(): void {
    this.weaponStates.clear();
    for (const w of WEAPON_CATALOG) {
      this.weaponStates.set(w.id, {
        ammo: w.magSize,
        reserve: w.reserveStart,
      });
    }
  }

  private getActiveAmmoState(): WeaponAmmoState {
    let st = this.weaponStates.get(this.activeWeapon.id);
    if (!st) {
      st = { ammo: this.activeWeapon.magSize, reserve: this.activeWeapon.reserveStart };
      this.weaponStates.set(this.activeWeapon.id, st);
    }
    return st;
  }

  setTargets(targets: DamageableTarget[]): void {
    this.targets = targets;
  }

  setUpgrades(upgrades: PlayerUpgrades): void {
    this.upgrades = upgrades;
  }

  setWeaponMods(mods: Record<string, WeaponModLevels>): void {
    this.weaponMods = mods;
    // Clamp active ammo nicely if mag expanded or keep current
    const st = this.getActiveAmmoState();
    const effMag = this.getEffectiveMagSize(this.activeWeapon);
    if (st.ammo > effMag) st.ammo = effMag;
  }

  setCharacterCombatProfile(damageMult: number, startGrenades: number, startWeaponId?: string): void {
    this.charDamageMult = damageMult;
    this.baseStartGrenades = startGrenades;
    this.grenadesLeft = startGrenades;
    if (startWeaponId) {
      const next = getWeaponById(startWeaponId);
      this.activeWeapon = next;
      const st = this.getActiveAmmoState();
      st.ammo = this.getEffectiveMagSize(next);
      this.survivor.equipWeapon(next.texture, next.muzzleLength, next.recoilKick);
    }
  }

  setBaseDamageBonus(damageMult: number, extraGrenades: number): void {
    this.shelterDamageMult = damageMult;
    this.shelterExtraGrenades = extraGrenades;
    this.grenadesLeft = this.baseStartGrenades + this.shelterExtraGrenades;
  }

  private getWeaponModMults(w: WeaponDef) {
    const m = getWeaponModLevels(this.weaponMods, w.id);
    return {
      damageMult: (1 + m.damage * 0.1) * this.shelterDamageMult,
      magMult: 1 + m.mag * 0.12,
      fireRateMult: 1 + m.fireRate * 0.09,
      reloadMult: Math.max(0.55, 1 - m.reload * 0.08),
    };
  }

  addExplosives(grenades: number, mines: number): void {
    this.grenadesLeft += grenades;
    this.minesLeft += mines;
  }

  refillAllReserves(fraction: number): void {
    for (const w of WEAPON_CATALOG) {
      const st = this.weaponStates.get(w.id);
      if (st) {
        st.reserve += Math.round(w.reserveStart * fraction);
      }
    }
  }

  topUpActiveMagazine(): void {
    const st = this.getActiveAmmoState();
    st.ammo = this.getEffectiveMagSize(this.activeWeapon);
    this.isReloading = false;
    this.reloadElapsed = 0;
  }

  private getEffectiveMagSize(w: WeaponDef): number {
    const mods = this.getWeaponModMults(w);
    return Math.max(1, Math.round(w.magSize * this.upgrades.magSizeMult * mods.magMult));
  }

  private getEffectiveReloadTime(w: WeaponDef): number {
    const mods = this.getWeaponModMults(w);
    return Math.max(0.25, w.reloadTime * this.upgrades.reloadTimeMult * mods.reloadMult);
  }

  setOnShotFired(cb: (x: number, y: number, noiseRadius: number) => void): void {
    this.onShotFired = cb;
  }

  setOnExplode(
    cb: (x: number, y: number, radius: number, damage: number, affectPlayer: boolean) => void
  ): void {
    this.onExplode = cb;
  }

  equipWeapon(id: string): void {
    const next = getWeaponById(id);
    if (next.id === this.activeWeapon.id) return;
    this.activeWeapon = next;
    this.isReloading = false;
    this.reloadElapsed = 0;
    this.fireCooldown = 0.08;
    this.survivor.equipWeapon(next.texture, next.muzzleLength, next.recoilKick);
    audioEngine.playReloadFinish();
  }

  cycleWeapon(): void {
    const idx = QUICK_SWITCH_IDS.indexOf(this.activeWeapon.id);
    const nextId = QUICK_SWITCH_IDS[(idx + 1) % QUICK_SWITCH_IDS.length];
    this.equipWeapon(nextId);
  }

  reset(): void {
    this.initWeaponStates();
    // Apply effective mag sizes after initializing weapon states
    for (const w of WEAPON_CATALOG) {
      const st = this.weaponStates.get(w.id);
      if (st) st.ammo = this.getEffectiveMagSize(w);
    }
    this.grenadesLeft = this.baseStartGrenades + this.shelterExtraGrenades;
    this.minesLeft = START_MINES;
    this.fireCooldown = 0;
    this.isReloading = false;
    this.reloadElapsed = 0;
    this.shotsFired = 0;
    this.targetsHit = 0;
    this.lockedTarget = null;
    this.manualAimAngle = null;
    this.bullets.forEach((b) => this.deactivateBullet(b));
    this.flames.forEach((f) => this.deactivateFlame(f));
    this.casings.forEach((c) => {
      c.active = false;
      c.sprite.setVisible(false);
      c.sprite.setActive(false);
    });
    this.decals.forEach((d) => d.destroy());
    this.decals = [];
    this.grenades.forEach((g) => {
      g.sprite.destroy();
      g.shadow.destroy();
    });
    this.grenades = [];
    this.mines.forEach((m) => m.sprite.destroy());
    this.mines = [];
    this.bolts = [];
    this.fxGraphics.clear();
    this.laserGraphics.clear();
    this.survivor.equipWeapon(
      this.activeWeapon.texture,
      this.activeWeapon.muzzleLength,
      this.activeWeapon.recoilKick
    );
  }

  setAimMode(mode: AimMode): void {
    this.aimMode = mode;
    if (mode === 'auto') {
      this.manualAimAngle = null;
    }
  }

  setAutoFire(enabled: boolean): void {
    this.autoFire = enabled;
  }

  getAimMode(): AimMode {
    return this.aimMode;
  }

  getAutoFire(): boolean {
    return this.autoFire;
  }

  hasLockedTarget(): boolean {
    return this.lockedTarget !== null;
  }

  getWeaponHudSnapshot(): WeaponHudSnapshot {
    const st = this.getActiveAmmoState();
    const effMag = this.getEffectiveMagSize(this.activeWeapon);
    const effReload = this.getEffectiveReloadTime(this.activeWeapon);
    return {
      id: this.activeWeapon.id,
      name: this.activeWeapon.name,
      category: this.activeWeapon.category,
      rarity: this.activeWeapon.rarity,
      ammo: st.ammo,
      magSize: effMag,
      reserve: st.reserve,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? Math.min(1, this.reloadElapsed / effReload) : 0,
      grenades: this.grenadesLeft,
      mines: this.minesLeft,
    };
  }

  startReload(): void {
    const st = this.getActiveAmmoState();
    if (this.isReloading) return;
    if (st.ammo >= this.getEffectiveMagSize(this.activeWeapon)) return;
    if (st.reserve <= 0) return;
    this.isReloading = true;
    this.reloadElapsed = 0;
    audioEngine.playReloadStart();
  }

  update(dt: number, timeMs: number, allowCombat: boolean): { aimOverrideAngle: number | null } {
    this.updateBullets(dt);
    this.updateFlames(dt);
    this.updateCasings(dt);
    this.updateGrenades(dt);
    this.updateMines(dt);
    this.renderFxOverlay(dt);

    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= dt;
      if (this.muzzleLightTimer <= 0) {
        this.muzzleLight.setVisible(false);
      }
    }

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.dryFireCooldown > 0) this.dryFireCooldown -= dt;

    if (this.isReloading) {
      this.reloadElapsed += dt;
      if (this.reloadElapsed >= this.getEffectiveReloadTime(this.activeWeapon)) {
        const st = this.getActiveAmmoState();
        const needed = this.getEffectiveMagSize(this.activeWeapon) - st.ammo;
        const load = Math.min(needed, st.reserve);
        st.ammo += load;
        st.reserve -= load;
        this.isReloading = false;
        this.reloadElapsed = 0;
        audioEngine.playReloadFinish();
      }
    }

    if (!allowCombat) {
      this.laserGraphics.clear();
      this.lockReticle.setVisible(false);
      this.lockedTarget = null;
      return { aimOverrideAngle: null };
    }

    // Consume right-thumb action taps
    if (InputSystem.consumeSwitchWeapon()) {
      this.cycleWeapon();
    }
    if (InputSystem.consumeReload()) {
      this.startReload();
    }

    // Determine aiming target or manual angle
    let aimAngle: number | null = null;
    const aimStick = InputSystem.state.aim;
    const isManualDragging = aimStick.active && aimStick.magnitude > 0.14;

    if (this.aimMode === 'auto') {
      this.lockedTarget = this.findBestTarget();
      if (isManualDragging) {
        aimAngle = aimStick.angle;
        this.manualAimAngle = aimStick.angle;
      } else if (this.lockedTarget) {
        aimAngle = Math.atan2(
          this.lockedTarget.y - this.survivor.y,
          this.lockedTarget.x - this.survivor.x
        );
        this.manualAimAngle = null;
      }
    } else {
      this.lockedTarget = null;
      if (isManualDragging) {
        aimAngle = aimStick.angle;
        this.manualAimAngle = aimStick.angle;
      } else if (this.manualAimAngle !== null) {
        aimAngle = this.manualAimAngle;
      }
    }

    if (InputSystem.consumeGrenade()) {
      this.throwGrenade(aimAngle ?? this.survivor.angle);
    }
    if (InputSystem.consumeMine()) {
      this.plantMine();
    }

    this.updateVisualGuides(timeMs, aimAngle, isManualDragging);

    // Firing condition
    const manualShoot =
      InputSystem.state.fire || (this.aimMode === 'manual' && aimStick.magnitude > 0.35);
    const autoShoot = this.aimMode === 'auto' && this.autoFire && this.lockedTarget !== null;

    if ((manualShoot || autoShoot) && this.fireCooldown <= 0 && !this.isReloading) {
      const fireAngle = aimAngle ?? this.survivor.angle;
      this.tryFire(fireAngle);
    }

    return { aimOverrideAngle: aimAngle };
  }

  private findBestTarget(): DamageableTarget | null {
    const sx = this.survivor.x;
    const sy = this.survivor.y;
    const maxRange: number = Math.min(
      Math.max(COMBAT_CONFIG.AUTO_AIM_RANGE, this.activeWeapon.range * 0.92),
      680
    );
    let best: DamageableTarget | null = null;
    let bestDist: number = maxRange;

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (!t.alive) continue;
      const d = Math.hypot(t.x - sx, t.y - sy);
      if (d > bestDist) continue;
      if (!this.collision.hasLineOfSight(sx, sy, t.x, t.y)) continue;
      best = t;
      bestDist = d;
    }
    return best;
  }

  private tryFire(baseAngle: number): void {
    const w = this.activeWeapon;
    const st = this.getActiveAmmoState();

    if (st.ammo <= 0) {
      if (st.reserve > 0) {
        this.startReload();
      } else if (this.dryFireCooldown <= 0) {
        audioEngine.playDryFire();
        this.dryFireCooldown = 0.28;
      }
      return;
    }

    const mods = this.getWeaponModMults(w);
    const totalDamageMult = this.upgrades.damageMult * this.charDamageMult * mods.damageMult;
    st.ammo--;
    this.shotsFired++;
    this.fireCooldown = 1 / (w.fireRate * this.upgrades.fireRateMult * mods.fireRateMult);

    const muzzle = this.survivor.getMuzzleWorldPosition();
    const effCritChance = Math.min(0.95, w.critChance + this.upgrades.critChanceBonus);
    const effCritMult = w.critMultiplier + this.upgrades.critMultBonus;

    if (w.projectileKind === 'flame') {
      const spreadRad = ((Math.random() - 0.5) * w.spreadDeg * Math.PI) / 180;
      const shotAngle = baseAngle + spreadRad;
      const isCrit = Math.random() < effCritChance;
      const damage = Math.round(w.damage * totalDamageMult * (isCrit ? effCritMult : 1));
      this.spawnFlame(muzzle.x, muzzle.y, shotAngle, damage, isCrit, w);
      this.survivor.triggerRecoil(baseAngle, false);
      this.muzzleLight.setTint(0xff8a2b);
      this.muzzleLight.setPosition(muzzle.x, muzzle.y);
      this.muzzleLight.setScale(1.1);
      this.muzzleLight.setAlpha(0.55);
      this.muzzleLight.setVisible(true);
      this.muzzleLightTimer = 0.08;
    } else if (w.projectileKind === 'electric') {
      this.fireTesla(muzzle.x, muzzle.y, baseAngle, w);
      this.survivor.triggerRecoil(baseAngle, true, 0x7dd3fc);
      this.muzzleLight.setTint(0x7dd3fc);
      this.muzzleLight.setPosition(muzzle.x, muzzle.y);
      this.muzzleLight.setScale(1.0);
      this.muzzleLight.setAlpha(0.85);
      this.muzzleLight.setVisible(true);
      this.muzzleLightTimer = 0.07;
    } else {
      // Ballistic (single or multi-pellet shotgun fan)
      const pellets = Math.max(1, w.pellets);
      for (let p = 0; p < pellets; p++) {
        let offsetDeg = (Math.random() - 0.5) * w.spreadDeg;
        if (pellets > 1) {
          // Evenly distribute pellets across fan plus slight jitter for punchy spread
          const frac = p / (pellets - 1) - 0.5;
          offsetDeg = frac * w.spreadDeg * 0.85 + (Math.random() - 0.5) * (w.spreadDeg * 0.25);
        }
        const shotAngle = baseAngle + (offsetDeg * Math.PI) / 180;
        const isCrit = Math.random() < effCritChance;
        const damage = Math.round(w.damage * totalDamageMult * (isCrit ? effCritMult : 1));
        this.spawnBullet(muzzle.x, muzzle.y, shotAngle, damage, isCrit, w);
      }

      if (w.category !== 'special' || w.id === 'spec_minigun') {
        this.spawnCasing(muzzle.x, muzzle.y, baseAngle);
      }
      this.survivor.triggerRecoil(baseAngle, true, w.tracerTint);
      this.muzzleLight.setTint(0xffdfa0);
      this.muzzleLight.setPosition(muzzle.x, muzzle.y);
      this.muzzleLight.setScale(w.category === 'shotgun' || w.category === 'sniper' ? 1.05 : 0.78);
      this.muzzleLight.setAlpha(0.75);
      this.muzzleLight.setVisible(true);
      this.muzzleLightTimer = 0.045;
    }

    audioEngine.playWeaponFire(w.audioProfile);
    this.onShotFired?.(this.survivor.x, this.survivor.y, w.noiseRadius);

    // Per-weapon tactile camera shake
    this.scene.cameras.main.shake(w.category === 'sniper' ? 110 : 55, w.shakeIntensity, false);

    // Auto-reload after final round in magazine
    if (st.ammo === 0 && st.reserve > 0) {
      this.startReload();
    }
  }

  private fireTesla(mx: number, my: number, aimAngle: number, w: WeaponDef): void {
    // Prefer locked target if alive and in range; otherwise closest target along aim cone
    let primary: DamageableTarget | null =
      this.lockedTarget &&
      this.lockedTarget.alive &&
      Math.hypot(this.lockedTarget.x - mx, this.lockedTarget.y - my) <= w.range
        ? this.lockedTarget
        : null;

    if (!primary) {
      let bestDist: number = w.range;
      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        if (!t.alive) continue;
        const d = Math.hypot(t.x - mx, t.y - my);
        if (d > bestDist) continue;
        const a = Math.atan2(t.y - my, t.x - mx);
        if (Math.abs(Phaser.Math.Angle.Wrap(a - aimAngle)) > 0.45) continue;
        if (!this.collision.hasLineOfSight(mx, my, t.x, t.y)) continue;
        bestDist = d;
        primary = t;
      }
    }

    if (!primary) {
      // Miss bolt straight downrange up to wall
      const endX = mx + Math.cos(aimAngle) * w.range;
      const endY = my + Math.sin(aimAngle) * w.range;
      const wall = this.collision.raycastSegment(mx, my, endX, endY);
      const tx = wall ? wall.x : endX;
      const ty = wall ? wall.y : endY;
      this.bolts.push({ points: this.buildJaggedPoints(mx, my, tx, ty, 8), life: 0, maxLife: 0.14 });
      if (wall) this.sparkEmitter.emitParticleAt(tx, ty, 6);
      return;
    }

    const hitSet = new Set<string>();
    let curr: DamageableTarget | null = primary;
    let originX = mx;
    let originY = my;
    const mods = this.getWeaponModMults(w);
    let dmg = w.damage * this.upgrades.damageMult * this.charDamageMult * mods.damageMult;
    const effCritChance = Math.min(0.95, w.critChance + this.upgrades.critChanceBonus);
    const effCritMult = w.critMultiplier + this.upgrades.critMultBonus;
    const maxChains = Math.max(1, (w.chainCount ?? 2) + 1 + this.upgrades.pierceBonus);

    for (let step = 0; step < maxChains && curr; step++) {
      hitSet.add(curr.id);
      const isCrit = Math.random() < effCritChance;
      const hitAngle = Math.atan2(curr.y - originY, curr.x - originX);
      const finalDmg = Math.round(dmg * (isCrit ? effCritMult : 1));
      curr.applyDamage(finalDmg, hitAngle, isCrit);
      this.targetsHit++;
      this.sparkEmitter.emitParticleAt(curr.x, curr.y, 7);

      this.bolts.push({
        points: this.buildJaggedPoints(originX, originY, curr.x, curr.y, 6),
        life: 0,
        maxLife: 0.16,
      });

      originX = curr.x;
      originY = curr.y;
      dmg *= 0.78;

      // Find nearest unhit zombie within chain jump range
      let nextTarget: DamageableTarget | null = null;
      let nextDist = 185;
      for (let i = 0; i < this.targets.length; i++) {
        const cand = this.targets[i];
        if (!cand.alive || hitSet.has(cand.id)) continue;
        const d = Math.hypot(cand.x - originX, cand.y - originY);
        if (d < nextDist) {
          nextDist = d;
          nextTarget = cand;
        }
      }
      curr = nextTarget;
    }
  }

  private buildJaggedPoints(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    segments: number
  ): Array<{ x: number; y: number }> {
    const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;

    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const jitter = (Math.random() - 0.5) * Math.min(24, len * 0.16);
      pts.push({
        x: x1 + dx * t + nx * jitter,
        y: y1 + dy * t + ny * jitter,
      });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  private spawnBullet(
    x: number,
    y: number,
    angle: number,
    damage: number,
    isCrit: boolean,
    w: WeaponDef
  ): void {
    const slot = this.bullets.find((b) => !b.active);
    if (!slot) return;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.angle = angle;
    slot.vx = Math.cos(angle) * w.bulletSpeed;
    slot.vy = Math.sin(angle) * w.bulletSpeed;
    slot.distTraveled = 0;
    slot.maxRange = w.range;
    slot.damage = damage;
    slot.isCrit = isCrit;
    slot.pierceLeft = Math.max(1, w.pierce + this.upgrades.pierceBonus);
    slot.hitIds.clear();

    slot.sprite.setPosition(x, y);
    slot.sprite.setRotation(angle);
    slot.sprite.setTint(isCrit ? 0xfff5b0 : w.tracerTint);
    const scaleX = w.category === 'sniper' ? 1.75 : w.category === 'shotgun' ? 0.85 : isCrit ? 1.28 : 1.05;
    const scaleY = w.category === 'sniper' ? 1.25 : isCrit ? 1.3 : 1.0;
    slot.sprite.setScale(scaleX, scaleY);
    slot.sprite.setVisible(true);
    slot.sprite.setActive(true);
  }

  private spawnFlame(
    x: number,
    y: number,
    angle: number,
    damage: number,
    isCrit: boolean,
    w: WeaponDef
  ): void {
    const slot = this.flames.find((f) => !f.active);
    if (!slot) return;

    const speed = w.bulletSpeed * (0.85 + Math.random() * 0.3);
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.angle = angle;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.life = 0;
    slot.maxLife = w.range / Math.max(160, speed);
    slot.damage = damage;
    slot.isCrit = isCrit;
    slot.pierceLeft = Math.max(1, w.pierce + this.upgrades.pierceBonus);
    slot.hitIds.clear();

    slot.sprite.setPosition(x, y);
    slot.sprite.setRotation(Math.random() * Math.PI * 2);
    slot.sprite.setScale(0.5);
    slot.sprite.setAlpha(0.95);
    slot.sprite.setTint(0xffea8a);
    slot.sprite.setVisible(true);
    slot.sprite.setActive(true);
  }

  private spawnCasing(muzzleX: number, muzzleY: number, shotAngle: number): void {
    const slot = this.casings.find((c) => !c.active);
    if (!slot) return;

    const ejectAngle = shotAngle + Math.PI * 0.55 + (Math.random() - 0.5) * 0.45;
    const speed = 75 + Math.random() * 65;
    const sx = muzzleX - Math.cos(shotAngle) * 18;
    const sy = muzzleY - Math.sin(shotAngle) * 18;

    slot.active = true;
    slot.vx = Math.cos(ejectAngle) * speed;
    slot.vy = Math.sin(ejectAngle) * speed;
    slot.spin = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 8);
    slot.life = 0;
    slot.maxLife = 1.6;

    slot.sprite.setPosition(sx, sy);
    slot.sprite.setRotation(Math.random() * Math.PI * 2);
    slot.sprite.setAlpha(0.95);
    slot.sprite.setVisible(true);
    slot.sprite.setActive(true);
  }

  private throwGrenade(angle: number): void {
    if (this.grenadesLeft <= 0) return;
    this.grenadesLeft--;
    audioEngine.playThrowGrenade();

    const sx = this.survivor.x + Math.cos(angle) * 18;
    const sy = this.survivor.y + Math.sin(angle) * 18;
    const speed = 340;

    const shadow = this.scene.add
      .ellipse(sx, sy + 4, 14, 7, 0x000000, 0.42)
      .setDepth(DEPTH_LAYERS.DECALS + 3);
    const sprite = this.scene.add
      .image(sx, sy - 8, 'prop_grenade')
      .setScale(0.95)
      .setDepth(DEPTH_LAYERS.PARTICLES + 5);

    this.grenades.push({
      sprite,
      shadow,
      x: sx,
      y: sy,
      z: 10,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      vz: 145,
      fuse: 1.05,
      spin: (Math.random() > 0.5 ? 1 : -1) * 9,
    });
  }

  private plantMine(): void {
    if (this.minesLeft <= 0) return;
    this.minesLeft--;
    audioEngine.playPlantMine();

    const mx = this.survivor.x;
    const my = this.survivor.y;
    const sprite = this.scene.add
      .image(mx, my, 'prop_mine')
      .setScale(0.9)
      .setDepth(DEPTH_LAYERS.DECALS + 4);

    this.mines.push({
      sprite,
      x: mx,
      y: my,
      armTimer: 0.6,
      blinkPhase: 0,
    });
  }

  private updateBullets(dt: number): void {
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (!b.active) continue;

      const nx = b.x + b.vx * dt;
      const ny = b.y + b.vy * dt;
      const stepDist = Math.hypot(nx - b.x, ny - b.y);

      const targetHit = this.findTargetAlongSegment(b.x, b.y, nx, ny, b.hitIds, 0);
      const wallHit = this.collision.raycastSegment(b.x, b.y, nx, ny);

      if (targetHit && (!wallHit || targetHit.t < wallHit.t)) {
        targetHit.target.applyDamage(b.damage, b.angle, b.isCrit);
        b.hitIds.add(targetHit.target.id);
        this.targetsHit++;
        this.sparkEmitter.emitParticleAt(targetHit.x, targetHit.y, b.isCrit ? 8 : 5);
        b.pierceLeft--;
        if (b.pierceLeft <= 0) {
          this.deactivateBullet(b);
          continue;
        }
        // Keep flying slightly past hit target so piercing rounds hit enemies behind
        b.x = targetHit.x;
        b.y = targetHit.y;
        b.distTraveled += stepDist * targetHit.t;
        b.sprite.setPosition(b.x, b.y);
        continue;
      }

      if (wallHit) {
        this.handleWallImpact(wallHit.x, wallHit.y, b.angle, wallHit.material);
        this.deactivateBullet(b);
        continue;
      }

      b.x = nx;
      b.y = ny;
      b.distTraveled += stepDist;
      b.sprite.setPosition(nx, ny);

      if (b.distTraveled >= b.maxRange) {
        this.deactivateBullet(b);
      }
    }
  }

  private updateFlames(dt: number): void {
    for (let i = 0; i < this.flames.length; i++) {
      const f = this.flames[i];
      if (!f.active) continue;
      f.life += dt;
      if (f.life >= f.maxLife) {
        this.deactivateFlame(f);
        continue;
      }

      const nx = f.x + f.vx * dt;
      const ny = f.y + f.vy * dt;
      const wallHit = this.collision.raycastSegment(f.x, f.y, nx, ny);
      if (wallHit) {
        this.deactivateFlame(f);
        continue;
      }

      // Check damage against zombies inside puff radius (each puff hits a target once)
      const ratio = f.life / f.maxLife;
      const extraRadius = 10 + ratio * 16;
      for (let tIdx = 0; tIdx < this.targets.length; tIdx++) {
        const t = this.targets[tIdx];
        if (!t.alive || f.hitIds.has(t.id)) continue;
        if (Math.hypot(t.x - nx, t.y - ny) <= t.radius + extraRadius) {
          t.applyDamage(f.damage, f.angle, f.isCrit);
          f.hitIds.add(t.id);
          this.targetsHit++;
          f.pierceLeft--;
          if (f.pierceLeft <= 0) break;
        }
      }

      if (f.pierceLeft <= 0) {
        this.deactivateFlame(f);
        continue;
      }

      // Soft aerodynamic drag + expansion + color shift yellow->orange->deep red
      const drag = Math.exp(-2.8 * dt);
      f.vx *= drag;
      f.vy *= drag;
      f.x = nx;
      f.y = ny;
      f.sprite.setPosition(nx, ny);
      f.sprite.setScale(0.55 + ratio * 1.45);
      f.sprite.setAlpha((1 - ratio) * 0.9);
      f.sprite.rotation += dt * 3.5;
      if (ratio < 0.35) f.sprite.setTint(0xfff08a);
      else if (ratio < 0.7) f.sprite.setTint(0xff8c2b);
      else f.sprite.setTint(0xd9381e);
    }
  }

  private updateGrenades(dt: number): void {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;

      const nx = g.x + g.vx * dt;
      const ny = g.y + g.vy * dt;
      const wall = this.collision.raycastSegment(g.x, g.y, nx, ny);
      if (wall) {
        g.vx *= -0.45;
        g.vy *= -0.45;
      } else {
        g.x = nx;
        g.y = ny;
      }

      g.vz -= 520 * dt;
      g.z += g.vz * dt;
      if (g.z <= 0) {
        g.z = 0;
        if (Math.abs(g.vz) > 45) {
          g.vz *= -0.42;
          g.vx *= 0.62;
          g.vy *= 0.62;
        } else {
          g.vz = 0;
          g.vx *= Math.exp(-5 * dt);
          g.vy *= Math.exp(-5 * dt);
        }
      }

      g.sprite.setPosition(g.x, g.y - g.z);
      g.sprite.rotation += g.spin * dt;
      g.shadow.setPosition(g.x, g.y + 4);
      const shadowScale = Math.max(0.45, 1 - g.z / 120);
      g.shadow.setScale(shadowScale);

      if (g.fuse <= 0) {
        const ex = g.x;
        const ey = g.y;
        g.sprite.destroy();
        g.shadow.destroy();
        this.grenades.splice(i, 1);
        this.onExplode?.(
          ex,
          ey,
          Math.round(GRENADE_BLAST_RADIUS * this.upgrades.blastRadiusMult),
          Math.round(GRENADE_BLAST_DAMAGE * this.upgrades.blastDamageMult),
          false
        );
      }
    }
  }

  private updateMines(dt: number): void {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.blinkPhase += dt * 7;
      if (m.armTimer > 0) {
        m.armTimer -= dt;
        continue;
      }

      // Trigger when any living zombie steps into proximity ring
      let triggered = false;
      for (let tIdx = 0; tIdx < this.targets.length; tIdx++) {
        const t = this.targets[tIdx];
        if (!t.alive) continue;
        if (Math.hypot(t.x - m.x, t.y - m.y) <= MINE_TRIGGER_RADIUS) {
          triggered = true;
          break;
        }
      }

      if (triggered) {
        const ex = m.x;
        const ey = m.y;
        m.sprite.destroy();
        this.mines.splice(i, 1);
        this.onExplode?.(
          ex,
          ey,
          Math.round(MINE_BLAST_RADIUS * this.upgrades.blastRadiusMult),
          Math.round(MINE_BLAST_DAMAGE * this.upgrades.blastDamageMult),
          false
        );
      }
    }
  }

  private renderFxOverlay(dt: number): void {
    this.fxGraphics.clear();

    // Draw proximity mine blinking armed LEDs + subtle dashed radius
    for (let i = 0; i < this.mines.length; i++) {
      const m = this.mines[i];
      const armed = m.armTimer <= 0;
      const blinkOn = Math.sin(m.blinkPhase) > 0;
      if (armed && blinkOn) {
        this.fxGraphics.fillStyle(0xff2e2e, 0.95);
        this.fxGraphics.fillCircle(m.x, m.y, 3.2);
        this.fxGraphics.lineStyle(1, 0xff4545, 0.25);
        this.fxGraphics.strokeCircle(m.x, m.y, MINE_TRIGGER_RADIUS);
      } else if (!armed) {
        this.fxGraphics.fillStyle(0xfbbf24, 0.8);
        this.fxGraphics.fillCircle(m.x, m.y, 2.5);
      }
    }

    // Draw grenade fuse indicator dot
    for (let i = 0; i < this.grenades.length; i++) {
      const g = this.grenades[i];
      if (g.fuse < 0.45 && Math.floor(g.fuse * 22) % 2 === 0) {
        this.fxGraphics.fillStyle(0xff5252, 0.9);
        this.fxGraphics.fillCircle(g.x, g.y - g.z, 3);
      }
    }

    // Draw decaying Tesla lightning arcs
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i];
      bolt.life += dt;
      if (bolt.life >= bolt.maxLife) {
        this.bolts.splice(i, 1);
        continue;
      }
      const alpha = 1 - bolt.life / bolt.maxLife;
      // Outer cyan halo
      this.fxGraphics.lineStyle(5, 0x38bdf8, alpha * 0.42);
      this.fxGraphics.beginPath();
      this.fxGraphics.moveTo(bolt.points[0].x, bolt.points[0].y);
      for (let p = 1; p < bolt.points.length; p++) {
        this.fxGraphics.lineTo(bolt.points[p].x, bolt.points[p].y);
      }
      this.fxGraphics.stroke();

      // Inner bright core
      this.fxGraphics.lineStyle(2, 0xe0f2fe, alpha);
      this.fxGraphics.beginPath();
      this.fxGraphics.moveTo(bolt.points[0].x, bolt.points[0].y);
      for (let p = 1; p < bolt.points.length; p++) {
        this.fxGraphics.lineTo(bolt.points[p].x, bolt.points[p].y);
      }
      this.fxGraphics.stroke();
    }
  }

  private findTargetAlongSegment(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    ignoreIds: Set<string>,
    extraRadius: number
  ): { target: DamageableTarget; x: number; y: number; t: number } | null {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) return null;

    let bestT = 1.0001;
    let bestTarget: DamageableTarget | null = null;

    for (let i = 0; i < this.targets.length; i++) {
      const target = this.targets[i];
      if (!target.alive || ignoreIds.has(target.id)) continue;
      const t = Phaser.Math.Clamp(((target.x - x1) * dx + (target.y - y1) * dy) / lenSq, 0, 1);
      const px = x1 + dx * t;
      const py = y1 + dy * t;
      const dist = Math.hypot(target.x - px, target.y - py);
      if (dist <= target.radius + extraRadius && t < bestT) {
        bestT = t;
        bestTarget = target;
      }
    }

    if (!bestTarget) return null;
    return {
      target: bestTarget,
      x: x1 + dx * bestT,
      y: y1 + dy * bestT,
      t: bestT,
    };
  }

  private handleWallImpact(x: number, y: number, angle: number, material: ObstacleMaterial): void {
    audioEngine.playImpact(material);
    if (material === 'metal') {
      this.sparkEmitter.emitParticleAt(x, y, 7);
    } else if (material === 'wood') {
      this.dustEmitter.emitParticleAt(x, y, 3);
      this.sparkEmitter.emitParticleAt(x, y, 2);
    } else {
      this.dustEmitter.emitParticleAt(x, y, 4);
      this.sparkEmitter.emitParticleAt(x, y, 3);
    }

    const hole = this.scene.add
      .image(x, y, 'decal_bullet_hole')
      .setRotation(angle)
      .setScale(material === 'metal' ? 0.78 : 0.92)
      .setAlpha(0.75)
      .setDepth(DEPTH_LAYERS.DECALS + 1);
    this.decals.push(hole);
    if (this.decals.length > COMBAT_CONFIG.MAX_DECALS) {
      const oldest = this.decals.shift();
      oldest?.destroy();
    }
  }

  private deactivateBullet(b: BulletInstance): void {
    b.active = false;
    b.sprite.setVisible(false);
    b.sprite.setActive(false);
  }

  private deactivateFlame(f: FlameInstance): void {
    f.active = false;
    f.sprite.setVisible(false);
    f.sprite.setActive(false);
  }

  private updateCasings(dt: number): void {
    for (let i = 0; i < this.casings.length; i++) {
      const c = this.casings[i];
      if (!c.active) continue;
      c.life += dt;
      if (c.life >= c.maxLife) {
        c.active = false;
        c.sprite.setVisible(false);
        c.sprite.setActive(false);
        continue;
      }

      const damp = Math.exp(-5.8 * dt);
      c.vx *= damp;
      c.vy *= damp;
      c.spin *= damp;
      c.sprite.x += c.vx * dt;
      c.sprite.y += c.vy * dt;
      c.sprite.rotation += c.spin * dt;
      if (c.life > c.maxLife * 0.65) {
        c.sprite.alpha = 1 - (c.life - c.maxLife * 0.65) / (c.maxLife * 0.35);
      }
    }
  }

  private updateVisualGuides(
    timeMs: number,
    aimAngle: number | null,
    isManualDragging: boolean
  ): void {
    this.laserGraphics.clear();

    if (this.lockedTarget && !isManualDragging) {
      this.lockReticle.setVisible(true);
      this.lockReticle.setPosition(this.lockedTarget.x, this.lockedTarget.y);
      this.lockReticle.setRotation(timeMs * 0.0022);
      const pulse = 1 + Math.sin(timeMs * 0.009) * 0.08;
      this.lockReticle.setScale(pulse);
    } else {
      this.lockReticle.setVisible(false);
    }

    if (aimAngle !== null && (this.aimMode === 'manual' || isManualDragging)) {
      const muzzle = this.survivor.getMuzzleWorldPosition();
      const endX = muzzle.x + Math.cos(aimAngle) * this.activeWeapon.range;
      const endY = muzzle.y + Math.sin(aimAngle) * this.activeWeapon.range;
      const wall = this.collision.raycastSegment(muzzle.x, muzzle.y, endX, endY);
      const lx = wall ? wall.x : endX;
      const ly = wall ? wall.y : endY;

      const laserColor = this.activeWeapon.projectileKind === 'electric' ? 0x38bdf8 : 0xf59e0b;
      this.laserGraphics.lineStyle(1.5, laserColor, 0.38);
      this.laserGraphics.beginPath();
      this.laserGraphics.moveTo(muzzle.x, muzzle.y);
      this.laserGraphics.lineTo(lx, ly);
      this.laserGraphics.stroke();

      this.laserGraphics.fillStyle(laserColor, 0.85);
      this.laserGraphics.fillCircle(lx, ly, 3.2);
    }
  }

  destroy(): void {
    this.bullets.forEach((b) => b.sprite.destroy());
    this.flames.forEach((f) => f.sprite.destroy());
    this.casings.forEach((c) => c.sprite.destroy());
    this.decals.forEach((d) => d.destroy());
    this.grenades.forEach((g) => {
      g.sprite.destroy();
      g.shadow.destroy();
    });
    this.mines.forEach((m) => m.sprite.destroy());
    this.sparkEmitter.destroy();
    this.dustEmitter.destroy();
    this.muzzleLight.destroy();
    this.laserGraphics.destroy();
    this.fxGraphics.destroy();
    this.lockReticle.destroy();
  }
}
