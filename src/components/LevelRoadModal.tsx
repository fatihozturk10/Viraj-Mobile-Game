import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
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
  { label: '1–25', start: 1, end: 25 },
  { label: '26–50', start: 26, end: 50 },
  { label: '51–75', start: 51, end: 75 },
  { label: '76–100', start: 76, end: 100 },
] as const;

function renderRewardArtwork(
  reward: LevelRoadReward,
  isHighlight: boolean,
): React.ReactNode {
  const sizeClass = isHighlight
    ? 'h-13 w-13 sm:h-14 sm:w-14'
    : 'h-11 w-11 sm:h-12 sm:w-12';
  const iconClass = isHighlight ? 'h-6 w-6 sm:h-7 sm:w-7' : 'h-5 w-5 sm:h-6 sm:w-6';

  if (reward.kind === 'powerup_unlock') {
    const icon =
      reward.powerUpId === 'nitro' ? (
        <Flame
          className={`${iconClass} text-cyan-200 drop-shadow-[0_0_10px_rgba(34,211,238,0.85)]`}
        />
      ) : reward.powerUpId === 'repair' ? (
        <HeartPulse
          className={`${iconClass} text-emerald-200 drop-shadow-[0_0_10px_rgba(52,211,153,0.85)]`}
        />
      ) : reward.powerUpId === 'magnet' ? (
        <Magnet
          className={`${iconClass} text-rose-200 drop-shadow-[0_0_10px_rgba(251,113,133,0.85)]`}
        />
      ) : (
        <Zap
          className={`${iconClass} fill-orange-300 text-orange-100 drop-shadow-[0_0_10px_rgba(249,115,22,0.9)]`}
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
        <span className="ug-cut-sm absolute -right-1 -bottom-1 flex h-4.5 w-4.5 items-center justify-center border border-orange-400/70 bg-[#090b12] text-orange-300">
          <Palette className="h-2.5 w-2.5" />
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
      className={`ug-cut-sm relative flex ${sizeClass} shrink-0 items-center justify-center border border-orange-400/35 bg-gradient-to-br from-orange-500/20 to-amber-500/10 shadow-inner`}
    >
      <Coins className={`${iconClass} text-amber-400`} />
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

  const clampedProgressLevel = Math.min(
    MAX_LEVEL_ROAD_LEVEL,
    Math.max(1, playerLevel.level),
  );

  const reversedRewards = useMemo(() => [...LEVEL_ROAD_REWARDS].reverse(), []);

  const scrollToLevel = useCallback(
    (targetLevel: number, behavior: ScrollBehavior = 'smooth') => {
      const container = listScrollRef.current;
      const clamped = Math.max(1, Math.min(MAX_LEVEL_ROAD_LEVEL, targetLevel));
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
    [],
  );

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

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-0 z-40 flex items-end justify-center bg-black/86 p-0 sm:items-center sm:p-4"
    >
      <div
        className="animate-sheet-up ug-sheet flex h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t sm:ug-cut sm:h-[90vh] sm:w-[min(94vw,760px)] sm:rounded-none sm:border"
        style={{
          paddingBottom: 'max(0px, env(safe-area-inset-bottom))',
        }}
      >
        {/* Top Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-white/10 bg-[#0b0d14]/95 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <DriverLevelEmblem level={playerLevel.level} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
                <span className="text-orange-400">Şöhret Yolu</span>
                <span aria-hidden="true">·</span>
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

          <div className="flex shrink-0 items-center gap-2">
            {unclaimedCount > 0 && (
              <button
                type="button"
                onClick={handleClaimAllClick}
                className="hidden sm:flex ug-cut-sm ug-btn-fire h-10 items-center gap-1.5 px-3.5 font-display italic text-xs font-extrabold uppercase tracking-wider whitespace-nowrap active:scale-95 cursor-pointer"
              >
                <Gift className="h-4 w-4 shrink-0" />
                <span>Tümünü Topla ({unclaimedCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="ug-cut-sm ug-btn-metal flex h-11 w-11 items-center justify-center cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Compact XP Progress & Quick Jump Bar */}
        <div className="shrink-0 flex flex-col gap-2 border-b border-white/10 bg-[#0f131d] px-4 py-2.5 sm:px-5">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-zinc-300">
                Seviye {playerLevel.level + 1} Hedefi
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
              heightClass="h-2"
            />
          </div>

          {/* Single-row horizontally scrollable quick jumps for mobile thumbs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => scrollToLevel(clampedProgressLevel)}
              className="ug-cut-sm flex min-h-[36px] shrink-0 items-center gap-1 border border-orange-500/50 bg-orange-500/18 px-3 font-display text-[11px] font-bold uppercase text-orange-200 whitespace-nowrap transition-colors hover:bg-orange-500/28 cursor-pointer"
            >
              <Navigation className="h-3 w-3 shrink-0" />
              <span>SV.{playerLevel.level}</span>
            </button>
            {TIER_RANGES.map((range) => {
              const isCurrentTier =
                clampedProgressLevel >= range.start &&
                clampedProgressLevel <= range.end;
              return (
                <button
                  key={range.label}
                  type="button"
                  onClick={() => scrollToLevel(range.start)}
                  className={`ug-cut-sm min-h-[36px] shrink-0 border px-3 font-mono-num text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    isCurrentTier
                      ? 'border-white/25 bg-white/10 text-white'
                      : 'border-white/10 bg-[#090b12] text-zinc-400 hover:border-orange-500/50 hover:text-orange-200'
                  }`}
                >
                  {range.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Vertical Highway Progression Track (Bottom-to-Top: SV.1 -> SV.100) */}
        <div
          ref={listScrollRef}
          className="ug-carbon custom-scroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-[#080a10] px-2.5 py-2 sm:px-5 sm:py-3"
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
              const isMilestone =
                reward.exclusive ||
                reward.kind === 'powerup_unlock' ||
                reward.kind === 'crate' ||
                reward.level === 50 ||
                reward.level === 100;
              const rMeta = ITEM_RARITY_META[reward.rarity];

              const lowerRailFilled = playerLevel.level >= reward.level;
              const upperRailFillPct =
                playerLevel.level > reward.level
                  ? 100
                  : playerLevel.level === reward.level
                    ? currentProgressPct
                    : 0;

              const highlightTag = isCurrent
                ? 'Buradasın'
                : reward.level === 100
                  ? 'Büyük Final'
                  : reward.kind === 'powerup_unlock'
                    ? 'Güç Açılışı'
                    : reward.exclusive
                      ? 'Seviye Özel'
                      : reward.badgeLabel;

              return (
                <div
                  key={reward.level}
                  ref={(el) => {
                    if (el) {
                      rowRefs.current.set(reward.level, el);
                    } else {
                      rowRefs.current.delete(reward.level);
                    }
                  }}
                  className="relative flex items-stretch"
                >
                  {/* Left Vertical Asphalt Highway Rail + Level Emblem */}
                  <div className="relative flex w-14 shrink-0 flex-col items-center justify-center py-1.5 sm:w-16">
                    {/* Upper rail half connecting upward to next level */}
                    {reward.level < MAX_LEVEL_ROAD_LEVEL && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 bottom-1/2 left-1/2 w-3 -translate-x-1/2 border-x border-white/14 bg-[#0c0f18]"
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

                    {/* Lower rail half connecting downward to previous level */}
                    {reward.level > 1 && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 bottom-0 left-1/2 w-3 -translate-x-1/2 border-x border-white/14 bg-[#0c0f18]"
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

                    {/* Level Node Emblem */}
                    <div
                      className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center transition-transform sm:h-12 sm:w-12 ${
                        isClaimable
                          ? 'scale-108 drop-shadow-[0_0_12px_rgba(249,115,22,0.85)]'
                          : isCurrent
                            ? 'scale-106 drop-shadow-[0_0_10px_rgba(249,115,22,0.6)]'
                            : isUnlocked
                              ? ''
                              : 'opacity-55 saturate-50'
                      }`}
                    >
                      <DriverLevelEmblem
                        level={reward.level}
                        size="md"
                        className="!h-11 !w-11 sm:!h-12 sm:!w-12"
                      />
                      {isClaimed && (
                        <span className="absolute -right-1 -bottom-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-zinc-950 bg-emerald-400 text-zinc-950 shadow-sm">
                          <CheckCircle2 className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Short Horizontal Connector Stem */}
                  <div className="flex w-2.5 shrink-0 items-center sm:w-4">
                    <div
                      aria-hidden="true"
                      className={`h-0.5 w-full ${
                        isUnlocked
                          ? 'bg-gradient-to-r from-orange-400 to-rose-500'
                          : 'bg-white/12'
                      }`}
                    />
                  </div>

                  {/* Full-Width Horizontal Reward Card */}
                  <div className="min-w-0 flex-1 py-1.5">
                    <div
                      className={`ug-cut relative flex items-center gap-3 overflow-hidden border px-3 transition-colors sm:gap-3.5 sm:px-4 ${
                        isMilestone ? 'py-3 sm:py-3.5' : 'py-2.5'
                      } ${
                        isJustClaimed
                          ? 'border-emerald-400 bg-emerald-950/65 shadow-[0_0_22px_rgba(52,211,153,0.35)]'
                          : isClaimable
                            ? 'border-orange-400/85 bg-gradient-to-r from-[#211724] via-[#171622] to-[#111521] shadow-[0_0_20px_rgba(234,88,12,0.22)]'
                            : isFocused
                              ? 'border-cyan-400/80 bg-[#131a28] shadow-[0_0_18px_rgba(56,189,248,0.22)]'
                              : isCurrent
                                ? 'border-orange-500/55 bg-gradient-to-r from-[#1b1520] to-[#111520]'
                                : isClaimed
                                  ? 'border-emerald-500/25 bg-[#0d1419]/85'
                                  : isMilestone
                                    ? `${rMeta.borderClass} bg-gradient-to-r from-[#181d2c] to-[#10131e]`
                                    : 'border-white/10 bg-[#111520]/85'
                      }`}
                    >
                      {/* Subtle top rarity accent bar */}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-x-0 top-0 ${
                          isMilestone ? 'h-[3px]' : 'h-[2px]'
                        } ${rMeta.barClass}`}
                      />

                      {/* Artwork */}
                      {renderRewardArtwork(reward, isMilestone)}

                      {/* Middle Info Stack (unboxed clean metadata + title + subtitle) */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wide">
                          <span className="font-mono-num text-zinc-400">
                            SV.{reward.level}
                          </span>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span
                            className={`truncate ${
                              isCurrent
                                ? 'font-bold text-orange-300'
                                : reward.kind === 'powerup_unlock'
                                  ? 'text-cyan-300'
                                  : reward.level === 100
                                    ? 'text-rose-300'
                                    : reward.exclusive
                                      ? 'text-amber-300'
                                      : 'text-zinc-400'
                            }`}
                          >
                            {highlightTag}
                          </span>
                        </div>

                        <div className="mt-0.5 truncate font-display italic text-sm font-extrabold uppercase leading-tight text-white sm:text-[15px]">
                          {reward.title}
                        </div>

                        {reward.bonusGold ? (
                          <div className="mt-0.5 flex items-center gap-1 font-mono-num text-[11px] font-bold text-amber-300">
                            <Coins className="h-3 w-3 text-amber-400 shrink-0" />
                            <span>+{reward.bonusGold.toLocaleString('tr-TR')} Altın</span>
                          </div>
                        ) : null}
                      </div>

                      {/* Right Action / State Column (min 44px mobile touch target) */}
                      <div className="shrink-0">
                        {isClaimable ? (
                          <button
                            type="button"
                            onClick={() => handleClaimNode(reward)}
                            className="ug-cut-sm ug-btn-fire flex h-11 min-w-[82px] items-center justify-center gap-1.5 px-3 font-display italic text-xs font-extrabold uppercase tracking-wider whitespace-nowrap active:scale-95 sm:min-w-[104px] cursor-pointer"
                          >
                            {reward.kind === 'crate' ? (
                              <>
                                <Package className="h-3.5 w-3.5 shrink-0" />
                                <span>AÇ</span>
                              </>
                            ) : (
                              <>
                                <Gift className="h-3.5 w-3.5 shrink-0" />
                                <span>TOPLA</span>
                              </>
                            )}
                          </button>
                        ) : isClaimed ? (
                          <div className="flex h-11 min-w-[76px] items-center justify-center gap-1 px-2 text-[11px] font-bold text-emerald-300 sm:min-w-[92px]">
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            <span>Alındı</span>
                          </div>
                        ) : (
                          <div className="flex h-11 min-w-[66px] items-center justify-center gap-1 px-2 font-mono-num text-[11px] font-bold text-zinc-500 sm:min-w-[80px]">
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                            <span>SV.{reward.level}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile Thumb-Zone Sticky Claim-All CTA (shown only when rewards are waiting) */}
        {unclaimedCount > 0 && (
          <div className="shrink-0 border-t border-white/10 bg-[#0b0d14]/95 px-4 py-2.5 sm:hidden">
            <button
              type="button"
              onClick={handleClaimAllClick}
              className="ug-cut-sm ug-btn-fire flex h-12 w-full items-center justify-center gap-2 font-display italic text-sm font-extrabold uppercase tracking-wider active:scale-[0.98] cursor-pointer"
            >
              <Gift className="h-4 w-4 shrink-0" />
              <span>Tüm Ödülleri Topla ({unclaimedCount})</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
