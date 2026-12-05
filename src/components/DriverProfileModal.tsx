import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Award,
  BarChart3,
  CarFront,
  Flame,
  Gauge,
  Heart,
  Route,
  Sparkles,
  Star,
  Trophy,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  buildFallbackProfileFromLeaderboardEntry,
  DriverProfileData,
  fetchDriverProfileByUid,
  syncDriverProfileToCloud,
} from '../services/driverProfileService';
import { LeaderboardEntry } from '../services/leaderboardService';
import {
  CAR_COLORS,
  CAR_MODELS,
  CarColorId,
  CarModelId,
  CarModelSpec,
  computePlayerLevel,
  getDriverRankTier,
  ITEM_RARITY_META,
} from '../types/game';
import { DriverLevelEmblem, SegmentedXpBar } from './DriverLevelEmblem';

export interface DriverProfileModalProps {
  open: boolean;
  targetUid: string | null;
  fallbackEntry?: LeaderboardEntry | null;
  currentUser: User | null;
  selfProfile: DriverProfileData;
  onOpenGarage?: () => void;
  onClose: () => void;
}

type ProfileTab = 'stats' | 'garage';

function getCarSpec(carId: CarModelId): CarModelSpec {
  return CAR_MODELS.find((m) => m.id === carId) ?? CAR_MODELS[0];
}

function getColorOption(colorId: CarColorId) {
  return CAR_COLORS.find((c) => c.id === colorId) ?? CAR_COLORS[0];
}

function formatLifetimeDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(0, Math.round(meters))} m`;
  const km = meters / 1000;
  if (km >= 1000) {
    return `${km.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} km`;
  }
  return `${km.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
}

export const DriverProfileModal: React.FC<DriverProfileModalProps> = React.memo(
  ({
    open,
    targetUid,
    fallbackEntry,
    currentUser,
    selfProfile,
    onOpenGarage,
    onClose,
  }) => {
    const isSelf =
      !targetUid ||
      targetUid === 'local_driver' ||
      Boolean(currentUser && targetUid === currentUser.uid);

    const [activeTab, setActiveTab] = useState<ProfileTab>('stats');
    const [remoteProfile, setRemoteProfile] = useState<DriverProfileData | null>(
      null,
    );
    const [loading, setLoading] = useState(false);

    useEffect(() => {
      if (!open) return;
      setActiveTab('stats');
      if (isSelf) {
        setRemoteProfile(null);
        setLoading(false);
        void syncDriverProfileToCloud(selfProfile).catch(() => {
          // Offline or unauthenticated
        });
        return;
      }

      let cancelled = false;
      setLoading(true);
      setRemoteProfile(
        fallbackEntry
          ? buildFallbackProfileFromLeaderboardEntry(fallbackEntry)
          : null,
      );

      void fetchDriverProfileByUid(targetUid!, fallbackEntry ?? undefined)
        .then((res) => {
          if (cancelled) return;
          if (res.profile) {
            setRemoteProfile(res.profile);
          }
        })
        .catch(() => {
          // Keep fallback summary if cloud lookup fails
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });

      return () => {
        cancelled = true;
      };
    }, [open, isSelf, targetUid, fallbackEntry, selfProfile]);

    const profile: DriverProfileData | null = isSelf
      ? selfProfile
      : remoteProfile;

    const unlockedCarSpecs = useMemo(() => {
      if (!profile) return [];
      const unlockedSet = new Set<CarModelId>(profile.unlockedCars);
      unlockedSet.add(profile.activeCarModel);
      return CAR_MODELS.filter((m) => unlockedSet.has(m.id)).sort(
        (a, b) =>
          b.speedRating - a.speedRating ||
          b.handlingRating - a.handlingRating ||
          b.priceGold - a.priceGold,
      );
    }, [profile]);

    if (!open) return null;

    const activeCarSpec = profile ? getCarSpec(profile.activeCarModel) : CAR_MODELS[0];
    const favoriteCarSpec = profile
      ? getCarSpec(profile.favoriteCarModel)
      : CAR_MODELS[0];
    const activeColor = profile
      ? getColorOption(profile.activeCarColor)
      : CAR_COLORS[0];
    const rankTier = getDriverRankTier(profile?.playerLevel ?? 1);
    const computedLevel = computePlayerLevel(profile?.totalXp ?? 0);
    const garagePct = Math.round(
      (unlockedCarSpecs.length / Math.max(1, CAR_MODELS.length)) * 100,
    );

    return (
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center bg-black/86 p-0 sm:items-center sm:p-4"
      >
        <div
          className="animate-sheet-up ug-sheet flex max-h-[90dvh] w-full flex-col rounded-t-2xl border-t px-5 pt-3.5 sm:ug-cut sm:max-h-[86vh] sm:w-[min(95vw,640px)] sm:rounded-none sm:border sm:p-5"
          style={{
            paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
          }}
        >
          {/* Mobile grab handle */}
          <div className="mb-2 flex justify-center sm:hidden">
            <span className="h-1 w-10 rounded-full bg-orange-400/45" />
          </div>

          {/* Modal Top Bar */}
          <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <div className="font-display text-[10px] font-bold tracking-[0.18em] text-orange-400 uppercase">
                BLACKRIDGE // SÜRÜCÜ LİSANSI
              </div>
              <h2 className="mt-0.5 font-display italic text-lg sm:text-xl font-extrabold uppercase tracking-wide text-white">
                {isSelf ? 'Sürücü Profilin' : 'Sürücü Profili'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="ug-cut-sm ug-btn-metal flex h-11 w-11 items-center justify-center cursor-pointer shrink-0"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {!profile ? (
            <div className="flex h-48 items-center justify-center font-display text-sm uppercase tracking-wider text-zinc-400">
              {loading ? 'Profil yükleniyor...' : 'Sürücü profili bulunamadı.'}
            </div>
          ) : (
            <>
              {/* Hero License Card */}
              <div className="ug-cut-sm relative mt-3 overflow-hidden border border-white/12 bg-gradient-to-br from-[#141928] via-[#0e121e] to-[#0a0d16] p-3.5 sm:p-4">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-rose-500 via-orange-500 to-amber-400"
                />
                <div className="flex items-center gap-3.5">
                  <DriverLevelEmblem
                    level={profile.playerLevel}
                    size="lg"
                    className="shrink-0"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-display text-base sm:text-lg font-extrabold text-white">
                        {profile.displayName}
                      </span>
                      {isSelf && (
                        <span className="ug-skew bg-orange-500/25 px-1.5 py-0.5 font-display text-[10px] font-bold text-orange-200">
                          SEN
                        </span>
                      )}
                      <span className="inline-flex items-center overflow-hidden rounded-[3px] border border-white/20 bg-zinc-100 text-[9px] font-extrabold text-zinc-950">
                        <span className="bg-blue-700 px-1 py-0.5 text-white">
                          TR
                        </span>
                        <span className="px-1.5 py-0.5 uppercase tracking-wide">
                          {profile.plate}
                        </span>
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`font-display italic text-xs font-bold uppercase tracking-wide ${rankTier.textClass}`}
                      >
                        SV. {profile.playerLevel} · {rankTier.title}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-amber-300">
                        <Zap className="h-3.5 w-3.5 text-amber-400" />
                        <span>
                          {profile.totalXp.toLocaleString('tr-TR')} XP
                        </span>
                      </span>
                    </div>

                    <div className="mt-2">
                      <SegmentedXpBar
                        level={profile.playerLevel}
                        progressRatio={computedLevel.progressRatio}
                        segments={10}
                        heightClass="h-1.5"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Tabs: İstatistikler & Garaj */}
              <div className="ug-cut-sm mt-3 flex items-center gap-1 border border-white/10 bg-[#111520] p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('stats')}
                  className={`ug-cut-sm flex min-h-[42px] flex-1 items-center justify-center gap-1.5 px-3 font-display italic text-xs sm:text-sm font-extrabold uppercase tracking-wide transition-all cursor-pointer ${
                    activeTab === 'stats'
                      ? 'ug-tab-active'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <BarChart3 className="h-4 w-4 shrink-0" />
                  <span>İstatistikler</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('garage')}
                  className={`ug-cut-sm flex min-h-[42px] flex-1 items-center justify-center gap-1.5 px-3 font-display italic text-xs sm:text-sm font-extrabold uppercase tracking-wide transition-all cursor-pointer ${
                    activeTab === 'garage'
                      ? 'ug-tab-active'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <CarFront className="h-4 w-4 shrink-0" />
                  <span>
                    Garaj ({unlockedCarSpecs.length}/{CAR_MODELS.length})
                  </span>
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1 custom-scroll">
                {loading && !isSelf && (
                  <div className="ug-cut-sm border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] text-zinc-400">
                    Detaylı sürücü verileri güncelleniyor...
                  </div>
                )}

                {profile.isLegacySummary && !loading && (
                  <div className="ug-cut-sm border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200/90">
                    Bu sürücünün özet kartı gösteriliyor; bir sonraki sürüşünden
                    sonra tüm ömür boyu istatistikleri ve garajı otomatik
                    görünür.
                  </div>
                )}

                {activeTab === 'stats' ? (
                  <>
                    {/* Active & Favorite Cars Strip */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="ug-cut-sm ug-card flex items-center justify-between gap-2.5 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            <CarFront className="h-3.5 w-3.5 text-orange-400 shrink-0" />
                            <span>Aktif Araç</span>
                          </div>
                          <div className="mt-0.5 truncate font-display text-sm font-bold text-white">
                            {activeCarSpec.name}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            title={activeColor.label}
                            className="h-4 w-4 rounded-full border border-white/30 shadow-inner"
                            style={{ background: activeColor.swatch }}
                          />
                          <span
                            className={`rounded-[3px] border px-1.5 py-0.5 font-display text-[10px] font-bold uppercase ${ITEM_RARITY_META[activeCarSpec.rarity].badgeClass}`}
                          >
                            {ITEM_RARITY_META[activeCarSpec.rarity].label}
                          </span>
                        </div>
                      </div>

                      <div className="ug-cut-sm ug-card flex items-center justify-between gap-2.5 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            <Heart className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                            <span>Favori Araç</span>
                          </div>
                          <div className="mt-0.5 truncate font-display text-sm font-bold text-white">
                            {favoriteCarSpec.name}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-[3px] border px-1.5 py-0.5 font-display text-[10px] font-bold uppercase ${ITEM_RARITY_META[favoriteCarSpec.rarity].badgeClass}`}
                        >
                          {ITEM_RARITY_META[favoriteCarSpec.rarity].label}
                        </span>
                      </div>
                    </div>

                    {/* 6-Card Lifetime Telemetry Grid */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      <div className="ug-cut-sm ug-card p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          <Route className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                          <span>Toplam Mesafe</span>
                        </div>
                        <div className="mt-1.5 font-display italic text-lg font-extrabold text-sky-300 font-mono-num">
                          {formatLifetimeDistance(profile.totalDistanceMeters)}
                        </div>
                      </div>

                      <div className="ug-cut-sm ug-card p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          <Gauge className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                          <span>Rekor Hız</span>
                        </div>
                        <div className="mt-1.5 font-display italic text-lg font-extrabold text-rose-300 font-mono-num">
                          {profile.maxSpeedKmh > 0
                            ? `${profile.maxSpeedKmh} km/h`
                            : '—'}
                        </div>
                      </div>

                      <div className="ug-cut-sm ug-card p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          <Flame className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                          <span>En Uzun Makas</span>
                        </div>
                        <div className="mt-1.5 font-display italic text-lg font-extrabold text-amber-300 font-mono-num">
                          {profile.bestNearMissStreak > 0
                            ? `${profile.bestNearMissStreak}× Seri`
                            : '—'}
                        </div>
                      </div>

                      <div className="ug-cut-sm ug-card p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          <Trophy className="h-3.5 w-3.5 text-orange-400 shrink-0" />
                          <span>En Yüksek Skor</span>
                        </div>
                        <div className="mt-1.5 font-display italic text-lg font-extrabold text-orange-300 font-mono-num">
                          {profile.bestScore.toLocaleString('tr-TR')}
                        </div>
                      </div>

                      <div className="ug-cut-sm ug-card p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          <Zap className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          <span>Toplam Makas</span>
                        </div>
                        <div className="mt-1.5 font-display italic text-lg font-extrabold text-emerald-300 font-mono-num">
                          {profile.totalNearMisses > 0 || !profile.isLegacySummary
                            ? profile.totalNearMisses.toLocaleString('tr-TR')
                            : '—'}
                        </div>
                      </div>

                      <div className="ug-cut-sm ug-card p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          <Sparkles className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                          <span>Toplam Drift</span>
                        </div>
                        <div className="mt-1.5 font-display italic text-lg font-extrabold text-violet-300 font-mono-num">
                          {profile.totalDriftScore.toLocaleString('tr-TR')}
                        </div>
                      </div>
                    </div>

                    {/* Career Milestones Footer */}
                    <div className="ug-cut-sm ug-card grid grid-cols-3 divide-x divide-white/10 py-2.5 text-center">
                      <div className="px-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          Sürüş
                        </div>
                        <div className="mt-0.5 font-mono-num text-sm font-extrabold text-white">
                          {profile.totalRuns > 0 || !profile.isLegacySummary
                            ? profile.totalRuns.toLocaleString('tr-TR')
                            : '—'}
                        </div>
                      </div>
                      <div className="px-2">
                        <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          <Award className="h-3 w-3 text-emerald-400" />
                          <span>Başarım</span>
                        </div>
                        <div className="mt-0.5 font-mono-num text-sm font-extrabold text-emerald-300">
                          {profile.unlockedAchievementsCount > 0 ||
                          !profile.isLegacySummary
                            ? profile.unlockedAchievementsCount
                            : '—'}
                        </div>
                      </div>
                      <div className="px-2">
                        <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          <Star className="h-3 w-3 text-amber-400" />
                          <span>Kariyer</span>
                        </div>
                        <div className="mt-0.5 font-mono-num text-sm font-extrabold text-amber-300">
                          {profile.careerStars > 0 || !profile.isLegacySummary
                            ? `${profile.careerStars} ★`
                            : '—'}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Garage Collection Progress */}
                    <div className="ug-cut-sm ug-card p-3.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-display font-bold uppercase tracking-wide text-zinc-200">
                          Garaj Koleksiyonu
                        </span>
                        <span className="font-mono-num font-bold text-orange-300">
                          {unlockedCarSpecs.length} / {CAR_MODELS.length} Araç (%
                          {garagePct})
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-rose-500 via-orange-500 to-amber-400 transition-all duration-300"
                          style={{ width: `${Math.max(4, garagePct)}%` }}
                        />
                      </div>
                    </div>

                    {/* Showcase Active Car */}
                    <div className="ug-cut-sm border border-orange-400/40 bg-gradient-to-r from-orange-500/14 via-[#141826] to-[#101420] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-display text-[10px] font-bold uppercase tracking-[0.16em] text-orange-300">
                            VİTRİN ARACI · AKTİF KURULUM
                          </div>
                          <div className="mt-0.5 flex items-center gap-2">
                            <span className="font-display italic text-base font-extrabold text-white">
                              {activeCarSpec.name}
                            </span>
                            <span
                              className={`rounded-[3px] border px-1.5 py-0.5 font-display text-[10px] font-bold uppercase ${ITEM_RARITY_META[activeCarSpec.rarity].badgeClass}`}
                            >
                              {ITEM_RARITY_META[activeCarSpec.rarity].label}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="h-3 w-3 rounded-full border border-white/30"
                                style={{ background: activeColor.swatch }}
                              />
                              <span>{activeColor.label}</span>
                            </span>
                            <span className="text-zinc-500">·</span>
                            <span className="font-mono-num text-[11px] text-zinc-400">
                              Hız {activeCarSpec.speedRating}/10 · Yol Tutuş{' '}
                              {activeCarSpec.handlingRating}/10
                            </span>
                          </div>
                        </div>

                        {isSelf && onOpenGarage && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenGarage();
                            }}
                            className="ug-cut-sm ug-btn-fire flex h-9 items-center gap-1.5 px-3 font-display italic text-xs font-extrabold uppercase tracking-wider cursor-pointer shrink-0"
                          >
                            <Wrench className="h-3.5 w-3.5" />
                            <span>Garaja Git</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Unlocked Cars Grid */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {unlockedCarSpecs.map((car) => {
                        const isEquipped = car.id === profile.activeCarModel;
                        const isFav = car.id === profile.favoriteCarModel;
                        const rarityMeta = ITEM_RARITY_META[car.rarity];
                        return (
                          <div
                            key={car.id}
                            className={`ug-cut-sm border px-3 py-2.5 ${
                              isEquipped
                                ? 'border-orange-400/55 bg-orange-500/10'
                                : 'ug-card'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate font-display text-sm font-bold text-white">
                                  {car.name}
                                </div>
                                <div className="mt-0.5 truncate text-[11px] text-zinc-400">
                                  {car.tagline}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 rounded-[3px] border px-1.5 py-0.5 font-display text-[9px] font-bold uppercase ${rarityMeta.badgeClass}`}
                              >
                                {rarityMeta.label}
                              </span>
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-2 text-[10px]">
                              <div className="flex items-center gap-2 font-mono-num text-zinc-400">
                                <span>HIZ {car.speedRating}/10</span>
                                <span>·</span>
                                <span>KONTROL {car.handlingRating}/10</span>
                              </div>
                              <div className="flex items-center gap-1">
                                {isEquipped && (
                                  <span className="ug-skew bg-orange-500/25 px-1.5 py-0.5 font-display text-[9px] font-bold text-orange-200">
                                    AKTİF
                                  </span>
                                )}
                                {isFav && (
                                  <span className="ug-skew bg-rose-500/25 px-1.5 py-0.5 font-display text-[9px] font-bold text-rose-200">
                                    FAVORİ
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  },
);

DriverProfileModal.displayName = 'DriverProfileModal';
