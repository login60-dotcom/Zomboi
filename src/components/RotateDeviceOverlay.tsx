import React from 'react';
import { RotateCcw, Smartphone } from 'lucide-react';

interface RotateDeviceOverlayProps {
  visible: boolean;
}

/**
 * Shown only on narrow portrait screens, gently prompting horizontal orientation
 * without blocking desktop/landscape mobile previews.
 */
export const RotateDeviceOverlay: React.FC<RotateDeviceOverlayProps> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-[#0b0d10]/96 px-8 text-center">
      <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/10 text-amber-400">
        <Smartphone className="h-10 w-10 rotate-90 transition-transform" />
        <RotateCcw className="absolute -top-2 -right-2 h-5 w-5 text-amber-300" />
      </div>
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-wide text-white uppercase">
          Поверните экран
        </h2>
        <p className="mt-2 max-w-xs text-sm text-neutral-400">
          DEAD CITY: LAST SURVIVOR работает в горизонтальной ориентации для удобного сенсорного управления двумя руками.
        </p>
      </div>
    </div>
  );
};
