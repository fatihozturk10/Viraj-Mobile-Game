import React from 'react';
import {
  ArrowLeftRight,
  Bomb,
  CheckCircle2,
  CloudFog,
  CloudRain,
  Coins,
  Flag,
  Gauge,
  Gem,
  Magnet,
  MoveHorizontal,
  ShieldCheck,
  Smartphone,
  Snowflake,
  Star,
  Timer,
  Wind,
  XCircle,
  Zap,
} from 'lucide-react';
import { HudStatsStore, useHudSelector, useHudStats } from '../game/hudStore';
import { formatSpeedMultiplier, SteeringControlMode } from '../types/game';
import { DriftTelemetryHud } from './DriftTelemetryHud';
import { NitroWingBar } from './NitroWingBar';
import { SpeedometerCluster } from './SpeedometerCluster';

function formatDistance(meters: number): string {
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export const LiveRampageVignette: React.FC<{ hudStore: HudStatsStore }> =
  React.memo(({ hudStore }) => {
    const tier = useHudSelector(hudStore, (s) =>
      s.rampageTimer <= 0 ? 0 : s.rampageTimer <= 3 ? 2 : 1,
    );
    if (tier === 0) return null;

    const ending = tier === 2;
    const primaryHex = ending ? '#f43f5e' : '#f97316';
    const accentHex = ending ? '#fb923c' : '#fbbf24';
    const highlightHex = ending ? '#fda4af' : '#fde047';
    const strokeColor = ending
      ? 'rgba(251, 113, 133, 0.46)'
      : 'rgba(251, 191, 36, 0.40)';

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-opacity duration-300"
      >
        {/* Dynamic pulsing radial edge vignette glow */}
        <div
          className={`absolute inset-0 ${ending ? 'animate-rampage-tri-fast' : 'animate-rampage-glow'}`}
          style={{
            background: ending
              ? 'radial-gradient(ellipse at center, transparent 56%, rgba(244,63,94,0.14) 80%, rgba(225,29,72,0.34) 100%)'
              : 'radial-gradient(ellipse at center, transparent 58%, rgba(249,115,22,0.12) 82%, rgba(234,88,12,0.28) 100%)',
          }}
        />

        {/* GPU-cached static low-poly triangle shard mosaic (rasterized ONCE, faded on GPU compositor — zero per-frame SVG repaint) */}
        <div
          className={`absolute inset-0 will-change-[opacity] ${ending ? 'animate-rampage-tri-fast' : 'animate-rampage-glow'}`}
          style={{ transform: 'translateZ(0)' }}
        >
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="h-full w-full"
          >
            <defs>
              <linearGradient id="rampTriTop" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={primaryHex} stopOpacity="0.42" />
                <stop offset="100%" stopColor={accentHex} stopOpacity="0.03" />
              </linearGradient>
              <linearGradient id="rampTriBottom" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor={primaryHex} stopOpacity="0.44" />
                <stop offset="100%" stopColor={accentHex} stopOpacity="0.03" />
              </linearGradient>
              <linearGradient id="rampTriLeft" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={primaryHex} stopOpacity="0.44" />
                <stop offset="100%" stopColor={accentHex} stopOpacity="0.03" />
              </linearGradient>
              <linearGradient id="rampTriRight" x1="1" y1="0" x2="0" y2="0">
                <stop offset="0%" stopColor={primaryHex} stopOpacity="0.44" />
                <stop offset="100%" stopColor={accentHex} stopOpacity="0.03" />
              </linearGradient>
              <linearGradient id="rampTriSpark" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={highlightHex} stopOpacity="0.58" />
                <stop offset="100%" stopColor={primaryHex} stopOpacity="0.08" />
              </linearGradient>
            </defs>

            {/* Corner clusters */}
            <g stroke={strokeColor} strokeWidth="1.35" strokeLinejoin="round">
              <polygon points="0,0 165,0 0,155" fill="url(#rampTriLeft)" />
              <polygon points="165,0 92,82 0,155" fill="url(#rampTriTop)" opacity="0.72" />
              <polygon points="1000,0 835,0 1000,155" fill="url(#rampTriRight)" />
              <polygon points="835,0 908,82 1000,155" fill="url(#rampTriTop)" opacity="0.72" />
              <polygon points="0,1000 175,1000 0,835" fill="url(#rampTriLeft)" />
              <polygon points="175,1000 96,914 0,835" fill="url(#rampTriBottom)" opacity="0.74" />
              <polygon points="1000,1000 825,1000 1000,835" fill="url(#rampTriRight)" />
              <polygon points="825,1000 904,914 1000,835" fill="url(#rampTriBottom)" opacity="0.74" />
            </g>

            {/* Top & bottom crystalline edge shards */}
            <g stroke={strokeColor} strokeWidth="1.15" strokeLinejoin="round">
              <polygon points="165,0 325,0 238,58" fill="url(#rampTriTop)" opacity="0.78" />
              <polygon points="325,0 500,0 412,46" fill="url(#rampTriTop)" opacity="0.58" />
              <polygon points="500,0 675,0 588,46" fill="url(#rampTriTop)" opacity="0.58" />
              <polygon points="675,0 835,0 762,58" fill="url(#rampTriTop)" opacity="0.78" />

              <polygon points="175,1000 335,1000 248,938" fill="url(#rampTriBottom)" opacity="0.8" />
              <polygon points="335,1000 500,1000 415,950" fill="url(#rampTriBottom)" opacity="0.6" />
              <polygon points="500,1000 665,1000 585,950" fill="url(#rampTriBottom)" opacity="0.6" />
              <polygon points="665,1000 825,1000 752,938" fill="url(#rampTriBottom)" opacity="0.8" />
            </g>

            {/* Left & right flank shards */}
            <g stroke={strokeColor} strokeWidth="1.2" strokeLinejoin="round">
              <polygon points="0,155 78,210 0,295" fill="url(#rampTriLeft)" opacity="0.82" />
              <polygon points="0,295 66,415 0,505" fill="url(#rampTriLeft)" opacity="0.74" />
              <polygon points="0,505 62,605 0,695" fill="url(#rampTriLeft)" opacity="0.72" />
              <polygon points="0,835 80,780 0,695" fill="url(#rampTriLeft)" opacity="0.8" />
              <polygon points="1000,155 922,210 1000,295" fill="url(#rampTriRight)" opacity="0.82" />
              <polygon points="1000,295 934,415 1000,505" fill="url(#rampTriRight)" opacity="0.74" />
              <polygon points="1000,505 938,605 1000,695" fill="url(#rampTriRight)" opacity="0.72" />
              <polygon points="1000,835 920,780 1000,695" fill="url(#rampTriRight)" opacity="0.8" />
            </g>

            {/* Lightning inner accent triangles */}
            <g stroke={highlightHex} strokeOpacity="0.55" strokeWidth="1.1" strokeLinejoin="round">
              <polygon points="92,82 190,46 165,0" fill="url(#rampTriSpark)" opacity="0.7" />
              <polygon points="908,82 810,46 835,0" fill="url(#rampTriSpark)" opacity="0.7" />
              <polygon points="96,914 196,952 175,1000" fill="url(#rampTriSpark)" opacity="0.72" />
              <polygon points="904,914 804,952 825,1000" fill="url(#rampTriSpark)" opacity="0.72" />
              <polygon points="0,390 48,465 0,555" fill="url(#rampTriSpark)" opacity="0.64" />
              <polygon points="1000,390 952,465 1000,555" fill="url(#rampTriSpark)" opacity="0.64" />
            </g>
          </svg>
        </div>
      </div>
    );
  });

LiveRampageVignette.displayName = 'LiveRampageVignette';

export const LiveHeaderStats: React.FC<{ hudStore: HudStatsStore }> =
  React.memo(({ hudStore }) => {
    const stats = useHudStats(hudStore);

    return (
      <div className="flex min-w-0 flex-1 flex-col gap-1 pr-1">
        <div className="flex items-center gap-2 text-white">
          <span className="font-display italic text-2xl font-extrabold leading-tight tracking-tight font-mono-num [text-shadow:0_2px_8px_rgba(0,0,0,0.88)] sm:text-3xl">
            {stats.score.toLocaleString('tr-TR')}
          </span>
          {stats.driftMultiplier > 1 && (
            <span className="ug-skew bg-gradient-to-r from-rose-600 to-orange-500 px-2 py-0.5 font-display italic text-xs font-extrabold text-white font-mono-num shadow-[0_0_12px_rgba(234,88,12,0.5)] sm:text-sm">
              ×{stats.driftMultiplier}
            </span>
          )}
        </div>
        {stats.driftMultiplier > 1 && (
          <div className="ug-skew h-1.5 w-22 sm:w-28 overflow-hidden bg-white/15">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-orange-400 transition-[width] duration-75"
              style={{ width: `${Math.round(stats.driftProgress * 100)}%` }}
            />
          </div>
        )}
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-200 font-mono-num drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
          <span className="ug-skew border border-white/12 bg-[#0b0e16]/80 px-2 py-0.5 font-bold text-white whitespace-nowrap">
            {formatDistance(stats.distanceMeters)}
          </span>
          <span className="hidden sm:inline font-display text-xs font-semibold tracking-wide text-zinc-300 uppercase truncate">
            {stats.biomeLabel}
          </span>
          {stats.roadZone !== 'open' && (
            <span
              className={`ug-skew px-2 py-0.5 font-display text-[11px] font-bold uppercase whitespace-nowrap ${
                stats.roadZone === 'tunnel'
                  ? 'bg-sky-500/25 text-sky-200'
                  : 'bg-orange-500/25 text-orange-200'
              }`}
            >
              {stats.roadZone === 'tunnel' ? 'Tünel' : 'Köprü'}
            </span>
          )}
          {stats.rainIntensity > 0.28 ? (
            <span className="inline-flex items-center gap-1 font-display text-[11px] font-bold uppercase text-cyan-300 whitespace-nowrap">
              <CloudRain className="h-3.5 w-3.5 shrink-0" />
              <span>Yağmur</span>
            </span>
          ) : stats.fogIntensity > 0.35 ? (
            <span className="inline-flex items-center gap-1 font-display text-[11px] font-bold uppercase text-slate-300 whitespace-nowrap">
              <CloudFog className="h-3.5 w-3.5 shrink-0" />
              <span>Sis</span>
            </span>
          ) : stats.weatherKind === 'snow' ? (
            <span className="inline-flex items-center gap-1 font-display text-[11px] font-bold uppercase text-sky-200 whitespace-nowrap">
              <Snowflake className="h-3.5 w-3.5 shrink-0" />
              <span>Kar</span>
            </span>
          ) : stats.weatherKind === 'sandstorm' ? (
            <span className="inline-flex items-center gap-1 font-display text-[11px] font-bold uppercase text-orange-300 whitespace-nowrap">
              <Wind className="h-3.5 w-3.5 shrink-0" />
              <span>Fırtına</span>
            </span>
          ) : null}
          <span className="ug-skew inline-flex items-center gap-1 border border-amber-400/30 bg-[#0b0e16]/82 px-2 py-0.5 text-amber-300 font-bold whitespace-nowrap">
            <Coins className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span>{stats.runGold.toLocaleString('tr-TR')}</span>
          </span>
          <span className="ug-skew inline-flex items-center gap-1 border border-cyan-400/30 bg-[#0b0e16]/82 px-2 py-0.5 text-cyan-300 font-bold whitespace-nowrap">
            <Gem className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
            <span>{stats.runDiamonds.toLocaleString('tr-TR')}</span>
          </span>
        </div>
      </div>
    );
  });

LiveHeaderStats.displayName = 'LiveHeaderStats';

export const LiveModeTelemetry: React.FC<{ hudStore: HudStatsStore }> =
  React.memo(({ hudStore }) => {
    const stats = useHudStats(hudStore);

    return (
      <>
        {/* RAMPAGE MODE 3-2-1 FINAL COUNTDOWN */}
        {stats.rampageTimer > 0 && stats.rampageTimer <= 3 && (
          <div className="ug-cut flex flex-col items-center gap-0.5 border border-orange-400/80 bg-[#0b0d14]/94 px-4 py-1.5 shadow-[0_0_28px_rgba(249,115,22,0.5)]">
            <span className="font-display italic text-[10px] font-extrabold tracking-widest text-orange-300 uppercase">
              YIKIM MODU BİTİYOR
            </span>
            <span
              key={Math.ceil(stats.rampageTimer)}
              className="animate-countdown-pop font-display italic text-4xl leading-none font-black text-white [text-shadow:0_0_14px_rgba(249,115,22,0.9)] sm:text-5xl"
            >
              {Math.ceil(stats.rampageTimer)}
            </span>
          </div>
        )}

        {/* CAREER MODE LIVE FINISH PROGRESS & 2-MISSION TRACKER */}
        {stats.career && (
          <div className="ug-cut flex w-[min(92vw,344px)] flex-col gap-1 border border-orange-500/45 bg-[#0b0e16]/92 px-3 py-1.5 shadow-xl">
            <div className="flex items-center justify-between gap-2 text-[11px] leading-none">
              <div className="flex min-w-0 items-center gap-1.5">
                <Flag className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                <span className="truncate font-display italic font-extrabold uppercase text-white">
                  Bölüm {stats.career.levelId}
                </span>
                <span className="hidden truncate text-[10px] font-semibold text-zinc-400 sm:inline">
                  · {stats.career.title}
                </span>
              </div>
              <span className="shrink-0 font-mono-num text-[11px] font-extrabold text-orange-300">
                {stats.career.remainingMeters > 0
                  ? `${stats.career.remainingMeters} m`
                  : 'BİTİŞ!'}
              </span>
            </div>

            <div className="ug-skew h-1.5 w-full overflow-hidden bg-zinc-800">
              <div
                className="h-full bg-gradient-to-r from-rose-500 via-orange-500 to-amber-400 transition-[width] duration-100"
                style={{
                  width: `${Math.min(100, Math.round(stats.career.progressRatio * 100))}%`,
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              {[stats.career.mission1, stats.career.mission2].map((m) => (
                <div
                  key={m.id}
                  className={`flex min-w-0 items-center justify-between gap-1 rounded-md border px-1.5 py-0.5 text-[10px] leading-tight ${
                    m.failed
                      ? 'border-rose-500/55 bg-rose-500/18 text-rose-200'
                      : m.completed
                        ? 'border-emerald-400/50 bg-emerald-500/18 text-emerald-200'
                        : 'border-white/10 bg-white/[0.03] text-zinc-300'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1 truncate font-semibold">
                    {m.failed ? (
                      <XCircle className="h-3 w-3 shrink-0 text-rose-400" />
                    ) : m.completed ? (
                      <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                    ) : (
                      <Star className="h-2.5 w-2.5 shrink-0 text-amber-400/75" />
                    )}
                    <span className="truncate">{m.shortLabel}</span>
                  </span>
                  <span className="shrink-0 font-mono-num font-bold text-white/90">
                    {m.progressText}
                  </span>
                </div>
              ))}
            </div>

            {stats.career.minSpeedTargetKmh != null &&
              !stats.career.mission1.failed &&
              !stats.career.mission2.failed &&
              (stats.career.minSpeedGraceActive ||
                stats.speedKmh < stats.career.minSpeedTargetKmh + 18) && (
                <div
                  className={`flex items-center justify-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-bold font-mono-num ${
                    stats.career.minSpeedGraceActive
                      ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                      : 'animate-pulse border-rose-500/60 bg-rose-500/20 text-rose-200'
                  }`}
                >
                  <Gauge className="h-3 w-3 shrink-0" />
                  <span>
                    {stats.career.minSpeedGraceActive
                      ? `HIZLAN · HEDEF ≥${stats.career.minSpeedTargetKmh} KM/S`
                      : `DİKKAT! ${stats.career.minSpeedTargetKmh} KM/S ALTINA İNME`}
                  </span>
                </div>
              )}
          </div>
        )}

        {/* TWO-WAY MODE LIVE HUD */}
        {stats.gameMode === 'twoway' && (
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs font-extrabold tracking-wide transition-colors ${
              stats.inOncomingLane
                ? 'border-rose-400/80 bg-rose-950/90 text-rose-200 shadow-lg'
                : 'border-white/15 bg-zinc-950/88 text-zinc-300'
            }`}
          >
            <ArrowLeftRight
              className={`h-3.5 w-3.5 shrink-0 ${
                stats.inOncomingLane ? 'text-rose-400' : 'text-zinc-400'
              }`}
            />
            <span className="whitespace-nowrap">
              {stats.inOncomingLane
                ? 'TERS ŞERİT ×2 PUAN'
                : 'ÇİFT YÖN · SOL ŞERİT ×2'}
            </span>
          </div>
        )}

        {/* TIME ATTACK MODE LIVE HUD */}
        {stats.gameMode === 'timeattack' && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-1 shadow-lg sm:gap-2.5 sm:px-3 sm:py-1.5 ${
              stats.timeLeftSec <= 6
                ? 'border-rose-500/80 bg-rose-950/92 text-rose-200'
                : stats.timeLeftSec <= 12
                  ? 'border-amber-400/75 bg-zinc-950/92 text-amber-200'
                  : 'border-emerald-400/50 bg-zinc-950/90 text-emerald-200'
            }`}
          >
            <Timer className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
            <span className="font-mono-num font-display text-sm sm:text-base font-extrabold leading-none">
              {stats.timeLeftSec.toFixed(1)}s
            </span>
            <span aria-hidden="true" className="text-zinc-500">
              ·
            </span>
            <span className="font-mono-num text-[11px] font-semibold text-zinc-200 whitespace-nowrap">
              Kontrol {stats.nextCheckpointMeters} m
            </span>
          </div>
        )}

        {/* SPEED BOMB MODE LIVE HUD */}
        {stats.gameMode === 'bomb' && (
          <div className="flex flex-col items-center gap-1">
            <div
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-1 shadow-lg sm:px-3 sm:py-1.5 ${
                stats.bombArmed && stats.speedKmh < stats.bombMinSpeedKmh
                  ? 'border-rose-500/85 bg-rose-950/92 text-rose-200'
                  : 'border-orange-400/55 bg-zinc-950/90 text-orange-200'
              }`}
            >
              <Bomb className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-orange-400" />
              <span className="font-mono-num font-display text-[11px] sm:text-xs font-extrabold whitespace-nowrap">
                {stats.bombArmed
                  ? `${stats.speedKmh} / MİN ${stats.bombMinSpeedKmh} KM/S`
                  : 'BOMBA KURULUYOR...'}
              </span>
            </div>
            {stats.bombArmed && stats.bombFuseRatio < 0.99 && (
              <div className="flex w-44 flex-col gap-0.5 rounded-lg border border-rose-500/80 bg-zinc-950/92 px-2.5 py-1">
                <div className="flex items-center justify-between text-[10px] font-extrabold text-rose-400">
                  <span>HIZLAN! FİTİL YANIYOR</span>
                  <span className="font-mono-num">
                    {(stats.bombFuseRatio * 5).toFixed(1)}s
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-rose-500 transition-[width] duration-75"
                    style={{
                      width: `${Math.round(stats.bombFuseRatio * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* TOP DRIFT TELEMETRY INSTRUMENT (Frameless motorsport gauge, x1..x10) */}
        {(stats.drifting || stats.driftScore >= 10) && (
          <DriftTelemetryHud
            drifting={stats.drifting}
            driftScore={stats.driftScore}
            driftMultiplier={stats.driftMultiplier}
            driftProgress={stats.driftProgress}
            driftGraceRatio={stats.driftGraceRatio}
            driftAngleDeg={stats.driftAngleDeg}
          />
        )}
      </>
    );
  });

LiveModeTelemetry.displayName = 'LiveModeTelemetry';

export const LiveBottomTelemetry: React.FC<{
  hudStore: HudStatsStore;
  showSteerHint: boolean;
  onNitroToggle: (x?: number, y?: number) => void;
}> = React.memo(({ hudStore, showSteerHint, onNitroToggle }) => {
  const stats = useHudStats(hudStore);

  const clampedIntegrity = Math.min(
    100,
    Math.max(0, Math.round(stats.integrity)),
  );
  const integrityTier =
    clampedIntegrity > 60
      ? 'healthy'
      : clampedIntegrity > 30
        ? 'warn'
        : 'critical';

  return (
    <footer
      className="flex w-full flex-col gap-1.5 bg-gradient-to-t from-black/88 via-black/38 to-transparent px-2.5 pt-2 sm:gap-2 sm:px-5 sm:pt-3"
      style={{ paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))' }}
    >
      {/* Upper Row: Left Power-Up Timers & Hint + Right Underground SpeedometerCluster */}
      <div className="flex w-full items-end justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {stats.rampageTimer > 0 && (
              <div className="ug-cut-sm flex w-40 flex-col gap-1 border border-orange-400/70 bg-[#0b0e16]/92 px-2.5 py-1.5 shadow-[0_0_18px_rgba(249,115,22,0.35)] sm:w-44">
                <div className="flex items-center justify-between font-display italic text-[11px] font-extrabold uppercase text-orange-300 leading-none">
                  <span className="inline-flex items-center gap-1">
                    <Zap className="h-3.5 w-3.5 fill-orange-400 text-orange-300" />
                    <span>
                      YIKIM · {formatSpeedMultiplier(stats.rampageSpeedMult)}
                    </span>
                  </span>
                  <span className="font-mono-num">
                    {Math.ceil(stats.rampageTimer)}s
                  </span>
                </div>
                <div className="ug-skew h-1 w-full overflow-hidden bg-white/15">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      stats.rampageTimer <= 3 ? 'bg-rose-500' : 'bg-orange-400'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((stats.rampageTimer / Math.max(1, stats.rampageDuration)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {stats.magnetTimer > 0 && (
              <div className="ug-cut-sm flex w-36 flex-col gap-1 border border-rose-400/50 bg-[#0b0e16]/92 px-2.5 py-1.5 sm:w-40">
                <div className="flex items-center justify-between font-display italic text-[11px] font-bold uppercase text-rose-300 leading-none">
                  <span className="inline-flex items-center gap-1">
                    <Magnet className="h-3.5 w-3.5" />
                    <span>Mıknatıs</span>
                  </span>
                  <span className="font-mono-num">
                    {Math.ceil(stats.magnetTimer)}s
                  </span>
                </div>
                <div className="ug-skew h-1 w-full overflow-hidden bg-white/12">
                  <div
                    className="h-full bg-rose-400 transition-[width] duration-75"
                    style={{
                      width: `${Math.min(100, Math.round((stats.magnetTimer / Math.max(1, stats.magnetDuration)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {showSteerHint && (
            <div className="hidden sm:inline-flex ug-skew border border-white/12 bg-[#0b0e16]/85 px-3 py-1 items-center gap-2 text-xs text-zinc-200">
              <MoveHorizontal className="h-4 w-4 text-orange-400" />
              <span>Kaydırarak yönlendir · Çift tıkla: Nitro</span>
            </div>
          )}
        </div>

        {/* Right-Docked Underground Speedometer & RPM Cluster */}
        <SpeedometerCluster
          speedKmh={stats.speedKmh}
          rpmRatio={stats.rpmRatio}
          gear={stats.gear}
          nitroActive={stats.nitroActive}
          drifting={stats.drifting}
        />
      </div>

      {/* BAR 1 (UPPER FULL-WIDTH): NİTRO — Silky 60/120fps Afterburner Turbo-Wing Ribbon */}
      <NitroWingBar
        nitroPercent={stats.nitroPercent}
        nitroMax={stats.nitroMax}
        nitroActive={stats.nitroActive}
        onNitroToggle={onNitroToggle}
      />

      {/* BAR 2 (LOWERMOST FULL-WIDTH): GÖVDE — Frameless Symmetric Twin-Wing Armored Spine */}
      <div className="relative flex h-6 sm:h-7 w-full items-center gap-0">
        {/* LEFT WING */}
        <div
          className="relative h-2 sm:h-2.5 flex-1 overflow-hidden bg-[#090b12]/88 shadow-[0_2px_10px_rgba(0,0,0,0.75)]"
          style={{
            clipPath:
              'polygon(0% 50%, 9px 0%, 100% 0%, 100% 100%, 9px 100%)',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-white/15"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] bg-white/10"
          />
          <div
            className={`absolute inset-y-0 right-0 transition-[width] duration-150 ${
              integrityTier === 'healthy'
                ? 'bg-gradient-to-l from-emerald-300 via-emerald-400 to-teal-500 shadow-[0_0_12px_rgba(16,185,129,0.65)]'
                : integrityTier === 'warn'
                  ? 'bg-gradient-to-l from-amber-200 via-orange-400 to-orange-600 shadow-[0_0_12px_rgba(249,115,22,0.65)]'
                  : 'animate-hud-critical-pulse bg-gradient-to-l from-rose-300 via-rose-500 to-red-700 shadow-[0_0_14px_rgba(244,63,94,0.85)]'
            }`}
            style={{ width: `${clampedIntegrity}%` }}
          >
            <div className="absolute inset-x-0 top-0 h-[40%] bg-white/35" />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid grid-cols-5"
          >
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="border-r border-zinc-950/65 last:border-r-0"
              />
            ))}
          </div>
        </div>

        {/* CENTER CHAMFERED ARMOR SHIELD CORE */}
        <div
          className={`relative z-10 -mx-1 flex h-6 sm:h-7 shrink-0 items-center justify-center px-3.5 sm:px-4 shadow-[0_4px_16px_rgba(0,0,0,0.85)] transition-colors ${
            integrityTier === 'healthy'
              ? 'bg-emerald-400/90'
              : integrityTier === 'warn'
                ? 'bg-orange-400/95'
                : 'animate-hud-critical-pulse bg-rose-500'
          }`}
          style={{
            clipPath:
              'polygon(9px 0%, calc(100% - 9px) 0%, 100% 50%, calc(100% - 9px) 100%, 9px 100%, 0% 50%)',
          }}
        >
          <div
            className="flex h-[calc(100%-3px)] w-[calc(100%-3px)] items-center justify-center gap-1.5 bg-[#090b12] px-2.5 sm:px-3"
            style={{
              clipPath:
                'polygon(8px 0%, calc(100% - 8px) 0%, 100% 50%, calc(100% - 8px) 100%, 8px 100%, 0% 50%)',
            }}
          >
            <ShieldCheck
              className={`h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 ${
                integrityTier === 'healthy'
                  ? 'text-emerald-400'
                  : integrityTier === 'warn'
                    ? 'text-orange-400'
                    : 'text-rose-400'
              }`}
            />
            <span
              className={`font-display italic text-[10px] sm:text-[11px] font-black tracking-[0.14em] whitespace-nowrap ${
                integrityTier === 'healthy'
                  ? 'text-emerald-300'
                  : integrityTier === 'warn'
                    ? 'text-orange-300'
                    : 'text-rose-400'
              }`}
            >
              {integrityTier === 'critical' ? 'KRİTİK' : 'ZIRH'}
            </span>
            <span className="font-mono-num text-[11px] sm:text-xs font-black text-white whitespace-nowrap">
              %{clampedIntegrity}
            </span>
          </div>
        </div>

        {/* RIGHT WING */}
        <div
          className="relative h-2 sm:h-2.5 flex-1 overflow-hidden bg-[#090b12]/88 shadow-[0_2px_10px_rgba(0,0,0,0.75)]"
          style={{
            clipPath:
              'polygon(0% 0%, calc(100% - 9px) 0%, 100% 50%, calc(100% - 9px) 100%, 0% 100%)',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-white/15"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] bg-white/10"
          />
          <div
            className={`absolute inset-y-0 left-0 transition-[width] duration-150 ${
              integrityTier === 'healthy'
                ? 'bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-500 shadow-[0_0_12px_rgba(16,185,129,0.65)]'
                : integrityTier === 'warn'
                  ? 'bg-gradient-to-r from-amber-200 via-orange-400 to-orange-600 shadow-[0_0_12px_rgba(249,115,22,0.65)]'
                  : 'animate-hud-critical-pulse bg-gradient-to-r from-rose-300 via-rose-500 to-red-700 shadow-[0_0_14px_rgba(244,63,94,0.85)]'
            }`}
            style={{ width: `${clampedIntegrity}%` }}
          >
            <div className="absolute inset-x-0 top-0 h-[40%] bg-white/35" />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid grid-cols-5"
          >
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="border-r border-zinc-950/65 last:border-r-0"
              />
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
});

LiveBottomTelemetry.displayName = 'LiveBottomTelemetry';

export const LiveResumeOverlay: React.FC<{
  hudStore: HudStatsStore;
  showSteerHint: boolean;
  steeringMode: SteeringControlMode;
}> = React.memo(({ hudStore, showSteerHint, steeringMode }) => {
  const resumeCountdown = useHudSelector(hudStore, (s) => s.resumeCountdown);

  return (
    <>
      {/* 3-2-1 Resume Countdown Overlay (after Pause or Crash Revive) */}
      {resumeCountdown > 0 && (
        <div className="pointer-events-none fixed inset-0 z-[26] flex items-center justify-center bg-black/32">
          <div
            key={resumeCountdown}
            className="animate-hud-drift-pop flex flex-col items-center gap-2"
          >
            <div className="ug-cut flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center border-2 border-orange-500/85 bg-[#090b12]/90 shadow-[0_0_40px_rgba(234,88,12,0.5)]">
              <span className="font-display italic text-6xl sm:text-7xl font-black leading-none text-white drop-shadow-[0_4px_16px_rgba(234,88,12,0.7)] font-mono-num">
                {resumeCountdown}
              </span>
            </div>
            <span className="ug-skew border border-orange-500/40 bg-[#090b12]/90 px-4 py-1 font-display italic text-[11px] font-extrabold tracking-[0.22em] text-orange-300 uppercase">
              HAZIRLAN
            </span>
          </div>
        </div>
      )}

      {/* Mobile initial gesture hint */}
      {showSteerHint && resumeCountdown === 0 && (
        <div className="pointer-events-none fixed bottom-44 left-3 max-w-[calc(100vw-160px)] sm:hidden">
          <div className="ug-cut-sm flex items-center gap-2 border border-orange-500/35 bg-[#090b12]/92 px-3 py-2 text-[11px] font-medium text-zinc-200 shadow-xl">
            {steeringMode === 'tilt' ? (
              <>
                <Smartphone className="h-4 w-4 text-orange-400 shrink-0" />
                <span>Eğerek sür · Çift tık: NOS</span>
              </>
            ) : (
              <>
                <MoveHorizontal className="h-4 w-4 text-orange-400 shrink-0" />
                <span>Kaydırarak sür · Çift tık: NOS</span>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
});

LiveResumeOverlay.displayName = 'LiveResumeOverlay';
