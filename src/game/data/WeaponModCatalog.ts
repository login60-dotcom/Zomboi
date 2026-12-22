import type { WeaponModKey, WeaponModLevels } from '../types';

export const MAX_WEAPON_MOD_LEVEL = 5;

export interface WeaponModMeta {
  key: WeaponModKey;
  label: string;
  perLevelLabel: string;
  baseCash: number;
  baseScrap: number;
}

export const WEAPON_MOD_META: WeaponModMeta[] = [
  { key: 'damage', label: 'Калибр', perLevelLabel: '+10% урон', baseCash: 45, baseScrap: 2 },
  { key: 'mag', label: 'Магазин', perLevelLabel: '+12% патроны', baseCash: 35, baseScrap: 1 },
  { key: 'fireRate', label: 'Затвор', perLevelLabel: '+9% темп', baseCash: 40, baseScrap: 2 },
  { key: 'reload', label: 'Механизм', perLevelLabel: '-8% перез.', baseCash: 35, baseScrap: 1 },
];

export function createEmptyWeaponMods(): WeaponModLevels {
  return { damage: 0, mag: 0, reload: 0, fireRate: 0 };
}

export function getWeaponModLevels(
  allMods: Record<string, WeaponModLevels>,
  weaponId: string
): WeaponModLevels {
  return allMods[weaponId] ?? createEmptyWeaponMods();
}

export function getWeaponModCost(
  meta: WeaponModMeta,
  currentLevel: number
): { cash: number; scrap: number } {
  const step = currentLevel + 1;
  return {
    cash: Math.round(meta.baseCash * step * 1.15),
    scrap: Math.max(1, meta.baseScrap * step),
  };
}
