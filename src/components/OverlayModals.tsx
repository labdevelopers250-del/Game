import React from 'react';
import {
  ArrowRight,
  Lock,
  Play,
  RotateCcw,
  Star,
  SunMoon,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { AudioSettings, LevelResult, SaveData } from '../game/types';
import { LEVELS } from '../game/levels';

export const HowToPlayModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090e1a]/75 p-4">
    <div className="w-full max-w-lg rounded-3xl border border-white/15 bg-[#141d2e] p-6 shadow-2xl">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold text-white">How to Play</h2>
        <button
          onClick={onClose}
          aria-label="Close"
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 space-y-2.5 text-sm text-slate-200">
        {[
          ['W A S D / Arrows', 'Drive, reverse, and steer'],
          ['Space', 'Handbrake drift around corners'],
          ['Shift', 'Boost blast through heavy snow'],
          ['Q / E', 'Angle your plow blade left or right'],
          ['H', 'Honk vintage truck horn'],
          ['R', 'Reset truck to depot'],
          ['M / Esc', 'Mute audio / Pause'],
        ].map(([keys, desc]) => (
          <div key={keys} className="flex items-center justify-between rounded-xl bg-white/[0.05] px-3.5 py-2.5">
            <span className="font-mono text-xs font-semibold text-amber-300">{keys}</span>
            <span className="text-xs text-slate-300">{desc}</span>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-3.5 text-xs leading-relaxed text-amber-100">
        Hold <strong className="text-white">Space</strong> while plowing snow to chain drift combos up to <strong className="text-amber-300">x8</strong>. Let the combo bar finish to bank bonus coins — avoid crashing into cabins or the frozen pond or your active combo resets!
      </div>

      <button
        onClick={onClose}
        className="mt-5 w-full rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-[#121a2a] hover:bg-amber-300 cursor-pointer"
      >
        Got It
      </button>
    </div>
  </div>
);

export const LevelSelectModal: React.FC<{
  save: SaveData;
  onSelect: (levelId: number) => void;
  onClose: () => void;
}> = ({ save, onSelect, onClose }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090e1a]/75 p-4">
    <div className="w-full max-w-xl rounded-3xl border border-white/15 bg-[#141d2e] p-6 shadow-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Select Shift</h2>
          <p className="text-xs text-slate-400">Clear the town goal and marked streets before time runs out.</p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close"
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 space-y-2.5">
        {LEVELS.map((lvl) => {
          const unlocked = lvl.id <= save.unlockedLevel;
          const rec = save.records[lvl.id];
          const stars = rec?.bestStars ?? 0;
          return (
            <button
              key={lvl.id}
              disabled={!unlocked}
              onClick={() => onSelect(lvl.id)}
              className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition-colors ${
                unlocked
                  ? 'border-white/12 bg-white/[0.04] hover:border-amber-400/60 hover:bg-white/[0.08] cursor-pointer'
                  : 'border-white/6 bg-white/[0.02] opacity-50 cursor-not-allowed'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-amber-300">Shift {lvl.id}</span>
                  <span className="text-base font-semibold text-white">{lvl.name}</span>
                  {!unlocked && <Lock className="h-3.5 w-3.5 text-slate-400" />}
                </div>
                <p className="mt-0.5 text-xs text-slate-400">{lvl.subtitle}</p>
                <div className="mt-1.5 font-mono text-[11px] text-slate-300">
                  Goal {lvl.townGoalPercent}% · {Math.floor(lvl.timeLimit / 60)}:{(lvl.timeLimit % 60).toString().padStart(2, '0')}
                  {lvl.snowfallRate > 0 ? ' · Active Snowfall' : ''}
                </div>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`h-5 w-5 ${n <= stars ? 'fill-amber-400 text-amber-400' : 'text-white/18'}`}
                  />
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  </div>
);

export const PauseModal: React.FC<{
  save: SaveData;
  timeOfDayLabel: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenShop: () => void;
  onOpenLevels: () => void;
  onOpenHelp: () => void;
  onCycleTime: () => void;
  onToggleDayCycle: () => void;
  onUpdateAudio: (partial: Partial<AudioSettings>) => void;
  onMainMenu: () => void;
}> = ({
  save,
  timeOfDayLabel,
  onResume,
  onRestart,
  onOpenShop,
  onOpenLevels,
  onOpenHelp,
  onCycleTime,
  onToggleDayCycle,
  onUpdateAudio,
  onMainMenu,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090e1a]/70 p-4">
    <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#141d2e] p-6 shadow-2xl">
      <h2 className="text-center font-display text-3xl font-bold text-white">Paused</h2>
      <div className="mt-5 space-y-2.5">
        <button
          onClick={onResume}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-sm font-bold text-[#121a2a] hover:bg-amber-300 cursor-pointer"
        >
          <Play className="h-4 w-4 fill-current" /> Resume
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onRestart}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restart
          </button>
          <button
            onClick={onOpenShop}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            <Wrench className="h-3.5 w-3.5 text-amber-300" /> Garage
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onOpenLevels}
            className="rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            Select Shift
          </button>
          <button
            onClick={onOpenHelp}
            className="rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            Controls
          </button>
        </div>

        {/* Time & Audio Controls */}
        <div className="mt-3 space-y-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <SunMoon className="h-3.5 w-3.5 text-amber-300" /> Time: {timeOfDayLabel}
            </span>
            <div className="flex gap-1.5">
              <button
                onClick={onCycleTime}
                className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                Skip
              </button>
              <button
                onClick={onToggleDayCycle}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  save.dayCycleEnabled ? 'bg-emerald-500/25 text-emerald-300' : 'bg-white/10 text-slate-400'
                }`}
              >
                {save.dayCycleEnabled ? 'Cycle On' : 'Frozen'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => onUpdateAudio({ muted: !save.audio.muted })}
              aria-label="Toggle mute"
              className="text-slate-200 hover:text-white cursor-pointer"
            >
              {save.audio.muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-sky-200" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={save.audio.master}
              onChange={(e) => onUpdateAudio({ master: parseFloat(e.target.value) })}
              className="alpine-slider flex-1"
            />
            <span className="w-8 text-right font-mono text-[11px] tabular-nums text-slate-300">
              {Math.round(save.audio.master * 100)}%
            </span>
          </div>
        </div>

        <button
          onClick={onMainMenu}
          className="w-full rounded-xl py-2 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
        >
          Return to Title
        </button>
      </div>
    </div>
  </div>
);

export const LevelResultModal: React.FC<{
  result: LevelResult;
  hasNextLevel: boolean;
  onNext: () => void;
  onReplay: () => void;
  onOpenShop: () => void;
  onLevels: () => void;
}> = ({ result, hasNextLevel, onNext, onReplay, onOpenShop, onLevels }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090e1a]/75 p-4">
    <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#141d2e] p-6 text-center shadow-2xl">
      <div className="text-xs font-medium text-amber-300">
        Shift {result.levelId} · {result.levelName}
      </div>
      <h2 className="mt-1 font-display text-3xl font-bold text-white">
        {result.won ? 'Streets Cleared!' : 'Shift Ended'}
      </h2>

      {result.won && (
        <div className="mt-4 flex items-center justify-center gap-2">
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              className={`h-9 w-9 ${n <= result.stars ? 'fill-amber-400 text-amber-400' : 'text-white/15'}`}
            />
          ))}
        </div>
      )}

      <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.04] p-3.5 text-center">
        <div>
          <div className="text-[11px] text-slate-400">Cleared</div>
          <div className="font-mono text-lg font-bold tabular-nums text-white">{result.percentCleared}%</div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Time Left</div>
          <div className="font-mono text-lg font-bold tabular-nums text-white">{result.timeLeft}s</div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Best Combo</div>
          <div className="font-mono text-lg font-bold tabular-nums text-amber-300">x{result.bestCombo}</div>
        </div>
      </div>

      <div className="mt-3 space-y-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-xs">
        <div className="flex justify-between text-slate-300">
          <span>Snow Cleared</span>
          <span className="font-mono tabular-nums text-white">+{result.snowCoins}</span>
        </div>
        <div className="flex justify-between text-slate-300">
          <span>Drift Combos</span>
          <span className="font-mono tabular-nums text-white">+{result.comboCoins}</span>
        </div>
        <div className="flex justify-between text-slate-300">
          <span>Completed Streets</span>
          <span className="font-mono tabular-nums text-white">+{result.streetCoins}</span>
        </div>
        {result.won && (
          <div className="flex justify-between text-slate-300">
            <span>Shift & Time Bonus</span>
            <span className="font-mono tabular-nums text-white">+{result.levelBonus}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-white/10 pt-2 font-semibold text-amber-300">
          <span>Total Earned</span>
          <span className="font-mono tabular-nums">+{result.totalEarned} coins</span>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2">
        {result.won && hasNextLevel ? (
          <button
            onClick={onNext}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-sm font-bold text-[#121a2a] hover:bg-amber-300 cursor-pointer"
          >
            Next Shift <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={onReplay}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-sm font-bold text-[#121a2a] hover:bg-amber-300 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" /> {result.won ? 'Play Again' : 'Try Again'}
          </button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onOpenShop}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            <Wrench className="h-3.5 w-3.5 text-amber-300" /> Garage
          </button>
          <button
            onClick={onLevels}
            className="rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            All Shifts
          </button>
        </div>
      </div>
    </div>
  </div>
);
