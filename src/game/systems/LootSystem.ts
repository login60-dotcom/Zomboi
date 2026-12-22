import Phaser from 'phaser';
import { audioEngine } from '../core/AudioEngine';
import { DEPTH_LAYERS } from '../core/GameConfig';
import type { ContainerKind, LootKind, ZombieKind } from '../types';

interface ContainerNode {
  id: string;
  kind: ContainerKind;
  x: number;
  y: number;
  opened: boolean;
  progress: number;
  sprite: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Arc;
}

interface LootDrop {
  active: boolean;
  kind: LootKind;
  amount: number;
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  bobOffset: number;
}

export interface LootCallbacks {
  onAmmoRefill: (fraction: number) => void;
  onAddExplosives: (grenades: number, mines: number) => void;
  onAddArmor: (amount: number) => void;
  onHealPlayer: (amount: number) => boolean;
  onContainerOpened?: () => void;
}

const CONTAINER_LABELS: Record<ContainerKind, string> = {
  supply_crate: 'Ящик припасов',
  ammo_box: 'Ящик патронов',
  med_case: 'Медкейс',
  secret_stash: 'Секретный тайник',
};

const CONTAINER_TEXTURE: Record<ContainerKind, string> = {
  supply_crate: 'cont_supply',
  ammo_box: 'cont_ammo',
  med_case: 'cont_med',
  secret_stash: 'cont_stash',
};

const CONTAINER_HALO_COLOR: Record<ContainerKind, number> = {
  supply_crate: 0xf59e0b,
  ammo_box: 0xeab308,
  med_case: 0xef4444,
  secret_stash: 0xc084fc,
};

const LOOT_TEXTURE: Record<LootKind, string> = {
  money: 'loot_money',
  medkit: 'loot_medkit',
  ammo: 'loot_ammo',
  armor: 'loot_armor',
  grenade: 'prop_grenade',
  mine: 'prop_mine',
  scrap: 'loot_scrap',
};

const CONTAINER_SPAWNS: Array<{ x: number; y: number; kind: ContainerKind }> = [
  // Near crossroads (easy early discovery)
  { x: 1095, y: 785, kind: 'supply_crate' },
  { x: 1320, y: 1020, kind: 'ammo_box' },
  { x: 965, y: 985, kind: 'med_case' },
  // West avenue & South market
  { x: 650, y: 810, kind: 'supply_crate' },
  { x: 520, y: 1010, kind: 'ammo_box' },
  { x: 790, y: 1320, kind: 'med_case' },
  { x: 355, y: 1210, kind: 'secret_stash' },
  // East cafe & Residential yard
  { x: 1710, y: 800, kind: 'supply_crate' },
  { x: 1840, y: 1010, kind: 'ammo_box' },
  { x: 1550, y: 1280, kind: 'med_case' },
  { x: 2040, y: 1260, kind: 'secret_stash' },
  // North avenues
  { x: 760, y: 315, kind: 'ammo_box' },
  { x: 1640, y: 320, kind: 'supply_crate' },
  { x: 1200, y: 205, kind: 'secret_stash' },
];

const MAX_POOLED_LOOT = 64;
const OPEN_RADIUS = 72;
const OPEN_DURATION = 0.65;
const PICKUP_RADIUS = 26;

/**
 * Interactive loot containers, secret stashes, zombie drop tables,
 * floating pickup feedback, and consumable economy (money, medkits, scrap).
 */
export class LootSystem {
  private readonly scene: Phaser.Scene;
  private readonly callbacks: LootCallbacks;
  private readonly ringGraphics: Phaser.GameObjects.Graphics;

  private containers: ContainerNode[] = [];
  private drops: LootDrop[] = [];

  money = 60;
  medkits = 2;
  scrap = 0;
  nearbyContainerLabel: string | null = null;

  constructor(scene: Phaser.Scene, callbacks: LootCallbacks) {
    this.scene = scene;
    this.callbacks = callbacks;
    this.ringGraphics = scene.add.graphics().setDepth(DEPTH_LAYERS.PROPS_HIGH + 4);

    // Pre-allocate loot pickup pool
    for (let i = 0; i < MAX_POOLED_LOOT; i++) {
      const sprite = scene.add
        .image(0, 0, 'loot_money')
        .setVisible(false)
        .setActive(false)
        .setDepth(DEPTH_LAYERS.DECALS + 6);
      this.drops.push({
        active: false,
        kind: 'money',
        amount: 0,
        sprite,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        age: 0,
        bobOffset: Math.random() * Math.PI * 2,
      });
    }

    this.spawnContainers();
  }

  get openedCount(): number {
    let n = 0;
    for (let i = 0; i < this.containers.length; i++) {
      if (this.containers[i].opened) n++;
    }
    return n;
  }

  get totalContainers(): number {
    return this.containers.length;
  }

  private spawnContainers(): void {
    CONTAINER_SPAWNS.forEach((def, idx) => {
      const halo = this.scene.add
        .circle(def.x, def.y + 2, 26, CONTAINER_HALO_COLOR[def.kind], 0.16)
        .setDepth(DEPTH_LAYERS.DECALS + 2);
      const sprite = this.scene.add
        .image(def.x, def.y, CONTAINER_TEXTURE[def.kind])
        .setDepth(DEPTH_LAYERS.PROPS_LOW + 2);

      this.containers.push({
        id: `cont_${idx}`,
        kind: def.kind,
        x: def.x,
        y: def.y,
        opened: false,
        progress: 0,
        sprite,
        halo,
      });
    });
  }

  spawnZombieDrop(x: number, y: number, kind: ZombieKind): void {
    const isElite = kind === 'brute' || kind === 'armored' || kind === 'bomber';
    const chance = isElite ? 0.65 : 0.34;
    if (Math.random() > chance) return;

    const roll = Math.random();
    if (roll < 0.48) {
      this.spawnLoot(x, y, 'money', isElite ? 28 + Math.floor(Math.random() * 20) : 10 + Math.floor(Math.random() * 14));
    } else if (roll < 0.7) {
      this.spawnLoot(x, y, 'ammo', 1);
    } else if (roll < 0.84) {
      this.spawnLoot(x, y, 'scrap', isElite ? 2 : 1);
    } else if (roll < 0.93) {
      this.spawnLoot(x, y, 'medkit', 1);
    } else {
      this.spawnLoot(x, y, 'armor', 20);
    }
  }

  private spawnLoot(x: number, y: number, kind: LootKind, amount: number): void {
    const slot = this.drops.find((d) => !d.active);
    if (!slot) return;

    const angle = Math.random() * Math.PI * 2;
    const speed = 70 + Math.random() * 80;
    slot.active = true;
    slot.kind = kind;
    slot.amount = amount;
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.age = 0;

    slot.sprite.setTexture(LOOT_TEXTURE[kind]);
    slot.sprite.setPosition(x, y);
    slot.sprite.setScale(kind === 'grenade' || kind === 'mine' ? 0.85 : 0.95);
    slot.sprite.setAlpha(1);
    slot.sprite.setVisible(true);
    slot.sprite.setActive(true);
  }

  private openContainer(c: ContainerNode): void {
    c.opened = true;
    c.progress = 1;
    c.sprite.setTexture('cont_open');
    c.halo.setVisible(false);
    audioEngine.playContainerOpen();

    if (c.kind === 'supply_crate') {
      this.spawnLoot(c.x, c.y, 'money', 35 + Math.floor(Math.random() * 25));
      this.spawnLoot(c.x, c.y, 'ammo', 1);
      this.spawnLoot(c.x, c.y, 'scrap', 2);
      if (Math.random() < 0.65) this.spawnLoot(c.x, c.y, 'medkit', 1);
      if (Math.random() < 0.5) this.spawnLoot(c.x, c.y, 'grenade', 1);
    } else if (c.kind === 'ammo_box') {
      this.spawnLoot(c.x, c.y, 'ammo', 1);
      this.spawnLoot(c.x, c.y, 'grenade', 1);
      this.spawnLoot(c.x, c.y, 'mine', 1);
      this.spawnLoot(c.x, c.y, 'money', 20);
    } else if (c.kind === 'med_case') {
      this.spawnLoot(c.x, c.y, 'medkit', 1);
      this.spawnLoot(c.x, c.y, 'armor', 30);
      this.spawnLoot(c.x, c.y, 'money', 25);
    } else {
      // Secret stash jackpot!
      this.spawnLoot(c.x, c.y, 'money', 90);
      this.spawnLoot(c.x, c.y, 'medkit', 1);
      this.spawnLoot(c.x, c.y, 'armor', 40);
      this.spawnLoot(c.x, c.y, 'ammo', 1);
      this.spawnLoot(c.x, c.y, 'grenade', 2);
      this.spawnLoot(c.x, c.y, 'mine', 1);
      this.spawnLoot(c.x, c.y, 'scrap', 4);
    }

    this.spawnFloatingLabel(
      c.x,
      c.y - 24,
      c.kind === 'secret_stash' ? 'ТАЙНИК НАЙДЕН!' : CONTAINER_LABELS[c.kind],
      c.kind === 'secret_stash' ? '#fde047' : '#f3f4f6'
    );
    this.callbacks.onContainerOpened?.();
  }

  private collectDrop(d: LootDrop): void {
    audioEngine.playLootPickup();
    switch (d.kind) {
      case 'money':
        this.money += d.amount;
        this.spawnFloatingLabel(d.x, d.y - 12, `+$${d.amount}`, '#4ade80');
        break;
      case 'medkit':
        this.medkits += d.amount;
        this.spawnFloatingLabel(d.x, d.y - 12, `+${d.amount} аптечка`, '#fca5a5');
        break;
      case 'ammo':
        this.callbacks.onAmmoRefill(0.32);
        this.spawnFloatingLabel(d.x, d.y - 12, '+Патроны', '#fde047');
        break;
      case 'armor':
        this.callbacks.onAddArmor(d.amount);
        this.spawnFloatingLabel(d.x, d.y - 12, `+${d.amount} броня`, '#7dd3fc');
        break;
      case 'grenade':
        this.callbacks.onAddExplosives(d.amount, 0);
        this.spawnFloatingLabel(d.x, d.y - 12, `+${d.amount} граната`, '#fdba74');
        break;
      case 'mine':
        this.callbacks.onAddExplosives(0, d.amount);
        this.spawnFloatingLabel(d.x, d.y - 12, `+${d.amount} мина`, '#f87171');
        break;
      case 'scrap':
        this.scrap += d.amount;
        this.spawnFloatingLabel(d.x, d.y - 12, `+${d.amount} детали`, '#cbd5e1');
        break;
    }
  }

  private spawnFloatingLabel(x: number, y: number, text: string, color: string): void {
    const t = this.scene.add
      .text(x, y, text, {
        fontFamily: 'Manrope, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color,
        stroke: '#0d0f12',
        strokeThickness: 2.5,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH_LAYERS.PROPS_HIGH + 5);

    this.scene.tweens.add({
      targets: t,
      y: y - 28,
      alpha: 0,
      duration: 820,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  useMedkit(playerX: number, playerY: number): boolean {
    if (this.medkits <= 0) return false;
    const healed = this.callbacks.onHealPlayer(45);
    if (!healed) return false;
    this.medkits--;
    audioEngine.playMedkitUse();
    this.spawnFloatingLabel(playerX, playerY - 24, '+45 HP', '#4ade80');
    return true;
  }

  spendMoney(cost: number): boolean {
    if (this.money < cost) return false;
    this.money -= cost;
    return true;
  }

  addReward(cash: number, scrap: number, x: number, y: number, label?: string): void {
    this.money += cash;
    this.scrap += scrap;
    const text = label ?? `+$${cash}${scrap > 0 ? ` · +${scrap} дет.` : ''}`;
    this.spawnFloatingLabel(x, y - 28, text, '#6ee7b7');
  }

  spawnSupplyDrop(x: number, y: number): void {
    audioEngine.playContainerOpen();
    this.spawnLoot(x, y, 'money', 75);
    this.spawnLoot(x, y, 'scrap', 3);
    this.spawnLoot(x, y, 'ammo', 1);
    this.spawnLoot(x, y, 'armor', 35);
    this.spawnLoot(x, y, 'medkit', 1);
    this.spawnLoot(x, y, 'grenade', 2);
    this.spawnFloatingLabel(x, y - 26, 'СБРОС ЗАХВАЧЕН!', '#fde047');
  }

  update(dt: number, timeMs: number, playerX: number, playerY: number): void {
    this.ringGraphics.clear();
    this.nearbyContainerLabel = null;

    // 1. Update unopened containers & proximity auto-open progress rings
    const pulse = 0.88 + Math.sin(timeMs * 0.0042) * 0.14;
    for (let i = 0; i < this.containers.length; i++) {
      const c = this.containers[i];
      if (c.opened) continue;

      c.halo.setScale(pulse);
      const dist = Math.hypot(playerX - c.x, playerY - c.y);
      if (dist <= OPEN_RADIUS) {
        c.progress += dt / OPEN_DURATION;
        this.nearbyContainerLabel = CONTAINER_LABELS[c.kind];

        // Crisp circular progress ring around container
        this.ringGraphics.lineStyle(3.5, 0x0d0f12, 0.72);
        this.ringGraphics.strokeCircle(c.x, c.y, 29);
        this.ringGraphics.lineStyle(3, CONTAINER_HALO_COLOR[c.kind], 0.96);
        this.ringGraphics.beginPath();
        this.ringGraphics.arc(
          c.x,
          c.y,
          29,
          -Math.PI / 2,
          -Math.PI / 2 + Math.min(1, c.progress) * Math.PI * 2
        );
        this.ringGraphics.stroke();

        if (c.progress >= 1) {
          this.openContainer(c);
        }
      } else if (c.progress > 0) {
        c.progress = Math.max(0, c.progress - dt * 1.4);
      }
    }

    // 2. Update ground loot pickups
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (!d.active) continue;

      d.age += dt;
      const dx = playerX - d.x;
      const dy = playerY - d.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= PICKUP_RADIUS && d.age > 0.18) {
        this.collectDrop(d);
        d.active = false;
        d.sprite.setVisible(false);
        d.sprite.setActive(false);
        continue;
      }

      const magnetDist = d.kind === 'money' || d.kind === 'scrap' || d.kind === 'ammo' ? 92 : 58;
      if (d.age > 0.25 && dist <= magnetDist) {
        const pull = 280;
        d.vx = Phaser.Math.Linear(d.vx, (dx / Math.max(1, dist)) * pull, Math.min(1, 10 * dt));
        d.vy = Phaser.Math.Linear(d.vy, (dy / Math.max(1, dist)) * pull, Math.min(1, 10 * dt));
      } else {
        const damp = Math.exp(-6.5 * dt);
        d.vx *= damp;
        d.vy *= damp;
      }

      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const bob = Math.sin(d.age * 4.5 + d.bobOffset) * 2.1;
      d.sprite.setPosition(d.x, d.y + bob);
    }
  }

  getMinimapContainers(): Array<{ x: number; y: number; kind: ContainerKind }> {
    const out: Array<{ x: number; y: number; kind: ContainerKind }> = [];
    for (let i = 0; i < this.containers.length; i++) {
      const c = this.containers[i];
      if (!c.opened) {
        out.push({ x: c.x, y: c.y, kind: c.kind });
      }
    }
    return out;
  }

  private baseStartMedkits = 2;
  private baseExtraMedkits = 0;
  private baseStartCashBonus = 0;

  setStartingMedkits(count: number): void {
    this.baseStartMedkits = count;
    this.medkits = this.baseStartMedkits + this.baseExtraMedkits;
  }

  setBaseEconomy(startCashBonus: number, extraMedkits: number): void {
    this.baseStartCashBonus = startCashBonus;
    this.baseExtraMedkits = extraMedkits;
    this.money = 60 + this.baseStartCashBonus;
    this.medkits = this.baseStartMedkits + this.baseExtraMedkits;
  }

  reset(): void {
    this.money = 60 + this.baseStartCashBonus;
    this.medkits = this.baseStartMedkits + this.baseExtraMedkits;
    this.scrap = 0;
    this.nearbyContainerLabel = null;
    this.ringGraphics.clear();

    for (let i = 0; i < this.drops.length; i++) {
      this.drops[i].active = false;
      this.drops[i].sprite.setVisible(false);
      this.drops[i].sprite.setActive(false);
    }
    for (let i = 0; i < this.containers.length; i++) {
      const c = this.containers[i];
      c.opened = false;
      c.progress = 0;
      c.sprite.setTexture(CONTAINER_TEXTURE[c.kind]);
      c.halo.setVisible(true);
    }
  }

  destroy(): void {
    this.ringGraphics.destroy();
    for (let i = 0; i < this.containers.length; i++) {
      this.containers[i].sprite.destroy();
      this.containers[i].halo.destroy();
    }
    for (let i = 0; i < this.drops.length; i++) {
      this.drops[i].sprite.destroy();
    }
  }
}
