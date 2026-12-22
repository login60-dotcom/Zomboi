import React, { useCallback, useRef, useState } from 'react';
import { ArrowLeftRight, Bomb, Crosshair, Disc, Footprints, Heart, RotateCw } from 'lucide-react';
import { audioEngine } from '../game/core/AudioEngine';
import { InputSystem } from '../game/systems/InputSystem';
import type { AimMode, WeaponHudSnapshot } from '../game/types';

interface TouchControlsProps {
  stamina: number;
  maxStamina: number;
  isSprinting: boolean;
  weapon: WeaponHudSnapshot;
  aimMode: AimMode;
  hasLockedTarget: boolean;
  medkits: number;
  hp: number;
  maxHp: number;
}

interface StickVisual {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

const MOVE_MAX_RADIUS = 48;
const AIM_MAX_RADIUS = 38;

/**
 * Multi-touch mobile controls (independent pointerIds for simultaneous thumbs):
 * - Left thumb zone: virtual analog movement joystick
 * - Right thumb cluster: Fire/Aim stick pad + Reload button + Sprint button
 */
export const TouchControls: React.FC<TouchControlsProps> = ({
  stamina,
  maxStamina,
  isSprinting,
  weapon,
  aimMode,
  hasLockedTarget,
  medkits,
  hp,
  maxHp,
}) => {
  const movePointerId = useRef<number | null>(null);
  const aimPointerId = useRef<number | null>(null);
  const sprintPointerId = useRef<number | null>(null);
  const stickOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const aimCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [stick, setStick] = useState<StickVisual>({
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
  });
  const [aimKnob, setAimKnob] = useState<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });
  const [sprintPressed, setSprintPressed] = useState(false);

  // ---- Movement joystick (Left half) ----
  const handleMoveStart = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerId.current !== null) return;
    audioEngine.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    movePointerId.current = e.pointerId;

    const rect = e.currentTarget.getBoundingClientRect();
    const ox = e.clientX - rect.left;
    const oy = e.clientY - rect.top;
    stickOriginRef.current = { x: ox, y: oy };

    setStick({ active: true, originX: ox, originY: oy, knobX: 0, knobY: 0 });
    InputSystem.setMoveVector(0, 0, true);
  }, []);

  const handleMoveUpdate = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== movePointerId.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const origin = stickOriginRef.current;

    const dx = cx - origin.x;
    const dy = cy - origin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MOVE_MAX_RADIUS);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;

    InputSystem.setMoveVector(kx / MOVE_MAX_RADIUS, ky / MOVE_MAX_RADIUS, true);
    setStick({ active: true, originX: origin.x, originY: origin.y, knobX: kx, knobY: ky });
  }, []);

  const handleMoveEnd = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== movePointerId.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    movePointerId.current = null;
    setStick({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 });
    InputSystem.resetMove();
  }, []);

  // ---- Fire / Manual Aim Pad (Right primary button) ----
  const handleAimFireStart = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (aimPointerId.current !== null) return;
      audioEngine.unlock();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      aimPointerId.current = e.pointerId;

      const rect = e.currentTarget.getBoundingClientRect();
      aimCenterRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };

      setAimKnob({ active: true, x: 0, y: 0 });
      InputSystem.setFire(true);
      InputSystem.setAimVector(0, 0, true);
    },
    []
  );

  const handleAimFireMove = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== aimPointerId.current) return;
    e.stopPropagation();
    const center = aimCenterRef.current;
    const dx = e.clientX - center.x;
    const dy = e.clientY - center.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, AIM_MAX_RADIUS);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;

    setAimKnob({ active: true, x: kx, y: ky });
    InputSystem.setAimVector(kx / AIM_MAX_RADIUS, ky / AIM_MAX_RADIUS, true);
  }, []);

  const handleAimFireEnd = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== aimPointerId.current) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    aimPointerId.current = null;
    setAimKnob({ active: false, x: 0, y: 0 });
    InputSystem.setFire(false);
    InputSystem.resetAim();
  }, []);

  // ---- Reload Button ----
  const handleReloadTap = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    audioEngine.unlock();
    e.stopPropagation();
    InputSystem.requestReload();
  }, []);

  // ---- Switch Weapon Button ----
  const handleSwitchWeaponTap = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    audioEngine.unlock();
    e.stopPropagation();
    InputSystem.requestSwitchWeapon();
  }, []);

  // ---- Grenade Button ----
  const handleGrenadeTap = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    audioEngine.unlock();
    e.stopPropagation();
    InputSystem.requestGrenade();
  }, []);

  // ---- Mine Button ----
  const handleMineTap = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    audioEngine.unlock();
    e.stopPropagation();
    InputSystem.requestMine();
  }, []);

  // ---- Medkit Button ----
  const handleMedkitTap = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    audioEngine.unlock();
    e.stopPropagation();
    InputSystem.requestMedkit();
  }, []);

  // ---- Sprint Button ----
  const handleSprintStart = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (sprintPointerId.current !== null) return;
    audioEngine.unlock();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    sprintPointerId.current = e.pointerId;
    setSprintPressed(true);
    InputSystem.setSprint(true);
  }, []);

  const handleSprintEnd = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== sprintPointerId.current) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    sprintPointerId.current = null;
    setSprintPressed(false);
    InputSystem.setSprint(false);
  }, []);

  const staminaRatio = Math.max(0, Math.min(1, stamina / Math.max(1, maxStamina)));
  const sprintR = 26;
  const sprintCirc = 2 * Math.PI * sprintR;
  const sprintOffset = sprintCirc * (1 - staminaRatio);

  const reloadR = 25;
  const reloadCirc = 2 * Math.PI * reloadR;
  const reloadOffset = reloadCirc * (1 - (weapon.isReloading ? weapon.reloadProgress : 0));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex justify-between">
      {/* LEFT HALF: Virtual analog movement joystick */}
      <div
        onPointerDown={handleMoveStart}
        onPointerMove={handleMoveUpdate}
        onPointerUp={handleMoveEnd}
        onPointerCancel={handleMoveEnd}
        className="pointer-events-auto relative h-full w-[50%] touch-none"
        aria-label="Виртуальный джойстик передвижения"
      >
        {!stick.active && (
          <div
            className="absolute flex h-[112px] w-[112px] items-center justify-center rounded-full border border-white/20 bg-black/25 backdrop-blur-[2px]"
            style={{
              left: 'max(28px, calc(var(--safe-left) + 18px))',
              bottom: 'max(24px, calc(var(--safe-bottom) + 16px))',
            }}
          >
            <div className="h-[72px] w-[72px] rounded-full border border-white/10" />
            <div className="absolute h-[44px] w-[44px] rounded-full border border-amber-200/35 bg-neutral-200/18 shadow-lg" />
          </div>
        )}

        {stick.active && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: stick.originX, top: stick.originY }}
          >
            <div className="flex h-[118px] w-[118px] items-center justify-center rounded-full border border-amber-400/45 bg-black/35 backdrop-blur-[2px]">
              <div className="h-[76px] w-[76px] rounded-full border border-white/10" />
              <div
                className="absolute h-[48px] w-[48px] rounded-full border border-amber-300/80 bg-gradient-to-b from-amber-100/35 to-amber-500/25 shadow-[0_4px_16px_rgba(0,0,0,0.45)]"
                style={{
                  transform: `translate3d(${stick.knobX}px, ${stick.knobY}px, 0)`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* RIGHT HALF: Thumb Combat Cluster (Fire/Aim + Reload + Sprint) */}
      <div
        className="pointer-events-none relative flex h-full w-[50%] items-end justify-end"
        style={{
          paddingRight: 'max(24px, calc(var(--safe-right) + 16px))',
          paddingBottom: 'max(24px, calc(var(--safe-bottom) + 14px))',
        }}
      >
        <div className="relative h-[196px] w-[248px]">
          {/* Medkit quick-use button (mid-left above Sprint) */}
          <button
            type="button"
            onPointerDown={handleMedkitTap}
            className={`pointer-events-auto absolute bottom-[68px] left-[2px] flex h-[48px] w-[48px] touch-none flex-col items-center justify-center rounded-full border backdrop-blur-sm transition-transform duration-100 active:scale-92 ${
              medkits > 0 && hp < maxHp * 0.65
                ? 'border-red-400 bg-red-500/32 text-white shadow-[0_0_16px_rgba(239,68,68,0.45)]'
                : medkits > 0
                  ? 'border-emerald-400/55 bg-emerald-500/18 text-emerald-100'
                  : 'border-white/15 bg-black/35 text-neutral-500'
            }`}
            aria-label="Использовать аптечку"
          >
            <Heart className="h-4 w-4" strokeWidth={2.4} />
            <span className="font-mono-num mt-0.5 text-[9px] font-bold leading-none">{medkits}</span>
          </button>

          {/* Switch Weapon button (top-left of right cluster) */}
          <button
            type="button"
            onPointerDown={handleSwitchWeaponTap}
            className="pointer-events-auto absolute top-[6px] left-[6px] flex h-[48px] w-[48px] touch-none flex-col items-center justify-center rounded-full border border-white/25 bg-black/45 text-neutral-100 backdrop-blur-sm transition-transform duration-100 active:scale-92"
            aria-label="Сменить оружие"
          >
            <ArrowLeftRight className="h-4 w-4 text-amber-300" strokeWidth={2.3} />
            <span className="mt-0.5 text-[7px] font-bold tracking-wide uppercase">Смена</span>
          </button>

          {/* Grenade button (upper middle-left) */}
          <button
            type="button"
            onPointerDown={handleGrenadeTap}
            className={`pointer-events-auto absolute top-[4px] left-[66px] flex h-[50px] w-[50px] touch-none flex-col items-center justify-center rounded-full border backdrop-blur-sm transition-transform duration-100 active:scale-92 ${
              weapon.grenades > 0
                ? 'border-orange-400/55 bg-orange-500/18 text-orange-100'
                : 'border-white/15 bg-black/35 text-neutral-500'
            }`}
            aria-label="Бросить гранату"
          >
            <Bomb className="h-4 w-4" strokeWidth={2.3} />
            <span className="font-mono-num text-[9px] font-bold leading-none mt-0.5">
              {weapon.grenades}
            </span>
          </button>

          {/* Proximity Mine button (bottom-left-center) */}
          <button
            type="button"
            onPointerDown={handleMineTap}
            className={`pointer-events-auto absolute bottom-[12px] left-[72px] flex h-[48px] w-[48px] touch-none flex-col items-center justify-center rounded-full border backdrop-blur-sm transition-transform duration-100 active:scale-92 ${
              weapon.mines > 0
                ? 'border-red-400/55 bg-red-500/18 text-red-100'
                : 'border-white/15 bg-black/35 text-neutral-500'
            }`}
            aria-label="Установить мину"
          >
            <Disc className="h-4 w-4" strokeWidth={2.3} />
            <span className="font-mono-num text-[9px] font-bold leading-none mt-0.5">
              {weapon.mines}
            </span>
          </button>

          {/* Sprint button (bottom-left of right cluster) */}
          <button
            type="button"
            onPointerDown={handleSprintStart}
            onPointerUp={handleSprintEnd}
            onPointerCancel={handleSprintEnd}
            className={`pointer-events-auto absolute bottom-0 left-0 flex h-[60px] w-[60px] touch-none flex-col items-center justify-center rounded-full border backdrop-blur-sm transition-transform duration-100 ${
              sprintPressed || isSprinting
                ? 'scale-95 border-amber-400/90 bg-amber-500/28 text-amber-100'
                : 'border-white/25 bg-black/40 text-neutral-100'
            }`}
            aria-label="Спринт"
          >
            <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 60 60">
              <circle cx="30" cy="30" r={sprintR} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3" />
              <circle
                cx="30"
                cy="30"
                r={sprintR}
                fill="none"
                stroke={staminaRatio < 0.25 ? '#ef4444' : '#f59e0b'}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={sprintCirc}
                strokeDashoffset={sprintOffset}
              />
            </svg>
            <Footprints className="h-4.5 w-4.5" strokeWidth={2.2} />
            <span className="text-[9px] font-semibold uppercase tracking-wide">Бег</span>
          </button>

          {/* Reload button (above fire trigger) */}
          <button
            type="button"
            onPointerDown={handleReloadTap}
            className={`pointer-events-auto absolute top-[6px] right-[18px] flex h-[56px] w-[56px] touch-none flex-col items-center justify-center rounded-full border backdrop-blur-sm transition-transform duration-100 active:scale-92 ${
              weapon.isReloading
                ? 'border-amber-400/90 bg-amber-500/25 text-amber-200'
                : weapon.ammo === 0
                  ? 'border-red-400/85 bg-red-500/25 text-red-100'
                  : 'border-white/25 bg-black/40 text-neutral-100'
            }`}
            aria-label="Перезарядка"
          >
            <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 58 58">
              <circle cx="29" cy="29" r={reloadR} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3" />
              {weapon.isReloading && (
                <circle
                  cx="29"
                  cy="29"
                  r={reloadR}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={reloadCirc}
                  strokeDashoffset={reloadOffset}
                />
              )}
            </svg>
            <RotateCw className={`h-4 w-4 ${weapon.isReloading ? 'animate-spin' : ''}`} strokeWidth={2.3} />
            <span className="font-mono-num text-[9px] font-semibold">
              {weapon.ammo}/{weapon.magSize}
            </span>
          </button>

          {/* Primary Fire / Manual Aim Joystick Pad */}
          <button
            type="button"
            onPointerDown={handleAimFireStart}
            onPointerMove={handleAimFireMove}
            onPointerUp={handleAimFireEnd}
            onPointerCancel={handleAimFireEnd}
            className={`pointer-events-auto absolute right-0 bottom-0 flex h-[96px] w-[96px] touch-none items-center justify-center rounded-full border-2 backdrop-blur-sm transition-colors duration-100 ${
              aimKnob.active
                ? 'border-amber-300 bg-amber-500/30 shadow-[0_0_24px_rgba(245,158,11,0.45)]'
                : hasLockedTarget && aimMode === 'auto'
                  ? 'border-red-400/85 bg-red-500/24 shadow-[0_0_18px_rgba(239,68,68,0.3)]'
                  : 'border-white/30 bg-black/42'
            }`}
            aria-label={aimMode === 'manual' ? 'Прицел и огонь' : 'Огонь'}
          >
            <div className="pointer-events-none flex h-[64px] w-[64px] items-center justify-center rounded-full border border-white/12" />
            <div
              className={`pointer-events-none absolute flex h-[50px] w-[50px] flex-col items-center justify-center rounded-full border ${
                aimKnob.active
                  ? 'border-amber-200 bg-amber-400/45 text-neutral-950'
                  : 'border-white/35 bg-neutral-100/18 text-white'
              }`}
              style={{
                transform: `translate3d(${aimKnob.x}px, ${aimKnob.y}px, 0)`,
              }}
            >
              <Crosshair className="h-5 w-5" strokeWidth={2.4} />
              <span className="mt-0.5 text-[8px] font-bold tracking-wider uppercase">
                {aimMode === 'manual' ? 'Прицел' : 'Огонь'}
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
