import React, { useEffect, useState } from 'react';
import {
  Check,
  Cog,
  DollarSign,
  Home,
  Lock,
  Trophy,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { audioEngine } from '../game/core/AudioEngine';
import {
  BASE_FACILITIES,
  computeBaseBonuses,
  getBaseFacilityCost,
  getBaseFacilityLevel,
  getTotalBaseLevel,
  MAX_BASE_FACILITY_LEVEL,
} from '../game/data/BaseCatalog';
import { CHARACTER_CATALOG } from '../game/data/CharacterCatalog';
import { RARITY_COLORS, WEAPON_CATALOG } from '../game/data/WeaponCatalog';
import {
  getWeaponModCost,
  getWeaponModLevels,
  MAX_WEAPON_MOD_LEVEL,
  WEAPON_MOD_META,
} from '../game/data/WeaponModCatalog';
import type { BaseFacilityId, PlayerProgress, WeaponModKey } from '../game/types';

export type MetaHubTab = 'characters' | 'workshop' | 'base';

interface MetaHubModalProps {
  visible: boolean;
  initialTab?: MetaHubTab;
  progress: PlayerProgress;
  onUnlockCharacter: (charId: string) => void;
  onSelectCharacter: (charId: string) => void;
  onUpgradeWeaponMod: (weaponId: string, modKey: WeaponModKey) => void;
  onUpgradeBaseFacility: (facilityId: BaseFacilityId) => void;
  onClose: () => void;
}

export const MetaHubModal: React.FC<MetaHubModalProps> = ({
  visible,
  initialTab = 'characters',
  progress,
  onUnlockCharacter,
  onSelectCharacter,
  onUpgradeWeaponMod,
  onUpgradeBaseFacility,
  onClose,
}) => {
  const [tab, setTab] = useState<MetaHubTab>(initialTab);
  const [selectedWeaponId, setSelectedWeaponId] = useState<string>(WEAPON_CATALOG[0].id);

  useEffect(() => {
    if (visible) {
      setTab(initialTab);
    }
  }, [visible, initialTab]);

  if (!visible) return null;

  const activeWeapon =
    WEAPON_CATALOG.find((w) => w.id === selectedWeaponId) ?? WEAPON_CATALOG[0];
  const activeMods = getWeaponModLevels(progress.weaponMods, activeWeapon.id);
  const baseTotalLv = getTotalBaseLevel(progress.baseLevels);
  const baseBonuses = computeBaseBonuses(progress.baseLevels);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 backdrop-blur-sm"
      style={{
        paddingLeft: 'max(14px, var(--safe-left))',
        paddingRight: 'max(14px, var(--safe-right))',
        paddingTop: 'max(12px, var(--safe-top))',
        paddingBottom: 'max(12px, var(--safe-bottom))',
      }}
    >
      <div className="flex h-full max-h-[92vh] w-full max-w-[840px] flex-col overflow-hidden rounded-xl border border-white/15 bg-[#121518]/97 shadow-2xl">
        {/* Header with Banked Resources & Records */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-xl font-bold tracking-wider text-white uppercase">
              Выжившие и мастерская
            </h2>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="flex items-center gap-0.5 rounded bg-emerald-500/15 px-2 py-0.5 font-mono-num text-emerald-300">
                <DollarSign className="h-3.5 w-3.5" />
                {progress.bankCash}
              </span>
              <span className="flex items-center gap-1 rounded bg-white/8 px-2 py-0.5 font-mono-num text-slate-200">
                <Cog className="h-3.5 w-3.5 text-slate-300" />
                {progress.bankScrap}
              </span>
              <span className="hidden items-center gap-1 rounded bg-amber-500/12 px-2 py-0.5 font-mono-num text-amber-300 sm:flex">
                <Trophy className="h-3.5 w-3.5" />
                Волна {progress.bestWave} · {progress.bestKills} убито
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              audioEngine.unlock();
              audioEngine.playUiTap();
              onClose();
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-neutral-100 active:bg-white/15"
            aria-label="Закрыть"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 gap-2 border-b border-white/10 px-4 py-2">
          <button
            type="button"
            onClick={() => {
              audioEngine.unlock();
              audioEngine.playUiTap();
              setTab('characters');
            }}
            className={`flex h-10 items-center gap-1.5 rounded-lg border px-4 text-xs font-bold transition-colors ${
              tab === 'characters'
                ? 'border-amber-400/75 bg-amber-500/20 text-amber-200'
                : 'border-white/12 bg-white/5 text-neutral-300'
            }`}
          >
            <User className="h-4 w-4" />
            Персонажи ({progress.unlockedCharacterIds.length}/{CHARACTER_CATALOG.length})
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.unlock();
              audioEngine.playUiTap();
              setTab('workshop');
            }}
            className={`flex h-10 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-bold transition-colors ${
              tab === 'workshop'
                ? 'border-amber-400/75 bg-amber-500/20 text-amber-200'
                : 'border-white/12 bg-white/5 text-neutral-300'
            }`}
          >
            <Wrench className="h-4 w-4" />
            Моды оружия
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.unlock();
              audioEngine.playUiTap();
              setTab('base');
            }}
            className={`flex h-10 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-bold transition-colors ${
              tab === 'base'
                ? 'border-emerald-400/75 bg-emerald-500/20 text-emerald-200'
                : 'border-white/12 bg-white/5 text-neutral-300'
            }`}
          >
            <Home className="h-4 w-4" />
            База ({baseTotalLv}/{BASE_FACILITIES.length * MAX_BASE_FACILITY_LEVEL})
          </button>
        </div>

        {/* Tab Body */}
        {tab === 'characters' ? (
          <div className="grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-3 sm:grid-cols-2 lg:grid-cols-3">
            {CHARACTER_CATALOG.map((c) => {
              const unlocked = progress.unlockedCharacterIds.includes(c.id);
              const selected = progress.selectedCharacterId === c.id;
              const canBuy = !unlocked && progress.bankCash >= c.unlockCost;
              const startWeapon =
                WEAPON_CATALOG.find((w) => w.id === c.startWeaponId)?.name ?? c.startWeaponId;

              return (
                <div
                  key={c.id}
                  className={`relative flex flex-col justify-between overflow-hidden rounded-lg border p-3 ${
                    selected
                      ? 'border-amber-400/80 bg-amber-500/12'
                      : 'border-white/12 bg-[#1a1f24]/92'
                  }`}
                >
                  <span
                    className="pointer-events-none absolute top-0 bottom-0 left-0 w-1"
                    style={{ backgroundColor: c.accentColor }}
                  />

                  <div className="pl-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className="text-[10px] font-bold tracking-wider uppercase"
                          style={{ color: c.accentColor }}
                        >
                          {c.role}
                        </span>
                        <h3 className="text-base font-bold text-white leading-tight">{c.name}</h3>
                      </div>
                      {selected ? (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-neutral-950">
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      ) : !unlocked ? (
                        <Lock className="h-4 w-4 text-neutral-500" />
                      ) : null}
                    </div>

                    <p className="mt-1 text-[11px] leading-snug text-neutral-400">{c.description}</p>

                    <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] text-neutral-300">
                      <div>
                        <span className="text-neutral-500">Старт: </span>
                        <span className="font-semibold text-neutral-100">{startWeapon}</span>
                      </div>
                      <div>
                        <span className="text-neutral-500">HP: </span>
                        <span className="font-mono-num font-semibold">
                          {c.maxHpBonus >= 0 ? `+${c.maxHpBonus}` : c.maxHpBonus}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-500">Броня: </span>
                        <span className="font-mono-num font-semibold">+{c.maxArmorBonus}</span>
                      </div>
                      <div>
                        <span className="text-neutral-500">Урон: </span>
                        <span className="font-mono-num font-semibold">
                          {Math.round(c.damageMult * 100)}%
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-500">Скорость: </span>
                        <span className="font-mono-num font-semibold">
                          {Math.round(c.speedMult * 100)}%
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-500">Стартовые: </span>
                        <span className="font-mono-num font-semibold">
                          {c.startMedkits} апт · {c.startGrenades} гр
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pl-2">
                    {unlocked ? (
                      <button
                        type="button"
                        disabled={selected}
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playUiTap();
                          onSelectCharacter(c.id);
                        }}
                        className={`h-10 w-full rounded-lg text-xs font-bold transition-transform active:scale-97 ${
                          selected
                            ? 'bg-amber-500/25 text-amber-200'
                            : 'bg-amber-500 text-neutral-950'
                        }`}
                      >
                        {selected ? 'Выбран' : 'Выбрать'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playUpgradeSelect();
                          onUnlockCharacter(c.id);
                        }}
                        className={`flex h-10 w-full items-center justify-center gap-1 rounded-lg text-xs font-bold transition-transform active:scale-97 ${
                          canBuy
                            ? 'bg-emerald-500 text-neutral-950'
                            : 'border border-white/10 bg-white/5 text-neutral-500'
                        }`}
                      >
                        Открыть за ${c.unlockCost}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : tab === 'base' ? (
          <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3">
            {/* Active Base Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-[11px] text-emerald-100">
              <span className="font-bold tracking-wide text-emerald-300 uppercase">
                Убежище ур. {baseTotalLv}
              </span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-num text-[10px] text-neutral-200">
                <span>+{baseBonuses.maxHpBonus} HP</span>
                <span>+{baseBonuses.maxArmorBonus} броня</span>
                <span>+{Math.round((baseBonuses.damageMult - 1) * 100)}% урон</span>
                <span>+${baseBonuses.startCashBonus} старт</span>
                <span>+{Math.round((baseBonuses.xpMult - 1) * 100)}% XP</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {BASE_FACILITIES.map((def) => {
                const lv = getBaseFacilityLevel(progress.baseLevels, def.id);
                const isMax = lv >= MAX_BASE_FACILITY_LEVEL;
                const cost = getBaseFacilityCost(def, lv);
                const canAfford =
                  !isMax && progress.bankCash >= cost.cash && progress.bankScrap >= cost.scrap;

                return (
                  <div
                    key={def.id}
                    className="relative flex flex-col justify-between gap-2.5 overflow-hidden rounded-lg border border-white/12 bg-[#1a1f24]/92 p-3"
                  >
                    <span
                      className="pointer-events-none absolute top-0 bottom-0 left-0 w-1"
                      style={{ backgroundColor: def.accentColor }}
                    />
                    <div className="pl-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-white">{def.name}</h3>
                        <span
                          className="font-mono-num text-[11px] font-bold"
                          style={{ color: isMax ? '#fde047' : def.accentColor }}
                        >
                          {lv}/{MAX_BASE_FACILITY_LEVEL}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] leading-snug text-neutral-400">
                        {def.description}
                      </p>
                      <div className="mt-1.5 text-[10px] font-semibold text-neutral-200">
                        {def.perLevelLabel}
                      </div>

                      <div className="mt-2 flex gap-1">
                        {Array.from({ length: MAX_BASE_FACILITY_LEVEL }).map((_, idx) => (
                          <span
                            key={idx}
                            className="h-1.5 flex-1 rounded-full"
                            style={{
                              backgroundColor:
                                idx < lv ? def.accentColor : 'rgba(255,255,255,0.12)',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="pl-2">
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playQuestComplete();
                          onUpgradeBaseFacility(def.id);
                        }}
                        className={`flex h-9 w-full items-center justify-center gap-2 rounded-md text-[11px] font-bold transition-transform active:scale-97 ${
                          isMax
                            ? 'bg-amber-500/18 text-amber-300'
                            : canAfford
                              ? 'bg-emerald-500 text-neutral-950'
                              : 'border border-white/10 bg-white/5 text-neutral-500'
                        }`}
                      >
                        {isMax ? (
                          'МАКСИМУМ'
                        ) : (
                          <>
                            <span>{lv === 0 ? 'Построить' : 'Улучшить'}</span>
                            <span className="font-mono-num">
                              ${cost.cash} · {cost.scrap} дет.
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-3 overflow-hidden p-3 sm:flex-row">
            {/* Left weapon selector list */}
            <div className="flex max-h-[120px] shrink-0 gap-1.5 overflow-x-auto sm:max-h-full sm:w-[220px] sm:flex-col sm:overflow-y-auto">
              {WEAPON_CATALOG.map((w) => {
                const isSel = w.id === activeWeapon.id;
                const mods = getWeaponModLevels(progress.weaponMods, w.id);
                const totalLv = mods.damage + mods.mag + mods.reload + mods.fireRate;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playUiTap();
                      setSelectedWeaponId(w.id);
                    }}
                    className={`flex shrink-0 items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      isSel
                        ? 'border-amber-400/75 bg-amber-500/15'
                        : 'border-white/10 bg-[#1a1f24] hover:border-white/25'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className="truncate text-xs font-bold"
                        style={{ color: RARITY_COLORS[w.rarity] }}
                      >
                        {w.name}
                      </div>
                      <div className="font-mono-num text-[9px] text-neutral-400">
                        Урон {w.damage}
                        {w.pellets > 1 ? `×${w.pellets}` : ''} · Маг {w.magSize}
                      </div>
                    </div>
                    {totalLv > 0 && (
                      <span className="font-mono-num shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        +{totalLv}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Right 4-slot modification panel */}
            <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto rounded-lg border border-white/12 bg-[#161a1e] p-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div>
                  <div
                    className="text-base font-bold"
                    style={{ color: RARITY_COLORS[activeWeapon.rarity] }}
                  >
                    {activeWeapon.name}
                  </div>
                  <div className="text-[10px] text-neutral-400">
                    Постоянные модификации сохраняются между забегами
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {WEAPON_MOD_META.map((meta) => {
                  const lv = activeMods[meta.key];
                  const isMax = lv >= MAX_WEAPON_MOD_LEVEL;
                  const cost = getWeaponModCost(meta, lv);
                  const canAfford =
                    !isMax && progress.bankCash >= cost.cash && progress.bankScrap >= cost.scrap;

                  return (
                    <div
                      key={meta.key}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-white/10 bg-[#1e242a] p-3"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-white">{meta.label}</span>
                          <span className="font-mono-num text-[11px] font-semibold text-amber-300">
                            {lv}/{MAX_WEAPON_MOD_LEVEL}
                          </span>
                        </div>
                        <div className="text-[10px] text-neutral-400">{meta.perLevelLabel}</div>

                        {/* Pip bar */}
                        <div className="mt-2 flex gap-1">
                          {Array.from({ length: MAX_WEAPON_MOD_LEVEL }).map((_, idx) => (
                            <span
                              key={idx}
                              className={`h-1.5 flex-1 rounded-full ${
                                idx < lv ? 'bg-amber-400' : 'bg-white/12'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playUpgradeSelect();
                          onUpgradeWeaponMod(activeWeapon.id, meta.key);
                        }}
                        className={`flex h-9 w-full items-center justify-center gap-2 rounded-md text-[11px] font-bold transition-transform active:scale-97 ${
                          isMax
                            ? 'bg-amber-500/18 text-amber-300'
                            : canAfford
                              ? 'bg-emerald-500 text-neutral-950'
                              : 'border border-white/10 bg-white/5 text-neutral-500'
                        }`}
                      >
                        {isMax ? (
                          'МАКСИМУМ'
                        ) : (
                          <>
                            <span>Улучшить</span>
                            <span className="font-mono-num">
                              ${cost.cash} · {cost.scrap} дет.
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
