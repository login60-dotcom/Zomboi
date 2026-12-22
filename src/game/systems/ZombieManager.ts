import Phaser from 'phaser';
import { audioEngine } from '../core/AudioEngine';
import { DEPTH_LAYERS, ZOMBIE_CONFIG } from '../core/GameConfig';
import { Zombie } from '../entities/Zombie';
import type { BossHudSnapshot, MapDistrictData, Vector2, ZombieKind } from '../types';
import type { CollisionSystem } from './CollisionSystem';

export interface HordeEvents {
  onPlayerDamaged: (damage: number, sourceX: number, sourceY: number) => void;
  onZombieKilled?: (zombie: Zombie) => void;
  onBossKilled?: (boss: Zombie) => void;
}

interface AcidBolt {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  age: number;
  sprite: Phaser.GameObjects.Image;
}

/**
 * Directs zombie spawning, wave pacing, static wall collision bindings,
 * gunshot noise propagation, bomber explosions, and capped gore decals.
 */
export class ZombieManager {
  private readonly scene: Phaser.Scene;
  private readonly collision: CollisionSystem;
  private readonly map: MapDistrictData;
  private readonly events: HordeEvents;

  readonly zombies: Zombie[] = [];
  private bloodDecals: Phaser.GameObjects.Image[] = [];
  private acidBolts: AcidBolt[] = [];
  private idCounter = 0;
  private spawnTimer = 2.2;
  private waveTimer = 0;
  private lastPlayerX = 0;
  private lastPlayerY = 0;
  private sectorHpScale = 1.0;
  private bossWaveStart = 3;
  private spawnedBossWaves = new Set<number>();

  kills = 0;
  wave = 1;

  // Hand-picked avenue spawn anchors well clear of buildings
  private readonly spawnAnchors: Vector2[] = [
    { x: 1200, y: 270 },
    { x: 1200, y: 1540 },
    { x: 355, y: 900 },
    { x: 2055, y: 900 },
    { x: 355, y: 270 },
    { x: 2055, y: 270 },
    { x: 355, y: 1530 },
    { x: 2055, y: 1530 },
    { x: 740, y: 900 },
    { x: 1680, y: 900 },
    { x: 760, y: 580 },
    { x: 1650, y: 1220 },
  ];

  constructor(
    scene: Phaser.Scene,
    collision: CollisionSystem,
    map: MapDistrictData,
    events: HordeEvents,
    sectorHpScale = 1.0,
    bossWaveStart = 3
  ) {
    this.scene = scene;
    this.collision = collision;
    this.map = map;
    this.events = events;
    this.sectorHpScale = sectorHpScale;
    this.bossWaveStart = bossWaveStart;

    for (let i = 0; i < 20; i++) {
      const sprite = scene.add
        .image(0, 0, 'fx_acid_bolt')
        .setVisible(false)
        .setActive(false)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(DEPTH_LAYERS.PARTICLES + 4);
      this.acidBolts.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        damage: 12,
        age: 0,
        sprite,
      });
    }
  }

  populateInitialHorde(playerX: number, playerY: number): void {
    this.lastPlayerX = playerX;
    this.lastPlayerY = playerY;
    const count = ZOMBIE_CONFIG.INITIAL_SPAWN_COUNT;
    for (let i = 0; i < count; i++) {
      const kind = this.pickZombieKind(i < 7 ? 1 : this.wave);
      this.spawnOne(playerX, playerY, kind);
    }
  }

  notifyGunshot(x: number, y: number, radius: number = ZOMBIE_CONFIG.GUNSHOT_ALERT_RADIUS): void {
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;
      if (Math.hypot(z.x - x, z.y - y) <= radius) {
        z.alertTo(x, y);
      }
    }
  }

  private pickZombieKind(wave: number): ZombieKind {
    const r = Math.random();
    if (wave <= 1) {
      if (r < 0.5) return 'walker';
      if (r < 0.72) return 'runner';
      if (r < 0.85) return 'crawler';
      if (r < 0.93) return 'spitter';
      return 'brute';
    }
    if (r < 0.28) return 'walker';
    if (r < 0.46) return 'runner';
    if (r < 0.57) return 'crawler';
    if (r < 0.67) return 'brute';
    if (r < 0.76) return 'armored';
    if (r < 0.85) return 'bomber';
    if (r < 0.93) return 'spitter';
    return 'screamer';
  }

  private spawnOne(playerX: number, playerY: number, kind: ZombieKind): void {
    if (this.zombies.length >= ZOMBIE_CONFIG.MAX_ACTIVE) return;

    // Choose a street anchor far enough from the player and never inside walls
    const candidates = this.spawnAnchors.filter((a) => {
      const d = Math.hypot(a.x - playerX, a.y - playerY);
      return d >= ZOMBIE_CONFIG.MIN_SPAWN_DIST;
    });

    const anchor =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : this.spawnAnchors[Math.floor(Math.random() * this.spawnAnchors.length)];

    const jitterX = (Math.random() - 0.5) * 90;
    const jitterY = (Math.random() - 0.5) * 90;
    const sx = Phaser.Math.Clamp(anchor.x + jitterX, 80, this.map.worldWidth - 80);
    const sy = Phaser.Math.Clamp(anchor.y + jitterY, 80, this.map.worldHeight - 80);

    const hpScale = (1 + (this.wave - 1) * 0.14) * this.sectorHpScale;
    const z = new Zombie(
      this.scene,
      this.collision,
      {
        onHitPlayer: (dmg, px, py) => this.events.onPlayerDamaged(dmg, px, py),
        onKilled: (killed) => {
          this.kills++;
          this.events.onZombieKilled?.(killed);
          if (killed.stats.isBoss) {
            this.events.onBossKilled?.(killed);
          }
        },
        onExplode: (bomber, radius, damage) => {
          this.handleExplosion(
            bomber.x,
            bomber.y,
            radius,
            damage,
            this.lastPlayerX,
            this.lastPlayerY,
            true
          );
        },
        onBloodSplatter: (bx, by, color, scale) => {
          this.addBloodDecal(bx, by, color, scale);
        },
        onSpitBolt: (sx, sy, angle, damage) => {
          this.spawnAcidBolt(sx, sy, angle, damage);
        },
        onScream: (sx, sy) => {
          this.handleScreamerShriek(sx, sy);
        },
        onBossSlam: (sx, sy, radius, damage) => {
          this.handleBossSlam(sx, sy, radius, damage);
        },
      },
      `zmb_${++this.idCounter}`,
      kind,
      sx,
      sy,
      hpScale
    );

    // Crucial: bind static wall/car/prop collisions so zombies NEVER walk through geometry
    this.collision.bindSurvivor(z.sprite);
    this.zombies.push(z);
  }

  private spawnAcidBolt(x: number, y: number, angle: number, damage: number): void {
    const slot = this.acidBolts.find((b) => !b.active);
    if (!slot) return;
    const spd = 290;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(angle) * spd;
    slot.vy = Math.sin(angle) * spd;
    slot.damage = damage;
    slot.age = 0;
    slot.sprite.setPosition(x, y).setScale(1).setVisible(true).setActive(true);
  }

  private handleScreamerShriek(x: number, y: number): void {
    audioEngine.playEventAlert();
    const ring = this.scene.add
      .circle(x, y, 18, 0xef4444, 0)
      .setStrokeStyle(3, 0xf87171, 0.9)
      .setDepth(DEPTH_LAYERS.PARTICLES + 5);
    this.scene.tweens.add({
      targets: ring,
      radius: 170,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
    this.notifyGunshot(x, y, 900);
    if (this.zombies.length < ZOMBIE_CONFIG.MAX_ACTIVE - 2) {
      this.spawnOne(this.lastPlayerX, this.lastPlayerY, 'runner');
      this.spawnOne(this.lastPlayerX, this.lastPlayerY, 'runner');
    }
  }

  private handleBossSlam(x: number, y: number, radius: number, damage: number): void {
    audioEngine.playExplosion();
    this.scene.cameras.main.shake(260, 0.012, false);
    const wave = this.scene.add
      .circle(x, y, 22, 0xf97316, 0.25)
      .setStrokeStyle(4, 0xfb923c, 0.95)
      .setDepth(DEPTH_LAYERS.PARTICLES + 6);
    this.scene.tweens.add({
      targets: wave,
      radius,
      alpha: 0,
      duration: 380,
      ease: 'Cubic.easeOut',
      onComplete: () => wave.destroy(),
    });
    if (Math.hypot(this.lastPlayerX - x, this.lastPlayerY - y) <= radius) {
      this.events.onPlayerDamaged(damage, x, y);
    }
  }

  /** Public AoE blast entry point shared by grenades, proximity mines, and bombers */
  triggerBlast(
    x: number,
    y: number,
    radius: number,
    damage: number,
    affectPlayer = false
  ): void {
    this.handleExplosion(x, y, radius, damage, this.lastPlayerX, this.lastPlayerY, affectPlayer);
  }

  /** Spawns an aggressive reinforcement pack alerted straight toward the survivor */
  spawnSurgePack(playerX: number, playerY: number, count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.zombies.length >= ZOMBIE_CONFIG.MAX_ACTIVE) break;
      const before = this.zombies.length;
      const kind = this.pickZombieKind(Math.max(2, this.wave));
      this.spawnOne(playerX, playerY, kind);
      if (this.zombies.length > before) {
        this.zombies[this.zombies.length - 1].alertTo(playerX, playerY);
      }
    }
  }

  private handleExplosion(
    ex: number,
    ey: number,
    radius: number,
    damage: number,
    playerX: number,
    playerY: number,
    affectPlayer: boolean
  ): void {
    audioEngine.playExplosion();
    this.scene.cameras.main.shake(220, 0.011, false);

    // Persistent scorch decal
    const scorch = this.scene.add
      .image(ex, ey, 'decal_scorch')
      .setScale(radius / 72)
      .setAlpha(0.85)
      .setDepth(DEPTH_LAYERS.DECALS + 1);
    this.bloodDecals.push(scorch);
    this.trimDecals();

    // Expanding fiery shockwave visual
    const ring = this.scene.add
      .image(ex, ey, 'fx_explosion')
      .setScale(0.35)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH_LAYERS.PARTICLES + 6);
    this.scene.tweens.add({
      targets: ring,
      scale: (radius / 66) * 1.15,
      alpha: 0,
      duration: 340,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    // Damage player if inside blast radius (bombers hurt player; player grenades/mines can optionally spare or lightly graze)
    if (affectPlayer) {
      const pDist = Math.hypot(playerX - ex, playerY - ey);
      if (pDist < radius) {
        const falloff = 1 - pDist / radius;
        this.events.onPlayerDamaged(Math.max(8, Math.round(damage * falloff)), ex, ey);
      }
    }

    // Chain-damage nearby zombies
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;
      const zd = Math.hypot(z.x - ex, z.y - ey);
      if (zd < radius && zd > 1) {
        const angle = Math.atan2(z.y - ey, z.x - ex);
        z.applyDamage(Math.round(damage * 1.45 * (1 - zd / (radius * 1.2))), angle, true);
      }
    }

    // Pull distant zombies toward the loud blast
    this.notifyGunshot(ex, ey, 780);
  }

  private addBloodDecal(x: number, y: number, color: number, scale: number): void {
    const decal = this.scene.add
      .image(x, y, 'decal_blood')
      .setTint(color)
      .setRotation(Math.random() * Math.PI * 2)
      .setScale(scale)
      .setAlpha(0.76)
      .setDepth(DEPTH_LAYERS.DECALS + 1);
    this.bloodDecals.push(decal);
    this.trimDecals();
  }

  private trimDecals(): void {
    while (this.bloodDecals.length > ZOMBIE_CONFIG.MAX_BLOOD_DECALS) {
      const oldest = this.bloodDecals.shift();
      oldest?.destroy();
    }
  }

  update(dt: number, timeMs: number, playerX: number, playerY: number, activePlay: boolean): void {
    this.lastPlayerX = playerX;
    this.lastPlayerY = playerY;
    if (!activePlay) return;

    // Clean out dead references
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      if (!this.zombies[i].alive) {
        this.zombies.splice(i, 1);
      }
    }

    // Escalate wave smoothly every 35 seconds or every 14 kills
    this.waveTimer += dt;
    const expectedWave = Math.max(1, 1 + Math.floor(Math.max(this.waveTimer / 35, this.kills / 12)));
    if (expectedWave > this.wave) {
      this.wave = expectedWave;
      // Trigger dramatic boss arrival on bossWaveStart and every 2 waves after
      if (this.wave >= this.bossWaveStart && (this.wave - this.bossWaveStart) % 2 === 0 && !this.spawnedBossWaves.has(this.wave)) {
        this.spawnedBossWaves.add(this.wave);
        const bossKind: ZombieKind =
          Math.floor((this.wave - this.bossWaveStart) / 2) % 2 === 0
            ? 'boss_juggernaut'
            : 'boss_abomination';
        audioEngine.playEventAlert();
        this.spawnOne(playerX, playerY, bossKind);
      }
    }

    // Update acid bolt projectiles
    for (let i = 0; i < this.acidBolts.length; i++) {
      const b = this.acidBolts[i];
      if (!b.active) continue;
      b.age += dt;
      const nx = b.x + b.vx * dt;
      const ny = b.y + b.vy * dt;
      if (b.age > 2.2 || this.collision.raycastSegment(b.x, b.y, nx, ny)) {
        b.active = false;
        b.sprite.setVisible(false).setActive(false);
        continue;
      }
      b.x = nx;
      b.y = ny;
      b.sprite.setPosition(nx, ny);
      if (Math.hypot(nx - playerX, ny - playerY) <= 19) {
        this.events.onPlayerDamaged(b.damage, nx, ny);
        b.active = false;
        b.sprite.setVisible(false).setActive(false);
      }
    }

    // Continuous street reinforcement pacing
    this.spawnTimer -= dt;
    const desiredCount = Math.min(ZOMBIE_CONFIG.MAX_ACTIVE, 10 + this.wave * 3);
    if (this.spawnTimer <= 0 && this.zombies.length < desiredCount) {
      this.spawnTimer = Math.max(1.15, 2.8 - this.wave * 0.22);
      const kind = this.pickZombieKind(this.wave);
      this.spawnOne(playerX, playerY, kind);
    }

    // Update zombie AI
    for (let i = 0; i < this.zombies.length; i++) {
      this.zombies[i].update(dt, timeMs, playerX, playerY, this.zombies);
    }
  }

  getActiveBossSnapshot(): BossHudSnapshot | null {
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.alive && z.stats.isBoss) {
        return {
          name: z.stats.displayName ?? 'БОСС',
          kind: z.kind,
          hp: z.hp,
          maxHp: z.maxHp,
        };
      }
    }
    return null;
  }

  getEnemyPositions(): Vector2[] {
    return this.zombies.map((z) => ({ x: z.x, y: z.y }));
  }

  reset(playerX: number, playerY: number): void {
    for (let i = 0; i < this.zombies.length; i++) {
      this.zombies[i].destroy();
    }
    this.zombies.length = 0;
    for (let i = 0; i < this.bloodDecals.length; i++) {
      this.bloodDecals[i].destroy();
    }
    this.bloodDecals.length = 0;
    this.kills = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.spawnTimer = 2.0;
    this.spawnedBossWaves.clear();
    for (let i = 0; i < this.acidBolts.length; i++) {
      this.acidBolts[i].active = false;
      this.acidBolts[i].sprite.setVisible(false).setActive(false);
    }
    this.populateInitialHorde(playerX, playerY);
  }

  destroy(): void {
    for (let i = 0; i < this.zombies.length; i++) {
      this.zombies[i].destroy();
    }
    this.zombies.length = 0;
    for (let i = 0; i < this.bloodDecals.length; i++) {
      this.bloodDecals[i].destroy();
    }
    this.bloodDecals.length = 0;
    for (let i = 0; i < this.acidBolts.length; i++) {
      this.acidBolts[i].sprite.destroy();
    }
    this.acidBolts.length = 0;
  }
}
