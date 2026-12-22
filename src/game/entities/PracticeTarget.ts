import Phaser from 'phaser';
import { audioEngine } from '../core/AudioEngine';
import { DEPTH_LAYERS } from '../core/GameConfig';
import type { DamageableTarget } from '../types';

/**
 * Reactive steel training target placed in Sector 1 so players can test
 * aiming, auto-lock, ballistics, critical hits, and hit feedback before Stage 3 zombies arrive.
 */
export class PracticeTarget implements DamageableTarget {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radius = 19;
  alive = true;

  private readonly scene: Phaser.Scene;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly hpBg: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private hp = 72;
  private readonly maxHp = 72;
  private respawnTimer = 0;

  constructor(scene: Phaser.Scene, id: string, x: number, y: number) {
    this.scene = scene;
    this.id = id;
    this.x = x;
    this.y = y;

    this.sprite = scene.add
      .image(x, y, 'prop_target')
      .setDepth(DEPTH_LAYERS.PROPS_LOW + 4);

    this.hpBg = scene.add
      .rectangle(x, y - 28, 32, 4, 0x0f1215, 0.78)
      .setDepth(DEPTH_LAYERS.PROPS_HIGH);
    this.hpFill = scene.add
      .rectangle(x - 15, y - 28, 30, 2.5, 0xd9483b, 0.95)
      .setOrigin(0, 0.5)
      .setDepth(DEPTH_LAYERS.PROPS_HIGH + 1);
    this.setHealthBarVisible(false);
  }

  private setHealthBarVisible(visible: boolean): void {
    this.hpBg.setVisible(visible);
    this.hpFill.setVisible(visible);
  }

  applyDamage(amount: number, hitAngle: number, isCrit: boolean): void {
    if (!this.alive) return;

    this.hp = Math.max(0, this.hp - amount);
    this.setHealthBarVisible(true);
    this.hpFill.width = Math.max(0, (this.hp / this.maxHp) * 30);

    audioEngine.playImpact('metal');
    audioEngine.playHitMarker(isCrit);

    // Hit flash + crisp directional knockback kick
    this.sprite.setTint(isCrit ? 0xffe082 : 0xffffff);
    this.sprite.setTintFill();
    const kickX = Math.cos(hitAngle) * 5;
    const kickY = Math.sin(hitAngle) * 5;
    this.sprite.setPosition(this.x + kickX, this.y + kickY);
    this.scene.tweens.add({
      targets: this.sprite,
      x: this.x,
      y: this.y,
      duration: 130,
      ease: 'Back.easeOut',
    });
    this.scene.time.delayedCall(65, () => {
      if (this.alive) this.sprite.clearTint();
    });

    // Floating damage readout
    this.spawnDamageText(amount, isCrit);

    if (this.hp <= 0) {
      this.alive = false;
      this.setHealthBarVisible(false);
      this.respawnTimer = 3.2;
      this.sprite.clearTint();
      this.scene.tweens.add({
        targets: this.sprite,
        scaleX: 0.9,
        scaleY: 0.35,
        alpha: 0.45,
        duration: 160,
        ease: 'Quad.easeIn',
      });
    }
  }

  private spawnDamageText(amount: number, isCrit: boolean): void {
    const label = isCrit ? `${amount}!` : `${amount}`;
    const text = this.scene.add
      .text(this.x + (Math.random() - 0.5) * 14, this.y - 20, label, {
        fontFamily: 'Oswald, sans-serif',
        fontSize: isCrit ? '17px' : '14px',
        color: isCrit ? '#fbbf24' : '#f1f5f9',
        stroke: '#0d0f12',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH_LAYERS.PARTICLES + 10);

    this.scene.tweens.add({
      targets: text,
      y: text.y - 26,
      alpha: 0,
      scale: isCrit ? 1.15 : 1,
      duration: 560,
      ease: 'Cubic.easeOut',
      onComplete: () => text.destroy(),
    });
  }

  update(dt: number): void {
    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.alive = true;
        this.hp = this.maxHp;
        this.hpFill.width = 30;
        this.scene.tweens.add({
          targets: this.sprite,
          scaleX: 1,
          scaleY: 1,
          alpha: 1,
          duration: 240,
          ease: 'Back.easeOut',
        });
      }
    }
  }

  destroy(): void {
    this.sprite.destroy();
    this.hpBg.destroy();
    this.hpFill.destroy();
  }
}
