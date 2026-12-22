import React, { useEffect, useRef } from 'react';
import {
  Backpack,
  CheckCircle2,
  ChevronRight,
  Crosshair,
  DollarSign,
  Flame,
  Heart,
  Home,
  Layers,
  Pause,
  PlaneTakeoff,
  Play,
  Radio,
  RotateCcw,
  Settings,
  Shield,
  Skull,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { RARITY_COLORS } from '../game/data/WeaponCatalog';
import type {
  AimMode,
  AudioSettings,
  MinimapData,
  RunEndReport,
  SurvivorSnapshot,
} from '../game/types';

interface HudOverlayProps {
  survivor: SurvivorSnapshot;
  minimapData: MinimapData | null;
  zoneName: string;
  audio: AudioSettings;
  isPaused: boolean;
  isGameOver: boolean;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleAimMode: () => void;
  onToggleAutoFire: () => void;
  onOpenArsenal: () => void;
  onOpenInventory: () => void;
  onOpenMetaHub: () => void;
  onOpenSettings: () => void;
  onReturnToTitle: () => void;
  lastRunReport: RunEndReport | null;
  onRestart: () => void;
}

const MINIMAP_W = 132;
const MINIMAP_H = 98;

function formatTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  survivor,
  minimapData,
  zoneName,
  audio,
  isPaused,
  isGameOver,
  onTogglePause,
  onToggleMute,
  onToggleAimMode,
  onToggleAutoFire,
  onOpenArsenal,
  onOpenInventory,
  onOpenMetaHub,
  onOpenSettings,
  onReturnToTitle,
  lastRunReport,
  onRestart,
}) => {
  const mapCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas || !minimapData) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sx = MINIMAP_W / minimapData.worldWidth;
    const sy = MINIMAP_H / minimapData.worldHeight;

    ctx.fillStyle = '#181c19';
    ctx.fillRect(0, 0, MINIMAP_W, MINIMAP_H);

    ctx.fillStyle = '#31363c';
    for (const r of minimapData.roads) {
      ctx.fillRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy);
    }

    for (const o of minimapData.obstacles) {
      if (o.kind === 'building') {
        ctx.fillStyle = '#53575c';
        ctx.fillRect(o.x * sx, o.y * sy, o.w * sx, o.h * sy);
      } else if (o.kind === 'vehicle') {
        ctx.fillStyle = '#8b7e66';
        ctx.fillRect(
          (o.x - o.w * 0.45) * sx,
          (o.y - o.h * 0.45) * sy,
          Math.max(2, o.w * 0.9 * sx),
          Math.max(2, o.h * 0.9 * sy)
        );
      } else {
        ctx.fillStyle = '#73787d';
        ctx.fillRect(
          (o.x - o.w / 2) * sx,
          (o.y - o.h / 2) * sy,
          Math.max(1.5, o.w * sx),
          Math.max(1.5, o.h * sy)
        );
      }
    }

    // Live zombie blips on minimap
    if (survivor.enemies) {
      ctx.fillStyle = '#ef4444';
      for (const e of survivor.enemies) {
        ctx.beginPath();
        ctx.arc(e.x * sx, e.y * sy, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Burning barrels (amber landmarks)
    ctx.fillStyle = '#f59e0b';
    for (const f of minimapData.fires) {
      ctx.beginPath();
      ctx.arc(f.x * sx, f.y * sy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Unopened loot containers & secret stashes
    if (survivor.containers) {
      for (const c of survivor.containers) {
        ctx.fillStyle = c.kind === 'secret_stash' ? '#c084fc' : c.kind === 'med_case' ? '#f87171' : '#facc15';
        ctx.fillRect(c.x * sx - 1.5, c.y * sy - 1.5, 3, 3);
      }
    }

    // Quest black-box beacons (sky blue diamonds)
    if (survivor.questBeacons) {
      ctx.fillStyle = '#38bdf8';
      for (const b of survivor.questBeacons) {
        const bx = b.x * sx;
        const by = b.y * sy;
        ctx.beginPath();
        ctx.moveTo(bx, by - 3.2);
        ctx.lineTo(bx + 3.2, by);
        ctx.lineTo(bx, by + 3.2);
        ctx.lineTo(bx - 3.2, by);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Active world event marker (airdrop / radio beacon)
    if (survivor.activeEvent && survivor.activeEvent.kind !== 'horde_surge') {
      const ev = survivor.activeEvent;
      ctx.strokeStyle = ev.kind === 'airdrop' ? '#facc15' : '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ev.x * sx, ev.y * sy, 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Evacuation helipad zone (emerald beacon)
    if (survivor.evacuation && survivor.evacuation.state !== 'locked') {
      const ex = survivor.evacuation.x * sx;
      const ey = survivor.evacuation.y * sy;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
      ctx.beginPath();
      ctx.arc(ex, ey, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Survivor position & flashlight cone
    const px = survivor.x * sx;
    const py = survivor.y * sy;
    ctx.fillStyle = 'rgba(255, 240, 195, 0.28)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, 13, survivor.angle - 0.32, survivor.angle + 0.32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(px, py, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0d0f12';
    ctx.lineWidth = 1;
    ctx.stroke();
  }, [
    minimapData,
    survivor.x,
    survivor.y,
    survivor.angle,
    survivor.enemies,
    survivor.containers,
    survivor.questBeacons,
    survivor.activeEvent,
    survivor.evacuation,
  ]);

  const hpPct = Math.max(0, Math.min(100, (survivor.hp / survivor.maxHp) * 100));
  const armorPct = Math.max(0, Math.min(100, (survivor.armor / survivor.maxArmor) * 100));
  const staminaPct = Math.max(0, Math.min(100, (survivor.stamina / survivor.maxStamina) * 100));
  const xpPct = Math.max(0, Math.min(100, (survivor.xp / Math.max(1, survivor.xpToNext)) * 100));
  const aimModeLabel: Record<AimMode, string> = { auto: 'Авто', manual: 'Ручн' };
  const accuracy =
    survivor.shotsFired > 0
      ? Math.min(100, Math.round((survivor.targetsHit / survivor.shotsFired) * 100))
      : 0;

  return (
    <>
      {/* Subtle crimson edge flash on incoming damage */}
      {survivor.damageFlash > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 z-15"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(180,20,20,0) 48%, rgba(210,32,28,0.58) 100%)',
            opacity: survivor.damageFlash,
          }}
        />
      )}

      {/* TOP BAR */}
      <div className="hud-safe pointer-events-none fixed top-0 right-0 left-0 z-30 flex items-start justify-between gap-3">
        {/* Top-left: Survivor Vitals + Active Weapon Ammo + Wave/Kills */}
        <div className="flex flex-col gap-1.5 rounded-lg border border-white/12 bg-black/55 px-3 py-2 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wide text-neutral-300">
            <span className="flex items-center gap-1.5 font-display text-xs tracking-wider text-neutral-100 uppercase">
              <span className="rounded bg-emerald-500/25 px-1 py-0.2 font-mono-num text-[10px] font-bold text-emerald-300">
                УР.{survivor.level}
              </span>
              Выживший
            </span>
            <span className="font-mono-num text-[10px] text-neutral-400">
              {Math.round(survivor.hp)} / {survivor.maxHp}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Heart className="h-3 w-3 shrink-0 text-red-400" strokeWidth={2.4} />
            <div className="h-2 w-28 overflow-hidden rounded-full bg-white/12">
              <div
                className="h-full bg-gradient-to-r from-red-600 to-red-400 transition-[width] duration-150"
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Shield className="h-3 w-3 shrink-0 text-sky-400" strokeWidth={2.4} />
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/12">
              <div
                className="h-full bg-gradient-to-r from-sky-600 to-sky-400 transition-[width] duration-150"
                style={{ width: `${armorPct}%` }}
              />
            </div>
          </div>

          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full transition-[width] duration-75 ${
                staminaPct < 25 ? 'bg-red-500' : 'bg-amber-400'
              }`}
              style={{ width: `${staminaPct}%` }}
            />
          </div>

          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-[width] duration-150"
              style={{ width: `${xpPct}%` }}
            />
          </div>

          <button
            type="button"
            onClick={onOpenArsenal}
            className="pointer-events-auto mt-0.5 flex min-h-[30px] items-center justify-between gap-2 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-left transition-colors active:bg-white/15"
            aria-label="Открыть оружейную"
          >
            <span
              className="flex min-w-0 items-center gap-0.5 text-[10px] font-semibold"
              style={{ color: RARITY_COLORS[survivor.weapon.rarity] }}
            >
              <span className="truncate max-w-[92px]">{survivor.weapon.name}</span>
              <ChevronRight className="h-3 w-3 shrink-0 opacity-75" />
            </span>
            <span
              className={`font-mono-num shrink-0 text-[11px] font-semibold ${
                survivor.weapon.isReloading
                  ? 'text-amber-300'
                  : survivor.weapon.ammo === 0
                    ? 'text-red-400'
                    : 'text-neutral-100'
              }`}
            >
              {survivor.weapon.isReloading
                ? 'ПЕРЕЗ...'
                : `${survivor.weapon.ammo} / ${survivor.weapon.reserve}`}
            </span>
          </button>

          {/* Wave, Kills, Cash & Backpack row */}
          <div className="flex items-center justify-between gap-2 text-[10px] text-neutral-400">
            <span>Волна {survivor.wave}</span>
            <span className="flex items-center gap-0.5 font-mono-num font-semibold text-emerald-300">
              <DollarSign className="h-3 w-3" />
              {survivor.money}
            </span>
            <span className="flex items-center gap-1 font-mono-num font-semibold text-neutral-200">
              <Skull className="h-3 w-3 text-red-400" />
              {survivor.kills}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenInventory}
            className="pointer-events-auto flex min-h-[28px] items-center justify-between gap-2 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-200 active:bg-white/15"
            aria-label="Открыть инвентарь"
          >
            <span className="flex items-center gap-1">
              <Backpack className="h-3 w-3 text-amber-300" />
              Рюкзак
            </span>
            <span className="font-mono-num text-[10px] text-neutral-400">
              {survivor.openedContainers}/{survivor.totalContainers}
            </span>
          </button>
        </div>

        {/* Center Top Banner for Boss Bar / Evacuation Hold / Active Event / Container Auto-Open */}
        {!isPaused && !isGameOver && (
          <div className="pointer-events-none absolute top-2.5 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1">
            {survivor.boss && (
              <div className="flex min-w-[220px] flex-col gap-1 rounded-md border border-red-500/75 bg-black/82 px-3 py-1.5 shadow-[0_0_24px_rgba(220,38,38,0.35)] backdrop-blur-sm">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-wider text-red-200 uppercase">
                  <span className="flex items-center gap-1">
                    <Skull className="h-3.5 w-3.5 text-red-400" />
                    {survivor.boss.name}
                  </span>
                  <span className="font-mono-num text-amber-300">
                    {Math.max(0, Math.round(survivor.boss.hp))}/{survivor.boss.maxHp}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full bg-gradient-to-r from-red-700 via-red-500 to-amber-400 transition-[width] duration-100"
                    style={{
                      width: `${Math.max(0, Math.min(100, (survivor.boss.hp / Math.max(1, survivor.boss.maxHp)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {survivor.evacuation && survivor.evacuation.state === 'holding' && (
              <div className="flex min-w-[190px] flex-col items-center gap-1 rounded-md border border-emerald-400/70 bg-black/78 px-3 py-1.5 backdrop-blur-sm">
                <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-emerald-300 uppercase">
                  <PlaneTakeoff className="h-3.5 w-3.5" />
                  Эвакуация: {(survivor.evacuation.requiredSeconds - survivor.evacuation.holdSeconds).toFixed(1)}с
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full bg-emerald-400 transition-[width] duration-75"
                    style={{ width: `${Math.round(survivor.evacuation.holdProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {survivor.evacuation?.state !== 'holding' && survivor.activeEvent && (
              <div
                className={`flex items-center gap-2 rounded-md border bg-black/75 px-3 py-1 text-[11px] font-bold backdrop-blur-sm ${
                  survivor.activeEvent.kind === 'horde_surge'
                    ? 'border-red-400/60 text-red-200'
                    : survivor.activeEvent.kind === 'airdrop'
                      ? 'border-amber-400/60 text-amber-200'
                      : 'border-sky-400/60 text-sky-200'
                }`}
              >
                <Radio className="h-3.5 w-3.5 shrink-0" />
                <span>{survivor.activeEvent.title}</span>
                <span className="font-mono-num text-[10px] opacity-85">
                  {Math.ceil(survivor.activeEvent.timeLeft)}с
                </span>
              </div>
            )}

            {survivor.nearbyContainerLabel && (
              <div className="rounded-md border border-amber-400/50 bg-black/72 px-3 py-1 text-[11px] font-bold tracking-wide text-amber-200 backdrop-blur-sm">
                Открытие: {survivor.nearbyContainerLabel}…
              </div>
            )}
          </div>
        )}

        {/* Top-right: Aim toggles + Mute + Pause + Live Minimap */}
        <div className="flex items-start gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleAimMode}
              className={`flex h-11 min-w-[58px] items-center justify-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold backdrop-blur-md transition-colors active:scale-95 ${
                survivor.aimMode === 'auto'
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                  : 'border-white/20 bg-black/50 text-neutral-200'
              }`}
              aria-label="Режим прицеливания"
            >
              <Crosshair className="h-3.5 w-3.5" />
              {aimModeLabel[survivor.aimMode]}
            </button>

            {survivor.aimMode === 'auto' && (
              <button
                type="button"
                onClick={onToggleAutoFire}
                className={`flex h-11 min-w-[66px] items-center justify-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold backdrop-blur-md transition-colors active:scale-95 ${
                  survivor.autoFire
                    ? 'border-red-400/65 bg-red-500/22 text-red-100'
                    : 'border-white/20 bg-black/50 text-neutral-400'
                }`}
                aria-label="Автоогонь"
              >
                <Flame className="h-3.5 w-3.5" />
                Огонь
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-black/50 text-neutral-100 backdrop-blur-md transition-colors active:bg-white/15"
              aria-label={audio.muted ? 'Включить звук' : 'Выключить звук'}
            >
              {audio.muted ? (
                <VolumeX className="h-4.5 w-4.5 text-neutral-400" />
              ) : (
                <Volume2 className="h-4.5 w-4.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-black/50 text-neutral-100 backdrop-blur-md transition-colors active:bg-white/15"
              aria-label={isPaused ? 'Продолжить игру' : 'Пауза'}
            >
              {isPaused ? <Play className="h-4.5 w-4.5" /> : <Pause className="h-4.5 w-4.5" />}
            </button>
          </div>

          <div className="hidden flex-col items-end gap-1.5 sm:flex">
            <div className="flex flex-col items-end gap-1 rounded-lg border border-white/15 bg-black/55 p-1.5 backdrop-blur-md">
              <canvas
                ref={mapCanvasRef}
                width={MINIMAP_W}
                height={MINIMAP_H}
                className="rounded border border-white/10"
              />
              <div className="flex w-[132px] items-center justify-between gap-2 text-[10px] font-medium text-neutral-300">
                <span className="truncate">{zoneName}</span>
                <span className="font-mono-num shrink-0 text-red-400">{survivor.aliveZombies}</span>
              </div>
            </div>

            {survivor.quests && survivor.quests.length > 0 && (
              <div className="flex w-[146px] flex-col gap-1 rounded-lg border border-white/12 bg-black/55 px-2 py-1.5 backdrop-blur-md">
                {survivor.quests.map((q) => (
                  <div
                    key={q.id}
                    className={`flex items-center justify-between gap-1 text-[10px] ${
                      q.completed ? 'text-emerald-300 line-through opacity-80' : 'text-neutral-200'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1 truncate">
                      {q.completed && <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />}
                      <span className="truncate">{q.title}</span>
                    </span>
                    {!q.completed && (
                      <span className="font-mono-num shrink-0 text-[9px] text-amber-300">
                        {q.current}/{q.target}
                      </span>
                    )}
                  </div>
                ))}

                {survivor.evacuation && (
                  <div
                    className={`mt-0.5 flex items-center justify-between border-t border-white/10 pt-1 text-[10px] font-semibold ${
                      survivor.evacuation.state === 'locked'
                        ? 'text-neutral-400'
                        : 'text-emerald-300'
                    }`}
                  >
                    <span className="flex items-center gap-1">
                      <PlaneTakeoff className="h-3 w-3" />
                      {survivor.evacuation.state === 'locked' ? 'Эвакуация' : 'К точке H'}
                    </span>
                    <span className="font-mono-num text-[9px]">
                      {survivor.evacuation.state === 'locked'
                        ? `${survivor.evacuation.questsDone}/${survivor.evacuation.questsRequired}`
                        : `${survivor.evacuation.distMeters}м`}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pause Overlay */}
      {isPaused && !isGameOver && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/62 backdrop-blur-sm">
          <div className="flex w-[min(90vw,340px)] flex-col items-center gap-5 rounded-xl border border-white/15 bg-[#121518]/95 px-6 py-7 text-center shadow-2xl">
            <div>
              <p className="text-xs font-medium tracking-wide text-amber-400/90">
                Ур. {survivor.level} · Волна {survivor.wave} · {formatTime(survivor.timeSurvived)}
              </p>
              <h2 className="font-display mt-1 text-3xl font-bold tracking-wider text-white uppercase">
                Пауза
              </h2>
            </div>

            <div className="grid w-full grid-cols-3 gap-2 border-y border-white/10 py-3 text-xs text-neutral-300">
              <div>
                <div className="font-mono-num text-base font-semibold text-white">
                  {survivor.kills}
                </div>
                <div className="text-neutral-400">Убито</div>
              </div>
              <div>
                <div className="font-mono-num text-base font-semibold text-amber-400">
                  {accuracy}%
                </div>
                <div className="text-neutral-400">Точность</div>
              </div>
              <div>
                <div className="font-mono-num text-base font-semibold text-neutral-100">
                  {survivor.shotsFired}
                </div>
                <div className="text-neutral-400">Выстрелов</div>
              </div>
            </div>

            <div className="flex w-full flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-amber-500 font-semibold text-neutral-950 transition-transform active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                Продолжить
              </button>
              <button
                type="button"
                onClick={onOpenInventory}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/12 text-sm font-medium text-emerald-200 transition-colors active:bg-emerald-500/20"
              >
                <Backpack className="h-4 w-4" />
                Инвентарь (${survivor.money})
              </button>
              <button
                type="button"
                onClick={onOpenArsenal}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/12 text-sm font-medium text-amber-200 transition-colors active:bg-amber-500/20"
              >
                <Layers className="h-4 w-4" />
                Оружейная
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 text-xs font-medium text-neutral-100 transition-colors active:bg-white/10"
                >
                  <Settings className="h-4 w-4 text-amber-300" />
                  Настройки
                </button>
                <button
                  type="button"
                  onClick={onRestart}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 text-xs font-medium text-neutral-100 transition-colors active:bg-white/10"
                >
                  <RotateCcw className="h-4 w-4" />
                  Заново
                </button>
              </div>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-black/30 text-xs font-medium text-neutral-300 transition-colors active:bg-white/10"
              >
                <Home className="h-3.5 w-3.5" />
                В главное меню
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Run End Overlay (Evacuation Victory or Game Over) */}
      {isGameOver && (() => {
        const isVictory = Boolean(lastRunReport?.extracted);
        const totalCash = (lastRunReport?.earnedCash ?? 0) + (lastRunReport?.bonusCash ?? 0);
        const totalScrap = (lastRunReport?.earnedScrap ?? 0) + (lastRunReport?.bonusScrap ?? 0);
        return (
          <div
            className={`pointer-events-auto fixed inset-0 z-40 flex items-center justify-center backdrop-blur-sm ${
              isVictory ? 'bg-[#04140e]/78' : 'bg-[#0d0606]/78'
            }`}
          >
            <div
              className={`flex w-[min(92vw,368px)] flex-col items-center gap-4 rounded-xl border px-6 py-6 text-center shadow-2xl ${
                isVictory
                  ? 'border-emerald-400/40 bg-[#0b1713]/95'
                  : 'border-red-500/30 bg-[#141010]/95'
              }`}
            >
              <div>
                <p
                  className={`text-xs font-medium tracking-wide ${
                    isVictory ? 'text-emerald-300' : 'text-red-400'
                  }`}
                >
                  Ур. {survivor.level} · {survivor.districtName ?? 'Городские улицы'} · Волна {survivor.wave}
                </p>
                <h2 className="font-display mt-1 flex items-center justify-center gap-2 text-3xl font-bold tracking-wider text-white uppercase sm:text-4xl">
                  {isVictory && <PlaneTakeoff className="h-7 w-7 text-emerald-400" />}
                  {isVictory ? 'Эвакуация успешна' : 'Вы погибли'}
                </h2>
              </div>

              <div className="grid w-full grid-cols-3 gap-2 border-y border-white/10 py-3 text-xs text-neutral-300">
                <div>
                  <div
                    className={`font-mono-num text-xl font-bold ${
                      isVictory ? 'text-emerald-300' : 'text-red-400'
                    }`}
                  >
                    {survivor.kills}
                  </div>
                  <div className="text-neutral-400">Убито</div>
                </div>
                <div>
                  <div className="font-mono-num text-xl font-bold text-amber-400">
                    {formatTime(survivor.timeSurvived)}
                  </div>
                  <div className="text-neutral-400">Время</div>
                </div>
                <div>
                  <div className="font-mono-num text-xl font-bold text-white">
                    {lastRunReport?.questsCompleted ?? 0}/{survivor.quests?.length ?? 3}
                  </div>
                  <div className="text-neutral-400">Заданий</div>
                </div>
              </div>

              {lastRunReport && (
                <div className="w-full rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                  <div>
                    Сохранено в банк:{' '}
                    <span className="font-mono-num font-bold">+${totalCash}</span>
                    {totalScrap > 0 && (
                      <span className="font-mono-num font-bold"> · +{totalScrap} дет.</span>
                    )}
                  </div>
                  {isVictory && lastRunReport.bonusCash > 0 && (
                    <div className="mt-0.5 text-[10px] text-emerald-300/90">
                      Включая бонус за эвакуацию: +${lastRunReport.bonusCash} · +{lastRunReport.bonusScrap} дет.
                    </div>
                  )}
                </div>
              )}

              <div className="flex w-full flex-col gap-2">
                <button
                  type="button"
                  onClick={onRestart}
                  className={`flex h-12 w-full items-center justify-center gap-2 rounded-lg font-bold tracking-wide text-neutral-950 transition-transform active:scale-[0.98] ${
                    isVictory ? 'bg-emerald-400' : 'bg-amber-500'
                  }`}
                >
                  <RotateCcw className="h-4.5 w-4.5" />
                  {isVictory ? 'Новая вылазка' : 'Играть заново'}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onOpenMetaHub}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 text-[11px] font-semibold text-neutral-100 active:bg-white/12"
                  >
                    <Wrench className="h-3.5 w-3.5 text-amber-300" />
                    Бойцы и база
                  </button>
                  <button
                    type="button"
                    onClick={onReturnToTitle}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 text-[11px] font-semibold text-neutral-200 active:bg-white/12"
                  >
                    <Home className="h-3.5 w-3.5" />
                    В меню
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
