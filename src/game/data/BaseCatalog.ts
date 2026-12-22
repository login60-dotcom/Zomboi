import type { BaseBonuses, BaseFacilityDef, BaseFacilityId } from '../types';

export const MAX_BASE_FACILITY_LEVEL = 5;

export const BASE_FACILITIES: BaseFacilityDef[] = [
  {
    id: 'medbay',
    name: 'Медпункт',
    description: 'Укрепляет здоровье и выдаёт дополнительные аптечки на старт.',
    perLevelLabel: '+12 HP · аптечка на ур. 2/4',
    baseCashCost: 90,
    baseScrapCost: 2,
    cashStep: 65,
    scrapStep: 2,
    accentColor: '#ef4444',
  },
  {
    id: 'armory',
    name: 'Бронецех',
    description: 'Усиливает бронежилет и добавляет стартовые гранаты.',
    perLevelLabel: '+10 броня · граната на ур. 3',
    baseCashCost: 100,
    baseScrapCost: 3,
    cashStep: 70,
    scrapStep: 2,
    accentColor: '#38bdf8',
  },
  {
    id: 'workshop',
    name: 'Мастерская',
    description: 'Калибрует стволы для повышенного урона любого оружия.',
    perLevelLabel: '+6% урон всего оружия',
    baseCashCost: 120,
    baseScrapCost: 3,
    cashStep: 85,
    scrapStep: 2,
    accentColor: '#f59e0b',
  },
  {
    id: 'training',
    name: 'Тренировочный двор',
    description: 'Повышает скорость передвижения и запас выносливости.',
    perLevelLabel: '+4% скорость · +10 стамина',
    baseCashCost: 85,
    baseScrapCost: 2,
    cashStep: 60,
    scrapStep: 1,
    accentColor: '#22c55e',
  },
  {
    id: 'warehouse',
    name: 'Склад снабжения',
    description: 'Увеличивает стартовый капитал и доход с каждой вылазки.',
    perLevelLabel: '+$35 на старт · +10% доход',
    baseCashCost: 110,
    baseScrapCost: 2,
    cashStep: 75,
    scrapStep: 2,
    accentColor: '#10b981',
  },
  {
    id: 'radio',
    name: 'Радиовышка',
    description: 'Расширяет магнит опыта и ускоряет прокачку уровня.',
    perLevelLabel: '+20% радиус XP · +8% опыт',
    baseCashCost: 95,
    baseScrapCost: 2,
    cashStep: 65,
    scrapStep: 2,
    accentColor: '#a855f7',
  },
];

export function getBaseFacilityLevel(
  baseLevels: Record<string, number> | undefined,
  id: BaseFacilityId
): number {
  return Math.max(0, Math.min(MAX_BASE_FACILITY_LEVEL, baseLevels?.[id] ?? 0));
}

export function getBaseFacilityCost(
  def: BaseFacilityDef,
  currentLevel: number
): { cash: number; scrap: number } {
  return {
    cash: def.baseCashCost + currentLevel * def.cashStep,
    scrap: def.baseScrapCost + currentLevel * def.scrapStep,
  };
}

export function getTotalBaseLevel(baseLevels: Record<string, number> | undefined): number {
  let total = 0;
  for (const def of BASE_FACILITIES) {
    total += getBaseFacilityLevel(baseLevels, def.id);
  }
  return total;
}

export function computeBaseBonuses(baseLevels: Record<string, number> | undefined): BaseBonuses {
  const medbay = getBaseFacilityLevel(baseLevels, 'medbay');
  const armory = getBaseFacilityLevel(baseLevels, 'armory');
  const workshop = getBaseFacilityLevel(baseLevels, 'workshop');
  const training = getBaseFacilityLevel(baseLevels, 'training');
  const warehouse = getBaseFacilityLevel(baseLevels, 'warehouse');
  const radio = getBaseFacilityLevel(baseLevels, 'radio');

  return {
    maxHpBonus: medbay * 12,
    extraMedkits: (medbay >= 2 ? 1 : 0) + (medbay >= 4 ? 1 : 0),
    maxArmorBonus: armory * 10,
    extraGrenades: armory >= 3 ? 1 : 0,
    damageMult: 1 + workshop * 0.06,
    speedMult: 1 + training * 0.04,
    maxStaminaBonus: training * 10,
    startCashBonus: warehouse * 35,
    cashRewardMult: 1 + warehouse * 0.1,
    xpMagnetBonus: radio * 24,
    xpMult: 1 + radio * 0.08,
  };
}
