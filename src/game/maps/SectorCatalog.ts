import type { MapDistrictData, SectorMeta } from '../types';
import { DISTRICT_ONE_MAP } from './DistrictOneMap';
import { DISTRICT_THREE_MAP } from './DistrictThreeMap';
import { DISTRICT_TWO_MAP } from './DistrictTwoMap';

export const SECTOR_CATALOG: SectorMeta[] = [
  {
    id: DISTRICT_ONE_MAP.id,
    name: DISTRICT_ONE_MAP.name,
    sectorLabel: DISTRICT_ONE_MAP.sectorLabel,
    subtitle: 'Перекрёстки и магазины',
    unlockCost: 0,
    rewardMult: 1.0,
    hpScale: 1.0,
    bossWave: 3,
    ambientTint: '#131618',
    accentColor: '#f59e0b',
  },
  {
    id: DISTRICT_TWO_MAP.id,
    name: DISTRICT_TWO_MAP.name,
    sectorLabel: DISTRICT_TWO_MAP.sectorLabel,
    subtitle: 'Склады, депо и плевуны',
    unlockCost: 180,
    rewardMult: 1.25,
    hpScale: 1.18,
    bossWave: 2,
    ambientTint: '#191410',
    accentColor: '#ea580c',
  },
  {
    id: DISTRICT_THREE_MAP.id,
    name: DISTRICT_THREE_MAP.name,
    sectorLabel: DISTRICT_THREE_MAP.sectorLabel,
    subtitle: 'Укрепления и боссы',
    unlockCost: 320,
    rewardMult: 1.5,
    hpScale: 1.38,
    bossWave: 2,
    ambientTint: '#0f1714',
    accentColor: '#10b981',
  },
];

const MAP_BY_ID: Record<string, MapDistrictData> = {
  [DISTRICT_ONE_MAP.id]: DISTRICT_ONE_MAP,
  [DISTRICT_TWO_MAP.id]: DISTRICT_TWO_MAP,
  [DISTRICT_THREE_MAP.id]: DISTRICT_THREE_MAP,
};

export function getSectorMeta(id: string): SectorMeta {
  return SECTOR_CATALOG.find((s) => s.id === id) ?? SECTOR_CATALOG[0];
}

export function getSectorMap(id: string): MapDistrictData {
  return MAP_BY_ID[id] ?? DISTRICT_ONE_MAP;
}
