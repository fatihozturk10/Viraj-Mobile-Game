import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  CAR_COLORS,
  CarColorId,
  CarModelId,
  MissionsSnapshot,
  PlayerLevelInfo,
} from '../types/game';
import {
  getMinTotalXpForLevel,
  LeaderboardEntry,
} from './leaderboardService';

export interface DriverProfileData {
  uid: string;
  displayName: string;
  plate: string;
  activeCarModel: CarModelId;
  activeCarColor: CarColorId;
  favoriteCarModel: CarModelId;
  playerLevel: number;
  totalXp: number;
  bestScore: number;
  totalDistanceMeters: number;
  maxSpeedKmh: number;
  bestNearMissStreak: number;
  totalNearMisses: number;
  totalDriftScore: number;
  totalRuns: number;
  unlockedCars: CarModelId[];
  unlockedAchievementsCount: number;
  careerStars: number;
  isLegacySummary?: boolean;
}

export interface LocalProfileContextInput {
  displayName?: string | null;
  uid?: string | null;
  plate: string;
  activeCarModel: CarModelId;
  activeCarColor: CarColorId;
  playerLevel: PlayerLevelInfo;
  bestScore: number;
  unlockedCars: CarModelId[];
  missions?: MissionsSnapshot;
  careerStars: number;
}

export interface RecordRunProfileInput extends LocalProfileContextInput {
  score: number;
  distanceMeters: number;
  driftTotal: number;
  nearMissCount: number;
  runBestNearMissStreak: number;
  runPeakSpeedKmh: number;
}

interface LocalDriverStatsStore {
  totalDistanceMeters: number;
  maxSpeedKmh: number;
  bestNearMissStreak: number;
  totalNearMisses: number;
  totalDriftScore: number;
  totalRuns: number;
  bestScore: number;
  carDistanceMeters: Partial<Record<CarModelId, number>>;
  carRunsCount: Partial<Record<CarModelId, number>>;
}

const DRIVER_PROFILE_STORAGE_KEY = 'viraj_driver_profile_v1';
const MISSIONS_STORAGE_KEY = 'viraj_missions_achievements_v1';
const lastSyncedProfileSignatureByUid = new Map<string, string>();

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

const VALID_CAR_COLORS = new Set<string>(CAR_COLORS.map((c) => c.id));

function sanitizeDisplayName(raw?: string | null): string {
  const clean = (raw || '').trim().slice(0, 32);
  return clean.length > 0 ? clean : 'Sürücü';
}

function sanitizePlate(raw?: string | null): string {
  const clean = (raw || '').trim().toUpperCase().slice(0, 12);
  return clean.length > 0 ? clean : 'VİRAJ 34';
}

function sanitizeCarModel(model?: string | null): CarModelId {
  if (model && VALID_CAR_MODELS.includes(model as CarModelId)) {
    return model as CarModelId;
  }
  return 'dogan';
}

function sanitizeCarColor(color?: string | null): CarColorId {
  if (color && VALID_CAR_COLORS.has(color)) {
    return color as CarColorId;
  }
  return CAR_COLORS[0].id;
}

function sanitizeUnlockedCars(cars?: readonly string[]): CarModelId[] {
  const unique = new Set<CarModelId>();
  if (Array.isArray(cars)) {
    for (const c of cars) {
      if (VALID_CAR_MODELS.includes(c as CarModelId)) {
        unique.add(c as CarModelId);
      }
    }
  }
  if (unique.size === 0) {
    unique.add('dogan');
  }
  return Array.from(unique).slice(0, 30);
}

function clampInt(val: number, min: number, max: number): number {
  const n = Math.floor(Number.isFinite(val) ? val : min);
  return Math.max(min, Math.min(max, n));
}

function bootstrapFromLegacyMissions(): LocalDriverStatsStore {
  const base: LocalDriverStatsStore = {
    totalDistanceMeters: 0,
    maxSpeedKmh: 0,
    bestNearMissStreak: 0,
    totalNearMisses: 0,
    totalDriftScore: 0,
    totalRuns: 0,
    bestScore: 0,
    carDistanceMeters: {},
    carRunsCount: {},
  };

  try {
    const rawMissions = localStorage.getItem(MISSIONS_STORAGE_KEY);
    if (rawMissions) {
      const parsed = JSON.parse(rawMissions) as {
        achievementProgress?: Record<string, number>;
      };
      const prog = parsed.achievementProgress || {};
      for (const [id, val] of Object.entries(prog)) {
        const n = Number(val) || 0;
        if (id.includes('dist') && !id.includes('nohit') && !id.includes('cockpit')) {
          base.totalDistanceMeters = Math.max(base.totalDistanceMeters, Math.floor(n));
        } else if (id.includes('speed')) {
          base.maxSpeedKmh = Math.max(base.maxSpeedKmh, Math.floor(n));
        } else if (id.includes('nearmiss') || id.includes('makas')) {
          base.totalNearMisses = Math.max(base.totalNearMisses, Math.floor(n));
        } else if (id.includes('drift')) {
          base.totalDriftScore = Math.max(base.totalDriftScore, Math.floor(n));
        }
      }
    }
  } catch {
    // ignore parse errors
  }

  return base;
}

function readLocalStats(): LocalDriverStatsStore {
  try {
    const raw = localStorage.getItem(DRIVER_PROFILE_STORAGE_KEY);
    if (!raw) {
      const seeded = bootstrapFromLegacyMissions();
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<LocalDriverStatsStore>;
    return {
      totalDistanceMeters: Math.max(0, Math.floor(Number(parsed.totalDistanceMeters) || 0)),
      maxSpeedKmh: Math.max(0, Math.floor(Number(parsed.maxSpeedKmh) || 0)),
      bestNearMissStreak: Math.max(0, Math.floor(Number(parsed.bestNearMissStreak) || 0)),
      totalNearMisses: Math.max(0, Math.floor(Number(parsed.totalNearMisses) || 0)),
      totalDriftScore: Math.max(0, Math.floor(Number(parsed.totalDriftScore) || 0)),
      totalRuns: Math.max(0, Math.floor(Number(parsed.totalRuns) || 0)),
      bestScore: Math.max(0, Math.floor(Number(parsed.bestScore) || 0)),
      carDistanceMeters:
        parsed.carDistanceMeters && typeof parsed.carDistanceMeters === 'object'
          ? parsed.carDistanceMeters
          : {},
      carRunsCount:
        parsed.carRunsCount && typeof parsed.carRunsCount === 'object'
          ? parsed.carRunsCount
          : {},
    };
  } catch {
    return bootstrapFromLegacyMissions();
  }
}

function writeLocalStats(store: LocalDriverStatsStore): void {
  try {
    localStorage.setItem(DRIVER_PROFILE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

function resolveFavoriteCar(
  store: LocalDriverStatsStore,
  fallbackCar: CarModelId,
): CarModelId {
  let bestCar: CarModelId | null = null;
  let bestDist = -1;
  let bestRuns = -1;

  for (const model of VALID_CAR_MODELS) {
    const dist = Number(store.carDistanceMeters[model] || 0);
    const runs = Number(store.carRunsCount[model] || 0);
    if (dist <= 0 && runs <= 0) continue;
    if (dist > bestDist || (dist === bestDist && runs > bestRuns)) {
      bestCar = model;
      bestDist = dist;
      bestRuns = runs;
    }
  }

  return bestCar ?? fallbackCar;
}

export function buildLocalDriverProfile(
  ctx: LocalProfileContextInput,
): DriverProfileData {
  const stats = readLocalStats();
  const user = auth.currentUser;
  const uid = ctx.uid ?? user?.uid ?? 'local_driver';
  const displayName = sanitizeDisplayName(
    ctx.displayName ?? user?.displayName ?? (user ? 'Pilot' : 'Yerel Sürücü'),
  );
  const plate = sanitizePlate(ctx.plate);
  const activeCarModel = sanitizeCarModel(ctx.activeCarModel);
  const activeCarColor = sanitizeCarColor(ctx.activeCarColor);
  const favoriteCarModel = resolveFavoriteCar(stats, activeCarModel);
  const unlockedCars = sanitizeUnlockedCars(
    ctx.unlockedCars.includes(activeCarModel)
      ? ctx.unlockedCars
      : [...ctx.unlockedCars, activeCarModel],
  );
  const unlockedAchievementsCount = ctx.missions
    ? ctx.missions.achievements.filter((a) => a.unlocked).length
    : 0;

  return {
    uid,
    displayName,
    plate,
    activeCarModel,
    activeCarColor,
    favoriteCarModel,
    playerLevel: clampInt(ctx.playerLevel.level, 1, 10000),
    totalXp: clampInt(ctx.playerLevel.totalXp, 0, 2_000_000_000),
    bestScore: clampInt(Math.max(stats.bestScore, ctx.bestScore), 0, 50_000_000),
    totalDistanceMeters: clampInt(stats.totalDistanceMeters, 0, 2_000_000_000),
    maxSpeedKmh: clampInt(stats.maxSpeedKmh, 0, 1200),
    bestNearMissStreak: clampInt(stats.bestNearMissStreak, 0, 10000),
    totalNearMisses: clampInt(stats.totalNearMisses, 0, 10_000_000),
    totalDriftScore: clampInt(stats.totalDriftScore, 0, 2_000_000_000),
    totalRuns: clampInt(stats.totalRuns, 0, 1_000_000),
    unlockedCars,
    unlockedAchievementsCount: clampInt(unlockedAchievementsCount, 0, 500),
    careerStars: clampInt(ctx.careerStars, 0, 500),
    isLegacySummary: false,
  };
}

export async function syncDriverProfileToCloud(
  profile: DriverProfileData,
): Promise<{ cloudSaved: boolean }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { cloudSaved: false };
  }

  const sanitized: DriverProfileData = {
    uid: user.uid,
    displayName: sanitizeDisplayName(user.displayName || profile.displayName),
    plate: sanitizePlate(profile.plate),
    activeCarModel: sanitizeCarModel(profile.activeCarModel),
    activeCarColor: sanitizeCarColor(profile.activeCarColor),
    favoriteCarModel: sanitizeCarModel(profile.favoriteCarModel),
    playerLevel: clampInt(profile.playerLevel, 1, 10000),
    totalXp: clampInt(profile.totalXp, 0, 2_000_000_000),
    bestScore: clampInt(profile.bestScore, 0, 50_000_000),
    totalDistanceMeters: clampInt(profile.totalDistanceMeters, 0, 2_000_000_000),
    maxSpeedKmh: clampInt(profile.maxSpeedKmh, 0, 1200),
    bestNearMissStreak: clampInt(profile.bestNearMissStreak, 0, 10000),
    totalNearMisses: clampInt(profile.totalNearMisses, 0, 10_000_000),
    totalDriftScore: clampInt(profile.totalDriftScore, 0, 2_000_000_000),
    totalRuns: clampInt(profile.totalRuns, 0, 1_000_000),
    unlockedCars: sanitizeUnlockedCars(profile.unlockedCars),
    unlockedAchievementsCount: clampInt(profile.unlockedAchievementsCount, 0, 500),
    careerStars: clampInt(profile.careerStars, 0, 500),
  };

  const signature = JSON.stringify([
    sanitized.displayName,
    sanitized.plate,
    sanitized.activeCarModel,
    sanitized.activeCarColor,
    sanitized.favoriteCarModel,
    sanitized.playerLevel,
    sanitized.totalXp,
    sanitized.bestScore,
    sanitized.totalDistanceMeters,
    sanitized.maxSpeedKmh,
    sanitized.bestNearMissStreak,
    sanitized.totalNearMisses,
    sanitized.totalDriftScore,
    sanitized.totalRuns,
    sanitized.unlockedCars,
    sanitized.unlockedAchievementsCount,
    sanitized.careerStars,
  ]);

  if (lastSyncedProfileSignatureByUid.get(user.uid) === signature) {
    return { cloudSaved: true };
  }

  const profilePath = `driver_profiles/${user.uid}`;
  const profileRef = doc(db, 'driver_profiles', user.uid);

  try {
    const existingSnap = await getDoc(profileRef);
    if (!existingSnap.exists()) {
      await setDoc(profileRef, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = existingSnap.data();
      const mergedCars = sanitizeUnlockedCars([
        ...(Array.isArray(prev?.unlockedCars) ? (prev.unlockedCars as string[]) : []),
        ...sanitized.unlockedCars,
      ]);
      await updateDoc(profileRef, {
        displayName: sanitized.displayName,
        plate: sanitized.plate,
        activeCarModel: sanitized.activeCarModel,
        activeCarColor: sanitized.activeCarColor,
        favoriteCarModel: sanitized.favoriteCarModel,
        playerLevel: Math.max(Number(prev?.playerLevel || 1), sanitized.playerLevel),
        totalXp: Math.max(Number(prev?.totalXp || 0), sanitized.totalXp),
        bestScore: Math.max(Number(prev?.bestScore || 0), sanitized.bestScore),
        totalDistanceMeters: Math.max(
          Number(prev?.totalDistanceMeters || 0),
          sanitized.totalDistanceMeters,
        ),
        maxSpeedKmh: Math.max(Number(prev?.maxSpeedKmh || 0), sanitized.maxSpeedKmh),
        bestNearMissStreak: Math.max(
          Number(prev?.bestNearMissStreak || 0),
          sanitized.bestNearMissStreak,
        ),
        totalNearMisses: Math.max(
          Number(prev?.totalNearMisses || 0),
          sanitized.totalNearMisses,
        ),
        totalDriftScore: Math.max(
          Number(prev?.totalDriftScore || 0),
          sanitized.totalDriftScore,
        ),
        totalRuns: Math.max(Number(prev?.totalRuns || 0), sanitized.totalRuns),
        unlockedCars: mergedCars,
        unlockedAchievementsCount: Math.max(
          Number(prev?.unlockedAchievementsCount || 0),
          sanitized.unlockedAchievementsCount,
        ),
        careerStars: Math.max(Number(prev?.careerStars || 0), sanitized.careerStars),
        updatedAt: serverTimestamp(),
      });
    }
    lastSyncedProfileSignatureByUid.set(user.uid, signature);
    return { cloudSaved: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function recordRunToDriverProfile(
  input: RecordRunProfileInput,
): Promise<DriverProfileData> {
  const stats = readLocalStats();
  const safeDist = Math.max(0, Math.floor(input.distanceMeters || 0));
  const safeScore = Math.max(0, Math.floor(input.score || 0));
  const safeDrift = Math.max(0, Math.floor(input.driftTotal || 0));
  const safeNearMisses = Math.max(0, Math.floor(input.nearMissCount || 0));
  const safeStreak = Math.max(0, Math.floor(input.runBestNearMissStreak || 0));
  const safePeakSpeed = Math.max(0, Math.floor(input.runPeakSpeedKmh || 0));
  const activeCar = sanitizeCarModel(input.activeCarModel);

  stats.totalDistanceMeters = clampInt(
    stats.totalDistanceMeters + safeDist,
    0,
    2_000_000_000,
  );
  stats.maxSpeedKmh = clampInt(
    Math.max(stats.maxSpeedKmh, safePeakSpeed),
    0,
    1200,
  );
  stats.bestNearMissStreak = clampInt(
    Math.max(stats.bestNearMissStreak, safeStreak),
    0,
    10000,
  );
  stats.totalNearMisses = clampInt(
    stats.totalNearMisses + safeNearMisses,
    0,
    10_000_000,
  );
  stats.totalDriftScore = clampInt(
    stats.totalDriftScore + safeDrift,
    0,
    2_000_000_000,
  );
  stats.totalRuns = clampInt(stats.totalRuns + 1, 0, 1_000_000);
  stats.bestScore = clampInt(
    Math.max(stats.bestScore, safeScore, input.bestScore),
    0,
    50_000_000,
  );
  stats.carDistanceMeters[activeCar] =
    (stats.carDistanceMeters[activeCar] || 0) + Math.max(1, safeDist);
  stats.carRunsCount[activeCar] = (stats.carRunsCount[activeCar] || 0) + 1;

  writeLocalStats(stats);

  const profile = buildLocalDriverProfile({
    ...input,
    bestScore: stats.bestScore,
  });

  await syncDriverProfileToCloud(profile).catch((err) => {
    console.error('Driver profile cloud sync failed:', err);
  });

  return profile;
}

export function buildFallbackProfileFromLeaderboardEntry(
  entry: LeaderboardEntry,
): DriverProfileData {
  const car = sanitizeCarModel(entry.carModel);
  const level = clampInt(entry.playerLevel, 1, 10000);
  const xp = clampInt(
    entry.totalXp ?? getMinTotalXpForLevel(level),
    0,
    2_000_000_000,
  );
  return {
    uid: entry.uid,
    displayName: sanitizeDisplayName(entry.displayName),
    plate: sanitizePlate(entry.plate),
    activeCarModel: car,
    activeCarColor: CAR_COLORS[0].id,
    favoriteCarModel: car,
    playerLevel: level,
    totalXp: xp,
    bestScore: clampInt(entry.score, 0, 50_000_000),
    totalDistanceMeters: clampInt(entry.distanceMeters, 0, 2_000_000_000),
    maxSpeedKmh: 0,
    bestNearMissStreak: 0,
    totalNearMisses: 0,
    totalDriftScore: clampInt(entry.driftTotal, 0, 2_000_000_000),
    totalRuns: 0,
    unlockedCars: [car],
    unlockedAchievementsCount: 0,
    careerStars: 0,
    isLegacySummary: true,
  };
}

export async function fetchDriverProfileByUid(
  uid: string,
  fallbackEntry?: LeaderboardEntry,
): Promise<{ profile: DriverProfileData | null; fromCloud: boolean }> {
  if (!uid || uid === 'local_driver') {
    return {
      profile: fallbackEntry
        ? buildFallbackProfileFromLeaderboardEntry(fallbackEntry)
        : null,
      fromCloud: false,
    };
  }

  const profilePath = `driver_profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'driver_profiles', uid));
    if (snap.exists()) {
      const data = snap.data();
      const activeCarModel = sanitizeCarModel(data.activeCarModel);
      const profile: DriverProfileData = {
        uid: String(data.uid || snap.id),
        displayName: sanitizeDisplayName(data.displayName),
        plate: sanitizePlate(data.plate),
        activeCarModel,
        activeCarColor: sanitizeCarColor(data.activeCarColor),
        favoriteCarModel: sanitizeCarModel(data.favoriteCarModel || activeCarModel),
        playerLevel: clampInt(Number(data.playerLevel || 1), 1, 10000),
        totalXp: clampInt(Number(data.totalXp || 0), 0, 2_000_000_000),
        bestScore: clampInt(Number(data.bestScore || 0), 0, 50_000_000),
        totalDistanceMeters: clampInt(
          Number(data.totalDistanceMeters || 0),
          0,
          2_000_000_000,
        ),
        maxSpeedKmh: clampInt(Number(data.maxSpeedKmh || 0), 0, 1200),
        bestNearMissStreak: clampInt(Number(data.bestNearMissStreak || 0), 0, 10000),
        totalNearMisses: clampInt(Number(data.totalNearMisses || 0), 0, 10_000_000),
        totalDriftScore: clampInt(Number(data.totalDriftScore || 0), 0, 2_000_000_000),
        totalRuns: clampInt(Number(data.totalRuns || 0), 0, 1_000_000),
        unlockedCars: sanitizeUnlockedCars(
          Array.isArray(data.unlockedCars)
            ? (data.unlockedCars as string[])
            : [activeCarModel],
        ),
        unlockedAchievementsCount: clampInt(
          Number(data.unlockedAchievementsCount || 0),
          0,
          500,
        ),
        careerStars: clampInt(Number(data.careerStars || 0), 0, 500),
        isLegacySummary: false,
      };
      return { profile, fromCloud: true };
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.GET, profilePath);
    }
  }

  return {
    profile: fallbackEntry
      ? buildFallbackProfileFromLeaderboardEntry(fallbackEntry)
      : null,
    fromCloud: false,
  };
}

export function clearDriverProfileSyncCache(): void {
  lastSyncedProfileSignatureByUid.clear();
}
