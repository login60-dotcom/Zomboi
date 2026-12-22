import { createDefaultUpgrades, UPGRADE_CATALOG, UPGRADE_MAP } from '../data/UpgradeCatalog';
import type { PlayerUpgrades, UpgradeDef, UpgradeOffer } from '../types';

/**
 * Tracks in-run XP, level progression, pending level-up queue,
 * weighted 3-card upgrade rolls, and aggregated active PlayerUpgrades modifiers.
 */
export class ProgressionSystem {
  level = 1;
  xp = 0;
  xpToNext = ProgressionSystem.computeXpForLevel(1);
  pendingLevelUps = 0;
  readonly pickedCounts = new Map<string, number>();
  stats: PlayerUpgrades = createDefaultUpgrades();

  static computeXpForLevel(level: number): number {
    return Math.round(70 + (level - 1) * 52 + Math.pow(level - 1, 1.35) * 18);
  }

  getTotalUpgradesPicked(): number {
    let sum = 0;
    this.pickedCounts.forEach((v) => {
      sum += v;
    });
    return sum;
  }

  addXp(amount: number): number {
    if (amount <= 0) return 0;
    this.xp += amount;
    let gainedLevels = 0;

    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.pendingLevelUps++;
      gainedLevels++;
      this.xpToNext = ProgressionSystem.computeXpForLevel(this.level);
    }

    return gainedLevels;
  }

  rollOffers(count = 3): UpgradeOffer[] {
    const pool = UPGRADE_CATALOG.filter((u) => {
      const current = this.pickedCounts.get(u.id) ?? 0;
      return current < u.maxStacks;
    });

    if (pool.length === 0) {
      return [];
    }

    const picked: UpgradeOffer[] = [];
    const remaining = [...pool];

    while (picked.length < count && remaining.length > 0) {
      let totalWeight = 0;
      for (let i = 0; i < remaining.length; i++) {
        totalWeight += remaining[i].weight;
      }

      let roll = Math.random() * totalWeight;
      let chosenIdx = remaining.length - 1;
      for (let i = 0; i < remaining.length; i++) {
        roll -= remaining[i].weight;
        if (roll <= 0) {
          chosenIdx = i;
          break;
        }
      }

      const def = remaining.splice(chosenIdx, 1)[0];
      picked.push({
        def,
        currentStacks: this.pickedCounts.get(def.id) ?? 0,
      });
    }

    return picked;
  }

  applyUpgrade(id: string): UpgradeDef | null {
    const def = UPGRADE_MAP.get(id);
    if (!def) return null;

    if (this.pendingLevelUps > 0) {
      this.pendingLevelUps--;
    }

    const nextCount = (this.pickedCounts.get(id) ?? 0) + 1;
    this.pickedCounts.set(id, nextCount);

    switch (id) {
      case 'upg_damage':
        this.stats.damageMult += 0.18;
        break;
      case 'upg_firerate':
        this.stats.fireRateMult += 0.16;
        break;
      case 'upg_reload':
        this.stats.reloadTimeMult = Math.max(0.35, this.stats.reloadTimeMult * 0.82);
        break;
      case 'upg_mag':
        this.stats.magSizeMult += 0.25;
        break;
      case 'upg_crit':
        this.stats.critChanceBonus = Math.min(0.55, this.stats.critChanceBonus + 0.1);
        this.stats.critMultBonus += 0.25;
        break;
      case 'upg_pierce':
        this.stats.pierceBonus += 1;
        break;
      case 'upg_speed':
        this.stats.moveSpeedMult += 0.12;
        break;
      case 'upg_vamp':
        this.stats.lifestealOnKill += 4;
        break;
      case 'upg_sapper':
        this.stats.blastRadiusMult += 0.2;
        break;
      case 'upg_heavy_blast':
        this.stats.blastDamageMult += 0.3;
        break;
      case 'upg_magnet':
        this.stats.xpMagnetRadius = Math.round(this.stats.xpMagnetRadius * 1.45);
        break;
      default:
        // Instant-effect upgrades (hp, armor, ammo) handled by CityScene callbacks
        break;
    }

    return def;
  }

  reset(): void {
    this.level = 1;
    this.xp = 0;
    this.xpToNext = ProgressionSystem.computeXpForLevel(1);
    this.pendingLevelUps = 0;
    this.pickedCounts.clear();
    this.stats = createDefaultUpgrades();
  }
}
