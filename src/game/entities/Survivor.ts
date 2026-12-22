import Phaser from 'phaser';
import { audioEngine } from '../core/AudioEngine';
import { COMBAT_CONFIG, DEPTH_LAYERS, SURVIVOR_CONFIG } from '../core/GameConfig';
import { InputSystem } from '../systems/InputSystem';
import type {
  AimMode,
  BaseBonuses,
  BossHudSnapshot,
  CharacterDef,
  ContainerKind,
  DynamicEventSnapshot,
  EvacuationSnapshot,
  QuestSnapshot,
  SurvivorSnapshot,
  Vector2,
  WeaponHudSnapshot,
} from '../types';

/**
 * Articulated top-down survivor character.
 * Upper body rotates toward the active aim angle (auto-lock or manual aim stick),
 * while the boots smoothly strafe in the movement direction.
 * Designed with weapon slot + recoil kickback + muzzle flash ready for Stage 4 arsenal.
 */
export class Survivor {
  private readonly scene: Phaser.Scene;
  readonly container: Phaser.GameObjects.Container;
  readonly body: Phaser.Physics.Arcade.Body;

  private readonly shadow: Phaser.GameObjects.Image;
  private readonly flashlight: Phaser.GameObjects.Image;
  private readonly visualRig: Phaser.GameObjects.Container;
  private readonly lowerRig: Phaser.GameObjects.Container;
  private readonly upperRig: Phaser.GameObjects.Container;
  private readonly leftBoot: Phaser.GameObjects.Image;
  private readonly rightBoot: Phaser.GameObjects.Image;
  private readonly leftArm: Phaser.GameObjects.Image;
  private readonly rightArm: Phaser.GameObjects.Image;
  private readonly weaponSprite: Phaser.GameObjects.Image;
  private readonly muzzleFlash: Phaser.GameObjects.Image;
  private readonly torso: Phaser.GameObjects.Image;
  private readonly head: Phaser.GameObjects.Image;

  private facingAngle = -Math.PI / 4;
  private moveAngle = -Math.PI / 4;
  private walkPhase = 0;
  private idlePhase = 0;
  private stepTimer = 0;
  private recoilOffset = 0;
  private activeMuzzleLength = 38;
  private activeRecoilKick = 6.5;
  private muzzleFlashTimer = 0;
  private dustEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;

  // Core stats scaffold
  hp: number = SURVIVOR_CONFIG.MAX_HP;
  maxHp: number = SURVIVOR_CONFIG.MAX_HP;
  armor: number = SURVIVOR_CONFIG.MAX_ARMOR;
  maxArmor: number = SURVIVOR_CONFIG.MAX_ARMOR;
  stamina: number = SURVIVOR_CONFIG.MAX_STAMINA;
  maxStamina: number = SURVIVOR_CONFIG.MAX_STAMINA;
  private staminaCooldown = 0;
  private isSprinting = false;
  private isMoving = false;
  private currentSpeed = 0;
  private exhausted = false;
  private moveSpeedMult = 1;
  private baseMaxHp: number = SURVIVOR_CONFIG.MAX_HP;
  private baseMaxArmor: number = SURVIVOR_CONFIG.MAX_ARMOR;
  private baseMaxStamina: number = SURVIVOR_CONFIG.MAX_STAMINA;
  private baseSpeedMult = 1;
  private baseTorsoTint = 0xffffff;
  private charHpBonus = 0;
  private charArmorBonus = 0;
  private charSpeedMult = 1;
  private shelterHpBonus = 0;
  private shelterArmorBonus = 0;
  private shelterStaminaBonus = 0;
  private shelterSpeedMult = 1;

  private snapshotBuffer: SurvivorSnapshot = {
    x: 0,
    y: 0,
    angle: 0,
    hp: SURVIVOR_CONFIG.MAX_HP,
    maxHp: SURVIVOR_CONFIG.MAX_HP,
    armor: SURVIVOR_CONFIG.MAX_ARMOR,
    maxArmor: SURVIVOR_CONFIG.MAX_ARMOR,
    stamina: SURVIVOR_CONFIG.MAX_STAMINA,
    maxStamina: SURVIVOR_CONFIG.MAX_STAMINA,
    isMoving: false,
    isSprinting: false,
    speed: 0,
    zoneName: 'Центральный перекрёсток',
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
  private hurtFlashTimer = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;

    // Ground contact shadow
    this.shadow = scene.add
      .image(x + 2, y + 5, 'surv_shadow')
      .setDepth(DEPTH_LAYERS.SURVIVOR_SHADOW)
      .setScale(1.05);

    // Dynamic flashlight cone aligned with weapon under-rail
    this.flashlight = scene.add
      .image(x, y, 'light_flashlight')
      .setOrigin(0.03, 0.5)
      .setDepth(DEPTH_LAYERS.LIGHTING_GLOW - 1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.68);

    // Root visual rig with decoupled lower (boots) and upper (torso/arms/gun/head) rigs
    this.visualRig = scene.add.container(0, 0);
    this.lowerRig = scene.add.container(0, 0);
    this.upperRig = scene.add.container(0, 0);

    this.leftBoot = scene.add.image(0, -8, 'surv_boot').setOrigin(0.45, 0.5);
    this.rightBoot = scene.add.image(0, 8, 'surv_boot').setOrigin(0.45, 0.5);
    this.lowerRig.add([this.leftBoot, this.rightBoot]);

    this.leftArm = scene.add.image(6, -13, 'surv_arm_left').setOrigin(0.18, 0.5);
    this.rightArm = scene.add.image(6, 11, 'surv_arm_left').setOrigin(0.18, 0.5);
    this.weaponSprite = scene.add.image(16, 4, 'gun_pistol').setOrigin(0.25, 0.5);
    this.muzzleFlash = scene.add
      .image(42, 4, 'fx_muzzle')
      .setOrigin(0.12, 0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.75)
      .setVisible(false);
    this.torso = scene.add.image(0, 0, 'surv_torso');
    this.head = scene.add.image(5, 0, 'surv_head');

    this.upperRig.add([
      this.leftArm,
      this.rightArm,
      this.weaponSprite,
      this.muzzleFlash,
      this.torso,
      this.head,
    ]);

    this.visualRig.add([this.lowerRig, this.upperRig]);

    this.container = scene.add.container(x, y, [this.visualRig]);
    this.container.setDepth(DEPTH_LAYERS.SURVIVOR);

    // Circular physics collider for smooth wall sliding
    scene.physics.add.existing(this.container);
    this.body = this.container.body as Phaser.Physics.Arcade.Body;
    const r = SURVIVOR_CONFIG.COLLIDER_RADIUS;
    this.body.setCircle(r, -r, -r);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocity(
      SURVIVOR_CONFIG.BASE_SPEED * SURVIVOR_CONFIG.SPRINT_MULTIPLIER,
      SURVIVOR_CONFIG.BASE_SPEED * SURVIVOR_CONFIG.SPRINT_MULTIPLIER
    );
    this.body.setDrag(SURVIVOR_CONFIG.DRAG, SURVIVOR_CONFIG.DRAG);

    this.dustEmitter = scene.add.particles(0, 0, 'fx_smoke', {
      lifespan: 420,
      scale: { start: 0.25, end: 0.65 },
      alpha: { start: 0.28, end: 0 },
      speed: { min: 10, max: 28 },
      emitting: false,
    });
    this.dustEmitter.setDepth(DEPTH_LAYERS.DECALS + 2);
  }

  get x(): number {
    return this.container.x;
  }

  get y(): number {
    return this.container.y;
  }

  get angle(): number {
    return this.facingAngle;
  }

  getVelocity(): { x: number; y: number } {
    return { x: this.body.velocity.x, y: this.body.velocity.y };
  }

  equipWeapon(textureKey: string, muzzleLength: number, recoilKick: number): void {
    if (this.scene.textures.exists(textureKey)) {
      this.weaponSprite.setTexture(textureKey);
    }
    this.activeMuzzleLength = muzzleLength;
    this.activeRecoilKick = recoilKick;
    this.recoilOffset = 0;
  }

  getMuzzleWorldPosition(): { x: number; y: number } {
    const cos = Math.cos(this.facingAngle);
    const sin = Math.sin(this.facingAngle);
    const lx = this.activeMuzzleLength;
    const ly = 3;
    return {
      x: this.x + cos * lx - sin * ly,
      y: this.y + sin * lx + cos * ly,
    };
  }

  triggerRecoil(shotAngle: number, showMuzzleFlash = true, flashTint = 0xffffff): void {
    this.facingAngle = shotAngle;
    this.recoilOffset = Math.max(this.recoilOffset, this.activeRecoilKick);
    if (showMuzzleFlash) {
      this.muzzleFlashTimer = 0.05;
      this.muzzleFlash.setTint(flashTint);
      this.muzzleFlash.setVisible(true);
      const scaleBoost = Phaser.Math.Clamp(0.65 + this.activeRecoilKick * 0.045, 0.65, 1.35);
      this.muzzleFlash.setScale(
        scaleBoost * (0.9 + Math.random() * 0.25),
        scaleBoost * (0.9 + Math.random() * 0.25)
      );
      this.muzzleFlash.setRotation((Math.random() - 0.5) * 0.16);
    }
  }

  setFlashlightVisible(visible: boolean): void {
    this.flashlight.setVisible(visible);
  }

  /** Armor absorbs 55% of incoming damage cleanly while intact */
  takeDamage(rawAmount: number): { died: boolean } {
    if (this.hp <= 0) return { died: true };
    let remaining = rawAmount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, Math.ceil(rawAmount * 0.55));
      this.armor = Math.max(0, this.armor - absorbed);
      remaining = Math.max(1, rawAmount - absorbed);
    }
    this.hp = Math.max(0, this.hp - remaining);
    this.hurtFlashTimer = 0.28;
    audioEngine.playPlayerHurt();

    // Quick crimson hit tint
    this.torso.setTint(0xff5a5a);
    this.head.setTint(0xff7070);
    this.scene.time.delayedCall(110, () => {
      if (this.baseTorsoTint === 0xffffff) this.torso.clearTint();
      else this.torso.setTint(this.baseTorsoTint);
      this.head.clearTint();
    });

    return { died: this.hp <= 0 };
  }

  applyCharacterProfile(char: CharacterDef): void {
    this.charHpBonus = char.maxHpBonus;
    this.charArmorBonus = char.maxArmorBonus;
    this.charSpeedMult = char.speedMult;
    this.baseTorsoTint = char.torsoTint;
    this.recomputeBaseVitals();
    if (this.baseTorsoTint === 0xffffff) this.torso.clearTint();
    else this.torso.setTint(this.baseTorsoTint);
  }

  setBaseBonuses(bonuses: BaseBonuses): void {
    this.shelterHpBonus = bonuses.maxHpBonus;
    this.shelterArmorBonus = bonuses.maxArmorBonus;
    this.shelterStaminaBonus = bonuses.maxStaminaBonus;
    this.shelterSpeedMult = bonuses.speedMult;
    this.recomputeBaseVitals();
  }

  private recomputeBaseVitals(): void {
    this.baseMaxHp = Math.max(50, SURVIVOR_CONFIG.MAX_HP + this.charHpBonus + this.shelterHpBonus);
    this.baseMaxArmor = Math.max(0, SURVIVOR_CONFIG.MAX_ARMOR + this.charArmorBonus + this.shelterArmorBonus);
    this.baseMaxStamina = SURVIVOR_CONFIG.MAX_STAMINA + this.shelterStaminaBonus;
    this.baseSpeedMult = this.charSpeedMult * this.shelterSpeedMult;
    this.maxHp = this.baseMaxHp;
    this.maxArmor = this.baseMaxArmor;
    this.maxStamina = this.baseMaxStamina;
    this.hp = this.maxHp;
    this.armor = this.maxArmor;
    this.stamina = this.maxStamina;
    this.setMoveSpeedMultiplier(this.baseSpeedMult);
  }

  setMoveSpeedMultiplier(mult: number): void {
    this.moveSpeedMult = mult;
    const maxV =
      SURVIVOR_CONFIG.BASE_SPEED * SURVIVOR_CONFIG.SPRINT_MULTIPLIER * this.moveSpeedMult;
    this.body.setMaxVelocity(maxV, maxV);
  }

  heal(amount: number): void {
    if (amount <= 0 || this.hp <= 0) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  healIfDamaged(amount: number): boolean {
    if (amount <= 0 || this.hp <= 0 || this.hp >= this.maxHp) return false;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    this.playHealBurst();
    return true;
  }

  addArmor(amount: number): void {
    if (amount <= 0) return;
    this.armor = Math.min(this.maxArmor, this.armor + amount);
  }

  playHealBurst(): void {
    const ring = this.scene.add
      .image(this.x, this.y, 'fx_level_ring')
      .setTint(0x4ade80)
      .setDepth(DEPTH_LAYERS.PARTICLES + 8)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.28)
      .setAlpha(0.85);
    this.scene.tweens.add({
      targets: ring,
      scale: 1.45,
      alpha: 0,
      duration: 380,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  upgradeMaxHp(bonus: number): void {
    this.maxHp += bonus;
    this.hp = Math.min(this.maxHp, this.hp + bonus);
  }

  upgradeMaxArmor(bonus: number): void {
    this.maxArmor += bonus;
    this.armor = Math.min(this.maxArmor, this.armor + bonus);
  }

  upgradeMaxStamina(bonus: number): void {
    this.maxStamina += bonus;
    this.stamina = Math.min(this.maxStamina, this.stamina + bonus);
  }

  playLevelUpBurst(): void {
    const ring = this.scene.add
      .image(this.x, this.y, 'fx_level_ring')
      .setDepth(DEPTH_LAYERS.PARTICLES + 8)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.32)
      .setAlpha(0.95);
    this.scene.tweens.add({
      targets: ring,
      scale: 2.1,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  reset(x: number, y: number): void {
    this.container.setPosition(x, y);
    this.body.setVelocity(0, 0);
    this.maxHp = this.baseMaxHp;
    this.maxArmor = this.baseMaxArmor;
    this.maxStamina = this.baseMaxStamina;
    this.moveSpeedMult = this.baseSpeedMult;
    const maxV = SURVIVOR_CONFIG.BASE_SPEED * SURVIVOR_CONFIG.SPRINT_MULTIPLIER * this.moveSpeedMult;
    this.body.setMaxVelocity(maxV, maxV);
    this.hp = this.maxHp;
    this.armor = this.maxArmor;
    this.stamina = this.maxStamina;
    this.exhausted = false;
    this.hurtFlashTimer = 0;
    if (this.baseTorsoTint === 0xffffff) this.torso.clearTint();
    else this.torso.setTint(this.baseTorsoTint);
    this.head.clearTint();
    this.syncAttachments();
  }

  update(dt: number, allowInput: boolean, aimOverrideAngle: number | null = null): void {
    if (this.hurtFlashTimer > 0) {
      this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
    }
    const move = InputSystem.state.move;
    const wantSprint = InputSystem.state.sprint && !InputSystem.state.fire;

    if (this.staminaCooldown > 0) {
      this.staminaCooldown = Math.max(0, this.staminaCooldown - dt);
    }

    const canMoveInput = allowInput && move.active && move.magnitude > 0.08;
    const canSprint = canMoveInput && wantSprint && !this.exhausted && this.stamina > 1;
    this.isSprinting = canSprint;

    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - SURVIVOR_CONFIG.STAMINA_DRAIN_PER_SEC * dt);
      this.staminaCooldown = SURVIVOR_CONFIG.STAMINA_REGEN_DELAY;
      if (this.stamina <= 0.5) this.exhausted = true;
    } else if (this.staminaCooldown <= 0) {
      this.stamina = Math.min(this.maxStamina, this.stamina + SURVIVOR_CONFIG.STAMINA_REGEN_PER_SEC * dt);
      if (this.exhausted && this.stamina >= 25) this.exhausted = false;
    }

    // Smooth locomotion velocity
    if (canMoveInput) {
      const targetSpeed =
        SURVIVOR_CONFIG.BASE_SPEED *
        this.moveSpeedMult *
        move.magnitude *
        (this.isSprinting ? SURVIVOR_CONFIG.SPRINT_MULTIPLIER : 1);
      const targetVx = Math.cos(move.angle) * targetSpeed;
      const targetVy = Math.sin(move.angle) * targetSpeed;

      const accelFactor = 1 - Math.exp(-14 * dt);
      this.body.setVelocity(
        Phaser.Math.Linear(this.body.velocity.x, targetVx, accelFactor),
        Phaser.Math.Linear(this.body.velocity.y, targetVy, accelFactor)
      );

      const moveDiff = Phaser.Math.Angle.Wrap(move.angle - this.moveAngle);
      this.moveAngle += moveDiff * Math.min(1, 14 * dt);
    } else {
      const damp = Math.exp(-14 * dt);
      const vx = this.body.velocity.x * damp;
      const vy = this.body.velocity.y * damp;
      if (Math.hypot(vx, vy) < 4) this.body.setVelocity(0, 0);
      else this.body.setVelocity(vx, vy);
    }

    // Upper body aiming angle: aim lock / manual stick takes priority over movement
    const desiredFacing =
      aimOverrideAngle !== null ? aimOverrideAngle : canMoveInput ? move.angle : this.facingAngle;
    const faceDiff = Phaser.Math.Angle.Wrap(desiredFacing - this.facingAngle);
    const turnSpeed = aimOverrideAngle !== null ? 20 : 13;
    this.facingAngle += faceDiff * Math.min(1, turnSpeed * dt);

    // Recoil & muzzle flash decay
    if (this.recoilOffset > 0) {
      this.recoilOffset = Math.max(0, this.recoilOffset - 38 * dt);
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleFlash.setVisible(false);
      }
    }

    const speed = Math.hypot(this.body.velocity.x, this.body.velocity.y);
    this.currentSpeed = speed;
    this.isMoving = speed > 18;

    this.updateAnimation(dt, speed);
    this.syncAttachments();
  }

  private updateAnimation(dt: number, speed: number): void {
    this.lowerRig.setRotation(this.moveAngle);
    this.upperRig.setRotation(this.facingAngle);

    if (this.isMoving) {
      const rate = this.isSprinting ? 14.5 : 10.2;
      const norm = Math.min(1.3, speed / SURVIVOR_CONFIG.BASE_SPEED);
      this.walkPhase += dt * rate * Math.max(0.55, norm);

      const stride = Math.sin(this.walkPhase);
      const bob = Math.abs(Math.cos(this.walkPhase));

      this.leftBoot.setPosition(stride * 9.5, -8.5);
      this.rightBoot.setPosition(-stride * 9.5, 8.5);

      const leanScale = 1 + bob * 0.03 + (this.isSprinting ? 0.03 : 0);
      this.torso.setScale(leanScale, 1 - bob * 0.02);
      this.head.setPosition(5 + (this.isSprinting ? 2 : 0) - this.recoilOffset * 0.25, stride * 0.6);

      // Footstep foley & subtle dust puff
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = this.isSprinting
          ? SURVIVOR_CONFIG.STEP_INTERVAL_SPRINT
          : SURVIVOR_CONFIG.STEP_INTERVAL_WALK;
        audioEngine.playFootstep(this.isSprinting, true);
        if (this.dustEmitter) {
          const backX = this.x - Math.cos(this.moveAngle) * 10;
          const backY = this.y - Math.sin(this.moveAngle) * 10;
          this.dustEmitter.emitParticleAt(backX, backY, this.isSprinting ? 2 : 1);
        }
      }
    } else {
      this.idlePhase += dt * 2.2;
      const breath = Math.sin(this.idlePhase);
      this.leftBoot.setPosition(Phaser.Math.Linear(this.leftBoot.x, 1, 0.2), -8);
      this.rightBoot.setPosition(Phaser.Math.Linear(this.rightBoot.x, -1, 0.2), 8);
      this.torso.setScale(1 + breath * 0.018, 1 + breath * 0.014);
      this.head.setPosition(5 - this.recoilOffset * 0.25, 0);
      this.stepTimer = 0.08;
    }

    // Two-handed tactical shooting stance with recoil kickback
    const rx = this.recoilOffset;
    this.leftArm.setPosition(7 - rx * 0.6, -12);
    this.leftArm.setRotation(0.55);
    this.rightArm.setPosition(7 - rx * 0.75, 11);
    this.rightArm.setRotation(-0.28);
    this.weaponSprite.setPosition(16 - rx, 3);
    this.muzzleFlash.setPosition(this.activeMuzzleLength + 2 - rx * 0.5, 3);
  }

  private syncAttachments(): void {
    this.shadow.setPosition(this.x + 2, this.y + 5);
    this.shadow.setScale((this.isMoving ? 0.96 : 1.0) * 1.05);

    const cos = Math.cos(this.facingAngle);
    const sin = Math.sin(this.facingAngle);
    const fx = this.x + cos * 30 - sin * 6;
    const fy = this.y + sin * 30 + cos * 6;
    this.flashlight.setPosition(fx, fy);
    this.flashlight.setRotation(this.facingAngle);
  }

  getSnapshot(
    zoneName: string,
    weapon: WeaponHudSnapshot,
    aimMode: AimMode,
    autoFire: boolean,
    hasLockedTarget: boolean,
    shotsFired: number,
    targetsHit: number,
    kills: number,
    aliveZombies: number,
    wave: number,
    timeSurvived: number,
    level: number,
    xp: number,
    xpToNext: number,
    pendingLevelUps: number,
    upgradesCount: number,
    money: number,
    medkits: number,
    scrap: number,
    openedContainers: number,
    totalContainers: number,
    nearbyContainerLabel: string | null,
    containers?: Array<{ x: number; y: number; kind: ContainerKind }>,
    enemies?: Array<{ x: number; y: number }>,
    quests?: QuestSnapshot[],
    questBeacons?: Vector2[],
    activeEvent?: DynamicEventSnapshot | null,
    evacuation?: EvacuationSnapshot,
    boss?: BossHudSnapshot | null,
    districtName?: string,
    sectorLabel?: string
  ): SurvivorSnapshot {
    const s = this.snapshotBuffer;
    s.x = this.x;
    s.y = this.y;
    s.angle = this.facingAngle;
    s.hp = this.hp;
    s.maxHp = this.maxHp;
    s.armor = this.armor;
    s.maxArmor = this.maxArmor;
    s.stamina = this.stamina;
    s.maxStamina = this.maxStamina;
    s.isMoving = this.isMoving;
    s.isSprinting = this.isSprinting;
    s.speed = this.currentSpeed;
    s.zoneName = zoneName;
    s.weapon = weapon;
    s.aimMode = aimMode;
    s.autoFire = autoFire;
    s.hasLockedTarget = hasLockedTarget;
    s.shotsFired = shotsFired;
    s.targetsHit = targetsHit;
    s.kills = kills;
    s.aliveZombies = aliveZombies;
    s.wave = wave;
    s.timeSurvived = timeSurvived;
    s.damageFlash = Math.min(1, this.hurtFlashTimer / 0.28);
    s.level = level;
    s.xp = xp;
    s.xpToNext = xpToNext;
    s.pendingLevelUps = pendingLevelUps;
    s.upgradesCount = upgradesCount;
    s.money = money;
    s.medkits = medkits;
    s.scrap = scrap;
    s.openedContainers = openedContainers;
    s.totalContainers = totalContainers;
    s.nearbyContainerLabel = nearbyContainerLabel;
    s.containers = containers;
    s.enemies = enemies;
    s.quests = quests;
    s.questBeacons = questBeacons;
    s.activeEvent = activeEvent;
    s.evacuation = evacuation;
    s.boss = boss;
    s.districtName = districtName;
    s.sectorLabel = sectorLabel;
    return s;
  }

  destroy(): void {
    this.dustEmitter?.destroy();
    this.shadow.destroy();
    this.flashlight.destroy();
    this.container.destroy();
  }
}
