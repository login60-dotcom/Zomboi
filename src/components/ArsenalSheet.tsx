import React, { useMemo, useState } from 'react';
import { Check, Flame, X, Zap } from 'lucide-react';
import { audioEngine } from '../game/core/AudioEngine';
import {
  CATEGORY_LABELS,
  RARITY_COLORS,
  RARITY_LABELS,
  WEAPON_CATALOG,
} from '../game/data/WeaponCatalog';
import type { WeaponCategory } from '../game/types';

interface ArsenalSheetProps {
  visible: boolean;
  activeWeaponId: string;
  onEquipWeapon: (id: string) => void;
  onClose: () => void;
}

type CategoryFilter = 'all' | WeaponCategory;

const FILTER_ORDER: CategoryFilter[] = ['all', 'pistol', 'shotgun', 'auto', 'sniper', 'special'];

const FILTER_LABEL: Record<CategoryFilter, string> = {
  all: 'Все',
  ...CATEGORY_LABELS,
};

export const ArsenalSheet: React.FC<ArsenalSheetProps> = ({
  visible,
  activeWeaponId,
  onEquipWeapon,
  onClose,
}) => {
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const weapons = useMemo(() => {
    if (filter === 'all') return WEAPON_CATALOG;
    return WEAPON_CATALOG.filter((w) => w.category === filter);
  }, [filter]);

  if (!visible) return null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-3 backdrop-blur-sm"
      style={{
        paddingLeft: 'max(14px, var(--safe-left))',
        paddingRight: 'max(14px, var(--safe-right))',
        paddingTop: 'max(12px, var(--safe-top))',
        paddingBottom: 'max(12px, var(--safe-bottom))',
      }}
    >
      <div className="flex h-full max-h-[92vh] w-full max-w-[820px] flex-col overflow-hidden rounded-xl border border-white/15 bg-[#121518]/96 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-2.5">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wider text-white uppercase">
              Оружейная
            </h2>
            <p className="text-[11px] text-neutral-400">
              {WEAPON_CATALOG.length} видов вооружения · нажмите на карточку, чтобы взять
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.unlock();
              audioEngine.playUiTap();
              onClose();
            }}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-neutral-100 active:bg-white/15"
            aria-label="Закрыть оружейную"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-white/10 px-4 py-2">
          {FILTER_ORDER.map((cat) => {
            const active = filter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  audioEngine.playUiTap();
                  setFilter(cat);
                }}
                className={`min-h-[38px] shrink-0 rounded-md border px-3 text-xs font-semibold transition-colors active:scale-95 ${
                  active
                    ? 'border-amber-400/75 bg-amber-500/20 text-amber-200'
                    : 'border-white/12 bg-white/5 text-neutral-300'
                }`}
              >
                {FILTER_LABEL[cat]}
              </button>
            );
          })}
        </div>

        {/* Scrollable Weapons Grid */}
        <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto p-3 sm:grid-cols-3">
          {weapons.map((w) => {
            const isEquipped = w.id === activeWeaponId;
            const rarityColor = RARITY_COLORS[w.rarity];

            return (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  onEquipWeapon(w.id);
                }}
                className={`group relative flex min-h-[108px] flex-col justify-between overflow-hidden rounded-lg border p-2.5 text-left transition-colors active:scale-[0.98] ${
                  isEquipped
                    ? 'border-amber-400/80 bg-amber-500/12'
                    : 'border-white/12 bg-[#1a1f24]/90 hover:border-white/25'
                }`}
              >
                {/* Rarity Left Accent Bar */}
                <span
                  className="pointer-events-none absolute top-0 bottom-0 left-0 w-1"
                  style={{ backgroundColor: rarityColor }}
                />

                <div className="flex w-full items-start justify-between gap-2 pl-1.5">
                  <div className="min-w-0">
                    <div
                      className="text-[10px] font-semibold tracking-wide uppercase"
                      style={{ color: rarityColor }}
                    >
                      {RARITY_LABELS[w.rarity]}
                    </div>
                    <div className="truncate text-sm font-bold text-white">{w.name}</div>
                  </div>
                  {isEquipped ? (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500 text-neutral-950">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                  ) : w.projectileKind === 'flame' ? (
                    <Flame className="h-4 w-4 shrink-0 text-orange-400" />
                  ) : w.projectileKind === 'electric' ? (
                    <Zap className="h-4 w-4 shrink-0 text-sky-400" />
                  ) : null}
                </div>

                {/* Stat Readouts */}
                <div className="mt-2 grid grid-cols-3 gap-x-2 gap-y-1 pl-1.5 text-[10px] text-neutral-400">
                  <div>
                    <span className="block text-[9px] text-neutral-500">Урон</span>
                    <span className="font-mono-num font-semibold text-neutral-100">
                      {w.damage}
                      {w.pellets > 1 ? `×${w.pellets}` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] text-neutral-500">Темп</span>
                    <span className="font-mono-num font-semibold text-neutral-100">
                      {w.fireRate.toFixed(1)}/с
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] text-neutral-500">Магазин</span>
                    <span className="font-mono-num font-semibold text-neutral-100">
                      {w.magSize}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] text-neutral-500">Дальн.</span>
                    <span className="font-mono-num font-semibold text-neutral-200">{w.range}</span>
                  </div>
                  <div>
                    <span className="block text-[9px] text-neutral-500">Перез.</span>
                    <span className="font-mono-num font-semibold text-neutral-200">
                      {w.reloadTime.toFixed(1)}с
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] text-neutral-500">
                      {w.chainCount ? 'Цепь' : 'Проб.'}
                    </span>
                    <span className="font-mono-num font-semibold text-amber-300">
                      {w.chainCount ? `×${w.chainCount}` : w.pierce}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
