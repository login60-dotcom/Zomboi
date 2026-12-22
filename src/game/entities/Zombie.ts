import Phaser from 'phaser';
import { audioEngine } from '../core/AudioEngine';
import { DEPTH_LAYERS, ZOMBIE_ARCHETYPES, type ZombieArchetypeStats } from '../core/GameConfig';
import type { CollisionSystem } from '../systems/CollisionSystem';
import type { DamageableTarget, ZombieKind } from '../types';

type AiState = 'wander' | 'chase' | 'windup' | 'recover';

export interface ZombieCallbacks {
  onHitPlayer: (damage: number, sourceX: number, sourceY: number) => void;
  onKilled: (zombie: Zombie) => void;
  onExplode: (zombie: Zombie, radius: number, damage: number) => void;
  onBloodSplatter: (x: number, y: number, color: number, scale: number) => void;
  onSpitBolt?: (x: number, y: number, angle: number, damage: number) => void;
  onScream?: (x: number, y: number) => void;
  onBossSlam?: (x: number, y: number, radius: number, damage: number) => void;
}

/**
 * Autonomous undead entity with wall-avoiding whisker steering,
 * separation/flanking, gunshot noise alerts, hit reactions,
 * attack wind-up telegraphs, and bomber volatile detonations.
 */
export class Zombie implements DamageableTarget {
  readonly id: string;
  readonly kind: ZombieKind;
  readonly stats: ZombieArchetypeStats;
  readonly sprite: Phaser.GameObjects.Image;
  readonly shadow: Phaser.GameObjects.Image;
  readonly body: Phaser.Physics.Arcade.Body;
  readonly radius: number;

  private readonly scene: Phaser.Scene;
  private readonly collision: CollisionSystem;
  private readonly callbacks: ZombieCallbacks;
  private readonly hpBg: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;

  hp: number;
  readonly maxHp: number;
  alive = true;

  private aiState: AiState = 'wander';
  private facingAngle = 0;
  private movePhase = Math.random() * Math.PI * 2;
  private attackTimer = 0;
  private windupTimer = 0;
  private wanderAngle = Math.random() * Math.PI * 2;
  private wanderTimer = 1 + Math.random() * 2.5;
  private lastKnownTarget: { x: number; y: number } | null = null;
  private steerBias = Math.random() > 0.5 ? 1 : -1;
  private flankOffset = (Math.random() - 0.5) * 0.42;
  private knockVx = 0;
  private knockVy = 0;
  private flashTimer = 0;
  private groanTimer = 2 + Math.random() * 7;
  private hpHideTimer = 0;
  private fuseTimer = 0;
  private specialTimer = 2.8 + Math.random() * 1.8;

  constructor(
    scene: Phaser.Scene,
    collision: CollisionSystem,
    callbacks: ZombieCallbacks,
    id: string,
    kind: ZombieKind,
    x: number,
    y: number,
    hpScale = 1
  ) {
    this.scene = scene;
    this.collision = collision;
    this.callbacks = callbacks;
    this.id = id;
    this.kind = kind;
    this.stats = ZOMBIE_ARCHETYPES[kind];
    this.radius = this.stats.radius;
    this.maxHp = Math.round(this.stats.hp * hpScale);
    this.hp = this.maxHp;

    this.shadow = scene.add
      .image(x + 2, y + 5, 'surv_shadow')
      .setDepth(DEPTH_LAYERS.SURVIVOR_SHADOW - 1)
      .setScale(this.stats.scale * (kind === 'brute' ? 1.25 : kind === 'crawler' ? 0.85 : 0.96));

    this.sprite = scene.add
      .image(x, y, this.stats.texture)
      .setDepth(DEPTH_LAYERS.SURVIVOR - 2)
      .setScale(this.stats.scale);

    scene.physics.add.existing(this.sprite);
    this.body = this.sprite.body as Phaser.Physics.Arcade.Body;
    const halfW = this.sprite.width / 2;
    const halfH = this.sprite.height / 2;
    this.body.setCircle(this.radius, halfW - this.radius, halfH - this.radius);
    this.body.setCollideWorldBounds(true);
    this.body.setBounce(0.05);

    this.hpBg = scene.add
      .rectangle(x, y - 26, 30, 4, 0x0d0f12, 0.82)
      .setDepth(DEPTH_LAYERS.PROPS_HIGH + 3)
      .setVisible(false);
    this.hpFill = scene.add
      .rectangle(x - 14, y - 26, 28, 2.5, 0xef4444, 0.95)
      .setOrigin(0, 0.5)
      .setDepth(DEPTH_LAYERS.PROPS_HIGH + 4)
      .setVisible(false);
  }

  get x(): number {
    return this.sprite.x;
  }

  get y(): number {
    return this.sprite.y;
  }

  alertTo(tx: number, ty: number): void {
    if (!this.alive) return;
    this.lastKnownTarget = { x: tx, y: ty };
    if (this.aiState === 'wander') {
      this.aiState = 'chase';
    }
  }

  applyDamage(rawAmount: number, hitAngle: number, isCrit: boolean): void {
    if (!this.alive) return;

    const armorReduction = this.stats.armor ?? 0;
    const amount = Math.max(1, Math.round(rawAmount * (1 - armorReduction)));
    this.hp = Math.max(0, this.hp - amount);

    // Hit SFX differentiated for armored vs fleshy zombies
    if (armorReduction > 0 && Math.random() < 0.6) {
      audioEngine.playImpact('metal');
    } else {
      audioEngine.playFleshHit(isCrit);
    }
    audioEngine.playHitMarker(isCrit);

    // Alert zombie immediately when shot
    this.aiState = 'chase';

    // White/gold hit flash
    this.flashTimer = 0.085;
    this.sprite.setTint(isCrit ? 0xffe082 : 0xffffff);
    this.sprite.setTintFill();

    // Directional knockback impulse scaled by resistance
    const kbForce = (185 + (isCrit ? 70 : 0)) * (1 - this.stats.knockbackResist);
    this.knockVx += Math.cos(hitAngle) * kbForce;
    this.knockVy += Math.sin(hitAngle) * kbForce;

    // Show mini health bar briefly
    this.hpBg.setVisible(true);
    this.hpFill.setVisible(true);
    this.hpFill.width = Math.max(0, (this.hp / this.maxHp) * 28);
    this.hpHideTimer = 3.0;

    // Floating damage text & blood droplet
    this.spawnDamageText(amount, isCrit);
    this.callbacks.onBloodSplatter(
      this.x + Math.cos(hitAngle) * 10,
      this.y + Math.sin(hitAngle) * 10,
      this.stats.tintBlood,
      isCrit ? 0.65 : 0.42
    );

    if (this.hp <= 0) {
      this.die(hitAngle);
    }
  }

  private die(hitAngle: number): void {
    this.alive = false;
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
    this.body.enable = false;
    this.sprite.clearTint();

    if (this.kind === 'bomber') {
      this.callbacks.onExplode(
        this,
        this.stats.explosionRadius ?? 120,
        this.stats.explosionDamage ?? 40
      );
      this.callbacks.onKilled(this);
      this.destroy();
      return;
    }

    this.callbacks.onBloodSplatter(this.x, this.y, this.stats.tintBlood, 0.95);
    this.callbacks.onKilled(this);

    // Quick slump-back collapse animation
    this.scene.tweens.add({
      targets: this.sprite,
      x: this.x + Math.cos(hitAngle) * 12,
      y: this.y + Math.sin(hitAngle) * 12,
      alpha: 0,
      scaleX: this.stats.scale * 0.9,
      scaleY: this.stats.scale * 0.85,
      duration: 280,
      ease: 'Quad.easeOut',
      onComplete: () => this.destroy(),
    });
    this.scene.tweens.add({
      targets: this.shadow,
      alpha: 0,
      duration: 220,
    });
  }

  private spawnDamageText(amount: number, isCrit: boolean): void {
    const label = isCrit ? `${amount}!` : `${amount}`;
    const text = this.scene.add
      .text(this.x + (Math.random() - 0.5) * 12, this.y - 20, label, {
        fontFamily: 'Oswald, sans-serif',
        fontSize: isCrit ? '16px' : '13px',
        color: isCrit ? '#fbbf24' : '#f1f5f9',
        stroke: '#0b0d10',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH_LAYERS.PARTICLES + 10);

    this.scene.tweens.add({
      targets: text,
      y: text.y - 24,
      alpha: 0,
      duration: 500,
      ease: 'Cubic.easeOut',
      onComplete: () => text.destroy(),
    });
  }

  update(
    dt: number,
    timeMs: number,
    playerX: number,
    playerY: number,
    neighbors: Zombie[]
  ): void {
    if (!this.alive) return;

    // Flash decay
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.sprite.clearTint();
      }
    }

    // Bomber volatile pulse telegraph
    if (this.kind === 'bomber' && this.aiState === 'chase') {
      const pulse = Math.sin(timeMs * 0.015) > 0.35;
      if (this.flashTimer <= 0) {
        if (pulse) this.sprite.setTint(0xffb74d);
        else this.sprite.clearTint();
      }
    }

    // Mini health bar fade
    if (this.hpHideTimer > 0) {
      this.hpHideTimer -= dt;
      if (this.hpHideTimer <= 0) {
        this.hpBg.setVisible(false);
        this.hpFill.setVisible(false);
      }
    }

    // Knockback damping
    const kbDamp = Math.exp(-9.5 * dt);
    this.knockVx *= kbDamp;
    this.knockVy *= kbDamp;
    if (Math.hypot(this.knockVx, this.knockVy) < 3) {
      this.knockVx = 0;
      this.knockVy = 0;
    }

    if (this.attackTimer > 0) this.attackTimer -= dt;

    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const distToPlayer = Math.hypot(dx, dy);
    const hasLOS =
      distToPlayer < this.stats.detectRange + 80 &&
      this.collision.hasLineOfSight(this.x, this.y, playerX, playerY);

    // Subtle periodic ambient groans when nearby
    if (distToPlayer < 420) {
      this.groanTimer -= dt;
      if (this.groanTimer <= 0) {
        this.groanTimer = 4.5 + Math.random() * 6.5;
        if (Math.random() < 0.45) {
          audioEngine.playZombieGroan();
        }
      }
    }

    // State transitions
    if (hasLOS && distToPlayer <= this.stats.detectRange) {
      this.aiState = this.aiState === 'windup' || this.aiState === 'recover' ? this.aiState : 'chase';
      this.lastKnownTarget = { x: playerX, y: playerY };
    } else if (distToPlayer <= 165) {
      // Close hearing proximity
      this.aiState = this.aiState === 'windup' || this.aiState === 'recover' ? this.aiState : 'chase';
      this.lastKnownTarget = { x: playerX, y: playerY };
    }

    // Bomber proximity detonation fuse
    if (this.kind === 'bomber' && distToPlayer <= this.stats.attackRange + 14) {
      this.fuseTimer += dt;
      this.body.setVelocity(this.knockVx * 0.4, this.knockVy * 0.4);
      this.sprite.setScale(this.stats.scale * (1 + this.fuseTimer * 0.35));
      if (this.fuseTimer >= 0.48) {
        this.die(Math.atan2(dy, dx));
        return;
      }
      this.syncVisuals();
      return;
    }

    // Special abilities for ranged spitters, screamers & bosses
    if (this.aiState === 'chase' && hasLOS) {
      this.specialTimer -= dt;
      const aimAngle = Math.atan2(dy, dx);

      if (this.kind === 'spitter' && distToPlayer <= 340 && distToPlayer >= 90 && this.specialTimer <= 0) {
        this.specialTimer = 2.6 + Math.random() * 0.8;
        this.facingAngle = aimAngle;
        this.callbacks.onSpitBolt?.(this.x + Math.cos(aimAngle) * 18, this.y + Math.sin(aimAngle) * 18, aimAngle, this.stats.damage);
      } else if (this.kind === 'screamer' && distToPlayer <= 320 && this.specialTimer <= 0) {
        this.specialTimer = 7.5;
        this.callbacks.onScream?.(this.x, this.y);
      } else if (this.kind === 'boss_juggernaut' && distToPlayer <= 130 && this.specialTimer <= 0) {
        this.specialTimer = 4.6;
        this.callbacks.onBossSlam?.(this.x, this.y, 138, 26);
      } else if (this.kind === 'boss_abomination' && distToPlayer <= 380 && this.specialTimer <= 0) {
        this.specialTimer = 3.2;
        this.facingAngle = aimAngle;
        [-0.22, 0, 0.22].forEach((off) => {
          this.callbacks.onSpitBolt?.(
            this.x + Math.cos(aimAngle + off) * 24,
            this.y + Math.sin(aimAngle + off) * 24,
            aimAngle + off,
            16
          );
        });
      }
    }

    let moveVx = 0;
    let moveVy = 0;

    if (this.aiState === 'windup') {
      this.windupTimer -= dt;
      const aimAngle = Math.atan2(dy, dx);
      this.facingAngle = aimAngle;
      // Telegraph lunge windup scale
      this.sprite.setScale(this.stats.scale * 1.07, this.stats.scale * 0.94);

      if (this.windupTimer <= 0) {
        this.sprite.setScale(this.stats.scale);
        if (distToPlayer <= this.stats.attackRange + 18) {
          this.callbacks.onHitPlayer(this.stats.damage, this.x, this.y);
        }
        this.attackTimer = this.stats.attackCooldown;
        this.aiState = 'recover';
      }
    } else if (this.aiState === 'recover') {
      if (this.attackTimer <= this.stats.attackCooldown * 0.55) {
        this.aiState = 'chase';
      }
    } else if (this.aiState === 'chase') {
      const target = hasLOS
        ? { x: playerX, y: playerY }
        : this.lastKnownTarget ?? { x: playerX, y: playerY };

      const tdx = target.x - this.x;
      const tdy = target.y - this.y;
      const tDist = Math.hypot(tdx, tdy);

      if (this.kind === 'spitter' && hasLOS && distToPlayer < 210 && distToPlayer > 110) {
        // Hold firing line at comfortable mid-range
        this.facingAngle = Math.atan2(dy, dx);
      } else if (hasLOS && this.kind !== 'spitter' && distToPlayer <= this.stats.attackRange && this.attackTimer <= 0) {
        this.aiState = 'windup';
        this.windupTimer = 0.24;
      } else if (!hasLOS && tDist < 28) {
        // Reached last known gunshot/sight position without finding player
        this.lastKnownTarget = null;
        this.aiState = 'wander';
      } else {
        const directAngle = Math.atan2(tdy, tdx);
        const steeredAngle = this.computeObstacleAvoidanceAngle(
          directAngle + (distToPlayer > 140 ? this.flankOffset * 0.5 : 0)
        );
        const sep = this.computeSeparation(neighbors);
        const fx = Math.cos(steeredAngle) + sep.x * 0.65;
        const fy = Math.sin(steeredAngle) + sep.y * 0.65;
        const finalAngle = Math.atan2(fy, fx);

        moveVx = Math.cos(finalAngle) * this.stats.speed;
        moveVy = Math.sin(finalAngle) * this.stats.speed;
        const diff = Phaser.Math.Angle.Wrap(finalAngle - this.facingAngle);
        this.facingAngle += diff * Math.min(1, 8.5 * dt);
      }
    } else {
      // Idle shambling wander
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = 2 + Math.random() * 3.2;
        this.wanderAngle = Math.random() * Math.PI * 2;
      }
      const steered = this.computeObstacleAvoidanceAngle(this.wanderAngle);
      const speed = this.stats.speed * 0.34;
      moveVx = Math.cos(steered) * speed;
      moveVy = Math.sin(steered) * speed;
      const diff = Phaser.Math.Angle.Wrap(steered - this.facingAngle);
      this.facingAngle += diff * Math.min(1, 4.5 * dt);
    }

    this.body.setVelocity(moveVx + this.knockVx, moveVy + this.knockVy);

    // Subtle shambling wobble animation
    const spd = Math.hypot(moveVx, moveVy);
    if (spd > 12) {
      this.movePhase += dt * (this.kind === 'runner' ? 12 : 6.2);
      const wobble = Math.sin(this.movePhase) * (this.kind === 'crawler' ? 0.14 : 0.08);
      this.sprite.setRotation(this.facingAngle + wobble);
    } else {
      this.sprite.setRotation(this.facingAngle);
    }

    this.syncVisuals();
  }

  /**
   * Whisker-raycast steering so zombies actively skirt around buildings,
   * vehicles, and barricades instead of stalling against flat walls.
   */
  private computeObstacleAvoidanceAngle(desiredAngle: number): number {
    const probeLen = 58 + this.radius;
    const hitCenter = this.collision.raycastSegment(
      this.x,
      this.y,
      this.x + Math.cos(desiredAngle) * probeLen,
      this.y + Math.sin(desiredAngle) * probeLen
    );
    if (!hitCenter) return desiredAngle;

    const offsets = [0.62, 1.15, 1.65];
    for (let i = 0; i < offsets.length; i++) {
      const off = offsets[i];
      const a1 = desiredAngle + off * this.steerBias;
      const a2 = desiredAngle - off * this.steerBias;
      const h1 = this.collision.raycastSegment(
        this.x,
        this.y,
        this.x + Math.cos(a1) * probeLen,
        this.y + Math.sin(a1) * probeLen
      );
      if (!h1) return a1;

      const h2 = this.collision.raycastSegment(
        this.x,
        this.y,
        this.x + Math.cos(a2) * probeLen,
        this.y + Math.sin(a2) * probeLen
      );
      if (!h2) {
        this.steerBias = -this.steerBias;
        return a2;
      }
    }

    return desiredAngle + 1.57 * this.steerBias;
  }

  private computeSeparation(neighbors: Zombie[]): { x: number; y: number } {
    let sx = 0;
    let sy = 0;
    const minSpace = this.radius * 2 + 8;

    for (let i = 0; i < neighbors.length; i++) {
      const other = neighbors[i];
      if (other === this || !other.alive) continue;
      const dx = this.x - other.x;
      const dy = this.y - other.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < minSpace) {
        const push = (minSpace - d) / minSpace;
        sx += (dx / d) * push;
        sy += (dy / d) * push;
      }
    }
    return { x: sx, y: sy };
  }

  private syncVisuals(): void {
    this.shadow.setPosition(this.x + 2, this.y + 5);
    this.hpBg.setPosition(this.x, this.y - this.radius - 14);
    this.hpFill.setPosition(this.x - 14, this.y - this.radius - 14);
  }

  private destroyed = false;

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.tweens.killTweensOf(this.sprite);
    this.scene.tweens.killTweensOf(this.shadow);
    this.shadow.destroy();
    this.hpBg.destroy();
    this.hpFill.destroy();
    this.sprite.destroy();
  }
}
