import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Box,
  CheckCircle2,
  Coins,
  Flame,
  Gem,
  Gift,
  PlayCircle,
  X,
} from 'lucide-react';
import {
  adManager,
  DAILY_STREAK_REWARDS,
  DAILY_WHEEL_SLICES,
  WheelSlice,
} from '../services/adManager';

export interface DailyStreakView {
  availableToday: boolean;
  activeStreakCount: number;
  nextDay: number;
  nextRewardGold: number;
}

interface DailyWheelModalProps {
  open: boolean;
  freeAvailable: boolean;
  extraAdAvailable: boolean;
  extraAdRemaining: number;
  streakStatus: DailyStreakView;
  onSpinFree: () => number; // returns winning slice index
  onWatchAdForExtraSpin: (onGranted: () => void) => void;
  onClaimSlice: (slice: WheelSlice) => void;
  onClaimStreakFree: () => void;
  onWatchAdDoubleStreak: (day: number, baseAmount: number) => void;
  onClose: () => void;
}

const SLICE_COUNT = DAILY_WHEEL_SLICES.length;
const SLICE_DEG = 360 / SLICE_COUNT;

function polarToCartesian(cx: number, cy: number, r: number, angleDegFromTop: number) {
  const rad = ((angleDegFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeWedgePath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startDeg: number,
  endDeg: number,
): string {
  const oStart = polarToCartesian(cx, cy, rOuter, startDeg);
  const oEnd = polarToCartesian(cx, cy, rOuter, endDeg);
  const iEnd = polarToCartesian(cx, cy, rInner, endDeg);
  const iStart = polarToCartesian(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${oStart.x.toFixed(2)} ${oStart.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${oEnd.x.toFixed(2)} ${oEnd.y.toFixed(2)}`,
    `L ${iEnd.x.toFixed(2)} ${iEnd.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${iStart.x.toFixed(2)} ${iStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function describeArcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const DailyWheelModal: React.FC<DailyWheelModalProps> = React.memo(
  ({
    open,
    freeAvailable,
    extraAdAvailable,
    extraAdRemaining,
    streakStatus,
    onSpinFree,
    onWatchAdForExtraSpin,
    onClaimSlice,
    onClaimStreakFree,
    onWatchAdDoubleStreak,
    onClose,
  }) => {
  const [activeTab, setActiveTab] = useState<'streak' | 'wheel'>('streak');
  const [rotationDeg, setRotationDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [extraSpinUnlocked, setExtraSpinUnlocked] = useState(false);
  const [wonSlice, setWonSlice] = useState<WheelSlice | null>(null);
  const wheelContainerRef = useRef<HTMLDivElement | null>(null);
  const rotationRef = useRef(0);
  const spinTimerRef = useRef<number | null>(null);
  const dragRef = useRef<{
    pointerId: number | null;
    lastAngle: number;
    lastTime: number;
    velocityDegPerSec: number;
    totalAbsDeg: number;
  }>({
    pointerId: null,
    lastAngle: 0,
    lastTime: 0,
    velocityDegPerSec: 0,
    totalAbsDeg: 0,
  });

  useEffect(() => {
    if (!open) {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
        spinTimerRef.current = null;
      }
      setSpinning(false);
      setDragging(false);
      setExtraSpinUnlocked(false);
      dragRef.current.pointerId = null;
      setWonSlice(null);
    } else {
      setActiveTab(streakStatus.availableToday ? 'streak' : 'wheel');
    }
  }, [open, streakStatus.availableToday]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const canSpinNow = freeAvailable || extraSpinUnlocked;

  const startSpin = (
    targetIdx: number,
    baseRotationDeg = rotationRef.current,
    direction: 1 | -1 = 1,
    extraTurns = 5,
  ) => {
    if (spinning) return;
    setSpinning(true);
    setDragging(false);
    setWonSlice(null);
    const slice = DAILY_WHEEL_SLICES[targetIdx];
    const centerAngle = targetIdx * SLICE_DEG + SLICE_DEG / 2;
    const jitter = (Math.random() - 0.5) * (SLICE_DEG * 0.45);
    const currentMod = ((baseRotationDeg % 360) + 360) % 360;
    const desiredMod = (((360 - centerAngle + jitter) % 360) + 360) % 360;
    const deltaMod =
      direction === 1
        ? (desiredMod - currentMod + 360) % 360
        : (currentMod - desiredMod + 360) % 360;
    const nextRot =
      direction === 1
        ? baseRotationDeg + 360 * extraTurns + deltaMod
        : baseRotationDeg - (360 * extraTurns + deltaMod);

    rotationRef.current = nextRot;
    window.requestAnimationFrame(() => {
      setRotationDeg(nextRot);
    });

    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
    }
    spinTimerRef.current = window.setTimeout(() => {
      spinTimerRef.current = null;
      setSpinning(false);
      setWonSlice(slice);
      onClaimSlice(slice);
    }, 3400);
  };

  const triggerSpin = (direction: 1 | -1 = 1, extraTurns = 5) => {
    if (spinning) return;
    if (freeAvailable) {
      const idx = onSpinFree();
      startSpin(idx, rotationRef.current, direction, extraTurns);
    } else if (extraSpinUnlocked) {
      setExtraSpinUnlocked(false);
      startSpin(
        adManager.pickRandomWheelSlice(),
        rotationRef.current,
        direction,
        extraTurns,
      );
    }
  };

  const getPointerAngleDeg = (clientX: number, clientY: number): number => {
    const el = wheelContainerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(clientY - cy, clientX - cx) * (180 / Math.PI);
  };

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSpinNow || spinning) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const angle = getPointerAngleDeg(e.clientX, e.clientY);
    dragRef.current = {
      pointerId: e.pointerId,
      lastAngle: angle,
      lastTime: performance.now(),
      velocityDegPerSec: 0,
      totalAbsDeg: 0,
    };
    setDragging(true);
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (st.pointerId !== e.pointerId || spinning) return;
    e.stopPropagation();
    const now = performance.now();
    const angle = getPointerAngleDeg(e.clientX, e.clientY);
    let delta = angle - st.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;

    const dtSec = Math.max(0.004, (now - st.lastTime) / 1000);
    const instVel = delta / dtSec;
    st.velocityDegPerSec = st.velocityDegPerSec * 0.45 + instVel * 0.55;
    st.lastAngle = angle;
    st.lastTime = now;
    st.totalAbsDeg += Math.abs(delta);

    const nextRot = rotationRef.current + delta;
    rotationRef.current = nextRot;
    setRotationDeg(nextRot);
  };

  const handleWheelPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    st.pointerId = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);

    if (!canSpinNow || spinning) return;

    const speed = Math.abs(st.velocityDegPerSec);
    if (speed >= 140 || (st.totalAbsDeg >= 30 && speed >= 65)) {
      const dir: 1 | -1 = st.velocityDegPerSec >= 0 ? 1 : -1;
      const extraTurns = Math.min(7, Math.max(4, Math.round(speed / 240) + 3));
      triggerSpin(dir, extraTurns);
    }
  };

  const handlePrimarySpinClick = () => {
    if (!canSpinNow || spinning) return;
    triggerSpin(1, 5);
  };

  const handleExtraAdClick = () => {
    if (!extraAdAvailable || extraSpinUnlocked || spinning) return;
    onWatchAdForExtraSpin(() => {
      setWonSlice(null);
      setExtraSpinUnlocked(true);
    });
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-0 z-40 flex items-end justify-center bg-black/84 p-0 sm:items-center sm:p-4"
    >
      <div
        className="animate-sheet-up ug-sheet flex max-h-[90dvh] w-full flex-col overflow-y-auto custom-scroll rounded-t-2xl border-t px-5 pt-3.5 sm:ug-cut sm:max-h-[88vh] sm:w-[min(94vw,470px)] sm:rounded-none sm:border sm:p-5"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        {/* Mobile grab handle */}
        <div className="mb-2 flex justify-center sm:hidden">
          <span className="h-1 w-10 rounded-full bg-orange-400/45" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
          <div>
            <div className="font-display text-[10px] font-bold tracking-[0.18em] text-orange-400 uppercase">
              UNDERGROUND // İKMAL
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <Gift className="h-5 w-5 text-orange-400" />
              <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wide text-white">
                Günlük Ödüller &amp; Çark
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Her gün giriş yaparak seriyi büyüt, çarktan altın, elmas, XP ve Sokak Kasası kap
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={spinning}
            aria-label="Kapat"
            className="ug-cut-sm ug-btn-metal flex h-11 w-11 items-center justify-center cursor-pointer disabled:opacity-40 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Clean 2-Tab Switcher */}
        <div className="ug-cut-sm mt-3.5 grid grid-cols-2 gap-1.5 border border-white/10 bg-[#111520] p-1">
          <button
            type="button"
            disabled={spinning}
            onClick={() => setActiveTab('streak')}
            className={`ug-cut-sm flex min-h-[44px] items-center justify-center gap-1.5 px-3 font-display italic text-xs sm:text-sm font-extrabold uppercase tracking-wide transition-all cursor-pointer disabled:opacity-50 ${
              activeTab === 'streak'
                ? 'ug-tab-active'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Flame className="h-4 w-4 shrink-0" />
            <span>
              7 Günlük Seri{streakStatus.availableToday ? ' · Hazır' : ''}
            </span>
          </button>
          <button
            type="button"
            disabled={spinning}
            onClick={() => setActiveTab('wheel')}
            className={`ug-cut-sm flex min-h-[44px] items-center justify-center gap-1.5 px-3 font-display italic text-xs sm:text-sm font-extrabold uppercase tracking-wide transition-all cursor-pointer disabled:opacity-50 ${
              activeTab === 'wheel'
                ? 'ug-tab-active'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Gift className="h-4 w-4 shrink-0" />
            <span>Ödül Çarkı{freeAvailable ? ' · Hazır' : ''}</span>
          </button>
        </div>

        {activeTab === 'streak' ? (
          <div className="mt-4 flex flex-col gap-3">
            <div className="ug-cut-sm ug-card flex items-center justify-between px-3.5 py-2.5">
              <div>
                <div className="font-display text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Mevcut Seri
                </div>
                <div className="font-display italic text-lg font-extrabold text-white font-mono-num">
                  {streakStatus.activeStreakCount} / 7 GÜN
                </div>
              </div>
              <div className="text-right">
                <div className="font-display text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  {streakStatus.availableToday ? 'Bugünkü Ödül' : 'Yarınki Ödül'}
                </div>
                <div className="font-display italic text-base font-extrabold text-amber-300 font-mono-num">
                  +{streakStatus.nextRewardGold} Altın
                </div>
              </div>
            </div>

            {/* 7-Day Grid */}
            <div className="grid grid-cols-4 gap-2">
              {DAILY_STREAK_REWARDS.map((rewardGold, idx) => {
                const day = idx + 1;
                const isClaimed = day <= streakStatus.activeStreakCount;
                const isTodayClaimable =
                  streakStatus.availableToday && day === streakStatus.nextDay;
                const isGrandDay = day === 7;
                return (
                  <div
                    key={day}
                    className={`ug-cut-sm flex flex-col items-center justify-between border p-3 text-center ${
                      isGrandDay ? 'col-span-2' : ''
                    } ${
                      isTodayClaimable
                        ? 'border-orange-400 bg-orange-500/16 shadow-[0_0_16px_rgba(249,115,22,0.2)]'
                        : isClaimed
                          ? 'border-emerald-400/35 bg-emerald-500/10'
                          : 'ug-card'
                    }`}
                  >
                    <span
                      className={`font-display text-xs font-bold uppercase ${
                        isTodayClaimable
                          ? 'text-orange-300'
                          : isClaimed
                            ? 'text-emerald-300'
                            : 'text-zinc-400'
                      }`}
                    >
                      {day}. Gün
                    </span>
                    <div className="my-1.5 flex items-center justify-center gap-1 font-display text-base font-extrabold text-white font-mono-num">
                      {isClaimed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Coins
                          className={`h-4 w-4 ${
                            isGrandDay ? 'text-amber-300' : 'text-amber-400'
                          }`}
                        />
                      )}
                      <span>+{rewardGold}</span>
                    </div>
                    <span className="font-display text-[10.5px] font-bold uppercase tracking-wide text-zinc-400">
                      {isClaimed
                        ? 'Alındı'
                        : isTodayClaimable
                          ? 'Bugün'
                          : isGrandDay
                            ? 'Büyük Kasa'
                            : 'Kilitli'}
                    </span>
                  </div>
                );
              })}
            </div>

            {streakStatus.availableToday ? (
              <div className="mt-1 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onClaimStreakFree}
                  className="ug-cut ug-btn-fire flex min-h-[50px] w-full items-center justify-center gap-2 px-5 font-display italic text-sm sm:text-base font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  <Coins className="h-4 w-4" />
                  <span>
                    {streakStatus.nextDay}. Gün Ödülünü Al (+
                    {streakStatus.nextRewardGold} Altın)
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onWatchAdDoubleStreak(
                      streakStatus.nextDay,
                      streakStatus.nextRewardGold,
                    )
                  }
                  className="ug-cut-sm flex min-h-[50px] w-full items-center justify-center gap-2 border border-sky-400/50 bg-sky-500/18 px-5 font-display italic text-sm font-bold uppercase tracking-wide text-sky-200 transition-colors hover:bg-sky-500/28 cursor-pointer"
                >
                  <PlayCircle className="h-4 w-4 text-sky-400" />
                  <span>
                    Reklam İzle · 2× Al (+{streakStatus.nextRewardGold * 2}{' '}
                    Altın)
                  </span>
                </button>
              </div>
            ) : (
              <div className="ug-cut-sm flex min-h-[48px] items-center justify-center gap-2 border border-emerald-400/30 bg-emerald-500/10 px-4 font-display text-sm font-bold uppercase text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Bugünün seri ödülü alındı. Yarın devam et!</span>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Racing Tire + Brake Caliper + Slotted Rotor Prize Wheel */}
            <div className="relative my-4 flex flex-col items-center justify-center">
              {/* Top 12-o'clock Racing Brake Caliper Pointer */}
              <div
                aria-hidden="true"
                className="relative z-30 -mb-5 flex flex-col items-center"
              >
                <svg
                  width="92"
                  height="42"
                  viewBox="0 0 92 42"
                  className="drop-shadow-[0_6px_14px_rgba(225,29,72,0.65)]"
                >
                  {/* Caliper Body */}
                  <path
                    d="M 10 10 L 24 4 L 68 4 L 82 10 L 76 26 L 56 26 L 46 39 L 36 26 L 16 26 Z"
                    fill="url(#caliper-grad)"
                    stroke="#fda4af"
                    strokeWidth="1.4"
                  />
                  <defs>
                    <linearGradient id="caliper-grad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#e11d48" />
                      <stop offset="55%" stopColor="#ea580c" />
                      <stop offset="100%" stopColor="#9f1239" />
                    </linearGradient>
                  </defs>
                  {/* Piston Bolts */}
                  <circle cx="28" cy="14" r="3.4" fill="#18181b" stroke="#fdba74" strokeWidth="1" />
                  <circle cx="46" cy="12" r="3.4" fill="#18181b" stroke="#fdba74" strokeWidth="1" />
                  <circle cx="64" cy="14" r="3.4" fill="#18181b" stroke="#fdba74" strokeWidth="1" />
                  {/* Glowing Center Needle Tip */}
                  <polygon points="41,24 51,24 46,37" fill="#fef08a" />
                </svg>
              </div>

              {/* Stationary Tire Housing Shadow + Hand-Spin Gesture Target */}
              <div
                ref={wheelContainerRef}
                onPointerDown={handleWheelPointerDown}
                onPointerMove={handleWheelPointerMove}
                onPointerUp={handleWheelPointerEnd}
                onPointerCancel={handleWheelPointerEnd}
                className={`relative flex h-72 w-72 items-center justify-center rounded-full p-2 select-none transition-shadow duration-500 sm:h-80 sm:w-80 ${
                  canSpinNow && !spinning
                    ? 'touch-none cursor-grab active:cursor-grabbing'
                    : ''
                } ${
                  spinning
                    ? 'shadow-[0_0_52px_rgba(249,115,22,0.38)]'
                    : 'shadow-[0_0_32px_rgba(0,0,0,0.9)]'
                }`}
              >
                {/* Rotating Tire + Sidewall + Brake Rotor + Alloy Wheel */}
                <div
                  className={`relative h-full w-full overflow-hidden rounded-full bg-[#090b10] ${
                    dragging
                      ? 'transition-none'
                      : 'transition-transform duration-[3300ms] ease-[cubic-bezier(0.16,1,0.3,1)]'
                  }`}
                  style={{
                    transform: `rotate(${rotationDeg}deg)`,
                  }}
                >
                  <svg
                    viewBox="0 0 320 320"
                    className="h-full w-full"
                    aria-hidden="true"
                  >
                    <defs>
                      {/* Brushed Steel Brake Rotor Gradient */}
                      <radialGradient id="rotor-steel" cx="50%" cy="50%" r="50%">
                        <stop offset="22%" stopColor="#141824" />
                        <stop offset="55%" stopColor="#273043" />
                        <stop offset="82%" stopColor="#1b2232" />
                        <stop offset="100%" stopColor="#0e121c" />
                      </radialGradient>
                      {/* Tire Rubber Sidewall */}
                      <radialGradient id="tire-rubber" cx="50%" cy="50%" r="50%">
                        <stop offset="72%" stopColor="#090b10" />
                        <stop offset="86%" stopColor="#171a22" />
                        <stop offset="96%" stopColor="#0c0e14" />
                        <stop offset="100%" stopColor="#050608" />
                      </radialGradient>
                      {/* Top-bottom text arcs for Tire Sidewall Branding */}
                      <path
                        id="tire-text-top"
                        d="M 38,160 A 122,122 0 0,1 282,160"
                      />
                      <path
                        id="tire-text-bot"
                        d="M 282,160 A 122,122 0 0,1 38,160"
                      />
                    </defs>

                    {/* 1. Outer Racing Tire Rubber */}
                    <circle cx="160" cy="160" r="158" fill="url(#tire-rubber)" />

                    {/* 2. Tire Tread Blocks around the outer edge */}
                    {Array.from({ length: 28 }, (_, idx) => {
                      const deg = idx * (360 / 28);
                      return (
                        <g key={`tread-${idx}`} transform={`rotate(${deg} 160 160)`}>
                          <rect
                            x="156"
                            y="2"
                            width="8"
                            height="12"
                            rx="1.5"
                            fill="#050608"
                            stroke="rgba(255,255,255,0.06)"
                            strokeWidth="0.7"
                            transform="skewX(-18)"
                          />
                        </g>
                      );
                    })}

                    {/* 3. Sidewall Racing Lettering */}
                    <text
                      fill="rgba(255,255,255,0.45)"
                      fontSize="9.5"
                      fontWeight="900"
                      letterSpacing="4"
                      fontStyle="italic"
                    >
                      <textPath href="#tire-text-top" startOffset="50%" textAnchor="middle">
                        VİRAJ // STREET SLICK
                      </textPath>
                    </text>
                    <text
                      fill="rgba(249,115,22,0.65)"
                      fontSize="9"
                      fontWeight="900"
                      letterSpacing="3.5"
                      fontStyle="italic"
                    >
                      <textPath href="#tire-text-bot" startOffset="50%" textAnchor="middle">
                        TURBO R-SPEC · 285/30R20
                      </textPath>
                    </text>

                    {/* 4. Machined Rim Lip */}
                    <circle
                      cx="160"
                      cy="160"
                      r="118"
                      fill="url(#rotor-steel)"
                      stroke="#525d75"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="160"
                      cy="160"
                      r="114"
                      fill="none"
                      stroke="rgba(249,115,22,0.5)"
                      strokeWidth="1.5"
                    />

                    {/* 5. Cross-Drilled & Slotted Brake Rotor Sectors */}
                    {DAILY_WHEEL_SLICES.map((slice, i) => {
                      const startDeg = i * SLICE_DEG;
                      const endDeg = (i + 1) * SLICE_DEG;
                      const midDeg = startDeg + SLICE_DEG / 2;
                      const wedgePath = describeWedgePath(
                        160,
                        160,
                        113,
                        32,
                        startDeg,
                        endDeg,
                      );
                      const arcPath = describeArcPath(
                        160,
                        160,
                        110,
                        startDeg + 2,
                        endDeg - 2,
                      );
                      const isCrate = slice.kind === 'crate';
                      const isDiamond = slice.kind === 'diamond';
                      const dot1 = polarToCartesian(160, 160, 101, midDeg - 10);
                      const dot2 = polarToCartesian(160, 160, 101, midDeg + 10);
                      return (
                        <g key={slice.id}>
                          <path
                            d={wedgePath}
                            fill={slice.color}
                            fillOpacity={isCrate || isDiamond ? '0.28' : '0.18'}
                            stroke="rgba(255,255,255,0.14)"
                            strokeWidth="1.2"
                          />
                          {/* Colored Brake Rotor Edge Accent */}
                          <path
                            d={arcPath}
                            fill="none"
                            stroke={
                              isCrate
                                ? '#fb923c'
                                : isDiamond
                                  ? '#22d3ee'
                                  : slice.color
                            }
                            strokeWidth={isCrate || isDiamond ? '4.5' : '3.5'}
                          />
                          {/* Cross-drilled rotor holes */}
                          <circle cx={dot1.x} cy={dot1.y} r="1.8" fill="#090b10" />
                          <circle cx={dot2.x} cy={dot2.y} r="1.8" fill="#090b10" />
                        </g>
                      );
                    })}

                    {/* 6. Forged Alloy Rim Spokes along each boundary */}
                    {DAILY_WHEEL_SLICES.map((slice, i) => {
                      const deg = i * SLICE_DEG;
                      return (
                        <g key={`spoke-${slice.id}`} transform={`rotate(${deg} 160 160)`}>
                          <polygon
                            points="157,42 163,42 161.5,115 158.5,115"
                            fill="#94a3b8"
                            opacity="0.72"
                          />
                        </g>
                      );
                    })}

                    {/* Inner Rotor Hat */}
                    <circle
                      cx="160"
                      cy="160"
                      r="36"
                      fill="#111521"
                      stroke="#475569"
                      strokeWidth="2"
                    />
                  </svg>

                  {/* Prize Badges Inside Rotor Sectors */}
                  {DAILY_WHEEL_SLICES.map((slice, i) => {
                    const angle = i * SLICE_DEG + SLICE_DEG / 2;
                    const isWon = wonSlice?.id === slice.id;
                    return (
                      <div
                        key={slice.id}
                        className="pointer-events-none absolute inset-0 flex justify-center pt-13 sm:pt-14"
                        style={{
                          transform: `rotate(${angle}deg)`,
                        }}
                      >
                        <div className="flex max-w-[58px] flex-col items-center gap-0.5 text-center">
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                              isWon
                                ? 'border-white bg-white/30 text-white'
                                : slice.kind === 'crate'
                                  ? 'border-orange-300/80 bg-orange-500/30 text-orange-200'
                                  : slice.kind === 'diamond'
                                    ? 'border-cyan-300/85 bg-cyan-400/30 text-cyan-100 shadow-[0_0_8px_rgba(34,211,238,0.55)]'
                                    : slice.kind === 'gold'
                                      ? 'border-amber-300/70 bg-amber-500/25 text-amber-200'
                                      : 'border-sky-300/70 bg-sky-500/25 text-sky-200'
                            }`}
                          >
                            {slice.kind === 'gold' ? (
                              <Coins className="h-3 w-3" />
                            ) : slice.kind === 'diamond' ? (
                              <Gem className="h-3 w-3" />
                            ) : slice.kind === 'crate' ? (
                              <Box className="h-3 w-3" />
                            ) : (
                              <Award className="h-3 w-3" />
                            )}
                          </span>
                          <span className="font-display italic text-[9.5px] sm:text-[10px] leading-[1.05] font-extrabold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                            {slice.shortLabel}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Center-Lock Racing Wheel Nut (Anodized Red/Orange Hex) */}
                <div className="pointer-events-none absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-zinc-400/70 bg-[#0b0e16] shadow-[0_0_20px_rgba(0,0,0,0.95)]">
                  <svg viewBox="0 0 48 48" className="h-11 w-11">
                    <polygon
                      points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5"
                      fill="#ea580c"
                      stroke="#fed7aa"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx="24"
                      cy="24"
                      r="11"
                      fill="#0b0e16"
                      stroke="#fb923c"
                      strokeWidth="1.5"
                    />
                    <text
                      x="24"
                      y="27"
                      textAnchor="middle"
                      fill="#fed7aa"
                      fontSize="8.5"
                      fontWeight="900"
                      fontStyle="italic"
                    >
                      NOS
                    </text>
                  </svg>
                </div>
              </div>
              {canSpinNow && !spinning && (
                <p className="mt-2 font-display text-[11px] font-bold tracking-wider text-orange-300/85 uppercase">
                  {extraSpinUnlocked
                    ? 'Ekstra hak hazır · Parmağınla çarkı çevir'
                    : 'Parmağınla çarkı çevir veya butona dokun'}
                </p>
              )}
            </div>

            {wonSlice && (
              <div className="ug-cut relative mb-4 flex items-center justify-between gap-3 overflow-hidden border border-emerald-400/50 bg-[#0d151b]/95 px-4 py-3 shadow-[0_0_24px_rgba(16,185,129,0.2)]">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-emerald-400 to-teal-500"
                />
                <div className="flex items-center gap-3 pl-1">
                  <div className="ug-cut-sm flex h-10 w-10 shrink-0 items-center justify-center border border-emerald-400/40 bg-emerald-500/15">
                    {wonSlice.kind === 'gold' ? (
                      <Coins className="h-5 w-5 text-amber-400" />
                    ) : wonSlice.kind === 'diamond' ? (
                      <Gem className="h-5 w-5 text-cyan-300" />
                    ) : wonSlice.kind === 'crate' ? (
                      <Box className="h-5 w-5 text-orange-400" />
                    ) : (
                      <Award className="h-5 w-5 text-sky-400" />
                    )}
                  </div>
                  <div>
                    <div className="font-display text-[10.5px] font-extrabold tracking-wider uppercase text-emerald-300">
                      {wonSlice.kind === 'crate'
                        ? 'Kasa Kazandın · Açılış Başlıyor'
                        : 'Ödül Hesabına Eklendi'}
                    </div>
                    <div className="font-display italic text-base font-extrabold text-white">
                      {wonSlice.label}
                    </div>
                  </div>
                </div>
                <span className="ug-skew bg-emerald-500/20 px-2.5 py-1 font-display text-[10px] font-extrabold uppercase text-emerald-300">
                  ALINDI
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              {canSpinNow ? (
                <button
                  type="button"
                  onClick={handlePrimarySpinClick}
                  disabled={spinning}
                  className="ug-cut ug-btn-fire flex min-h-[52px] w-full items-center justify-center gap-2 px-5 py-2.5 font-display italic text-base font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  <Gift className="h-5 w-5" />
                  <span>
                    {spinning
                      ? 'Çark Dönüyor...'
                      : extraSpinUnlocked
                        ? 'Ekstra Hakkı Çevir'
                        : 'Ücretsiz Çevir · Günlük Hediye'}
                  </span>
                </button>
              ) : (
                <div className="ug-cut-sm ug-card flex min-h-[46px] items-center justify-center px-4 font-display text-sm font-bold uppercase text-zinc-400">
                  Bugünün ücretsiz çark hakkı kullanıldı
                </div>
              )}

              {!freeAvailable && !extraSpinUnlocked && extraAdAvailable && (
                <button
                  type="button"
                  onClick={handleExtraAdClick}
                  disabled={spinning}
                  className="ug-cut-sm flex min-h-[50px] w-full items-center justify-center gap-2 border border-sky-400/45 bg-sky-500/15 px-5 py-2.5 font-display italic text-sm sm:text-base font-bold uppercase tracking-wide text-sky-200 transition-colors hover:bg-sky-500/25 cursor-pointer disabled:opacity-50"
                >
                  <PlayCircle className="h-5 w-5 text-sky-400" />
                  <span>
                    Reklam İzle · Ekstra Çevirme ({extraAdRemaining}/3)
                  </span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
});

DailyWheelModal.displayName = 'DailyWheelModal';
