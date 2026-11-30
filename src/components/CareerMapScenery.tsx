import React, { useEffect, useMemo, useState } from 'react';

export interface RoadPoint {
  x: number;
  y: number;
}

export interface BiomeBoundaries {
  volcanicToArcticY: number;
  arcticToDesertY: number;
  desertToAlpineY: number;
}

interface CareerMapSceneryProps {
  worldWidth: number;
  mapHeight: number;
  levelCoords: RoadPoint[];
  highestUnlockedLevel: number;
  boundaries: BiomeBoundaries;
  gantryYs: number[];
}

interface SceneryProp {
  id: string;
  x: number;
  y: number;
  scale: number;
  chapterIndex: number;
  variant: number;
  flip: boolean;
}

interface RoadsideBeacon {
  id: string;
  x: number;
  y: number;
  color: string;
}

interface FlankLandmark {
  id: string;
  x: number;
  y: number;
  scale: number;
  chapterIndex: number;
  variant: number;
}

interface CityBlock {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  chapterIndex: number;
  kind: 'helipad' | 'hvac' | 'skylight';
}

interface CrossStreet {
  id: string;
  y: number;
  angle: number;
  chapterIndex: number;
}

interface AmbientGlow {
  id: string;
  x: number;
  y: number;
  r: number;
  chapterIndex: number;
}

interface MicroTrackDetail {
  id: string;
  x: number;
  y: number;
  scale: number;
  chapterIndex: number;
  variant: number;
}

interface BridgePlacement {
  x: number;
  y: number;
  angleDeg: number;
  deck: string;
  rail: string;
  glow: string;
  label: string;
}

interface SceneryBandSpec {
  index: number;
  top: number;
  bottom: number;
  height: number;
}

const BAND_HEIGHT = 1200;

const CHAPTER_ACCENTS = ['#10b981', '#f97316', '#38bdf8', '#f43f5e'] as const;
const CAR_PAINTS = ['#f97316', '#0ea5e9', '#e11d48', '#eab308', '#8b5cf6', '#10b981'] as const;
const UNDERGLOW_COLORS = ['#38bdf8', '#f97316', '#f43f5e', '#10b981', '#a855f7'] as const;

function buildSmoothRoadSegment(
  coords: RoadPoint[],
  startSeg: number,
  endSeg: number,
): string {
  const n = coords.length;
  if (n < 2) return '';
  const from = Math.max(0, startSeg);
  const to = Math.min(n - 2, endSeg);
  if (from > to) return '';

  let d = `M ${coords[from].x.toFixed(1)} ${coords[from].y.toFixed(1)}`;
  for (let i = from; i <= to; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(n - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function sampleRoadXAtY(coords: RoadPoint[], y: number): number {
  const n = coords.length;
  if (n === 0) return 800;
  if (y >= coords[0].y) return coords[0].x;
  if (y <= coords[n - 1].y) return coords[n - 1].x;

  let lo = 0;
  let hi = n - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (coords[mid].y >= y) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const p1 = coords[lo];
  const p2 = coords[hi];
  const span = p1.y - p2.y;
  if (span <= 0.001) return p1.x;
  const t = (p1.y - y) / span;
  const s = t * t * (3 - 2 * t);
  return p1.x + (p2.x - p1.x) * s;
}

function getChapterIndexAtY(y: number, boundaries: BiomeBoundaries): number {
  if (y >= boundaries.desertToAlpineY) return 0;
  if (y >= boundaries.arcticToDesertY) return 1;
  if (y >= boundaries.volcanicToArcticY) return 2;
  return 3;
}

function isSafeFromRoadAndGantries(
  coords: RoadPoint[],
  x: number,
  y: number,
  minRoadDist: number,
  worldCenterX: number,
  gantryYs: number[],
  checkGantries: boolean,
): boolean {
  const rx0 = sampleRoadXAtY(coords, y);
  const rxUp = sampleRoadXAtY(coords, y - 30);
  const rxDn = sampleRoadXAtY(coords, y + 30);
  if (
    Math.abs(x - rx0) < minRoadDist ||
    Math.abs(x - rxUp) < minRoadDist * 0.92 ||
    Math.abs(x - rxDn) < minRoadDist * 0.92
  ) {
    return false;
  }

  if (checkGantries && Math.abs(x - worldCenterX) < 210) {
    for (let i = 0; i < gantryYs.length; i++) {
      if (Math.abs(y - gantryYs[i]) < 58) {
        return false;
      }
    }
  }
  return true;
}

function computeMidpointBridge(
  coords: RoadPoint[],
  idxA: number,
  deck: string,
  rail: string,
  glow: string,
  label: string,
): BridgePlacement {
  const pA = coords[idxA];
  const pB = coords[Math.min(coords.length - 1, idxA + 1)];
  const x = (pA.x + pB.x) * 0.5;
  const y = (pA.y + pB.y) * 0.5;
  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const angleDeg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return { x, y, angleDeg, deck, rail, glow, label };
}

function generateSceneryProps(
  coords: RoadPoint[],
  worldWidth: number,
  boundaries: BiomeBoundaries,
  gantryYs: number[],
  bridgeYs: number[],
): SceneryProp[] {
  const props: SceneryProp[] = [];
  const centerX = worldWidth * 0.5;

  for (let i = 0; i < coords.length; i++) {
    const levelId = i + 1;
    const pt = coords[i];
    if (bridgeYs.some((by) => Math.abs(pt.y - by) < 62)) continue;

    const leftNearY = pt.y + (((levelId * 19) % 44) - 22);
    const leftNearX = sampleRoadXAtY(coords, leftNearY) - (98 + ((levelId * 37) % 58));
    if (
      leftNearX > 48 &&
      isSafeFromRoadAndGantries(coords, leftNearX, leftNearY, 88, centerX, gantryYs, true)
    ) {
      props.push({
        id: `p_ln_${levelId}`,
        x: leftNearX,
        y: leftNearY,
        scale: 0.88 + ((levelId * 13) % 24) / 100,
        chapterIndex: getChapterIndexAtY(leftNearY, boundaries),
        variant: (levelId * 5) % 6,
        flip: levelId % 2 === 0,
      });
    }

    const rightNearY = pt.y + (((levelId * 29) % 44) - 22);
    const rightNearX = sampleRoadXAtY(coords, rightNearY) + (98 + ((levelId * 53) % 58));
    if (
      rightNearX < worldWidth - 48 &&
      isSafeFromRoadAndGantries(coords, rightNearX, rightNearY, 88, centerX, gantryYs, true)
    ) {
      props.push({
        id: `p_rn_${levelId}`,
        x: rightNearX,
        y: rightNearY,
        scale: 0.88 + ((levelId * 23) % 24) / 100,
        chapterIndex: getChapterIndexAtY(rightNearY, boundaries),
        variant: (levelId * 7 + 2) % 6,
        flip: levelId % 2 === 1,
      });
    }

    if (levelId % 2 === 0) {
      const leftMidY = pt.y + (levelId % 4 === 0 ? -38 : 38);
      const leftMidX = sampleRoadXAtY(coords, leftMidY) - (188 + ((levelId * 41) % 96));
      if (
        leftMidX > 56 &&
        isSafeFromRoadAndGantries(coords, leftMidX, leftMidY, 98, centerX, gantryYs, false)
      ) {
        props.push({
          id: `p_lm_${levelId}`,
          x: leftMidX,
          y: leftMidY,
          scale: 0.92 + ((levelId * 11) % 22) / 100,
          chapterIndex: getChapterIndexAtY(leftMidY, boundaries),
          variant: (levelId + 3) % 6,
          flip: true,
        });
      }
    } else {
      const rightMidY = pt.y + (levelId % 3 === 0 ? -38 : 38);
      const rightMidX = sampleRoadXAtY(coords, rightMidY) + (188 + ((levelId * 47) % 96));
      if (
        rightMidX < worldWidth - 56 &&
        isSafeFromRoadAndGantries(coords, rightMidX, rightMidY, 98, centerX, gantryYs, false)
      ) {
        props.push({
          id: `p_rm_${levelId}`,
          x: rightMidX,
          y: rightMidY,
          scale: 0.92 + ((levelId * 17) % 22) / 100,
          chapterIndex: getChapterIndexAtY(rightMidY, boundaries),
          variant: (levelId + 1) % 6,
          flip: false,
        });
      }
    }
  }

  return props;
}

function generateCityBlocks(
  coords: RoadPoint[],
  worldWidth: number,
  boundaries: BiomeBoundaries,
): CityBlock[] {
  const blocks: CityBlock[] = [];
  const kinds: CityBlock['kind'][] = ['helipad', 'hvac', 'skylight'];
  for (let i = 0; i < coords.length; i += 2) {
    const pt = coords[i];
    const ch = getChapterIndexAtY(pt.y, boundaries);
    const side = i % 4 === 0 ? -1 : 1;
    const x = Math.max(
      110,
      Math.min(worldWidth - 110, pt.x + side * (225 + ((i * 53) % 150))),
    );
    blocks.push({
      id: `cb_${i}`,
      x,
      y: pt.y + (((i * 23) % 50) - 25),
      w: 96 + ((i * 19) % 56),
      h: 64 + ((i * 13) % 40),
      chapterIndex: ch,
      kind: kinds[i % 3],
    });
  }
  return blocks;
}

function generateCrossStreets(
  mapHeight: number,
  boundaries: BiomeBoundaries,
): CrossStreet[] {
  const streets: CrossStreet[] = [];
  let idx = 0;
  for (let y = 320; y < mapHeight - 280; y += 520) {
    streets.push({
      id: `cs_${idx}`,
      y,
      angle: idx % 2 === 0 ? -6 : 6,
      chapterIndex: getChapterIndexAtY(y, boundaries),
    });
    idx++;
  }
  return streets;
}

function generateAmbientGlows(
  coords: RoadPoint[],
  boundaries: BiomeBoundaries,
): AmbientGlow[] {
  const glows: AmbientGlow[] = [];
  for (let i = 3; i < coords.length; i += 7) {
    const pt = coords[i];
    glows.push({
      id: `ag_${i}`,
      x: pt.x + (i % 2 === 0 ? -110 : 110),
      y: pt.y,
      r: 185 + (i % 3) * 35,
      chapterIndex: getChapterIndexAtY(pt.y, boundaries),
    });
  }
  return glows;
}

function generateMicroDetails(
  coords: RoadPoint[],
  worldWidth: number,
  boundaries: BiomeBoundaries,
  gantryYs: number[],
  bridgeYs: number[],
): MicroTrackDetail[] {
  const details: MicroTrackDetail[] = [];
  const centerX = worldWidth * 0.5;
  for (let i = 0; i < coords.length; i++) {
    const pt = coords[i];
    if (bridgeYs.some((by) => Math.abs(pt.y - by) < 52)) continue;
    const side = i % 2 === 0 ? -1 : 1;
    const y = pt.y + (((i * 31) % 50) - 25);
    const x = sampleRoadXAtY(coords, y) + side * (62 + ((i * 17) % 24));
    if (
      x > 30 &&
      x < worldWidth - 30 &&
      isSafeFromRoadAndGantries(coords, x, y, 52, centerX, gantryYs, true)
    ) {
      details.push({
        id: `md_${i}`,
        x,
        y,
        scale: 0.88 + (i % 3) * 0.12,
        chapterIndex: getChapterIndexAtY(y, boundaries),
        variant: i % 4,
      });
    }
  }
  return details;
}

function generateRoadsideBeacons(
  coords: RoadPoint[],
  boundaries: BiomeBoundaries,
): RoadsideBeacon[] {
  const beacons: RoadsideBeacon[] = [];
  for (let i = 0; i < coords.length; i += 2) {
    const pt = coords[i];
    const ch = getChapterIndexAtY(pt.y, boundaries);
    const color = CHAPTER_ACCENTS[ch];
    const side = i % 4 === 0 ? -1 : 1;
    beacons.push({
      id: `rb_${i}`,
      x: pt.x + side * 42,
      y: pt.y,
      color,
    });
  }
  return beacons;
}

function generateWideFlankLandmarks(
  coords: RoadPoint[],
  worldWidth: number,
  mapHeight: number,
  boundaries: BiomeBoundaries,
): FlankLandmark[] {
  const items: FlankLandmark[] = [];
  const step = 450;
  let idx = 0;
  for (let y = 260; y < mapHeight - 240; y += step) {
    const rx = sampleRoadXAtY(coords, y);
    const ch = getChapterIndexAtY(y, boundaries);
    const leftX = rx - (310 + ((idx * 43) % 105));
    const rightX = rx + (310 + ((idx * 61) % 105));
    if (leftX > 90) {
      items.push({
        id: `fl_l_${idx}`,
        x: leftX,
        y,
        scale: 0.94 + (idx % 3) * 0.08,
        chapterIndex: ch,
        variant: idx % 3,
      });
    }
    if (rightX < worldWidth - 90) {
      items.push({
        id: `fl_r_${idx}`,
        x: rightX,
        y: y + 175,
        scale: 0.94 + ((idx + 1) % 3) * 0.08,
        chapterIndex: getChapterIndexAtY(y + 175, boundaries),
        variant: (idx + 1) % 3,
      });
    }
    idx++;
  }
  return items;
}

const renderTopDownSportsCar = (
  x: number,
  y: number,
  rotDeg: number,
  paint: string,
  underglow: string,
  scale = 1,
  withHeadlightBeams = true,
) => (
  <g transform={`translate(${x}, ${y}) rotate(${rotDeg}) scale(${scale})`}>
    {/* Neon Underglow */}
    <ellipse cx="0" cy="0" rx="16" ry="27" fill={underglow} opacity="0.28" />
    {/* Headlight Cones */}
    {withHeadlightBeams && (
      <g opacity="0.22">
        <polygon points="-7,-20 -3,-20 -13,-48 -2,-48" fill="#e0f2fe" />
        <polygon points="3,-20 7,-20 2,-48 13,-48" fill="#e0f2fe" />
      </g>
    )}
    {/* Drop Shadow */}
    <ellipse cx="1.5" cy="2" rx="12" ry="22" fill="rgba(0,0,0,0.62)" />
    {/* Tires */}
    <rect x="-11.5" y="-14" width="3.2" height="7.5" rx="1" fill="#050608" />
    <rect x="8.3" y="-14" width="3.2" height="7.5" rx="1" fill="#050608" />
    <rect x="-11.5" y="6.5" width="3.2" height="7.5" rx="1" fill="#050608" />
    <rect x="8.3" y="6.5" width="3.2" height="7.5" rx="1" fill="#050608" />
    {/* Sculpted Widebody Chassis */}
    <path
      d="M -7 -21 L 7 -21 L 10 -13 L 10.5 13 L 8.5 20 L -8.5 20 L -10.5 13 L -10 -13 Z"
      fill={paint}
      stroke="rgba(255,255,255,0.35)"
      strokeWidth="0.9"
    />
    {/* Hood & Carbon Center */}
    <path d="M -5.5 -18 L 5.5 -18 L 4.5 -9 L -4.5 -9 Z" fill="rgba(0,0,0,0.35)" />
    {/* Panoramic Dark Glass Cabin */}
    <path d="M -7 -9 L 7 -9 L 6.2 9 L -6.2 9 Z" fill="#060911" stroke="rgba(255,255,255,0.22)" strokeWidth="0.7" />
    {/* Roof Highlight */}
    <rect x="-4.5" y="-2" width="9" height="8" rx="1.5" fill="rgba(255,255,255,0.12)" />
    {/* GT Carbon Rear Wing */}
    <rect x="-11.2" y="16" width="22.4" height="3.2" rx="1" fill="#090c14" stroke={underglow} strokeWidth="0.7" />
    {/* Headlights & Taillights */}
    <rect x="-7.5" y="-21" width="4.2" height="1.8" rx="0.6" fill="#fef9c3" />
    <rect x="3.3" y="-21" width="4.2" height="1.8" rx="0.6" fill="#fef9c3" />
    <rect x="-7.8" y="19" width="4.5" height="1.8" rx="0.6" fill="#f43f5e" />
    <rect x="3.3" y="19" width="4.5" height="1.8" rx="0.6" fill="#f43f5e" />
  </g>
);

const renderUndergroundProp = (prop: SceneryProp) => {
  const accent = CHAPTER_ACCENTS[prop.chapterIndex] ?? '#f97316';
  const paint = CAR_PAINTS[(prop.variant + prop.chapterIndex) % CAR_PAINTS.length];
  const underglow = UNDERGLOW_COLORS[(prop.variant + prop.chapterIndex) % UNDERGLOW_COLORS.length];
  const sx = prop.flip ? -prop.scale : prop.scale;
  const sy = prop.scale;

  switch (prop.variant) {
    case 0:
      // Tuned Street Car with Headlight Beams & Underglow
      return (
        <g key={prop.id} transform={`translate(${prop.x.toFixed(1)}, ${prop.y.toFixed(1)}) scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`}>
          {renderTopDownSportsCar(0, 0, -18, paint, underglow, 1, true)}
        </g>
      );

    case 1:
      // Illuminated Tuning Garage Bay
      return (
        <g
          key={prop.id}
          transform={`translate(${prop.x.toFixed(1)}, ${prop.y.toFixed(1)}) scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`}
        >
          <rect x="-26" y="-17" width="52" height="34" rx="4" fill="#070a12" opacity="0.65" transform="translate(2,3)" />
          <rect
            x="-26"
            y="-17"
            width="52"
            height="34"
            rx="4"
            fill="#111624"
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="1.3"
          />
          {/* Neon Roof Fascia */}
          <rect x="-22" y="-14" width="44" height="4.5" rx="1" fill={accent} />
          {/* Open Garage Apron Glow */}
          <polygon points="-16,17 16,17 24,32 -24,32" fill={accent} opacity="0.14" />
          {/* Garage Shutter */}
          <rect x="-16" y="-5" width="32" height="22" rx="1.5" fill="#06080e" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
          {[-1, 4, 9, 14].map((ry, idx) => (
            <line key={idx} x1="-14" y1={ry} x2="14" y2={ry} stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
          ))}
        </g>
      );

    case 2:
      // Neon NOS / Fuel Station Canopy
      return (
        <g
          key={prop.id}
          transform={`translate(${prop.x.toFixed(1)}, ${prop.y.toFixed(1)}) scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`}
        >
          <rect x="-26" y="-14" width="52" height="28" rx="4" fill="#090d16" stroke={accent} strokeWidth="1.5" />
          <rect x="-22" y="-10" width="44" height="20" rx="2" fill="#131929" />
          <line x1="-22" y1="0" x2="22" y2="0" stroke={accent} strokeWidth="1.5" strokeDasharray="4 3" />
          <circle cx="-12" cy="-5" r="2.2" fill="#38bdf8" />
          <circle cx="12" cy="-5" r="2.2" fill="#38bdf8" />
          <circle cx="-12" cy="5" r="2.2" fill="#f97316" />
          <circle cx="12" cy="5" r="2.2" fill="#f97316" />
        </g>
      );

    case 3:
      // Industrial Cargo Container Pair
      return (
        <g
          key={prop.id}
          transform={`translate(${prop.x.toFixed(1)}, ${prop.y.toFixed(1)}) scale(${sx.toFixed(2)}, ${sy.toFixed(2)}) rotate(10)`}
        >
          <rect x="-24" y="-14" width="48" height="12" rx="1.5" fill="#161d2e" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
          <rect x="-24" y="1" width="48" height="12" rx="1.5" fill="#101522" stroke={accent} strokeOpacity="0.6" strokeWidth="1.2" />
          {[-16, -8, 0, 8, 16].map((rx, idx) => (
            <g key={idx}>
              <line x1={rx} y1="-13" x2={rx} y2="-3" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
              <line x1={rx} y1="2" x2={rx} y2="12" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
            </g>
          ))}
        </g>
      );

    case 4:
      // Underground Neon Billboard / Speed Trap
      return (
        <g
          key={prop.id}
          transform={`translate(${prop.x.toFixed(1)}, ${prop.y.toFixed(1)}) scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`}
        >
          <rect x="-20" y="-10" width="40" height="18" rx="3" fill="#060911" stroke={accent} strokeWidth="1.8" />
          <rect x="-18" y="-8" width="36" height="14" rx="2" fill={accent} opacity="0.16" />
          <text x="0" y="2" textAnchor="middle" fill="#f8fafc" fontSize="7.5" fontWeight="900" letterSpacing="1.6">
            TURBO
          </text>
        </g>
      );

    default:
      // Street Drift Face-Off Pair
      return (
        <g key={prop.id} transform={`translate(${prop.x.toFixed(1)}, ${prop.y.toFixed(1)}) scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`}>
          {renderTopDownSportsCar(-13, -3, -14, '#e11d48', '#f43f5e', 0.68, false)}
          {renderTopDownSportsCar(13, 3, 14, '#0ea5e9', '#38bdf8', 0.68, false)}
        </g>
      );
  }
};

const renderWideFlankLandmark = (item: FlankLandmark) => {
  const accent = CHAPTER_ACCENTS[item.chapterIndex] ?? '#f97316';
  return (
    <g
      key={item.id}
      transform={`translate(${item.x.toFixed(1)}, ${item.y.toFixed(1)}) scale(${item.scale.toFixed(2)})`}
    >
      {item.variant === 0 ? (
        // Underground Midnight Meet Parking Arena
        <g>
          <rect x="-60" y="-30" width="120" height="60" rx="6" fill="#080b13" stroke={accent} strokeOpacity="0.48" strokeWidth="1.5" />
          <rect x="-54" y="-24" width="108" height="48" rx="3" fill="#0d111c" />
          {[-34, 0, 34].map((px, idx) => (
            <g key={idx}>
              <rect x={px - 12} y="-18" width="24" height="36" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1" strokeDasharray="3 2" />
              {renderTopDownSportsCar(
                px,
                0,
                idx === 1 ? 180 : 0,
                CAR_PAINTS[(idx + item.chapterIndex) % CAR_PAINTS.length],
                UNDERGLOW_COLORS[(idx + item.chapterIndex) % UNDERGLOW_COLORS.length],
                0.56,
                false,
              )}
            </g>
          ))}
        </g>
      ) : item.variant === 1 ? (
        // Industrial Tuning Depot with Skylights & Neon Trim
        <g>
          <rect x="-56" y="-26" width="112" height="52" rx="5" fill="#0a0e18" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
          <rect x="-50" y="-20" width="100" height="40" rx="3" fill="#121828" />
          <rect x="-56" y="-26" width="112" height="4.5" rx="2" fill={accent} opacity="0.88" />
          {[-30, 0, 30].map((sx, idx) => (
            <rect key={idx} x={sx - 9} y="-11" width="18" height="22" rx="2" fill="#080c14" stroke={accent} strokeOpacity="0.35" strokeWidth="1" />
          ))}
        </g>
      ) : (
        // Harbor Crane & Fuel Silo Complex
        <g>
          <rect x="-48" y="-24" width="96" height="48" rx="5" fill="#090d16" stroke="rgba(255,255,255,0.14)" strokeWidth="1.3" />
          <circle cx="-20" cy="0" r="15" fill="#141b2c" stroke={accent} strokeOpacity="0.65" strokeWidth="1.6" />
          <circle cx="20" cy="0" r="15" fill="#141b2c" stroke={accent} strokeOpacity="0.65" strokeWidth="1.6" />
          <circle cx="-20" cy="0" r="5" fill={accent} opacity="0.75" />
          <circle cx="20" cy="0" r="5" fill={accent} opacity="0.75" />
          <line x1="-20" y1="0" x2="20" y2="0" stroke="rgba(255,255,255,0.22)" strokeWidth="3" />
        </g>
      )}
    </g>
  );
};

const renderMicroTrackDetail = (item: MicroTrackDetail) => {
  const accent = CHAPTER_ACCENTS[item.chapterIndex] ?? '#f97316';
  return (
    <g
      key={item.id}
      transform={`translate(${item.x.toFixed(1)}, ${item.y.toFixed(1)}) scale(${item.scale.toFixed(2)})`}
    >
      {item.variant === 0 ? (
        <g>
          <circle cx="0" cy="0" r="6" fill={accent} opacity="0.22" />
          <circle cx="0" cy="0" r="2.6" fill={accent} />
        </g>
      ) : item.variant === 1 ? (
        <g>
          <ellipse cx="0" cy="4" rx="5" ry="2" fill="rgba(0,0,0,0.45)" />
          <polygon points="-4,4 4,4 1.5,-5 -1.5,-5" fill="#f97316" />
          <rect x="-2.4" y="-1.5" width="4.8" height="1.8" fill="#f8fafc" />
        </g>
      ) : item.variant === 2 ? (
        <path d="M -6 3 L 0 -3 L 6 3" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
      ) : (
        <g opacity="0.42">
          <line x1="-3" y1="-9" x2="-1" y2="9" stroke="#000000" strokeWidth="2.6" />
          <line x1="2.5" y1="-9" x2="4.5" y2="9" stroke="#000000" strokeWidth="2.6" />
        </g>
      )}
    </g>
  );
};

function rangesOverlap(aMin: number, aMax: number, bMin: number, bMax: number): boolean {
  return aMin <= bMax && aMax >= bMin;
}

export const CareerMapScenery: React.FC<CareerMapSceneryProps> = React.memo(
  ({
    worldWidth,
    mapHeight,
    levelCoords,
    highestUnlockedLevel,
    boundaries,
    gantryYs,
  }) => {
    const [renderWidth, setRenderWidth] = useState<number>(() => {
      if (typeof window === 'undefined') return worldWidth;
      return Math.min(worldWidth, Math.max(520, Math.ceil(window.innerWidth + 120)));
    });

    useEffect(() => {
      const onResize = () => {
        const next = Math.min(
          worldWidth,
          Math.max(520, Math.ceil(window.innerWidth + 120)),
        );
        setRenderWidth((prev) => (Math.abs(prev - next) >= 32 ? next : prev));
      };
      window.addEventListener('resize', onResize, { passive: true });
      return () => window.removeEventListener('resize', onResize);
    }, [worldWidth]);

    const viewMinX = (worldWidth - renderWidth) * 0.5;
    const viewMaxX = viewMinX + renderWidth;

    const bands = useMemo<SceneryBandSpec[]>(() => {
      const result: SceneryBandSpec[] = [];
      let index = 0;
      for (let top = 0; top < mapHeight; top += BAND_HEIGHT) {
        const bottom = Math.min(mapHeight, top + BAND_HEIGHT);
        result.push({ index, top, bottom, height: bottom - top });
        index++;
      }
      return result;
    }, [mapHeight]);

    const bridges = useMemo(
      () => [
        computeMidpointBridge(levelCoords, 9, '#0c121b', '#34d399', '#10b981', 'LİMAN KAVŞAĞI'),
        computeMidpointBridge(levelCoords, 34, '#19100b', '#fb923c', '#f97316', 'OTOYOL VİYADÜK'),
        computeMidpointBridge(levelCoords, 60, '#0a1422', '#7dd3fc', '#38bdf8', 'METRO KÖPRÜSÜ'),
        computeMidpointBridge(levelCoords, 85, '#190910', '#fda4af', '#f43f5e', 'APEX GEÇİDİ'),
      ],
      [levelCoords],
    );

    const bridgeYs = useMemo(() => bridges.map((b) => b.y), [bridges]);

    const sceneryProps = useMemo(
      () =>
        generateSceneryProps(
          levelCoords,
          worldWidth,
          boundaries,
          gantryYs,
          bridgeYs,
        ),
      [levelCoords, worldWidth, boundaries, gantryYs, bridgeYs],
    );

    const cityBlocks = useMemo(
      () => generateCityBlocks(levelCoords, worldWidth, boundaries),
      [levelCoords, worldWidth, boundaries],
    );

    const crossStreets = useMemo(
      () => generateCrossStreets(mapHeight, boundaries),
      [mapHeight, boundaries],
    );

    const ambientGlows = useMemo(
      () => generateAmbientGlows(levelCoords, boundaries),
      [levelCoords, boundaries],
    );

    const microDetails = useMemo(
      () =>
        generateMicroDetails(
          levelCoords,
          worldWidth,
          boundaries,
          gantryYs,
          bridgeYs,
        ),
      [levelCoords, worldWidth, boundaries, gantryYs, bridgeYs],
    );

    const roadsideBeacons = useMemo(
      () => generateRoadsideBeacons(levelCoords, boundaries),
      [levelCoords, boundaries],
    );

    const wideFlankLandmarks = useMemo(
      () =>
        generateWideFlankLandmarks(
          levelCoords,
          worldWidth,
          mapHeight,
          boundaries,
        ),
      [levelCoords, worldWidth, mapHeight, boundaries],
    );

    const summitPt = levelCoords[levelCoords.length - 1];
    const maxUnlockedSeg = Math.max(
      -1,
      Math.min(levelCoords.length - 2, highestUnlockedLevel - 2),
    );

    const bandData = useMemo(() => {
      const xMin = viewMinX - 110;
      const xMax = viewMaxX + 110;

      return bands.map((band) => {
        const { top, bottom } = band;
        const pad = 160;
        const yMin = top - pad;
        const yMax = bottom + pad;

        let segStart = levelCoords.length;
        let segEnd = -1;
        for (let i = 0; i < levelCoords.length - 1; i++) {
          const segTopY = levelCoords[i + 1].y;
          const segBotY = levelCoords[i].y;
          if (rangesOverlap(segTopY, segBotY, yMin, yMax)) {
            if (i < segStart) segStart = i;
            if (i > segEnd) segEnd = i;
          }
        }
        const fullRoadSeg =
          segStart <= segEnd
            ? buildSmoothRoadSegment(levelCoords, segStart, segEnd)
            : '';

        let unlockedRoadSeg = '';
        if (maxUnlockedSeg >= 0 && segStart <= maxUnlockedSeg && segStart <= segEnd) {
          unlockedRoadSeg = buildSmoothRoadSegment(
            levelCoords,
            segStart,
            Math.min(segEnd, maxUnlockedSeg),
          );
        }

        const bandBlocks = cityBlocks.filter(
          (b) =>
            b.y + b.h >= yMin &&
            b.y - b.h <= yMax &&
            b.x + b.w >= xMin &&
            b.x - b.w <= xMax,
        );
        const bandStreets = crossStreets.filter(
          (s) => s.y + 80 >= yMin && s.y - 80 <= yMax,
        );
        const bandGlows = ambientGlows.filter(
          (g) => g.y + g.r >= yMin && g.y - g.r <= yMax,
        );
        const bandProps = sceneryProps.filter(
          (p) => p.y >= yMin && p.y <= yMax && p.x >= xMin && p.x <= xMax,
        );
        const bandMicro = microDetails.filter(
          (f) => f.y >= yMin && f.y <= yMax && f.x >= xMin && f.x <= xMax,
        );
        const bandFlanks = wideFlankLandmarks.filter(
          (l) =>
            l.y >= yMin &&
            l.y <= yMax &&
            l.x + 130 >= xMin &&
            l.x - 130 <= xMax,
        );
        const bandBeacons = roadsideBeacons.filter(
          (b) => b.y >= yMin && b.y <= yMax && b.x >= xMin && b.x <= xMax,
        );
        const bandBridges = bridges.filter(
          (br) => br.y >= yMin && br.y <= yMax,
        );

        const showSummit =
          summitPt &&
          summitPt.y >= yMin - 180 &&
          summitPt.y <= yMax + 180;

        return {
          band,
          fullRoadSeg,
          unlockedRoadSeg,
          bandBlocks,
          bandStreets,
          bandGlows,
          bandProps,
          bandMicro,
          bandFlanks,
          bandBeacons,
          bandBridges,
          showSummit,
        };
      });
    }, [
      bands,
      viewMinX,
      viewMaxX,
      levelCoords,
      maxUnlockedSeg,
      cityBlocks,
      crossStreets,
      ambientGlows,
      sceneryProps,
      microDetails,
      wideFlankLandmarks,
      roadsideBeacons,
      bridges,
      summitPt,
    ]);

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 overflow-hidden"
        style={{ width: `${renderWidth}px`, height: `${mapHeight}px` }}
      >
        {bandData.map(
          ({
            band,
            fullRoadSeg,
            unlockedRoadSeg,
            bandBlocks,
            bandStreets,
            bandGlows,
            bandProps,
            bandMicro,
            bandFlanks,
            bandBeacons,
            bandBridges,
            showSummit,
          }) => (
            <svg
              key={band.index}
              viewBox={`${viewMinX} ${band.top} ${renderWidth} ${band.height}`}
              width={renderWidth}
              height={band.height}
              className="pointer-events-none absolute left-0 block"
              style={{ top: `${band.top}px`, contain: 'strict' }}
            >
              <defs>
                <pattern
                  id={`ug-gps-grid-${band.index}`}
                  width="84"
                  height="84"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 84 0 L 0 0 0 84"
                    fill="none"
                    stroke="rgba(255,255,255,0.035)"
                    strokeWidth="1"
                  />
                  <path
                    d="M 42 0 L 42 84 M 0 42 L 84 42"
                    fill="none"
                    stroke="rgba(255,255,255,0.014)"
                    strokeWidth="0.7"
                  />
                </pattern>
                <radialGradient id={`ug-glow-0-${band.index}`}>
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`ug-glow-1-${band.index}`}>
                  <stop offset="0%" stopColor="#f97316" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`ug-glow-2-${band.index}`}>
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`ug-glow-3-${band.index}`}>
                  <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.26" />
                  <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* 1. Tactical GPS Blueprint Grid */}
              <rect
                x={viewMinX}
                y={band.top}
                width={renderWidth}
                height={band.height}
                fill={`url(#ug-gps-grid-${band.index})`}
              />

              {/* 2. District Atmospheric Neon Glow Pools */}
              {bandGlows.map((g) => (
                <circle
                  key={g.id}
                  cx={g.x}
                  cy={g.y}
                  r={g.r}
                  fill={`url(#ug-glow-${g.chapterIndex}-${band.index})`}
                />
              ))}

              {/* 3. Secondary Cross-Streets Running Underneath Highway */}
              {bandStreets.map((st) => {
                const accent = CHAPTER_ACCENTS[st.chapterIndex] ?? '#f97316';
                return (
                  <g
                    key={st.id}
                    transform={`translate(${worldWidth * 0.5}, ${st.y}) rotate(${st.angle})`}
                    opacity="0.78"
                  >
                    <rect x={-renderWidth * 0.65} y="-14" width={renderWidth * 1.3} height="28" fill="#090d15" />
                    <line
                      x1={-renderWidth * 0.65}
                      y1="-14"
                      x2={renderWidth * 0.65}
                      y2="-14"
                      stroke={accent}
                      strokeOpacity="0.24"
                      strokeWidth="1.2"
                    />
                    <line
                      x1={-renderWidth * 0.65}
                      y1="14"
                      x2={renderWidth * 0.65}
                      y2="14"
                      stroke={accent}
                      strokeOpacity="0.24"
                      strokeWidth="1.2"
                    />
                    <line
                      x1={-renderWidth * 0.65}
                      y1="0"
                      x2={renderWidth * 0.65}
                      y2="0"
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="1.6"
                      strokeDasharray="12 12"
                    />
                  </g>
                );
              })}

              {/* 4. 3D-Layered Architectural City Rooftops */}
              {bandBlocks.map((b) => {
                const accent = CHAPTER_ACCENTS[b.chapterIndex] ?? '#f97316';
                const left = b.x - b.w * 0.5;
                const topY = b.y - b.h * 0.5;
                return (
                  <g key={b.id} opacity="0.88">
                    <rect x={left + 4} y={topY + 5} width={b.w} height={b.h} rx="4" fill="rgba(0,0,0,0.55)" />
                    <rect
                      x={left}
                      y={topY}
                      width={b.w}
                      height={b.h}
                      rx="4"
                      fill="#0b101b"
                      stroke="rgba(255,255,255,0.11)"
                      strokeWidth="1.2"
                    />
                    <rect
                      x={left + 5}
                      y={topY + 5}
                      width={b.w - 10}
                      height={b.h - 10}
                      rx="2"
                      fill="#0e1422"
                      stroke="rgba(255,255,255,0.05)"
                      strokeWidth="1"
                    />
                    <rect x={left} y={topY} width={b.w} height="3" rx="1.5" fill={accent} opacity="0.65" />
                    {b.kind === 'helipad' ? (
                      <g>
                        <circle cx={b.x} cy={b.y} r="13" fill="none" stroke={accent} strokeOpacity="0.6" strokeWidth="1.4" />
                        <text x={b.x} y={b.y + 4} textAnchor="middle" fill={accent} opacity="0.75" fontSize="11" fontWeight="900">
                          H
                        </text>
                      </g>
                    ) : b.kind === 'hvac' ? (
                      <g opacity="0.55">
                        <rect x={b.x - 18} y={b.y - 8} width="12" height="16" rx="1.5" fill="#182135" stroke="rgba(255,255,255,0.16)" strokeWidth="0.9" />
                        <rect x={b.x + 6} y={b.y - 8} width="12" height="16" rx="1.5" fill="#182135" stroke="rgba(255,255,255,0.16)" strokeWidth="0.9" />
                      </g>
                    ) : (
                      <g opacity="0.45">
                        <rect x={b.x - 22} y={b.y - 10} width="44" height="7" rx="1" fill="#1e293b" />
                        <rect x={b.x - 22} y={b.y + 3} width="44" height="7" rx="1" fill="#1e293b" />
                      </g>
                    )}
                  </g>
                );
              })}

              {/* 5. Underground Meet Lots, Tuning Depots & Harbor Complexes */}
              {bandFlanks.map(renderWideFlankLandmark)}

              {/* 6. Midnight Wet-Asphalt Highway with Dual Neon Guardrails */}
              {fullRoadSeg && (
                <g>
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="rgba(0,0,0,0.82)"
                    strokeWidth="92"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="rgba(249,115,22,0.32)"
                    strokeWidth="78"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="rgba(255,255,255,0.28)"
                    strokeWidth="72"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="#0d111b"
                    strokeWidth="66"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="#070a10"
                    strokeWidth="44"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="2.4"
                    strokeDasharray="16 14"
                    strokeLinecap="butt"
                  />
                </g>
              )}

              {/* 7. Unlocked Underground GPS Route */}
              {unlockedRoadSeg && (
                <g>
                  <path
                    d={unlockedRoadSeg}
                    fill="none"
                    stroke="rgba(225, 29, 72, 0.34)"
                    strokeWidth="20"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={unlockedRoadSeg}
                    fill="none"
                    stroke="#f97316"
                    strokeWidth="4"
                    strokeDasharray="14 10"
                    strokeLinecap="round"
                    opacity="0.95"
                  />
                </g>
              )}

              {/* 8. Neon Street Beacons */}
              {bandBeacons.map((b) => (
                <g key={b.id}>
                  <circle cx={b.x} cy={b.y} r="9" fill={b.color} opacity="0.22" />
                  <circle cx={b.x} cy={b.y} r="2.8" fill={b.color} stroke="#05070c" strokeWidth="0.9" />
                </g>
              ))}

              {/* 9. Micro Street Details */}
              {bandMicro.map(renderMicroTrackDetail)}

              {/* 10. High-Detail Street Cars, Garages, NOS Stations & Neon Signs */}
              {bandProps.map(renderUndergroundProp)}

              {/* 11. Steel Truss Highway Overpasses */}
              {bandBridges.map((br, idx) => (
                <g
                  key={`br_${band.index}_${idx}`}
                  transform={`translate(${br.x.toFixed(1)}, ${br.y.toFixed(1)}) rotate(${br.angleDeg.toFixed(1)})`}
                >
                  <rect x="-58" y="-18" width="120" height="44" rx="4" fill="rgba(0,0,0,0.65)" />
                  <rect x="-60" y="-21" width="120" height="42" rx="3" fill={br.deck} stroke={br.rail} strokeWidth="1.6" />
                  <line x1="-56" y1="-15" x2="56" y2="-15" stroke={br.glow} strokeWidth="2.4" />
                  <line x1="-56" y1="15" x2="56" y2="15" stroke={br.glow} strokeWidth="2.4" />
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="7.4"
                    fontWeight="900"
                    letterSpacing="1.5"
                  >
                    {br.label}
                  </text>
                </g>
              ))}

              {/* 12. Summit Underground Apex Arena at Level 100 */}
              {showSummit && summitPt && (
                <g transform={`translate(${summitPt.x.toFixed(1)}, ${(summitPt.y - 46).toFixed(1)})`}>
                  <ellipse cx="0" cy="18" rx="104" ry="30" fill="rgba(244,63,94,0.24)" />
                  <rect x="-72" y="-14" width="144" height="28" rx="4" fill="#090c14" stroke="#f43f5e" strokeWidth="2" />
                  <line x1="-70" y1="-14" x2="70" y2="-14" stroke="#f97316" strokeWidth="3.2" />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="#fef08a"
                    fontSize="9.5"
                    fontWeight="900"
                    letterSpacing="2.2"
                  >
                    UNDERGROUND FİNALİ
                  </text>
                </g>
              )}
            </svg>
          ),
        )}
      </div>
    );
  },
);

CareerMapScenery.displayName = 'CareerMapScenery';
