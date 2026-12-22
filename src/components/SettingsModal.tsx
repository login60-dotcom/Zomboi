import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  Database,
  Flame,
  HardDrive,
  Monitor,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { audioEngine } from '../game/core/AudioEngine';
import { StorageService, type SaveStatus } from '../game/core/StorageService';
import type {
  AimMode,
  AudioSettings,
  GraphicsPreset,
  PersistedSettings,
  PlayerProgress,
} from '../game/types';

export type SettingsTab = 'audio' | 'graphics' | 'saves';

interface SettingsModalProps {
  visible: boolean;
  settings: PersistedSettings;
  progress: PlayerProgress;
  rendererName: 'WebGL' | 'Canvas';
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  onSetGraphicsPreset: (preset: GraphicsPreset) => void;
  onSetTargetFps: (fps: 30 | 45 | 60) => void;
  onSetAimMode: (mode: AimMode) => void;
  onSetAutoFire: (enabled: boolean) => void;
  onResetSettings: () => void;
  onResetProgress: () => void;
  onForceSave: () => Promise<void>;
  onClose: () => void;
}

const PRESET_OPTIONS: Array<{
  id: GraphicsPreset;
  label: string;
  desc: string;
  badge: string;
}> = [
  { id: 'low', label: 'Низкая', desc: 'Без частиц и динамического света', badge: 'Макс. FPS' },
  { id: 'medium', label: 'Средняя', desc: 'Свет, фонарик и базовый пепел', badge: 'Баланс' },
  { id: 'high', label: 'Высокая', desc: 'Плотные частицы и чёткая картинка', badge: 'Рек.' },
  { id: 'ultra', label: 'Ультра', desc: 'Максимальная атмосфера и детализация', badge: 'Флагман' },
];

const FPS_OPTIONS: Array<30 | 45 | 60> = [30, 45, 60];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  return `${(bytes / 1024).toFixed(1)} КБ`;
}

function formatSavedAt(ts: number | null): string {
  if (!ts) return 'Ещё не сохранялось';
  const d = new Date(ts);
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const date = d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
  return `${date} в ${time}`;
}

interface VolumeSliderProps {
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
  onRelease?: () => void;
}

const VolumeSlider: React.FC<VolumeSliderProps> = ({
  label,
  value,
  disabled,
  onChange,
  onRelease,
}) => {
  const pct = Math.round(value * 100);
  return (
    <div className={`flex flex-col gap-1 ${disabled ? 'opacity-50' : ''}`}>
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-neutral-200">{label}</span>
        <span className="font-mono-num text-amber-300">{pct}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={pct}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        onPointerUp={onRelease}
        className="h-8 w-full cursor-pointer appearance-none bg-transparent accent-amber-500 [&::-webkit-slider-runnable-track]:h-2 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-white/15 [&::-webkit-slider-thumb]:-mt-2 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-amber-200 [&::-webkit-slider-thumb]:bg-amber-500"
      />
    </div>
  );
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  settings,
  progress,
  rendererName,
  onUpdateAudio,
  onSetGraphicsPreset,
  onSetTargetFps,
  onSetAimMode,
  onSetAutoFire,
  onResetSettings,
  onResetProgress,
  onForceSave,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>('audio');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({
    available: true,
    lastSavedAt: null,
    approxBytes: 0,
  });
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [confirmResetProgress, setConfirmResetProgress] = useState(false);

  const refreshSaveStatus = () => {
    void StorageService.getSaveStatus().then((status) => {
      setSaveStatus(status);
    });
  };

  useEffect(() => {
    if (visible) {
      setConfirmResetProgress(false);
      setSaveFeedback(null);
      refreshSaveStatus();
    }
  }, [visible]);

  useEffect(() => {
    if (visible && tab === 'saves') {
      refreshSaveStatus();
    }
  }, [visible, tab]);

  if (!visible) return null;

  const handleSaveNow = async () => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    await onForceSave();
    refreshSaveStatus();
    setSaveFeedback('Сохранено');
    window.setTimeout(() => setSaveFeedback(null), 1800);
  };

  const handleConfirmResetSettings = () => {
    audioEngine.unlock();
    audioEngine.playUiTap();
    onResetSettings();
    refreshSaveStatus();
    setSaveFeedback('Настройки сброшены');
    window.setTimeout(() => setSaveFeedback(null), 1800);
  };

  const handleConfirmResetProgress = () => {
    if (!confirmResetProgress) {
      audioEngine.unlock();
      audioEngine.playUiTap();
      setConfirmResetProgress(true);
      return;
    }
    audioEngine.unlock();
    audioEngine.playUiTap();
    onResetProgress();
    setConfirmResetProgress(false);
    refreshSaveStatus();
    setSaveFeedback('Прогресс очищен');
    window.setTimeout(() => setSaveFeedback(null), 2000);
  };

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
      <div className="flex h-full max-h-[92vh] w-full max-w-[680px] flex-col overflow-hidden rounded-xl border border-white/15 bg-[#121518]/97 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4.5 w-4.5 text-amber-400" />
            <h2 className="font-display text-xl font-bold tracking-wider text-white uppercase">
              Настройки
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              audioEngine.playUiTap();
              onClose();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-neutral-200 active:bg-white/15"
            aria-label="Закрыть настройки"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 items-center gap-2 border-b border-white/10 px-4 py-2">
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiTap();
              setTab('audio');
            }}
            className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors ${
              tab === 'audio'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-white/5 text-neutral-300'
            }`}
          >
            <Volume2 className="h-4 w-4" />
            Звук
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiTap();
              setTab('graphics');
            }}
            className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors ${
              tab === 'graphics'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-white/5 text-neutral-300'
            }`}
          >
            <Monitor className="h-4 w-4" />
            Графика
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiTap();
              setTab('saves');
            }}
            className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors ${
              tab === 'saves'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-white/5 text-neutral-300'
            }`}
          >
            <Database className="h-4 w-4" />
            Сохранения
          </button>
        </div>

        {/* Content */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {tab === 'audio' && (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  onUpdateAudio({ muted: !settings.audio.muted });
                  if (settings.audio.muted) audioEngine.playUiTap();
                }}
                className={`flex h-11 w-full items-center justify-between rounded-lg border px-3 text-sm font-bold transition-colors ${
                  settings.audio.muted
                    ? 'border-red-400/50 bg-red-500/15 text-red-200'
                    : 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                }`}
              >
                <span className="flex items-center gap-2">
                  {settings.audio.muted ? (
                    <VolumeX className="h-4.5 w-4.5" />
                  ) : (
                    <Volume2 className="h-4.5 w-4.5" />
                  )}
                  Звук в игре
                </span>
                <span className="text-xs uppercase">
                  {settings.audio.muted ? 'Выкл' : 'Вкл'}
                </span>
              </button>

              <div className="grid grid-cols-1 gap-3 rounded-lg border border-white/10 bg-white/[0.03] p-3 sm:grid-cols-2">
                <VolumeSlider
                  label="Общая громкость"
                  value={settings.audio.masterVolume}
                  disabled={settings.audio.muted}
                  onChange={(v) => onUpdateAudio({ masterVolume: v })}
                  onRelease={() => {
                    audioEngine.unlock();
                    audioEngine.playUiTap();
                  }}
                />
                <VolumeSlider
                  label="Эффекты и выстрелы"
                  value={settings.audio.effectsVolume}
                  disabled={settings.audio.muted}
                  onChange={(v) => onUpdateAudio({ effectsVolume: v })}
                  onRelease={() => {
                    audioEngine.unlock();
                    audioEngine.playGunshot(0.05);
                  }}
                />
                <VolumeSlider
                  label="Окружение и ветер"
                  value={settings.audio.ambienceVolume}
                  disabled={settings.audio.muted}
                  onChange={(v) => onUpdateAudio({ ambienceVolume: v })}
                />
                <VolumeSlider
                  label="Атмосферная музыка"
                  value={settings.audio.musicVolume}
                  disabled={settings.audio.muted}
                  onChange={(v) => onUpdateAudio({ musicVolume: v })}
                />
              </div>
            </div>
          )}

          {tab === 'graphics' && (
            <div className="flex flex-col gap-3">
              {/* Graphics Presets */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-neutral-300">
                  <span>Качество графики</span>
                  <span className="font-mono-num text-[11px] text-neutral-400">
                    Рендер: {rendererName}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PRESET_OPTIONS.map((p) => {
                    const active = settings.graphicsPreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playUiTap();
                          onSetGraphicsPreset(p.id);
                        }}
                        className={`flex min-h-[58px] flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition-colors active:scale-[0.98] ${
                          active
                            ? 'border-amber-400 bg-amber-500/20 text-white'
                            : 'border-white/12 bg-white/[0.03] text-neutral-200'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-bold">{p.label}</span>
                          <span
                            className={`text-[9px] font-semibold uppercase ${
                              active ? 'text-amber-300' : 'text-neutral-400'
                            }`}
                          >
                            {p.badge}
                          </span>
                        </div>
                        <span className="mt-0.5 text-[10px] leading-tight text-neutral-400">
                          {p.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* FPS Cap */}
              <div>
                <div className="mb-1.5 text-xs font-semibold text-neutral-300">
                  Целевой FPS
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {FPS_OPTIONS.map((fps) => {
                    const active = settings.targetFps === fps;
                    return (
                      <button
                        key={fps}
                        type="button"
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playUiTap();
                          onSetTargetFps(fps);
                        }}
                        className={`flex h-11 items-center justify-center rounded-lg border font-mono-num text-sm font-bold transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-white/12 bg-white/[0.03] text-neutral-300'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Touch Combat Controls */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playUiTap();
                    onSetAimMode(settings.aimMode === 'auto' ? 'manual' : 'auto');
                  }}
                  className={`flex h-12 items-center justify-between rounded-lg border px-3 text-xs font-bold transition-colors ${
                    settings.aimMode === 'auto'
                      ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                      : 'border-white/15 bg-white/[0.04] text-neutral-200'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Crosshair className="h-4 w-4" />
                    Прицеливание
                  </span>
                  <span className="uppercase">
                    {settings.aimMode === 'auto' ? 'Авто' : 'Ручное'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playUiTap();
                    onSetAutoFire(!settings.autoFire);
                  }}
                  className={`flex h-12 items-center justify-between rounded-lg border px-3 text-xs font-bold transition-colors ${
                    settings.autoFire
                      ? 'border-red-400/60 bg-red-500/15 text-red-200'
                      : 'border-white/15 bg-white/[0.04] text-neutral-300'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Flame className="h-4 w-4" />
                    Автоогонь
                  </span>
                  <span className="uppercase">{settings.autoFire ? 'Вкл' : 'Выкл'}</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'saves' && (
            <div className="flex flex-col gap-3">
              {/* Storage Status Card */}
              <div className="rounded-lg border border-white/12 bg-white/[0.03] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-bold text-neutral-100">
                    <HardDrive className="h-4 w-4 text-emerald-400" />
                    Локальное хранилище (IndexedDB)
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      saveStatus.available
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-red-500/20 text-red-300'
                    }`}
                  >
                    {saveStatus.available ? 'Активно' : 'Недоступно'}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded bg-black/35 px-2.5 py-1.5">
                    <div className="text-[10px] text-neutral-400">Последнее сохранение</div>
                    <div className="font-mono-num text-[11px] font-semibold text-neutral-100">
                      {formatSavedAt(saveStatus.lastSavedAt)}
                    </div>
                  </div>
                  <div className="rounded bg-black/35 px-2.5 py-1.5">
                    <div className="text-[10px] text-neutral-400">Размер данных</div>
                    <div className="font-mono-num text-[11px] font-semibold text-neutral-100">
                      {formatBytes(saveStatus.approxBytes)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Progress Summary */}
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-white/[0.03] p-3 text-center text-xs">
                <div>
                  <div className="font-mono-num text-base font-bold text-amber-300">
                    {progress.bestWave}
                  </div>
                  <div className="text-[10px] text-neutral-400">Лучшая волна</div>
                </div>
                <div>
                  <div className="font-mono-num text-base font-bold text-neutral-100">
                    {progress.totalKills}
                  </div>
                  <div className="text-[10px] text-neutral-400">Всего убито</div>
                </div>
                <div>
                  <div className="font-mono-num text-base font-bold text-emerald-300">
                    {progress.totalRuns}
                  </div>
                  <div className="text-[10px] text-neutral-400">Вылазок</div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => void handleSaveNow()}
                  className="flex h-11 items-center justify-center gap-2 rounded-lg border border-emerald-400/45 bg-emerald-500/15 text-xs font-bold text-emerald-200 active:scale-[0.98]"
                >
                  <Save className="h-4 w-4" />
                  Сохранить сейчас
                </button>

                <button
                  type="button"
                  onClick={handleConfirmResetSettings}
                  className="flex h-11 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 text-xs font-bold text-neutral-200 active:scale-[0.98]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Сбросить настройки
                </button>
              </div>

              <button
                type="button"
                onClick={handleConfirmResetProgress}
                className={`flex h-11 w-full items-center justify-center gap-2 rounded-lg border text-xs font-bold transition-colors active:scale-[0.98] ${
                  confirmResetProgress
                    ? 'border-red-400 bg-red-600/35 text-red-100'
                    : 'border-red-500/35 bg-red-500/10 text-red-300'
                }`}
              >
                <Trash2 className="h-4 w-4" />
                {confirmResetProgress
                  ? 'Подтвердить: удалить весь прогресс!'
                  : 'Сбросить весь прогресс'}
              </button>

              {saveFeedback && (
                <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  {saveFeedback}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
