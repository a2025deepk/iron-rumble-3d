import React from 'react';
import { Camera, Coins, Gem, Pause, Skull, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { CombatHudSnapshot } from '../game/combatEngine';

interface FightHUDProps {
  hud: CombatHudSnapshot;
  coins: number;
  gems: number;
  muted: boolean;
  onToggleMute: () => void;
  onCycleCamera: () => void;
  onOpenPause: () => void;
}

const AvatarBadge: React.FC<{
  name: string;
  photoUrl?: string;
  accent: 'blue' | 'red';
  isBoss?: boolean;
}> = ({ name, photoUrl, accent, isBoss }) => {
  const borderCls =
    accent === 'blue'
      ? 'border-cyan-400 bg-cyan-950/90 text-cyan-200'
      : isBoss
        ? 'border-amber-400 bg-rose-950/90 text-amber-200'
        : 'border-rose-500 bg-rose-950/90 text-rose-200';

  return (
    <div
      className={`relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 sm:h-12 sm:w-12 ${borderCls}`}
    >
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ) : isBoss ? (
        <Skull className="h-6 w-6 text-amber-300" />
      ) : (
        <span className="font-display text-lg font-bold">
          {(name.trim()[0] || 'R').toUpperCase()}
        </span>
      )}
    </div>
  );
};

export const FightHUD: React.FC<FightHUDProps> = ({
  hud,
  coins,
  gems,
  muted,
  onToggleMute,
  onCycleCamera,
  onOpenPause,
}) => {
  const p1Pct = Math.max(0, Math.min(100, Math.round((hud.p1.hp / Math.max(1, hud.p1.maxHp)) * 100)));
  const p2Pct = Math.max(0, Math.min(100, Math.round((hud.p2.hp / Math.max(1, hud.p2.maxHp)) * 100)));
  const timerStr = `00:${String(Math.max(0, hud.timer)).padStart(2, '0')}`;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col px-2 pt-2 sm:px-4 sm:pt-3">
      {/* Main Broadcast Health & Timer Bar */}
      <div className="mx-auto flex w-full max-w-5xl items-start justify-between gap-2 sm:gap-4">
        {/* Player 1 Left Health Block */}
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-2 border-amber-400/75 bg-[#071128]/92 p-1.5 shadow-lg sm:gap-3 sm:p-2">
          <AvatarBadge name={hud.p1.name} photoUrl={hud.p1.photoUrl} accent="blue" />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-1">
              <span className="font-display truncate text-xs font-bold tracking-wide text-white sm:text-sm">
                {hud.p1.name} <span className="text-[10px] text-amber-300">LV.{hud.p1.level}</span>
              </span>
              <span className="font-mono-num shrink-0 text-[11px] font-bold text-amber-300">
                {p1Pct}/100
              </span>
            </div>
            <div className="mt-1 h-3 w-full overflow-hidden rounded-sm border border-amber-500/40 bg-slate-950 p-[1px]">
              <div
                className="h-full rounded-sm bg-gradient-to-r from-amber-500 via-yellow-400 to-cyan-400 transition-all duration-150"
                style={{ width: `${p1Pct}%` }}
              />
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-slate-300">
              <span className="truncate font-semibold text-cyan-200/95">{hud.p1.robotName}</span>
              <div className="flex items-center gap-1">
                {[0, 1].map((i) => (
                  <Trophy
                    key={i}
                    className={`h-3 w-3 ${
                      i < hud.p1.roundsWon ? 'text-amber-400' : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Center WWE Clock & Round Plate */}
        <div className="flex shrink-0 flex-col items-center rounded-xl border-2 border-amber-400/85 bg-[#081229]/95 px-2.5 py-1.5 shadow-lg sm:px-4">
          <span className="font-mono-num text-lg font-bold tracking-wider text-white sm:text-2xl">
            {timerStr}
          </span>
          <span className="font-display text-[10px] font-bold tracking-widest text-amber-400">
            ROUND {hud.round}
          </span>
          <span className="text-[9px] font-semibold text-cyan-300">
            {hud.mode === 'online' ? 'ONLINE PVP' : `STAGE ${hud.stageNumber}/10`}
          </span>
        </div>

        {/* Player 2 Right Health Block */}
        <div className="flex min-w-0 flex-1 flex-row-reverse items-center gap-2 rounded-xl border-2 border-rose-500/70 bg-[#140a1d]/92 p-1.5 shadow-lg sm:gap-3 sm:p-2">
          <AvatarBadge
            name={hud.p2.name}
            photoUrl={hud.p2.photoUrl}
            accent="red"
            isBoss={hud.p2.isBoss}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-row-reverse items-baseline justify-between gap-1">
              <span className="font-display truncate text-xs font-bold tracking-wide text-white sm:text-sm">
                {hud.p2.name} <span className="text-[10px] text-rose-300">LV.{hud.p2.level}</span>
              </span>
              <span className="font-mono-num shrink-0 text-[11px] font-bold text-rose-300">
                {p2Pct}/100
              </span>
            </div>
            <div className="mt-1 h-3 w-full overflow-hidden rounded-sm border border-rose-500/40 bg-slate-950 p-[1px]">
              <div
                className="ml-auto h-full rounded-sm bg-gradient-to-l from-red-600 via-rose-500 to-amber-400 transition-all duration-150"
                style={{ width: `${p2Pct}%` }}
              />
            </div>
            <div className="mt-1 flex flex-row-reverse items-center justify-between text-[10px] text-slate-300">
              <span className="truncate font-semibold text-rose-200/95">
                {hud.p2.isBoss ? `BOSS · ${hud.p2.robotName}` : hud.p2.robotName}
              </span>
              <div className="flex items-center gap-1">
                {[0, 1].map((i) => (
                  <Trophy
                    key={i}
                    className={`h-3 w-3 ${
                      i < hud.p2.roundsWon ? 'text-amber-400' : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Secondary Row: Quick Utility Controls + Coins/Gems + Live Combo Callout */}
      <div className="mx-auto mt-1.5 flex w-full max-w-5xl items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenPause}
            aria-label="Pause & Audio Settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-600/70 bg-[#080f21]/90 text-slate-100 hover:border-cyan-400"
          >
            <Pause className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-600/70 bg-[#080f21]/90 text-slate-100 hover:border-cyan-400"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-300" />}
          </button>
          <button
            type="button"
            onClick={onCycleCamera}
            aria-label="Switch Camera Angle"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-600/70 bg-[#080f21]/90 text-slate-100 hover:border-cyan-400"
          >
            <Camera className="h-4 w-4 text-amber-300" />
          </button>
        </div>

        {/* Live Combo Counter */}
        {hud.p1.combo >= 2 && (
          <div className="rounded-lg border border-amber-400/60 bg-amber-500/20 px-3 py-0.5 text-center">
            <span className="font-display text-sm font-bold tracking-wider text-amber-300">
              {hud.p1.combo}x COMBO!
            </span>
          </div>
        )}

        {/* Coins & Gems Compact Display */}
        <div className="flex items-center gap-3 rounded-lg border border-slate-700/80 bg-[#080f21]/90 px-3 py-1 text-xs font-semibold">
          <span className="font-mono-num flex items-center gap-1 text-amber-300">
            <Coins className="h-3.5 w-3.5" />
            {coins.toLocaleString()}
          </span>
          <span className="font-mono-num flex items-center gap-1 text-sky-300">
            <Gem className="h-3.5 w-3.5" />
            {gems.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Dramatic Center Round / KO / Ultra Move Banner */}
      {hud.banner && (
        <div className="pointer-events-none fixed inset-x-0 top-[26%] flex flex-col items-center justify-center px-4 text-center">
          <div className="rounded-2xl border-2 border-amber-400/80 bg-[#060b18]/92 px-7 py-3 shadow-[0_0_40px_rgba(245,158,11,0.45)]">
            <div className="font-display text-3xl font-bold tracking-wider text-amber-300 italic sm:text-5xl">
              {hud.banner}
            </div>
            {hud.bannerSub && (
              <div className="mt-1 text-xs font-semibold tracking-widest text-cyan-200 uppercase sm:text-sm">
                {hud.bannerSub}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
