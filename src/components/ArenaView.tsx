import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Gem,
  LogOut,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ArenaStage, RobotFighter } from '../data/rosterAndStages';
import type { PlayerUpgrades } from '../firebase';
import { audioEngine, type AudioSettings } from '../game/audioEngine';
import {
  RobotCombatEngine,
  type CombatHudSnapshot,
  type FighterInput,
  type MatchResultSummary,
  type OnlineSyncPacket,
} from '../game/combatEngine';
import { FightHUD } from './FightHUD';
import { RoundRemote } from './RoundRemote';

export interface ActiveMatchConfig {
  mode: 'offline' | 'online';
  localSlot: 1 | 2;
  stage: ArenaStage;
  p1Fighter: RobotFighter;
  p2Fighter: RobotFighter;
  p1Name: string;
  p2Name: string;
  p1Photo: string;
  p2Photo: string;
  p1Upgrades: PlayerUpgrades;
  p2Upgrades?: PlayerUpgrades;
}

interface ArenaViewProps {
  match: ActiveMatchConfig;
  coins: number;
  gems: number;
  audioSettings: AudioSettings;
  onUpdateAudio: (partial: Partial<AudioSettings>) => void;
  onMatchComplete: (summary: MatchResultSummary) => void;
  onNextStage?: () => void;
  onRematch: () => void;
  onExitArena: () => void;
  onSendOnlinePacket?: (packet: OnlineSyncPacket) => void;
  registerRemoteHandler?: (handler: ((packet: OnlineSyncPacket) => void) | null) => void;
  opponentLeftNotice?: string | null;
}

export const ArenaView: React.FC<ArenaViewProps> = ({
  match,
  coins,
  gems,
  audioSettings,
  onUpdateAudio,
  onMatchComplete,
  onNextStage,
  onRematch,
  onExitArena,
  onSendOnlinePacket,
  registerRemoteHandler,
  opponentLeftNotice,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RobotCombatEngine | null>(null);

  const onMatchCompleteRef = useRef(onMatchComplete);
  onMatchCompleteRef.current = onMatchComplete;
  const onSendOnlinePacketRef = useRef(onSendOnlinePacket);
  onSendOnlinePacketRef.current = onSendOnlinePacket;

  const [paused, setPaused] = useState(false);
  const [remoteCollapsed, setRemoteCollapsed] = useState(false);
  const [result, setResult] = useState<MatchResultSummary | null>(null);
  const [hud, setHud] = useState<CombatHudSnapshot>({
    p1: {
      name: match.p1Name,
      photoUrl: match.p1Photo,
      robotName: match.p1Fighter.name,
      hp: 100,
      maxHp: 100,
      ultra: 20,
      roundsWon: 0,
      combo: 0,
      level: 1,
      isBoss: match.p1Fighter.isBoss,
    },
    p2: {
      name: match.p2Name,
      photoUrl: match.p2Photo,
      robotName: match.p2Fighter.name,
      hp: 100,
      maxHp: 100,
      ultra: 20,
      roundsWon: 0,
      combo: 0,
      level: match.stage.stageNumber + 2,
      isBoss: match.p2Fighter.isBoss,
    },
    round: 1,
    timer: 60,
    banner: 'ROUND 1',
    bannerSub: match.stage.name,
    phase: 'intro',
    stageNumber: match.stage.stageNumber,
    stageName: match.stage.name,
    mode: match.mode,
  });

  // Mount WebGL Arena Engine once per match config
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new RobotCombatEngine({
      container,
      mode: match.mode,
      localSlot: match.localSlot,
      stage: match.stage,
      p1Fighter: match.p1Fighter,
      p2Fighter: match.p2Fighter,
      p1Name: match.p1Name,
      p2Name: match.p2Name,
      p1Photo: match.p1Photo,
      p2Photo: match.p2Photo,
      p1Upgrades: match.p1Upgrades,
      p2Upgrades: match.p2Upgrades,
      onHudUpdate: (snap) => setHud(snap),
      onMatchEnd: (summary) => {
        setResult(summary);
        onMatchCompleteRef.current(summary);
      },
      onSendOnlinePacket: (pkt) => {
        onSendOnlinePacketRef.current?.(pkt);
      },
    });
    engineRef.current = engine;

    if (registerRemoteHandler) {
      registerRemoteHandler((pkt) => engine.applyRemotePacket(pkt));
    }

    return () => {
      if (registerRemoteHandler) registerRemoteHandler(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, [match, registerRemoteHandler]);

  const handleTogglePause = useCallback(() => {
    audioEngine.playUiClick();
    setPaused((prev) => {
      const next = !prev;
      engineRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const handleInputChange = useCallback((partial: Partial<FighterInput>) => {
    engineRef.current?.setInputState(partial);
  }, []);

  const handleAction = useCallback((act: 'jump' | 'punch' | 'kick' | 'grapple' | 'ultra') => {
    engineRef.current?.triggerAction(act);
  }, []);

  const localHud = match.localSlot === 1 ? hud.p1 : hud.p2;
  const localFighter = match.localSlot === 1 ? match.p1Fighter : match.p2Fighter;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#060913]">
      {/* Isolated WebGL 3D Arena Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Broadcast Fight HUD */}
      <FightHUD
        hud={hud}
        coins={coins}
        gems={gems}
        muted={audioSettings.muted}
        onToggleMute={() => onUpdateAudio({ muted: !audioSettings.muted })}
        onCycleCamera={() => {
          audioEngine.playUiClick();
          engineRef.current?.cycleCamera();
        }}
        onOpenPause={handleTogglePause}
      />

      {/* Opponent Left Notice (Online PvP) */}
      {opponentLeftNotice && !result && (
        <div className="fixed inset-x-0 top-28 z-30 mx-auto max-w-md px-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/70 bg-[#0b1327]/95 p-3 text-sm text-amber-200 shadow-xl">
            <span>{opponentLeftNotice}</span>
            <button
              type="button"
              onClick={onExitArena}
              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 whitespace-nowrap"
            >
              Return to Lobby
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Round Remote Controller */}
      {!result && (
        <div className="pointer-events-none fixed inset-x-0 bottom-2 z-20 flex flex-col items-center sm:bottom-3">
          <button
            type="button"
            onClick={() => setRemoteCollapsed((v) => !v)}
            className="pointer-events-auto mb-1 flex items-center gap-1 rounded-full border border-slate-700 bg-[#070d1d]/90 px-3 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-cyan-400"
          >
            {remoteCollapsed ? (
              <>
                <ChevronUp className="h-3 w-3" /> Show Round Remote
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3" /> Hide Remote
              </>
            )}
          </button>

          {!remoteCollapsed && (
            <RoundRemote
              ultraPercent={localHud.ultra}
              specialMoveName={localFighter.specialMove}
              disabled={paused || hud.phase !== 'fighting'}
              onInputChange={handleInputChange}
              onAction={handleAction}
            />
          )}
        </div>
      )}

      {/* Pause & Volume Settings Overlay */}
      {paused && !result && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-cyan-500/40 bg-[#0a1224] p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              MATCH PAUSED
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {match.stage.name} · Stage {match.stage.stageNumber}
            </p>

            {/* Volume Sliders */}
            <div className="mt-5 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">Sound Controls</span>
                <button
                  type="button"
                  onClick={() => onUpdateAudio({ muted: !audioSettings.muted })}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-cyan-300"
                >
                  {audioSettings.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  {audioSettings.muted ? 'Muted' : 'Sound On'}
                </button>
              </div>

              <label className="block">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Master Volume</span>
                  <span className="font-mono-num">{Math.round(audioSettings.masterVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audioSettings.masterVolume * 100)}
                  onChange={(e) => onUpdateAudio({ masterVolume: Number(e.target.value) / 100, muted: false })}
                  className="mt-1 w-full accent-cyan-400"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Combat SFX & Crowd</span>
                  <span className="font-mono-num">{Math.round(audioSettings.sfxVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audioSettings.sfxVolume * 100)}
                  onChange={(e) => onUpdateAudio({ sfxVolume: Number(e.target.value) / 100 })}
                  className="mt-1 w-full accent-rose-400"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Arena Music</span>
                  <span className="font-mono-num">{Math.round(audioSettings.musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audioSettings.musicVolume * 100)}
                  onChange={(e) => onUpdateAudio({ musicVolume: Number(e.target.value) / 100 })}
                  className="mt-1 w-full accent-amber-400"
                />
              </label>
            </div>

            <div className="mt-4 rounded-lg bg-slate-900/70 p-2.5 text-[11px] text-slate-400">
              Keyboard: <span className="text-slate-200">A/D</span> Move · <span className="text-slate-200">W</span> Jump ·{' '}
              <span className="text-slate-200">Space/J</span> Punch · <span className="text-slate-200">S</span> Kick ·{' '}
              <span className="text-slate-200">K</span> Slam · <span className="text-slate-200">L</span> Guard ·{' '}
              <span className="text-slate-200">U</span> Ultra
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2.5 text-sm font-bold text-white"
              >
                <Play className="h-4 w-4" /> Resume Fight
              </button>
              {match.mode === 'offline' && (
                <button
                  type="button"
                  onClick={onRematch}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-semibold text-slate-200 hover:border-amber-400"
                >
                  <RotateCcw className="h-4 w-4" /> Restart Stage
                </button>
              )}
              <button
                type="button"
                onClick={onExitArena}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/50 py-2.5 text-sm font-semibold text-rose-200 hover:bg-rose-900/60"
              >
                <LogOut className="h-4 w-4" /> Exit to Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Complete Victory / Defeat Modal */}
      {result && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/70 bg-[#081022] p-6 text-center shadow-[0_0_50px_rgba(245,158,11,0.3)]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-600 text-slate-950 shadow-lg">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-wider text-white italic">
              {result.won ? 'KNOCKOUT VICTORY!' : 'DEFEATED IN RING'}
            </h2>
            <p className="mt-1 text-sm text-cyan-300">
              {result.won
                ? match.mode === 'offline'
                  ? `${match.p2Fighter.name} ELIMINATED FROM CHAMPIONSHIP!`
                  : 'ONLINE OPPONENT KNOCKED OUT!'
                : 'Upgrade Strength & Armor in Garage and fight again!'}
            </p>

            {/* Rewards & Stats Grid */}
            <div className="mt-5 grid grid-cols-2 gap-3 text-left">
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
                <div className="text-[11px] text-slate-400">Coins Earned</div>
                <div className="font-mono-num mt-0.5 flex items-center gap-1.5 text-xl font-bold text-amber-400">
                  <Coins className="h-5 w-5" />+{result.coinsEarned}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
                <div className="text-[11px] text-slate-400">Gems Earned</div>
                <div className="font-mono-num mt-0.5 flex items-center gap-1.5 text-xl font-bold text-sky-400">
                  <Gem className="h-5 w-5" />+{result.gemsEarned}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
                <div className="text-[11px] text-slate-400">Rounds Score</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-white">
                  {result.roundsWon} - {result.roundsLost}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
                <div className="text-[11px] text-slate-400">Rank Score / Max Combo</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-emerald-400">
                  +{result.scoreEarned} · {result.maxCombo}x
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              {result.won && match.mode === 'offline' && match.stage.stageNumber < 10 && onNextStage && (
                <button
                  type="button"
                  onClick={onNextStage}
                  className="font-display w-full rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-600 py-3 text-base font-bold tracking-wider text-slate-950 shadow-lg hover:brightness-110"
                >
                  ADVANCE TO STAGE {match.stage.stageNumber + 1}
                </button>
              )}
              {match.mode === 'offline' && (
                <button
                  type="button"
                  onClick={onRematch}
                  className="w-full rounded-xl border border-cyan-500/50 bg-cyan-950/60 py-2.5 text-sm font-bold text-cyan-200 hover:bg-cyan-900/70"
                >
                  Fight Again
                </button>
              )}
              <button
                type="button"
                onClick={onExitArena}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-semibold text-slate-200 hover:border-slate-500"
              >
                Back to Championship Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
