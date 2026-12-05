import {
  User,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { CarModelId, getXpRequiredForLevel } from '../types/game';

export type LeaderboardPeriod = 'daily' | 'alltime' | 'level';

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  plate: string;
  carModel: CarModelId;
  score: number;
  distanceMeters: number;
  driftTotal: number;
  playerLevel: number;
  totalXp?: number;
  xpEstimated?: boolean;
  dayKey?: string;
  isLocalOnly?: boolean;
}

export interface RunSubmissionInput {
  plate: string;
  carModel: CarModelId;
  score: number;
  distanceMeters: number;
  driftTotal: number;
  playerLevel: number;
  totalXp: number;
}

export interface LevelSubmissionInput {
  plate: string;
  carModel: CarModelId;
  playerLevel: number;
  totalXp: number;
}

const LOCAL_LB_KEY = 'viraj_local_lb_v1';
const lastSyncedLevelSignatureByUid = new Map<string, string>();
const VALID_CAR_MODELS: CarModelId[] = [
  'dogan',
  'hatch',
  'gt',
  'rally',
  'pickup',
  'muscle',
  'm3gtr',
  'jdm',
  'porsche',
  'amggt',
  'hyper',
  'laferrari',
  'lambo',
  'mclarenp1',
  'bugatti',
  'jesko',
  'f1',
  'pagani',
  'bolide',
  'solaris',
  'phantom',
  'nemesis',
];

interface LocalLeaderboardStore {
  allTime: LeaderboardEntry[];
  daily: Record<string, LeaderboardEntry[]>;
  levels: LeaderboardEntry[];
}

export function getTodayDayKey(): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted;
    }
  } catch {
    // fallback below
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMinTotalXpForLevel(level: number): number {
  const safe = Math.max(1, Math.min(10000, Math.floor(level)));
  let sum = 0;
  for (let lv = 1; lv < safe; lv++) {
    sum += getXpRequiredForLevel(lv);
  }
  return sum;
}

function sanitizeDisplayName(raw?: string | null): string {
  const clean = (raw || '').trim().slice(0, 32);
  return clean.length > 0 ? clean : 'Sürücü';
}

function sanitizePlate(raw?: string | null): string {
  const clean = (raw || '').trim().toUpperCase().slice(0, 12);
  return clean.length > 0 ? clean : 'VİRAJ 34';
}

function sanitizeCarModel(model: CarModelId): CarModelId {
  return VALID_CAR_MODELS.includes(model) ? model : 'dogan';
}

function clampInt(val: number, min: number, max: number): number {
  const n = Math.floor(Number.isFinite(val) ? val : min);
  return Math.max(min, Math.min(max, n));
}

function compareLevelEntries(a: LeaderboardEntry, b: LeaderboardEntry): number {
  if (b.playerLevel !== a.playerLevel) {
    return b.playerLevel - a.playerLevel;
  }
  const xpA = a.totalXp ?? getMinTotalXpForLevel(a.playerLevel);
  const xpB = b.totalXp ?? getMinTotalXpForLevel(b.playerLevel);
  if (xpB !== xpA) {
    return xpB - xpA;
  }
  return b.score - a.score;
}

function readLocalStore(): LocalLeaderboardStore {
  try {
    const raw = localStorage.getItem(LOCAL_LB_KEY);
    if (!raw) return { allTime: [], daily: {}, levels: [] };
    const parsed = JSON.parse(raw) as Partial<LocalLeaderboardStore>;
    return {
      allTime: Array.isArray(parsed.allTime) ? parsed.allTime : [],
      daily:
        parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {},
      levels: Array.isArray(parsed.levels) ? parsed.levels : [],
    };
  } catch {
    return { allTime: [], daily: {}, levels: [] };
  }
}

function writeLocalStore(store: LocalLeaderboardStore): void {
  try {
    // Keep only the most recent 5 days of daily local buckets to stay lean
    const dayKeys = Object.keys(store.daily).sort().slice(-5);
    const trimmedDaily: Record<string, LeaderboardEntry[]> = {};
    for (const k of dayKeys) {
      trimmedDaily[k] = store.daily[k].slice(0, 25);
    }
    const payload: LocalLeaderboardStore = {
      allTime: store.allTime.slice(0, 25),
      daily: trimmedDaily,
      levels: store.levels.slice(0, 25),
    };
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage limits
  }
}

function upsertLocalLevelList(
  list: LeaderboardEntry[],
  entry: LeaderboardEntry,
): LeaderboardEntry[] {
  const next = [...list];
  const idx = next.findIndex((x) => x.uid === entry.uid);
  const incomingXp = entry.totalXp ?? getMinTotalXpForLevel(entry.playerLevel);
  if (idx >= 0) {
    const existingXp =
      next[idx].totalXp ?? getMinTotalXpForLevel(next[idx].playerLevel);
    if (
      entry.playerLevel > next[idx].playerLevel ||
      (entry.playerLevel === next[idx].playerLevel && incomingXp >= existingXp)
    ) {
      next[idx] = {
        ...next[idx],
        ...entry,
        score: Math.max(next[idx].score, entry.score),
        distanceMeters: Math.max(next[idx].distanceMeters, entry.distanceMeters),
        driftTotal: Math.max(next[idx].driftTotal, entry.driftTotal),
        totalXp: incomingXp,
        xpEstimated: false,
      };
    }
  } else {
    next.push({
      ...entry,
      totalXp: incomingXp,
      xpEstimated: false,
    });
  }
  return next.sort(compareLevelEntries).slice(0, 25);
}

function recordLocalLevel(entry: LeaderboardEntry): void {
  const store = readLocalStore();
  store.levels = upsertLocalLevelList(store.levels, entry);
  writeLocalStore(store);
}

function recordLocalRun(entry: LeaderboardEntry, dayKey: string): void {
  const store = readLocalStore();

  const upsertSorted = (list: LeaderboardEntry[]): LeaderboardEntry[] => {
    const next = [...list];
    const idx = next.findIndex((x) => x.uid === entry.uid);
    if (idx >= 0) {
      if (entry.score >= next[idx].score) {
        next[idx] = entry;
      }
    } else {
      next.push(entry);
    }
    return next.sort((a, b) => b.score - a.score).slice(0, 25);
  };

  store.allTime = upsertSorted(store.allTime);
  store.daily[dayKey] = upsertSorted(store.daily[dayKey] || []);
  store.levels = upsertLocalLevelList(store.levels, entry);
  writeLocalStore(store);
}

export async function consumePendingRedirectAuth(): Promise<User | null> {
  try {
    const res = await getRedirectResult(auth);
    return res?.user ?? null;
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      return null;
    }
    if (
      Capacitor.isNativePlatform() ||
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw error;
  }
}

export async function signOutUser(): Promise<void> {
  lastSyncedLevelSignatureByUid.clear();
  await signOut(auth);
}

export async function syncPlayerLevelToLeaderboard(
  input: LevelSubmissionInput,
): Promise<{ cloudSaved: boolean }> {
  const playerLevel = clampInt(input.playerLevel, 1, 10000);
  const totalXp = clampInt(input.totalXp, 0, 2_000_000_000);
  const plate = sanitizePlate(input.plate);
  const carModel = sanitizeCarModel(input.carModel);

  const user = auth.currentUser;
  const localUid = user?.uid ?? 'local_driver';
  const displayName = sanitizeDisplayName(
    user?.displayName || (user ? 'Pilot' : 'Yerel Sürücü'),
  );

  recordLocalLevel({
    uid: localUid,
    displayName,
    plate,
    carModel,
    score: 0,
    distanceMeters: 0,
    driftTotal: 0,
    playerLevel,
    totalXp,
    xpEstimated: false,
    isLocalOnly: !user,
  });

  if (!user || !user.emailVerified) {
    return { cloudSaved: false };
  }

  const signature = `${playerLevel}|${totalXp}|${plate}|${carModel}|${displayName}`;
  if (lastSyncedLevelSignatureByUid.get(user.uid) === signature) {
    return { cloudSaved: true };
  }

  const levelPath = `leaderboard_levels/${user.uid}`;
  const levelRef = doc(db, 'leaderboard_levels', user.uid);
  try {
    const existingSnap = await getDoc(levelRef);
    if (!existingSnap.exists()) {
      await setDoc(levelRef, {
        uid: user.uid,
        displayName,
        plate,
        carModel,
        playerLevel,
        totalXp,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = existingSnap.data();
      const prevLevel = Number(data?.playerLevel ?? 1);
      const prevXp = Number(data?.totalXp ?? 0);
      const prevName = String(data?.displayName ?? '');
      const prevPlate = String(data?.plate ?? '');
      const prevCar = String(data?.carModel ?? '');

      if (playerLevel >= prevLevel && totalXp >= prevXp) {
        const changed =
          playerLevel > prevLevel ||
          totalXp > prevXp ||
          displayName !== prevName ||
          plate !== prevPlate ||
          carModel !== prevCar;
        if (changed) {
          await updateDoc(levelRef, {
            displayName,
            plate,
            carModel,
            playerLevel,
            totalXp,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }
    lastSyncedLevelSignatureByUid.set(user.uid, signature);
    return { cloudSaved: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, levelPath);
  }
}

export async function submitRunToLeaderboard(
  input: RunSubmissionInput,
): Promise<{ cloudSaved: boolean }> {
  const score = clampInt(input.score, 0, 50_000_000);
  const distanceMeters = clampInt(input.distanceMeters, 0, 5_000_000);
  const driftTotal = clampInt(input.driftTotal, 0, 50_000_000);
  const playerLevel = clampInt(input.playerLevel, 1, 10000);
  const totalXp = clampInt(input.totalXp, 0, 2_000_000_000);
  const plate = sanitizePlate(input.plate);
  const carModel = sanitizeCarModel(input.carModel);
  const dayKey = getTodayDayKey();

  const user = auth.currentUser;
  const localUid = user?.uid ?? 'local_driver';
  const displayName = sanitizeDisplayName(
    user?.displayName || (user ? 'Pilot' : 'Yerel Sürücü'),
  );

  recordLocalRun(
    {
      uid: localUid,
      displayName,
      plate,
      carModel,
      score,
      distanceMeters,
      driftTotal,
      playerLevel,
      totalXp,
      xpEstimated: false,
      dayKey,
      isLocalOnly: !user,
    },
    dayKey,
  );

  if (!user || !user.emailVerified) {
    return { cloudSaved: false };
  }

  // 1. Submit / monotonically update All-Time entry
  const allTimePath = `leaderboard_alltime/${user.uid}`;
  const allTimeRef = doc(db, 'leaderboard_alltime', user.uid);
  try {
    const existingAllTime = await getDoc(allTimeRef);
    if (!existingAllTime.exists()) {
      await setDoc(allTimeRef, {
        uid: user.uid,
        displayName,
        plate,
        carModel,
        score,
        distanceMeters,
        driftTotal,
        playerLevel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prevScore = Number(existingAllTime.data()?.score ?? 0);
      if (score >= prevScore) {
        await updateDoc(allTimeRef, {
          displayName,
          plate,
          carModel,
          score,
          distanceMeters,
          driftTotal,
          playerLevel,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, allTimePath);
  }

  // 2. Submit / monotonically update Daily entry (bucket + entry batch if new)
  const dailyBucketRef = doc(db, 'daily_boards', dayKey);
  const dailyEntryPath = `daily_boards/${dayKey}/entries/${user.uid}`;
  const dailyEntryRef = doc(db, 'daily_boards', dayKey, 'entries', user.uid);

  try {
    const [bucketSnap, entrySnap] = await Promise.all([
      getDoc(dailyBucketRef),
      getDoc(dailyEntryRef),
    ]);

    if (!entrySnap.exists()) {
      const batch = writeBatch(db);
      if (!bucketSnap.exists()) {
        batch.set(dailyBucketRef, {
          dayKey,
          createdAt: serverTimestamp(),
        });
      }
      batch.set(dailyEntryRef, {
        uid: user.uid,
        dayKey,
        displayName,
        plate,
        carModel,
        score,
        distanceMeters,
        driftTotal,
        playerLevel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      const prevDailyScore = Number(entrySnap.data()?.score ?? 0);
      if (score >= prevDailyScore) {
        await updateDoc(dailyEntryRef, {
          displayName,
          plate,
          carModel,
          score,
          distanceMeters,
          driftTotal,
          playerLevel,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, dailyEntryPath);
  }

  // 3. Monotonically sync Level & XP leaderboard entry
  await syncPlayerLevelToLeaderboard({
    plate,
    carModel,
    playerLevel,
    totalXp,
  });

  return { cloudSaved: true };
}

export async function fetchLeaderboard(
  period: LeaderboardPeriod,
): Promise<{ entries: LeaderboardEntry[]; dayKey: string; fromCloud: boolean }> {
  const dayKey = getTodayDayKey();
  const localStore = readLocalStore();

  if (period === 'level') {
    const localEntries: LeaderboardEntry[] =
      localStore.levels.length > 0
        ? localStore.levels
        : localStore.allTime.map((e) => ({
            ...e,
            totalXp: e.totalXp ?? getMinTotalXpForLevel(e.playerLevel),
            xpEstimated: e.totalXp === undefined,
          }));

    const colPath = 'leaderboard_levels';
    try {
      const levelsQuery = query(
        collection(db, 'leaderboard_levels'),
        orderBy('totalXp', 'desc'),
        limit(25),
      );
      const legacyQuery = query(
        collection(db, 'leaderboard_alltime'),
        orderBy('playerLevel', 'desc'),
        limit(25),
      );

      const [levelsSnap, legacySnap] = await Promise.all([
        getDocs(levelsQuery),
        getDocs(legacyQuery).catch(() => null),
      ]);

      const byUid = new Map<string, LeaderboardEntry>();

      for (const d of levelsSnap.docs) {
        const data = d.data();
        const uid = String(data.uid || d.id);
        const playerLevel = Math.max(1, Number(data.playerLevel || 1));
        const totalXp = Math.max(0, Number(data.totalXp || 0));
        byUid.set(uid, {
          uid,
          displayName: String(data.displayName || 'Sürücü'),
          plate: String(data.plate || 'VİRAJ 34'),
          carModel: sanitizeCarModel(data.carModel as CarModelId),
          score: 0,
          distanceMeters: 0,
          driftTotal: 0,
          playerLevel,
          totalXp,
          xpEstimated: false,
        });
      }

      // Include players from all-time board who haven't synced exact XP yet
      if (legacySnap) {
        for (const d of legacySnap.docs) {
          const data = d.data();
          const uid = String(data.uid || d.id);
          if (byUid.has(uid)) continue;
          const playerLevel = Math.max(1, Number(data.playerLevel || 1));
          byUid.set(uid, {
            uid,
            displayName: String(data.displayName || 'Sürücü'),
            plate: String(data.plate || 'VİRAJ 34'),
            carModel: sanitizeCarModel(data.carModel as CarModelId),
            score: Number(data.score || 0),
            distanceMeters: Number(data.distanceMeters || 0),
            driftTotal: Number(data.driftTotal || 0),
            playerLevel,
            totalXp: getMinTotalXpForLevel(playerLevel),
            xpEstimated: true,
          });
        }
      }

      for (const local of localEntries) {
        const existing = byUid.get(local.uid);
        if (!existing) {
          byUid.set(local.uid, local);
        } else if (
          existing.xpEstimated &&
          local.totalXp !== undefined &&
          !local.xpEstimated
        ) {
          byUid.set(local.uid, {
            ...existing,
            playerLevel: Math.max(existing.playerLevel, local.playerLevel),
            totalXp: Math.max(existing.totalXp ?? 0, local.totalXp),
            xpEstimated: false,
          });
        }
      }

      const merged = Array.from(byUid.values())
        .sort(compareLevelEntries)
        .slice(0, 25);

      return { entries: merged, dayKey, fromCloud: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
      return {
        entries: [...localEntries].sort(compareLevelEntries).slice(0, 25),
        dayKey,
        fromCloud: false,
      };
    }
  }

  const localEntries =
    period === 'daily' ? localStore.daily[dayKey] || [] : localStore.allTime;

  const colPath =
    period === 'daily'
      ? `daily_boards/${dayKey}/entries`
      : 'leaderboard_alltime';

  try {
    const q = query(
      collection(db, colPath),
      orderBy('score', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    const cloudEntries: LeaderboardEntry[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'Sürücü'),
        plate: String(data.plate || 'VİRAJ 34'),
        carModel: sanitizeCarModel(data.carModel as CarModelId),
        score: Number(data.score || 0),
        distanceMeters: Number(data.distanceMeters || 0),
        driftTotal: Number(data.driftTotal || 0),
        playerLevel: Number(data.playerLevel || 1),
        dayKey: typeof data.dayKey === 'string' ? data.dayKey : undefined,
      };
    });

    // Include local personal best if not already represented by signed-in cloud entry
    const byUid = new Map<string, LeaderboardEntry>();
    for (const entry of cloudEntries) {
      byUid.set(entry.uid, entry);
    }
    for (const local of localEntries) {
      if (!byUid.has(local.uid)) {
        byUid.set(local.uid, local);
      }
    }

    const merged = Array.from(byUid.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 25);

    return { entries: merged, dayKey, fromCloud: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
    return {
      entries: localEntries.slice(0, 25),
      dayKey,
      fromCloud: false,
    };
  }
}
