import Phaser from 'phaser';
import { DEPTH_LAYERS } from '../core/GameConfig';

interface FlickerLight {
  sprite: Phaser.GameObjects.Image;
  baseScale: number;
  baseAlpha: number;
  phase: number;
  speed: number;
}

/**
 * Lightweight dusk post-apocalyptic lighting system:
 * - Cool desaturated blue-amber dusk tint
 * - Flickering burning barrel glows
 * - Warm sodium streetlamp halos
 * - Screen-space atmospheric vignette
 */
export class LightingSystem {
  private readonly scene: Phaser.Scene;
  private lights: FlickerLight[] = [];
  private lampHalos: Phaser.GameObjects.Image[] = [];
  private duskOverlay!: Phaser.GameObjects.Rectangle;
  private vignetteCanvas?: Phaser.GameObjects.Image;
  private enabled = true;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.buildAtmosphere();
  }

  private buildAtmosphere(): void {
    // Subtle dusk color wash keeping high visibility & gritty mood
    this.duskOverlay = this.scene.add
      .rectangle(0, 0, 2000, 1200, 0x161d29, 0.24)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH_LAYERS.ATMOSPHERE);

    this.createVignetteTexture();
    this.vignetteCanvas = this.scene.add
      .image(0, 0, 'fx_vignette')
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH_LAYERS.VIGNETTE)
      .setAlpha(0.72);

    this.handleResize(this.scene.scale.width, this.scene.scale.height);
  }

  private createVignetteTexture(): void {
    if (this.scene.textures.exists('fx_vignette')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(256, 160, 105, 256, 160, 315);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(0.65, 'rgba(8, 10, 14, 0.28)');
    g.addColorStop(1, 'rgba(5, 6, 9, 0.78)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 320);
    this.scene.textures.addCanvas('fx_vignette', canvas);
  }

  addFireLight(x: number, y: number): void {
    const sprite = this.scene.add
      .image(x, y, 'light_glow_warm')
      .setDepth(DEPTH_LAYERS.LIGHTING_GLOW)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.25)
      .setAlpha(0.58);

    this.lights.push({
      sprite,
      baseScale: 1.25,
      baseAlpha: 0.58,
      phase: Math.random() * Math.PI * 2,
      speed: 5 + Math.random() * 3.5,
    });
  }

  addLampHalo(x: number, y: number): void {
    const halo = this.scene.add
      .image(x, y - 6, 'light_lamp_halo')
      .setDepth(DEPTH_LAYERS.LIGHTING_GLOW)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.38)
      .setAlpha(0.36);
    this.lampHalos.push(halo);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.duskOverlay.setAlpha(enabled ? 0.24 : 0.12);
    for (const l of this.lights) {
      l.sprite.setVisible(enabled);
    }
    for (const h of this.lampHalos) {
      h.setVisible(enabled);
    }
  }

  handleResize(width: number, height: number, zoom = 1): void {
    const safeZoom = Math.max(0.5, zoom);
    const viewW = width / safeZoom + 48;
    const viewH = height / safeZoom + 48;
    this.duskOverlay.setPosition(width / 2, height / 2);
    this.duskOverlay.setSize(viewW, viewH);
    if (this.vignetteCanvas) {
      this.vignetteCanvas.setPosition(width / 2, height / 2);
      this.vignetteCanvas.setDisplaySize(viewW, viewH);
    }
  }

  update(timeMs: number): void {
    if (!this.enabled) return;
    const t = timeMs * 0.001;
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i];
      const wave =
        Math.sin(t * l.speed + l.phase) * 0.65 +
        Math.sin(t * l.speed * 2.13 + l.phase * 1.7) * 0.35;
      l.sprite.setScale(l.baseScale + wave * 0.08);
      l.sprite.setAlpha(l.baseAlpha + wave * 0.11);
    }
  }
}
