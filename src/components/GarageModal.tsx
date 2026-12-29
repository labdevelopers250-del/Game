import React, { useState } from 'react';
import { Check, Coins, Volume2, VolumeX, X } from 'lucide-react';
import {
  AudioSettings,
  HAT_DEFS,
  HatId,
  PAINT_DEFS,
  SaveData,
  UPGRADE_DEFS,
  UpgradeKey,
} from '../game/types';

interface GarageModalProps {
  save: SaveData;
  onClose: () => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onSelectPaint: (paintId: string) => void;
  onSelectHat: (hatId: HatId) => void;
  onUpdateAudio: (partial: Partial<AudioSettings>) => void;
}

type ShopTab = 'upgrades' | 'paint' | 'hats' | 'audio';

export const GarageModal: React.FC<GarageModalProps> = ({
  save,
  onClose,
  onBuyUpgrade,
  onSelectPaint,
  onSelectHat,
  onUpdateAudio,
}) => {
  const [tab, setTab] = useState<ShopTab>('upgrades');

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-end p-4 sm:p-6">
      <div className="pointer-events-auto flex max-h-[90vh] w-full max-w-[440px] flex-col rounded-3xl border border-white/15 bg-[#121a2a]/95 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Valley Garage</h2>
            <p className="text-xs text-slate-400">Live preview rotates your truck</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-xl bg-amber-400/15 px-3 py-1.5">
              <Coins className="h-4 w-4 text-amber-400" />
              <span className="font-mono text-sm font-bold tabular-nums text-amber-300">{save.coins}</span>
            </div>
            <button
              onClick={onClose}
              aria-label="Close garage"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-4 gap-1 border-b border-white/10 bg-[#0d1421]/60 p-2">
          {([
            ['upgrades', 'Upgrades'],
            ['paint', 'Paint'],
            ['hats', 'Hats'],
            ['audio', 'Audio'],
          ] as [ShopTab, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-amber-400 text-[#121a2a]'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tab === 'upgrades' &&
            UPGRADE_DEFS.map((u) => {
              const tier = save.upgrades[u.key];
              const isMax = tier >= u.maxTier;
              const cost = isMax ? 0 : u.costs[tier - 1];
              const canAfford = save.coins >= cost;

              return (
                <div key={u.key} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{u.label}</span>
                        <span className="font-mono text-xs text-amber-300">Tier {tier}/{u.maxTier}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">{u.description}</p>
                    </div>
                    <button
                      disabled={isMax || !canAfford}
                      onClick={() => onBuyUpgrade(u.key)}
                      className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                        isMax
                          ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                          : canAfford
                            ? 'bg-amber-400 text-[#121a2a] hover:bg-amber-300 cursor-pointer'
                            : 'bg-white/10 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? 'Maxed' : `${cost} coins`}
                    </button>
                  </div>
                  <div className="mt-3 flex items-center gap-1.5">
                    {Array.from({ length: u.maxTier }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-2 flex-1 rounded-full ${idx < tier ? 'bg-amber-400' : 'bg-white/12'}`}
                      />
                    ))}
                    <span className="ml-2 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                      {u.tierStats[tier - 1]}
                    </span>
                  </div>
                </div>
              );
            })}

          {tab === 'paint' && (
            <div className="grid grid-cols-2 gap-2.5">
              {PAINT_DEFS.map((p) => {
                const owned = save.ownedPaints.includes(p.id);
                const equipped = save.equippedPaint === p.id;
                const canAfford = save.coins >= p.cost;
                return (
                  <button
                    key={p.id}
                    disabled={!owned && !canAfford}
                    onClick={() => onSelectPaint(p.id)}
                    className={`flex flex-col items-start rounded-2xl border p-3 text-left transition-colors ${
                      equipped
                        ? 'border-amber-400 bg-amber-400/15 cursor-pointer'
                        : owned
                          ? 'border-white/12 bg-white/[0.04] hover:bg-white/[0.09] cursor-pointer'
                          : canAfford
                            ? 'border-white/12 bg-white/[0.04] hover:border-amber-300/60 cursor-pointer'
                            : 'border-white/8 bg-white/[0.02] opacity-55 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <div className="flex h-8 w-8 overflow-hidden rounded-full border border-white/30">
                        <div className="h-full w-2/3" style={{ backgroundColor: p.hex }} />
                        <div className="h-full w-1/3" style={{ backgroundColor: p.accentHex }} />
                      </div>
                      {equipped && <Check className="h-4 w-4 text-amber-300" />}
                    </div>
                    <div className="mt-2.5 text-sm font-semibold text-white">{p.name}</div>
                    <div className="font-mono text-xs text-slate-400">
                      {equipped ? 'Equipped' : owned ? 'Owned' : `${p.cost} coins`}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'hats' && (
            <div className="grid grid-cols-2 gap-2.5">
              {HAT_DEFS.map((h) => {
                const owned = save.ownedHats.includes(h.id);
                const equipped = save.equippedHat === h.id;
                const canAfford = save.coins >= h.cost;
                return (
                  <button
                    key={h.id}
                    disabled={!owned && !canAfford}
                    onClick={() => onSelectHat(h.id)}
                    className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-colors ${
                      equipped
                        ? 'border-amber-400 bg-amber-400/15 cursor-pointer'
                        : owned
                          ? 'border-white/12 bg-white/[0.04] hover:bg-white/[0.09] cursor-pointer'
                          : canAfford
                            ? 'border-white/12 bg-white/[0.04] hover:border-amber-300/60 cursor-pointer'
                            : 'border-white/8 bg-white/[0.02] opacity-55 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-sm font-semibold text-white">{h.name}</span>
                      {equipped && <Check className="h-4 w-4 text-amber-300" />}
                    </div>
                    <span className="mt-1 font-mono text-xs text-slate-400">
                      {equipped ? 'Equipped' : owned ? 'Owned' : `${h.cost} coins`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">Sound</span>
                <button
                  onClick={() => onUpdateAudio({ muted: !save.audio.muted })}
                  className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
                >
                  {save.audio.muted ? <VolumeX className="h-3.5 w-3.5 text-rose-300" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-300" />}
                  {save.audio.muted ? 'Muted' : 'Active'}
                </button>
              </div>
              {([
                ['master', 'Master Volume'],
                ['sfx', 'Truck & Snow SFX'],
                ['music', 'Winter Music'],
              ] as ['master' | 'sfx' | 'music', string][]).map(([key, label]) => (
                <div key={key}>
                  <div className="mb-1.5 flex justify-between text-xs text-slate-300">
                    <span>{label}</span>
                    <span className="font-mono tabular-nums">{Math.round(save.audio[key] * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={save.audio[key]}
                    onChange={(e) => onUpdateAudio({ [key]: parseFloat(e.target.value) })}
                    className="alpine-slider w-full"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 p-3.5">
          <button
            onClick={onClose}
            className="w-full rounded-xl bg-white/10 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20 cursor-pointer"
          >
            Back to Valley
          </button>
        </div>
      </div>
    </div>
  );
};
