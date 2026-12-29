import { useCallback, useEffect, useRef, useState } from 'react';
import { HelpCircle, Layers, Play, Volume2, VolumeX, Wrench } from 'lucide-react';
import { SnowboundEngine } from './game/engine';
import {
  AudioSettings,
  FloatingPopup,
  GameScreen,
  HatId,
  HudSnapshot,
  SaveData,
  UpgradeKey,
} from './game/types';
import { createDefaultSave } from './game/storage';
import { LEVELS } from './game/levels';
import { GameHud } from './components/GameHud';
import { GarageModal } from './components/GarageModal';
import { TouchControls } from './components/TouchControls';
import {
  HowToPlayModal,
  LevelResultModal,
  LevelSelectModal,
  PauseModal,
} from './components/OverlayModals';

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SnowboundEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [save, setSave] = useState<SaveData>(() => createDefaultSave());
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [showHelp, setShowHelp] = useState(false);
  const [showLevels, setShowLevels] = useState(false);
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => detectTouchDevice());

  const handlePopup = useCallback((popup: FloatingPopup) => {
    setPopups((prev) => [...prev.slice(-4), popup]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== popup.id));
    }, 1200);
  }, []);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new SnowboundEngine(mountRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onSaveUpdate: (nextSave) => setSave(nextSave),
      onPopup: handlePopup,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handlePopup]);

  const attachMinimap = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const startLevel = (levelId: number) => {
    setShowLevels(false);
    setShowHelp(false);
    engineRef.current?.startLevel(levelId);
  };

  const screen = hud?.screen ?? GameScreen.TITLE;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0f1726]">
      {/* Full-viewport isolated WebGL container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Title Screen Overlay over Live Orbiting Mountain Town */}
      {screen === GameScreen.TITLE && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-10">
          {/* Top bar corner controls */}
          <div className="flex items-start justify-between">
            <div className="pointer-events-auto">
              {/* Bespoke inline SVG Title Lockup */}
              <div className="inline-flex flex-col items-start">
                <svg
                  width="360"
                  height="96"
                  viewBox="0 0 360 96"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="max-w-[78vw] drop-shadow-[0_6px_24px_rgba(0,0,0,0.65)]"
                >
                  <path
                    d="M12 34L34 10L52 28L66 16L88 34H12Z"
                    fill="#dce9f8"
                    fillOpacity="0.92"
                  />
                  <path
                    d="M34 10L42 22L34 20L27 23L34 10Z"
                    fill="#f59e0b"
                  />
                  <text
                    x="10"
                    y="66"
                    fill="#ffffff"
                    fontFamily="Fraunces, Georgia, serif"
                    fontSize="44"
                    fontWeight="700"
                    letterSpacing="-0.5"
                  >
                    Snowbound
                  </text>
                  <text
                    x="12"
                    y="92"
                    fill="#fbbf24"
                    fontFamily="Outfit, sans-serif"
                    fontSize="20"
                    fontWeight="600"
                    letterSpacing="4.5"
                  >
                    VALLEY
                  </text>
                </svg>
              </div>
            </div>

            <button
              onClick={() => engineRef.current?.toggleMute()}
              aria-label="Toggle mute"
              className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-[#141d2e]/85 text-white shadow-lg transition-colors hover:bg-[#1e2c44] cursor-pointer"
            >
              {save.audio.muted ? (
                <VolumeX className="h-5 w-5 text-rose-300" />
              ) : (
                <Volume2 className="h-5 w-5 text-sky-200" />
              )}
            </button>
          </div>

          {/* Bottom-left Primary Actions & Single Control Hint */}
          <div className="pointer-events-auto flex flex-col items-start gap-3">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                onClick={() => startLevel(Math.min(save.unlockedLevel, LEVELS.length))}
                className="flex items-center gap-2.5 rounded-2xl bg-amber-400 px-7 py-3 sm:px-8 sm:py-3.5 text-sm sm:text-base font-bold text-[#121a2a] shadow-xl transition-transform hover:scale-[1.03] hover:bg-amber-300 active:scale-[0.98] cursor-pointer"
              >
                <Play className="h-5 w-5 fill-current" /> Play
              </button>
              <button
                onClick={() => setShowLevels(true)}
                className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#141d2e]/88 px-4 py-3 sm:px-5 sm:py-3.5 text-xs sm:text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#1e2c44] cursor-pointer"
              >
                <Layers className="h-4 w-4 text-sky-300" /> Shifts
              </button>
              <button
                onClick={() => engineRef.current?.openShop()}
                className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#141d2e]/88 px-4 py-3 sm:px-5 sm:py-3.5 text-xs sm:text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#1e2c44] cursor-pointer"
              >
                <Wrench className="h-4 w-4 text-amber-300" /> Garage
              </button>
              <button
                onClick={() => setShowHelp(true)}
                className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#141d2e]/88 px-4 py-3 sm:px-5 sm:py-3.5 text-xs sm:text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#1e2c44] cursor-pointer"
              >
                <HelpCircle className="h-4 w-4 text-slate-300" /> Help
              </button>
            </div>
            <p className="text-[11px] sm:text-xs font-medium text-slate-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              WASD / Touch Joystick Drive · Space Drift · Shift Boost · Q/E Blade · H Horn · Esc Pause
            </p>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {screen === GameScreen.PLAYING && hud && (
        <>
          <GameHud
            hud={hud}
            muted={save.audio.muted}
            touchEnabled={touchEnabled}
            onToggleTouch={() => {
              setTouchEnabled((prev) => {
                if (prev) engineRef.current?.clearTouchInput();
                return !prev;
              });
            }}
            onAttachMinimap={attachMinimap}
            onPause={() => engineRef.current?.setScreen(GameScreen.PAUSED)}
            onOpenShop={() => engineRef.current?.openShop()}
            onToggleMute={() => engineRef.current?.toggleMute()}
          />
          {touchEnabled && (
            <TouchControls
              onChange={(partial) => engineRef.current?.setTouchInput(partial)}
              onHorn={() => engineRef.current?.triggerHorn()}
              onReset={() => engineRef.current?.resetTruckPosition()}
            />
          )}
        </>
      )}

      {/* Floating GPU-Animated Combo & Street Popups */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        {popups.map((p) => {
          const colorClass =
            p.tone === 'amber'
              ? 'text-amber-300'
              : p.tone === 'green'
                ? 'text-emerald-300'
                : p.tone === 'red'
                  ? 'text-rose-400'
                  : 'text-sky-200';
          return (
            <div
              key={p.id}
              className="popup-rise absolute text-center"
              style={{ left: `${p.screenX}%`, top: `${p.screenY}%` }}
            >
              <div className={`font-display text-xl font-bold drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)] ${colorClass}`}>
                {p.text}
              </div>
              {p.subtext && (
                <div className="font-mono text-xs font-bold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {p.subtext}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Live 3D Garage Shop */}
      {screen === GameScreen.SHOP && (
        <GarageModal
          save={save}
          onClose={() => engineRef.current?.closeShop()}
          onBuyUpgrade={(key: UpgradeKey) => engineRef.current?.buyUpgrade(key)}
          onSelectPaint={(id: string) => engineRef.current?.selectOrBuyPaint(id)}
          onSelectHat={(id: HatId) => engineRef.current?.selectOrBuyHat(id)}
          onUpdateAudio={(partial: Partial<AudioSettings>) => engineRef.current?.updateAudioSettings(partial)}
        />
      )}

      {/* Pause Menu */}
      {screen === GameScreen.PAUSED && hud && (
        <PauseModal
          save={save}
          timeOfDayLabel={hud.timeOfDayLabel}
          onResume={() => engineRef.current?.setScreen(GameScreen.PLAYING)}
          onRestart={() => engineRef.current?.restartLevel()}
          onOpenShop={() => engineRef.current?.openShop()}
          onOpenLevels={() => setShowLevels(true)}
          onOpenHelp={() => setShowHelp(true)}
          onCycleTime={() => engineRef.current?.cycleTimeOfDay()}
          onToggleDayCycle={() => engineRef.current?.toggleDayCycle()}
          onUpdateAudio={(partial) => engineRef.current?.updateAudioSettings(partial)}
          onMainMenu={() => engineRef.current?.setScreen(GameScreen.TITLE)}
        />
      )}

      {/* Level Complete / Time Up */}
      {(screen === GameScreen.LEVEL_COMPLETE || screen === GameScreen.TIME_UP) && hud?.levelResult && (
        <LevelResultModal
          result={hud.levelResult}
          hasNextLevel={hud.levelResult.levelId < LEVELS.length}
          onNext={() => startLevel(hud.levelResult!.levelId + 1)}
          onReplay={() => engineRef.current?.restartLevel()}
          onOpenShop={() => engineRef.current?.openShop()}
          onLevels={() => setShowLevels(true)}
        />
      )}

      {showHelp && <HowToPlayModal onClose={() => setShowHelp(false)} />}
      {showLevels && (
        <LevelSelectModal
          save={save}
          onSelect={startLevel}
          onClose={() => setShowLevels(false)}
        />
      )}
    </div>
  );
}
