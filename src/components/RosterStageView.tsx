import React, { useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Lock,
  Shield,
  Skull,
  Swords,
  Zap,
} from 'lucide-react';
import {
  ARENA_STAGES,
  ROBOT_ROSTER,
  getRobotById,
  type ArenaStage,
  type RobotFighter,
} from '../data/rosterAndStages';
import type { PlayerProfile, PlayerUpgrades } from '../firebase';
import { audioEngine } from '../game/audioEngine';
import { RobotPreview3D } from './RobotPreview3D';

interface RosterStageViewProps {
  profile: PlayerProfile;
  initialSubTab?: 'roster' | 'stages';
  onSelectRobot: (robotId: string) => void;
  onUnlockRobot: (fighter: RobotFighter) => void;
  onUpgradeStat: (stat: keyof PlayerUpgrades, cost: number) => void;
  onStartStageFight: (stage: ArenaStage) => void;
}

export const RosterStageView: React.FC<RosterStageViewProps> = ({
  profile,
  initialSubTab = 'roster',
  onSelectRobot,
  onUnlockRobot,
  onUpgradeStat,
  onStartStageFight,
}) => {
  const [subTab, setSubTab] = useState<'roster' | 'stages'>(initialSubTab);
  const [viewingRobotId, setViewingRobotId] = useState<string>(profile.selectedRobotId);

  const viewingRobot = getRobotById(viewingRobotId);
  const isUnlocked = profile.unlockedRobots.includes(viewingRobot.id);
  const isEquipped = profile.selectedRobotId === viewingRobot.id;

  const upgradeCost = (lvl: number) => 250 + lvl * 300;
  const defeatedCount = Math.min(10, Math.max(0, profile.stageProgress - 1));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-4">
      {/* Sub-Navigation Toggle */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-700/80 bg-[#0a1226] p-1">
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiClick();
              setSubTab('roster');
            }}
            className={`font-display rounded-lg px-4 py-2 text-xs font-bold tracking-wider uppercase transition-colors sm:text-sm whitespace-nowrap ${
              subTab === 'roster'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            10 Robot Fighters
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiClick();
              setSubTab('stages');
            }}
            className={`font-display rounded-lg px-4 py-2 text-xs font-bold tracking-wider uppercase transition-colors sm:text-sm whitespace-nowrap ${
              subTab === 'stages'
                ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            10-Stage Championship ({defeatedCount}/10 Eliminated)
          </button>
        </div>

        <div className="text-xs text-slate-400">
          Defeat all 10 heavyweight robots stage by stage to win the Iron Rumble Belt
        </div>
      </div>

      {subTab === 'roster' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left / Center 3D Robot Showcase & Stats */}
          <div className="space-y-4 lg:col-span-7">
            <div className="relative">
              <RobotPreview3D
                fighter={viewingRobot}
                playerName={profile.displayName}
                photoUrl={profile.photoURL}
              />
              <div className="pointer-events-none absolute left-4 top-4 rounded-lg border border-cyan-400/50 bg-[#060c1c]/90 px-3 py-1.5">
                <div className="font-display text-lg font-bold tracking-wider text-white sm:text-xl">
                  {viewingRobot.name}
                </div>
                <div className="text-[11px] font-semibold text-cyan-300">
                  {viewingRobot.title} · {viewingRobot.heightLabel}
                </div>
              </div>
              <div className="pointer-events-none absolute right-4 bottom-4 rounded-lg border border-amber-400/50 bg-[#060c1c]/90 px-3 py-1 text-right">
                <div className="text-[10px] font-semibold text-slate-400 uppercase">Special Finisher</div>
                <div className="font-display text-xs font-bold tracking-wider text-amber-300">
                  {viewingRobot.specialMove}
                </div>
              </div>
            </div>

            {/* Stats & Coin Upgrades Panel */}
            <div className="rounded-2xl border border-slate-800 bg-[#0a1224] p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {(
                  [
                    {
                      key: 'strength' as const,
                      label: 'Strength',
                      base: viewingRobot.stats.strength,
                      lvl: profile.upgrades.strength,
                      barCls: 'from-rose-500 to-amber-500',
                      icon: Flame,
                    },
                    {
                      key: 'speed' as const,
                      label: 'Speed',
                      base: viewingRobot.stats.speed,
                      lvl: profile.upgrades.speed,
                      barCls: 'from-cyan-400 to-blue-500',
                      icon: Zap,
                    },
                    {
                      key: 'armor' as const,
                      label: 'Armor',
                      base: viewingRobot.stats.armor,
                      lvl: profile.upgrades.armor,
                      barCls: 'from-emerald-400 to-teal-500',
                      icon: Shield,
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const total = Math.min(120, item.base + item.lvl * 4);
                  const cost = upgradeCost(item.lvl);
                  const maxed = item.lvl >= 5;
                  return (
                    <div key={item.key} className="rounded-xl border border-slate-800/90 bg-slate-950/70 p-3">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center gap-1.5 text-slate-200">
                          <Icon className="h-3.5 w-3.5 text-cyan-400" />
                          {item.label}
                        </span>
                        <span className="font-mono-num text-white">{total}</span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full bg-gradient-to-r ${item.barCls}`}
                          style={{ width: `${Math.min(100, (total / 120) * 100)}%` }}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={maxed || profile.coins < cost}
                        onClick={() => onUpgradeStat(item.key, cost)}
                        className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 py-1.5 text-[11px] font-bold text-amber-300 transition hover:border-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {maxed ? (
                          'MAXED (LV.5)'
                        ) : (
                          <>
                            +4 UPGRADE · <Coins className="h-3 w-3" /> {cost}
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Select / Unlock Action Bar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playUiClick();
                      onSelectRobot(viewingRobot.id);
                    }}
                    className={`font-display flex-1 rounded-xl py-3 text-sm font-bold tracking-wider uppercase transition ${
                      isEquipped
                        ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                        : 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:brightness-110'
                    }`}
                  >
                    {isEquipped ? 'EQUIPPED FOR BATTLE' : `SELECT ${viewingRobot.name}`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={profile.coins < viewingRobot.unlockCost}
                    onClick={() => onUnlockRobot(viewingRobot)}
                    className="font-display flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 text-sm font-bold tracking-wider text-slate-950 uppercase disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Coins className="h-4 w-4" />
                    UNLOCK FOR {viewingRobot.unlockCost.toLocaleString()} COINS
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const currentStageNum = Math.min(10, profile.stageProgress);
                    onStartStageFight(ARENA_STAGES[currentStageNum - 1]);
                  }}
                  className="font-display flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-6 py-3 text-sm font-bold tracking-wider text-white uppercase shadow-lg hover:brightness-110"
                >
                  <Swords className="h-4 w-4" />
                  FIGHT STAGE {Math.min(10, profile.stageProgress)}
                </button>
              </div>
            </div>
          </div>

          {/* Right Roster Grid (All 10 Heavyweight Robots) */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-800 bg-[#0a1224] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-base font-bold tracking-wider text-white">
                  10 HEAVYWEIGHT ROBOTS
                </h3>
                <span className="font-mono-num text-xs text-cyan-300">
                  {profile.unlockedRobots.length}/10 UNLOCKED
                </span>
              </div>

              <div className="grid max-h-[540px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-1">
                {ROBOT_ROSTER.map((robot) => {
                  const unlocked = profile.unlockedRobots.includes(robot.id);
                  const active = viewingRobot.id === robot.id;
                  const equipped = profile.selectedRobotId === robot.id;
                  return (
                    <button
                      key={robot.id}
                      type="button"
                      onClick={() => {
                        audioEngine.playUiClick();
                        setViewingRobotId(robot.id);
                      }}
                      className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-cyan-400 bg-cyan-950/40'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                      }`}
                    >
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 text-white shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${robot.primaryColor}, ${robot.secondaryColor})`,
                          borderColor: robot.glowColor,
                        }}
                      >
                        {robot.isBoss ? (
                          <Crown className="h-6 w-6 text-amber-300" />
                        ) : unlocked ? (
                          <span className="font-display text-sm font-bold">#{robot.stageNumber}</span>
                        ) : (
                          <Lock className="h-4 w-4 text-slate-200" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display truncate text-sm font-bold text-white">
                            {robot.name}
                          </span>
                          {equipped ? (
                            <span className="text-[10px] font-bold text-emerald-400">EQUIPPED</span>
                          ) : !unlocked ? (
                            <span className="font-mono-num flex items-center gap-0.5 text-[11px] font-bold text-amber-400">
                              <Coins className="h-3 w-3" /> {robot.unlockCost}
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-cyan-300">READY</span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                          <span>STR {robot.stats.strength}</span>
                          <span>·</span>
                          <span>SPD {robot.stats.speed}</span>
                          <span>·</span>
                          <span>ARM {robot.stats.armor}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* 10-Stage Championship Elimination Ladder */
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          {ARENA_STAGES.map((stage) => {
            const opponent = getRobotById(stage.opponentId);
            const eliminated = profile.stageProgress > stage.stageNumber;
            const current = profile.stageProgress === stage.stageNumber;
            const locked = profile.stageProgress < stage.stageNumber;

            return (
              <div
                key={stage.stageNumber}
                className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition ${
                  current
                    ? 'border-amber-400 bg-gradient-to-b from-[#161f3b] to-[#0a1020] shadow-[0_0_25px_rgba(245,158,11,0.2)]'
                    : eliminated
                      ? 'border-emerald-500/40 bg-[#08161a]'
                      : 'border-slate-800 bg-[#090f1e] opacity-75'
                }`}
              >
                {/* Stage Color Top Bar */}
                <div
                  className="mb-3 h-1.5 w-full rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${stage.neonPrimary}, ${stage.neonSecondary})`,
                  }}
                />

                <div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="font-mono-num text-cyan-300">STAGE {stage.stageNumber}</span>
                    {eliminated ? (
                      <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> ELIMINATED
                      </span>
                    ) : current ? (
                      <span className="text-[10px] text-amber-400">NEXT TARGET</span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] text-slate-500">
                        <Lock className="h-3 w-3" /> LOCKED
                      </span>
                    )}
                  </div>

                  <div className="font-display mt-1 text-base font-bold text-white">{stage.name}</div>
                  <div className="text-[11px] text-slate-400">{stage.city}</div>

                  {/* Opponent Fighter Card */}
                  <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border text-white"
                      style={{
                        background: `linear-gradient(135deg, ${opponent.primaryColor}, ${opponent.secondaryColor})`,
                        borderColor: opponent.glowColor,
                      }}
                    >
                      {opponent.isBoss ? (
                        <Skull className="h-5 w-5 text-amber-300" />
                      ) : (
                        <span className="font-display text-xs font-bold">8FT</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`font-display truncate text-xs font-bold ${
                          eliminated ? 'text-slate-500 line-through' : 'text-white'
                        }`}
                      >
                        {opponent.name}
                      </div>
                      <div className="text-[10px] text-amber-300">
                        Reward: {stage.rewardCoins} Coins
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    audioEngine.playUiClick();
                    onStartStageFight(stage);
                  }}
                  className={`font-display mt-4 w-full rounded-xl py-2 text-xs font-bold tracking-wider uppercase transition ${
                    current
                      ? 'bg-gradient-to-r from-amber-400 to-rose-600 text-slate-950 hover:brightness-110'
                      : eliminated
                        ? 'border border-emerald-500/40 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/50'
                        : 'cursor-not-allowed border border-slate-800 bg-slate-900 text-slate-600'
                  }`}
                >
                  {current ? 'FIGHT NOW' : eliminated ? 'REMATCH STAGE' : 'DEFEAT PREVIOUS'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
