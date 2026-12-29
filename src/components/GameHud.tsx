import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Gamepad2,
  Pause,
  Snowflake,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  touchEnabled: boolean;
  onToggleTouch: () => void;
  onAttachMinimap: (canvas: HTMLCanvasElement | null) => void;
  onPause: () => void;
  onOpenShop: () => void;
  onToggleMute: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  touchEnabled,
  onToggleTouch,
  onAttachMinimap,
  onPause,
  onOpenShop,
  onToggleMute,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const [streetsExpanded, setStreetsExpanded] = useState(false);

  useEffect(() => {
    onAttachMinimap(minimapRef.current);
    return () => onAttachMinimap(null);
  }, [onAttachMinimap]);

  const townGoalRatio = Math.min(100, Math.round((hud.townPercent / hud.goalPercent) * 100));
  const lowTime = hud.timeLeft <= 25;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-5">
      {/* Top Row: Street Progress | Timer & Combo | Coins & Actions */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Town & Street Progress */}
        <div className="pointer-events-auto w-[160px] sm:w-[228px] rounded-2xl border border-white/12 bg-[#141d2e]/88 p-2.5 sm:p-3.5 shadow-lg">
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-medium text-slate-300 truncate">Cleared</span>
            <span className="font-mono text-xs sm:text-sm font-bold tabular-nums text-white shrink-0">
              {hud.townPercent}%<span className="text-[10px] sm:text-xs font-medium text-amber-300">/{hud.goalPercent}%</span>
            </span>
          </div>
          <div className="mt-1.5 h-2 sm:h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-300 to-emerald-400 transition-[width] duration-150"
              style={{ width: `${townGoalRatio}%` }}
            />
          </div>

          {/* Mobile collapsible toggle */}
          <button
            type="button"
            onClick={() => setStreetsExpanded((v) => !v)}
            className="mt-2 flex w-full items-center justify-between text-[11px] font-medium text-slate-300 sm:hidden cursor-pointer"
          >
            <span>Streets</span>
            {streetsExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          <div className={`mt-2 sm:mt-3 space-y-1.5 ${streetsExpanded ? 'block' : 'hidden sm:block'}`}>
            {hud.streets.map((st) => {
              const hasGoal = st.goalPercent > 0;
              const met = hasGoal ? st.percent >= st.goalPercent : st.percent >= 85;
              return (
                <div key={st.id} className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                  <span className={`truncate ${met ? 'text-emerald-300' : hasGoal ? 'text-white font-medium' : 'text-slate-400'}`}>
                    {st.name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="hidden sm:block h-1.5 w-14 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full transition-[width] duration-150 ${met ? 'bg-emerald-400' : hasGoal ? 'bg-amber-400' : 'bg-sky-300/70'}`}
                        style={{ width: `${Math.min(100, st.percent)}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono text-[10px] sm:text-[11px] tabular-nums text-slate-200">
                      {st.percent}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top-Center: Level, Timer & Active Drift Combo */}
        <div className="flex flex-col items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-2.5 sm:gap-4 rounded-2xl border border-white/12 bg-[#141d2e]/88 px-3 py-1.5 sm:px-5 sm:py-2.5 shadow-lg">
            <div className="hidden md:block text-center">
              <div className="text-[11px] font-medium text-slate-400">
                Level {hud.levelId} · {hud.timeOfDayLabel}
              </div>
              <div className="text-sm font-semibold text-white whitespace-nowrap">{hud.levelName}</div>
            </div>
            <div className="hidden md:block h-7 w-px bg-white/12" />
            <div className={`font-mono text-lg sm:text-2xl font-bold tabular-nums ${lowTime ? 'text-rose-400' : 'text-amber-300'}`}>
              {formatTime(hud.timeLeft)}
            </div>
            {hud.snowfallActive && (
              <>
                <div className="hidden sm:block h-7 w-px bg-white/12" />
                <div className="hidden sm:flex items-center gap-1 text-xs font-medium text-sky-200 whitespace-nowrap">
                  <Snowflake className="h-3.5 w-3.5 text-sky-300" />
                  Snowfall
                </div>
              </>
            )}
          </div>

          {(hud.comboMultiplier >= 2 || hud.comboPoints > 0) && (
            <div className="w-40 sm:w-52 rounded-xl border border-amber-400/35 bg-[#1a2234]/92 px-3 py-1.5 sm:px-3.5 sm:py-2 text-center shadow-lg">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-base sm:text-lg font-bold text-amber-300">
                  x{hud.comboMultiplier}
                </span>
                <span className="font-mono text-[11px] sm:text-xs font-semibold tabular-nums text-white">
                  +{hud.comboPoints} pts
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${Math.max(0, Math.min(100, hud.comboTimer * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Coins & Compact Action Buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 rounded-xl sm:rounded-2xl border border-white/12 bg-[#141d2e]/88 px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-lg">
            <Coins className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-400" />
            <span className="font-mono text-xs sm:text-base font-bold tabular-nums text-white">{hud.coins}</span>
          </div>
          <button
            onClick={onToggleTouch}
            title="Toggle Touch Controls"
            aria-label="Toggle touch pad"
            className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              touchEnabled
                ? 'border-amber-400/60 bg-amber-400/20 text-amber-300'
                : 'border-white/12 bg-[#141d2e]/88 text-slate-200 hover:bg-[#1e2c44]'
            }`}
          >
            <Gamepad2 className="h-4 w-4" />
          </button>
          <button
            onClick={onOpenShop}
            title="Garage Shop"
            className="flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-[#141d2e]/88 px-2.5 sm:px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1e2c44] cursor-pointer whitespace-nowrap"
          >
            <Wrench className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline">Garage</span>
          </button>
          <button
            onClick={onToggleMute}
            title="Mute (M)"
            aria-label="Toggle mute"
            className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-[#141d2e]/88 text-white transition-colors hover:bg-[#1e2c44] cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-sky-200" />}
          </button>
          <button
            onClick={onPause}
            title="Pause (Esc)"
            aria-label="Pause game"
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/12 bg-[#141d2e]/88 text-white transition-colors hover:bg-[#1e2c44] cursor-pointer"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Row: Minimap | Boost & Blade Angle | Controls Hint (auto-lifts or hides smoothly when touch pad is active) */}
      <div className={`flex items-end justify-between gap-4 ${touchEnabled ? 'mb-36 sm:mb-40' : ''}`}>
        {/* Bottom-Left: Live 2D Minimap */}
        <div className={`${touchEnabled ? 'hidden sm:block' : 'block'} rounded-2xl border border-white/15 bg-[#141d2e]/90 p-2 shadow-lg`}>
          <canvas
            ref={minimapRef}
            width={168}
            height={140}
            className="block rounded-xl w-[124px] h-[104px] sm:w-[168px] sm:h-[140px]"
          />
          <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-slate-300">
            <span>Valley Map</span>
            <span className="font-mono tabular-nums text-white">{hud.speedKmh} km/h</span>
          </div>
        </div>

        {/* Bottom-Center: Boost Tank & Blade Angle */}
        <div className="mx-auto flex items-center gap-3 sm:gap-4 rounded-2xl border border-white/12 bg-[#141d2e]/88 px-3.5 py-2 sm:px-4 sm:py-2.5 shadow-lg">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-amber-400" />
            <div className="w-24 sm:w-28">
              <div className="flex justify-between text-[10px] sm:text-[11px] text-slate-300">
                <span>Boost</span>
                <span className="font-mono tabular-nums">{Math.round(hud.boost * 100)}%</span>
              </div>
              <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.boost * 100)}%` }}
                />
              </div>
            </div>
          </div>
          <div className="h-6 sm:h-7 w-px bg-white/12" />
          <div className="min-w-[70px] sm:min-w-[82px] text-center">
            <div className="text-[10px] sm:text-[11px] text-slate-400">Blade</div>
            <div className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-white">
              {hud.bladeAngleDeg > 0 ? `L ${hud.bladeAngleDeg}°` : hud.bladeAngleDeg < 0 ? `R ${Math.abs(hud.bladeAngleDeg)}°` : 'Center'}
            </div>
          </div>
        </div>

        {/* Bottom-Right: Single Flat Control Line */}
        {!touchEnabled && (
          <div className="hidden lg:block rounded-xl border border-white/10 bg-[#141d2e]/80 px-3.5 py-2 text-[11px] text-slate-300 shadow-lg">
            WASD Drive · Space Drift · Shift Boost · Q/E Blade · H Horn · R Reset · M Mute
          </div>
        )}
      </div>
    </div>
  );
};
