import React from 'react';
import {
  Bomb,
  Cog,
  Disc,
  DollarSign,
  Heart,
  Layers,
  Package,
  Shield,
  X,
} from 'lucide-react';
import { audioEngine } from '../game/core/AudioEngine';
import type { SupplyPurchaseKind, SurvivorSnapshot } from '../game/types';

interface InventorySheetProps {
  visible: boolean;
  survivor: SurvivorSnapshot;
  onUseMedkit: () => void;
  onBuySupply: (kind: SupplyPurchaseKind) => void;
  onOpenArsenal: () => void;
  onClose: () => void;
}

const SUPPLY_OFFERS: Array<{
  kind: SupplyPurchaseKind;
  name: string;
  desc: string;
  cost: number;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  accent: string;
}> = [
  {
    kind: 'medkit',
    name: 'Аптечка',
    desc: '+1 в рюкзак (+45 HP)',
    cost: 80,
    icon: Heart,
    accent: 'text-red-400',
  },
  {
    kind: 'ammo',
    name: 'Боеприпасы',
    desc: '+45% резерва для всего оружия',
    cost: 60,
    icon: Package,
    accent: 'text-amber-300',
  },
  {
    kind: 'armor',
    name: 'Бронепластина',
    desc: '+35 защиты сразу',
    cost: 90,
    icon: Shield,
    accent: 'text-sky-400',
  },
  {
    kind: 'grenade',
    name: 'Гранаты ×2',
    desc: 'Осколочные заряды',
    cost: 70,
    icon: Bomb,
    accent: 'text-orange-400',
  },
  {
    kind: 'mine',
    name: 'Мины ×2',
    desc: 'Противопехотные ловушки',
    cost: 75,
    icon: Disc,
    accent: 'text-rose-400',
  },
];

export const InventorySheet: React.FC<InventorySheetProps> = ({
  visible,
  survivor,
  onUseMedkit,
  onBuySupply,
  onOpenArsenal,
  onClose,
}) => {
  if (!visible) return null;

  const canHeal = survivor.medkits > 0 && survivor.hp < survivor.maxHp;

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
      <div className="flex h-full max-h-[92vh] w-full max-w-[740px] flex-col overflow-hidden rounded-xl border border-white/15 bg-[#121518]/96 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-2.5">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wider text-white uppercase">
              Инвентарь и припасы
            </h2>
            <p className="text-[11px] text-neutral-400">
              Открыто контейнеров:{' '}
              <span className="font-mono-num font-semibold text-amber-300">
                {survivor.openedContainers}/{survivor.totalContainers}
              </span>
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
            aria-label="Закрыть инвентарь"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
          {/* Currency & Resources Row */}
          <div className="grid grid-cols-3 gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2">
              <DollarSign className="h-4.5 w-4.5 text-emerald-400" />
              <div>
                <div className="text-[9px] text-neutral-400 uppercase">Наличные</div>
                <div className="font-mono-num text-base font-bold text-emerald-300">
                  ${survivor.money}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-white/12 bg-white/5 px-3 py-2">
              <Cog className="h-4.5 w-4.5 text-slate-300" />
              <div>
                <div className="text-[9px] text-neutral-400 uppercase">Детали</div>
                <div className="font-mono-num text-base font-bold text-slate-200">
                  {survivor.scrap}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playUiTap();
                onOpenArsenal();
              }}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/14 px-2 py-2 text-xs font-bold text-amber-200 active:scale-95"
            >
              <Layers className="h-4 w-4" />
              Оружейная
            </button>
          </div>

          {/* Active Consumables */}
          <div>
            <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
              Снаряжение в рюкзаке
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!canHeal}
                onClick={() => {
                  audioEngine.unlock();
                  onUseMedkit();
                }}
                className={`flex min-h-[58px] items-center justify-between rounded-lg border px-3 py-2 text-left transition-transform active:scale-97 ${
                  canHeal
                    ? 'border-red-400/55 bg-red-500/15 text-white'
                    : 'border-white/10 bg-white/4 text-neutral-500'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Heart className="h-4.5 w-4.5 text-red-400" />
                  <div>
                    <div className="text-xs font-bold">Аптечка</div>
                    <div className="text-[10px] text-neutral-400">
                      {canHeal ? 'Применить' : 'HP полно'}
                    </div>
                  </div>
                </div>
                <span className="font-mono-num text-sm font-bold">{survivor.medkits}</span>
              </button>

              <div className="flex min-h-[58px] items-center justify-between rounded-lg border border-white/12 bg-white/5 px-3 py-2">
                <div className="flex items-center gap-2">
                  <Bomb className="h-4.5 w-4.5 text-orange-400" />
                  <div className="text-xs font-bold text-neutral-100">Гранаты</div>
                </div>
                <span className="font-mono-num text-sm font-bold text-orange-300">
                  {survivor.weapon.grenades}
                </span>
              </div>

              <div className="flex min-h-[58px] items-center justify-between rounded-lg border border-white/12 bg-white/5 px-3 py-2">
                <div className="flex items-center gap-2">
                  <Disc className="h-4.5 w-4.5 text-rose-400" />
                  <div className="text-xs font-bold text-neutral-100">Мины</div>
                </div>
                <span className="font-mono-num text-sm font-bold text-rose-300">
                  {survivor.weapon.mines}
                </span>
              </div>
            </div>
          </div>

          {/* Field Supply Exchange (real spending for scavenged cash) */}
          <div>
            <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
              Полевой обмен за наличные
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SUPPLY_OFFERS.map((offer) => {
                const Icon = offer.icon;
                const affordable = survivor.money >= offer.cost;
                return (
                  <button
                    key={offer.kind}
                    type="button"
                    disabled={!affordable}
                    onClick={() => {
                      audioEngine.unlock();
                      onBuySupply(offer.kind);
                    }}
                    className={`flex min-h-[64px] items-center justify-between gap-2 rounded-lg border p-2.5 text-left transition-transform active:scale-97 ${
                      affordable
                        ? 'border-white/15 bg-[#1a1f24] text-white hover:border-emerald-400/50'
                        : 'border-white/8 bg-white/3 text-neutral-500'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Icon className={`h-4.5 w-4.5 shrink-0 ${offer.accent}`} strokeWidth={2.2} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{offer.name}</div>
                        <div className="truncate text-[9px] text-neutral-400">{offer.desc}</div>
                      </div>
                    </div>
                    <span
                      className={`font-mono-num shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold ${
                        affordable
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-white/5 text-neutral-500'
                      }`}
                    >
                      ${offer.cost}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
