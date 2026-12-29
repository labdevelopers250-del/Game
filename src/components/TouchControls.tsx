import React, { useRef, useState } from 'react';
import { RotateCcw, Volume2, Zap } from 'lucide-react';

export interface TouchInputState {
  throttle: number; // -1..1
  steer: number; // -1..1 (positive = left, negative = right)
  handbrake: boolean;
  boost: boolean;
  bladeLeft: boolean;
  bladeRight: boolean;
}

interface TouchControlsProps {
  onChange: (partial: Partial<TouchInputState>) => void;
  onHorn: () => void;
  onReset: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onChange,
  onHorn,
  onReset,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [pressed, setPressed] = useState({
    handbrake: false,
    boost: false,
    bladeLeft: false,
    bladeRight: false,
  });

  const MAX_RADIUS = 44;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnob({ x: dx, y: dy });

    const normX = dx / MAX_RADIUS; // +right, -left
    const normY = dy / MAX_RADIUS; // +down, -up

    // Deadzone for smooth neutral hold
    const steerRaw = Math.abs(normX) < 0.14 ? 0 : -normX; // +1 = left, -1 = right
    const throttleRaw = Math.abs(normY) < 0.14 ? 0 : -normY; // +1 = forward, -1 = reverse

    onChange({
      steer: Math.max(-1, Math.min(1, steerRaw * 1.15)),
      throttle: Math.max(-1, Math.min(1, throttleRaw * 1.15)),
    });
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onChange({ steer: 0, throttle: 0 });
  };

  const handlePadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handlePadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handlePadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    resetStick();
  };

  const bindHold = (key: keyof typeof pressed) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      setPressed((p) => ({ ...p, [key]: true }));
      onChange({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setPressed((p) => ({ ...p, [key]: false }));
      onChange({ [key]: false });
    },
    onPointerCancel: () => {
      setPressed((p) => ({ ...p, [key]: false }));
      onChange({ [key]: false });
    },
    onLostPointerCapture: () => {
      setPressed((p) => ({ ...p, [key]: false }));
      onChange({ [key]: false });
    },
  });

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4 sm:px-6 sm:pb-6 select-none touch-none">
      {/* Left: Virtual Analog Joystick */}
      <div className="pointer-events-auto flex flex-col items-center gap-1.5">
        <div
          ref={padRef}
          onPointerDown={handlePadDown}
          onPointerMove={handlePadMove}
          onPointerUp={handlePadUp}
          onPointerCancel={handlePadUp}
          onLostPointerCapture={handlePadUp}
          aria-label="Drive joystick"
          className="relative flex h-32 w-32 items-center justify-center rounded-full border-2 border-white/25 bg-[#121a2a]/65 shadow-xl touch-none"
        >
          {/* Subtle cross guide */}
          <div className="pointer-events-none h-24 w-px bg-white/10" />
          <div className="pointer-events-none absolute h-px w-24 bg-white/10" />
          <span className="pointer-events-none absolute top-2 text-[10px] font-bold text-white/45">FWD</span>
          <span className="pointer-events-none absolute bottom-2 text-[10px] font-bold text-white/45">REV</span>
          <span className="pointer-events-none absolute left-2.5 text-[10px] font-bold text-white/45">L</span>
          <span className="pointer-events-none absolute right-2.5 text-[10px] font-bold text-white/45">R</span>

          {/* Movable thumb knob */}
          <div
            className="pointer-events-none absolute h-14 w-14 rounded-full border-2 border-amber-200 bg-amber-400/90 shadow-lg"
            style={{
              transform: `translate(${knob.x}px, ${knob.y}px)`,
            }}
          />
        </div>
      </div>

      {/* Right: Blade angle, Utility, Boost & Drift buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5 touch-none">
        {/* Top utility row: Horn, Reset, Blade L/R */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onHorn();
            }}
            aria-label="Horn"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#141d2e]/80 text-amber-200 shadow-lg active:scale-95 active:bg-amber-400/30 touch-none"
          >
            <Volume2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onReset();
            }}
            aria-label="Reset truck"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#141d2e]/80 text-sky-200 shadow-lg active:scale-95 active:bg-sky-400/30 touch-none"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            {...bindHold('bladeLeft')}
            className={`flex h-11 min-w-[50px] items-center justify-center rounded-xl border px-2.5 text-xs font-bold shadow-lg transition-colors touch-none ${
              pressed.bladeLeft
                ? 'border-sky-300 bg-sky-400 text-[#0f1726]'
                : 'border-white/20 bg-[#141d2e]/80 text-white'
            }`}
          >
            ◀ Q
          </button>
          <button
            type="button"
            {...bindHold('bladeRight')}
            className={`flex h-11 min-w-[50px] items-center justify-center rounded-xl border px-2.5 text-xs font-bold shadow-lg transition-colors touch-none ${
              pressed.bladeRight
                ? 'border-sky-300 bg-sky-400 text-[#0f1726]'
                : 'border-white/20 bg-[#141d2e]/80 text-white'
            }`}
          >
            E ▶
          </button>
        </div>

        {/* Main action buttons: BOOST & DRIFT */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            {...bindHold('boost')}
            className={`flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 text-[11px] font-bold shadow-xl transition-transform touch-none ${
              pressed.boost
                ? 'scale-95 border-yellow-200 bg-amber-400 text-[#121a2a]'
                : 'border-amber-300/60 bg-[#141d2e]/85 text-amber-200'
            }`}
          >
            <Zap className="h-5 w-5" />
            <span>BOOST</span>
          </button>
          <button
            type="button"
            {...bindHold('handbrake')}
            className={`flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 text-xs font-bold shadow-xl transition-transform touch-none ${
              pressed.handbrake
                ? 'scale-95 border-rose-200 bg-rose-500 text-white'
                : 'border-rose-300/60 bg-[#141d2e]/85 text-rose-200'
            }`}
          >
            <span>DRIFT</span>
          </button>
        </div>
      </div>
    </div>
  );
};
