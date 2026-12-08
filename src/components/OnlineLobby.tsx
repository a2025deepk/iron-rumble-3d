import React, { useState } from 'react';
import {
  Copy,
  Check,
  Globe,
  KeyRound,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Swords,
  Trophy,
  UserCircle2,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { ARENA_STAGES, getRobotById } from '../data/rosterAndStages';
import type { PlayerProfile } from '../firebase';
import { audioEngine } from '../game/audioEngine';

export interface OpenRoomInfo {
  code: string;
  hostName: string;
  hostRobotId: string;
  stageNumber: number;
}

interface OnlineLobbyProps {
  profile: PlayerProfile;
  authUser: User | null;
  wsConnected: boolean;
  onlineCount: number;
  queueCount: number;
  inQueue: boolean;
  createdRoomCode: string | null;
  openRooms: OpenRoomInfo[];
  roomError: string | null;
  leaderboard: PlayerProfile[];
  leaderboardLoading: boolean;
  onRefreshLeaderboard: () => void;
  onGoogleLogin: () => void;
  onLogout: () => void;
  onUpdateProfileIdentity: (displayName: string, photoURL: string) => void;
  onQuickMatch: () => void;
  onCreateRoom: (stageNumber: number, isPublic: boolean) => void;
  onJoinRoom: (code: string) => void;
  onCancelWait: () => void;
}

export const OnlineLobby: React.FC<OnlineLobbyProps> = ({
  profile,
  authUser,
  wsConnected,
  onlineCount,
  queueCount,
  inQueue,
  createdRoomCode,
  openRooms,
  roomError,
  leaderboard,
  leaderboardLoading,
  onRefreshLeaderboard,
  onGoogleLogin,
  onLogout,
  onUpdateProfileIdentity,
  onQuickMatch,
  onCreateRoom,
  onJoinRoom,
  onCancelWait,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [roomStage, setRoomStage] = useState(1);
  const [roomPublic, setRoomPublic] = useState(true);
  const [copied, setCopied] = useState(false);

  const [editName, setEditName] = useState(profile.displayName);
  const [editPhoto, setEditPhoto] = useState(profile.photoURL);
  const [savedProfileMsg, setSavedProfileMsg] = useState(false);

  const handleCopyCode = () => {
    if (!createdRoomCode) return;
    navigator.clipboard?.writeText(createdRoomCode).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    audioEngine.playUiClick();
    onUpdateProfileIdentity(editName, editPhoto);
    setSavedProfileMsg(true);
    window.setTimeout(() => setSavedProfileMsg(false), 1800);
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-16 pt-4">
      {/* Top Row: Online Arena Controls + Player Identity Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Real-Time WebSocket Multiplayer Arena */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-cyan-500/35 bg-[#0a1226] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-wider text-white">
                  ONLINE PUBLIC ARENA
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Live WebSocket PvP · Your fighter name and profile photo appear above your 8ft robot
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className={`flex items-center gap-1.5 ${wsConnected ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {wsConnected ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
                  {wsConnected ? 'Live Server' : 'Connecting'}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-num flex items-center gap-1 text-cyan-300">
                  <Users className="h-4 w-4" /> {onlineCount} Online
                </span>
              </div>
            </div>

            {/* Active Waiting Banner (Queue or Created Room) */}
            {(inQueue || createdRoomCode) ? (
              <div className="mt-5 rounded-xl border border-amber-400/60 bg-amber-500/10 p-5 text-center">
                <div className="font-display text-lg font-bold tracking-wider text-amber-300">
                  {createdRoomCode
                    ? `WAITING FOR CHALLENGER IN ROOM`
                    : `SEARCHING FOR ONLINE OPPONENT...`}
                </div>
                {createdRoomCode && (
                  <div className="mt-3 flex items-center justify-center gap-2">
                    <span className="font-mono-num rounded-xl border border-amber-400/70 bg-slate-950 px-5 py-2 text-2xl font-bold tracking-[0.25em] text-white">
                      {createdRoomCode}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-cyan-300 hover:border-cyan-400"
                    >
                      {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}
                <p className="mt-2 text-xs text-slate-300">
                  Share this room code or open this app in another device/tab to jump straight into a 2-player 3D fight.
                  {inQueue && ` (${queueCount} in queue)`}
                </p>
                <button
                  type="button"
                  onClick={onCancelWait}
                  className="mt-4 rounded-xl border border-rose-500/50 bg-rose-950/60 px-5 py-2 text-xs font-bold text-rose-200 hover:bg-rose-900/70"
                >
                  Cancel Search
                </button>
              </div>
            ) : (
              <>
                {/* Primary Quick Match CTA */}
                <button
                  type="button"
                  disabled={!wsConnected}
                  onClick={() => {
                    audioEngine.playUiClick();
                    onQuickMatch();
                  }}
                  className="font-display mt-5 flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 py-3.5 text-base font-bold tracking-wider text-white uppercase shadow-lg transition hover:brightness-110 disabled:opacity-50"
                >
                  <Globe className="h-5 w-5" />
                  QUICK PUBLIC MATCH (AUTO-FIND OPPONENT)
                </button>

                {/* Create Room & Join Room Grid */}
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Create Room */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                    <div className="font-display text-sm font-bold text-white">CREATE FIGHT ROOM</div>
                    <div className="mt-3 space-y-2.5">
                      <label className="block text-[11px] text-slate-400">
                        Select Arena Stage (1–10)
                        <select
                          value={roomStage}
                          onChange={(e) => setRoomStage(Number(e.target.value))}
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
                        >
                          {ARENA_STAGES.map((st) => (
                            <option key={st.stageNumber} value={st.stageNumber}>
                              Stage {st.stageNumber} — {st.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex items-center gap-2 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={roomPublic}
                          onChange={(e) => setRoomPublic(e.target.checked)}
                          className="accent-cyan-400"
                        />
                        List in Public Lobby
                      </label>

                      <button
                        type="button"
                        disabled={!wsConnected}
                        onClick={() => {
                          audioEngine.playUiClick();
                          onCreateRoom(roomStage, roomPublic);
                        }}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                      >
                        <Plus className="h-4 w-4" /> Create Room
                      </button>
                    </div>
                  </div>

                  {/* Join By Code */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                    <div className="font-display text-sm font-bold text-white">JOIN WITH ROOM CODE</div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Enter your friend&apos;s 5-letter arena code
                    </p>
                    <input
                      type="text"
                      maxLength={6}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="E.G. IRON7"
                      className="font-mono-num mt-3 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-center text-sm font-bold tracking-widest text-white uppercase placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!wsConnected || joinCode.trim().length < 4}
                      onClick={() => {
                        audioEngine.playUiClick();
                        onJoinRoom(joinCode.trim());
                      }}
                      className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-500/60 bg-cyan-950/70 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-900/70 disabled:opacity-45"
                    >
                      <KeyRound className="h-4 w-4" /> Enter Ring
                    </button>
                  </div>
                </div>
              </>
            )}

            {roomError && (
              <div className="mt-3 rounded-lg border border-rose-500/50 bg-rose-950/50 px-3 py-2 text-xs font-semibold text-rose-200">
                {roomError}
              </div>
            )}

            {/* Open Public Rooms List */}
            <div className="mt-5 border-t border-slate-800 pt-4">
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-300">
                <span>LIVE PUBLIC ROOMS</span>
                <span className="font-mono-num text-cyan-300">{openRooms.length} OPEN</span>
              </div>
              {openRooms.length === 0 ? (
                <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 py-5 text-center text-xs text-slate-500">
                  No open rooms right now — create a public room or start Quick Public Match!
                </div>
              ) : (
                <div className="space-y-2">
                  {openRooms.map((r) => {
                    const bot = getRobotById(r.hostRobotId);
                    return (
                      <div
                        key={r.code}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="font-display truncate text-sm font-bold text-white">
                            {r.hostName}{' '}
                            <span className="text-xs font-normal text-cyan-300">({bot.name})</span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Room {r.code} · Stage {r.stageNumber}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            audioEngine.playUiClick();
                            onJoinRoom(r.code);
                          }}
                          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                        >
                          <Swords className="h-3.5 w-3.5" /> Challenge
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Firebase Account, Fighter Name & Profile Photo Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0a1226] p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold tracking-wider text-white">
                FIGHTER PROFILE & CLOUD SYNC
              </h3>
              {authUser ? (
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-rose-400"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGoogleLogin}
                  className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-200"
                >
                  <LogIn className="h-3.5 w-3.5" /> Google Sign In
                </button>
              )}
            </div>

            <p className="mt-1 text-xs text-slate-400">
              {authUser
                ? 'Firebase Connected — Coins, robots, 10 stages, and global rank are saved to cloud.'
                : 'Sign in with Google to sync your profile photo, coins, and rank on the Global Scoreboard.'}
            </p>

            {/* Live Fighter Card Preview */}
            <div className="mt-4 flex items-center gap-3.5 rounded-xl border border-cyan-500/30 bg-slate-950/80 p-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-cyan-400 bg-slate-900">
                {profile.photoURL ? (
                  <img
                    src={profile.photoURL}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserCircle2 className="h-8 w-8 text-cyan-300" />
                )}
              </div>
              <div className="min-w-0">
                <div className="font-display truncate text-base font-bold text-white">
                  {profile.displayName}
                </div>
                <div className="text-xs text-cyan-300">
                  Robot: {getRobotById(profile.selectedRobotId).name}
                </div>
                <div className="font-mono-num mt-0.5 text-[11px] text-amber-300">
                  Score {profile.score.toLocaleString()} · {profile.wins}W / {profile.losses}L · {profile.kos} KOs
                </div>
              </div>
            </div>

            {/* Edit Name & Profile Photo Form */}
            <form onSubmit={handleSaveIdentity} className="mt-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-300">
                Display Name (Shown on Robot in 3D Ring)
                <input
                  type="text"
                  maxLength={28}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-300">
                Profile Photo URL (HTTPS or auto from Google Login)
                <input
                  type="url"
                  maxLength={512}
                  value={editPhoto}
                  onChange={(e) => setEditPhoto(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                />
              </label>

              <button
                type="submit"
                className="w-full rounded-xl border border-cyan-500/60 bg-cyan-950/60 py-2.5 text-xs font-bold tracking-wider text-cyan-200 uppercase hover:bg-cyan-900/70"
              >
                {savedProfileMsg ? 'PROFILE UPDATED!' : 'SAVE FIGHTER NAME & PHOTO'}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Global Online Scoreboard (Firebase Firestore) */}
      <div className="rounded-2xl border border-amber-500/35 bg-[#0a1226] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-400" />
            <h3 className="font-display text-xl font-bold tracking-wider text-white">
              GLOBAL CHAMPIONSHIP SCOREBOARD
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiClick();
              onRefreshLeaderboard();
            }}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:border-cyan-400"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {!authUser ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60 py-8 text-center">
            <p className="text-sm text-slate-300">
              Sign in with Google to view the live global leaderboard and post your score.
            </p>
            <button
              type="button"
              onClick={onGoogleLogin}
              className="mt-3 flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-slate-200"
            >
              <LogIn className="h-4 w-4" /> Sign In with Google
            </button>
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 py-8 text-center text-xs text-slate-400">
            {leaderboardLoading ? 'Loading global champions...' : 'Win your first match to claim #1 on the Global Scoreboard!'}
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400 uppercase">
                  <th className="pb-2.5 pr-3">Rank</th>
                  <th className="pb-2.5 pr-3">Fighter</th>
                  <th className="pb-2.5 pr-3">Robot</th>
                  <th className="pb-2.5 pr-3 text-right">Stage</th>
                  <th className="pb-2.5 pr-3 text-right">Wins / KOs</th>
                  <th className="pb-2.5 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {leaderboard.map((entry, idx) => {
                  const bot = getRobotById(entry.selectedRobotId);
                  const isMe = entry.uid === profile.uid;
                  return (
                    <tr
                      key={entry.uid}
                      className={isMe ? 'bg-cyan-500/10' : 'hover:bg-slate-900/40'}
                    >
                      <td className="font-mono-num py-3 pr-3 font-bold text-amber-400">
                        #{idx + 1}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-700 bg-slate-900">
                            {entry.photoURL ? (
                              <img
                                src={entry.photoURL}
                                alt={entry.displayName}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="font-display text-xs font-bold text-cyan-300">
                                {(entry.displayName[0] || 'R').toUpperCase()}
                              </span>
                            )}
                          </div>
                          <span className="font-display font-bold text-white">
                            {entry.displayName} {isMe && <span className="text-[10px] text-cyan-300">(YOU)</span>}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-slate-300">{bot.name}</td>
                      <td className="font-mono-num py-3 pr-3 text-right text-cyan-300">
                        {Math.min(10, entry.stageProgress)}/10
                      </td>
                      <td className="font-mono-num py-3 pr-3 text-right text-slate-200">
                        {entry.wins}W · {entry.kos} KO
                      </td>
                      <td className="font-mono-num py-3 text-right font-bold text-amber-300">
                        {entry.score.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
