import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CarFront,
  Check,
  Coins,
  Crown,
  Flame,
  Gauge,
  Gift,
  Lock,
  Rocket,
  Skull,
  Zap,
} from 'lucide-react';
import {
  AchievementCategory,
  AchievementIconId,
  AchievementTier,
  AchievementView,
} from '../types/game';
import { AchievementIcon } from './AchievementIcon';

interface AchievementsPanelProps {
  achievements: AchievementView[];
  selectedCategory: 'all' | AchievementCategory;
  onSelectCategory: (cat: 'all' | AchievementCategory) => void;
  onClaimAchievement: (id: string) => void;
}

type NodeUnit = 'count' | 'meters' | 'kmh' | 'combo' | 'points';

interface MasteryTrackDef {
  id: string;
  title: string;
  category: AchievementCategory;
  icon: AchievementIconId;
  unit: NodeUnit;
  singleRun?: boolean;
  stageIds: string[];
}

interface MasteryTrackModel {
  id: string;
  title: string;
  category: AchievementCategory;
  icon: AchievementIconId;
  unit: NodeUnit;
  singleRun: boolean;
  stages: AchievementView[];
  claimedCount: number;
  unlockedCount: number;
  claimableIndices: number[];
  defaultFocusIdx: number;
  isMastered: boolean;
  totalGold: number;
  remainingGold: number;
}

interface FlowAnimationState {
  trackId: string;
  fromIdx: number;
  toIdx: number;
  token: number;
}

interface TierVisual {
  label: string;
  color: string;
  textClass: string;
  nodeBorder: string;
  nodeBg: string;
  barClass: string;
  railGradient: string;
  glowShadow: string;
}

const ROMAN_STAGES = ['I', 'II', 'III', 'IV', 'V', 'VI'];

const TIER_ORDER: AchievementTier[] = [
  'bronze',
  'silver',
  'gold',
  'diamond',
  'mythic',
];

const TIER_VISUALS: Record<AchievementTier, TierVisual> = {
  bronze: {
    label: 'Bronz',
    color: '#f59e0b',
    textClass: 'text-amber-400',
    nodeBorder: 'border-amber-500/70',
    nodeBg:
      'linear-gradient(145deg, rgba(180,83,9,0.44) 0%, rgba(45,18,4,0.88) 100%)',
    barClass: 'bg-gradient-to-r from-amber-600 to-amber-400',
    railGradient: 'linear-gradient(90deg, #b45309 0%, #f59e0b 100%)',
    glowShadow: '0 0 14px rgba(245,158,11,0.28)',
  },
  silver: {
    label: 'Gümüş',
    color: '#e2e8f0',
    textClass: 'text-slate-200',
    nodeBorder: 'border-slate-300/65',
    nodeBg:
      'linear-gradient(145deg, rgba(148,163,184,0.34) 0%, rgba(23,31,46,0.9) 100%)',
    barClass: 'bg-gradient-to-r from-slate-400 to-slate-200',
    railGradient: 'linear-gradient(90deg, #64748b 0%, #e2e8f0 100%)',
    glowShadow: '0 0 14px rgba(226,232,240,0.22)',
  },
  gold: {
    label: 'Altın',
    color: '#fde047',
    textClass: 'text-amber-300',
    nodeBorder: 'border-amber-400/80',
    nodeBg:
      'linear-gradient(145deg, rgba(245,158,11,0.46) 0%, rgba(92,40,8,0.88) 100%)',
    barClass: 'bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300',
    railGradient: 'linear-gradient(90deg, #ea580c 0%, #facc15 100%)',
    glowShadow: '0 0 16px rgba(250,204,21,0.34)',
  },
  diamond: {
    label: 'Elmas',
    color: '#67e8f9',
    textClass: 'text-cyan-300',
    nodeBorder: 'border-cyan-300/80',
    nodeBg:
      'linear-gradient(145deg, rgba(34,211,238,0.38) 0%, rgba(11,53,82,0.9) 100%)',
    barClass: 'bg-gradient-to-r from-sky-500 via-cyan-400 to-teal-300',
    railGradient: 'linear-gradient(90deg, #0284c7 0%, #22d3ee 100%)',
    glowShadow: '0 0 16px rgba(34,211,238,0.32)',
  },
  mythic: {
    label: 'Efsanevi',
    color: '#fda4af',
    textClass: 'text-rose-300',
    nodeBorder: 'border-rose-400/85',
    nodeBg:
      'linear-gradient(145deg, rgba(225,29,72,0.48) 0%, rgba(126,34,206,0.52) 55%, rgba(36,10,28,0.92) 100%)',
    barClass: 'bg-gradient-to-r from-rose-500 via-orange-400 to-amber-300',
    railGradient: 'linear-gradient(90deg, #e11d48 0%, #f97316 60%, #fde047 100%)',
    glowShadow: '0 0 18px rgba(244,63,94,0.38)',
  },
};

const CATEGORY_TABS: {
  id: 'all' | AchievementCategory;
  label: string;
  Icon: React.FC<{ className?: string }>;
  accentActive?: string;
}[] = [
  { id: 'all', label: 'Tümü', Icon: Award },
  {
    id: 'extreme',
    label: 'Zorlu',
    Icon: Skull,
    accentActive:
      'border-rose-400/80 bg-gradient-to-r from-rose-600 to-orange-600 text-white',
  },
  { id: 'speed', label: 'Hız', Icon: Gauge },
  { id: 'skill', label: 'Makas', Icon: Zap },
  { id: 'drift', label: 'Drift', Icon: Flame },
  { id: 'events', label: 'Yol', Icon: Rocket },
  { id: 'garage', label: 'Garaj', Icon: CarFront },
];

const MASTERY_TRACK_DEFS: MasteryTrackDef[] = [
  // ZORLU (10)
  {
    id: 'track_nohit',
    title: 'Dokunulmaz Sürüş',
    category: 'extreme',
    icon: 'shield',
    unit: 'meters',
    singleRun: true,
    stageIds: ['ach_nohit_3000', 'ach_nohit_7500', 'ach_nohit_15000'],
  },
  {
    id: 'track_cockpit',
    title: 'Kokpit Pilotu',
    category: 'extreme',
    icon: 'eye',
    unit: 'meters',
    singleRun: true,
    stageIds: ['ach_cockpit_2500', 'ach_cockpit_8000'],
  },
  {
    id: 'track_fast_makas',
    title: '300+ Mermi Makas',
    category: 'extreme',
    icon: 'bolt',
    unit: 'count',
    stageIds: ['ach_fast_makas_15', 'ach_fast_makas_50'],
  },
  {
    id: 'track_smash_run',
    title: 'Kaotik Fırtına',
    category: 'extreme',
    icon: 'flame',
    unit: 'count',
    singleRun: true,
    stageIds: ['ach_smash_run_12'],
  },
  {
    id: 'track_curve_run',
    title: 'Kesintisiz Viraj',
    category: 'extreme',
    icon: 'wind',
    unit: 'count',
    singleRun: true,
    stageIds: ['ach_curve_run_25'],
  },
  {
    id: 'track_ramp_run',
    title: 'Akrobasi Şovu',
    category: 'extreme',
    icon: 'rocket',
    unit: 'count',
    singleRun: true,
    stageIds: ['ach_ramp_run_6'],
  },

  // HIZ & MESAFE (11)
  {
    id: 'track_top_speed',
    title: 'Azami Hız Hattı',
    category: 'speed',
    icon: 'gauge',
    unit: 'kmh',
    stageIds: [
      'ach_speed_250',
      'ach_speed_300',
      'ach_speed_360',
      'ach_speed_420',
      'ach_speed_470',
    ],
  },
  {
    id: 'track_single_dist',
    title: 'Tek Sürüş Maratonu',
    category: 'speed',
    icon: 'route',
    unit: 'meters',
    singleRun: true,
    stageIds: ['ach_dist_3500', 'ach_dist_run_8000', 'ach_dist_run_15000'],
  },
  {
    id: 'track_total_dist',
    title: 'Kilometre Efsanesi',
    category: 'speed',
    icon: 'globe',
    unit: 'meters',
    stageIds: [
      'ach_dist_total_25k',
      'ach_dist_total_100k',
      'ach_dist_total_250k',
    ],
  },

  // MAKAS, KOMBO & SKOR (11)
  {
    id: 'track_makas_total',
    title: 'Makas Ustalığı',
    category: 'skill',
    icon: 'zap',
    unit: 'count',
    stageIds: ['ach_makas_10', 'ach_makas_75', 'ach_makas_250', 'ach_makas_750'],
  },
  {
    id: 'track_makas_run',
    title: 'Tek Sürüş Makas',
    category: 'skill',
    icon: 'target',
    unit: 'count',
    singleRun: true,
    stageIds: ['ach_makas_run_20', 'ach_makas_run_50'],
  },
  {
    id: 'track_run_score',
    title: 'Skor Rekortmeni',
    category: 'skill',
    icon: 'trophy',
    unit: 'points',
    stageIds: [
      'ach_score_25k',
      'ach_score_75k',
      'ach_score_200k',
      'ach_score_500k',
    ],
  },
  {
    id: 'track_combo',
    title: 'Kombo Zinciri',
    category: 'skill',
    icon: 'star',
    unit: 'combo',
    stageIds: ['ach_combo_5'],
  },

  // DRİFT & VİRAJ (9)
  {
    id: 'track_drift_total',
    title: 'Drift İmparatorluğu',
    category: 'drift',
    icon: 'flame',
    unit: 'points',
    stageIds: ['ach_drift_2500', 'ach_drift_15000', 'ach_drift_50000'],
  },
  {
    id: 'track_drift_run',
    title: 'Tek Sürüş Drift',
    category: 'drift',
    icon: 'flame',
    unit: 'points',
    singleRun: true,
    stageIds: [
      'ach_drift_run_4000',
      'ach_drift_run_12000',
      'ach_drift_run_30000',
    ],
  },
  {
    id: 'track_clean_curve',
    title: 'Apex Viraj Çizgisi',
    category: 'drift',
    icon: 'wind',
    unit: 'count',
    stageIds: ['ach_curve_20', 'ach_curve_80', 'ach_curve_200'],
  },

  // YOL OLAYLARI (10)
  {
    id: 'track_nitro',
    title: 'Nitro Koleksiyonu',
    category: 'events',
    icon: 'flame',
    unit: 'count',
    stageIds: ['ach_nitro_5', 'ach_nitro_30'],
  },
  {
    id: 'track_repair',
    title: 'Çelik Gövde Tamir',
    category: 'events',
    icon: 'wrench',
    unit: 'count',
    stageIds: ['ach_repair_3', 'ach_repair_15'],
  },
  {
    id: 'track_smash_total',
    title: 'Yıkım Ekibi',
    category: 'events',
    icon: 'skull',
    unit: 'count',
    stageIds: ['ach_smash_15', 'ach_smash_60'],
  },
  {
    id: 'track_magnet',
    title: 'Altın Mıknatısı',
    category: 'events',
    icon: 'magnet',
    unit: 'count',
    stageIds: ['ach_magnet_10'],
  },
  {
    id: 'track_ramp_total',
    title: 'Gökyüzü Pilotu',
    category: 'events',
    icon: 'rocket',
    unit: 'count',
    stageIds: ['ach_ramp_10'],
  },
  {
    id: 'track_boostpad',
    title: 'Turbo Şeritçisi',
    category: 'events',
    icon: 'zap',
    unit: 'count',
    stageIds: ['ach_boostpad_15'],
  },
  {
    id: 'track_roadwork',
    title: 'Engel Cambazı',
    category: 'events',
    icon: 'shield',
    unit: 'count',
    stageIds: ['ach_roadwork_15'],
  },

  // GARAJ & KARİYER (10)
  {
    id: 'track_cars',
    title: 'Garaj Koleksiyonu',
    category: 'garage',
    icon: 'car',
    unit: 'count',
    stageIds: ['ach_cars_4', 'ach_cars_10', 'ach_cars_17', 'ach_cars_20'],
  },
  {
    id: 'track_level',
    title: 'Sürücü Rütbesi',
    category: 'garage',
    icon: 'star',
    unit: 'count',
    stageIds: ['ach_level_10', 'ach_level_50', 'ach_level_100'],
  },
  {
    id: 'track_gold',
    title: 'Yol Hazinesi',
    category: 'garage',
    icon: 'coins',
    unit: 'count',
    stageIds: ['ach_gold_60', 'ach_gold_400'],
  },
  {
    id: 'track_upgrades',
    title: 'Modifiye Ustası',
    category: 'garage',
    icon: 'wrench',
    unit: 'count',
    stageIds: ['ach_upgrades_10'],
  },
];

function formatNodeTarget(target: number, unit: NodeUnit): string {
  if (unit === 'kmh') return `${target}`;
  if (unit === 'combo') return `×${target}`;
  if (unit === 'meters') {
    if (target >= 1000) {
      const km = target / 1000;
      return `${Number.isInteger(km) ? km : km.toFixed(1)}km`;
    }
    return `${target}m`;
  }
  if (unit === 'points' || target >= 10000) {
    if (target >= 1000) {
      const k = target / 1000;
      return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
    }
  }
  return target.toLocaleString('tr-TR');
}

function getStreetMasteryRank(pct: number): string {
  if (pct >= 95) return 'Asfalt Hükümdarı';
  if (pct >= 75) return 'Yeraltı Efsanesi';
  if (pct >= 50) return 'Otoban Ası';
  if (pct >= 25) return 'Gece Yarışçısı';
  if (pct >= 10) return 'Sokak Pilotu';
  return 'Çaylak Sürücü';
}

export const AchievementsPanel: React.FC<AchievementsPanelProps> = ({
  achievements,
  selectedCategory,
  onSelectCategory,
  onClaimAchievement,
}) => {
  const [selectedStageByTrack, setSelectedStageByTrack] = useState<
    Record<string, number>
  >({});
  const [flowAnim, setFlowAnim] = useState<FlowAnimationState | null>(null);
  const flowTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flowTimerRef.current !== null) {
        window.clearTimeout(flowTimerRef.current);
      }
    };
  }, []);

  const allTracks = useMemo<MasteryTrackModel[]>(() => {
    const byId = new Map<string, AchievementView>();
    for (const a of achievements) {
      byId.set(a.id, a);
    }

    const usedIds = new Set<string>();
    const tracks: MasteryTrackModel[] = [];

    const buildTrackModel = (
      id: string,
      title: string,
      category: AchievementCategory,
      icon: AchievementIconId,
      unit: NodeUnit,
      singleRun: boolean,
      stages: AchievementView[],
    ): MasteryTrackModel => {
      let claimedCount = 0;
      let unlockedCount = 0;
      let totalGold = 0;
      let remainingGold = 0;
      const claimableIndices: number[] = [];

      stages.forEach((st, idx) => {
        totalGold += st.rewardGold;
        if (st.unlocked) unlockedCount++;
        if (st.claimed) {
          claimedCount++;
        } else {
          remainingGold += st.rewardGold;
          if (st.unlocked) claimableIndices.push(idx);
        }
      });

      let defaultFocusIdx = stages.length - 1;
      if (claimableIndices.length > 0) {
        defaultFocusIdx = claimableIndices[0];
      } else {
        const firstIncomplete = stages.findIndex((st) => !st.unlocked);
        if (firstIncomplete !== -1) defaultFocusIdx = firstIncomplete;
      }

      return {
        id,
        title,
        category,
        icon,
        unit,
        singleRun,
        stages,
        claimedCount,
        unlockedCount,
        claimableIndices,
        defaultFocusIdx,
        isMastered: stages.length > 0 && claimedCount === stages.length,
        totalGold,
        remainingGold,
      };
    };

    for (const def of MASTERY_TRACK_DEFS) {
      const stages: AchievementView[] = [];
      for (const sid of def.stageIds) {
        const ach = byId.get(sid);
        if (ach) {
          stages.push(ach);
          usedIds.add(sid);
        }
      }
      if (stages.length === 0) continue;
      tracks.push(
        buildTrackModel(
          def.id,
          def.title,
          def.category,
          def.icon,
          def.unit,
          Boolean(def.singleRun || stages[0].singleRun),
          stages,
        ),
      );
    }

    // Fallback for any newly added achievements not listed in MASTERY_TRACK_DEFS
    for (const ach of achievements) {
      if (usedIds.has(ach.id)) continue;
      tracks.push(
        buildTrackModel(
          `track_auto_${ach.id}`,
          ach.title,
          ach.category,
          ach.icon,
          'count',
          Boolean(ach.singleRun),
          [ach],
        ),
      );
    }

    return tracks;
  }, [achievements]);

  const stats = useMemo(() => {
    const total = achievements.length;
    let unlocked = 0;
    let claimable = 0;
    const tierUnlocked: Record<AchievementTier, number> = {
      bronze: 0,
      silver: 0,
      gold: 0,
      diamond: 0,
      mythic: 0,
    };

    for (const a of achievements) {
      if (a.unlocked) {
        unlocked++;
        tierUnlocked[a.tier]++;
        if (!a.claimed) claimable++;
      }
    }

    const masteredTracks = allTracks.filter((t) => t.isMastered).length;
    const pct = total > 0 ? Math.round((unlocked / total) * 100) : 0;

    return {
      total,
      unlocked,
      claimable,
      pct,
      masteredTracks,
      totalTracks: allTracks.length,
      tierUnlocked,
      rankTitle: getStreetMasteryRank(pct),
    };
  }, [achievements, allTracks]);

  const filteredTracks = useMemo(() => {
    return allTracks
      .filter(
        (tr) => selectedCategory === 'all' || tr.category === selectedCategory,
      )
      .slice()
      .sort((a, b) => {
        const aRank = a.claimableIndices.length > 0 ? 0 : !a.isMastered ? 1 : 2;
        const bRank = b.claimableIndices.length > 0 ? 0 : !b.isMastered ? 1 : 2;
        if (aRank !== bRank) return aRank - bRank;

        // Multi-stage tracks first within active tracks, then closest to unlocking next stage
        if (aRank === 1) {
          const aStage = a.stages[a.defaultFocusIdx];
          const bStage = b.stages[b.defaultFocusIdx];
          const aPct = aStage
            ? aStage.progress / Math.max(1, aStage.target)
            : 0;
          const bPct = bStage
            ? bStage.progress / Math.max(1, bStage.target)
            : 0;
          if (Math.abs(bPct - aPct) > 0.06) return bPct - aPct;
          if (b.stages.length !== a.stages.length) {
            return b.stages.length - a.stages.length;
          }
        }
        return 0;
      });
  }, [allTracks, selectedCategory]);

  const handleClaimStage = (
    track: MasteryTrackModel,
    stageIdx: number,
    stageId: string,
  ) => {
    onClaimAchievement(stageId);

    // Clear manual pin so the track naturally advances to the next rank
    setSelectedStageByTrack((prev) => {
      if (!(track.id in prev)) return prev;
      const next = { ...prev };
      delete next[track.id];
      return next;
    });

    // Trigger luminous flow into the next stage node if there is one
    if (stageIdx < track.stages.length - 1) {
      if (flowTimerRef.current !== null) {
        window.clearTimeout(flowTimerRef.current);
      }
      setFlowAnim({
        trackId: track.id,
        fromIdx: stageIdx,
        toIdx: stageIdx + 1,
        token: Date.now(),
      });
      flowTimerRef.current = window.setTimeout(() => {
        setFlowAnim(null);
      }, 950);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Underground Mastery Rank & Track Telemetry Header */}
      <div className="ug-cut mt-2.5 shrink-0 border border-white/12 bg-gradient-to-br from-[#161c2c] via-[#101420] to-[#0a0d16] p-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="ug-cut-sm flex h-10 w-10 shrink-0 items-center justify-center border border-orange-400/50 bg-gradient-to-br from-orange-500/25 to-rose-600/20 text-orange-300">
              <Crown className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-base leading-tight font-black tracking-wide text-white italic uppercase">
                {stats.rankTitle}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-zinc-400">
                <span className="font-mono-num font-semibold text-zinc-200">
                  {stats.unlocked}/{stats.total} kademe
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {stats.masteredTracks}/{stats.totalTracks} hat tamamlandı
                </span>
                {stats.claimable > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num font-bold text-emerald-300">
                      {stats.claimable} ödül hazır
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div className="font-mono-num text-xl leading-none font-black text-orange-300">
              %{stats.pct}
            </div>
            <div className="mt-0.5 font-display text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
              Ustalık
            </div>
          </div>
        </div>

        {/* Segmented Ignition Progress Bar */}
        <div className="mt-3 relative h-2 w-full overflow-hidden bg-white/10 ug-skew">
          <div
            className="h-full bg-gradient-to-r from-rose-600 via-orange-500 to-amber-300 transition-[width] duration-300"
            style={{ width: `${stats.pct}%` }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex justify-evenly"
          >
            <span className="h-full w-px bg-black/45" />
            <span className="h-full w-px bg-black/45" />
            <span className="h-full w-px bg-black/45" />
            <span className="h-full w-px bg-black/45" />
          </div>
        </div>

        {/* Clean Unboxed Tier Breakdown */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-white/8 pt-2 text-[11px]">
          {TIER_ORDER.map((tier) => {
            const tv = TIER_VISUALS[tier];
            return (
              <div
                key={tier}
                className="inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span className={`font-semibold ${tv.textClass}`}>
                  {tv.label}
                </span>
                <span className="font-mono-num font-bold text-zinc-300">
                  {stats.tierUnlocked[tier]}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Category Filter Strip */}
      <div className="no-scrollbar mt-2.5 flex shrink-0 items-center gap-1.5 overflow-x-auto pb-0.5">
        {CATEGORY_TABS.map(({ id, label, Icon, accentActive }) => {
          const catItems =
            id === 'all'
              ? achievements
              : achievements.filter((a) => a.category === id);
          const catUnlocked = catItems.filter((a) => a.unlocked).length;
          const catClaimable = catItems.filter(
            (a) => a.unlocked && !a.claimed,
          ).length;
          const active = selectedCategory === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectCategory(id)}
              className={`ug-skew inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 border px-3 py-1.5 font-display text-xs font-bold tracking-wide whitespace-nowrap italic uppercase transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                active
                  ? accentActive || 'ug-tab-active border-orange-400/75'
                  : 'border-white/10 bg-[#111520] text-zinc-400 hover:border-orange-500/45 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
              <span className="font-mono-num text-[11px] opacity-85">
                {catUnlocked}/{catItems.length}
              </span>
              {catClaimable > 0 && (
                <span
                  className={`font-mono-num text-[11px] font-black ${
                    active ? 'text-amber-200' : 'text-emerald-300'
                  }`}
                >
                  +{catClaimable}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tiered Mastery Tracks List */}
      <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pr-1 custom-scroll">
        {filteredTracks.map((track) => {
          const pinnedIdx = selectedStageByTrack[track.id];
          const activeIdx =
            pinnedIdx !== undefined &&
            pinnedIdx >= 0 &&
            pinnedIdx < track.stages.length
              ? pinnedIdx
              : track.defaultFocusIdx;

          const focusedStage = track.stages[activeIdx];
          const focusedTier = TIER_VISUALS[focusedStage.tier];
          const focusedPct = Math.min(
            100,
            Math.round(
              (focusedStage.progress / Math.max(1, focusedStage.target)) * 100,
            ),
          );
          const focusedCanClaim = focusedStage.unlocked && !focusedStage.claimed;
          const hasAnyClaimable = track.claimableIndices.length > 0;
          const isSingleStage = track.stages.length === 1;

          // Overall card surface tone based on track state
          const cardBorderClass = hasAnyClaimable
            ? 'border-amber-400/75 shadow-[0_6px_24px_rgba(245,158,11,0.16)]'
            : track.isMastered
              ? 'border-emerald-400/40'
              : 'border-white/10';

          const cardBgClass = hasAnyClaimable
            ? 'bg-gradient-to-b from-[#1f1a15] via-[#131724] to-[#0c1018]'
            : track.isMastered
              ? 'bg-gradient-to-b from-[#11211e] via-[#101620] to-[#0a0e16]'
              : 'bg-gradient-to-b from-[#161c2a] via-[#111520] to-[#0b0e16]';

          return (
            <section
              key={track.id}
              aria-label={track.title}
              className={`ug-cut relative border p-4 transition-colors ${cardBorderClass} ${cardBgClass}`}
            >
              {/* Top Hairline Ignition Trim when Claimable or Mastered */}
              {(hasAnyClaimable || track.isMastered) && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 right-0 left-0 h-[2px] ${
                    hasAnyClaimable
                      ? 'bg-gradient-to-r from-rose-500 via-amber-400 to-orange-500'
                      : 'bg-gradient-to-r from-emerald-500/80 via-teal-300/80 to-emerald-500/80'
                  }`}
                />
              )}

              {/* Zone A: Track Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`ug-cut-sm flex h-11 w-11 shrink-0 items-center justify-center border ${
                      track.isMastered
                        ? 'border-emerald-400/60'
                        : focusedTier.nodeBorder
                    }`}
                    style={{
                      background: track.isMastered
                        ? 'linear-gradient(145deg, rgba(16,185,129,0.34) 0%, rgba(6,78,59,0.85) 100%)'
                        : focusedTier.nodeBg,
                    }}
                  >
                    <AchievementIcon
                      iconId={track.icon}
                      className="h-5.5 w-5.5"
                      color={track.isMastered ? '#6ee7b7' : focusedTier.color}
                    />
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate font-display text-[15px] leading-tight font-black tracking-wide text-white italic uppercase">
                      {track.title}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-zinc-400">
                      <span className="font-mono-num font-semibold text-zinc-200">
                        {isSingleStage
                          ? 'Özel Meydan Okuma'
                          : `Kademe ${Math.min(track.claimedCount + (track.isMastered ? 0 : 1), track.stages.length)}/${track.stages.length}`}
                      </span>
                      {track.singleRun && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-rose-300">
                            Tek Sürüş
                          </span>
                        </>
                      )}
                      {track.unit === 'kmh' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>km/h</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Track Right Status (Clean Unboxed Typography) */}
                <div className="shrink-0 text-right">
                  {track.isMastered ? (
                    <div className="inline-flex items-center gap-1 font-display text-xs font-extrabold tracking-wide text-emerald-300 uppercase">
                      <Check className="h-3.5 w-3.5 stroke-[2.8]" />
                      <span>Ustalaşıldı</span>
                    </div>
                  ) : hasAnyClaimable ? (
                    focusedCanClaim ? (
                      <div className="font-display text-xs font-black tracking-wide text-amber-300 uppercase">
                        Ödül Hazır
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedStageByTrack((prev) => ({
                            ...prev,
                            [track.id]: track.claimableIndices[0],
                          }))
                        }
                        className="font-display text-xs font-black tracking-wide text-amber-300 underline decoration-amber-400/60 underline-offset-4 uppercase hover:text-amber-200 cursor-pointer"
                      >
                        Ödül Hazır
                      </button>
                    )
                  ) : (
                    <div className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-zinc-300">
                      <Coins className="h-3.5 w-3.5 text-amber-400" />
                      <span>
                        +{track.remainingGold.toLocaleString('tr-TR')}
                      </span>
                    </div>
                  )}
                  {!isSingleStage && (
                    <div className="mt-0.5 font-mono-num text-[11px] text-zinc-400">
                      {track.claimedCount}/{track.stages.length} alındı
                    </div>
                  )}
                </div>
              </div>

              {/* Zone B: Horizontal Tiered Mastery Chain Rail */}
              {!isSingleStage && (
                <div
                  className="mt-4 flex items-start justify-between"
                  role="tablist"
                  aria-label={`${track.title} kademeleri`}
                >
                  {track.stages.map((stage, idx) => {
                    const stTier = TIER_VISUALS[stage.tier];
                    const isClaimed = stage.claimed;
                    const isClaimable = stage.unlocked && !stage.claimed;
                    const isCurrentActive =
                      !stage.unlocked &&
                      (idx === 0 || track.stages[idx - 1].unlocked);
                    const isSelected = idx === activeIdx;

                    // Connector segment between stage[idx] and stage[idx + 1]
                    const nextStage = track.stages[idx + 1];
                    let segFillPct = 0;
                    if (nextStage) {
                      if (stage.claimed && nextStage.unlocked) {
                        segFillPct = 100;
                      } else if (stage.unlocked) {
                        const prevTarget = stage.target;
                        const span = Math.max(1, nextStage.target - prevTarget);
                        const rawPct =
                          ((nextStage.progress - prevTarget) / span) * 100;
                        segFillPct = Math.max(
                          stage.claimed ? 14 : 0,
                          Math.min(100, Math.round(rawPct)),
                        );
                      }
                    }

                    const isFlowingOut =
                      flowAnim !== null &&
                      flowAnim.trackId === track.id &&
                      flowAnim.fromIdx === idx;
                    const isIgnitingNode =
                      flowAnim !== null &&
                      flowAnim.trackId === track.id &&
                      flowAnim.toIdx === idx;

                    const stageNumeral = ROMAN_STAGES[idx] || `${idx + 1}`;
                    const targetLabel = formatNodeTarget(
                      stage.target,
                      track.unit,
                    );

                    return (
                      <React.Fragment key={stage.id}>
                        <div className="flex flex-col items-center">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            aria-label={`${stage.title} - Kademe ${stageNumeral} (${stTier.label})`}
                            onClick={() =>
                              setSelectedStageByTrack((prev) => ({
                                ...prev,
                                [track.id]: idx,
                              }))
                            }
                            className={`ug-cut-sm relative flex h-10 w-10 shrink-0 items-center justify-center border transition-transform duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 active:scale-95 ${
                              isIgnitingNode ? 'animate-mastery-ignite' : ''
                            } ${
                              isClaimable
                                ? 'border-amber-300 text-amber-100 scale-105'
                                : isClaimed
                                  ? 'border-emerald-400/75 text-emerald-200'
                                  : isCurrentActive
                                    ? `${stTier.nodeBorder} text-white`
                                    : 'border-white/12 bg-[#0b0e15] text-zinc-500 hover:border-white/25 hover:text-zinc-300'
                            } ${
                              isSelected
                                ? 'ring-2 ring-orange-400/80 ring-offset-2 ring-offset-[#0e121c]'
                                : ''
                            }`}
                            style={{
                              background: isClaimable
                                ? 'linear-gradient(145deg, #f59e0b 0%, #ea580c 55%, #b91c1c 100%)'
                                : isClaimed
                                  ? 'linear-gradient(145deg, rgba(16,185,129,0.34) 0%, rgba(6,78,59,0.88) 100%)'
                                  : isCurrentActive
                                    ? stTier.nodeBg
                                    : undefined,
                              boxShadow: isClaimable
                                ? '0 0 18px rgba(245,158,11,0.45)'
                                : isSelected && !isClaimed
                                  ? stTier.glowShadow
                                  : undefined,
                            }}
                          >
                            {isClaimed ? (
                              <Check className="h-4.5 w-4.5 stroke-[2.8]" />
                            ) : isClaimable ? (
                              <Gift className="h-4.5 w-4.5" />
                            ) : isCurrentActive ? (
                              <span className="font-display text-xs font-black tracking-tight">
                                {stageNumeral}
                              </span>
                            ) : (
                              <Lock className="h-3.5 w-3.5 opacity-80" />
                            )}
                          </button>

                          <span
                            className={`mt-1.5 font-mono-num text-[11px] leading-none font-bold whitespace-nowrap ${
                              isSelected
                                ? 'text-white'
                                : isClaimable
                                  ? 'text-amber-300'
                                  : isClaimed
                                    ? 'text-emerald-300/90'
                                    : 'text-zinc-500'
                            }`}
                          >
                            {targetLabel}
                          </span>
                          <span
                            className={`mt-0.5 text-[10px] leading-none font-medium ${
                              isSelected ? stTier.textClass : 'text-zinc-500'
                            }`}
                          >
                            {stageNumeral}
                          </span>
                        </div>

                        {/* Horizontal Conduit Segment to Next Stage */}
                        {nextStage && (
                          <div
                            aria-hidden="true"
                            className="relative mx-1 mt-[18px] h-1.5 flex-1 overflow-hidden bg-white/10"
                          >
                            {/* Filled Progress Conduit */}
                            <div
                              className="h-full transition-[width] duration-300"
                              style={{
                                width: `${segFillPct}%`,
                                background:
                                  stage.claimed && nextStage.claimed
                                    ? 'linear-gradient(90deg, #10b981 0%, #34d399 100%)'
                                    : stTier.railGradient,
                              }}
                            />

                            {/* Flowing Light Beam upon Claiming Previous Stage */}
                            {isFlowingOut && (
                              <div
                                key={flowAnim.token}
                                className="animate-mastery-beam pointer-events-none absolute inset-y-0 left-0 w-3/4 bg-gradient-to-r from-transparent via-amber-200 to-orange-400"
                                style={{
                                  boxShadow: '0 0 12px rgba(251,191,36,0.9)',
                                }}
                              />
                            )}
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              )}

              {/* Zone C: Focused Stage Detail & Action Row */}
              <div className="mt-3.5 border-t border-white/8 pt-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-1.5 text-xs">
                      <span
                        className={`font-display font-extrabold tracking-wide uppercase ${focusedTier.textClass}`}
                      >
                        {focusedTier.label}
                      </span>
                      {!isSingleStage && (
                        <>
                          <span aria-hidden="true" className="text-zinc-500">
                            ·
                          </span>
                          <span className="font-display text-sm font-black tracking-wide text-white italic uppercase">
                            {focusedStage.title}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs leading-snug text-zinc-300">
                      {focusedStage.description}
                    </p>
                  </div>

                  {/* Primary Action or Reward Readout */}
                  {focusedCanClaim ? (
                    <button
                      type="button"
                      onClick={() =>
                        handleClaimStage(track, activeIdx, focusedStage.id)
                      }
                      className="ug-cut-sm ug-btn-fire inline-flex min-h-[42px] shrink-0 items-center gap-1.5 px-4 py-2 font-mono-num text-xs font-black whitespace-nowrap cursor-pointer active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                    >
                      <Coins className="h-4 w-4 shrink-0" />
                      <span>Al +{focusedStage.rewardGold}</span>
                    </button>
                  ) : focusedStage.claimed ? (
                    <div className="inline-flex shrink-0 items-center gap-1 font-mono-num text-xs font-bold text-emerald-300 whitespace-nowrap">
                      <Check className="h-3.5 w-3.5 stroke-[2.8]" />
                      <span>Alındı</span>
                    </div>
                  ) : (
                    <div className="inline-flex shrink-0 items-center gap-1 font-mono-num text-xs font-extrabold text-amber-300 whitespace-nowrap">
                      <Coins className="h-3.5 w-3.5 text-amber-400" />
                      <span>+{focusedStage.rewardGold}</span>
                    </div>
                  )}
                </div>

                {/* Live Stage Progress Rail */}
                <div className="mt-2.5 flex items-center gap-2.5">
                  <div className="ug-skew h-2 flex-1 overflow-hidden bg-white/10">
                    <div
                      className={`h-full transition-[width] duration-300 ${
                        focusedStage.claimed
                          ? 'bg-emerald-400'
                          : focusedCanClaim
                            ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400'
                            : focusedTier.barClass
                      }`}
                      style={{ width: `${focusedPct}%` }}
                    />
                  </div>
                  <span
                    className={`shrink-0 font-mono-num text-xs font-bold ${
                      focusedStage.claimed
                        ? 'text-emerald-300'
                        : focusedCanClaim
                          ? 'text-amber-300'
                          : 'text-zinc-300'
                    }`}
                  >
                    {focusedStage.progress.toLocaleString('tr-TR')} /{' '}
                    {focusedStage.target.toLocaleString('tr-TR')}
                  </span>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
