import React from 'react';
import {
  Cog,
  DollarSign,
  Home,
  Lock,
  MapPin,
  Play,
  Settings,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getSectorMeta, SECTOR_CATALOG } from '../game/maps/SectorCatalog';
import type { AudioSettings, PlayerProgress } from '../game/types';

interface TitleScreenProps {
  audio: AudioSettings;
  progress: PlayerProgress;
  onStart: () => void;
  onSelectDistrict: (districtId: string) => void;
  onOpenMetaHub: () => void;
  onOpenBase: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

/**
 * Full-bleed atmospheric title overlay floating over the live animated city canvas.
 * Includes interactive sector picker (3 districts with unlock & reward multipliers).
 */
export const TitleScreen: React.FC<TitleScreenProps> = ({
  audio,
  progress,
  onStart,
  onSelectDistrict,
  onOpenMetaHub,
  onOpenBase,
  onOpenSettings,
  onToggleMute,
}) => {
  const activeSector = getSectorMeta(progress.selectedDistrictId);

  return (
    <div className="hud-safe fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-r from-[#090b0e]/90 via-[#090b0e]/50 to-transparent">
      {/* Top quiet bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-neutral-300/90">
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-amber-400" />
            {activeSector.name}
          </span>
          <span aria-hidden="true">·</span>
          <span>{activeSector.sectorLabel}</span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="hidden items-center gap-0.5 font-mono-num text-emerald-300 sm:flex">
            <DollarSign className="h-3.5 w-3.5" />
            {progress.bankCash}
          </span>
          <span className="hidden items-center gap-1 font-mono-num text-slate-300 sm:flex">
            <Cog className="h-3.5 w-3.5" />
            {progress.bankScrap}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-black/45 text-neutral-100 backdrop-blur-sm transition-colors active:bg-white/15"
            aria-label="Открыть настройки"
          >
            <Settings className="h-4.5 w-4.5 text-amber-300" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-black/45 text-neutral-100 backdrop-blur-sm transition-colors active:bg-white/15"
            aria-label={audio.muted ? 'Включить звук' : 'Выключить звук'}
          >
            {audio.muted ? (
              <VolumeX className="h-4.5 w-4.5 text-neutral-400" />
            ) : (
              <Volume2 className="h-4.5 w-4.5" />
            )}
          </button>
        </div>
      </div>

      {/* Main Focal Lockup + Sector Selector */}
      <div className="my-auto flex max-w-2xl flex-col items-start gap-3 pl-2 sm:pl-6">
        <div>
          <h1 className="font-display text-[clamp(2.5rem,7.5vw,4.4rem)] leading-[0.9] font-bold tracking-wide text-neutral-50 uppercase drop-shadow-[0_6px_24px_rgba(0,0,0,0.8)]">
            Dead City
          </h1>
          <p className="font-display mt-1 text-[clamp(1rem,2.6vw,1.5rem)] font-medium tracking-[0.22em] text-amber-400 uppercase drop-shadow">
            Last Survivor
          </p>
        </div>

        {/* 3 Playable Sectors */}
        <div className="flex w-full flex-wrap items-stretch gap-2">
          {SECTOR_CATALOG.map((sector) => {
            const unlocked = progress.unlockedDistrictIds.includes(sector.id);
            const selected = progress.selectedDistrictId === sector.id;
            const canAfford = progress.bankCash >= sector.unlockCost;
            return (
              <button
                key={sector.id}
                type="button"
                onClick={() => onSelectDistrict(sector.id)}
                disabled={!unlocked && !canAfford}
                className={`flex min-w-[138px] flex-col items-start gap-0.5 rounded-lg border px-2.5 py-1.5 text-left backdrop-blur-sm transition-all active:scale-[0.97] ${
                  selected
                    ? 'border-amber-400 bg-amber-500/20 text-white'
                    : unlocked
                      ? 'border-white/15 bg-black/50 text-neutral-200'
                      : canAfford
                        ? 'border-emerald-400/50 bg-black/55 text-neutral-200'
                        : 'border-white/10 bg-black/40 text-neutral-500 opacity-70'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2 text-[10px] font-bold uppercase">
                  <span style={{ color: selected ? '#fde68a' : sector.accentColor }}>
                    {sector.sectorLabel}
                  </span>
                  {unlocked ? (
                    <span className="font-mono-num text-[9px] text-emerald-300">
                      ×{sector.rewardMult.toFixed(2).replace(/\.00$/, '')}
                    </span>
                  ) : (
                    <span className="flex items-center gap-0.5 font-mono-num text-[9px] text-amber-300">
                      <Lock className="h-2.5 w-2.5" />${sector.unlockCost}
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold leading-tight">{sector.name}</span>
                <span className="text-[9px] leading-tight text-neutral-400">{sector.subtitle}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onStart}
            className="flex h-12 min-w-[172px] items-center justify-center gap-2.5 rounded-lg bg-amber-500 px-7 text-base font-bold tracking-wide text-neutral-950 shadow-[0_8px_28px_rgba(245,158,11,0.35)] transition-transform duration-150 hover:bg-amber-400 active:scale-[0.97]"
          >
            <Play className="h-5 w-5 fill-current" />
            ИГРАТЬ
          </button>

          <button
            type="button"
            onClick={onOpenMetaHub}
            className="flex h-12 items-center justify-center gap-2 rounded-lg border border-white/20 bg-black/55 px-4 text-sm font-bold tracking-wide text-neutral-100 backdrop-blur-sm transition-transform duration-150 active:scale-[0.97]"
          >
            <Users className="h-4.5 w-4.5 text-amber-300" />
            Бойцы и моды
          </button>

          <button
            type="button"
            onClick={onOpenBase}
            className="flex h-12 items-center justify-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-4 text-sm font-bold tracking-wide text-emerald-200 backdrop-blur-sm transition-transform duration-150 active:scale-[0.97]"
          >
            <Home className="h-4.5 w-4.5 text-emerald-300" />
            База
          </button>
        </div>
      </div>

      {/* Quiet bottom hint & best record */}
      <div className="flex items-center justify-between text-xs text-neutral-400/90">
        <span>Левый джойстик — движение · Спринт справа</span>
        {progress.bestKills > 0 && (
          <span className="flex items-center gap-1 font-mono-num text-amber-300/90">
            <Trophy className="h-3.5 w-3.5" />
            Рекорд: Волна {progress.bestWave} · {progress.bestKills}
          </span>
        )}
      </div>
    </div>
  );
};
