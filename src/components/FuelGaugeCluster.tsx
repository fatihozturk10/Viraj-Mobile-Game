import React, { useEffect, useRef, useState } from 'react';
import { Fuel } from 'lucide-react';

interface FuelGaugeClusterProps {
  fuel: number;
  fuelMax: number;
  fuelPercent: number;
}

const SEGMENTS = 10;

export const FuelGaugeCluster: React.FC<FuelGaugeClusterProps> = React.memo(
  ({ fuel, fuelMax, fuelPercent }) => {
    const safeMax = Math.max(100, Math.round(fuelMax || 100));
    const safeFuel = Math.max(0, Math.min(safeMax, Math.round(fuel || 0)));
    const safePct = Math.max(
      0,
      Math.min(100, Number.isFinite(fuelPercent) ? fuelPercent : 0),
    );

    const [refuelFlash, setRefuelFlash] = useState(false);
    const prevFuelRef = useRef(safeFuel);

    useEffect(() => {
      if (safeFuel > prevFuelRef.current + 3) {
        setRefuelFlash(true);
        const timer = window.setTimeout(() => setRefuelFlash(false), 500);
        prevFuelRef.current = safeFuel;
        return () => window.clearTimeout(timer);
      }
      prevFuelRef.current = safeFuel;
    }, [safeFuel]);

    const isCritical = safePct <= 15;
    const isLow = safePct <= 30;
    const litSegments =
      safePct <= 0 ? 0 : Math.max(1, Math.round((safePct / 100) * SEGMENTS));

    return (
      <div
        className={`ug-skew flex items-center gap-2 border px-2.5 py-1 backdrop-blur-md transition-all duration-150 select-none ${
          refuelFlash
            ? 'scale-[1.03] border-emerald-400/85 bg-[#071610]/94 shadow-[0_0_16px_rgba(74,222,128,0.4)]'
            : isCritical
              ? 'animate-pulse border-rose-500/85 bg-[#19070c]/94 shadow-[0_0_16px_rgba(244,63,94,0.42)]'
              : isLow
                ? 'border-amber-400/70 bg-[#140e07]/90 shadow-[0_0_12px_rgba(251,191,36,0.22)]'
                : 'border-orange-400/35 bg-[#090d16]/88 shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
        }`}
      >
        <Fuel
          className={`h-3.5 w-3.5 shrink-0 ${
            refuelFlash
              ? 'text-emerald-400'
              : isCritical
                ? 'text-rose-400'
                : isLow
                  ? 'text-amber-300'
                  : 'text-orange-400'
          }`}
        />

        <span className="font-display italic text-[9px] font-black text-rose-400/90">
          E
        </span>

        <div className="flex items-center gap-[2.5px]">
          {Array.from({ length: SEGMENTS }).map((_, i) => {
            const lit = i < litSegments;
            const colorClass =
              i < 2
                ? 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.8)]'
                : i < 4
                  ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.75)]'
                  : i < 7
                    ? 'bg-orange-400 shadow-[0_0_6px_rgba(251,146,60,0.7)]'
                    : 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]';
            return (
              <span
                key={i}
                className={`h-2.5 w-1.5 sm:w-2 transition-colors duration-100 ${
                  lit ? colorClass : 'bg-white/12'
                }`}
              />
            );
          })}
        </div>

        <span className="font-display italic text-[9px] font-black text-emerald-300/90">
          F
        </span>

        <span
          className={`font-mono-num text-[11px] font-extrabold leading-none ${
            isCritical
              ? 'text-rose-300'
              : refuelFlash
                ? 'text-emerald-300'
                : 'text-zinc-100'
          }`}
        >
          {safeFuel}L
        </span>
      </div>
    );
  },
);

FuelGaugeCluster.displayName = 'FuelGaugeCluster';
