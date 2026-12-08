import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Crown,
  Gem,
  Globe,
  ShieldCheck,
  SlidersHorizontal,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ARENA_STAGES,
  getRobotById,
  getStageByNumber,
  type ArenaStage,
  type RobotFighter,
} from './data/rosterAndStages';
import {
  createDefaultProfile,
  fetchGlobalLeaderboard,
  loadOrCreateCloudProfile,
  logoutUser,
  recordCloudMatch,
  saveCloudProfile,
  signInWithGoogle,
  subscribeAuth,
  type PlayerProfile,
  type PlayerUpgrades,
} from './firebase';
import { audioEngine, type AudioSettings } from './game/audioEngine';
import type { MatchResultSummary, OnlineSyncPacket } from './game/combatEngine';
import { ArenaView, type ActiveMatchConfig } from './components/ArenaView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OnlineLobby, type OpenRoomInfo } from './components/OnlineLobby';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { RosterStageView } from './components/RosterStageView';

type AppTab = 'home' | 'roster' | 'stages' | 'online';

const LOCAL_PROFILE_KEY = 'iron_rumble_profile_v1';

function loadLocalProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...createDefaultProfile('local_fighter'),
        ...parsed,
        upgrades: {
          strength: Number(parsed?.upgrades?.strength ?? 0),
          speed: Number(parsed?.upgrades?.speed ?? 0),
          armor: Number(parsed?.upgrades?.armor ?? 0),
        },
      };
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultProfile('local_fighter');
}

function saveLocalProfile(p: PlayerProfile): void {
  try {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(p));
  } catch {
    // ignore
  }
}

function MainApp() {
  const [tab, setTab] = useState<AppTab>('home');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile>(() => loadLocalProfile());
  const [activeMatch, setActiveMatch] = useState<ActiveMatchConfig | null>(null);
  const [matchNonce, setMatchNonce] = useState(0);

  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => audioEngine.settings);
  const [showAudioModal, setShowAudioModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Leaderboard state
  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);

  // Real-time WebSocket Multiplayer state
  const wsRef = useRef<WebSocket | null>(null);
  const remotePacketHandlerRef = useRef<((pkt: OnlineSyncPacket) => void) | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [queueCount, setQueueCount] = useState(0);
  const [inQueue, setInQueue] = useState(false);
  const [createdRoomCode, setCreatedRoomCode] = useState<string | null>(null);
  const [openRooms, setOpenRooms] = useState<OpenRoomInfo[]>([]);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [opponentLeftNotice, setOpponentLeftNotice] = useState<string | null>(null);

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const persistProfile = useCallback(
    (next: PlayerProfile) => {
      setProfile(next);
      saveLocalProfile(next);
      if (authUser) {
        saveCloudProfile(authUser, next).catch((err) => {
          console.error('Cloud save error:', err);
        });
      }
    },
    [authUser]
  );

  const refreshLeaderboard = useCallback(async () => {
    if (!authUser) return;
    setLeaderboardLoading(true);
    try {
      const list = await fetchGlobalLeaderboard();
      setLeaderboard(list);
    } catch (err) {
      console.error('Leaderboard error:', err);
    } finally {
      setLeaderboardLoading(false);
    }
  }, [authUser]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = subscribeAuth(async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          const cloudProfile = await loadOrCreateCloudProfile(user, profileRef.current);
          setProfile(cloudProfile);
          saveLocalProfile(cloudProfile);
        } catch (err) {
          console.error('Load cloud profile failed:', err);
        }
      }
    });
    return unsub;
  }, []);

  // Refresh global leaderboard when signed in and viewing Online tab
  useEffect(() => {
    if (authUser && tab === 'online') {
      refreshLeaderboard();
    }
  }, [authUser, tab, refreshLeaderboard]);

  // Connect WebSocket for Online Multiplayer
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        const cur = profileRef.current;
        ws.send(
          JSON.stringify({
            type: 'register',
            name: cur.displayName,
            photoUrl: cur.photoURL,
            robotId: cur.selectedRobotId,
          })
        );
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.type === 'welcome' || msg.type === 'lobby_update') {
            setOnlineCount(Number(msg.onlineCount ?? 1));
            setQueueCount(Number(msg.queueCount ?? 0));
            setOpenRooms(Array.isArray(msg.openRooms) ? msg.openRooms : []);
          } else if (msg.type === 'queue_joined') {
            setInQueue(true);
            setCreatedRoomCode(null);
            setRoomError(null);
            setQueueCount(Number(msg.queueCount ?? 1));
          } else if (msg.type === 'room_created') {
            setInQueue(false);
            setCreatedRoomCode(String(msg.roomCode || ''));
            setRoomError(null);
          } else if (msg.type === 'room_error') {
            setRoomError(String(msg.message || 'Could not join room.'));
          } else if (msg.type === 'match_start') {
            setInQueue(false);
            setCreatedRoomCode(null);
            setRoomError(null);
            setOpponentLeftNotice(null);
            const stage = getStageByNumber(Number(msg.stageNumber || 1));
            const p1Fighter = getRobotById(String(msg.p1?.robotId || 'steel-brawler'));
            const p2Fighter = getRobotById(String(msg.p2?.robotId || 'cobalt-striker'));
            const localSlot: 1 | 2 = msg.localSlot === 2 ? 2 : 1;
            setActiveMatch({
              mode: 'online',
              localSlot,
              stage,
              p1Fighter,
              p2Fighter,
              p1Name: String(msg.p1?.name || 'PLAYER 1'),
              p2Name: String(msg.p2?.name || 'PLAYER 2'),
              p1Photo: String(msg.p1?.photoUrl || ''),
              p2Photo: String(msg.p2?.photoUrl || ''),
              p1Upgrades: localSlot === 1 ? profileRef.current.upgrades : { strength: 1, speed: 1, armor: 1 },
              p2Upgrades: localSlot === 2 ? profileRef.current.upgrades : { strength: 1, speed: 1, armor: 1 },
            });
            setMatchNonce((n) => n + 1);
          } else if (msg.type === 'combat_packet' && msg.packet) {
            remotePacketHandlerRef.current?.(msg.packet as OnlineSyncPacket);
          } else if (msg.type === 'opponent_left') {
            setOpponentLeftNotice(String(msg.message || 'Opponent left the match.'));
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  // Re-register identity on WebSocket when name, photo, or robot changes
  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'register',
          name: profile.displayName,
          photoUrl: profile.photoURL,
          robotId: profile.selectedRobotId,
        })
      );
    }
  }, [profile.displayName, profile.photoURL, profile.selectedRobotId]);

  const handleUpdateAudio = useCallback((partial: Partial<AudioSettings>) => {
    const next = audioEngine.updateSettings(partial);
    setAudioSettings({ ...next });
  }, []);

  const handleGoogleLogin = async () => {
    try {
      audioEngine.playUiClick();
      const user = await signInWithGoogle();
      if (user) {
        showToast(`Signed in as ${user.displayName || 'Champion'}!`);
      }
    } catch (err) {
      console.error(err);
      showToast('Sign-in was cancelled or blocked.');
    }
  };

  const handleLogout = async () => {
    audioEngine.playUiClick();
    await logoutUser();
    setLeaderboard([]);
    showToast('Signed out — local offline progress kept.');
  };

  const handleStartOfflineStage = useCallback(
    (stage: ArenaStage) => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      const playerBot = getRobotById(profile.selectedRobotId);
      const opponentBot = getRobotById(stage.opponentId);
      setOpponentLeftNotice(null);
      setActiveMatch({
        mode: 'offline',
        localSlot: 1,
        stage,
        p1Fighter: playerBot,
        p2Fighter: opponentBot,
        p1Name: profile.displayName,
        p2Name: opponentBot.name,
        p1Photo: profile.photoURL,
        p2Photo: '',
        p1Upgrades: profile.upgrades,
        p2Upgrades: {
          strength: Math.floor((stage.stageNumber - 1) / 2),
          speed: Math.floor((stage.stageNumber - 1) / 2),
          armor: Math.floor((stage.stageNumber - 1) / 2),
        },
      });
      setMatchNonce((n) => n + 1);
    },
    [profile]
  );

  const handleMatchComplete = useCallback(
    (summary: MatchResultSummary) => {
      const cur = profileRef.current;
      const match = activeMatch;
      if (!match) return;

      const nextStageProgress =
        match.mode === 'offline' && summary.won && match.stage.stageNumber === cur.stageProgress
          ? Math.min(11, cur.stageProgress + 1)
          : cur.stageProgress;

      const updated: PlayerProfile = {
        ...cur,
        coins: cur.coins + summary.coinsEarned,
        gems: cur.gems + summary.gemsEarned,
        wins: cur.wins + (summary.won ? 1 : 0),
        losses: cur.losses + (summary.won ? 0 : 1),
        kos: cur.kos + summary.kos,
        score: cur.score + summary.scoreEarned,
        stageProgress: nextStageProgress,
      };
      persistProfile(updated);

      if (authUser) {
        recordCloudMatch(authUser, {
          mode: match.mode,
          stageNumber: match.stage.stageNumber,
          playerName: match.localSlot === 1 ? match.p1Name : match.p2Name,
          playerRobotId: match.localSlot === 1 ? match.p1Fighter.id : match.p2Fighter.id,
          opponentName: match.localSlot === 1 ? match.p2Name : match.p1Name,
          opponentRobotId: match.localSlot === 1 ? match.p2Fighter.id : match.p1Fighter.id,
          result: summary.won ? 'win' : 'loss',
          roundsWon: summary.roundsWon,
          roundsLost: summary.roundsLost,
          coinsEarned: summary.coinsEarned,
        }).catch((err) => console.error('Match record error:', err));
      }
    },
    [activeMatch, authUser, persistProfile]
  );

  const handleSelectRobot = (robotId: string) => {
    if (!profile.unlockedRobots.includes(robotId)) return;
    persistProfile({ ...profile, selectedRobotId: robotId });
    showToast(`${getRobotById(robotId).name} equipped!`);
  };

  const handleUnlockRobot = (fighter: RobotFighter) => {
    if (profile.coins < fighter.unlockCost || profile.unlockedRobots.includes(fighter.id)) return;
    audioEngine.playCoin();
    persistProfile({
      ...profile,
      coins: profile.coins - fighter.unlockCost,
      unlockedRobots: [...profile.unlockedRobots, fighter.id],
      selectedRobotId: fighter.id,
    });
    showToast(`${fighter.name} unlocked and equipped!`);
  };

  const handleUpgradeStat = (stat: keyof PlayerUpgrades, cost: number) => {
    if (profile.coins < cost || profile.upgrades[stat] >= 5) return;
    audioEngine.playCoin();
    persistProfile({
      ...profile,
      coins: profile.coins - cost,
      upgrades: {
        ...profile.upgrades,
        [stat]: profile.upgrades[stat] + 1,
      },
    });
    showToast(`${stat.toUpperCase()} upgraded to Level ${profile.upgrades[stat] + 1}!`);
  };

  const handleUpdateIdentity = (displayName: string, photoURL: string) => {
    const cleanName = displayName.trim().slice(0, 28) || 'IRON FIGHTER';
    const cleanPhoto = photoURL.trim().startsWith('https://') ? photoURL.trim().slice(0, 512) : '';
    persistProfile({
      ...profile,
      displayName: cleanName,
      photoURL: cleanPhoto,
    });
    showToast('Fighter name & photo saved!');
  };

  const sendWs = (payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const handleExitArena = useCallback(() => {
    if (activeMatch?.mode === 'online') {
      sendWs({ type: 'leave_room' });
    }
    setActiveMatch(null);
    setOpponentLeftNotice(null);
  }, [activeMatch]);

  // FULLSCREEN 3D WRESTLING ARENA MODE
  if (activeMatch) {
    return (
      <ArenaView
        key={matchNonce}
        match={activeMatch}
        coins={profile.coins}
        gems={profile.gems}
        audioSettings={audioSettings}
        onUpdateAudio={handleUpdateAudio}
        onMatchComplete={handleMatchComplete}
        onNextStage={
          activeMatch.mode === 'offline' && activeMatch.stage.stageNumber < 10
            ? () => handleStartOfflineStage(getStageByNumber(activeMatch.stage.stageNumber + 1))
            : undefined
        }
        onRematch={() => handleStartOfflineStage(activeMatch.stage)}
        onExitArena={handleExitArena}
        onSendOnlinePacket={(packet) => sendWs({ type: 'combat_packet', packet })}
        registerRemoteHandler={(handler) => {
          remotePacketHandlerRef.current = handler;
        }}
        opponentLeftNotice={opponentLeftNotice}
      />
    );
  }

  const currentStage = getStageByNumber(Math.min(10, profile.stageProgress));
  const eliminatedCount = Math.min(10, Math.max(0, profile.stageProgress - 1));
  const equippedRobot = getRobotById(profile.selectedRobotId);

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#060913]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:gap-8">
          {/* Zone 1: Wordmark */}
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiClick();
              setTab('home');
            }}
            className="font-display text-xl font-bold tracking-wider text-white italic whitespace-nowrap shrink-0"
          >
            IRON <span className="text-cyan-400">RUMBLE</span> <span className="text-amber-400">3D</span>
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-300 md:flex">
            {(
              [
                { id: 'home', label: 'Arena' },
                { id: 'roster', label: '10 Robots' },
                { id: 'stages', label: '10 Stages' },
                { id: 'online', label: 'Online & Rank' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  setTab(item.id);
                }}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'border-cyan-400 text-white'
                    : 'border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleStartOfflineStage(currentStage)}
              className="font-display rounded-lg bg-gradient-to-r from-amber-400 via-orange-500 to-rose-600 px-4 py-2 text-xs font-bold tracking-wider text-slate-950 uppercase shadow-md hover:brightness-110 whitespace-nowrap shrink-0"
            >
              Fight Stage {currentStage.stageNumber}
            </button>
          </div>
        </div>

        {/* Mobile Bottom-of-Header Tab Bar */}
        <div className="flex items-center justify-around border-t border-slate-800/80 px-2 py-1.5 md:hidden">
          {(
            [
              { id: 'home', label: 'Arena' },
              { id: 'roster', label: '10 Robots' },
              { id: 'stages', label: '10 Stages' },
              { id: 'online', label: 'Online' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                audioEngine.playUiClick();
                setTab(item.id);
              }}
              className={`font-display rounded-md px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
                tab === item.id ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Player Utility Strip (Coins, Gems, Audio, Install App) */}
      <div className="border-b border-slate-800/60 bg-[#090f20]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-display font-bold text-white">{profile.displayName}</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono-num flex items-center gap-1 font-bold text-amber-400">
              <Coins className="h-3.5 w-3.5" /> {profile.coins.toLocaleString()} Coins
            </span>
            <span className="font-mono-num flex items-center gap-1 font-bold text-sky-400">
              <Gem className="h-3.5 w-3.5" /> {profile.gems.toLocaleString()} Gems
            </span>
            <span className="hidden text-slate-400 sm:inline">
              · {eliminatedCount}/10 Robots Eliminated
            </span>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => {
                audioEngine.playUiClick();
                setShowAudioModal(true);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400 whitespace-nowrap"
            >
              {audioSettings.muted ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
              )}
              Audio ({Math.round(audioSettings.masterVolume * 100)}%)
            </button>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-cyan-400/60 bg-[#0b1630] px-4 py-2.5 text-xs font-bold text-cyan-100 shadow-2xl">
          {toast}
        </div>
      )}

      {/* Main Content Area */}
      {tab === 'home' && (
        <main className="mx-auto max-w-6xl space-y-8 px-4 pb-16 pt-6">
          {/* Cinematic Hero Split (Using User's Attached Artwork) */}
          <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-cyan-500/35 bg-[#0a1226] p-6 sm:p-8 lg:col-span-7">
              <div>
                <div className="text-xs font-semibold tracking-widest text-amber-400 uppercase">
                  Heavyweight 8-Foot Mech Wrestling Championship
                </div>
                <h1 className="font-display mt-2 max-w-xl text-4xl font-bold tracking-tight text-white italic sm:text-5xl">
                  ENTER THE 3D RING. ELIMINATE ALL 10 ROBOTS.
                </h1>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-300">
                  Command towering 8-foot armored robots in electric WWE-style arenas. Master every punch,
                  kick, jump, suplex slam, and Ultra Finisher from one circular Round Remote — offline across
                  10 elimination stages or live online against public players.
                </p>
              </div>

              {/* Dual Mode Launch Buttons */}
              <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleStartOfflineStage(currentStage)}
                  className="font-display flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-600 px-5 py-3.5 text-sm font-bold tracking-wider text-slate-950 uppercase shadow-lg transition hover:brightness-110"
                >
                  <Swords className="h-5 w-5" />
                  OFFLINE · STAGE {currentStage.stageNumber}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playUiClick();
                    setTab('online');
                  }}
                  className="font-display flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3.5 text-sm font-bold tracking-wider text-white uppercase shadow-lg transition hover:brightness-110"
                >
                  <Globe className="h-5 w-5" />
                  ONLINE MULTIPLAYER ({onlineCount})
                </button>
              </div>

              {/* Quick Equipped Summary */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs text-slate-300">
                <div>
                  Equipped: <strong className="text-white">{equippedRobot.name}</strong> ({equippedRobot.heightLabel})
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playUiClick();
                    setTab('roster');
                  }}
                  className="font-semibold text-cyan-400 hover:underline"
                >
                  Change Robot / Upgrade →
                </button>
              </div>
            </div>

            {/* Right Visual Showcase Banner */}
            <div className="relative min-h-[300px] overflow-hidden rounded-2xl border border-rose-500/40 bg-[#0b1326] lg:col-span-5">
              <img
                src="/assets/aistudio/Screenshot_20261208_174930_72410525.jpg"
                alt="Steel Brawler Sculpted Movie-Grade Champion Robot Wrestler"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060913] via-transparent to-black/30" />
              <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-2">
                <div>
                  <div className="font-display text-2xl font-bold text-white italic">
                    10 ROBOTS · 10 STAGES
                  </div>
                  <div className="text-xs text-amber-300">
                    Knock out each rival to eliminate them &amp; claim the Belt
                  </div>
                </div>
                <Crown className="h-8 w-8 shrink-0 text-amber-400" />
              </div>
            </div>
          </section>

          {/* 4-Column Championship Stats Strip */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-[#0a1224] p-4">
              <div className="text-xs text-slate-400">Championship Stage</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-cyan-300">
                {profile.stageProgress > 10 ? 'CHAMPION' : `${profile.stageProgress} / 10`}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">{currentStage.name}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0a1224] p-4">
              <div className="text-xs text-slate-400">Career Record</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-white">
                {profile.wins}W - {profile.losses}L
              </div>
              <div className="mt-0.5 text-[11px] text-emerald-400">{profile.kos} Total Knockouts</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0a1224] p-4">
              <div className="text-xs text-slate-400">Unlocked Fighters</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-amber-300">
                {profile.unlockedRobots.length} / 10
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">Earn coins to unlock all</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0a1224] p-4">
              <div className="text-xs text-slate-400">Global Rank Score</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-rose-400">
                {profile.score.toLocaleString()}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                {authUser ? 'Cloud Synced' : 'Sign in to rank globally'}
              </div>
            </div>
          </section>

          {/* Feature Preview Row: Round Remote + Stage 10 Boss Teaser */}
          <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-[#0a1224] p-5 sm:flex-row sm:items-center sm:gap-5">
              <div className="space-y-2">
                <h2 className="font-display text-xl font-bold text-white">
                  ALL-IN-ONE ROUND REMOTE
                </h2>
                <p className="text-xs leading-relaxed text-slate-300">
                  Move, jump, block, chain 3-hit punches, heavy kicks, WWE suplex slams, and unleash
                  100% Ultra Finishers right from one responsive glowing circular controller.
                </p>
                <button
                  type="button"
                  onClick={() => handleStartOfflineStage(currentStage)}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-cyan-400 hover:underline"
                >
                  Test Controls in Ring Now →
                </button>
              </div>
              <img
                src="/assets/aistudio/IMG-20261208-WA1702_22bdf873.jpg"
                alt="Glossy Black and Red Circular Round Remote Controller"
                referrerPolicy="no-referrer"
                className="mt-4 h-44 w-full shrink-0 rounded-xl border border-red-500/45 object-cover sm:mt-0 sm:w-44"
              />
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0a1224] p-5">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-white">
                    10-STAGE ELIMINATION TOURNAMENT
                  </h2>
                  <Trophy className="h-5 w-5 text-amber-400" />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Every opponent robot you knock out gets eliminated from the championship bracket.
                  Conquer all 10 unique stadium arenas and dethrone Stage 10 Boss{' '}
                  <strong className="text-rose-400">OMEGA REAPER</strong>.
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playUiClick();
                    setTab('stages');
                  }}
                  className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
                >
                  View All 10 Stages
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playUiClick();
                    setTab('online');
                  }}
                  className="rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/25"
                >
                  Open Scoreboard
                </button>
              </div>
            </div>
          </section>

          {/* Quiet Footer with Privacy Policy (Play Store Requirement) */}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500">
            <span>IRON RUMBLE 3D · Giant Heavyweight Robot Wrestling</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setShowAudioModal(true)}
                className="hover:text-slate-300"
              >
                Sound &amp; Volume
              </button>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(true)}
                className="flex items-center gap-1 hover:text-slate-300"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Privacy Policy
              </button>
            </div>
          </footer>
        </main>
      )}

      {(tab === 'roster' || tab === 'stages') && (
        <RosterStageView
          key={tab}
          profile={profile}
          initialSubTab={tab === 'stages' ? 'stages' : 'roster'}
          onSelectRobot={handleSelectRobot}
          onUnlockRobot={handleUnlockRobot}
          onUpgradeStat={handleUpgradeStat}
          onStartStageFight={handleStartOfflineStage}
        />
      )}

      {tab === 'online' && (
        <OnlineLobby
          profile={profile}
          authUser={authUser}
          wsConnected={wsConnected}
          onlineCount={onlineCount}
          queueCount={queueCount}
          inQueue={inQueue}
          createdRoomCode={createdRoomCode}
          openRooms={openRooms}
          roomError={roomError}
          leaderboard={leaderboard}
          leaderboardLoading={leaderboardLoading}
          onRefreshLeaderboard={refreshLeaderboard}
          onGoogleLogin={handleGoogleLogin}
          onLogout={handleLogout}
          onUpdateProfileIdentity={handleUpdateIdentity}
          onQuickMatch={() => sendWs({ type: 'quick_match' })}
          onCreateRoom={(stageNumber, isPublic) =>
            sendWs({ type: 'create_room', stageNumber, isPublic })
          }
          onJoinRoom={(roomCode) => sendWs({ type: 'join_room', roomCode })}
          onCancelWait={() => {
            sendWs({ type: 'leave_room' });
            setInQueue(false);
            setCreatedRoomCode(null);
          }}
        />
      )}

      {/* Audio & Volume Control Modal */}
      {showAudioModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-cyan-500/40 bg-[#0a1224] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-5 w-5 text-cyan-400" />
                <h3 className="font-display text-lg font-bold text-white">AUDIO &amp; VOLUME</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAudioModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
                <span className="text-xs font-semibold text-slate-200">Sound Output</span>
                <button
                  type="button"
                  onClick={() => handleUpdateAudio({ muted: !audioSettings.muted })}
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${
                    audioSettings.muted
                      ? 'bg-rose-600 text-white'
                      : 'bg-emerald-500 text-slate-950'
                  }`}
                >
                  {audioSettings.muted ? 'MUTED' : 'ACTIVE'}
                </button>
              </div>

              <label className="block">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Master Volume</span>
                  <span className="font-mono-num">{Math.round(audioSettings.masterVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audioSettings.masterVolume * 100)}
                  onChange={(e) =>
                    handleUpdateAudio({ masterVolume: Number(e.target.value) / 100, muted: false })
                  }
                  className="mt-1.5 w-full accent-cyan-400"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Combat Hits, Bell &amp; Crowd SFX</span>
                  <span className="font-mono-num">{Math.round(audioSettings.sfxVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audioSettings.sfxVolume * 100)}
                  onChange={(e) => handleUpdateAudio({ sfxVolume: Number(e.target.value) / 100 })}
                  className="mt-1.5 w-full accent-rose-400"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Arena Entrance Music</span>
                  <span className="font-mono-num">{Math.round(audioSettings.musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audioSettings.musicVolume * 100)}
                  onChange={(e) => handleUpdateAudio({ musicVolume: Number(e.target.value) / 100 })}
                  className="mt-1.5 w-full accent-amber-400"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  audioEngine.playRingBell(2);
                  audioEngine.playMetalHit('heavy');
                }}
                className="w-full rounded-xl border border-cyan-500/50 bg-cyan-950/60 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-900/60"
              >
                Test Ring Bell &amp; Impact Sound
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Play Store Ready Privacy Policy Modal */}
      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0a1224] p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">PRIVACY POLICY</h3>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
              <p>
                <strong>IRON RUMBLE 3D</strong> stores your fighter display name, optional profile photo URL,
                unlocked robots, coins, and match scores in Google Firebase Firestore strictly for gameplay
                progression and the public leaderboard.
              </p>
              <p>
                Email addresses are never stored in public database collections or shared with other players.
                Offline progress is stored locally on your device.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPrivacyModal(false)}
              className="mt-5 w-full rounded-xl bg-cyan-500 py-2 text-xs font-bold text-slate-950"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
