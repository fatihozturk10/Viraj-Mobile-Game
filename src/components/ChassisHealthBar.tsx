import React, { useEffect, useId, useRef, useState } from 'react';

interface ChassisHealthBarProps {
  /** Vehicle chassis integrity (0..100) */
  integrity: number;
}

const LEFT_WING_PATH = 'M 4 7 L 420 4 L 420 22 L 20 19 Z';
const RIGHT_WING_PATH = 'M 0 4 L 416 7 L 400 19 L 0 22 Z';

const LEFT_TICKS = [82, 150, 218, 286, 354];
const RIGHT_TICKS = [66, 134, 202, 270, 338];

const clampIntegrity = (v: number): number => {
  if (!Number.isFinite(v)) return 0;
  return Math.min(100, Math.max(0, Math.round(v)));
};

export const ChassisHealthBar: React.FC<ChassisHealthBarProps> = React.memo(
  ({ integrity }) => {
    const uid = useId().replace(/:/g, '');
    const clampedIntegrity = clampIntegrity(integrity);

    const [trailIntegrity, setTrailIntegrity] = useState(clampedIntegrity);
    const [impactFlash, setImpactFlash] = useState(false);
    const prevIntegrityRef = useRef(clampedIntegrity);

    useEffect(() => {
      const prev = prevIntegrityRef.current;
      prevIntegrityRef.current = clampedIntegrity;

      if (clampedIntegrity >= prev) {
        setTrailIntegrity(clampedIntegrity);
        setImpactFlash(false);
        return;
      }

      // Impact taken: hold damage trail briefly, then smoothly dissolve
      setImpactFlash(true);
      const flashTimer = window.setTimeout(() => setImpactFlash(false), 260);
      const trailTimer = window.setTimeout(
        () => setTrailIntegrity(clampedIntegrity),
        170,
      );

      return () => {
        window.clearTimeout(flashTimer);
        window.clearTimeout(trailTimer);
      };
    }, [clampedIntegrity]);

    const tier: 'healthy' | 'warn' | 'critical' =
      clampedIntegrity > 60
        ? 'healthy'
        : clampedIntegrity > 30
          ? 'warn'
          : 'critical';

    const palette =
      tier === 'healthy'
        ? {
            fillCore: '#047857',
            fillMid: '#10b981',
            fillBright: '#34d399',
            fillTip: '#d1fae5',
            rim: '#34d399',
            rimSoft: 'rgba(16, 185, 129, 0.28)',
            carBodyTop: '#f1f5f9',
            carBodyBottom: '#94a3b8',
            carAccent: '#34d399',
            carRim: '#6ee7b7',
            carGlow: 'rgba(16, 185, 129, 0.34)',
            trailColor: 'rgba(254, 243, 199, 0.72)',
          }
        : tier === 'warn'
          ? {
              fillCore: '#9a3412',
              fillMid: '#f97316',
              fillBright: '#fb923c',
              fillTip: '#fef3c7',
              rim: '#fb923c',
              rimSoft: 'rgba(249, 115, 22, 0.32)',
              carBodyTop: '#fff7ed',
              carBodyBottom: '#fdba74',
              carAccent: '#fb923c',
              carRim: '#fed7aa',
              carGlow: 'rgba(249, 115, 22, 0.42)',
              trailColor: 'rgba(254, 215, 170, 0.78)',
            }
          : {
              fillCore: '#881337',
              fillMid: '#e11d48',
              fillBright: '#f43f5e',
              fillTip: '#ffe4e6',
              rim: '#fb7185',
              rimSoft: 'rgba(244, 63, 94, 0.42)',
              carBodyTop: '#fff1f2',
              carBodyBottom: '#fda4af',
              carAccent: '#f43f5e',
              carRim: '#fecdd3',
              carGlow: 'rgba(244, 63, 94, 0.56)',
              trailColor: 'rgba(255, 228, 230, 0.85)',
            };

    // Scale maps 0..100 cleanly so even low health (1..4%) stays visible past the center pod edge
    const fillScale =
      clampedIntegrity <= 0 ? 0 : 0.035 + (clampedIntegrity / 100) * 0.965;
    const trailScale =
      trailIntegrity <= 0 ? 0 : 0.035 + (trailIntegrity / 100) * 0.965;
    const isCritical = tier === 'critical';

    const leftClipId = `chassis-left-clip-${uid}`;
    const rightClipId = `chassis-right-clip-${uid}`;
    const leftGradId = `chassis-left-grad-${uid}`;
    const rightGradId = `chassis-right-grad-${uid}`;
    const podGradId = `chassis-pod-grad-${uid}`;
    const carBodyGradId = `chassis-car-grad-${uid}`;
    const podGlowId = `chassis-pod-glow-${uid}`;

    return (
      <div
        role="progressbar"
        aria-label="Araç Dayanıklılığı"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clampedIntegrity}
        className="relative flex h-7 sm:h-8 w-full items-center select-none"
      >
        {/* LEFT AERO TELEMETRY WING (fills outward right → left from center car pod) */}
        <div className="relative -mr-2.5 flex-1 h-5 sm:h-6">
          <svg
            viewBox="0 0 420 26"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="h-full w-full overflow-visible"
          >
            <defs>
              <clipPath id={leftClipId}>
                <path d={LEFT_WING_PATH} />
              </clipPath>
              <linearGradient id={leftGradId} x1="100%" y1="0%" x2="0%" y2="0%">
                <stop offset="0%" stopColor={palette.fillCore} />
                <stop offset="38%" stopColor={palette.fillMid} />
                <stop offset="84%" stopColor={palette.fillBright} />
                <stop offset="100%" stopColor={palette.fillTip} />
              </linearGradient>
            </defs>

            <g clipPath={`url(#${leftClipId})`}>
              {/* Dark smoked obsidian housing */}
              <rect
                x="0"
                y="0"
                width="420"
                height="26"
                fill="rgba(7, 11, 20, 0.86)"
              />

              {/* Subtle recessed deck sheen */}
              <rect
                x="0"
                y="4"
                width="420"
                height="6"
                fill="rgba(255, 255, 255, 0.04)"
              />

              {/* Receding impact damage ghost trail */}
              <rect
                x="0"
                y="0"
                width="420"
                height="26"
                fill={palette.trailColor}
                style={{
                  transformOrigin: '420px 13px',
                  transform: `scaleX(${trailScale})`,
                  transition: 'transform 460ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />

              {/* Active integrity fill */}
              <g
                className={isCritical ? 'animate-hud-critical-pulse' : undefined}
                style={{
                  transformOrigin: '420px 13px',
                  transform: `scaleX(${fillScale})`,
                  transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                <rect
                  x="0"
                  y="0"
                  width="420"
                  height="26"
                  fill={`url(#${leftGradId})`}
                />
                {/* Top specular glass highlight */}
                <rect
                  x="0"
                  y="4"
                  width="420"
                  height="5.5"
                  fill="rgba(255, 255, 255, 0.28)"
                />
              </g>

              {/* Slanted symmetric armor rib dividers */}
              {LEFT_TICKS.map((tx) => (
                <line
                  key={tx}
                  x1={tx}
                  y1="0"
                  x2={tx + 10}
                  y2="26"
                  stroke="rgba(6, 9, 16, 0.72)"
                  strokeWidth="3.2"
                />
              ))}
            </g>

            {/* Subtle halo + crisp wing outline */}
            <path
              d={LEFT_WING_PATH}
              fill="none"
              stroke={impactFlash ? 'rgba(255,255,255,0.55)' : palette.rimSoft}
              strokeWidth="3.2"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={LEFT_WING_PATH}
              fill="none"
              stroke={impactFlash ? '#ffffff' : palette.rim}
              strokeOpacity={impactFlash ? '0.95' : '0.78'}
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>

        {/* CENTER SCULPTED SIDE-PROFILE CAR CREST */}
        <div
          className={`relative z-10 flex h-7 w-[82px] sm:h-8 sm:w-[96px] shrink-0 items-center justify-center transition-transform duration-150 ${
            impactFlash ? 'scale-105' : 'scale-100'
          }`}
        >
          <svg
            viewBox="0 0 96 32"
            aria-hidden="true"
            className="h-full w-full overflow-visible drop-shadow-[0_3px_10px_rgba(0,0,0,0.88)]"
          >
            <defs>
              <linearGradient id={podGradId} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#141b2b" />
                <stop offset="48%" stopColor="#090d16" />
                <stop offset="100%" stopColor="#05070d" />
              </linearGradient>

              <radialGradient id={podGlowId} cx="50%" cy="62%" r="48%">
                <stop offset="0%" stopColor={palette.carGlow} />
                <stop offset="100%" stopColor="rgba(0,0,0,0)" />
              </radialGradient>

              <linearGradient
                id={carBodyGradId}
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor={palette.carBodyTop} />
                <stop offset="100%" stopColor={palette.carBodyBottom} />
              </linearGradient>
            </defs>

            {/* Outer halo behind hexagonal automotive pod */}
            <polygon
              points="11,1.5 85,1.5 94.5,16 85,30.5 11,30.5 1.5,16"
              fill="none"
              stroke={impactFlash ? 'rgba(255,255,255,0.62)' : palette.rimSoft}
              strokeWidth="3.6"
              className={isCritical ? 'animate-hud-critical-pulse' : undefined}
            />

            {/* Main dark carbon-obsidian pod housing */}
            <polygon
              points="11,1.5 85,1.5 94.5,16 85,30.5 11,30.5 1.5,16"
              fill={`url(#${podGradId})`}
              stroke={impactFlash ? '#ffffff' : palette.rim}
              strokeWidth="1.5"
              strokeLinejoin="miter"
              className={isCritical ? 'animate-hud-critical-pulse' : undefined}
            />

            {/* Inner ambient glow beneath car chassis */}
            <ellipse cx="48" cy="19" rx="34" ry="10" fill={`url(#${podGlowId})`} />

            {/* Top inner metallic bevel specular line */}
            <line
              x1="14"
              y1="3.4"
              x2="82"
              y2="3.4"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
              strokeLinecap="round"
            />

            {/* Subtle chassis underglow road-line under the car */}
            <line
              x1="19"
              y1="25.2"
              x2="77"
              y2="25.2"
              stroke={palette.carAccent}
              strokeOpacity="0.68"
              strokeWidth="1.2"
              strokeLinecap="round"
            />

            {/* SIDE-PROFILE GT SPORTS CAR SILHOUETTE (facing right) */}
            <g className={isCritical ? 'animate-hud-critical-pulse' : undefined}>
              {/* Sculpted fastback body with wheel-arch cutouts */}
              <path
                d="M 24.4 20.6 L 20.0 20.2 Q 18.6 20.0 18.9 18.4 L 19.8 14.9 L 18.2 12.9 L 22.8 13.2 L 27.6 12.6 Q 33.4 8.2 41.6 7.8 L 50.2 7.9 Q 54.8 8.3 60.4 12.4 Q 67.6 12.9 73.8 14.8 Q 76.2 15.6 76.1 17.8 L 75.5 19.8 Q 75.2 20.6 73.2 20.6 L 69.2 20.6 A 5.2 5.2 0 0 0 58.8 20.6 L 34.8 20.6 A 5.2 5.2 0 0 0 24.4 20.6 Z"
                fill={`url(#${carBodyGradId})`}
              />

              {/* Smoked aerodynamic side-window glass */}
              <path
                d="M 30.8 12.4 Q 35.4 9.5 41.8 9.2 L 49.4 9.3 Q 53.1 9.6 57.1 12.5 Z"
                fill="#090d16"
              />

              {/* B-pillar window divider */}
              <line
                x1="45.2"
                y1="9.2"
                x2="43.8"
                y2="12.5"
                stroke={palette.carBodyTop}
                strokeWidth="1.15"
              />

              {/* Side aero intake crease along the door */}
              <path
                d="M 37.2 16.5 L 55.6 15.3"
                stroke={palette.carAccent}
                strokeOpacity="0.82"
                strokeWidth="1.05"
                strokeLinecap="round"
              />

              {/* Rear LED taillight accent */}
              <line
                x1="19.6"
                y1="15.3"
                x2="22.4"
                y2="15.5"
                stroke="#fb7185"
                strokeWidth="1.35"
                strokeLinecap="round"
              />

              {/* Front LED headlight accent */}
              <line
                x1="71.6"
                y1="15.4"
                x2="74.8"
                y2="16.1"
                stroke="#ffffff"
                strokeWidth="1.35"
                strokeLinecap="round"
              />

              {/* Rear wheel (tire + status-tinted alloy rim + hub) */}
              <circle
                cx="29.6"
                cy="20.6"
                r="3.8"
                fill="#070a12"
                stroke="#cbd5e1"
                strokeOpacity="0.7"
                strokeWidth="0.9"
              />
              <circle
                cx="29.6"
                cy="20.6"
                r="2.0"
                fill="none"
                stroke={palette.carRim}
                strokeWidth="1.05"
              />
              <circle cx="29.6" cy="20.6" r="0.75" fill="#ffffff" />

              {/* Front wheel (tire + status-tinted alloy rim + hub) */}
              <circle
                cx="64.0"
                cy="20.6"
                r="3.8"
                fill="#070a12"
                stroke="#cbd5e1"
                strokeOpacity="0.7"
                strokeWidth="0.9"
              />
              <circle
                cx="64.0"
                cy="20.6"
                r="2.0"
                fill="none"
                stroke={palette.carRim}
                strokeWidth="1.05"
              />
              <circle cx="64.0" cy="20.6" r="0.75" fill="#ffffff" />
            </g>
          </svg>
        </div>

        {/* RIGHT AERO TELEMETRY WING (fills outward left → right from center car pod) */}
        <div className="relative -ml-2.5 flex-1 h-5 sm:h-6">
          <svg
            viewBox="0 0 420 26"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="h-full w-full overflow-visible"
          >
            <defs>
              <clipPath id={rightClipId}>
                <path d={RIGHT_WING_PATH} />
              </clipPath>
              <linearGradient id={rightGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={palette.fillCore} />
                <stop offset="38%" stopColor={palette.fillMid} />
                <stop offset="84%" stopColor={palette.fillBright} />
                <stop offset="100%" stopColor={palette.fillTip} />
              </linearGradient>
            </defs>

            <g clipPath={`url(#${rightClipId})`}>
              {/* Dark smoked obsidian housing */}
              <rect
                x="0"
                y="0"
                width="420"
                height="26"
                fill="rgba(7, 11, 20, 0.86)"
              />

              {/* Subtle recessed deck sheen */}
              <rect
                x="0"
                y="4"
                width="420"
                height="6"
                fill="rgba(255, 255, 255, 0.04)"
              />

              {/* Receding impact damage ghost trail */}
              <rect
                x="0"
                y="0"
                width="420"
                height="26"
                fill={palette.trailColor}
                style={{
                  transformOrigin: '0px 13px',
                  transform: `scaleX(${trailScale})`,
                  transition: 'transform 460ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />

              {/* Active integrity fill */}
              <g
                className={isCritical ? 'animate-hud-critical-pulse' : undefined}
                style={{
                  transformOrigin: '0px 13px',
                  transform: `scaleX(${fillScale})`,
                  transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                <rect
                  x="0"
                  y="0"
                  width="420"
                  height="26"
                  fill={`url(#${rightGradId})`}
                />
                {/* Top specular glass highlight */}
                <rect
                  x="0"
                  y="4"
                  width="420"
                  height="5.5"
                  fill="rgba(255, 255, 255, 0.28)"
                />
              </g>

              {/* Slanted symmetric armor rib dividers */}
              {RIGHT_TICKS.map((tx) => (
                <line
                  key={tx}
                  x1={tx}
                  y1="0"
                  x2={tx - 10}
                  y2="26"
                  stroke="rgba(6, 9, 16, 0.72)"
                  strokeWidth="3.2"
                />
              ))}
            </g>

            {/* Subtle halo + crisp wing outline */}
            <path
              d={RIGHT_WING_PATH}
              fill="none"
              stroke={impactFlash ? 'rgba(255,255,255,0.55)' : palette.rimSoft}
              strokeWidth="3.2"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={RIGHT_WING_PATH}
              fill="none"
              stroke={impactFlash ? '#ffffff' : palette.rim}
              strokeOpacity={impactFlash ? '0.95' : '0.78'}
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      </div>
    );
  },
);

ChassisHealthBar.displayName = 'ChassisHealthBar';
