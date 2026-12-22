import Phaser from 'phaser';
import { audioEngine } from '../core/AudioEngine';
import { DEPTH_LAYERS } from '../core/GameConfig';

interface XpOrb {
  active: boolean;
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  age: number;
  bobOffset: number;
  magnetized: boolean;
}

const MAX_POOLED_ORBS = 96;
const COLLECT_RADIUS = 24;

/**
 * Pooled in-world XP crystal orb system:
 * - Spawns shimmering crystals where zombies fall
 * - Smooth scatter hop on drop, gentle bobbing idle, magnetic pull toward survivor
 * - Merges excess XP into the nearest active orb when the pool is full so zero XP is lost
 */
export class XpOrbSystem {
  private readonly orbs: XpOrb[] = [];
  private onCollect?: (amount: number) => void;

  constructor(scene: Phaser.Scene) {
    for (let i = 0; i < MAX_POOLED_ORBS; i++) {
      const sprite = scene.add
        .image(0, 0, 'fx_xp_orb')
        .setVisible(false)
        .setActive(false)
        .setDepth(DEPTH_LAYERS.DECALS + 5)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.orbs.push({
        active: false,
        sprite,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        value: 0,
        age: 0,
        bobOffset: Math.random() * Math.PI * 2,
        magnetized: false,
      });
    }
  }

  setOnCollect(cb: (amount: number) => void): void {
    this.onCollect = cb;
  }

  spawn(x: number, y: number, value: number): void {
    if (value <= 0) return;

    const slot = this.orbs.find((o) => !o.active);
    if (!slot) {
      // Pool saturated: fold XP into closest active orb so player never loses earned XP
      let nearest = this.orbs[0];
      let bestDist = Infinity;
      for (let i = 0; i < this.orbs.length; i++) {
        const o = this.orbs[i];
        if (!o.active) continue;
        const d = Math.hypot(o.x - x, o.y - y);
        if (d < bestDist) {
          bestDist = d;
          nearest = o;
        }
      }
      if (nearest) {
        nearest.value += value;
        nearest.sprite.setScale(Math.min(1.45, 0.9 + nearest.value * 0.008));
        nearest.sprite.setTint(0xfde68a);
      }
      return;
    }

    const angle = Math.random() * Math.PI * 2;
    const kick = 55 + Math.random() * 65;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(angle) * kick;
    slot.vy = Math.sin(angle) * kick;
    slot.value = value;
    slot.age = 0;
    slot.magnetized = false;

    const isHighValue = value >= 32;
    slot.sprite.setPosition(x, y);
    slot.sprite.setTint(isHighValue ? 0xfbbf24 : 0x6ee7b7);
    slot.sprite.setScale(isHighValue ? 1.15 : 0.85);
    slot.sprite.setAlpha(0.96);
    slot.sprite.setVisible(true);
    slot.sprite.setActive(true);
  }

  update(dt: number, playerX: number, playerY: number, magnetRadius: number): void {
    for (let i = 0; i < this.orbs.length; i++) {
      const o = this.orbs[i];
      if (!o.active) continue;

      o.age += dt;
      const dx = playerX - o.x;
      const dy = playerY - o.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= COLLECT_RADIUS) {
        const collected = o.value;
        this.deactivate(o);
        audioEngine.playXpPickup();
        this.onCollect?.(collected);
        continue;
      }

      if (o.age > 0.14 && dist <= magnetRadius) {
        o.magnetized = true;
      }

      if (o.magnetized) {
        const pullSpeed = Math.min(540, 290 + o.age * 160);
        const nx = dx / Math.max(1, dist);
        const ny = dy / Math.max(1, dist);
        o.vx = Phaser.Math.Linear(o.vx, nx * pullSpeed, Math.min(1, 14 * dt));
        o.vy = Phaser.Math.Linear(o.vy, ny * pullSpeed, Math.min(1, 14 * dt));
      } else {
        const damp = Math.exp(-6.5 * dt);
        o.vx *= damp;
        o.vy *= damp;
      }

      o.x += o.vx * dt;
      o.y += o.vy * dt;

      const bob = o.magnetized ? 0 : Math.sin(o.age * 5.2 + o.bobOffset) * 2.4;
      o.sprite.setPosition(o.x, o.y + bob);
    }
  }

  reset(): void {
    for (let i = 0; i < this.orbs.length; i++) {
      this.deactivate(this.orbs[i]);
    }
  }

  private deactivate(o: XpOrb): void {
    o.active = false;
    o.magnetized = false;
    o.sprite.setVisible(false);
    o.sprite.setActive(false);
  }

  destroy(): void {
    for (let i = 0; i < this.orbs.length; i++) {
      this.orbs[i].sprite.destroy();
    }
  }
}
