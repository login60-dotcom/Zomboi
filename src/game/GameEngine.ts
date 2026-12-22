import Phaser from 'phaser';
import { GRAPHICS_PROFILES } from './core/GameConfig';
import { BootScene } from './scenes/BootScene';
import { CityScene } from './scenes/CityScene';
import { InputSystem } from './systems/InputSystem';
import type { GamePhase, GraphicsPreset } from './types';

/**
 * Engine lifecycle controller wrapping Phaser 3 inside the React mobile shell.
 * Automatically picks WebGL with Canvas fallback and handles mobile tab backgrounding.
 */
export class GameEngine {
  private game: Phaser.Game | null = null;
  private visibilityHandler: (() => void) | null = null;
  private phase: GamePhase = 'title';

  mount(parent: HTMLElement, preset: GraphicsPreset, targetFps: 30 | 45 | 60 = 60): void {
    if (this.game) return;
    const profile = GRAPHICS_PROFILES[preset];
    const dpr = Math.min(window.devicePixelRatio || 1, profile.maxDpr);

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO, // WebGL with automatic Canvas fallback
      parent,
      width: parent.clientWidth || window.innerWidth,
      height: parent.clientHeight || window.innerHeight,
      backgroundColor: '#0d0f12',
      pixelArt: false,
      antialias: profile.antialias,
      roundPixels: false,
      powerPreference: 'high-performance',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      fps: {
        target: targetFps,
        limit: targetFps,
        min: 20,
        smoothStep: true,
      },
      input: {
        activePointers: 4, // Simultaneous multi-touch support
        touch: {
          capture: false, // Touch controls overlay manages pointer events cleanly
        },
      },
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      render: {
        antialias: profile.antialias,
        antialiasGL: profile.antialias,
        powerPreference: 'high-performance',
      },
      scene: [BootScene, CityScene],
    };

    this.game = new Phaser.Game(config);

    // Cap backing-store resolution cleanly for crisp yet fast mobile rendering
    if (this.game.canvas && dpr > 1 && this.game.renderer.type === Phaser.WEBGL) {
      this.game.canvas.style.width = '100%';
      this.game.canvas.style.height = '100%';
    }

    // Handle mobile browser backgrounding / app switching safely
    this.visibilityHandler = () => {
      if (!this.game) return;
      if (document.hidden) {
        InputSystem.resetAll();
        this.game.scene.pause('CityScene');
      } else if (this.phase !== 'paused') {
        this.game.scene.resume('CityScene');
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  setPhase(next: GamePhase): void {
    this.phase = next;
    const scene = this.getCityScene();
    if (!scene) return;
    if (next !== 'playing') {
      InputSystem.resetAll();
    }
    scene.setGamePhase(next);
  }

  applyGraphicsPreset(preset: GraphicsPreset): void {
    this.getCityScene()?.applyGraphicsPreset(preset);
  }

  setTargetFps(fps: 30 | 45 | 60): void {
    if (!this.game) return;
    this.game.loop.targetFps = fps;
    this.game.loop.resetDelta();
  }

  getRendererName(): 'WebGL' | 'Canvas' {
    if (!this.game) return 'WebGL';
    return this.game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas';
  }

  setAimMode(mode: 'auto' | 'manual'): void {
    this.getCityScene()?.setAimMode(mode);
  }

  setAutoFire(enabled: boolean): void {
    this.getCityScene()?.setAutoFire(enabled);
  }

  equipWeapon(id: string): void {
    this.getCityScene()?.equipWeapon(id);
  }

  cycleWeapon(): void {
    this.getCityScene()?.cycleWeapon();
  }

  selectUpgrade(id: string): void {
    this.getCityScene()?.selectUpgrade(id);
  }

  useMedkit(): void {
    this.getCityScene()?.useMedkit();
  }

  buySupply(kind: 'medkit' | 'ammo' | 'grenade' | 'mine' | 'armor'): void {
    this.getCityScene()?.buySupply(kind);
  }

  applyCharacter(charId: string, resetStartWeapon = true): void {
    this.getCityScene()?.applyCharacter(charId, resetStartWeapon);
  }

  setWeaponMods(mods: Record<string, { damage: number; mag: number; reload: number; fireRate: number }>): void {
    this.getCityScene()?.setWeaponMods(mods);
  }

  loadDistrict(districtId: string): void {
    this.getCityScene()?.loadDistrict(districtId);
  }

  applyBaseBonuses(baseLevels: Record<string, number>): void {
    this.getCityScene()?.applyBaseBonuses(baseLevels);
  }

  restartRun(): void {
    this.getCityScene()?.restartRun();
  }

  private getCityScene(): CityScene | null {
    if (!this.game) return null;
    const s = this.game.scene.getScene('CityScene');
    return s && s.scene.isActive() ? (s as CityScene) : null;
  }

  destroy(): void {
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    InputSystem.resetAll();
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
    }
  }
}
