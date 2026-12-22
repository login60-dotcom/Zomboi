import React from 'react';
import {
  Bomb,
  Crosshair,
  Flame,
  Heart,
  Layers,
  Magnet,
  Package,
  RotateCw,
  Shield,
  Sparkles,
  Target,
  Wind,
  Zap,
} from 'lucide-react';
import { audioEngine } from '../game/core/AudioEngine';
import { RARITY_COLORS, RARITY_LABELS } from '../game/data/WeaponCatalog';
import type { UpgradeIconKey, UpgradeOffer } from '../game/types';

interface LevelUpModalProps {
  level: number;
  offers: UpgradeOffer[];
  onSelect: (upgradeId: string) => void;
}

const ICON_MAP: Record<UpgradeIconKey, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  damage: Flame,
  mag: Layers,
  reload: RotateCw,
  firerate: Zap,
  crit: Target,
  hp: Heart,
  armor: Shield,
  speed: Wind,
  explosive: Bomb,
  pierce: Crosshair,
  vamp: Sparkles,
  magnet: Magnet,
  ammo: Package,
};

export const LevelUpModal: React.FC<LevelUpModalProps> = ({ level, offers, onSelect }) => {
  if (offers.length === 0) return null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/74 p-3 backdrop-blur-sm"
      style={{
        paddingLeft: 'max(16px, var(--safe-left))',
        paddingRight: 'max(16px, var(--safe-right))',
        paddingTop: 'max(12px, var(--safe-top))',
        paddingBottom: 'max(12px, var(--safe-bottom))',
      }}
    >
      <div className="flex w-full max-w-[760px] flex-col items-center gap-3 rounded-xl border border-amber-400/35 bg-[#121518]/96 px-4 py-4 shadow-2xl">
        <div className="text-center">
          <p className="text-[11px] font-semibold tracking-widest text-amber-400 uppercase">
            Новый уровень · {level}
          </p>
          <h2 className="font-display mt-0.5 text-2xl font-bold tracking-wider text-white uppercase">
            Выберите улучшение
          </h2>
        </div>

        <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-3">
          {offers.map(({ def, currentStacks }) => {
            const Icon = ICON_MAP[def.icon] ?? Zap;
            const rarityColor = RARITY_COLORS[def.rarity];

            return (
              <button
                key={def.id}
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  audioEngine.playUpgradeSelect();
                  onSelect(def.id);
                }}
                className="group relative flex min-h-[126px] flex-col justify-between overflow-hidden rounded-lg border border-white/15 bg-[#1a1f24]/92 p-3 text-left transition-transform duration-100 active:scale-[0.97] hover:border-amber-300/60"
              >
                {/* Rarity accent stripe */}
                <span
                  className="pointer-events-none absolute top-0 right-0 left-0 h-1"
                  style={{ backgroundColor: rarityColor }}
                />

                <div className="flex w-full items-start justify-between gap-2 pt-1">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/35"
                    style={{ color: rarityColor }}
                  >
                    <Icon className="h-5 w-5" strokeWidth={2.2} />
                  </div>
                  <div className="text-right">
                    <span
                      className="block text-[9px] font-bold tracking-wider uppercase"
                      style={{ color: rarityColor }}
                    >
                      {RARITY_LABELS[def.rarity]}
                    </span>
                    <span className="font-mono-num text-[10px] text-neutral-400">
                      {currentStacks}/{def.maxStacks}
                    </span>
                  </div>
                </div>

                <div className="mt-2">
                  <div className="text-sm font-bold text-white leading-tight">{def.name}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-neutral-400">
                    {def.description}
                  </div>
                </div>

                <div
                  className="mt-2 border-t border-white/10 pt-1.5 text-xs font-bold tracking-wide"
                  style={{ color: rarityColor }}
                >
                  {def.statLabel}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
