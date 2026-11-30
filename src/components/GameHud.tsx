import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CarFront,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Disc3,
  Eye,
  EyeOff,
  Flag,
  Flame,
  Fuel,
  Gauge,
  Gem,
  Gift,
  HeartPulse,
  Home,
  Layers,
  Lock,
  Map,
  Medal,
  Palette,
  Pause,
  Play,
  PlayCircle,
  Plus,
  RotateCcw,
  Settings,
  ShoppingBag,
  Star,
  Timer,
  Trophy,
  Unlock,
  Wrench,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { StoreTabId } from './StoreModal';
import { MusicPlayerState } from '../game/audioEngine';
import {
  CAREER_CHAPTERS,
  CAREER_STAR_CHESTS,
  CareerProgressSnapshot,
  CareerRunOutcome,
  TOTAL_CAREER_LEVELS,
} from '../game/careerLevels';
import { HudStatsStore } from '../game/hudStore';
import { getUnclaimedLevelRewardsCount } from '../game/levelRoad';
import {
  DriverLevelEmblem,
  SegmentedXpBar,
  UpgradeLevelMeter,
} from './DriverLevelEmblem';
import {
  LiveBottomTelemetry,
  LiveHeaderStats,
  LiveModeTelemetry,
  LiveRampageVignette,
  LiveResumeOverlay,
} from './LiveDrivingHud';
import { GarageView } from './GarageView';
import { AchievementsPanel } from './AchievementsPanel';
import {
  AchievementCategory,
  BODY_KITS,
  BodyKitId,
  CAMERA_MODES,
  CameraMode,
  CAR_COLORS,
  CAR_MODELS,
  CarColorId,
  CarCustomConfig,
  CarModelId,
  CarUpgradeKey,
  CarUpgrades,
  CarWheelConfig,
  DRIFT_SMOKES,
  FloatingCallout,
  GAME_MODES,
  GameModeId,
  GamePhase,
  GarageCameraFocus,
  getDefaultCustomForCar,
  getDefaultWheelForCar,
  getDriverRankTier,
  getNitroDurationSec,
  getTuningClassForUpgrades,
  HEADLIGHTS,
  HudStats,
  ITEM_RARITY_META,
  ItemRarity,
  LIVERIES,
  LiveryId,
  MAX_POWERUP_UPGRADE_LEVEL,
  MAX_UPGRADE_LEVEL,
  MIRROR_CHARMS,
  MissionsSnapshot,
  NITRO_FLAMES,
  PAINT_FINISHES,
  PLATE_STYLES,
  PlayerLevelInfo,
  POWERUP_SPECS,
  PowerUpId,
  PowerUpUpgrades,
  PowerUpUpgradeTrack,
  ROOF_HATS,
  SPOILERS,
  SpoilerId,
  STEERING_WHEELS,
  SteeringControlMode,
  UNDERGLOWS,
  UPGRADE_COSTS,
  UPGRADE_SPECS,
  VisualCategory,
  VisualUnlocks,
  WHEEL_COLORS,
  WHEEL_STYLES,
  WheelColorId,
  WheelStyleId,
} from '../types/game';

interface GameHudProps {
  phase: GamePhase;
  gameMode: GameModeId;
  showGameOverModal: boolean;
  stats: HudStats;
  hudStore: HudStatsStore;
  goldCoins: number;
  diamonds: number;
  unlockedCars: CarModelId[];
  carUpgrades: Record<CarModelId, CarUpgrades>;
  powerUpUpgrades: PowerUpUpgrades;
  unlockedWheelStyles: WheelStyleId[];
  carWheels: Record<CarModelId, CarWheelConfig>;
  unlockedBodyKits: BodyKitId[];
  unlockedSpoilers: SpoilerId[];
  unlockedLiveries: LiveryId[];
  carCustom: Record<CarModelId, CarCustomConfig>;
  visualUnlocks: VisualUnlocks;
  playerLevel: PlayerLevelInfo;
  missions: MissionsSnapshot;
  muted: boolean;
  musicState: MusicPlayerState;
  carModel: CarModelId;
  carColor: CarColorId;
  licensePlate: string;
  cameraMode: CameraMode;
  garageMenuCollapsed: boolean;
  garageBrightMode: boolean;
  showSteerHint: boolean;
  callout: FloatingCallout | null;
  onSelectGameMode: (mode: GameModeId) => void;
  onStart: () => void;
  onOpenGarage: () => void;
  onToggleGarageMenu: () => void;
  onToggleGarageLight: () => void;
  onTogglePause: () => void;
  onReturnMenu: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onSelectModel: (id: CarModelId) => void;
  onUnlockCar: (id: CarModelId) => void;
  onUpgradePart: (carId: CarModelId, part: CarUpgradeKey) => void;
  onUpgradePowerUp: (id: PowerUpId, track: PowerUpUpgradeTrack) => void;
  onClaimMission: (missionId: string) => void;
  onClaimAchievement: (achievementId: string) => void;
  onClaimAllRewards: (scope: 'missions' | 'achievements' | 'all') => void;
  onRefreshMissions?: () => void;
  onEquipWheelStyle: (carId: CarModelId, styleId: WheelStyleId) => void;
  onUnlockWheelStyle: (styleId: WheelStyleId, equipToCarId: CarModelId) => void;
  onSelectWheelColor: (carId: CarModelId, colorId: WheelColorId) => void;
  onPreviewWheel: (styleId: WheelStyleId, colorId: WheelColorId) => void;
  onEquipBodyKit: (carId: CarModelId, kitId: BodyKitId) => void;
  onUnlockBodyKit: (kitId: BodyKitId, equipToCarId: CarModelId) => void;
  onEquipSpoiler: (carId: CarModelId, spoilerId: SpoilerId) => void;
  onUnlockSpoiler: (spoilerId: SpoilerId, equipToCarId: CarModelId) => void;
  onEquipLivery: (carId: CarModelId, liveryId: LiveryId) => void;
  onUnlockLivery: (liveryId: LiveryId, equipToCarId: CarModelId) => void;
  onPreviewCustom: (config: CarCustomConfig) => void;
  onEquipVisualItem: (
    carId: CarModelId,
    category: VisualCategory,
    itemId: string,
  ) => void;
  onUnlockVisualItem: (
    category: VisualCategory,
    itemId: string,
    equipToCarId: CarModelId,
  ) => void;
  onGarageEffectPreview: (mode: 'none' | 'nitro' | 'smoke') => void;
  onGarageCameraFocus: (focus: GarageCameraFocus) => void;
  onSelectColor: (id: CarColorId) => void;
  onChangeLicensePlate: (text: string) => void;
  onSelectCamera: (mode: CameraMode) => void;
  onToggleCamera: () => void;
  onNitroToggle: (x?: number, y?: number) => void;
  adFreePurchased: boolean;
  freeWheelAvailable: boolean;
  streakDay: number;
  revivedThisRun: boolean;
  diamondReviveCost: number;
  runGoldDoubled: boolean;
  onOpenLeaderboard: () => void;
  onOpenDailyWheel: () => void;
  onOpenStore: (tab?: StoreTabId) => void;
  onOpenSettings: () => void;
  onWatchAdRevive: () => void;
  onDiamondRevive: () => void;
  onWatchAdDoubleGold: () => void;
  onWatchAdTopUpGold: (amount: number, targetLabel: string) => void;
  onRentCar: (carId: CarModelId, carName: string) => void;
  careerProgress: CareerProgressSnapshot;
  lastCareerOutcome: CareerRunOutcome | null;
  onOpenCareerMap: () => void;
  onStartCareerLevel: (levelId: number) => void;
  claimedLevelRewards: number[];
  unlockedCarColors: CarColorId[];
  steeringMode: SteeringControlMode;
  onOpenLevelRoad: (focusLevel?: number) => void;
}

function formatTimeUntilMidnight(): string {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0,
  );
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime());
  const totalMin = Math.floor(diffMs / 60_000);
  if (totalMin < 1) return '< 1 dk';
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours <= 0) return `${mins} dk`;
  return `${hours} sa ${String(mins).padStart(2, '0')} dk`;
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export const GameHud: React.FC<GameHudProps> = React.memo(({
  phase,
  gameMode,
  showGameOverModal,
  stats,
  hudStore,
  goldCoins,
  diamonds,
  unlockedCars,
  carUpgrades,
  powerUpUpgrades,
  unlockedWheelStyles,
  carWheels,
  unlockedBodyKits,
  unlockedSpoilers,
  unlockedLiveries,
  carCustom,
  visualUnlocks,
  playerLevel,
  missions,
  muted,
  musicState,
  carModel,
  carColor,
  licensePlate,
  cameraMode,
  garageMenuCollapsed,
  garageBrightMode,
  showSteerHint,
  callout,
  onSelectGameMode,
  onStart,
  onOpenGarage,
  onToggleGarageMenu,
  onToggleGarageLight,
  onTogglePause,
  onReturnMenu,
  onToggleMute,
  onToggleMusic,
  onSelectModel,
  onUnlockCar,
  onUpgradePart,
  onUpgradePowerUp,
  onClaimMission,
  onClaimAchievement,
  onClaimAllRewards,
  onRefreshMissions,
  onEquipWheelStyle,
  onUnlockWheelStyle,
  onSelectWheelColor,
  onPreviewWheel,
  onEquipBodyKit,
  onUnlockBodyKit,
  onEquipSpoiler,
  onUnlockSpoiler,
  onEquipLivery,
  onUnlockLivery,
  onPreviewCustom,
  onEquipVisualItem,
  onUnlockVisualItem,
  onGarageEffectPreview,
  onGarageCameraFocus,
  onSelectColor,
  onChangeLicensePlate,
  onSelectCamera,
  onToggleCamera,
  onNitroToggle,
  adFreePurchased,
  freeWheelAvailable,
  streakDay,
  revivedThisRun,
  diamondReviveCost,
  runGoldDoubled,
  onOpenLeaderboard,
  onOpenDailyWheel,
  onOpenStore,
  onOpenSettings,
  onWatchAdRevive,
  onDiamondRevive,
  onWatchAdDoubleGold,
  onWatchAdTopUpGold,
  onRentCar,
  careerProgress,
  lastCareerOutcome,
  onOpenCareerMap,
  onStartCareerLevel,
  claimedLevelRewards,
  unlockedCarColors,
  steeringMode,
  onOpenLevelRoad,
}) => {
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [dailyCountdown, setDailyCountdown] = useState<string>(() =>
    formatTimeUntilMidnight(),
  );

  const unclaimedLevelRewardsCount = useMemo(
    () => getUnclaimedLevelRewardsCount(playerLevel.level, claimedLevelRewards),
    [playerLevel.level, claimedLevelRewards],
  );

  useEffect(() => {
    if (!missionsOpen) return;
    setDailyCountdown(formatTimeUntilMidnight());
    onRefreshMissions?.();
    const timer = window.setInterval(() => {
      setDailyCountdown(formatTimeUntilMidnight());
      onRefreshMissions?.();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [missionsOpen, onRefreshMissions]);

  const [missionsTab, setMissionsTab] = useState<'missions' | 'achievements'>(
    'missions',
  );
  const [achCategory, setAchCategory] = useState<'all' | AchievementCategory>(
    'all',
  );

  const isPlaying = phase === 'playing';
  const activeModel = useMemo(
    () => CAR_MODELS.find((m) => m.id === carModel) || CAR_MODELS[0],
    [carModel],
  );
  const playerRankTier = useMemo(
    () => getDriverRankTier(playerLevel.level),
    [playerLevel.level],
  );
  const unlockedAchCount = useMemo(
    () => missions.achievements.filter((a) => a.unlocked).length,
    [missions.achievements],
  );
  const totalAchCount = missions.achievements.length;
  const activeCameraLabel = useMemo(
    () => CAMERA_MODES.find((c) => c.id === cameraMode)?.label ?? 'Takip',
    [cameraMode],
  );
  const activeColorOpt = useMemo(
    () => CAR_COLORS.find((c) => c.id === carColor) || CAR_COLORS[0],
    [carColor],
  );
  const activeColorSwatch = activeColorOpt.swatch;

  if (phase === 'garage') {
    return (
      <GarageView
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
        muted={muted}
        carModel={carModel}
        carColor={carColor}
        licensePlate={licensePlate}
        cameraMode={cameraMode}
        garageMenuCollapsed={garageMenuCollapsed}
        garageBrightMode={garageBrightMode}
        unlockedCarColors={unlockedCarColors}
        onStart={onStart}
        onReturnMenu={onReturnMenu}
        onToggleGarageMenu={onToggleGarageMenu}
        onToggleMute={onToggleMute}
        onToggleGarageLight={onToggleGarageLight}
        onOpenStore={onOpenStore}
        onSelectModel={onSelectModel}
        onUnlockCar={onUnlockCar}
        onUpgradePart={onUpgradePart}
        onUpgradePowerUp={onUpgradePowerUp}
        onEquipWheelStyle={onEquipWheelStyle}
        onUnlockWheelStyle={onUnlockWheelStyle}
        onSelectWheelColor={onSelectWheelColor}
        onPreviewWheel={onPreviewWheel}
        onEquipBodyKit={onEquipBodyKit}
        onUnlockBodyKit={onUnlockBodyKit}
        onEquipSpoiler={onEquipSpoiler}
        onUnlockSpoiler={onUnlockSpoiler}
        onEquipLivery={onEquipLivery}
        onUnlockLivery={onUnlockLivery}
        onPreviewCustom={onPreviewCustom}
        onEquipVisualItem={onEquipVisualItem}
        onUnlockVisualItem={onUnlockVisualItem}
        onGarageEffectPreview={onGarageEffectPreview}
        onGarageCameraFocus={onGarageCameraFocus}
        onSelectColor={onSelectColor}
        onChangeLicensePlate={onChangeLicensePlate}
        onSelectCamera={onSelectCamera}
        onWatchAdTopUpGold={onWatchAdTopUpGold}
        onRentCar={onRentCar}
        onOpenLevelRoad={onOpenLevelRoad}
      />
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Animated Geometric Triangle Edge Vignette during Lightning / Rampage Mode */}
      {isPlaying && <LiveRampageVignette hudStore={hudStore} />}

      {/* Slim Unified Top Bar + Dedicated Non-Overlapping Telemetry Stack */}
      <div className="flex flex-col">
        <header
          className="relative flex items-start justify-between gap-2 bg-gradient-to-b from-black/88 via-black/42 to-transparent px-3 pb-3 sm:gap-3 sm:px-6 sm:pb-4"
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
        >
          {/* Left Zone */}
          {phase !== 'menu' ? (
            <LiveHeaderStats hudStore={hudStore} />
          ) : (
            <div className="pointer-events-auto flex min-w-0 flex-1 flex-col items-start gap-1.5 sm:flex-initial sm:flex-row sm:items-center sm:gap-2">
              <button
                type="button"
                onClick={() => onOpenLevelRoad()}
                onPointerDown={(e) => e.stopPropagation()}
                title="Seviye Yolu (1–100) ve Ödüller"
                className={`ug-cut group relative flex min-w-0 w-full sm:w-fit max-w-full items-center gap-2 sm:gap-2.5 overflow-hidden border ${
                  unclaimedLevelRewardsCount > 0
                    ? 'border-orange-400/85 shadow-[0_0_20px_rgba(249,115,22,0.34)]'
                    : 'border-white/14'
                } bg-[#0c0f18]/95 pl-2.5 pr-2 py-1.5 sm:px-3 sm:py-2 text-left transition-colors hover:border-orange-500/60 hover:bg-[#131826] cursor-pointer shadow-xl`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-rose-500 to-orange-500"
                />
                <DriverLevelEmblem level={playerLevel.level} size="md" className="!h-9 !w-9 sm:!h-10 sm:!w-10" />
                <div className="flex min-w-0 flex-1 flex-col gap-1 overflow-hidden sm:min-w-[148px]">
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <span
                      className={`min-w-0 flex-1 truncate font-display italic text-[11px] sm:text-xs font-bold uppercase tracking-wide ${playerRankTier.textClass}`}
                    >
                      {playerLevel.rankTitle}
                    </span>
                    <span className="hidden sm:inline font-mono-num text-[11px] font-bold text-orange-300 whitespace-nowrap shrink-0">
                      SV.{playerLevel.level}
                    </span>
                  </div>
                  <SegmentedXpBar
                    level={playerLevel.level}
                    progressRatio={playerLevel.progressRatio}
                    segments={6}
                    heightClass="h-1.5"
                  />
                </div>
                {unclaimedLevelRewardsCount > 0 && (
                  <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-[5px] border border-orange-300/60 ug-btn-fire px-1.5 text-[11px] font-extrabold leading-none text-white font-mono-num shadow-md">
                    <Gift className="h-3 w-3 shrink-0" />
                    <span>{unclaimedLevelRewardsCount}</span>
                  </span>
                )}
                <ChevronRight className="hidden sm:block h-4 w-4 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-300 shrink-0" />
              </button>

              {stats.bestScore > 0 && (
                <div className="ug-cut-sm inline-flex shrink-0 items-center gap-1.5 border border-orange-500/30 bg-[#0c0f18]/94 px-2.5 py-1 shadow-lg sm:px-3 sm:py-2">
                  <span className="font-display text-[10px] font-bold tracking-wider uppercase leading-none text-zinc-400">
                    REKOR
                  </span>
                  <span className="font-mono-num text-xs font-extrabold leading-none text-orange-300">
                    {stats.bestScore.toLocaleString('tr-TR')}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Right Zone: Clean Single-Row Action Strip */}
          <div className="pointer-events-auto relative flex items-center gap-1 sm:gap-2 shrink-0">
            {phase === 'menu' && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenStore('gold')}
                  onPointerDown={(e) => e.stopPropagation()}
                  title="Elmas Bakiyesi · Altın Takas Et"
                  className="ug-cut-sm flex h-10 sm:h-11 items-center gap-1 border border-cyan-400/40 bg-[#0a1420]/94 px-2 sm:px-3 text-xs sm:text-sm font-bold text-cyan-200 font-mono-num transition-colors hover:border-cyan-300 hover:bg-[#0f1d2e] cursor-pointer shadow-lg"
                >
                  <Gem className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-cyan-400 shrink-0" />
                  <span>{diamonds.toLocaleString('tr-TR')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenStore('gold')}
                  onPointerDown={(e) => e.stopPropagation()}
                  title="Altın ve Kasa Marketini Aç"
                  className="ug-cut-sm group flex h-10 sm:h-11 items-center gap-1 sm:gap-1.5 border border-amber-400/35 bg-[#0c0f18]/94 pl-2 pr-1 sm:pl-3 sm:pr-2 text-xs sm:text-sm font-bold text-amber-300 font-mono-num transition-colors hover:border-orange-400/75 hover:bg-[#131826] cursor-pointer shadow-lg"
                >
                  <Coins className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-400 shrink-0" />
                  <span>{goldCoins.toLocaleString('tr-TR')}</span>
                  <span className="ug-cut-sm ml-0.5 flex h-6 w-6 items-center justify-center ug-btn-fire text-white shrink-0">
                    <Plus className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                </button>
              </>
            )}

            {(isPlaying || phase === 'paused') && (
              <button
                type="button"
                onClick={onToggleCamera}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label="Kamera Açısını Değiştir"
                title="Kamera Açısı (C)"
                className="ug-cut-sm ug-btn-metal flex h-11 w-11 sm:w-auto items-center justify-center gap-1.5 sm:px-3.5 font-display text-xs font-bold uppercase tracking-wide whitespace-nowrap cursor-pointer"
              >
                <Camera className="h-5 w-5 sm:h-4 sm:w-4 text-orange-400 shrink-0" />
                <span className="hidden sm:inline">{activeCameraLabel}</span>
              </button>
            )}

            {!isPlaying && (
              <button
                type="button"
                onClick={onOpenSettings}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label="Ayarlar"
                title="Ayarlar"
                className="ug-cut-sm ug-btn-metal flex h-11 w-11 items-center justify-center cursor-pointer"
              >
                <Settings className="h-5 w-5 sm:h-4.5 sm:w-4.5 text-zinc-200" />
              </button>
            )}

            {(isPlaying || phase === 'paused') && (
              <button
                type="button"
                onClick={onTogglePause}
                aria-label={phase === 'paused' ? 'Devam Et' : 'Duraklat'}
                className="ug-cut-sm ug-btn-metal flex h-11 w-11 items-center justify-center cursor-pointer"
              >
                {phase === 'paused' ? (
                  <Play className="h-5 w-5 sm:h-4.5 sm:w-4.5 text-orange-400" />
                ) : (
                  <Pause className="h-5 w-5 sm:h-4.5 sm:w-4.5 text-zinc-100" />
                )}
              </button>
            )}
          </div>
        </header>

        {/* Dedicated Non-Overlapping Live Mode Telemetry + Road/Curve Banner + Bonus Callout */}
        {isPlaying && (
          <div className="pointer-events-none flex flex-col items-center gap-1.5 px-3 pt-0.5">
            <LiveModeTelemetry hudStore={hudStore} />

            {/* Floating Bonus Callout — Stacked cleanly below active telemetry so it never overlaps */}
            {callout && (
              <div
                key={callout.id}
                className="animate-callout w-full max-w-[min(92vw,360px)] px-2 pt-1 text-center"
              >
                <div
                  className={`flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 font-display text-sm font-bold leading-snug tracking-wide [text-shadow:0_2px_8px_rgba(0,0,0,0.95)] break-words sm:text-xl ${
                    callout.tone === 'amber'
                      ? 'text-amber-300'
                      : callout.tone === 'cyan'
                        ? 'text-sky-300'
                        : callout.tone === 'emerald'
                          ? 'text-emerald-300'
                          : 'text-rose-400'
                  }`}
                >
                  <span>{callout.text}</span>
                  {callout.points && (
                    <span className="font-mono-num text-white">
                      {callout.points}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MAIN MENU — Underground Street Command Deck */}
      {phase === 'menu' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto mx-auto w-full sm:mb-5 sm:w-[min(94vw,610px)]"
        >
          <div
            className="ug-sheet overflow-hidden rounded-t-2xl border-t sm:ug-cut sm:rounded-none sm:border"
            style={{
              paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
            }}
          >
            {/* Street Hazard + Live XP Hairline along top edge */}
            <div className="relative h-1.5 w-full bg-white/8">
              <div
                className="h-full bg-gradient-to-r from-rose-600 via-orange-500 to-amber-400 transition-all duration-300"
                style={{
                  width: `${Math.max(4, Math.round(playerLevel.progressRatio * 100))}%`,
                }}
              />
            </div>

            <div className="flex flex-col gap-3 px-4 pt-3.5 pb-1 sm:p-5">
              {/* Row 1: Active Underground Street Vehicle Plate */}
              <button
                type="button"
                onClick={onOpenGarage}
                className="ug-cut-sm ug-card group flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:border-orange-500/45 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="ug-cut-sm h-5 w-5 border border-white/35 shrink-0 shadow-inner"
                    style={{ backgroundColor: activeColorSwatch }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-display italic text-base sm:text-[15px] font-extrabold uppercase tracking-wide text-white group-hover:text-orange-300 transition-colors">
                        {activeModel.name}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-400">
                      <span className="inline-flex items-center overflow-hidden rounded-[3px] border border-white/25 bg-zinc-100 text-[9px] font-extrabold text-zinc-950">
                        <span className="bg-blue-700 px-1 py-0.5 text-white">
                          TR
                        </span>
                        <span className="px-1.5 py-0.5 font-display tracking-wider uppercase">
                          {licensePlate}
                        </span>
                      </span>
                      <span className="font-display text-[11px] font-semibold tracking-wider text-orange-300/90 uppercase">
                        Atölye &amp; Modifiye
                      </span>
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-400 shrink-0" />
              </button>

              {/* Row 2: Underground Street Career Strip (100 Levels, 300 Stars) */}
              {(() => {
                const activeChapter =
                  CAREER_CHAPTERS.find(
                    (c) =>
                      careerProgress.highestUnlockedLevel >= c.startLevel &&
                      careerProgress.highestUnlockedLevel <= c.endLevel,
                  ) || CAREER_CHAPTERS[0];
                const claimableChestCount = CAREER_STAR_CHESTS.filter(
                  (c) =>
                    careerProgress.totalStars >= c.starsRequired &&
                    !careerProgress.claimedChests.includes(c.starsRequired),
                ).length;
                return (
                  <button
                    type="button"
                    onClick={onOpenCareerMap}
                    className="ug-cut group relative flex min-h-[52px] w-full items-center justify-between gap-2.5 border border-orange-500/40 bg-gradient-to-r from-rose-950/60 via-[#151926] to-[#10141f] px-3.5 py-2.5 text-left transition-all hover:border-orange-400/75 active:scale-[0.99] cursor-pointer"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-rose-500 to-orange-400"
                    />
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="ug-cut-sm flex h-9 w-9 shrink-0 items-center justify-center border border-orange-400/45 bg-orange-500/18 text-orange-300">
                        <Map className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-display italic text-sm font-extrabold uppercase tracking-wide text-white">
                            Sokak Kariyeri
                          </span>
                          <span className="ug-skew bg-orange-500/25 px-2 py-0.5 font-mono-num text-[10px] font-extrabold text-orange-200 whitespace-nowrap">
                            BÖLÜM {careerProgress.highestUnlockedLevel}/{TOTAL_CAREER_LEVELS}
                          </span>
                          {claimableChestCount > 0 && (
                            <span className="ug-skew bg-emerald-400 px-2 py-0.5 font-display text-[10px] font-extrabold uppercase text-zinc-950 whitespace-nowrap">
                              SANDIK!
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[11px] font-semibold text-zinc-300">
                          {activeChapter.name} · 100 Yarış &amp; Ganimet Kasaları
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <div className="ug-cut-sm flex items-center gap-1 border border-amber-400/35 bg-[#0a0c13]/85 px-2 py-1 font-mono-num text-xs font-extrabold text-amber-300">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span>
                          {careerProgress.totalStars}/{careerProgress.maxStars}
                        </span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-orange-300 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </button>
                );
              })()}

              {/* Row 3: Dominant Primary Street Ignition CTAs */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenGarage}
                  className="ug-cut ug-btn-metal flex min-h-[54px] sm:min-h-[50px] shrink-0 items-center justify-center gap-2 px-4 sm:px-5 font-display italic text-sm sm:text-base font-bold uppercase tracking-wider whitespace-nowrap cursor-pointer active:scale-[0.99]"
                >
                  <Wrench className="h-4.5 w-4.5 text-orange-400 shrink-0" />
                  <span>Garaj</span>
                </button>

                <button
                  type="button"
                  onClick={onStart}
                  className="ug-cut ug-btn-fire flex min-h-[54px] sm:min-h-[50px] min-w-0 flex-1 items-center justify-center gap-2 px-4 sm:px-6 font-display italic text-base sm:text-lg font-extrabold uppercase tracking-wider active:scale-[0.99] cursor-pointer"
                >
                  <Play className="h-5 w-5 fill-current shrink-0" />
                  <span className="truncate">Sokağa Çık · Gazla</span>
                </button>
              </div>

              {/* Row 4: 4-Column Tactical Underground Dock */}
              <div className="grid grid-cols-4 gap-1.5 border-t border-white/10 pt-2.5">
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  className="ug-cut-sm flex min-h-[54px] sm:min-h-[46px] flex-col items-center justify-center gap-1 border border-white/8 bg-[#121622]/90 px-1 font-display text-[11px] font-bold uppercase tracking-wide text-zinc-300 transition-colors hover:border-orange-500/45 hover:text-white cursor-pointer"
                >
                  <Medal className="h-5 w-5 sm:h-4 sm:w-4 text-orange-400" />
                  <span className="truncate max-w-full">Sıralama</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenDailyWheel}
                  className={`ug-cut-sm flex min-h-[54px] sm:min-h-[46px] flex-col items-center justify-center gap-1 border px-1 font-display text-[11px] font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                    freeWheelAvailable
                      ? 'border-emerald-400/50 bg-emerald-500/16 text-emerald-200 hover:bg-emerald-500/24'
                      : 'border-white/8 bg-[#121622]/90 text-zinc-300 hover:border-orange-500/45 hover:text-white'
                  }`}
                >
                  <Gift className="h-5 w-5 sm:h-4 sm:w-4 text-emerald-400" />
                  <span className="truncate max-w-full">
                    {freeWheelAvailable ? 'Çark Hazır' : `Seri ${streakDay}/7`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setMissionsOpen(true)}
                  className={`ug-cut-sm relative flex min-h-[54px] sm:min-h-[46px] flex-col items-center justify-center gap-1 border px-1 font-display text-[11px] font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                    missions.totalClaimableCount > 0
                      ? 'border-emerald-400/60 bg-emerald-500/18 text-emerald-200 hover:bg-emerald-500/26'
                      : 'border-white/8 bg-[#121622]/90 text-zinc-300 hover:border-orange-500/45 hover:text-white'
                  }`}
                >
                  {missions.totalClaimableCount > 0 && (
                    <span className="ug-skew absolute right-1 top-1 flex h-4 min-w-[18px] items-center justify-center bg-emerald-400 px-1 text-[10px] font-extrabold text-zinc-950 font-mono-num">
                      {missions.totalClaimableCount}
                    </span>
                  )}
                  <Trophy
                    className={`h-5 w-5 sm:h-4 sm:w-4 ${
                      missions.totalClaimableCount > 0
                        ? 'text-emerald-400'
                        : 'text-orange-400'
                    }`}
                  />
                  <span className="truncate max-w-full">
                    {missions.totalClaimableCount > 0 ? 'Ödül Al!' : 'Görevler'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenStore('bundles')}
                  className="ug-cut-sm flex min-h-[54px] sm:min-h-[46px] flex-col items-center justify-center gap-1 border border-orange-500/40 bg-gradient-to-b from-rose-500/18 to-orange-500/14 px-1 font-display text-[11px] font-bold uppercase tracking-wide text-orange-200 transition-colors hover:border-orange-400/75 hover:text-white cursor-pointer"
                >
                  <ShoppingBag className="h-5 w-5 sm:h-4 sm:w-4 text-orange-400" />
                  <span className="truncate max-w-full">
                    {adFreePurchased ? 'VIP Market' : 'Market'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {phase === 'paused' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed inset-0 z-[25] flex items-end justify-center bg-black/78 p-0 sm:items-center sm:p-4"
        >
          <div
            className="animate-sheet-up ug-sheet w-full rounded-t-2xl border-t px-5 pt-3.5 sm:ug-cut sm:w-[min(92vw,390px)] sm:rounded-none sm:border sm:p-6"
            style={{
              paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
            }}
          >
            <div className="mx-auto mb-3 h-1 w-11 rounded-full bg-white/20 sm:hidden" />
            <div className="inline-flex items-center gap-1.5 font-display text-[11px] font-bold tracking-[0.18em] text-orange-400 uppercase">
              <span>UNDERGROUND // MOLA</span>
            </div>
            <h2 className="mt-0.5 font-display italic text-2xl font-extrabold uppercase tracking-wide text-white">
              Yarış Duraklatıldı
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-zinc-400 font-mono-num">
              {stats.career
                ? `Bölüm ${stats.career.levelId} · ${stats.career.title} · ${stats.career.remainingMeters} m kaldı`
                : `${formatDistance(stats.distanceMeters)} · ${stats.score.toLocaleString('tr-TR')} puan`}
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="ug-cut ug-btn-fire flex min-h-[52px] w-full items-center justify-center gap-2 px-5 font-display italic text-base font-extrabold uppercase tracking-wider active:scale-[0.99] cursor-pointer"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Yarışa Devam Et</span>
              </button>
              <button
                type="button"
                onClick={
                  stats.career
                    ? () => onStartCareerLevel(stats.career!.levelId)
                    : onStart
                }
                className="ug-cut-sm ug-btn-metal flex min-h-[48px] w-full items-center justify-center gap-2 px-5 font-display text-sm font-bold uppercase tracking-wide active:scale-[0.99] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4 text-orange-400" />
                <span>
                  {stats.career
                    ? `Bölüm ${stats.career.levelId} · Yeniden Başlat`
                    : 'Yeniden Başla'}
                </span>
              </button>
              {stats.career && (
                <button
                  type="button"
                  onClick={onOpenCareerMap}
                  className="ug-cut-sm flex min-h-[48px] w-full items-center justify-center gap-2 border border-orange-500/40 bg-orange-500/14 px-5 font-display text-sm font-bold uppercase tracking-wide text-orange-200 hover:bg-orange-500/22 active:scale-[0.99] cursor-pointer"
                >
                  <Map className="h-4 w-4 text-orange-400" />
                  <span>Kariyer Haritası</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenSettings}
                className="ug-cut-sm ug-btn-metal flex min-h-[48px] w-full items-center justify-center gap-2 px-5 font-display text-sm font-bold uppercase tracking-wide active:scale-[0.99] cursor-pointer"
              >
                <Settings className="h-4 w-4 text-orange-400" />
                <span>Ayarlar &amp; Kontroller</span>
              </button>
              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={onOpenGarage}
                  className="ug-cut-sm ug-btn-metal flex min-h-[48px] items-center justify-center gap-2 px-3 font-display text-sm font-bold uppercase tracking-wide active:scale-[0.99] cursor-pointer"
                >
                  <CarFront className="h-4 w-4 text-orange-400" />
                  <span>Garaj</span>
                </button>
                <button
                  type="button"
                  onClick={onReturnMenu}
                  className="ug-cut-sm ug-btn-metal flex min-h-[48px] items-center justify-center gap-2 px-3 font-display text-sm font-bold uppercase tracking-wide active:scale-[0.99] cursor-pointer"
                >
                  <Home className="h-4 w-4 text-zinc-400" />
                  <span>Ana Menü</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER / CAREER RESULT MODAL */}
      {phase === 'gameover' &&
        showGameOverModal &&
        lastCareerOutcome && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto fixed inset-0 z-[25] flex items-end justify-center bg-black/76 p-0 sm:items-center sm:p-4"
          >
            <div
              className="animate-sheet-up ug-sheet max-h-[90dvh] w-full overflow-y-auto custom-scroll rounded-t-2xl border-t px-5 pt-3.5 sm:ug-cut sm:max-h-[92dvh] sm:w-[min(92vw,440px)] sm:rounded-none sm:border sm:p-6"
              style={{
                paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
              }}
            >
              <div className="mx-auto mb-3 h-1 w-11 rounded-full bg-white/20 sm:hidden" />

              {/* 3 Large Stars Showcase */}
              <div className="flex flex-col items-center text-center">
                <div className="flex items-center justify-center gap-3">
                  {[1, 2, 3].map((idx) => {
                    const earned = idx <= lastCareerOutcome.starsEarned;
                    return (
                      <div
                        key={idx}
                        className={`ug-cut-sm flex items-center justify-center p-2.5 ${
                          idx === 2 ? '-translate-y-1.5 scale-110' : ''
                        } ${
                          earned
                            ? 'border border-amber-400/60 bg-amber-500/20'
                            : 'border border-white/10 bg-[#121622]'
                        }`}
                      >
                        <Star
                          className={`h-8 w-8 sm:h-9 sm:w-9 ${
                            earned
                              ? 'fill-amber-400 text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.65)]'
                              : 'text-zinc-700'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                <div
                  className={`mt-2.5 font-display italic text-xs font-extrabold tracking-widest uppercase ${
                    lastCareerOutcome.won
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {lastCareerOutcome.won
                    ? lastCareerOutcome.starsEarned === 3
                      ? 'SOKAK EFSANESİ · 3 YILDIZ!'
                      : 'BİTİŞ ÇİZGİSİ GEÇİLDİ!'
                    : 'BİTİŞ ÇİZGİSİNE ULAŞILAMADI'}
                </div>

                <h2 className="mt-1 font-display italic text-2xl font-extrabold uppercase tracking-wide text-white">
                  Bölüm {lastCareerOutcome.levelId} ·{' '}
                  {lastCareerOutcome.levelTitle}
                </h2>

                <div className="mt-1 flex items-center justify-center gap-3 text-xs text-zinc-400 font-mono-num">
                  <span>
                    {formatDistance(stats.distanceMeters)} /{' '}
                    {formatDistance(lastCareerOutcome.targetDistanceMeters)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{lastCareerOutcome.elapsedSec.toFixed(1)} sn</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.score.toLocaleString('tr-TR')} puan</span>
                </div>
              </div>

              {/* 3-Star Criteria Breakdown */}
              <div className="mt-4 flex flex-col gap-2">
                {/* Star 1: Reach Finish Line */}
                <div
                  className={`ug-cut-sm flex items-center justify-between gap-2.5 border px-3 py-2.5 ${
                    lastCareerOutcome.won
                      ? 'border-emerald-400/40 bg-emerald-500/12'
                      : 'border-rose-500/35 bg-rose-500/10'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {lastCareerOutcome.won ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0 text-rose-400" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-display text-xs font-bold text-white">
                        ★ 1 · Bitiş Çizgisine Ulaş (
                        {formatDistance(lastCareerOutcome.targetDistanceMeters)})
                      </div>
                      <div className="text-[11px] text-zinc-300">
                        {lastCareerOutcome.won
                          ? 'Tamamlandı'
                          : `${Math.max(0, lastCareerOutcome.targetDistanceMeters - stats.distanceMeters)} m kalmıştı`}
                      </div>
                    </div>
                  </div>
                  {(lastCareerOutcome.rewardBreakdown.finishGold > 0 ||
                    lastCareerOutcome.rewardBreakdown.replayGold > 0) && (
                    <span className="shrink-0 font-mono-num text-xs font-extrabold text-amber-300">
                      +
                      {lastCareerOutcome.rewardBreakdown.finishGold ||
                        lastCareerOutcome.rewardBreakdown.replayGold}
                    </span>
                  )}
                </div>

                {/* Star 2 & 3: Level Missions */}
                {[
                  {
                    starNum: 2,
                    evalRes: lastCareerOutcome.mission1,
                    gold: lastCareerOutcome.rewardBreakdown.mission1Gold,
                  },
                  {
                    starNum: 3,
                    evalRes: lastCareerOutcome.mission2,
                    gold: lastCareerOutcome.rewardBreakdown.mission2Gold,
                  },
                ].map(({ starNum, evalRes, gold }) => {
                  const earnedStar =
                    lastCareerOutcome.won && evalRes.completed;
                  return (
                    <div
                      key={evalRes.spec.id}
                      className={`ug-cut-sm flex items-center justify-between gap-2.5 border px-3 py-2.5 ${
                        earnedStar
                          ? 'border-emerald-400/40 bg-emerald-500/12'
                          : evalRes.completed
                            ? 'border-orange-400/35 bg-orange-500/10'
                            : 'border-white/10 bg-[#131722]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {earnedStar ? (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                        ) : (
                          <Star className="h-5 w-5 shrink-0 text-zinc-600" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-display text-xs font-bold text-white">
                            ★ {starNum} · {evalRes.spec.title}
                          </div>
                          <div className="font-mono-num text-[11px] text-zinc-400">
                            {evalRes.progressText}
                            {!lastCareerOutcome.won && evalRes.completed
                              ? ' (Yıldız için bitişe ulaş)'
                              : ''}
                          </div>
                        </div>
                      </div>
                      {gold > 0 && (
                        <span className="shrink-0 font-mono-num text-xs font-extrabold text-amber-300">
                          +{gold}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Total Reward Banner */}
              <div className="ug-cut-sm mt-3.5 flex flex-wrap items-center justify-between gap-2 border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <Coins className="h-4.5 w-4.5 text-amber-400 shrink-0" />
                  <div className="font-display text-xs font-bold uppercase tracking-wide text-amber-200">
                    Yarış Ödülü
                    {lastCareerOutcome.rewardBreakdown.perfectBonusGold > 0 && (
                      <span className="ug-skew ml-1.5 bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-200">
                        3★ +{lastCareerOutcome.rewardBreakdown.perfectBonusGold}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 font-mono-num text-xs font-extrabold">
                  <span className="text-amber-300">
                    +
                    {(
                      lastCareerOutcome.rewardGoldAwarded + stats.runGold
                    ).toLocaleString('tr-TR')}{' '}
                    Altın
                  </span>
                  {lastCareerOutcome.rewardXpAwarded > 0 && (
                    <span className="text-emerald-300">
                      +{lastCareerOutcome.rewardXpAwarded} XP
                    </span>
                  )}
                </div>
              </div>

              {/* Revive CTAs on Career Crash */}
              {!lastCareerOutcome.won && (
                <div className="mt-3.5 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={diamonds < diamondReviveCost}
                    onClick={onDiamondRevive}
                    className={`ug-cut flex min-h-[50px] w-full items-center justify-between gap-2 border px-4 font-display italic text-sm font-extrabold uppercase tracking-wider transition-all ${
                      diamonds >= diamondReviveCost
                        ? 'border-cyan-300/75 bg-gradient-to-r from-cyan-500/28 via-sky-500/22 to-cyan-500/28 text-cyan-100 shadow-[0_0_20px_rgba(34,211,238,0.24)] hover:border-cyan-200 hover:from-cyan-500/38 hover:to-cyan-500/38 active:scale-[0.99] cursor-pointer'
                        : 'border-cyan-400/25 bg-[#0a131f] text-zinc-400 opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Gem className="h-4.5 w-4.5 text-cyan-400 shrink-0" />
                      <span className="truncate">
                        Elmasla Tamir &amp; Devam
                      </span>
                    </span>
                    <span className="ug-skew inline-flex items-center gap-1 bg-cyan-400/20 border border-cyan-300/45 px-2.5 py-0.5 font-mono-num text-xs font-extrabold text-cyan-200 shrink-0">
                      <Gem className="h-3 w-3 text-cyan-300" />
                      <span>
                        {diamonds >= diamondReviveCost
                          ? `${diamondReviveCost} Elmas`
                          : `${diamonds}/${diamondReviveCost}`}
                      </span>
                    </span>
                  </button>

                  {!revivedThisRun && (
                    <button
                      type="button"
                      onClick={onWatchAdRevive}
                      className="ug-cut flex min-h-[50px] w-full items-center justify-center gap-2 border border-emerald-400/55 bg-emerald-500/20 px-4 font-display italic text-sm font-bold uppercase tracking-wider text-emerald-200 hover:bg-emerald-500/30 active:scale-[0.99] cursor-pointer"
                    >
                      <HeartPulse className="h-5 w-5 text-emerald-400 shrink-0" />
                      <span>Reklam İzle · Devam Et</span>
                    </button>
                  )}
                </div>
              )}

              {/* Primary + Secondary Actions */}
              <div className="mt-4 flex flex-col gap-2.5">
                {lastCareerOutcome.won &&
                lastCareerOutcome.levelId < TOTAL_CAREER_LEVELS ? (
                  <button
                    type="button"
                    onClick={() =>
                      onStartCareerLevel(lastCareerOutcome.levelId + 1)
                    }
                    className="ug-cut ug-btn-fire flex min-h-[52px] w-full items-center justify-center gap-2 px-5 font-display italic text-base font-extrabold uppercase tracking-wider active:scale-[0.99] cursor-pointer"
                  >
                    <span>
                      Sonraki Yarış (Bölüm {lastCareerOutcome.levelId + 1})
                    </span>
                    <ArrowRight className="h-5 w-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onStartCareerLevel(lastCareerOutcome.levelId)
                    }
                    className="ug-cut ug-btn-fire flex min-h-[52px] w-full items-center justify-center gap-2 px-5 font-display italic text-base font-extrabold uppercase tracking-wider active:scale-[0.99] cursor-pointer"
                  >
                    <RotateCcw className="h-5 w-5" />
                    <span>Tekrar Gazla</span>
                  </button>
                )}

                <div className="grid grid-cols-4 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onStartCareerLevel(lastCareerOutcome.levelId)
                    }
                    className="ug-cut-sm ug-btn-metal flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 font-display text-[11px] font-bold uppercase active:scale-[0.98] cursor-pointer sm:min-h-[44px] sm:flex-row sm:gap-1.5"
                  >
                    <RotateCcw className="h-4 w-4 text-orange-400" />
                    <span>Tekrar</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCareerMap}
                    className="ug-cut-sm flex min-h-[54px] flex-col items-center justify-center gap-1 border border-orange-500/40 bg-orange-500/15 px-1 font-display text-[11px] font-bold uppercase text-orange-200 hover:bg-orange-500/24 active:scale-[0.98] cursor-pointer sm:min-h-[44px] sm:flex-row sm:gap-1.5"
                  >
                    <Map className="h-4 w-4 text-orange-400" />
                    <span>Harita</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenGarage}
                    className="ug-cut-sm ug-btn-metal flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 font-display text-[11px] font-bold uppercase active:scale-[0.98] cursor-pointer sm:min-h-[44px] sm:flex-row sm:gap-1.5"
                  >
                    <CarFront className="h-4 w-4 text-orange-400" />
                    <span>Garaj</span>
                  </button>
                  <button
                    type="button"
                    onClick={onReturnMenu}
                    className="ug-cut-sm ug-btn-metal flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 font-display text-[11px] font-bold uppercase text-zinc-300 active:scale-[0.98] cursor-pointer sm:min-h-[44px] sm:flex-row sm:gap-1.5"
                  >
                    <Home className="h-4 w-4" />
                    <span>Menü</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      {/* GAME OVER MODAL (Free-Play Modes) */}
      {phase === 'gameover' &&
        showGameOverModal &&
        !lastCareerOutcome &&
        (() => {
          const rentedSpec = stats.rentedCarModel
            ? CAR_MODELS.find((m) => m.id === stats.rentedCarModel) || null
            : null;

          const runModeSpec =
            GAME_MODES.find((m) => m.id === stats.gameMode) || GAME_MODES[0];
          const gameOverHeadline =
            stats.gameOverReason === 'timeout'
              ? 'SÜRE DOLDU · ZAMANA KARŞI'
              : stats.gameOverReason === 'bomb'
                ? 'BOMBA PATLADI · HIZ BOMBASI'
                : `ARAÇ PERT · ${runModeSpec.label.toUpperCase()}`;

          return (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto fixed inset-0 z-[25] flex items-end justify-center bg-black/76 p-0 sm:items-center sm:p-4"
            >
              <div
                className="animate-sheet-up ug-sheet max-h-[90dvh] w-full overflow-y-auto custom-scroll rounded-t-2xl border-t px-5 pt-3.5 sm:ug-cut sm:max-h-[92dvh] sm:w-[min(92vw,428px)] sm:rounded-none sm:border sm:p-6"
                style={{
                  paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
                }}
              >
                <div className="mx-auto mb-3 h-1 w-11 rounded-full bg-white/20 sm:hidden" />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-display italic text-xs font-extrabold tracking-wider text-rose-400">
                      <span>{gameOverHeadline}</span>
                      {runModeSpec.rewardMultiplier > 1 && (
                        <span className="ug-skew bg-white/10 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-zinc-200">
                          ×{runModeSpec.rewardMultiplier}
                        </span>
                      )}
                      {rentedSpec && (
                        <span className="ug-skew bg-orange-500/20 px-2 py-0.5 text-[10.5px] font-bold text-orange-200">
                          KİRALIK: {rentedSpec.name}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 font-display italic text-3xl font-extrabold leading-none text-white sm:text-3xl font-mono-num">
                      {stats.score.toLocaleString('tr-TR')}{' '}
                      <span className="font-display text-sm font-bold tracking-wider uppercase text-zinc-400">
                        PUAN
                      </span>
                    </h2>
                  </div>
                  <div className="ug-cut-sm border border-orange-500/30 bg-[#121622] px-2.5 py-1.5 shrink-0 text-right">
                    <div className="font-display text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      EN İYİ
                    </div>
                    <div className="font-display text-base font-extrabold text-orange-300 font-mono-num">
                      {stats.bestScore.toLocaleString('tr-TR')}
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
                  <div className="ug-cut-sm ug-card p-2.5">
                    <div className="font-display text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Mesafe
                    </div>
                    <div className="mt-1 font-mono-num text-base font-bold text-white">
                      {formatDistance(stats.distanceMeters)}
                    </div>
                  </div>
                  <div className="ug-cut-sm ug-card p-2.5">
                    <div className="font-display text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Altın
                    </div>
                    <div className="mt-1 font-mono-num text-base font-bold text-amber-300">
                      +{stats.runGold}
                    </div>
                    {stats.runDiamonds > 0 && (
                      <div className="mt-0.5 inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold text-cyan-300">
                        <Gem className="h-3 w-3 text-cyan-400" />
                        <span>+{stats.runDiamonds}</span>
                      </div>
                    )}
                  </div>
                  <div className="ug-cut-sm ug-card p-2.5">
                    <div className="font-display text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      {stats.gameMode === 'timeattack' ? 'Kontrol' : 'Makas'}
                    </div>
                    <div className="mt-1 font-mono-num text-base font-bold text-emerald-300">
                      {stats.gameMode === 'timeattack'
                        ? stats.checkpointsCleared
                        : stats.nearMissCount}
                    </div>
                  </div>
                </div>

                {/* Driver Level & Tier XP Progress Bar */}
                {(() => {
                  const runTier = getDriverRankTier(stats.playerLevel.level);
                  const remainingXp = Math.max(
                    0,
                    stats.playerLevel.nextLevelXpRequired -
                      stats.playerLevel.currentLevelXp,
                  );
                  return (
                    <button
                      type="button"
                      onClick={() => onOpenLevelRoad()}
                      className={`ug-cut-sm mt-3.5 flex w-full items-center gap-3 border ${
                        unclaimedLevelRewardsCount > 0
                          ? 'border-orange-400/75 bg-orange-500/12'
                          : 'border-white/12 bg-[#131722]'
                      } px-3.5 py-3 text-left transition-colors hover:border-orange-500/50 cursor-pointer`}
                    >
                      <DriverLevelEmblem
                        level={stats.playerLevel.level}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className={`truncate font-display italic text-xs font-extrabold uppercase ${runTier.textClass}`}
                          >
                            SV. {stats.playerLevel.level} ·{' '}
                            {stats.playerLevel.rankTitle}
                          </span>
                          {unclaimedLevelRewardsCount > 0 ? (
                            <span className="ug-skew inline-flex items-center gap-1 bg-gradient-to-r from-rose-600 to-orange-500 px-2 py-0.5 text-[10.5px] font-extrabold text-white font-mono-num whitespace-nowrap">
                              <Gift className="h-3 w-3 shrink-0" />
                              <span>{unclaimedLevelRewardsCount} ÖDÜL</span>
                            </span>
                          ) : (
                            <span className="font-mono-num text-xs text-zinc-300 whitespace-nowrap">
                              {remainingXp.toLocaleString('tr-TR')} XP
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5">
                          <SegmentedXpBar
                            level={stats.playerLevel.level}
                            progressRatio={stats.playerLevel.progressRatio}
                            segments={10}
                            heightClass="h-1.5"
                          />
                        </div>
                      </div>
                    </button>
                  );
                })()}

                <div className="mt-3.5 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={diamonds < diamondReviveCost}
                    onClick={onDiamondRevive}
                    className={`ug-cut flex min-h-[50px] w-full items-center justify-between gap-2 border px-4 font-display italic text-sm font-extrabold uppercase tracking-wider transition-all ${
                      diamonds >= diamondReviveCost
                        ? 'border-cyan-300/75 bg-gradient-to-r from-cyan-500/28 via-sky-500/22 to-cyan-500/28 text-cyan-100 shadow-[0_0_20px_rgba(34,211,238,0.24)] hover:border-cyan-200 hover:from-cyan-500/38 hover:to-cyan-500/38 active:scale-[0.99] cursor-pointer'
                        : 'border-cyan-400/25 bg-[#0a131f] text-zinc-400 opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Gem className="h-4.5 w-4.5 text-cyan-400 shrink-0" />
                      <span className="truncate">
                        Elmasla Tamir &amp; Devam
                      </span>
                    </span>
                    <span className="ug-skew inline-flex items-center gap-1 bg-cyan-400/20 border border-cyan-300/45 px-2.5 py-0.5 font-mono-num text-xs font-extrabold text-cyan-200 shrink-0">
                      <Gem className="h-3 w-3 text-cyan-300" />
                      <span>
                        {diamonds >= diamondReviveCost
                          ? `${diamondReviveCost} Elmas`
                          : `${diamonds}/${diamondReviveCost}`}
                      </span>
                    </span>
                  </button>

                  {!revivedThisRun && (
                    <button
                      type="button"
                      onClick={onWatchAdRevive}
                      className="ug-cut flex min-h-[50px] w-full items-center justify-center gap-2 border border-emerald-400/55 bg-emerald-500/20 px-4 font-display italic text-sm font-bold uppercase tracking-wider text-emerald-200 hover:bg-emerald-500/30 active:scale-[0.99] cursor-pointer"
                    >
                      <HeartPulse className="h-5 w-5 text-emerald-400 shrink-0" />
                      <span>Reklam İzle · Devam Et</span>
                    </button>
                  )}

                  {stats.runGold > 0 && !runGoldDoubled && (
                    <button
                      type="button"
                      onClick={onWatchAdDoubleGold}
                      className="ug-cut-sm flex min-h-[48px] w-full items-center justify-center gap-2 border border-sky-400/45 bg-sky-500/15 px-4 font-display italic text-sm font-bold uppercase tracking-wide text-sky-200 hover:bg-sky-500/25 active:scale-[0.99] cursor-pointer"
                    >
                      <PlayCircle className="h-5 w-5 text-sky-400 shrink-0" />
                      <span>Altını 2× Katla (+{stats.runGold} Altın)</span>
                    </button>
                  )}

                  {rentedSpec &&
                    !rentedSpec.priceDiamonds &&
                    !unlockedCars.includes(rentedSpec.id) && (
                      <button
                        type="button"
                        onClick={() =>
                          onRentCar(rentedSpec.id, rentedSpec.name)
                        }
                        className="ug-cut-sm flex min-h-[46px] w-full items-center justify-center gap-2 border border-orange-400/45 bg-orange-500/14 px-4 font-display text-xs font-bold uppercase tracking-wide text-orange-200 hover:bg-orange-500/24 active:scale-[0.99] cursor-pointer"
                      >
                        <PlayCircle className="h-4 w-4 text-orange-400 shrink-0" />
                        <span>{rentedSpec.name} · 1 Koşu Daha Kirala</span>
                      </button>
                    )}

                  {stats.runGold > 0 && runGoldDoubled && (
                    <div className="flex min-h-[34px] items-center justify-center gap-1.5 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Bu Koşunun Altını 2× Yapıldı</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={onStart}
                    className="ug-cut ug-btn-fire flex min-h-[52px] w-full items-center justify-center gap-2 px-5 font-display italic text-base font-extrabold uppercase tracking-wider active:scale-[0.99] cursor-pointer"
                  >
                    <RotateCcw className="h-5 w-5" />
                    <span>Tekrar Sokağa Çık</span>
                  </button>

                  <div className="grid grid-cols-4 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onOpenGarage}
                      className="ug-cut-sm ug-btn-metal flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 font-display text-[11px] font-bold uppercase active:scale-[0.98] cursor-pointer sm:min-h-[44px] sm:flex-row sm:gap-1.5"
                    >
                      <CarFront className="h-4 w-4 text-orange-400" />
                      <span>Garaj</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenLeaderboard}
                      className="ug-cut-sm ug-btn-metal flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 font-display text-[11px] font-bold uppercase active:scale-[0.98] cursor-pointer sm:min-h-[44px] sm:flex-row sm:gap-1.5"
                    >
                      <Medal className="h-4 w-4 text-orange-400" />
                      <span>Sıra</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMissionsOpen(true)}
                      className={`ug-cut-sm relative flex min-h-[54px] flex-col items-center justify-center gap-1 border px-1 font-display text-[11px] font-bold uppercase active:scale-[0.98] cursor-pointer sm:min-h-[44px] sm:flex-row sm:gap-1.5 ${
                        missions.totalClaimableCount > 0
                          ? 'border-emerald-400/55 bg-emerald-500/18 text-emerald-200 hover:bg-emerald-500/26'
                          : 'ug-btn-metal'
                      }`}
                    >
                      <Trophy
                        className={`h-4 w-4 ${
                          missions.totalClaimableCount > 0
                            ? 'text-emerald-400'
                            : 'text-orange-400'
                        }`}
                      />
                      <span>Görev</span>
                      {missions.totalClaimableCount > 0 && (
                        <span className="ug-skew absolute top-1 right-1 flex h-4 min-w-[16px] items-center justify-center bg-emerald-400 px-1 text-[10px] font-extrabold text-zinc-950 font-mono-num sm:static sm:ml-0.5">
                          {missions.totalClaimableCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onReturnMenu}
                      className="ug-cut-sm ug-btn-metal flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 font-display text-[11px] font-bold uppercase text-zinc-300 active:scale-[0.98] cursor-pointer sm:min-h-[44px] sm:flex-row sm:gap-1.5"
                    >
                      <Home className="h-4 w-4" />
                      <span>Menü</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Missions & Achievements Modal */}
      {missionsOpen &&
        (phase === 'menu' || (phase === 'gameover' && showGameOverModal)) && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto fixed inset-0 z-30 flex items-end justify-center bg-black/82 p-0 sm:items-center sm:p-4"
          >
            <div
              className="animate-sheet-up ug-sheet flex max-h-[90dvh] w-full flex-col rounded-t-2xl border-t px-4 pt-3.5 sm:ug-cut sm:max-h-[86vh] sm:w-[min(95vw,580px)] sm:rounded-none sm:border sm:p-5"
              style={{
                paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
              }}
            >
              <div className="mx-auto mb-2.5 h-1 w-11 shrink-0 rounded-full bg-white/20 sm:hidden" />
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="min-w-0">
                  <div className="font-display text-[10px] font-bold tracking-[0.18em] text-orange-400 uppercase">
                    SOKAK KONTRATLARI
                  </div>
                  <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wide text-white">
                    Görevler ve Başarımlar
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Tamamlanan görev ve başarımlara dokunarak ödülünü al
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMissionsOpen(false)}
                  aria-label="Kapat"
                  className="ug-cut-sm ug-btn-metal flex h-11 w-11 items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="ug-cut-sm mt-3 flex items-center gap-1.5 border border-white/10 bg-[#111520] p-1">
                <button
                  type="button"
                  onClick={() => setMissionsTab('missions')}
                  className={`ug-cut-sm flex min-h-[44px] flex-1 items-center justify-center gap-1.5 px-3 py-2 font-display italic text-xs font-extrabold uppercase tracking-wide transition-all cursor-pointer sm:text-sm ${
                    missionsTab === 'missions'
                      ? 'ug-tab-active'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <span>
                    Günlük (
                    {missions.activeMissions.filter((m) => m.claimed).length}/
                    {missions.activeMissions.length})
                  </span>
                  {missions.claimableMissionsCount > 0 && (
                    <span
                      className={`ug-skew flex h-5 min-w-[20px] items-center justify-center px-1.5 text-[11px] font-extrabold font-mono-num ${
                        missionsTab === 'missions'
                          ? 'bg-zinc-950 text-emerald-300'
                          : 'bg-emerald-400 text-zinc-950'
                      }`}
                    >
                      {missions.claimableMissionsCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setMissionsTab('achievements')}
                  className={`ug-cut-sm flex min-h-[44px] flex-1 items-center justify-center gap-1.5 px-3 py-2 font-display italic text-xs font-extrabold uppercase tracking-wide transition-all cursor-pointer sm:text-sm ${
                    missionsTab === 'achievements'
                      ? 'ug-tab-active'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <span>
                    Başarımlar ({unlockedAchCount}/{totalAchCount})
                  </span>
                  {missions.claimableAchievementsCount > 0 && (
                    <span
                      className={`ug-skew flex h-5 min-w-[20px] items-center justify-center px-1.5 text-[11px] font-extrabold font-mono-num ${
                        missionsTab === 'achievements'
                          ? 'bg-zinc-950 text-emerald-300'
                          : 'bg-emerald-400 text-zinc-950'
                      }`}
                    >
                      {missions.claimableAchievementsCount}
                    </span>
                  )}
                </button>
              </div>

              {missionsTab === 'missions' && (
                <div className="ug-cut-sm mt-2.5 flex items-center justify-between gap-2 border border-dashed border-orange-400/35 bg-[#121622] px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="ug-skew bg-orange-500/20 px-2 py-0.5 font-mono-num text-[10px] font-extrabold text-orange-300 shrink-0">
                      DOSYA // 03
                    </span>
                    <span className="truncate font-medium text-zinc-300">
                      Her gün 00:00&apos;da 3 yeni sokak kontratı
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono-num font-bold text-orange-300 shrink-0">
                    <Timer className="h-3.5 w-3.5 text-orange-400" />
                    <span>{dailyCountdown}</span>
                  </span>
                </div>
              )}

              {(() => {
                const tabClaimableGold =
                  missionsTab === 'missions'
                    ? missions.activeMissions
                        .filter((m) => m.completed && !m.claimed)
                        .reduce((acc, m) => acc + m.rewardGold, 0)
                    : missions.achievements
                        .filter((a) => a.unlocked && !a.claimed)
                        .reduce((acc, a) => acc + a.rewardGold, 0);
                const tabClaimableCount =
                  missionsTab === 'missions'
                    ? missions.claimableMissionsCount
                    : missions.claimableAchievementsCount;

                if (tabClaimableCount <= 1) return null;
                return (
                  <button
                    type="button"
                    onClick={() => onClaimAllRewards(missionsTab)}
                    className="ug-cut-sm mt-2.5 flex min-h-[48px] w-full items-center justify-between gap-2 border border-emerald-400/55 bg-emerald-500/18 px-4 py-2.5 font-display text-sm font-bold uppercase tracking-wide text-emerald-200 transition-colors hover:bg-emerald-500/28 active:scale-[0.99] cursor-pointer"
                  >
                    <span>
                      Tümünü İmzala &amp; Topla ({tabClaimableCount} kontrat)
                    </span>
                    <span className="ug-skew inline-flex items-center gap-1 bg-emerald-400 px-3 py-1 text-xs font-extrabold text-zinc-950 font-mono-num">
                      <Coins className="h-3.5 w-3.5" />
                      <span>+{tabClaimableGold.toLocaleString('tr-TR')}</span>
                    </span>
                  </button>
                );
              })()}

              {missionsTab === 'achievements' ? (
                <AchievementsPanel
                  achievements={missions.achievements}
                  selectedCategory={achCategory}
                  onSelectCategory={setAchCategory}
                  onClaimAchievement={onClaimAchievement}
                />
              ) : (
                <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1 custom-scroll">
                  <>
                    {[...missions.activeMissions]
                      .sort((a, b) => {
                        const aRank =
                          a.completed && !a.claimed ? 0 : !a.completed ? 1 : 2;
                        const bRank =
                          b.completed && !b.claimed ? 0 : !b.completed ? 1 : 2;
                        return aRank - bRank;
                      })
                      .map((m, idx) => {
                        const pct = Math.min(
                          100,
                          Math.round(
                            (m.progress / Math.max(1, m.target)) * 100,
                          ),
                        );
                        const contractNo = String(idx + 1).padStart(2, '0');
                        const driverSig = licensePlate.trim() || 'SÜRÜCÜ';

                        if (m.completed && !m.claimed) {
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => onClaimMission(m.id)}
                              className="ug-cut relative w-full overflow-hidden border border-emerald-400/70 bg-gradient-to-br from-[#12221c] via-[#0f1916] to-[#0b1114] p-3.5 text-left transition-all hover:border-emerald-300 active:scale-[0.99] cursor-pointer shadow-[0_6px_22px_rgba(16,185,129,0.16)]"
                            >
                              {/* Left Contract Binding Strip */}
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-emerald-400 to-teal-500"
                              />
                              {/* Rubber Stamp */}
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute right-3 top-2.5 -rotate-6 border-2 border-emerald-400/80 bg-emerald-500/10 px-2 py-0.5 font-display text-[9px] font-black tracking-[0.2em] text-emerald-300 uppercase"
                              >
                                ONAYLANDI
                              </span>

                              <div className="pl-2">
                                <div className="flex items-center gap-2 border-b border-dashed border-emerald-400/30 pb-1.5 pr-20">
                                  <span className="font-mono-num text-[10px] font-extrabold tracking-widest text-emerald-300 uppercase">
                                    KONTRAT NO. #{contractNo}
                                  </span>
                                  <span className="text-[10px] text-emerald-400/60">
                                    ·
                                  </span>
                                  <span className="font-display text-[10px] font-bold tracking-wider text-emerald-200/80 uppercase">
                                    ŞART SAĞLANDI
                                  </span>
                                </div>

                                <div className="mt-2 flex items-center justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="font-display text-[10px] font-bold tracking-wider text-emerald-300/75 uppercase">
                                      SÖZLEŞME MADDESİ
                                    </div>
                                    <div className="mt-0.5 flex items-center gap-1.5">
                                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                                      <span className="font-display italic text-sm font-extrabold uppercase text-white">
                                        {m.title}
                                      </span>
                                    </div>
                                  </div>
                                  <span className="ug-cut-sm ug-btn-fire inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold font-mono-num shrink-0 shadow-lg">
                                    <Coins className="h-3.5 w-3.5" />
                                    <span>İMZALA +{m.rewardGold}</span>
                                  </span>
                                </div>

                                <div className="mt-2.5 flex items-center gap-3">
                                  <div className="ug-skew h-1.5 flex-1 overflow-hidden bg-white/12">
                                    <div className="h-full w-full bg-emerald-400" />
                                  </div>
                                  <span className="text-[11px] font-bold text-emerald-300 font-mono-num">
                                    {m.target.toLocaleString('tr-TR')} /{' '}
                                    {m.target.toLocaleString('tr-TR')}
                                  </span>
                                </div>

                                <div className="mt-2 flex items-center justify-between border-t border-dashed border-white/12 pt-1.5 text-[10px] text-emerald-200/85">
                                  <span className="font-mono-num">
                                    İMZA:{' '}
                                    <span className="font-display italic font-bold text-white">
                                      {driverSig}
                                    </span>
                                  </span>
                                  <span className="font-display font-bold uppercase tracking-wider text-emerald-300">
                                    Ödeme Hazır →
                                  </span>
                                </div>
                              </div>
                            </button>
                          );
                        }

                        if (m.claimed) {
                          return (
                            <div
                              key={m.id}
                              className="ug-cut relative overflow-hidden border border-white/10 bg-[#10141e]/85 p-3.5 opacity-80"
                            >
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-emerald-500/45"
                              />
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute right-3 top-2.5 -rotate-6 border-2 border-emerald-400/45 px-2 py-0.5 font-display text-[9px] font-black tracking-[0.2em] text-emerald-300/75 uppercase"
                              >
                                ÖDENDİ
                              </span>

                              <div className="pl-2">
                                <div className="flex items-center gap-2 border-b border-dashed border-white/10 pb-1.5 pr-16">
                                  <span className="font-mono-num text-[10px] font-bold tracking-widest text-zinc-400 uppercase">
                                    KONTRAT NO. #{contractNo}
                                  </span>
                                  <span className="text-[10px] text-zinc-600">
                                    ·
                                  </span>
                                  <span className="font-display text-[10px] font-bold tracking-wider text-emerald-400/75 uppercase">
                                    ARŞİVLENDİ
                                  </span>
                                </div>

                                <div className="mt-2 flex items-center justify-between gap-3">
                                  <div className="flex min-w-0 items-center gap-1.5">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                                    <span className="font-display italic text-sm font-bold text-zinc-300 line-through decoration-emerald-400/50">
                                      {m.title}
                                    </span>
                                  </div>
                                  <span className="ug-skew border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 font-mono-num text-[11px] font-bold text-emerald-300 shrink-0">
                                    +{m.rewardGold} Altın
                                  </span>
                                </div>

                                <div className="mt-2 flex items-center justify-between border-t border-dashed border-white/10 pt-1.5 text-[10px] text-zinc-400">
                                  <span className="font-mono-num">
                                    İMZA:{' '}
                                    <span className="font-display italic font-semibold text-zinc-300">
                                      {driverSig}
                                    </span>
                                  </span>
                                  <span className="uppercase tracking-wider">
                                    Teslim Edildi
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={m.id}
                            className="ug-cut relative overflow-hidden border border-white/14 bg-gradient-to-br from-[#171c2b] via-[#121622] to-[#0d1019] p-3.5 shadow-lg"
                          >
                            {/* Left Contract Binding Strip */}
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-orange-500 to-rose-500"
                            />
                            {/* Active Stamp */}
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute right-3 top-2.5 -rotate-3 border border-orange-400/40 bg-orange-500/10 px-2 py-0.5 font-display text-[9px] font-extrabold tracking-[0.16em] text-orange-300 uppercase"
                            >
                              YÜRÜRLÜKTE
                            </span>

                            <div className="pl-2">
                              <div className="flex items-center gap-2 border-b border-dashed border-white/12 pb-1.5 pr-22">
                                <span className="font-mono-num text-[10px] font-extrabold tracking-widest text-orange-400 uppercase">
                                  KONTRAT NO. #{contractNo}
                                </span>
                                <span className="text-[10px] text-zinc-600">
                                  ·
                                </span>
                                <span className="font-mono-num text-[10px] font-bold text-zinc-400">
                                  %{pct}
                                </span>
                              </div>

                              <div className="mt-2 flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="font-display text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                                    SÖZLEŞME ŞARTI
                                  </div>
                                  <div className="mt-0.5 font-display italic text-sm font-extrabold text-white">
                                    {m.title}
                                  </div>
                                </div>
                                <div className="ug-cut-sm flex flex-col items-end border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 shrink-0">
                                  <span className="font-display text-[8.5px] font-bold tracking-wider text-amber-200/80 uppercase">
                                    ÖDEME
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-300 font-mono-num">
                                    <Coins className="h-3.5 w-3.5 text-amber-400" />
                                    <span>+{m.rewardGold}</span>
                                  </span>
                                </div>
                              </div>

                              <div className="mt-2.5 flex items-center gap-3">
                                <div className="ug-skew h-1.5 flex-1 overflow-hidden bg-white/10">
                                  <div
                                    className="h-full bg-gradient-to-r from-rose-500 to-orange-400"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-[11px] font-semibold text-zinc-300 font-mono-num">
                                  {m.progress.toLocaleString('tr-TR')} /{' '}
                                  {m.target.toLocaleString('tr-TR')}
                                </span>
                              </div>

                              <div className="mt-2 flex items-center justify-between border-t border-dashed border-white/10 pt-1.5 text-[10px] text-zinc-400">
                                <span className="font-mono-num">
                                  TARAF:{' '}
                                  <span className="font-display italic font-semibold text-zinc-200">
                                    {driverSig}
                                  </span>
                                </span>
                                <span className="font-mono-num tracking-wider text-zinc-500">
                                  İMZA: __________
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    {missions.activeMissions.length > 0 &&
                      missions.activeMissions.every((m) => m.claimed) && (
                        <div className="ug-cut-sm border border-dashed border-emerald-400/35 bg-emerald-500/10 px-3.5 py-3 text-center text-xs text-emerald-200">
                          Bugünün 3 sokak kontratı tamamlandı · Yeni kontratlar
                          00:00&apos;da yenilenecek.
                        </div>
                      )}
                  </>
                </div>
              )}
            </div>
          </div>
        )}

      {/* IN-GAME BOTTOM TELEMETRY BAR — Underground Tachometer + Nitro Purge + Armored Hull */}
      {isPlaying && (
        <LiveBottomTelemetry
          hudStore={hudStore}
          showSteerHint={showSteerHint}
          onNitroToggle={onNitroToggle}
        />
      )}

      {/* 3-2-1 Resume Countdown Overlay + Mobile initial gesture hint */}
      {isPlaying && (
        <LiveResumeOverlay
          hudStore={hudStore}
          showSteerHint={showSteerHint}
          steeringMode={steeringMode}
        />
      )}
    </div>
  );
});

GameHud.displayName = 'GameHud';
