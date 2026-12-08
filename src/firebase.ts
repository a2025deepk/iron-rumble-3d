import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export interface PlayerUpgrades {
  strength: number;
  speed: number;
  armor: number;
}

export interface PlayerProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  selectedRobotId: string;
  unlockedRobots: string[];
  coins: number;
  gems: number;
  stageProgress: number; // 1..11 (11 = all 10 stages cleared)
  wins: number;
  losses: number;
  kos: number;
  score: number;
  upgrades: PlayerUpgrades;
  isPublic: boolean;
}

export interface MatchRecordInput {
  mode: 'offline' | 'online';
  stageNumber: number;
  playerName: string;
  playerRobotId: string;
  opponentName: string;
  opponentRobotId: string;
  result: 'win' | 'loss';
  roundsWon: number;
  roundsLost: number;
  coinsEarned: number;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;
const VALID_ROBOT_RE = /^[a-z0-9_-]+$/;

function sanitizeName(name: string): string {
  const cleaned = (name || 'IRON FIGHTER').trim().slice(0, 28);
  return cleaned.length > 0 ? cleaned : 'IRON FIGHTER';
}

function sanitizePhoto(url: string): string {
  const trimmed = (url || '').trim().slice(0, 512);
  if (trimmed === '' || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return '';
}

function sanitizeRobotId(id: string): string {
  const clean = (id || 'steel-brawler').toLowerCase().slice(0, 40);
  return VALID_ROBOT_RE.test(clean) ? clean : 'steel-brawler';
}

function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function createDefaultProfile(uid: string, displayName = 'ROBO CHAMPION', photoURL = ''): PlayerProfile {
  return {
    uid,
    displayName: sanitizeName(displayName),
    photoURL: sanitizePhoto(photoURL),
    selectedRobotId: 'steel-brawler',
    unlockedRobots: ['steel-brawler', 'cobalt-striker'],
    coins: 600,
    gems: 50,
    stageProgress: 1,
    wins: 0,
    losses: 0,
    kos: 0,
    score: 0,
    upgrades: { strength: 0, speed: 0, armor: 0 },
    isPublic: true,
  };
}

export function sanitizeProfilePayload(profile: PlayerProfile, uid: string): PlayerProfile {
  const robots = Array.from(
    new Set((profile.unlockedRobots || ['steel-brawler']).map(sanitizeRobotId))
  ).slice(0, 10);
  if (robots.length === 0) robots.push('steel-brawler');

  return {
    uid,
    displayName: sanitizeName(profile.displayName),
    photoURL: sanitizePhoto(profile.photoURL),
    selectedRobotId: sanitizeRobotId(profile.selectedRobotId),
    unlockedRobots: robots,
    coins: clampNum(profile.coins, 0, 10000000),
    gems: clampNum(profile.gems, 0, 1000000),
    stageProgress: clampNum(profile.stageProgress, 1, 11),
    wins: clampNum(profile.wins, 0, 1000000),
    losses: clampNum(profile.losses, 0, 1000000),
    kos: clampNum(profile.kos, 0, 1000000),
    score: clampNum(profile.score, 0, 100000000),
    upgrades: {
      strength: clampNum(profile.upgrades?.strength ?? 0, 0, 5),
      speed: clampNum(profile.upgrades?.speed ?? 0, 0, 5),
      armor: clampNum(profile.upgrades?.armor ?? 0, 0, 5),
    },
    isPublic: true,
  };
}

export async function signInWithGoogle(): Promise<User | null> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function loadOrCreateCloudProfile(user: User, localFallback: PlayerProfile): Promise<PlayerProfile> {
  const path = `players/${user.uid}`;
  const ref = doc(db, 'players', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return sanitizeProfilePayload(
        {
          uid: user.uid,
          displayName: String(d.displayName || user.displayName || localFallback.displayName),
          photoURL: String(d.photoURL || user.photoURL || ''),
          selectedRobotId: String(d.selectedRobotId || 'steel-brawler'),
          unlockedRobots: Array.isArray(d.unlockedRobots) ? d.unlockedRobots : ['steel-brawler', 'cobalt-striker'],
          coins: Number(d.coins ?? 600),
          gems: Number(d.gems ?? 50),
          stageProgress: Number(d.stageProgress ?? 1),
          wins: Number(d.wins ?? 0),
          losses: Number(d.losses ?? 0),
          kos: Number(d.kos ?? 0),
          score: Number(d.score ?? 0),
          upgrades: {
            strength: Number(d.upgrades?.strength ?? 0),
            speed: Number(d.upgrades?.speed ?? 0),
            armor: Number(d.upgrades?.armor ?? 0),
          },
          isPublic: true,
        },
        user.uid
      );
    }

    const merged = sanitizeProfilePayload(
      {
        ...localFallback,
        uid: user.uid,
        displayName: user.displayName || localFallback.displayName,
        photoURL: user.photoURL || localFallback.photoURL,
      },
      user.uid
    );

    if (user.emailVerified) {
      await setDoc(ref, {
        ...merged,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudProfile(user: User, profile: PlayerProfile): Promise<void> {
  if (!user.emailVerified) return;
  const path = `players/${user.uid}`;
  const ref = doc(db, 'players', user.uid);
  const clean = sanitizeProfilePayload(profile, user.uid);
  try {
    await updateDoc(ref, {
      displayName: clean.displayName,
      photoURL: clean.photoURL,
      selectedRobotId: clean.selectedRobotId,
      unlockedRobots: clean.unlockedRobots,
      coins: clean.coins,
      gems: clean.gems,
      stageProgress: clean.stageProgress,
      wins: clean.wins,
      losses: clean.losses,
      kos: clean.kos,
      score: clean.score,
      upgrades: clean.upgrades,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // If document doesn't exist yet, create it
    if (error instanceof Error && error.message.toLowerCase().includes('no document to update')) {
      try {
        await setDoc(ref, {
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (innerErr) {
        handleFirestoreError(innerErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordCloudMatch(user: User, input: MatchRecordInput): Promise<void> {
  if (!user.emailVerified) return;
  const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  if (!VALID_ID_RE.test(matchId)) return;
  const path = `matches/${matchId}`;
  try {
    await setDoc(doc(db, 'matches', matchId), {
      matchId,
      ownerId: user.uid,
      mode: input.mode === 'online' ? 'online' : 'offline',
      stageNumber: clampNum(input.stageNumber, 1, 10),
      playerName: sanitizeName(input.playerName),
      playerRobotId: sanitizeRobotId(input.playerRobotId),
      opponentName: sanitizeName(input.opponentName),
      opponentRobotId: sanitizeRobotId(input.opponentRobotId),
      result: input.result === 'win' ? 'win' : 'loss',
      roundsWon: clampNum(input.roundsWon, 0, 3),
      roundsLost: clampNum(input.roundsLost, 0, 3),
      coinsEarned: clampNum(input.coinsEarned, 0, 50000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchGlobalLeaderboard(): Promise<PlayerProfile[]> {
  if (!auth.currentUser) return [];
  const path = 'players';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      orderBy('score', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: String(d.uid || docSnap.id),
        displayName: String(d.displayName || 'FIGHTER'),
        photoURL: String(d.photoURL || ''),
        selectedRobotId: String(d.selectedRobotId || 'steel-brawler'),
        unlockedRobots: Array.isArray(d.unlockedRobots) ? d.unlockedRobots : ['steel-brawler'],
        coins: Number(d.coins ?? 0),
        gems: Number(d.gems ?? 0),
        stageProgress: Number(d.stageProgress ?? 1),
        wins: Number(d.wins ?? 0),
        losses: Number(d.losses ?? 0),
        kos: Number(d.kos ?? 0),
        score: Number(d.score ?? 0),
        upgrades: {
          strength: Number(d.upgrades?.strength ?? 0),
          speed: Number(d.upgrades?.speed ?? 0),
          armor: Number(d.upgrades?.armor ?? 0),
        },
        isPublic: true,
      };
    });
  } catch (error) {
    // Fallback without composite index if needed: query only where isPublic == true & limit(40) and sort client-side
    if (error instanceof Error && error.message.toLowerCase().includes('index')) {
      try {
        const fallbackQ = query(
          collection(db, path),
          where('isPublic', '==', true),
          limit(40)
        );
        const snap = await getDocs(fallbackQ);
        return snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              uid: String(d.uid || docSnap.id),
              displayName: String(d.displayName || 'FIGHTER'),
              photoURL: String(d.photoURL || ''),
              selectedRobotId: String(d.selectedRobotId || 'steel-brawler'),
              unlockedRobots: Array.isArray(d.unlockedRobots) ? d.unlockedRobots : ['steel-brawler'],
              coins: Number(d.coins ?? 0),
              gems: Number(d.gems ?? 0),
              stageProgress: Number(d.stageProgress ?? 1),
              wins: Number(d.wins ?? 0),
              losses: Number(d.losses ?? 0),
              kos: Number(d.kos ?? 0),
              score: Number(d.score ?? 0),
              upgrades: {
                strength: Number(d.upgrades?.strength ?? 0),
                speed: Number(d.upgrades?.speed ?? 0),
                armor: Number(d.upgrades?.armor ?? 0),
              },
              isPublic: true,
            };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 25);
      } catch (innerError) {
        handleFirestoreError(innerError, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyMatches(uid: string): Promise<(MatchRecordInput & { matchId: string })[]> {
  if (!auth.currentUser) return [];
  const path = 'matches';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        matchId: String(d.matchId || docSnap.id),
        mode: d.mode === 'online' ? 'online' : 'offline',
        stageNumber: Number(d.stageNumber ?? 1),
        playerName: String(d.playerName || 'FIGHTER'),
        playerRobotId: String(d.playerRobotId || 'steel-brawler'),
        opponentName: String(d.opponentName || 'CHALLENGER'),
        opponentRobotId: String(d.opponentRobotId || 'cobalt-striker'),
        result: d.result === 'win' ? 'win' : 'loss',
        roundsWon: Number(d.roundsWon ?? 0),
        roundsLost: Number(d.roundsLost ?? 0),
        coinsEarned: Number(d.coinsEarned ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

testConnection();
