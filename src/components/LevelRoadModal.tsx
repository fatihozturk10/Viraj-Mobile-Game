import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Coins,
  Crown,
  Flame,
  Gift,
  HeartPulse,
  Lock,
  Magnet,
  Navigation,
  Package,
  Palette,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  getDriverRankTier,
  ITEM_RARITY_META,
  MAX_LEVEL_ROAD_LEVEL,
  PlayerLevelInfo,
} from '../types/game';
import {
  getUnclaimedLevelRewardsCount,
  LEVEL_ROAD_REWARDS,
  LevelRoadReward,
} from '../game/levelRoad';
import { DriverLevelEmblem, SegmentedXpBar } from './DriverLevelEmblem';
import { playLevelRewardClaimSfx } from '../services/crateAudio';

interface LevelRoadModalProps {
  open: boolean;
  playerLevel: PlayerLevelInfo;
  claimedLevels: number[];
  focusLevel?: number | null;
  onClose: () => void;
  onClaimLevel: (level: number) => void;
  onClaimAll: () => void;
}

const TIER_RANGES = [
  { label: '1–25', title: 'Başlangıç Etabı', start: 1, end: 25 },
  { label: '26–50', title: 'Pro Sokak Etabı', start: 26, end: 50 },
  { label: '51–75', title: 'Şampiyonlar Etabı', start: 51, end: 75 },
  { label: '76–100', title: 'Efsaneler Etabı', start: 76, end: 100 },
] as const;

const CHAPTER_HEADERS: Record<number, { badge: string; title: string }> = {
  100: { badge: 'SV. 76–100', title: 'Efsaneler Etabı & Zirve Finali' },
  75: { badge: 'SV. 51–75', title: 'Şampiyonlar Etabı' },
  50: { badge: 'SV. 26–50', title: 'Pro Sokak Etabı' },
  25: { badge: 'SV. 1–25', title: 'Başlangıç Etabı' },
};

function isSpecialMilestone(reward: LevelRoadReward): boolean {
  return (
    reward.exclusive ||
    reward.kind === 'powerup_unlock' ||
    reward.kind === 'crate' ||
    reward.level === 50 ||
    reward.level === 100
  );
}

function renderRewardArtwork(
  reward: LevelRoadReward,
  isHighlight: boolean,
): React.ReactNode {
  const sizeClass = isHighlight ? 'h-12 w-12' : 'h-11 w-11';
  const iconClass = isHighlight ? 'h-6 w-6' : 'h-5 w-5';

  if (reward.kind === 'powerup_unlock') {
    const icon =
      reward.powerUpId === 'nitro' ? (
        <Flame
          className={`${iconClass} text-cyan-100 drop-shadow-[0_0_10px_rgba(34,211,238,0.85)]`}
        />
      ) : reward.powerUpId === 'repair' ? (
        <HeartPulse
          className={`${iconClass} text-emerald-100 drop-shadow-[0_0_10px_rgba(52,211,153,0.85)]`}
        />
      ) : reward.powerUpId === 'magnet' ? (
        <Magnet
          className={`${iconClass} text-rose-100 drop-shadow-[0_0_10px_rgba(251,113,133,0.85)]`}
        />
      ) : (
        <Zap
          className={`${iconClass} fill-orange-200 text-white drop-shadow-[0_0_10px_rgba(249,115,22,0.9)]`}
        />
      );
    return (
      <div
        className={`ug-cut-sm relative flex ${sizeClass} shrink-0 items-center justify-center border border-white/30 shadow-lg`}
        style={{ background: reward.swatch }}
      >
        {icon}
      </div>
    );
  }

  if (reward.kind === 'car_color') {
    return (
      <div className={`relative ${sizeClass} shrink-0`}>
        <div className="ug-cut-sm flex h-full w-full items-center justify-center border border-white/25 bg-[#090b12] p-1.5 shadow-inner">
          <div
            className="ug-cut-sm h-full w-full border border-white/35 shadow-md"
            style={{ background: reward.swatch }}
          />
        </div>
        <span className="ug-cut-sm absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center border border-orange-400/70 bg-[#090b12] text-orange-300">
          <Palette className="h-3 w-3" />
        </span>
      </div>
    );
  }

  if (reward.kind === 'visual') {
    const isTopMilestone =
      reward.level === 100 || reward.level === 50 || reward.level === 95;
    return (
      <div
        className={`ug-cut-sm relative flex ${sizeClass} shrink-0 items-center justify-center border border-white/30 shadow-lg`}
        style={{ background: reward.swatch }}
      >
        <div className="ug-cut-sm flex h-8 w-8 items-center justify-center border border-white/20 bg-black/45">
          {isTopMilestone ? (
            <Crown className="h-4.5 w-4.5 text-amber-300" />
          ) : (
            <Sparkles className="h-4.5 w-4.5 text-white" />
          )}
        </div>
      </div>
    );
  }

  if (reward.kind === 'crate') {
    return (
      <div
        className={`ug-cut-sm relative flex ${sizeClass} shrink-0 items-center justify-center border border-white/30 shadow-lg`}
        style={{ background: reward.swatch }}
      >
        <Package
          className={`${iconClass} text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]`}
        />
      </div>
    );
  }

  return (
    <div
      className={`ug-cut-sm relative flex ${sizeClass} shrink-0 items-center justify-center border border-amber-400/30 bg-gradient-to-br from-amber-500/20 to-orange-500/10 shadow-inner`}
    >
      <Coins className={`${iconClass} text-amber-300`} />
    </div>
  );
}

export const LevelRoadModal: React.FC<LevelRoadModalProps> = ({
  open,
  playerLevel,
  claimedLevels,
  focusLevel,
  onClose,
  onClaimLevel,
  onClaimAll,
}) => {
  const [recentlyClaimed, setRecentlyClaimed] = useState<number | null>(null);
  const clampedProgressLevel = Math.min(
    MAX_LEVEL_ROAD_LEVEL,
    Math.max(1, playerLevel.level),
  );
  const [visibleRangeStart, setVisibleRangeStart] = useState<number>(() => {
    const found = TIER_RANGES.find(
      (r) => clampedProgressLevel >= r.start && clampedProgressLevel <= r.end,
    );
    return found ? found.start : 1;
  });

  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const claimedSet = useMemo(() => new Set(claimedLevels), [claimedLevels]);
  const currentRankTier = useMemo(
    () => getDriverRankTier(playerLevel.level),
    [playerLevel.level],
  );
  const unclaimedCount = useMemo(
    () => getUnclaimedLevelRewardsCount(playerLevel.level, claimedLevels),
    [playerLevel.level, claimedLevels],
  );

  const reversedRewards = useMemo(() => [...LEVEL_ROAD_REWARDS].reverse(), []);

  // Goal-Gradient UX: find next upcoming major milestone above current level
  const nextMilestone = useMemo(() => {
    for (const r of LEVEL_ROAD_REWARDS) {
      if (r.level > playerLevel.level && isSpecialMilestone(r)) {
        return r;
      }
    }
    return null;
  }, [playerLevel.level]);

  const updateVisibleRangeFromLevel = useCallback((lv: number) => {
    const found = TIER_RANGES.find((r) => lv >= r.start && lv <= r.end);
    if (found) {
      setVisibleRangeStart(found.start);
    }
  }, []);

  const scrollToLevel = useCallback(
    (targetLevel: number, behavior: ScrollBehavior = 'smooth') => {
      const container = listScrollRef.current;
      const clamped = Math.max(1, Math.min(MAX_LEVEL_ROAD_LEVEL, targetLevel));
      updateVisibleRangeFromLevel(clamped);
      const rowEl = rowRefs.current.get(clamped);
      if (!container || !rowEl) return;
      const maxScroll = Math.max(
        0,
        container.scrollHeight - container.clientHeight,
      );
      const targetTop =
        rowEl.offsetTop - container.clientHeight * 0.5 + rowEl.offsetHeight * 0.5;
      container.scrollTo({
        top: Math.max(0, Math.min(maxScroll, targetTop)),
        behavior,
      });
    },
    [updateVisibleRangeFromLevel],
  );

  const handleListScroll = useCallback(() => {
    const container = listScrollRef.current;
    if (!container) return;
    const centerY = container.scrollTop + container.clientHeight * 0.5;
    const row76 = rowRefs.current.get(76);
    const row51 = rowRefs.current.get(51);
    const row26 = rowRefs.current.get(26);

    if (row76 && centerY <= row76.offsetTop + row76.offsetHeight) {
      setVisibleRangeStart(76);
    } else if (row51 && centerY <= row51.offsetTop + row51.offsetHeight) {
      setVisibleRangeStart(51);
    } else if (row26 && centerY <= row26.offsetTop + row26.offsetHeight) {
      setVisibleRangeStart(26);
    } else {
      setVisibleRangeStart(1);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => {
      if (focusLevel && focusLevel >= 1 && focusLevel <= MAX_LEVEL_ROAD_LEVEL) {
        scrollToLevel(focusLevel, 'auto');
        return;
      }
      let firstUnclaimed: number | null = null;
      for (let lv = 1; lv <= clampedProgressLevel; lv++) {
        if (!claimedSet.has(lv)) {
          firstUnclaimed = lv;
          break;
        }
      }
      scrollToLevel(firstUnclaimed ?? clampedProgressLevel, 'auto');
    });
    return () => window.cancelAnimationFrame(id);
  }, [open, focusLevel, clampedProgressLevel, claimedSet, scrollToLevel]);

  if (!open) return null;

  const handleClaimNode = (reward: LevelRoadReward) => {
    playLevelRewardClaimSfx(reward.exclusive || reward.kind === 'crate');
    setRecentlyClaimed(reward.level);
    onClaimLevel(reward.level);
    window.setTimeout(() => {
      setRecentlyClaimed((prev) => (prev === reward.level ? null : prev));
    }, 900);
  };

  const handleClaimAllClick = () => {
    playLevelRewardClaimSfx(true);
    onClaimAll();
  };

  const currentProgressPct = Math.round(
    Math.max(0, Math.min(1, playerLevel.progressRatio)) * 100,
  );
  const hasBulkPrimaryCta = unclaimedCount > 0;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-0 z-40 flex items-end justify-center bg-black/86 p-0 sm:items-center sm:p-4"
    >
      <div
        className="animate-sheet-up ug-sheet flex h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-white/15 sm:ug-cut sm:h-[90vh] sm:w-[min(94vw,680px)] sm:rounded-none sm:border"
        style={{
          paddingTop: 'max(0px, env(safe-area-inset-top))',
        }}
      >
        {/* 1. TOP ZONE: Read-Only Rank Status + Isolated 44x44 Close Button */}
        <div className="shrink-0 border-b border-white/10 bg-[#0b0d14]/98 px-4 py-3 sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <DriverLevelEmblem level={playerLevel.level} size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                  <span className="text-orange-400">Seviye Yolu</span>
                  <span aria-hidden="true" className="text-zinc-500">
                    ·
                  </span>
                  <span className="font-mono-num text-zinc-300">
                    {playerLevel.totalXp.toLocaleString('tr-TR')} XP
                  </span>
                </div>
                <h2
                  className={`truncate font-display italic text-base font-extrabold uppercase sm:text-lg ${currentRankTier.textClass}`}
                >
                  SV. {playerLevel.level} · {playerLevel.rankTitle}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="ug-cut-sm ug-btn-metal flex h-11 w-11 shrink-0 items-center justify-center cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* XP Telemetry & Goal-Gradient Next Milestone Preview */}
          <div className="mt-3 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-200">
                Seviye {playerLevel.level + 1} İlerlemesi
              </span>
              <span className="font-mono-num font-bold text-orange-300">
                {playerLevel.currentLevelXp.toLocaleString('tr-TR')} /{' '}
                {playerLevel.nextLevelXpRequired.toLocaleString('tr-TR')} XP
              </span>
            </div>
            <SegmentedXpBar
              level={playerLevel.level}
              progressRatio={playerLevel.progressRatio}
              segments={12}
              heightClass="h-2.5"
            />

            {nextMilestone && (
              <button
                type="button"
                onClick={() => scrollToLevel(nextMilestone.level)}
                className="mt-0.5 flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-white/12 bg-[#121623] px-3 py-2 text-left transition-colors hover:border-orange-400/50 cursor-pointer"
              >
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="shrink-0 font-semibold text-zinc-300">
                    Sıradaki Özel Ödül:
                  </span>
                  <span className="truncate font-bold text-white">
                    SV.{nextMilestone.level} · {nextMilestone.title}
                  </span>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
              </button>
            )}
          </div>
        </div>

        {/* 2. MIDDLE SCROLLABLE TRACK: Chunked 25-Level Chapters & Clear Hierarchy */}
        <div
          ref={listScrollRef}
          onScroll={handleListScroll}
          className="ug-carbon custom-scroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-[#080a10] px-4 py-3 sm:px-5"
        >
          <div className="relative mx-auto flex w-full flex-col">
            {reversedRewards.map((reward) => {
              const isUnlocked = playerLevel.level >= reward.level;
              const isClaimed = claimedSet.has(reward.level);
              const isClaimable = isUnlocked && !isClaimed;
              const isCurrent =
                playerLevel.level === reward.level ||
                (playerLevel.level >= MAX_LEVEL_ROAD_LEVEL &&
                  reward.level === MAX_LEVEL_ROAD_LEVEL);
              const isFocused = focusLevel === reward.level;
              const isJustClaimed = recentlyClaimed === reward.level;
              const isMilestone = isSpecialMilestone(reward);
              const rMeta = ITEM_RARITY_META[reward.rarity];
              const chapterHeader = CHAPTER_HEADERS[reward.level];

              const lowerRailFilled = playerLevel.level >= reward.level;
              const upperRailFillPct =
                playerLevel.level > reward.level
                  ? 100
                  : playerLevel.level === reward.level
                    ? currentProgressPct
                    : 0;

              const highlightTag = isCurrent
                ? 'Şu Anki Seviyen'
                : reward.level === 100
                  ? 'Büyük Final Ödülü'
                  : reward.kind === 'powerup_unlock'
                    ? 'Otoyol Gücü Açılır'
                    : reward.kind === 'crate'
                      ? 'Ücretsiz Kasa'
                      : reward.exclusive
                        ? reward.badgeLabel
                        : 'Altın Ödülü';

              return (
                <React.Fragment key={reward.level}>
                  {/* Miller's Law Chapter Divider every 25 levels */}
                  {chapterHeader && (
                    <div className="my-2 flex items-center gap-2.5">
                      <span className="ug-skew shrink-0 border border-orange-400/40 bg-orange-500/15 px-2.5 py-1 font-mono-num text-xs font-extrabold text-orange-200">
                        {chapterHeader.badge}
                      </span>
                      <span className="font-display italic text-xs font-bold uppercase tracking-wider text-zinc-300">
                        {chapterHeader.title}
                      </span>
                      <div className="h-px flex-1 bg-white/10" />
                    </div>
                  )}

                  <div
                    ref={(el) => {
                      if (el) {
                        rowRefs.current.set(reward.level, el);
                      } else {
                        rowRefs.current.delete(reward.level);
                      }
                    }}
                    className="relative flex items-stretch"
                  >
                    {/* Left Vertical Asphalt Highway Rail + Single Level Emblem */}
                    <div className="relative flex w-12 shrink-0 flex-col items-center justify-center py-1 sm:w-14">
                      {reward.level < MAX_LEVEL_ROAD_LEVEL && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-0 bottom-1/2 left-1/2 w-2.5 -translate-x-1/2 border-x border-white/14 bg-[#0c0f18]"
                        >
                          <div
                            className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 opacity-30"
                            style={{
                              backgroundImage:
                                'repeating-linear-gradient(0deg, #ffffff 0px, #ffffff 8px, transparent 8px, transparent 18px)',
                            }}
                          />
                          {upperRailFillPct > 0 && (
                            <div
                              className="absolute inset-x-0 bottom-0 w-full bg-gradient-to-t from-amber-400 via-orange-500 to-rose-600 shadow-[0_0_12px_rgba(234,88,12,0.55)] transition-[height] duration-300"
                              style={{ height: `${upperRailFillPct}%` }}
                            />
                          )}
                        </div>
                      )}

                      {reward.level > 1 && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 bottom-0 left-1/2 w-2.5 -translate-x-1/2 border-x border-white/14 bg-[#0c0f18]"
                        >
                          <div
                            className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 opacity-30"
                            style={{
                              backgroundImage:
                                'repeating-linear-gradient(0deg, #ffffff 0px, #ffffff 8px, transparent 8px, transparent 18px)',
                            }}
                          />
                          {lowerRailFilled && (
                            <div className="h-full w-full bg-gradient-to-t from-rose-600 via-orange-500 to-amber-400 shadow-[0_0_12px_rgba(234,88,12,0.55)]" />
                          )}
                        </div>
                      )}

                      <div
                        className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center transition-transform ${
                          isClaimable
                            ? 'scale-108 drop-shadow-[0_0_12px_rgba(249,115,22,0.85)]'
                            : isCurrent
                              ? 'scale-105 drop-shadow-[0_0_10px_rgba(249,115,22,0.6)]'
                              : isUnlocked
                                ? ''
                                : 'opacity-65 saturate-50'
                        }`}
                      >
                        <DriverLevelEmblem
                          level={reward.level}
                          size="md"
                          className="!h-11 !w-11"
                        />
                        {isClaimed && (
                          <span className="absolute -right-1 -bottom-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-zinc-950 bg-emerald-400 text-zinc-950 shadow-sm">
                            <CheckCircle2 className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Horizontal Connector */}
                    <div className="flex w-2.5 shrink-0 items-center sm:w-3.5">
                      <div
                        aria-hidden="true"
                        className={`h-0.5 w-full ${
                          isUnlocked
                            ? 'bg-gradient-to-r from-orange-400 to-rose-500'
                            : 'bg-white/12'
                        }`}
                      />
                    </div>

                    {/* Reward Card (Clean Hierarchy, No Repeated Level Numbers) */}
                    <div className="min-w-0 flex-1 py-1">
                      <div
                        onClick={
                          isClaimable ? () => handleClaimNode(reward) : undefined
                        }
                        className={`relative flex min-h-[76px] items-center gap-3 overflow-hidden rounded-xl border px-3.5 py-3 transition-colors ${
                          isClaimable ? 'cursor-pointer active:scale-[0.99]' : ''
                        } ${
                          isJustClaimed
                            ? 'border-emerald-400 bg-emerald-950/65 shadow-[0_0_22px_rgba(52,211,153,0.35)]'
                            : isClaimable
                              ? 'border-amber-400/85 bg-gradient-to-r from-[#231a15] via-[#171825] to-[#111521] shadow-[0_4px_18px_rgba(245,158,11,0.18)]'
                              : isFocused
                                ? 'border-cyan-400/80 bg-[#131a28] shadow-[0_0_18px_rgba(56,189,248,0.22)]'
                                : isCurrent
                                  ? 'border-orange-500/65 bg-gradient-to-r from-[#1e1622] to-[#111520]'
                                  : isClaimed
                                    ? 'border-emerald-500/30 bg-[#0d1419]/90'
                                    : isMilestone
                                      ? `${rMeta.borderClass} bg-gradient-to-r from-[#181d2c] to-[#10131e]`
                                      : 'border-white/10 bg-[#10141f]'
                        }`}
                      >
                        {/* Left Rarity Accent Bar on Milestones & Active Cards */}
                        {(isMilestone || isClaimable || isCurrent) && (
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-y-0 left-0 w-1.5 ${
                              isClaimable
                                ? 'bg-gradient-to-b from-amber-300 via-orange-500 to-rose-500'
                                : rMeta.barClass
                            }`}
                          />
                        )}

                        {/* Artwork */}
                        {renderRewardArtwork(reward, isMilestone)}

                        {/* Readable Text Stack (>= 12px labels, 15-16px title, high contrast) */}
                        <div className="min-w-0 flex-1">
                          <div
                            className={`truncate text-xs font-semibold ${
                              isCurrent
                                ? 'font-bold text-orange-300'
                                : reward.kind === 'powerup_unlock'
                                  ? 'text-cyan-300'
                                  : reward.level === 100
                                    ? 'text-rose-300'
                                    : reward.exclusive || reward.kind === 'crate'
                                      ? 'text-amber-300'
                                      : 'text-zinc-300'
                            }`}
                          >
                            {highlightTag}
                          </div>

                          <div className="mt-0.5 line-clamp-2 font-display italic text-[15px] font-extrabold uppercase leading-snug text-white sm:text-base">
                            {reward.title}
                          </div>

                          {reward.bonusGold ? (
                            <div className="mt-1 flex items-center gap-1 font-mono-num text-xs font-bold text-amber-300">
                              <Coins className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                              <span>
                                +{reward.bonusGold.toLocaleString('tr-TR')} Altın
                              </span>
                            </div>
                          ) : null}
                        </div>

                        {/* Right Action / State Column (44x44px minimum touch target) */}
                        <div className="shrink-0">
                          {isClaimable ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleClaimNode(reward);
                              }}
                              className={`ug-cut-sm flex min-h-[44px] min-w-[86px] items-center justify-center gap-1.5 px-3 font-display italic text-xs font-extrabold uppercase tracking-wider whitespace-nowrap transition-transform active:scale-95 cursor-pointer ${
                                hasBulkPrimaryCta
                                  ? 'border border-amber-400/75 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                                  : 'ug-btn-fire'
                              }`}
                            >
                              {reward.kind === 'crate' ? (
                                <>
                                  <Package className="h-4 w-4 shrink-0" />
                                  <span>AÇ</span>
                                </>
                              ) : (
                                <>
                                  <Gift className="h-4 w-4 shrink-0" />
                                  <span>TOPLA</span>
                                </>
                              )}
                            </button>
                          ) : isClaimed ? (
                            <div className="flex min-h-[44px] items-center justify-center gap-1 px-2 text-xs font-bold text-emerald-300">
                              <CheckCircle2 className="h-4 w-4 shrink-0" />
                              <span>Alındı</span>
                            </div>
                          ) : (
                            <div
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-[#0b0e16] text-zinc-400"
                              aria-label="Kilitli"
                            >
                              <Lock className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* 3. BOTTOM THUMB-ZONE DOCK: Single Primary CTA + 44px Stage Navigation */}
        <div
          className="shrink-0 border-t border-white/12 bg-[#0b0d14]/98 px-4 pt-2.5"
          style={{
            paddingBottom: 'calc(12px + max(0px, env(safe-area-inset-bottom)))',
          }}
        >
          {/* Single Dominant Primary CTA when rewards are ready */}
          {hasBulkPrimaryCta && (
            <button
              type="button"
              onClick={handleClaimAllClick}
              className="ug-cut-sm ug-btn-fire mb-2.5 flex h-12 w-full items-center justify-center gap-2 font-display italic text-sm font-extrabold uppercase tracking-wider shadow-lg active:scale-[0.98] cursor-pointer"
            >
              <Gift className="h-4.5 w-4.5 shrink-0" />
              <span>
                {unclaimedCount > 1
                  ? `Tüm Ödülleri Topla (${unclaimedCount})`
                  : 'Hazır Ödülü Topla'}
              </span>
            </button>
          )}

          {/* Ergonomic Thumb-Zone Quick-Jump Bar (>= 44px height, 8px gap) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollToLevel(clampedProgressLevel)}
              className="ug-cut-sm flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 border border-orange-500/55 bg-orange-500/18 px-3 font-display text-xs font-extrabold uppercase text-orange-200 whitespace-nowrap transition-colors hover:bg-orange-500/28 active:scale-95 cursor-pointer"
            >
              <Navigation className="h-3.5 w-3.5 shrink-0" />
              <span>SV.{playerLevel.level}</span>
            </button>

            <div className="grid flex-1 grid-cols-4 gap-2">
              {TIER_RANGES.map((range) => {
                const isActiveView = visibleRangeStart === range.start;
                return (
                  <button
                    key={range.label}
                    type="button"
                    onClick={() => scrollToLevel(range.start)}
                    className={`ug-cut-sm flex min-h-[44px] items-center justify-center border px-1.5 font-mono-num text-xs font-bold whitespace-nowrap transition-colors active:scale-95 cursor-pointer ${
                      isActiveView
                        ? 'border-orange-400/70 bg-white/14 text-white'
                        : 'border-white/10 bg-[#121622] text-zinc-300 hover:border-orange-500/45 hover:text-white'
                    }`}
                  >
                    {range.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
