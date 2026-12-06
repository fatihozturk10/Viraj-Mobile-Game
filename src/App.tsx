import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { CareerMapModal } from './components/CareerMapModal';
import { CrateOpeningCeremony } from './components/CrateOpeningCeremony';
import { DailyWheelModal } from './components/DailyWheelModal';
import { DriverProfileModal } from './components/DriverProfileModal';
import { GameHud } from './components/GameHud';
import {
  HoldThrottleIndicator,
  HoldThrottleIndicatorHandle,
  NitroBurstState,
} from './components/HoldThrottleIndicator';
import { IntroSplashVideo } from './components/IntroSplashVideo';
import { LeaderboardModal } from './components/LeaderboardModal';
import { LevelRoadModal } from './components/LevelRoadModal';
import { LevelUpCelebrationOverlay } from './components/LevelUpCelebrationOverlay';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SettingsModal } from './components/SettingsModal';
import { SpeedLinesOverlay } from './components/SpeedLinesOverlay';
import {
  StoreFulfillmentOutcome,
  StoreModal,
  StoreTabId,
} from './components/StoreModal';
import { auth } from './firebase';
import { AudioSettings, MusicPlayerState } from './game/audioEngine';
import {
  CareerProgressSnapshot,
  CareerRunOutcome,
  MAX_CAREER_STARS,
} from './game/careerLevels';
import { HighwayEngine } from './game/HighwayEngine';
import { HudStatsStore } from './game/hudStore';
import { GAME_MUSIC_TRACK } from './game/synthwavePlayer';
import {
  adManager,
  AdStateSnapshot,
  RewardedAdPlacement,
  WheelSlice,
} from './services/adManager';
import {
  initAndroidRuntime,
  isHapticsEnabled,
  setHapticsEnabled,
  subscribeAndroidLifecycle,
  triggerNativeHaptic,
} from './services/androidBridge';
import {
  loadNotificationSettings,
  NotificationSettings,
  refreshScheduledNotifications,
} from './services/notificationService';
import {
  billingService,
  PaymentMethodId,
  StoreEntitlementState,
} from './services/billingService';
import {
  initGoogleAds,
  isGoogleAdsConfigured,
  isGoogleInterstitialReady,
  preloadGoogleAds,
  syncGoogleAdsSound,
  triggerGoogleInterstitialAd,
  triggerGoogleRewardedAd,
} from './services/googleAdsBridge';
import {
  consumePendingRedirectAuth,
  LeaderboardEntry,
  submitRunToLeaderboard,
} from './services/leaderboardService';
import {
  buildLocalDriverProfile,
  recordRunToDriverProfile,
} from './services/driverProfileService';
import { redeemGlobalPromoCode } from './services/promoCodes';
import {
  CrateTierId,
  getBundleBySku,
  getCrateByTier,
  rollCrateRewards,
  RolledLootItem,
  StoreCheckoutItem,
} from './services/storeCatalog';
import {
  BODY_KITS,
  BodyKitId,
  CAMERA_MODES,
  CameraMode,
  CAR_MODELS,
  CarColorId,
  CarCustomConfig,
  CarModelId,
  CarUpgradeKey,
  CarUpgrades,
  CarWheelConfig,
  computePlayerLevel,
  FloatingCallout,
  GameModeId,
  GamePhase,
  GarageCameraFocus,
  getDefaultCustomForCar,
  getDefaultPowerUpUpgrades,
  getDefaultUnlockedCarColors,
  getDefaultVisualUnlocks,
  getDefaultWheelForCar,
  getDiamondReviveCost,
  HudStats,
  LevelUpEvent,
  LIVERIES,
  LiveryId,
  MissionsSnapshot,
  PlayerLevelInfo,
  PowerUpId,
  PowerUpUpgrades,
  PowerUpUpgradeTrack,
  RunBoosterId,
  RunBoostersState,
  SPOILERS,
  SpoilerId,
  SteeringSettings,
  VisualCategory,
  VisualUnlocks,
  WHEEL_STYLES,
  WheelColorId,
  WheelStyleId,
} from './types/game';

const STEERING_STORAGE_KEY = 'viraj_steering_settings_v1';

function loadSteeringSettings(): SteeringSettings {
  try {
    const raw = localStorage.getItem(STEERING_STORAGE_KEY);
    if (!raw) {
      return {
        mode: 'drag',
        dragSensitivity: 1.0,
        tiltSensitivity: 1.0,
        tiltPunchNitro: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<SteeringSettings>;
    return {
      mode: parsed.mode === 'tilt' ? 'tilt' : 'drag',
      dragSensitivity:
        typeof parsed.dragSensitivity === 'number' &&
        Number.isFinite(parsed.dragSensitivity)
          ? Math.max(0.5, Math.min(1.8, parsed.dragSensitivity))
          : 1.0,
      tiltSensitivity:
        typeof parsed.tiltSensitivity === 'number' &&
        Number.isFinite(parsed.tiltSensitivity)
          ? Math.max(0.6, Math.min(1.8, parsed.tiltSensitivity))
          : 1.0,
      tiltPunchNitro: parsed.tiltPunchNitro !== false,
    };
  } catch {
    return {
      mode: 'drag',
      dragSensitivity: 1.0,
      tiltSensitivity: 1.0,
      tiltPunchNitro: true,
    };
  }
}

const INITIAL_LEVEL_INFO = computePlayerLevel(0);

const INITIAL_STATS: HudStats = {
  speedKmh: 90,
  rpmRatio: 0.35,
  gear: 3,
  distanceMeters: 0,
  score: 0,
  bestScore: 0,
  nearMissCount: 0,
  runBestNearMissStreak: 0,
  runPeakSpeedKmh: 0,
  cleanCurvesCount: 0,
  laneRatio: 0,
  curvature: 0,
  integrity: 100,
  nitro: 55,
  nitroMax: 100,
  nitroPercent: 55,
  nitroActive: false,
  fuel: 100,
  fuelMax: 100,
  fuelPercent: 100,
  combo: 1,
  comboTimerRatio: 0,
  upcomingCurve: 'none',
  drifting: false,
  driftScore: 0,
  driftMultiplier: 1,
  driftProgress: 0,
  driftGraceRatio: 0,
  driftAngleDeg: 0,
  driftTotalRun: 0,
  goldCoins: 0,
  runGold: 0,
  diamonds: 0,
  runDiamonds: 0,
  magnetTimer: 0,
  magnetDuration: 10,
  rampageTimer: 0,
  rampageDuration: 3.5,
  activeScore2x: false,
  activeGold2x: false,
  playerLevel: INITIAL_LEVEL_INFO,
  biomeId: 'alpine',
  biomeLabel: 'Yeşil Vadi',
  previousBestScore: 0,
  bestRecordDistanceMeters: 0,
  rentedCarModel: null,
  roadZone: 'open',
  upcomingEvent: null,
  airborne: false,
  onSlick: false,
  gameMode: 'endless',
  gameOverReason: 'crash',
  inOncomingLane: false,
  timeLeftSec: 45,
  nextCheckpointMeters: 750,
  checkpointsCleared: 0,
  bombMinSpeedKmh: 130,
  bombArmed: false,
  bombFuseRatio: 1,
  weatherKind: 'clear',
  rainIntensity: 0,
  fogIntensity: 0,
  roadWetness: 0,
  resumeCountdown: 0,
  startSequenceStep: 0,
  career: null,
};

const INITIAL_CAREER_PROGRESS: CareerProgressSnapshot = {
  highestUnlockedLevel: 1,
  totalStars: 0,
  maxStars: MAX_CAREER_STARS,
  completedLevelsCount: 0,
  levels: {},
  claimedChests: [],
};

const EMPTY_UPGRADES: CarUpgrades = {
  engine: 0,
  tires: 0,
  nitroTank: 0,
  nitroPower: 0,
  fuelTank: 0,
};
const INITIAL_UPGRADES_MAP: Record<CarModelId, CarUpgrades> = {
  dogan: { ...EMPTY_UPGRADES },
  hatch: { ...EMPTY_UPGRADES },
  gt: { ...EMPTY_UPGRADES },
  rally: { ...EMPTY_UPGRADES },
  pickup: { ...EMPTY_UPGRADES },
  muscle: { ...EMPTY_UPGRADES },
  m3gtr: { ...EMPTY_UPGRADES },
  jdm: { ...EMPTY_UPGRADES },
  porsche: { ...EMPTY_UPGRADES },
  amggt: { ...EMPTY_UPGRADES },
  hyper: { ...EMPTY_UPGRADES },
  laferrari: { ...EMPTY_UPGRADES },
  lambo: { ...EMPTY_UPGRADES },
  mclarenp1: { ...EMPTY_UPGRADES },
  bugatti: { ...EMPTY_UPGRADES },
  jesko: { ...EMPTY_UPGRADES },
  f1: { ...EMPTY_UPGRADES },
  pagani: { ...EMPTY_UPGRADES },
  bolide: { ...EMPTY_UPGRADES },
  solaris: { ...EMPTY_UPGRADES },
  phantom: { ...EMPTY_UPGRADES },
  nemesis: { ...EMPTY_UPGRADES },
};
const INITIAL_WHEELS_MAP: Record<CarModelId, CarWheelConfig> = {
  dogan: getDefaultWheelForCar('dogan'),
  hatch: getDefaultWheelForCar('hatch'),
  gt: getDefaultWheelForCar('gt'),
  rally: getDefaultWheelForCar('rally'),
  pickup: getDefaultWheelForCar('pickup'),
  muscle: getDefaultWheelForCar('muscle'),
  m3gtr: getDefaultWheelForCar('m3gtr'),
  jdm: getDefaultWheelForCar('jdm'),
  porsche: getDefaultWheelForCar('porsche'),
  amggt: getDefaultWheelForCar('amggt'),
  hyper: getDefaultWheelForCar('hyper'),
  laferrari: getDefaultWheelForCar('laferrari'),
  lambo: getDefaultWheelForCar('lambo'),
  mclarenp1: getDefaultWheelForCar('mclarenp1'),
  bugatti: getDefaultWheelForCar('bugatti'),
  jesko: getDefaultWheelForCar('jesko'),
  f1: getDefaultWheelForCar('f1'),
  pagani: getDefaultWheelForCar('pagani'),
  bolide: getDefaultWheelForCar('bolide'),
  solaris: getDefaultWheelForCar('solaris'),
  phantom: getDefaultWheelForCar('phantom'),
  nemesis: getDefaultWheelForCar('nemesis'),
};
const INITIAL_CUSTOM_MAP: Record<CarModelId, CarCustomConfig> = {
  dogan: getDefaultCustomForCar(),
  hatch: getDefaultCustomForCar(),
  gt: getDefaultCustomForCar(),
  rally: getDefaultCustomForCar(),
  pickup: getDefaultCustomForCar(),
  muscle: getDefaultCustomForCar(),
  m3gtr: getDefaultCustomForCar(),
  jdm: getDefaultCustomForCar(),
  porsche: getDefaultCustomForCar(),
  amggt: getDefaultCustomForCar(),
  hyper: getDefaultCustomForCar(),
  laferrari: getDefaultCustomForCar(),
  lambo: getDefaultCustomForCar(),
  mclarenp1: getDefaultCustomForCar(),
  bugatti: getDefaultCustomForCar(),
  jesko: getDefaultCustomForCar(),
  f1: getDefaultCustomForCar(),
  pagani: getDefaultCustomForCar(),
  bolide: getDefaultCustomForCar(),
  solaris: getDefaultCustomForCar(),
  phantom: getDefaultCustomForCar(),
  nemesis: getDefaultCustomForCar(),
};
const INITIAL_MISSIONS: MissionsSnapshot = {
  dailyDateKey: '',
  activeMissions: [],
  achievements: [],
  completedMissionsTotal: 0,
  claimableMissionsCount: 0,
  claimableAchievementsCount: 0,
  totalClaimableCount: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HighwayEngine | null>(null);

  const [showIntro, setShowIntro] = useState(true);
  const [introFading, setIntroFading] = useState(false);
  const [engineReady, setEngineReady] = useState(false);
  const introFadingRef = useRef(false);
  const startEngineInitRef = useRef<(() => void) | null>(null);
  const playbackInitTimerRef = useRef<number | null>(null);

  const handleIntroPlaybackStarted = useCallback(() => {
    if (playbackInitTimerRef.current) return;
    // Brief settle window so frame 1 of the intro video starts cleanly before 3D engine initialization
    playbackInitTimerRef.current = window.setTimeout(() => {
      playbackInitTimerRef.current = null;
      startEngineInitRef.current?.();
    }, 80);
  }, []);

  const handleIntroFadeStart = useCallback(() => {
    introFadingRef.current = true;
    setIntroFading(true);
    if (playbackInitTimerRef.current) {
      window.clearTimeout(playbackInitTimerRef.current);
      playbackInitTimerRef.current = null;
    }
    startEngineInitRef.current?.();
    engineRef.current?.setRenderSuspended(false);
  }, []);

  const handleIntroComplete = useCallback(() => setShowIntro(false), []);
  const [phase, setPhase] = useState<GamePhase>('menu');
  const [engineError, setEngineError] = useState<string | null>(null);
  const [stats, setStats] = useState<HudStats>(INITIAL_STATS);
  const [muted, setMuted] = useState(false);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>({
    muted: false,
    sfxVolume: 0.85,
    musicVolume: 0.85,
  });
  const [hapticsEnabled, setHapticsEnabledState] = useState<boolean>(() =>
    isHapticsEnabled(),
  );
  const [notificationSettings, setNotificationSettings] =
    useState<NotificationSettings>(() => loadNotificationSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [carModel, setCarModel] = useState<CarModelId>('dogan');
  const [carColor, setCarColor] = useState<CarColorId>('pearl');
  const [licensePlate, setLicensePlate] = useState('VİRAJ 34');
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [garageMenuCollapsed, setGarageMenuCollapsed] = useState(false);
  const [garageBrightMode, setGarageBrightMode] = useState(false);
  const [showSteerHint, setShowSteerHint] = useState(true);
  const [callout, setCallout] = useState<FloatingCallout | null>(null);
  const [musicState, setMusicState] = useState<MusicPlayerState>({
    playing: false,
    enabled: true,
    track: GAME_MUSIC_TRACK,
  });
  const [impactFlash, setImpactFlash] = useState(0);
  const [showGameOverModal, setShowGameOverModal] = useState(false);
  const [goldCoins, setGoldCoins] = useState(0);
  const [diamonds, setDiamonds] = useState(0);
  const [runBoosters, setRunBoosters] = useState<RunBoostersState>({
    armed: { score2x: false, gold2x: false },
    active: { score2x: false, gold2x: false },
  });
  const [unlockedCars, setUnlockedCars] = useState<CarModelId[]>(['dogan']);
  const [carUpgrades, setCarUpgrades] =
    useState<Record<CarModelId, CarUpgrades>>(INITIAL_UPGRADES_MAP);
  const [powerUpUpgrades, setPowerUpUpgrades] = useState<PowerUpUpgrades>(
    getDefaultPowerUpUpgrades,
  );
  const [unlockedWheelStyles, setUnlockedWheelStyles] = useState<
    WheelStyleId[]
  >(['twin5']);
  const [carWheels, setCarWheels] =
    useState<Record<CarModelId, CarWheelConfig>>(INITIAL_WHEELS_MAP);
  const [unlockedBodyKits, setUnlockedBodyKits] = useState<BodyKitId[]>([
    'stock',
  ]);
  const [unlockedSpoilers, setUnlockedSpoilers] = useState<SpoilerId[]>([
    'none',
  ]);
  const [unlockedLiveries, setUnlockedLiveries] = useState<LiveryId[]>([
    'solid',
  ]);
  const [carCustom, setCarCustom] =
    useState<Record<CarModelId, CarCustomConfig>>(INITIAL_CUSTOM_MAP);
  const [visualUnlocks, setVisualUnlocks] = useState<VisualUnlocks>(
    getDefaultVisualUnlocks,
  );
  const [playerLevel, setPlayerLevel] =
    useState<PlayerLevelInfo>(INITIAL_LEVEL_INFO);
  const [claimedLevelRewards, setClaimedLevelRewards] = useState<number[]>([]);
  const [unlockedCarColors, setUnlockedCarColors] = useState<CarColorId[]>(
    getDefaultUnlockedCarColors,
  );
  const [levelRoadOpen, setLevelRoadOpen] = useState(false);
  const [levelRoadFocusLevel, setLevelRoadFocusLevel] = useState<number | null>(
    null,
  );
  const [activeLevelUp, setActiveLevelUp] = useState<LevelUpEvent | null>(null);
  const [levelRoadCrateSession, setLevelRoadCrateSession] = useState<{
    title: string;
    subtitle: string;
    rewardSummary: string;
    crateTierId: CrateTierId;
    crateImageUrl?: string;
    crateTitle: string;
    lootItems: RolledLootItem[];
    unlockedCarNames: string[];
  } | null>(null);
  const [missions, setMissions] =
    useState<MissionsSnapshot>(INITIAL_MISSIONS);
  const holdIndicatorRef = useRef<HoldThrottleIndicatorHandle | null>(null);
  const showSteerHintRef = useRef(true);
  const [nitroBurst, setNitroBurst] = useState<NitroBurstState | null>(null);

  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [profileTarget, setProfileTarget] = useState<{
    uid: string | null;
    fallbackEntry?: LeaderboardEntry | null;
  } | null>(null);
  const [profileRevision, setProfileRevision] = useState(0);
  const [dailyWheelOpen, setDailyWheelOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  const [storeInitialTab, setStoreInitialTab] = useState<StoreTabId>('bundles');
  const [storeEntitlements, setStoreEntitlements] =
    useState<StoreEntitlementState>(() => billingService.getSnapshot());
  const [adNotice, setAdNotice] = useState<string | null>(null);
  const [adState, setAdState] = useState<AdStateSnapshot>(() =>
    adManager.getSnapshot(),
  );
  const [revivedThisRun, setRevivedThisRun] = useState(false);
  const [diamondReviveCount, setDiamondReviveCount] = useState(0);
  const diamondReviveCost = getDiamondReviveCost(diamondReviveCount);
  const [runGoldDoubled, setRunGoldDoubled] = useState(false);
  const [gameMode, setGameMode] = useState<GameModeId>('endless');
  const [careerMapOpen, setCareerMapOpen] = useState(false);
  const [careerProgress, setCareerProgress] = useState<CareerProgressSnapshot>(
    INITIAL_CAREER_PROGRESS,
  );
  const [lastCareerOutcome, setLastCareerOutcome] =
    useState<CareerRunOutcome | null>(null);
  const lastCareerOutcomeRef = useRef<CareerRunOutcome | null>(null);
  lastCareerOutcomeRef.current = lastCareerOutcome;

  const hudStoreRef = useRef<HudStatsStore | null>(null);
  if (!hudStoreRef.current) {
    hudStoreRef.current = new HudStatsStore(INITIAL_STATS);
  }
  const hudStore = hudStoreRef.current;

  const statsRef = useRef<HudStats>(INITIAL_STATS);
  const carModelRef = useRef(carModel);
  carModelRef.current = carModel;
  const carColorRef = useRef(carColor);
  carColorRef.current = carColor;
  const unlockedCarsRef = useRef(unlockedCars);
  unlockedCarsRef.current = unlockedCars;
  const missionsRef = useRef(missions);
  missionsRef.current = missions;
  const careerProgressRef = useRef(careerProgress);
  careerProgressRef.current = careerProgress;
  const licensePlateRef = useRef(licensePlate);
  licensePlateRef.current = licensePlate;
  const playerLevelRef = useRef(playerLevel);
  playerLevelRef.current = playerLevel;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const phaseRef = useRef(phase);

  const [steeringSettings, setSteeringSettings] = useState<SteeringSettings>(
    () => loadSteeringSettings(),
  );
  const steeringSettingsRef = useRef(steeringSettings);
  steeringSettingsRef.current = steeringSettings;
  const tiltZeroDegRef = useRef(0);
  const lastRawTiltDegRef = useRef(0);
  const smoothedTiltRef = useRef(0);
  const tiltPitchZeroDegRef = useRef(0);
  const lastRawPitchDegRef = useRef(0);
  const smoothedTiltPitchRef = useRef(0);
  const hasTiltSensorDataRef = useRef(false);
  const pendingTiltSyncRef = useRef(false);
  const prevPhaseForTiltRef = useRef<GamePhase>('menu');
  const touchThrottleActiveRef = useRef(false);
  const playEnteredAtRef = useRef(0);
  const lastNitroPunchAtRef = useRef(0);
  const motionBaselineRef = useRef(0);
  const motionGravityRef = useRef<{
    init: boolean;
    x: number;
    y: number;
    z: number;
  }>({ init: false, x: 0, y: 0, z: 0 });

  const pendingExtraSpinCbRef = useRef<(() => void) | null>(null);
  const adRequestBusyRef = useRef(false);
  const adNoticeTimeoutRef = useRef<number | null>(null);

  const activePointerIdRef = useRef<number | null>(null);
  const lastPointerXRef = useRef(0);
  const lastPointerYRef = useRef(0);
  const startPointerYRef = useRef(0);
  const garagePointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map(),
  );
  const garagePinchDistRef = useRef<number | null>(null);
  const hintTimeoutRef = useRef<number | null>(null);
  const calloutTimeoutRef = useRef<number | null>(null);
  const impactTimeoutRef = useRef<number | null>(null);
  const gameOverDelayRef = useRef<number | null>(null);
  const nitroBurstTimeoutRef = useRef<number | null>(null);
  const nitroBurstIdRef = useRef(1);
  const lastTapRef = useRef({ time: 0, x: 0, y: 0, moved: false });

  const pendingPostRunLevelUpRef = useRef<LevelUpEvent | null>(null);
  const inDriveLevelUpTimerRef = useRef<number | null>(null);

  const modalsOpenRef = useRef({
    profileOpen: false,
    leaderboardOpen: false,
    dailyWheelOpen: false,
    storeOpen: false,
    settingsOpen: false,
    careerMapOpen: false,
    levelRoadOpen: false,
    hasLevelUpModal: false,
    hasLevelRoadCrate: false,
  });
  modalsOpenRef.current = {
    profileOpen: Boolean(profileTarget),
    leaderboardOpen,
    dailyWheelOpen,
    storeOpen,
    settingsOpen,
    careerMapOpen,
    levelRoadOpen,
    hasLevelUpModal: Boolean(activeLevelUp && phase !== 'playing'),
    hasLevelRoadCrate: Boolean(levelRoadCrateSession),
  };

  const showAdNotice = useCallback((message: string) => {
    setAdNotice(message);
    if (adNoticeTimeoutRef.current) {
      window.clearTimeout(adNoticeTimeoutRef.current);
    }
    adNoticeTimeoutRef.current = window.setTimeout(() => {
      setAdNotice(null);
      adNoticeTimeoutRef.current = null;
    }, 3200);
  }, []);

  const triggerNitroBurst = useCallback((x: number, y: number) => {
    triggerNativeHaptic('medium');
    setNitroBurst({ id: nitroBurstIdRef.current++, x, y });
    if (nitroBurstTimeoutRef.current) {
      window.clearTimeout(nitroBurstTimeoutRef.current);
    }
    nitroBurstTimeoutRef.current = window.setTimeout(() => {
      setNitroBurst(null);
      nitroBurstTimeoutRef.current = null;
    }, 880);
  }, []);

  const keysRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
  });

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    // Hide native splash screen immediately so the intro video starts right away while the app loads in the background
    void initAndroidRuntime();
    void consumePendingRedirectAuth();

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user && user.emailVerified) {
        void billingService
          .restorePurchasesFromCloud()
          .then((res) => {
            setStoreEntitlements(res.snapshot);
            if (res.restoredAdFree && !adManager.isAdFree()) {
              setAdState(adManager.purchaseAdFree());
              preloadGoogleAds({ includeInterstitial: false, includeRewarded: true });
            }
          })
          .catch(() => {
            // keep local entitlements if offline
          });
      }
    });

    let engine: HighwayEngine | null = null;
    let unsubAndroid: (() => void) | null = null;
    let engineInitialized = false;
    let unmounted = false;

    const initEngineNow = () => {
      if (engineInitialized || unmounted) return;
      engineInitialized = true;

      let createdEngine: HighwayEngine;
      try {
        createdEngine = new HighwayEngine(
          mountEl,
          {
            onHudUpdate: (nextStats) => {
              statsRef.current = nextStats;
              hudStore.publish(nextStats);
              if (phaseRef.current !== 'playing') {
                setStats(nextStats);
              }
            },
            onPhaseChange: (nextPhase) => {
              phaseRef.current = nextPhase;
              setPhase(nextPhase);
              if (nextPhase !== 'playing') {
                setStats(statsRef.current);
              }
              if (nextPhase === 'garage') {
                setGarageMenuCollapsed(false);
              }
              if (nextPhase !== 'playing') {
                holdIndicatorRef.current?.setHold(null);
                setNitroBurst(null);
              }
              if (nextPhase === 'menu' || nextPhase === 'playing') {
                setCarModel(createdEngine.getActiveCarModel());
              }
              setRunBoosters(createdEngine.getRunBoostersState());
              if (gameOverDelayRef.current) {
                window.clearTimeout(gameOverDelayRef.current);
                gameOverDelayRef.current = null;
              }
              if (nextPhase === 'gameover') {
                setAdState(adManager.recordRunCompleted());
                preloadGoogleAds({
                  includeInterstitial: !adManager.isAdFree(),
                  includeRewarded: true,
                });
                const latestStats = statsRef.current;
                void submitRunToLeaderboard({
                  plate: licensePlateRef.current,
                  carModel: carModelRef.current,
                  score: latestStats.score,
                  distanceMeters: latestStats.distanceMeters,
                  driftTotal: latestStats.driftTotalRun,
                  playerLevel: latestStats.playerLevel.level,
                  totalXp: latestStats.playerLevel.totalXp,
                }).catch((err) => {
                  console.error('Leaderboard submit failed:', err);
                });
                void recordRunToDriverProfile({
                  plate: licensePlateRef.current,
                  activeCarModel: carModelRef.current,
                  activeCarColor: carColorRef.current,
                  playerLevel: latestStats.playerLevel,
                  bestScore: latestStats.bestScore,
                  unlockedCars: unlockedCarsRef.current,
                  missions: missionsRef.current,
                  careerStars: careerProgressRef.current.totalStars,
                  score: latestStats.score,
                  distanceMeters: latestStats.distanceMeters,
                  driftTotal: latestStats.driftTotalRun,
                  nearMissCount: latestStats.nearMissCount,
                  runBestNearMissStreak: latestStats.runBestNearMissStreak,
                  runPeakSpeedKmh: latestStats.runPeakSpeedKmh,
                })
                  .then(() => setProfileRevision((r) => r + 1))
                  .catch((err) => {
                    console.error('Driver profile record failed:', err);
                  });

                setShowGameOverModal(false);
                const modalDelayMs =
                  latestStats.gameOverReason === 'career_win' ? 480 : 1050;
                gameOverDelayRef.current = window.setTimeout(() => {
                  setShowGameOverModal(true);
                  gameOverDelayRef.current = null;
                  if (pendingPostRunLevelUpRef.current) {
                    const pending = pendingPostRunLevelUpRef.current;
                    pendingPostRunLevelUpRef.current = null;
                    if (inDriveLevelUpTimerRef.current) {
                      window.clearTimeout(inDriveLevelUpTimerRef.current);
                      inDriveLevelUpTimerRef.current = null;
                    }
                    setActiveLevelUp(pending);
                  }
                }, modalDelayMs);
              } else {
                setShowGameOverModal(false);
                if (nextPhase === 'menu' && pendingPostRunLevelUpRef.current) {
                  const pending = pendingPostRunLevelUpRef.current;
                  pendingPostRunLevelUpRef.current = null;
                  if (inDriveLevelUpTimerRef.current) {
                    window.clearTimeout(inDriveLevelUpTimerRef.current);
                    inDriveLevelUpTimerRef.current = null;
                  }
                  setActiveLevelUp(pending);
                }
              }
            },
            onCallout: (nextCallout) => {
              setCallout(nextCallout);
              if (calloutTimeoutRef.current) {
                window.clearTimeout(calloutTimeoutRef.current);
              }
              calloutTimeoutRef.current = window.setTimeout(() => {
                setCallout(null);
              }, 1350);
            },
            onMusicChange: (nextMusic) => setMusicState(nextMusic),
            onImpact: (strength) => {
              triggerNativeHaptic(strength > 0.65 ? 'crash' : 'heavy');
              setImpactFlash(strength);
              if (impactTimeoutRef.current) {
                window.clearTimeout(impactTimeoutRef.current);
              }
              impactTimeoutRef.current = window.setTimeout(() => {
                setImpactFlash(0);
              }, 280);
            },
            onProgressionChange: (
              nextGold,
              nextUnlocked,
              _equipped,
              nextUpgrades,
              nextLevel,
              nextUnlockedWheels,
              nextCarWheels,
              nextUnlockedKits,
              nextUnlockedSpoilers,
              nextUnlockedLiveries,
              nextCarCustom,
              nextVisualUnlocks,
              nextPowerUpUpgrades,
              nextClaimedLevelRewards,
              nextUnlockedCarColors,
              nextDiamonds,
            ) => {
              setGoldCoins(nextGold);
              setDiamonds(nextDiamonds);
              setUnlockedCars(nextUnlocked);
              setCarUpgrades(nextUpgrades);
              setPlayerLevel(nextLevel);
              setUnlockedWheelStyles(nextUnlockedWheels);
              setCarWheels(nextCarWheels);
              setUnlockedBodyKits(nextUnlockedKits);
              setUnlockedSpoilers(nextUnlockedSpoilers);
              setUnlockedLiveries(nextUnlockedLiveries);
              setCarCustom(nextCarCustom);
              setVisualUnlocks(nextVisualUnlocks);
              setPowerUpUpgrades(nextPowerUpUpgrades);
              setClaimedLevelRewards(nextClaimedLevelRewards);
              setUnlockedCarColors(nextUnlockedCarColors);
            },
            onLevelUp: (event) => {
              triggerNativeHaptic('reward');
              if (phaseRef.current === 'playing') {
                if (pendingPostRunLevelUpRef.current) {
                  pendingPostRunLevelUpRef.current = {
                    fromLevel: pendingPostRunLevelUpRef.current.fromLevel,
                    toLevel: event.toLevel,
                    rankTitle: event.rankTitle,
                    totalXp: event.totalXp,
                  };
                } else {
                  pendingPostRunLevelUpRef.current = event;
                }
                setActiveLevelUp(event);
                if (inDriveLevelUpTimerRef.current) {
                  window.clearTimeout(inDriveLevelUpTimerRef.current);
                }
                inDriveLevelUpTimerRef.current = window.setTimeout(() => {
                  setActiveLevelUp((prev) =>
                    prev &&
                    prev.toLevel === event.toLevel &&
                    prev.totalXp === event.totalXp
                      ? null
                      : prev,
                  );
                  inDriveLevelUpTimerRef.current = null;
                }, 3600);
              } else {
                if (inDriveLevelUpTimerRef.current) {
                  window.clearTimeout(inDriveLevelUpTimerRef.current);
                  inDriveLevelUpTimerRef.current = null;
                }
                setActiveLevelUp(event);
              }
            },
            onMissionsChange: (nextSnapshot) => {
              setMissions(nextSnapshot);
            },
            onCareerProgressChange: (nextCareer) => {
              setCareerProgress(nextCareer);
            },
            onCareerRunComplete: (outcome) => {
              setLastCareerOutcome(outcome);
              if (outcome.won) {
                triggerNativeHaptic('reward');
              }
            },
            onCameraModeChange: (nextMode) => {
              setCameraMode(nextMode);
            },
          },
          !introFadingRef.current,
        );
      } catch (err) {
        console.error('HighwayEngine init failed:', err);
        setEngineError(
          err instanceof Error
            ? err.message
            : '3D grafik motoru başlatılamadı (WebGL).',
        );
        setEngineReady(true);
        return;
      }

      engine = createdEngine;
      setEngineError(null);
      engineRef.current = createdEngine;
      const prog = createdEngine.getProgressionState();
      setGoldCoins(prog.goldCoins);
      setDiamonds(prog.diamonds);
      setUnlockedCars(prog.unlockedCars);
      setCarModel(prog.equippedCar);
      setCarUpgrades(prog.carUpgrades);
      setPowerUpUpgrades(prog.powerUpUpgrades);
      setUnlockedWheelStyles(prog.unlockedWheelStyles);
      setCarWheels(prog.carWheels);
      setUnlockedBodyKits(prog.unlockedBodyKits);
      setUnlockedSpoilers(prog.unlockedSpoilers);
      setUnlockedLiveries(prog.unlockedLiveries);
      setCarCustom(prog.carCustom);
      setVisualUnlocks(prog.visualUnlocks);
      setPlayerLevel(prog.playerLevel);
      setClaimedLevelRewards(prog.claimedLevelRewards);
      setUnlockedCarColors(prog.unlockedCarColors);
      setLicensePlate(createdEngine.getLicensePlate());
      setGameMode(createdEngine.getGameMode());
      setMissions(createdEngine.getMissionsSnapshot());
      setCareerProgress(createdEngine.getCareerSnapshot());
      setRunBoosters(createdEngine.getRunBoostersState());
      const initAudio = createdEngine.audio.getAudioSettings();
      setMuted(initAudio.muted);
      setAudioSettings(initAudio);
      syncGoogleAdsSound(!initAudio.muted);
      void initGoogleAds(!initAudio.muted, {
        preloadInterstitial: !adManager.isAdFree(),
      });
      void refreshScheduledNotifications();

      unsubAndroid = subscribeAndroidLifecycle({
        onBackButton: () => {
          const m = modalsOpenRef.current;
          if (m.hasLevelRoadCrate) {
            setLevelRoadCrateSession(null);
            return true;
          }
          if (m.hasLevelUpModal) {
            setActiveLevelUp(null);
            return true;
          }
          if (m.levelRoadOpen) {
            setLevelRoadOpen(false);
            setLevelRoadFocusLevel(null);
            return true;
          }
          if (m.settingsOpen) {
            setSettingsOpen(false);
            return true;
          }
          if (m.storeOpen) {
            setStoreOpen(false);
            return true;
          }
          if (adRequestBusyRef.current) {
            return true;
          }
          if (m.careerMapOpen) {
            setCareerMapOpen(false);
            return true;
          }
          if (m.dailyWheelOpen) {
            setDailyWheelOpen(false);
            return true;
          }
          if (m.profileOpen) {
            setProfileTarget(null);
            return true;
          }
          if (m.leaderboardOpen) {
            setLeaderboardOpen(false);
            return true;
          }
          const curPhase = phaseRef.current;
          if (curPhase === 'playing') {
            createdEngine.togglePause();
            return true;
          }
          if (
            curPhase === 'paused' ||
            curPhase === 'garage' ||
            curPhase === 'gameover'
          ) {
            createdEngine.returnToMenu();
            return true;
          }
          return false;
        },
        onBackground: () => {
          createdEngine.audio.setMuted(true, false);
          void refreshScheduledNotifications();
          if (phaseRef.current === 'playing') {
            createdEngine.togglePause();
          }
        },
        onForeground: () => {
          if (!adRequestBusyRef.current) {
            createdEngine.audio.setMuted(mutedRef.current, false);
          }
          setMissions(createdEngine.getMissionsSnapshot());
        },
      });

      if (introFadingRef.current) {
        createdEngine.setRenderSuspended(false);
      }
      setEngineReady(true);
    };

    startEngineInitRef.current = initEngineNow;
    // Safety fallback: start background loading even if video playback callback is delayed
    const fallbackInitTimer = window.setTimeout(initEngineNow, 380);

    return () => {
      unmounted = true;
      window.clearTimeout(fallbackInitTimer);
      if (playbackInitTimerRef.current) {
        window.clearTimeout(playbackInitTimerRef.current);
        playbackInitTimerRef.current = null;
      }
      startEngineInitRef.current = null;
      if (hintTimeoutRef.current) window.clearTimeout(hintTimeoutRef.current);
      if (calloutTimeoutRef.current)
        window.clearTimeout(calloutTimeoutRef.current);
      if (impactTimeoutRef.current)
        window.clearTimeout(impactTimeoutRef.current);
      if (gameOverDelayRef.current)
        window.clearTimeout(gameOverDelayRef.current);
      if (nitroBurstTimeoutRef.current)
        window.clearTimeout(nitroBurstTimeoutRef.current);
      if (inDriveLevelUpTimerRef.current)
        window.clearTimeout(inDriveLevelUpTimerRef.current);
      if (adNoticeTimeoutRef.current)
        window.clearTimeout(adNoticeTimeoutRef.current);
      unsubAndroid?.();
      unsubAuth();
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Suspend the 120 FPS 3D WebGL loop whenever a 100% opaque full-screen overlay (intro video or Career Map)
  // completely covers the canvas so the mobile GPU is dedicated to smooth video playback / 120 Hz scrolling.
  useEffect(() => {
    const shouldSuspend = (showIntro && !introFading) || careerMapOpen;
    engineRef.current?.setRenderSuspended(shouldSuspend);
  }, [showIntro, introFading, careerMapOpen]);

  useEffect(() => {
    const syncKeys = () => {
      engineRef.current?.setKeyboardState(
        keysRef.current.left,
        keysRef.current.right,
        keysRef.current.up,
        keysRef.current.down,
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') {
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keysRef.current.left = true;
        setShowSteerHint(false);
        syncKeys();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keysRef.current.right = true;
        setShowSteerHint(false);
        syncKeys();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        keysRef.current.up = true;
        syncKeys();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        keysRef.current.down = true;
        syncKeys();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        engineRef.current?.setNitroActive(true);
      } else if (e.code === 'KeyC' && phase === 'playing') {
        setCameraMode((prev) => {
          const idx = CAMERA_MODES.findIndex((m) => m.id === prev);
          const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length].id;
          engineRef.current?.setCameraMode(next);
          return next;
        });
      } else if (
        (e.code === 'Digit1' ||
          e.code === 'Digit2' ||
          e.code === 'Digit3' ||
          e.code === 'Digit4') &&
        phase === 'playing'
      ) {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        const next = CAMERA_MODES[idx]?.id;
        if (next) {
          setCameraMode(next);
          engineRef.current?.setCameraMode(next);
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (levelRoadCrateSession) {
          setLevelRoadCrateSession(null);
        } else if (activeLevelUp && phase !== 'playing') {
          setActiveLevelUp(null);
        } else if (levelRoadOpen) {
          setLevelRoadOpen(false);
          setLevelRoadFocusLevel(null);
        } else if (profileTarget) {
          setProfileTarget(null);
        } else if (leaderboardOpen) {
          setLeaderboardOpen(false);
        } else if (careerMapOpen) {
          setCareerMapOpen(false);
        } else if (phase === 'garage') {
          engineRef.current?.returnToMenu();
        } else {
          engineRef.current?.togglePause();
        }
      } else if (e.code === 'Space') {
        if (
          profileTarget ||
          leaderboardOpen ||
          dailyWheelOpen ||
          storeOpen ||
          careerMapOpen ||
          levelRoadOpen ||
          levelRoadCrateSession ||
          (activeLevelUp && phase !== 'playing')
        ) {
          return;
        }
        e.preventDefault();
        if (phase === 'gameover') {
          if (adRequestBusyRef.current) return;
          const outcome = lastCareerOutcomeRef.current;
          const proceed = () => {
            setRevivedThisRun(false);
            setDiamondReviveCount(0);
            setRunGoldDoubled(false);
            setLastCareerOutcome(null);
            if (outcome) {
              const targetLevel =
                outcome.won && outcome.levelId < 100
                  ? outcome.levelId + 1
                  : outcome.levelId;
              engineRef.current?.startCareerLevel(targetLevel);
            } else {
              engineRef.current?.exitCareerMode();
              engineRef.current?.startGame();
            }
          };
          if (adManager.shouldShowInterstitial() && isGoogleAdsConfigured()) {
            const actionLabel = outcome ? 'Kariyer Bölümü' : 'Yeni Sürüş';
            adRequestBusyRef.current = true;
            void triggerGoogleInterstitialAd(
              actionLabel,
              () => engineRef.current?.audio.setMuted(true, false),
              () => engineRef.current?.audio.setMuted(mutedRef.current, false),
            ).then((res) => {
              adRequestBusyRef.current = false;
              if (res.outcome === 'shown') {
                setAdState(adManager.markInterstitialShown());
              }
              proceed();
            });
            return;
          }
          proceed();
        } else if (phase === 'menu' || phase === 'garage') {
          setRevivedThisRun(false);
          setDiamondReviveCount(0);
          setRunGoldDoubled(false);
          setLastCareerOutcome(null);
          engineRef.current?.exitCareerMode();
          engineRef.current?.startGame();
        } else if (phase === 'playing') {
          engineRef.current?.setNitroActive(true);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keysRef.current.left = false;
        syncKeys();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keysRef.current.right = false;
        syncKeys();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        keysRef.current.up = false;
        syncKeys();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        keysRef.current.down = false;
        syncKeys();
      } else if (
        e.code === 'Space' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight'
      ) {
        engineRef.current?.setNitroActive(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    phase,
    profileTarget,
    leaderboardOpen,
    dailyWheelOpen,
    storeOpen,
    careerMapOpen,
    levelRoadOpen,
    levelRoadCrateSession,
    activeLevelUp,
  ]);

  const handleChangeSteeringSettings = useCallback((next: SteeringSettings) => {
    setSteeringSettings(next);
    try {
      localStorage.setItem(STEERING_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
    if (next.mode !== 'tilt') {
      smoothedTiltRef.current = 0;
      smoothedTiltPitchRef.current = 0;
      hasTiltSensorDataRef.current = false;
      pendingTiltSyncRef.current = false;
      touchThrottleActiveRef.current = false;
      engineRef.current?.setTiltSteerInput(0);
      engineRef.current?.setThrottleInput(0);
    }
  }, []);

  const syncTiltBaseline = useCallback(() => {
    if (hasTiltSensorDataRef.current) {
      tiltZeroDegRef.current = lastRawTiltDegRef.current;
      tiltPitchZeroDegRef.current = lastRawPitchDegRef.current;
    }
    pendingTiltSyncRef.current = true;
    smoothedTiltRef.current = 0;
    smoothedTiltPitchRef.current = 0;
    motionGravityRef.current = { init: false, x: 0, y: 0, z: 0 };
    motionBaselineRef.current = 0;
    engineRef.current?.setTiltSteerInput(0);
    if (!touchThrottleActiveRef.current) {
      engineRef.current?.setThrottleInput(0);
    }
  }, []);

  const requestTiltSensorsAndSync = useCallback(() => {
    if (steeringSettingsRef.current.mode !== 'tilt') return;
    if (typeof window !== 'undefined') {
      const orientationCtor = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof orientationCtor?.requestPermission === 'function') {
        void orientationCtor.requestPermission().catch(() => {});
      }
      const motionCtor = window.DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof motionCtor?.requestPermission === 'function') {
        void motionCtor.requestPermission().catch(() => {});
      }
    }
    syncTiltBaseline();
  }, [syncTiltBaseline]);

  const handleCalibrateTilt = useCallback(() => {
    tiltZeroDegRef.current = lastRawTiltDegRef.current;
    tiltPitchZeroDegRef.current = lastRawPitchDegRef.current;
    pendingTiltSyncRef.current = !hasTiltSensorDataRef.current;
    smoothedTiltRef.current = 0;
    smoothedTiltPitchRef.current = 0;
    motionGravityRef.current = { init: false, x: 0, y: 0, z: 0 };
    motionBaselineRef.current = 0;
  }, []);

  // Auto-sync gyroscope (roll + pitch + motion baseline) whenever a new run starts
  useEffect(() => {
    const prevPhase = prevPhaseForTiltRef.current;
    prevPhaseForTiltRef.current = phase;

    if (phase === 'playing') {
      playEnteredAtRef.current = performance.now();
      motionBaselineRef.current = 0;
    }
    if (steeringSettings.mode !== 'tilt') return;
    if (phase === 'playing') {
      if (prevPhase !== 'paused') {
        syncTiltBaseline();
      }
    } else {
      smoothedTiltRef.current = 0;
      smoothedTiltPitchRef.current = 0;
      touchThrottleActiveRef.current = false;
      engineRef.current?.setTiltSteerInput(0);
      engineRef.current?.setThrottleInput(0);
    }
  }, [phase, steeringSettings.mode, syncTiltBaseline]);

  // Device orientation (Tilt / Gyroscope) steering & pitch gas/brake listener
  useEffect(() => {
    if (steeringSettings.mode !== 'tilt') {
      engineRef.current?.setTiltSteerInput(0);
      engineRef.current?.setThrottleInput(0);
      return;
    }

    const onOrientation = (ev: DeviceOrientationEvent) => {
      if (ev.gamma == null && ev.beta == null) return;
      const screenAngle =
        typeof window.screen?.orientation?.angle === 'number'
          ? window.screen.orientation.angle
          : typeof (window as unknown as { orientation?: number }).orientation ===
              'number'
            ? ((window as unknown as { orientation: number }).orientation ?? 0)
            : 0;

      // Read lateral roll & forward/backward pitch accurately across all 4 screen orientations
      // Positive pitch delta = tilting top of phone forward (away from player) => accelerate
      // Negative pitch delta = tilting top of phone backward (toward player) => brake/slow down
      let rawDeg = 0;
      let rawPitchDeg = 0;
      let isLandscape = false;
      if (screenAngle === 90) {
        rawDeg = ev.beta ?? 0;
        rawPitchDeg = ev.gamma ?? 0;
        isLandscape = true;
      } else if (screenAngle === -90 || screenAngle === 270) {
        rawDeg = -(ev.beta ?? 0);
        rawPitchDeg = -(ev.gamma ?? 0);
        isLandscape = true;
      } else if (screenAngle === 180) {
        rawDeg = -(ev.gamma ?? 0);
        rawPitchDeg = ev.beta ?? 0;
      } else {
        rawDeg = ev.gamma ?? 0;
        rawPitchDeg = -(ev.beta ?? 0);
      }

      if (!hasTiltSensorDataRef.current || pendingTiltSyncRef.current) {
        hasTiltSensorDataRef.current = true;
        tiltZeroDegRef.current = rawDeg;
        tiltPitchZeroDegRef.current = rawPitchDeg;
        if (phaseRef.current === 'playing') {
          pendingTiltSyncRef.current = false;
        }
      }
      lastRawTiltDegRef.current = rawDeg;
      lastRawPitchDegRef.current = rawPitchDeg;

      if (phaseRef.current !== 'playing') {
        smoothedTiltRef.current = 0;
        smoothedTiltPitchRef.current = 0;
        engineRef.current?.setTiltSteerInput(0);
        engineRef.current?.setThrottleInput(0);
        return;
      }

      const sens = steeringSettingsRef.current.tiltSensitivity;

      // Lateral steering
      const deltaDeg = rawDeg - tiltZeroDegRef.current;
      const deadzone = 2.8;
      let normalized = 0;
      if (Math.abs(deltaDeg) > deadzone) {
        const effectiveDeg =
          Math.sign(deltaDeg) * (Math.abs(deltaDeg) - deadzone);
        normalized = Math.max(-1, Math.min(1, (effectiveDeg / 22) * sens));
        // Gentle non-linear curve for fine center control + crisp sharp turns
        normalized =
          Math.sign(normalized) * Math.pow(Math.abs(normalized), 1.18);
      }

      smoothedTiltRef.current =
        smoothedTiltRef.current * 0.7 + normalized * 0.3;
      engineRef.current?.setTiltSteerInput(smoothedTiltRef.current);

      // Forward/backward pitch throttle (gas / brake)
      const rawPitchDiff = rawPitchDeg - tiltPitchZeroDegRef.current;
      const deltaPitch = isLandscape
        ? ((((rawPitchDiff + 90) % 180) + 180) % 180) - 90
        : ((((rawPitchDiff + 180) % 360) + 360) % 360) - 180;
      const pitchDeadzone = 5.0;
      let normalizedPitch = 0;
      if (Math.abs(deltaPitch) > pitchDeadzone) {
        const effectivePitch =
          Math.sign(deltaPitch) * (Math.abs(deltaPitch) - pitchDeadzone);
        const pitchSens = Math.max(0.75, Math.min(1.35, sens));
        normalizedPitch = Math.max(
          -1,
          Math.min(1, (effectivePitch / 18) * pitchSens),
        );
        normalizedPitch =
          Math.sign(normalizedPitch) *
          Math.pow(Math.abs(normalizedPitch), 1.15);
      }

      smoothedTiltPitchRef.current =
        smoothedTiltPitchRef.current * 0.72 + normalizedPitch * 0.28;
      if (!touchThrottleActiveRef.current) {
        engineRef.current?.setThrottleInput(smoothedTiltPitchRef.current);
      }

      if (
        (Math.abs(normalized) > 0.14 || Math.abs(normalizedPitch) > 0.18) &&
        showSteerHintRef.current
      ) {
        showSteerHintRef.current = false;
        setShowSteerHint(false);
      }
    };

    window.addEventListener('deviceorientation', onOrientation);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      smoothedTiltRef.current = 0;
      smoothedTiltPitchRef.current = 0;
      engineRef.current?.setTiltSteerInput(0);
      if (!touchThrottleActiveRef.current) {
        engineRef.current?.setThrottleInput(0);
      }
    };
  }, [steeringSettings.mode]);

  // Device motion (Quick forward thrust / punch gesture) Nitro trigger in gyroscope mode
  useEffect(() => {
    if (
      steeringSettings.mode !== 'tilt' ||
      !steeringSettings.tiltPunchNitro ||
      typeof window === 'undefined' ||
      !('DeviceMotionEvent' in window)
    ) {
      return;
    }

    motionGravityRef.current = { init: false, x: 0, y: 0, z: 0 };
    motionBaselineRef.current = 0;

    const onMotion = (ev: DeviceMotionEvent) => {
      if (phaseRef.current !== 'playing') return;

      const acc = ev.acceleration;
      let ax = 0;
      let ay = 0;
      let az = 0;
      if (acc && (acc.x != null || acc.y != null || acc.z != null)) {
        ax = acc.x ?? 0;
        ay = acc.y ?? 0;
        az = acc.z ?? 0;
      } else {
        const ag = ev.accelerationIncludingGravity;
        if (!ag || (ag.x == null && ag.y == null && ag.z == null)) return;
        const gx = ag.x ?? 0;
        const gy = ag.y ?? 0;
        const gz = ag.z ?? 0;
        const gRef = motionGravityRef.current;
        if (!gRef.init) {
          gRef.init = true;
          gRef.x = gx;
          gRef.y = gy;
          gRef.z = gz;
          return;
        }
        gRef.x = gRef.x * 0.84 + gx * 0.16;
        gRef.y = gRef.y * 0.84 + gy * 0.16;
        gRef.z = gRef.z * 0.84 + gz * 0.16;
        ax = gx - gRef.x;
        ay = gy - gRef.y;
        az = gz - gRef.z;
      }

      const screenAngle =
        typeof window.screen?.orientation?.angle === 'number'
          ? window.screen.orientation.angle
          : typeof (window as unknown as { orientation?: number }).orientation ===
              'number'
            ? ((window as unknown as { orientation: number }).orientation ?? 0)
            : 0;
      const isLandscape =
        screenAngle === 90 || screenAngle === -90 || screenAngle === 270;

      // Forward punch projects predominantly into screen-normal Z and vertical screen axis,
      // while lateral lane-change motion projects along the horizontal screen axis.
      const zAbs = Math.abs(az);
      const lateralAbs = isLandscape ? Math.abs(ay) : Math.abs(ax);
      const upAxisAbs = isLandscape ? Math.abs(ax) : Math.abs(ay);
      const forwardMag = Math.hypot(zAbs, upAxisAbs * 0.7);

      const prevBaseline = motionBaselineRef.current;
      motionBaselineRef.current = prevBaseline * 0.88 + forwardMag * 0.12;

      const now = performance.now();
      if (now - playEnteredAtRef.current < 450) return;
      if (now - lastNitroPunchAtRef.current < 1200) return;

      const impulseOverBaseline = forwardMag - prevBaseline;
      if (
        zAbs >= 4.2 &&
        forwardMag >= 7.2 &&
        impulseOverBaseline >= 4.6 &&
        forwardMag > lateralAbs * 1.45
      ) {
        lastNitroPunchAtRef.current = now;
        engineRef.current?.audio.init();
        const activated = engineRef.current?.toggleNitro();
        if (activated) {
          triggerNitroBurst(
            window.innerWidth * 0.5,
            window.innerHeight * 0.62,
          );
          if (showSteerHintRef.current) {
            showSteerHintRef.current = false;
            setShowSteerHint(false);
          }
        }
      }
    };

    window.addEventListener('devicemotion', onMotion);
    return () => {
      window.removeEventListener('devicemotion', onMotion);
    };
  }, [
    steeringSettings.mode,
    steeringSettings.tiltPunchNitro,
    triggerNitroBurst,
  ]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (phase === 'garage') {
        garagePointersRef.current.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY,
        });
        if (garagePointersRef.current.size >= 2) {
          const pts = Array.from(garagePointersRef.current.values());
          garagePinchDistRef.current = Math.hypot(
            pts[1].x - pts[0].x,
            pts[1].y - pts[0].y,
          );
          activePointerIdRef.current = null;
        } else {
          garagePinchDistRef.current = null;
          activePointerIdRef.current = e.pointerId;
          lastPointerXRef.current = e.clientX;
          lastPointerYRef.current = e.clientY;
        }
        engineRef.current?.setGarageDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
      if (phase !== 'playing') return;
      engineRef.current?.audio.init();

      const targetEl = e.target as HTMLElement | null;
      const isButtonTap = Boolean(targetEl?.closest('button'));
      if (!isButtonTap) {
        const now = performance.now();
        const dt = now - lastTapRef.current.time;
        const dist = Math.hypot(
          e.clientX - lastTapRef.current.x,
          e.clientY - lastTapRef.current.y,
        );
        if (dt > 30 && dt < 360 && dist < 60 && !lastTapRef.current.moved) {
          const activated = engineRef.current?.toggleNitro();
          if (activated) {
            triggerNitroBurst(e.clientX, e.clientY);
          }
          lastTapRef.current = { time: 0, x: 0, y: 0, moved: false };
        } else {
          lastTapRef.current = {
            time: now,
            x: e.clientX,
            y: e.clientY,
            moved: false,
          };
        }
      }

      activePointerIdRef.current = e.pointerId;
      lastPointerXRef.current = e.clientX;
      startPointerYRef.current = e.clientY;
      if (!isButtonTap) {
        holdIndicatorRef.current?.setHold({
          anchorX: e.clientX,
          anchorY: e.clientY,
          currentX: e.clientX,
          currentY: e.clientY,
          throttle: 0,
        });
      }
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [phase, triggerNitroBurst],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (phase === 'garage') {
        if (!garagePointersRef.current.has(e.pointerId)) return;
        garagePointersRef.current.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY,
        });

        if (garagePointersRef.current.size >= 2) {
          const pts = Array.from(garagePointersRef.current.values());
          const nextDist = Math.hypot(
            pts[1].x - pts[0].x,
            pts[1].y - pts[0].y,
          );
          const prevDist = garagePinchDistRef.current;
          if (prevDist !== null && prevDist > 10 && nextDist > 10) {
            engineRef.current?.zoomGarageByScale(nextDist / prevDist);
          }
          garagePinchDistRef.current = nextDist;
          return;
        }

        if (activePointerIdRef.current !== e.pointerId) return;
        const dx = e.clientX - lastPointerXRef.current;
        const dy = e.clientY - lastPointerYRef.current;
        lastPointerXRef.current = e.clientX;
        lastPointerYRef.current = e.clientY;
        engineRef.current?.orbitGarageByDelta(dx, dy);
        return;
      }

      if (activePointerIdRef.current !== e.pointerId) return;
      if (phase !== 'playing') return;

      if (
        !lastTapRef.current.moved &&
        Math.hypot(
          e.clientX - lastTapRef.current.x,
          e.clientY - lastTapRef.current.y,
        ) > 18
      ) {
        lastTapRef.current.moved = true;
      }

      const dx = e.clientX - lastPointerXRef.current;
      lastPointerXRef.current = e.clientX;
      const tiltTakingOver =
        steeringSettingsRef.current.mode === 'tilt' &&
        hasTiltSensorDataRef.current;
      if (!tiltTakingOver && Math.abs(dx) > 0.5) {
        if (showSteerHintRef.current) {
          showSteerHintRef.current = false;
          setShowSteerHint(false);
        }
        engineRef.current?.steerByScreenDelta(
          dx * steeringSettingsRef.current.dragSensitivity,
        );
      }

      const dy = startPointerYRef.current - e.clientY;
      let throttle = 0;
      if (Math.abs(dy) > 22) {
        throttle = Math.max(-1, Math.min(1, (dy - Math.sign(dy) * 22) / 88));
      }
      if (tiltTakingOver) {
        if (Math.abs(throttle) > 0.01) {
          touchThrottleActiveRef.current = true;
          engineRef.current?.setThrottleInput(throttle);
        } else if (touchThrottleActiveRef.current) {
          touchThrottleActiveRef.current = false;
          engineRef.current?.setThrottleInput(smoothedTiltPitchRef.current);
        }
      } else {
        touchThrottleActiveRef.current = false;
        engineRef.current?.setThrottleInput(throttle);
      }
      holdIndicatorRef.current?.setHold({
        anchorX: e.clientX,
        anchorY: startPointerYRef.current,
        currentX: e.clientX,
        currentY: e.clientY,
        throttle,
      });
    },
    [phase],
  );

  const handlePointerEnd = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (garagePointersRef.current.has(e.pointerId)) {
        garagePointersRef.current.delete(e.pointerId);
        if (garagePointersRef.current.size < 2) {
          garagePinchDistRef.current = null;
        }
        if (garagePointersRef.current.size === 1) {
          const [remId, remPos] = Array.from(
            garagePointersRef.current.entries(),
          )[0];
          activePointerIdRef.current = remId;
          lastPointerXRef.current = remPos.x;
          lastPointerYRef.current = remPos.y;
        } else if (garagePointersRef.current.size === 0) {
          activePointerIdRef.current = null;
          engineRef.current?.setGarageDragging(false);
        }
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        return;
      }

      if (activePointerIdRef.current !== e.pointerId) return;
      activePointerIdRef.current = null;
      touchThrottleActiveRef.current = false;
      holdIndicatorRef.current?.setHold(null);
      engineRef.current?.setGarageDragging(false);
      if (
        steeringSettingsRef.current.mode === 'tilt' &&
        hasTiltSensorDataRef.current &&
        phaseRef.current === 'playing'
      ) {
        engineRef.current?.setThrottleInput(smoothedTiltPitchRef.current);
      } else {
        engineRef.current?.setThrottleInput(0);
      }
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    },
    [],
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (phase !== 'garage') return;
      const factor = e.deltaY < 0 ? 1.09 : 1 / 1.09;
      engineRef.current?.zoomGarageByScale(factor);
    },
    [phase],
  );

  const launchNewRun = useCallback(() => {
    syncTiltBaseline();
    setRevivedThisRun(false);
    setDiamondReviveCount(0);
    setRunGoldDoubled(false);
    setLastCareerOutcome(null);
    setShowSteerHint(true);
    if (hintTimeoutRef.current) window.clearTimeout(hintTimeoutRef.current);
    hintTimeoutRef.current = window.setTimeout(() => {
      setShowSteerHint(false);
    }, 6000);
    engineRef.current?.exitCareerMode();
    engineRef.current?.startGame();
  }, [syncTiltBaseline]);

  const launchCareerLevel = useCallback(
    (levelId: number) => {
      syncTiltBaseline();
      setCareerMapOpen(false);
      setRevivedThisRun(false);
      setDiamondReviveCount(0);
      setRunGoldDoubled(false);
      setLastCareerOutcome(null);
      setShowSteerHint(true);
      if (hintTimeoutRef.current) window.clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = window.setTimeout(() => {
        setShowSteerHint(false);
      }, 6000);
      engineRef.current?.startCareerLevel(levelId);
    },
    [syncTiltBaseline],
  );

  const launchGarage = useCallback(() => {
    setGarageMenuCollapsed(false);
    setLastCareerOutcome(null);
    engineRef.current?.exitCareerMode();
    engineRef.current?.enterGarage();
  }, []);

  const launchMenu = useCallback(() => {
    setLastCareerOutcome(null);
    engineRef.current?.exitCareerMode();
    engineRef.current?.returnToMenu();
  }, []);

  const runWithInterstitialGate = useCallback(
    (actionLabel: string, proceed: () => void) => {
      if (adRequestBusyRef.current) return;
      // Interstitials ONLY trigger via real Google Ads during menu transitions after a run (never mid-game, never first 3 runs)
      if (
        phaseRef.current === 'gameover' &&
        adManager.shouldShowInterstitial() &&
        isGoogleAdsConfigured()
      ) {
        if (!isGoogleInterstitialReady()) {
          // Never stall the button waiting for ad download — proceed immediately and preload for next run
          preloadGoogleAds({
            includeInterstitial: !adManager.isAdFree(),
            includeRewarded: true,
          });
          proceed();
          return;
        }
        adRequestBusyRef.current = true;
        void triggerGoogleInterstitialAd(
          actionLabel,
          () => engineRef.current?.audio.setMuted(true, false),
          () => engineRef.current?.audio.setMuted(mutedRef.current, false),
        ).then((res) => {
          adRequestBusyRef.current = false;
          if (res.outcome === 'shown') {
            setAdState(adManager.markInterstitialShown());
          }
          proceed();
        });
        return;
      }
      proceed();
    },
    [],
  );

  const handleStart = useCallback(() => {
    requestTiltSensorsAndSync();
    runWithInterstitialGate('Yeni Sürüş', launchNewRun);
  }, [requestTiltSensorsAndSync, runWithInterstitialGate, launchNewRun]);

  const handleStartCareerLevel = useCallback(
    (levelId: number) => {
      requestTiltSensorsAndSync();
      runWithInterstitialGate(`Bölüm ${levelId}`, () =>
        launchCareerLevel(levelId),
      );
    },
    [requestTiltSensorsAndSync, runWithInterstitialGate, launchCareerLevel],
  );

  const handleOpenCareerMap = useCallback(() => {
    if (phaseRef.current === 'gameover' || phaseRef.current === 'paused') {
      setLastCareerOutcome(null);
      engineRef.current?.exitCareerMode();
      engineRef.current?.returnToMenu();
    }
    setCareerMapOpen(true);
  }, []);

  const handleCloseCareerMap = useCallback(() => {
    setCareerMapOpen(false);
  }, []);

  const handleOpenGarage = useCallback(() => {
    runWithInterstitialGate('3D Garaj', launchGarage);
  }, [runWithInterstitialGate, launchGarage]);

  const handleToggleGarageMenu = useCallback(() => {
    setGarageMenuCollapsed((prev) => {
      const next = !prev;
      engineRef.current?.setGarageMenuCollapsed(next);
      return next;
    });
  }, []);

  const handleToggleGarageLight = useCallback(() => {
    setGarageBrightMode((prev) => {
      const next = !prev;
      engineRef.current?.setGarageBrightMode(next);
      return next;
    });
  }, []);

  const handleGarageCameraFocus = useCallback((focus: GarageCameraFocus) => {
    engineRef.current?.setGarageCameraFocus(focus);
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleReturnMenu = useCallback(() => {
    runWithInterstitialGate('Ana Menü', launchMenu);
  }, [runWithInterstitialGate, launchMenu]);

  const grantRewardForPlacement = useCallback(
    (placement: RewardedAdPlacement) => {
      triggerNativeHaptic('reward');
      switch (placement.kind) {
        case 'double_run_gold':
          if (!runGoldDoubled) {
            engineRef.current?.doubleLastRunGold();
            setRunGoldDoubled(true);
          }
          break;
        case 'crash_revive':
          setRevivedThisRun(true);
          setShowGameOverModal(false);
          setLastCareerOutcome(null);
          engineRef.current?.reviveFromCrash();
          break;
        case 'daily_wheel_extra':
          setAdState(adManager.consumeExtraWheelSpin());
          pendingExtraSpinCbRef.current?.();
          pendingExtraSpinCbRef.current = null;
          break;
        case 'upgrade_topup':
          engineRef.current?.grantRewardGold(placement.amount, 'Reklam Desteği');
          break;
        case 'daily_streak_double': {
          const claimed = adManager.claimDailyStreak(2);
          setAdState(claimed.snapshot);
          if (claimed.amount > 0) {
            engineRef.current?.grantRewardGold(
              claimed.amount,
              `${claimed.day}. Gün Serisi ×2`,
            );
          }
          break;
        }
        case 'rent_car':
          setRevivedThisRun(false);
          setDiamondReviveCount(0);
          setRunGoldDoubled(false);
          setShowGameOverModal(false);
          setCarModel(placement.carId);
          engineRef.current?.rentCarForOneRun(placement.carId);
          break;
        case 'run_booster': {
          const res = engineRef.current?.activateRunBooster(
            placement.boosterId,
            0,
          );
          if (res) {
            setRunBoosters(res.state);
            if (res.ok) {
              const label =
                placement.boosterId === 'score2x' ? '2× Skor' : '2× Altın';
              showAdNotice(
                phaseRef.current === 'playing' || phaseRef.current === 'paused'
                  ? `${label} gücü bu el için aktif edildi!`
                  : `${label} gücü sonraki el için hazır!`,
              );
            }
          }
          break;
        }
      }
    },
    [runGoldDoubled, showAdNotice],
  );

  const openRewardedAd = useCallback(
    (placement: RewardedAdPlacement) => {
      if (adRequestBusyRef.current) return;

      if (!isGoogleAdsConfigured()) {
        pendingExtraSpinCbRef.current = null;
        showAdNotice('Reklam servisi şu an aktif değil. Lütfen daha sonra tekrar dene.');
        return;
      }

      adRequestBusyRef.current = true;
      void triggerGoogleRewardedAd(
        placement,
        () => engineRef.current?.audio.setMuted(true, false),
        () => engineRef.current?.audio.setMuted(mutedRef.current, false),
      ).then((res) => {
        adRequestBusyRef.current = false;
        if (res.outcome === 'viewed') {
          grantRewardForPlacement(placement);
        } else if (res.outcome === 'dismissed') {
          pendingExtraSpinCbRef.current = null;
        } else {
          pendingExtraSpinCbRef.current = null;
          showAdNotice('Reklam şu an yüklenemedi. Lütfen biraz sonra tekrar dene.');
        }
      });
    },
    [grantRewardForPlacement, showAdNotice],
  );

  const handleSpinFreeWheel = useCallback(() => {
    const idx = adManager.pickRandomWheelSlice();
    setAdState(adManager.consumeFreeWheelSpin());
    return idx;
  }, []);

  const handleWatchAdForExtraSpin = useCallback(
    (onGranted: () => void) => {
      pendingExtraSpinCbRef.current = onGranted;
      openRewardedAd({ kind: 'daily_wheel_extra' });
    },
    [openRewardedAd],
  );

  const handleClaimStreakFree = useCallback(() => {
    triggerNativeHaptic('reward');
    const claimed = adManager.claimDailyStreak(1);
    setAdState(claimed.snapshot);
    if (claimed.amount > 0) {
      engineRef.current?.grantRewardGold(
        claimed.amount,
        `${claimed.day}. Gün Serisi`,
      );
    }
  }, []);

  const handleConfirmPurchaseAdFree = useCallback(() => {
    setAdState(adManager.purchaseAdFree());
    preloadGoogleAds({ includeInterstitial: false, includeRewarded: true });
  }, []);

  const handleFulfillStorePurchase = useCallback(
    async (
      item: StoreCheckoutItem,
      paymentMethod: PaymentMethodId,
    ): Promise<{
      success: boolean;
      error?: string;
      outcome?: StoreFulfillmentOutcome;
    }> => {
      const engine = engineRef.current;
      if (!engine) {
        return { success: false, error: 'Oyun motoru hazır değil.' };
      }

      const checkout = await billingService.executeCheckout(item, paymentMethod);
      if (!checkout.success || !checkout.orderId) {
        return {
          success: false,
          error: checkout.error || 'Ödeme onaylanamadı.',
        };
      }

      const orderId = checkout.orderId;
      triggerNativeHaptic('reward');

      let creditedGoldTotal = 0;
      let openedCrates = 0;
      let adFreeActivated = false;
      const unlockedCarNames: string[] = [];
      const lootItems: RolledLootItem[] = [];
      let crateImageUrl: string | undefined;
      let crateTitle: string | undefined;
      let crateTierId: CrateTierId | undefined;
      let queuedCrateOutcomes: StoreFulfillmentOutcome[] = [];

      const applyLootList = (
        rolled: RolledLootItem[],
        targetLoot: RolledLootItem[] = lootItems,
        targetCars: string[] = unlockedCarNames,
      ): number => {
        let addedGold = 0;
        for (const entry of rolled) {
          if (entry.kind === 'gold' && entry.amount) {
            engine.grantRewardGold(entry.amount, 'Kasa Altını');
            creditedGoldTotal += entry.amount;
            addedGold += entry.amount;
            targetLoot.push(entry);
          } else if (entry.kind === 'xp' && entry.amount) {
            engine.grantRewardXp(entry.amount);
            targetLoot.push(entry);
          } else if (entry.kind === 'car' && entry.carId) {
            const res = engine.grantCarUnlocked(entry.carId, false);
            if (res.newlyUnlocked) {
              unlockedCarNames.push(entry.title);
              if (targetCars !== unlockedCarNames) {
                targetCars.push(entry.title);
              }
              targetLoot.push({ ...entry, duplicateConvertedGold: undefined });
            } else {
              creditedGoldTotal += res.duplicateGold;
              addedGold += res.duplicateGold;
              targetLoot.push({
                ...entry,
                duplicateConvertedGold: res.duplicateGold,
              });
            }
          } else if (entry.kind === 'wheel' && entry.wheelStyleId) {
            const res = engine.grantWheelStyleUnlocked(entry.wheelStyleId);
            creditedGoldTotal += res.duplicateGold;
            addedGold += res.duplicateGold;
            targetLoot.push({
              ...entry,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          } else if (entry.kind === 'bodyKit' && entry.bodyKitId) {
            const res = engine.grantBodyKitUnlocked(entry.bodyKitId);
            creditedGoldTotal += res.duplicateGold;
            addedGold += res.duplicateGold;
            targetLoot.push({
              ...entry,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          } else if (entry.kind === 'spoiler' && entry.spoilerId) {
            const res = engine.grantSpoilerUnlocked(entry.spoilerId);
            creditedGoldTotal += res.duplicateGold;
            addedGold += res.duplicateGold;
            targetLoot.push({
              ...entry,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          } else if (entry.kind === 'livery' && entry.liveryId) {
            const res = engine.grantLiveryUnlocked(entry.liveryId);
            creditedGoldTotal += res.duplicateGold;
            addedGold += res.duplicateGold;
            targetLoot.push({
              ...entry,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          }
        }
        return addedGold;
      };

      const progNow = engine.getProgressionState();

      if (item.category === 'gold') {
        const amt = Math.max(0, Math.floor(item.goldAmount || 0));
        if (amt > 0) {
          engine.grantRewardGold(amt, 'Market Altın Kasası');
          creditedGoldTotal += amt;
        }
      } else if (item.category === 'crate' && item.crateTierId) {
        const count = Math.max(1, Math.min(5, item.crateCount || 1));
        const crateSpec = getCrateByTier(item.crateTierId);
        crateImageUrl = crateSpec.imageUrl;
        crateTitle = crateSpec.title;
        crateTierId = item.crateTierId;
        openedCrates = count;

        if (count === 1) {
          const rolled = rollCrateRewards(item.crateTierId, 1, {
            unlockedCars: progNow.unlockedCars,
            unlockedWheelStyles: progNow.unlockedWheelStyles,
            unlockedBodyKits: progNow.unlockedBodyKits,
            unlockedSpoilers: progNow.unlockedSpoilers,
            unlockedLiveries: progNow.unlockedLiveries,
          });
          applyLootList(rolled);
        } else {
          for (let c = 0; c < count; c++) {
            const curProg = engine.getProgressionState();
            const rolled = rollCrateRewards(item.crateTierId, 1, {
              unlockedCars: curProg.unlockedCars,
              unlockedWheelStyles: curProg.unlockedWheelStyles,
              unlockedBodyKits: curProg.unlockedBodyKits,
              unlockedSpoilers: curProg.unlockedSpoilers,
              unlockedLiveries: curProg.unlockedLiveries,
            });
            const perCrateLoot: RolledLootItem[] = [];
            const perCrateCars: string[] = [];
            const perCrateGold = applyLootList(
              rolled,
              perCrateLoot,
              perCrateCars,
            );
            lootItems.push(...perCrateLoot);
            queuedCrateOutcomes.push({
              orderId: `${orderId}_c${c + 1}`,
              title: `${crateSpec.title} (${c + 1}/${count})`,
              rewardSummary:
                perCrateGold > 0
                  ? `+${perCrateGold.toLocaleString('tr-TR')} Altın · Kasa ${c + 1}/${count}`
                  : `Kasa ${c + 1}/${count}`,
              crateTierId: item.crateTierId,
              crateImageUrl: crateSpec.imageUrl,
              crateTitle: `KASA ${c + 1}/${count} · ${crateSpec.title}`,
              lootItems: perCrateLoot,
              creditedGoldTotal: perCrateGold,
              unlockedCarNames: perCrateCars,
            });
          }
        }
      } else if (item.category === 'bundle') {
        const bundle = getBundleBySku(item.sku);
        if (bundle) {
          crateImageUrl = bundle.imageUrl;
          crateTitle = bundle.title;
          crateTierId = bundle.bonusCrates?.tierId ?? 'legendary';

          if (bundle.goldAmount > 0) {
            engine.grantRewardGold(bundle.goldAmount, bundle.title);
            creditedGoldTotal += bundle.goldAmount;
            lootItems.push({
              id: `bundle_gold_${orderId}`,
              kind: 'gold',
              title: `+${bundle.goldAmount.toLocaleString('tr-TR')} Altın`,
              subtitle: `${bundle.title} Altın İçeriği`,
              rarity: 'epic',
              amount: bundle.goldAmount,
            });
          }

          if (bundle.includesAdFree) {
            handleConfirmPurchaseAdFree();
            adFreeActivated = true;
          }

          for (const carId of bundle.cars) {
            const spec = CAR_MODELS.find((m) => m.id === carId);
            const res = engine.grantCarUnlocked(carId, false);
            if (res.newlyUnlocked && spec) {
              unlockedCarNames.push(spec.name);
            } else {
              creditedGoldTotal += res.duplicateGold;
            }
            if (spec) {
              lootItems.push({
                id: `bundle_car_${carId}_${orderId}`,
                kind: 'car',
                title: spec.name,
                subtitle: res.newlyUnlocked
                  ? 'Garaja kalıcı olarak eklendi'
                  : 'Garajda mevcut · Altın telafisi',
                rarity: spec.rarity,
                carId,
                duplicateConvertedGold: res.newlyUnlocked
                  ? undefined
                  : res.duplicateGold,
              });
            }
          }

          for (const w of bundle.wheelStyles ?? []) {
            const wheelSpec = WHEEL_STYLES.find((x) => x.id === w);
            const res = engine.grantWheelStyleUnlocked(w);
            creditedGoldTotal += res.duplicateGold;
            lootItems.push({
              id: `bundle_wheel_${w}_${orderId}`,
              kind: 'wheel',
              title: wheelSpec?.name ?? 'Özel Yarış Tekerleği',
              subtitle: res.newlyUnlocked
                ? 'Garajda kullanıma hazır'
                : 'Zaten mevcut · Altın telafisi',
              rarity: wheelSpec?.rarity ?? 'rare',
              wheelStyleId: w,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          }

          for (const k of bundle.bodyKits ?? []) {
            const kitSpec = BODY_KITS.find((x) => x.id === k);
            const res = engine.grantBodyKitUnlocked(k);
            creditedGoldTotal += res.duplicateGold;
            lootItems.push({
              id: `bundle_kit_${k}_${orderId}`,
              kind: 'bodyKit',
              title: kitSpec?.name ?? 'Aero Gövde Kiti',
              subtitle: res.newlyUnlocked
                ? 'Garajda kullanıma hazır'
                : 'Zaten mevcut · Altın telafisi',
              rarity: kitSpec?.rarity ?? 'epic',
              bodyKitId: k,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          }

          for (const s of bundle.spoilers ?? []) {
            const spoilerSpec = SPOILERS.find((x) => x.id === s);
            const res = engine.grantSpoilerUnlocked(s);
            creditedGoldTotal += res.duplicateGold;
            lootItems.push({
              id: `bundle_spoiler_${s}_${orderId}`,
              kind: 'spoiler',
              title: spoilerSpec?.name ?? 'Yarış Rüzgarlığı',
              subtitle: res.newlyUnlocked
                ? 'Garajda kullanıma hazır'
                : 'Zaten mevcut · Altın telafisi',
              rarity: spoilerSpec?.rarity ?? 'epic',
              spoilerId: s,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          }

          for (const l of bundle.liveries ?? []) {
            const liverySpec = LIVERIES.find((x) => x.id === l);
            const res = engine.grantLiveryUnlocked(l);
            creditedGoldTotal += res.duplicateGold;
            lootItems.push({
              id: `bundle_livery_${l}_${orderId}`,
              kind: 'livery',
              title: liverySpec?.name ?? 'Özel Araç Kaplaması',
              subtitle: res.newlyUnlocked
                ? 'Garajda kullanıma hazır'
                : 'Zaten mevcut · Altın telafisi',
              rarity: liverySpec?.rarity ?? 'rare',
              liveryId: l,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          }

          if (bundle.bonusCrates) {
            const freshProg = engine.getProgressionState();
            openedCrates += bundle.bonusCrates.count;
            const rolled = rollCrateRewards(
              bundle.bonusCrates.tierId,
              bundle.bonusCrates.count,
              {
                unlockedCars: freshProg.unlockedCars,
                unlockedWheelStyles: freshProg.unlockedWheelStyles,
                unlockedBodyKits: freshProg.unlockedBodyKits,
                unlockedSpoilers: freshProg.unlockedSpoilers,
                unlockedLiveries: freshProg.unlockedLiveries,
              },
            );
            applyLootList(rolled);
          }
        }
      }

      const summaryParts: string[] = [];
      if (creditedGoldTotal > 0) {
        summaryParts.push(`+${creditedGoldTotal.toLocaleString('tr-TR')} Altın`);
      }
      if (unlockedCarNames.length > 0) {
        summaryParts.push(unlockedCarNames.join(', '));
      }
      if (openedCrates > 0) {
        summaryParts.push(`${openedCrates}× Kasa`);
      }
      if (adFreeActivated) {
        summaryParts.push('Reklamsız Paket');
      }
      const rewardSummary =
        summaryParts.join(' · ') || 'Ödüller hesabına eklendi';

      const recorded = await billingService.recordFulfilledPurchase({
        orderId,
        item,
        paymentMethod,
        platform: checkout.platform,
        rewardSummary,
        creditedGold: creditedGoldTotal,
        openedCrates,
        unlockedAdFree: adFreeActivated,
      });
      setStoreEntitlements(recorded.snapshot);

      if (queuedCrateOutcomes.length > 0) {
        const [firstCrate, ...restCrates] = queuedCrateOutcomes;
        return {
          success: true,
          outcome: {
            ...firstCrate,
            orderId: recorded.receipt.orderId,
            queuedOutcomes: restCrates,
          },
        };
      }

      return {
        success: true,
        outcome: {
          orderId: recorded.receipt.orderId,
          title: item.title,
          rewardSummary,
          crateTierId,
          crateImageUrl,
          crateTitle,
          lootItems: lootItems.length > 0 ? lootItems : undefined,
          creditedGoldTotal,
          unlockedCarNames,
          adFreeActivated,
        },
      };
    },
    [handleConfirmPurchaseAdFree],
  );

  const handleRedeemPromoCode = useCallback(
    async (
      rawCode: string,
    ): Promise<{
      success: boolean;
      error?: string;
      requiresAuth?: boolean;
      outcome?: StoreFulfillmentOutcome;
    }> => {
      const engine = engineRef.current;
      if (!engine) {
        return { success: false, error: 'Oyun motoru hazır değil.' };
      }

      const result = await redeemGlobalPromoCode(rawCode, adManager.isAdFree());
      if (!result.ok || !result.spec) {
        return {
          success: false,
          requiresAuth: result.requiresAuth,
          error: result.error || 'Geçersiz promosyon kodu.',
        };
      }

      const { spec } = result;
      triggerNativeHaptic('reward');

      if (spec.goldAmount > 0) {
        engine.grantRewardGold(spec.goldAmount, spec.title);
      }

      let adFreeActivated = false;
      if (spec.unlocksAdFree) {
        handleConfirmPurchaseAdFree();
        const nextEnt = await billingService.grantPromoAdFree();
        setStoreEntitlements(nextEnt);
        adFreeActivated = true;
      }

      const summaryParts: string[] = [];
      if (spec.goldAmount > 0) {
        summaryParts.push(`+${spec.goldAmount.toLocaleString('tr-TR')} Altın`);
      }
      if (adFreeActivated) {
        summaryParts.push('Reklamsız Paket');
      }
      const rewardSummary = summaryParts.join(' · ') || spec.description;

      return {
        success: true,
        outcome: {
          orderId: `KOD-${spec.displayCode}`,
          title: spec.title,
          rewardSummary,
          creditedGoldTotal: spec.goldAmount,
          unlockedCarNames: [],
          adFreeActivated,
        },
      };
    },
    [handleConfirmPurchaseAdFree],
  );

  const handleRestorePurchases = useCallback(async () => {
    const res = await billingService.restorePurchasesFromCloud();
    setStoreEntitlements(res.snapshot);
    if (res.restoredAdFree && !adManager.isAdFree()) {
      setAdState(adManager.purchaseAdFree());
    }
    return {
      restoredCount: res.restoredCount,
      restoredAdFree: res.restoredAdFree,
      fromCloud: res.fromCloud,
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.init();
    const next = !engine.audio.isMuted();
    engine.audio.setMuted(next);
    setMuted(next);
    setAudioSettings(engine.audio.getAudioSettings());
    syncGoogleAdsSound(!next);
  }, []);

  const handleChangeSfxVolume = useCallback((volume: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.init();
    engine.audio.setSfxVolume(volume);
    setAudioSettings(engine.audio.getAudioSettings());
  }, []);

  const handlePreviewSfxVolume = useCallback(() => {
    engineRef.current?.audio.playVolumePreview();
  }, []);

  const handleChangeMusicVolume = useCallback((volume: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.init();
    engine.audio.setMusicVolume(volume);
    setAudioSettings(engine.audio.getAudioSettings());
  }, []);

  const handleToggleHaptics = useCallback((enabled: boolean) => {
    setHapticsEnabled(enabled);
    setHapticsEnabledState(enabled);
    if (enabled) {
      triggerNativeHaptic('light');
    }
  }, []);

  const handleOpenSettings = useCallback(() => setSettingsOpen(true), []);
  const handleCloseSettings = useCallback(() => setSettingsOpen(false), []);

  const handleSelectModel = useCallback((id: CarModelId) => {
    setCarModel(id);
    engineRef.current?.setCarModel(id);
  }, []);

  const handleUnlockCar = useCallback((id: CarModelId) => {
    const unlocked = engineRef.current?.unlockCar(id);
    if (unlocked) {
      setCarModel(id);
    }
  }, []);

  const handleUpgradePart = useCallback(
    (carId: CarModelId, part: CarUpgradeKey) => {
      engineRef.current?.upgradeCarPart(carId, part);
    },
    [],
  );

  const handleUpgradePowerUp = useCallback(
    (id: PowerUpId, track: PowerUpUpgradeTrack) => {
      engineRef.current?.upgradePowerUp(id, track);
    },
    [],
  );

  const handleClaimMission = useCallback((missionId: string) => {
    engineRef.current?.claimMissionReward(missionId);
  }, []);

  const handleClaimAchievement = useCallback((achievementId: string) => {
    engineRef.current?.claimAchievementReward(achievementId);
  }, []);

  const handleClaimAllRewards = useCallback(
    (scope: 'missions' | 'achievements' | 'all') => {
      engineRef.current?.claimAllMissionRewards(scope);
    },
    [],
  );

  const handleRefreshMissions = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setMissions(engine.getMissionsSnapshot());
  }, []);

  const handleSelectColor = useCallback((id: CarColorId) => {
    setCarColor(id);
    engineRef.current?.setCarColor(id);
  }, []);

  const handleEquipWheelStyle = useCallback(
    (carId: CarModelId, styleId: WheelStyleId) => {
      engineRef.current?.setCarWheelStyle(carId, styleId);
    },
    [],
  );

  const handleUnlockWheelStyle = useCallback(
    (styleId: WheelStyleId, equipToCarId: CarModelId) => {
      engineRef.current?.unlockWheelStyle(styleId, equipToCarId);
    },
    [],
  );

  const handleSelectWheelColor = useCallback(
    (carId: CarModelId, colorId: WheelColorId) => {
      engineRef.current?.setCarWheelColor(carId, colorId);
    },
    [],
  );

  const handlePreviewWheel = useCallback(
    (styleId: WheelStyleId, colorId: WheelColorId) => {
      engineRef.current?.previewWheelConfig(styleId, colorId);
    },
    [],
  );

  const handleEquipBodyKit = useCallback(
    (carId: CarModelId, kitId: BodyKitId) => {
      engineRef.current?.setCarBodyKit(carId, kitId);
    },
    [],
  );

  const handleUnlockBodyKit = useCallback(
    (kitId: BodyKitId, equipToCarId: CarModelId) => {
      engineRef.current?.unlockBodyKit(kitId, equipToCarId);
    },
    [],
  );

  const handleEquipSpoiler = useCallback(
    (carId: CarModelId, spoilerId: SpoilerId) => {
      engineRef.current?.setCarSpoiler(carId, spoilerId);
    },
    [],
  );

  const handleUnlockSpoiler = useCallback(
    (spoilerId: SpoilerId, equipToCarId: CarModelId) => {
      engineRef.current?.unlockSpoiler(spoilerId, equipToCarId);
    },
    [],
  );

  const handleEquipLivery = useCallback(
    (carId: CarModelId, liveryId: LiveryId) => {
      engineRef.current?.setCarLivery(carId, liveryId);
    },
    [],
  );

  const handleUnlockLivery = useCallback(
    (liveryId: LiveryId, equipToCarId: CarModelId) => {
      engineRef.current?.unlockLivery(liveryId, equipToCarId);
    },
    [],
  );

  const handlePreviewCustom = useCallback((config: CarCustomConfig) => {
    engineRef.current?.previewCustomConfig(config);
  }, []);

  const handleEquipVisualItem = useCallback(
    (carId: CarModelId, category: VisualCategory, itemId: string) => {
      engineRef.current?.equipVisualItem(carId, category, itemId);
    },
    [],
  );

  const handleUnlockVisualItem = useCallback(
    (category: VisualCategory, itemId: string, equipToCarId: CarModelId) => {
      engineRef.current?.unlockVisualItem(category, itemId, equipToCarId);
    },
    [],
  );

  const handleGarageEffectPreview = useCallback(
    (mode: 'none' | 'nitro' | 'smoke') => {
      engineRef.current?.setGarageEffectPreview(mode);
    },
    [],
  );

  const handleChangeLicensePlate = useCallback((text: string) => {
    const trimmed = text.slice(0, 10);
    setLicensePlate(trimmed);
    engineRef.current?.setLicensePlate(trimmed);
  }, []);

  const handleSelectCamera = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    engineRef.current?.setCameraMode(mode);
  }, []);

  const handleToggleCamera = useCallback(() => {
    setCameraMode((prev) => {
      const idx = CAMERA_MODES.findIndex((m) => m.id === prev);
      const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length].id;
      engineRef.current?.setCameraMode(next);
      return next;
    });
  }, []);

  const handleNitroToggle = useCallback(
    (x?: number, y?: number) => {
      engineRef.current?.audio.init();
      const activated = engineRef.current?.toggleNitro();
      if (activated) {
        triggerNitroBurst(
          x ?? window.innerWidth * 0.25,
          y ?? window.innerHeight * 0.78,
        );
      }
    },
    [triggerNitroBurst],
  );

  const handleToggleMusic = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setMusicState(engine.audio.toggleMusic());
  }, []);

  const handleOpenLeaderboard = useCallback(() => setLeaderboardOpen(true), []);
  const handleCloseLeaderboard = useCallback(() => setLeaderboardOpen(false), []);
  const handleOpenOwnProfile = useCallback(
    () => setProfileTarget({ uid: null, fallbackEntry: null }),
    [],
  );
  const handleSelectLeaderboardDriver = useCallback((entry: LeaderboardEntry) => {
    setProfileTarget({ uid: entry.uid, fallbackEntry: entry });
  }, []);
  const handleCloseProfile = useCallback(() => setProfileTarget(null), []);
  const selfDriverProfile = useMemo(() => {
    void profileRevision;
    return buildLocalDriverProfile({
      displayName: currentUser?.displayName,
      uid: currentUser?.uid,
      plate: licensePlate,
      activeCarModel: carModel,
      activeCarColor: carColor,
      playerLevel,
      bestScore: stats.bestScore,
      unlockedCars,
      missions,
      careerStars: careerProgress.totalStars,
    });
  }, [
    profileRevision,
    currentUser,
    licensePlate,
    carModel,
    carColor,
    playerLevel,
    stats.bestScore,
    unlockedCars,
    missions,
    careerProgress.totalStars,
  ]);
  const handleOpenDailyWheel = useCallback(() => setDailyWheelOpen(true), []);
  const handleCloseDailyWheel = useCallback(() => setDailyWheelOpen(false), []);
  const handleOpenStore = useCallback((tab: StoreTabId = 'bundles') => {
    setStoreInitialTab(tab);
    setStoreOpen(true);
  }, []);
  const handleCloseStore = useCallback(() => setStoreOpen(false), []);

  const handleOpenLevelRoad = useCallback((focusLevel?: number) => {
    setLevelRoadFocusLevel(focusLevel ?? null);
    setLevelRoadOpen(true);
  }, []);

  const handleCloseLevelRoad = useCallback(() => {
    setLevelRoadOpen(false);
    setLevelRoadFocusLevel(null);
  }, []);

  const handleDismissLevelUp = useCallback(() => {
    setActiveLevelUp(null);
  }, []);

  const handleOpenLevelRoadFromCelebration = useCallback((focusLevel: number) => {
    setActiveLevelUp(null);
    setLevelRoadFocusLevel(focusLevel);
    setLevelRoadOpen(true);
  }, []);

  const openLevelRoadCrates = useCallback(
    (crateTiers: CrateTierId[], sourceSubtitle: string) => {
      const engine = engineRef.current;
      if (!engine || crateTiers.length === 0) return;

      const tierRank: Record<CrateTierId, number> = {
        street: 0,
        pro: 1,
        legendary: 2,
      };
      let topTier: CrateTierId = crateTiers[0];
      const lootItems: RolledLootItem[] = [];
      const unlockedCarNames: string[] = [];
      let totalGold = 0;

      for (const tier of crateTiers) {
        if (tierRank[tier] > tierRank[topTier]) {
          topTier = tier;
        }
        const progNow = engine.getProgressionState();
        const rolled = rollCrateRewards(tier, 1, {
          unlockedCars: progNow.unlockedCars,
          unlockedWheelStyles: progNow.unlockedWheelStyles,
          unlockedBodyKits: progNow.unlockedBodyKits,
          unlockedSpoilers: progNow.unlockedSpoilers,
          unlockedLiveries: progNow.unlockedLiveries,
        });
        for (const entry of rolled) {
          if (entry.kind === 'gold' && entry.amount) {
            engine.grantRewardGold(entry.amount, 'Seviye Sandığı Altını');
            totalGold += entry.amount;
            lootItems.push(entry);
          } else if (entry.kind === 'xp' && entry.amount) {
            engine.grantRewardXp(entry.amount);
            lootItems.push(entry);
          } else if (entry.kind === 'car' && entry.carId) {
            const res = engine.grantCarUnlocked(entry.carId, false);
            if (res.newlyUnlocked) {
              unlockedCarNames.push(entry.title);
              lootItems.push({ ...entry, duplicateConvertedGold: undefined });
            } else {
              totalGold += res.duplicateGold;
              lootItems.push({
                ...entry,
                duplicateConvertedGold: res.duplicateGold,
              });
            }
          } else if (entry.kind === 'wheel' && entry.wheelStyleId) {
            const res = engine.grantWheelStyleUnlocked(entry.wheelStyleId);
            totalGold += res.duplicateGold;
            lootItems.push({
              ...entry,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          } else if (entry.kind === 'bodyKit' && entry.bodyKitId) {
            const res = engine.grantBodyKitUnlocked(entry.bodyKitId);
            totalGold += res.duplicateGold;
            lootItems.push({
              ...entry,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          } else if (entry.kind === 'spoiler' && entry.spoilerId) {
            const res = engine.grantSpoilerUnlocked(entry.spoilerId);
            totalGold += res.duplicateGold;
            lootItems.push({
              ...entry,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          } else if (entry.kind === 'livery' && entry.liveryId) {
            const res = engine.grantLiveryUnlocked(entry.liveryId);
            totalGold += res.duplicateGold;
            lootItems.push({
              ...entry,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          }
        }
      }

      const topCrateSpec = getCrateByTier(topTier);
      const summaryParts: string[] = [];
      if (unlockedCarNames.length > 0) {
        summaryParts.push(`${unlockedCarNames.length} Yeni Araç`);
      }
      if (totalGold > 0) {
        summaryParts.push(`+${totalGold.toLocaleString('tr-TR')} Altın`);
      }
      setLevelRoadCrateSession({
        title:
          crateTiers.length > 1
            ? `${crateTiers.length} Seviye Kasası Açıldı`
            : topCrateSpec.title,
        subtitle: sourceSubtitle,
        rewardSummary:
          summaryParts.length > 0
            ? summaryParts.join(' · ')
            : 'Seviye Yolu Kasa Ödülleri',
        crateTierId: topTier,
        crateImageUrl: topCrateSpec.imageUrl,
        crateTitle: topCrateSpec.title,
        lootItems,
        unlockedCarNames,
      });
    },
    [],
  );

  const handleClaimWheelSlice = useCallback(
    (slice: WheelSlice) => {
      triggerNativeHaptic('reward');
      if (slice.kind === 'gold') {
        engineRef.current?.grantRewardGold(slice.amount, 'Günlük Çark');
      } else if (slice.kind === 'diamond') {
        engineRef.current?.grantRewardDiamonds(slice.amount, 'Günlük Çark');
      } else if (slice.kind === 'crate') {
        setDailyWheelOpen(false);
        openLevelRoadCrates(
          [slice.crateTierId ?? 'street'],
          'Günlük Ödül Çarkı · Sokak Kasası',
        );
      } else {
        engineRef.current?.grantRewardXp(slice.amount);
      }
    },
    [openLevelRoadCrates],
  );

  const handleClaimLevelRoad = useCallback(
    (level: number) => {
      const res = engineRef.current?.claimLevelRoadReward(level);
      if (!res?.ok) return;
      triggerNativeHaptic('reward');
      if (res.crateTierId) {
        openLevelRoadCrates([res.crateTierId], `Seviye ${level} Kasa Ödülü`);
      }
    },
    [openLevelRoadCrates],
  );

  const handleClaimAllLevelRoad = useCallback(() => {
    const res = engineRef.current?.claimAllLevelRoadRewards();
    if (!res || res.claimedCount === 0) return;
    triggerNativeHaptic('reward');
    if (res.pendingCrates.length > 0) {
      openLevelRoadCrates(
        res.pendingCrates,
        `Seviye Yolu · ${res.pendingCrates.length} Kasa`,
      );
    }
  }, [openLevelRoadCrates]);

  const handleClaimCareerStarChest = useCallback(
    (starsRequired: number) => {
      const res = engineRef.current?.claimCareerStarChest(starsRequired);
      if (!res?.ok) return;
      triggerNativeHaptic('reward');
      if (res.crateTierId) {
        openLevelRoadCrates(
          [res.crateTierId],
          `Kariyer Yıldız Ödülü · ★ ${starsRequired}`,
        );
      }
    },
    [openLevelRoadCrates],
  );

  const handleWatchAdRevive = useCallback(() => {
    openRewardedAd({ kind: 'crash_revive' });
  }, [openRewardedAd]);

  const handleDiamondRevive = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || phaseRef.current !== 'gameover') return;
    const cost = getDiamondReviveCost(diamondReviveCount);
    if (!engine.spendDiamonds(cost)) {
      showAdNotice(`Elmasla devam için ${cost} Elmas gerekli.`);
      return;
    }
    triggerNativeHaptic('reward');
    setDiamondReviveCount((c) => c + 1);
    setShowGameOverModal(false);
    setLastCareerOutcome(null);
    engine.reviveFromCrash(true);
  }, [diamondReviveCount, showAdNotice]);

  const handleOpenCrateWithDiamonds = useCallback(
    (
      tierId: CrateTierId,
    ): { success: boolean; error?: string; outcome?: StoreFulfillmentOutcome } => {
      const engine = engineRef.current;
      if (!engine) return { success: false, error: 'Oyun motoru hazır değil.' };
      const crateSpec = getCrateByTier(tierId);
      if (!engine.spendDiamonds(crateSpec.diamondSinglePrice)) {
        return { success: false, error: 'Yeterli Elmas yok.' };
      }
      triggerNativeHaptic('reward');

      const lootItems: RolledLootItem[] = [];
      const unlockedCarNames: string[] = [];
      let creditedGoldTotal = 0;
      const progNow = engine.getProgressionState();
      const rolled = rollCrateRewards(tierId, 1, {
        unlockedCars: progNow.unlockedCars,
        unlockedWheelStyles: progNow.unlockedWheelStyles,
        unlockedBodyKits: progNow.unlockedBodyKits,
        unlockedSpoilers: progNow.unlockedSpoilers,
        unlockedLiveries: progNow.unlockedLiveries,
      });
      for (const entry of rolled) {
        if (entry.kind === 'gold' && entry.amount) {
          engine.grantRewardGold(entry.amount, 'Elmas Kasası Altını');
          creditedGoldTotal += entry.amount;
          lootItems.push(entry);
        } else if (entry.kind === 'xp' && entry.amount) {
          engine.grantRewardXp(entry.amount);
          lootItems.push(entry);
        } else {
          let res: { newlyUnlocked: boolean; duplicateGold: number } | null =
            null;
          if (entry.kind === 'car' && entry.carId) {
            res = engine.grantCarUnlocked(entry.carId, false);
            if (res.newlyUnlocked) unlockedCarNames.push(entry.title);
          } else if (entry.kind === 'wheel' && entry.wheelStyleId) {
            res = engine.grantWheelStyleUnlocked(entry.wheelStyleId);
          } else if (entry.kind === 'bodyKit' && entry.bodyKitId) {
            res = engine.grantBodyKitUnlocked(entry.bodyKitId);
          } else if (entry.kind === 'spoiler' && entry.spoilerId) {
            res = engine.grantSpoilerUnlocked(entry.spoilerId);
          } else if (entry.kind === 'livery' && entry.liveryId) {
            res = engine.grantLiveryUnlocked(entry.liveryId);
          }
          if (res) {
            if (!res.newlyUnlocked) creditedGoldTotal += res.duplicateGold;
            lootItems.push({
              ...entry,
              duplicateConvertedGold: res.newlyUnlocked
                ? undefined
                : res.duplicateGold,
            });
          }
        }
      }

      const summaryParts: string[] = [];
      if (creditedGoldTotal > 0) {
        summaryParts.push(`+${creditedGoldTotal.toLocaleString('tr-TR')} Altın`);
      }
      if (unlockedCarNames.length > 0) {
        summaryParts.push(unlockedCarNames.join(', '));
      }

      return {
        success: true,
        outcome: {
          orderId: `diamond_${tierId}_${Date.now()}`,
          title: `1× ${crateSpec.title}`,
          rewardSummary:
            summaryParts.join(' · ') ||
            `${crateSpec.diamondSinglePrice} Elmas ile açıldı`,
          crateTierId: tierId,
          crateImageUrl: crateSpec.imageUrl,
          crateTitle: crateSpec.title,
          lootItems,
          creditedGoldTotal,
          unlockedCarNames,
        },
      };
    },
    [],
  );

  const handleWatchAdDoubleGold = useCallback(() => {
    openRewardedAd({
      kind: 'double_run_gold',
      amount: statsRef.current.runGold,
    });
  }, [openRewardedAd]);

  const handleWatchAdTopUpGold = useCallback(
    (amount: number, targetLabel: string) => {
      openRewardedAd({ kind: 'upgrade_topup', amount, targetLabel });
    },
    [openRewardedAd],
  );

  const handleRentCar = useCallback(
    (carId: CarModelId, carName: string) => {
      if (CAR_MODELS.find((m) => m.id === carId)?.priceDiamonds) return;
      openRewardedAd({ kind: 'rent_car', carId, carName });
    },
    [openRewardedAd],
  );

  const handleWatchAdDoubleStreak = useCallback(
    (day: number, amount: number) => {
      openRewardedAd({ kind: 'daily_streak_double', day, amount });
    },
    [openRewardedAd],
  );

  const showcaseCarConfig = useMemo(
    () => ({
      modelId: carModel,
      colorId: carColor,
      wheelConfig: carWheels[carModel],
      customConfig: carCustom[carModel],
      licensePlate,
    }),
    [carModel, carColor, carWheels, carCustom, licensePlate],
  );

  const streakStatus = useMemo(
    () => adManager.getStreakStatus(),
    // Re-evaluate only when ad state changes or user opens/closes wheel or switches phases
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [adState, phase, dailyWheelOpen],
  );
  const freeWheelAvailableToday = useMemo(
    () => adManager.isFreeWheelAvailableToday(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [adState, phase, dailyWheelOpen],
  );
  const extraWheelAdRemainingToday = useMemo(
    () => adManager.getExtraWheelAdsRemainingToday(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [adState, phase, dailyWheelOpen],
  );
  const extraWheelAdAvailableToday = extraWheelAdRemainingToday > 0;
  const dailyRewardAvailable =
    freeWheelAvailableToday || streakStatus.availableToday;

  const handleSelectGameMode = useCallback((mode: GameModeId) => {
    setGameMode(mode);
    engineRef.current?.setGameMode(mode);
  }, []);

  const hideUiUnderIntro = showIntro && !introFading;

  return (
    <main
      className={`relative h-dvh w-screen overflow-hidden ${showIntro ? 'bg-black' : 'bg-zinc-950'} ${phase === 'playing' || phase === 'garage' ? 'touch-none' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onWheel={handleWheel}
    >
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full touch-none"
        aria-label="3D Araba Sürüş Sahnesi"
      />

      {engineError && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#090a0f]/96 p-5 text-center"
        >
          <div className="ug-cut ug-sheet w-full max-w-sm border p-5">
            <h2 className="font-display italic text-lg font-extrabold uppercase text-orange-400">
              3D Sahne Başlatılamadı
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-300">
              {engineError}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ug-cut ug-btn-fire mt-4 min-h-11 w-full cursor-pointer px-4 py-2.5 font-display italic text-sm font-extrabold uppercase tracking-wider active:scale-95"
            >
              Yeniden Dene
            </button>
          </div>
        </div>
      )}

      {!hideUiUnderIntro && (
        <SpeedLinesOverlay
          active={phase === 'playing'}
          hudStore={hudStore}
        />
      )}

      {!hideUiUnderIntro && (
        <HoldThrottleIndicator
          ref={holdIndicatorRef}
          active={phase === 'playing'}
          hudStore={hudStore}
          nitroBurst={phase === 'playing' ? nitroBurst : null}
        />
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[8] transition-opacity duration-300"
        style={{
          opacity: impactFlash > 0 ? Math.min(1, impactFlash * 0.9) : 0,
          background:
            'radial-gradient(circle at 50% 48%, rgba(225, 29, 72, 0) 44%, rgba(225, 29, 72, 0.52) 100%)',
        }}
      />

      {!hideUiUnderIntro && (
        <GameHud
        phase={phase}
        gameMode={gameMode}
        showGameOverModal={showGameOverModal}
        stats={stats}
        hudStore={hudStore}
        goldCoins={goldCoins}
        diamonds={diamonds}
        unlockedCars={unlockedCars}
        carUpgrades={carUpgrades}
        powerUpUpgrades={powerUpUpgrades}
        unlockedWheelStyles={unlockedWheelStyles}
        carWheels={carWheels}
        unlockedBodyKits={unlockedBodyKits}
        unlockedSpoilers={unlockedSpoilers}
        unlockedLiveries={unlockedLiveries}
        carCustom={carCustom}
        visualUnlocks={visualUnlocks}
        playerLevel={playerLevel}
        missions={missions}
        muted={muted}
        musicState={musicState}
        carModel={carModel}
        carColor={carColor}
        licensePlate={licensePlate}
        cameraMode={cameraMode}
        garageMenuCollapsed={garageMenuCollapsed}
        garageBrightMode={garageBrightMode}
        showSteerHint={showSteerHint}
        callout={callout}
        onSelectGameMode={handleSelectGameMode}
        onStart={handleStart}
        onOpenGarage={handleOpenGarage}
        onToggleGarageMenu={handleToggleGarageMenu}
        onToggleGarageLight={handleToggleGarageLight}
        onTogglePause={handleTogglePause}
        onReturnMenu={handleReturnMenu}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onSelectModel={handleSelectModel}
        onUnlockCar={handleUnlockCar}
        onUpgradePart={handleUpgradePart}
        onUpgradePowerUp={handleUpgradePowerUp}
        onClaimMission={handleClaimMission}
        onClaimAchievement={handleClaimAchievement}
        onClaimAllRewards={handleClaimAllRewards}
        onRefreshMissions={handleRefreshMissions}
        onEquipWheelStyle={handleEquipWheelStyle}
        onUnlockWheelStyle={handleUnlockWheelStyle}
        onSelectWheelColor={handleSelectWheelColor}
        onPreviewWheel={handlePreviewWheel}
        onEquipBodyKit={handleEquipBodyKit}
        onUnlockBodyKit={handleUnlockBodyKit}
        onEquipSpoiler={handleEquipSpoiler}
        onUnlockSpoiler={handleUnlockSpoiler}
        onEquipLivery={handleEquipLivery}
        onUnlockLivery={handleUnlockLivery}
        onPreviewCustom={handlePreviewCustom}
        onEquipVisualItem={handleEquipVisualItem}
        onUnlockVisualItem={handleUnlockVisualItem}
        onGarageEffectPreview={handleGarageEffectPreview}
        onGarageCameraFocus={handleGarageCameraFocus}
        onSelectColor={handleSelectColor}
        onChangeLicensePlate={handleChangeLicensePlate}
        onSelectCamera={handleSelectCamera}
        onToggleCamera={handleToggleCamera}
        onNitroToggle={handleNitroToggle}
        adFreePurchased={adState.adFreePurchased}
        freeWheelAvailable={dailyRewardAvailable}
        streakDay={streakStatus.activeStreakCount}
        revivedThisRun={revivedThisRun}
        diamondReviveCost={diamondReviveCost}
        onDiamondRevive={handleDiamondRevive}
        runGoldDoubled={runGoldDoubled}
        onOpenLeaderboard={handleOpenLeaderboard}
        onOpenProfile={handleOpenOwnProfile}
        onOpenDailyWheel={handleOpenDailyWheel}
        onOpenStore={handleOpenStore}
        onOpenSettings={handleOpenSettings}
        onWatchAdRevive={handleWatchAdRevive}
        onWatchAdDoubleGold={handleWatchAdDoubleGold}
        onWatchAdTopUpGold={handleWatchAdTopUpGold}
        onRentCar={handleRentCar}
        careerProgress={careerProgress}
        lastCareerOutcome={lastCareerOutcome}
        onOpenCareerMap={handleOpenCareerMap}
        onStartCareerLevel={handleStartCareerLevel}
        claimedLevelRewards={claimedLevelRewards}
        unlockedCarColors={unlockedCarColors}
        steeringMode={steeringSettings.mode}
        onOpenLevelRoad={handleOpenLevelRoad}
      />
      )}

      {levelRoadOpen && (
        <LevelRoadModal
          open={levelRoadOpen}
          playerLevel={playerLevel}
          claimedLevels={claimedLevelRewards}
          focusLevel={levelRoadFocusLevel}
          onClose={handleCloseLevelRoad}
          onClaimLevel={handleClaimLevelRoad}
          onClaimAll={handleClaimAllLevelRoad}
        />
      )}

      {activeLevelUp && (
        <LevelUpCelebrationOverlay
          event={activeLevelUp}
          inDriveMode={phase === 'playing'}
          onDismiss={handleDismissLevelUp}
          onOpenLevelRoad={handleOpenLevelRoadFromCelebration}
        />
      )}

      {careerMapOpen && (
        <CareerMapModal
          open={careerMapOpen}
          progress={careerProgress}
          goldCoins={goldCoins}
          onClose={handleCloseCareerMap}
          onStartLevel={handleStartCareerLevel}
          onClaimStarChest={handleClaimCareerStarChest}
        />
      )}

      {levelRoadCrateSession && (
        <CrateOpeningCeremony
          title={levelRoadCrateSession.title}
          subtitle={levelRoadCrateSession.subtitle}
          rewardSummary={levelRoadCrateSession.rewardSummary}
          crateTierId={levelRoadCrateSession.crateTierId}
          crateImageUrl={levelRoadCrateSession.crateImageUrl}
          crateTitle={levelRoadCrateSession.crateTitle}
          lootItems={levelRoadCrateSession.lootItems}
          unlockedCarNames={levelRoadCrateSession.unlockedCarNames}
          showcaseCar={showcaseCarConfig}
          animateCrate
          onOpenGarage={() => {
            setLevelRoadCrateSession(null);
            setLevelRoadOpen(false);
            setCareerMapOpen(false);
            launchGarage();
          }}
          onClose={() => setLevelRoadCrateSession(null)}
        />
      )}

      {leaderboardOpen && (
        <LeaderboardModal
          open={leaderboardOpen}
          currentUser={currentUser}
          playerLevel={playerLevel}
          carModel={carModel}
          licensePlate={licensePlate}
          onSelectDriver={handleSelectLeaderboardDriver}
          onClose={handleCloseLeaderboard}
        />
      )}

      {profileTarget && (
        <DriverProfileModal
          open={Boolean(profileTarget)}
          targetUid={profileTarget.uid}
          fallbackEntry={profileTarget.fallbackEntry}
          currentUser={currentUser}
          selfProfile={selfDriverProfile}
          onOpenGarage={() => {
            setProfileTarget(null);
            setLeaderboardOpen(false);
            launchGarage();
          }}
          onClose={handleCloseProfile}
        />
      )}

      {dailyWheelOpen && (
        <DailyWheelModal
          open={dailyWheelOpen}
          freeAvailable={freeWheelAvailableToday}
          extraAdAvailable={extraWheelAdAvailableToday}
          extraAdRemaining={extraWheelAdRemainingToday}
          streakStatus={streakStatus}
          onSpinFree={handleSpinFreeWheel}
          onWatchAdForExtraSpin={handleWatchAdForExtraSpin}
          onClaimSlice={handleClaimWheelSlice}
          onClaimStreakFree={handleClaimStreakFree}
          onWatchAdDoubleStreak={handleWatchAdDoubleStreak}
          onClose={handleCloseDailyWheel}
        />
      )}

      {adNotice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-5 z-[95] -translate-x-1/2 rounded-xl border border-amber-400/35 bg-zinc-950/95 px-4 py-2.5 text-center text-xs font-semibold text-amber-200 shadow-2xl"
        >
          {adNotice}
        </div>
      )}

      {storeOpen && (
        <StoreModal
          open={storeOpen}
          initialTab={storeInitialTab}
          goldCoins={goldCoins}
          diamonds={diamonds}
          adFreePurchased={adState.adFreePurchased}
          entitlements={storeEntitlements}
          currentUser={currentUser}
          showcaseCar={showcaseCarConfig}
          onFulfillPurchase={handleFulfillStorePurchase}
          onExchangeDiamondsForGold={(diamondCost, goldAmount) => {
            const res = engineRef.current?.exchangeDiamondsForGold(
              diamondCost,
              goldAmount,
            );
            if (res?.ok) {
              triggerNativeHaptic('reward');
              return res;
            }
            return { ok: false, diamonds, goldCoins };
          }}
          onRedeemPromoCode={handleRedeemPromoCode}
          onOpenCrateWithDiamonds={handleOpenCrateWithDiamonds}
          runBoosters={runBoosters}
          inActiveRun={phase === 'playing' || phase === 'paused'}
          onBuyRunBoosterWithDiamonds={(boosterId: RunBoosterId, diamondCost: number) => {
            const res = engineRef.current?.activateRunBooster(
              boosterId,
              diamondCost,
            );
            if (res) {
              setRunBoosters(res.state);
              if (res.ok) {
                triggerNativeHaptic('reward');
              }
              return {
                ok: res.ok,
                alreadyArmed: res.alreadyArmed,
                diamonds: res.diamonds,
              };
            }
            return { ok: false, diamonds };
          }}
          onWatchAdForRunBooster={(boosterId: RunBoosterId) => {
            openRewardedAd({ kind: 'run_booster', boosterId });
          }}
          onRestorePurchases={handleRestorePurchases}
          onOpenGarageFromStore={launchGarage}
          onClose={handleCloseStore}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          open={settingsOpen}
          audioSettings={audioSettings}
          hapticsEnabled={hapticsEnabled}
          steeringSettings={steeringSettings}
          notificationSettings={notificationSettings}
          onChangeSfxVolume={handleChangeSfxVolume}
          onPreviewSfxVolume={handlePreviewSfxVolume}
          onChangeMusicVolume={handleChangeMusicVolume}
          onToggleMute={handleToggleMute}
          onToggleHaptics={handleToggleHaptics}
          onChangeSteeringSettings={handleChangeSteeringSettings}
          onCalibrateTilt={handleCalibrateTilt}
          onChangeNotificationSettings={setNotificationSettings}
          onClose={handleCloseSettings}
        />
      )}

      {!hideUiUnderIntro && <OfflineIndicator />}

      {showIntro && (
        <IntroSplashVideo
          engineReady={engineReady}
          onPlaybackStarted={handleIntroPlaybackStarted}
          onFadeStart={handleIntroFadeStart}
          onComplete={handleIntroComplete}
        />
      )}
    </main>
  );
}
