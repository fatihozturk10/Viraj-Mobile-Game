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
  chapterIndex: number;
}

interface FlankLandmark {
  id: string;
  x: number;
  y: number;
  scale: number;
  chapterIndex: number;
  variant: number;
  flip: boolean;
}

interface TerrainPatch {
  id: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
  chapterIndex: number;
  variant: number;
}

interface CrossChannel {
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
  chapterIndex: number;
}

interface SceneryBandSpec {
  index: number;
  top: number;
  bottom: number;
  height: number;
}

const BAND_HEIGHT = 1200;

// 0: Alpine (Yeşil Vadi), 1: Desert (Kızıl Çöl), 2: Arctic (Buzul Kutuplar), 3: Volcanic (Volkanik Zirve)
const CHAPTER_ACCENTS = ['#34d399', '#f59e0b', '#38bdf8', '#fb7185'] as const;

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
  const rxUp = sampleRoadXAtY(coords, y - 32);
  const rxDn = sampleRoadXAtY(coords, y + 32);
  if (
    Math.abs(x - rx0) < minRoadDist ||
    Math.abs(x - rxUp) < minRoadDist * 0.92 ||
    Math.abs(x - rxDn) < minRoadDist * 0.92
  ) {
    return false;
  }

  if (checkGantries && Math.abs(x - worldCenterX) < 215) {
    for (let i = 0; i < gantryYs.length; i++) {
      if (Math.abs(y - gantryYs[i]) < 62) {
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
  chapterIndex: number,
): BridgePlacement {
  const pA = coords[idxA];
  const pB = coords[Math.min(coords.length - 1, idxA + 1)];
  const x = (pA.x + pB.x) * 0.5;
  const y = (pA.y + pB.y) * 0.5;
  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const angleDeg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return { x, y, angleDeg, deck, rail, glow, label, chapterIndex };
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
    if (bridgeYs.some((by) => Math.abs(pt.y - by) < 66)) continue;

    const leftNearY = pt.y + (((levelId * 19) % 44) - 22);
    const leftNearX = sampleRoadXAtY(coords, leftNearY) - (96 + ((levelId * 37) % 62));
    if (
      leftNearX > 46 &&
      isSafeFromRoadAndGantries(coords, leftNearX, leftNearY, 86, centerX, gantryYs, true)
    ) {
      props.push({
        id: `p_ln_${levelId}`,
        x: leftNearX,
        y: leftNearY,
        scale: 0.9 + ((levelId * 13) % 24) / 100,
        chapterIndex: getChapterIndexAtY(leftNearY, boundaries),
        variant: (levelId * 5) % 6,
        flip: levelId % 2 === 0,
      });
    }

    const rightNearY = pt.y + (((levelId * 29) % 44) - 22);
    const rightNearX = sampleRoadXAtY(coords, rightNearY) + (96 + ((levelId * 53) % 62));
    if (
      rightNearX < worldWidth - 46 &&
      isSafeFromRoadAndGantries(coords, rightNearX, rightNearY, 86, centerX, gantryYs, true)
    ) {
      props.push({
        id: `p_rn_${levelId}`,
        x: rightNearX,
        y: rightNearY,
        scale: 0.9 + ((levelId * 23) % 24) / 100,
        chapterIndex: getChapterIndexAtY(rightNearY, boundaries),
        variant: (levelId * 7 + 2) % 6,
        flip: levelId % 2 === 1,
      });
    }

    if (levelId % 2 === 0) {
      const leftMidY = pt.y + (levelId % 4 === 0 ? -36 : 36);
      const leftMidX = sampleRoadXAtY(coords, leftMidY) - (188 + ((levelId * 41) % 98));
      if (
        leftMidX > 56 &&
        isSafeFromRoadAndGantries(coords, leftMidX, leftMidY, 98, centerX, gantryYs, false)
      ) {
        props.push({
          id: `p_lm_${levelId}`,
          x: leftMidX,
          y: leftMidY,
          scale: 0.96 + ((levelId * 11) % 22) / 100,
          chapterIndex: getChapterIndexAtY(leftMidY, boundaries),
          variant: (levelId + 3) % 6,
          flip: true,
        });
      }
    } else {
      const rightMidY = pt.y + (levelId % 3 === 0 ? -36 : 36);
      const rightMidX = sampleRoadXAtY(coords, rightMidY) + (188 + ((levelId * 47) % 98));
      if (
        rightMidX < worldWidth - 56 &&
        isSafeFromRoadAndGantries(coords, rightMidX, rightMidY, 98, centerX, gantryYs, false)
      ) {
        props.push({
          id: `p_rm_${levelId}`,
          x: rightMidX,
          y: rightMidY,
          scale: 0.96 + ((levelId * 17) % 22) / 100,
          chapterIndex: getChapterIndexAtY(rightMidY, boundaries),
          variant: (levelId + 1) % 6,
          flip: false,
        });
      }
    }
  }

  return props;
}

function generateTerrainPatches(
  coords: RoadPoint[],
  worldWidth: number,
  boundaries: BiomeBoundaries,
): TerrainPatch[] {
  const patches: TerrainPatch[] = [];
  for (let i = 0; i < coords.length; i += 2) {
    const pt = coords[i];
    const ch = getChapterIndexAtY(pt.y, boundaries);
    const side = i % 4 === 0 ? -1 : 1;
    const x = Math.max(
      100,
      Math.min(worldWidth - 100, pt.x + side * (160 + ((i * 59) % 210))),
    );
    patches.push({
      id: `tp_${i}`,
      x,
      y: pt.y + (((i * 23) % 58) - 29),
      rx: 76 + ((i * 19) % 58),
      ry: 44 + ((i * 13) % 34),
      rot: ((i * 29) % 50) - 25,
      chapterIndex: ch,
      variant: i % 3,
    });
  }
  return patches;
}

function generateCrossChannels(
  bridges: BridgePlacement[],
  mapHeight: number,
  boundaries: BiomeBoundaries,
): CrossChannel[] {
  const channels: CrossChannel[] = [];
  // Align primary dramatic waterways / canyons / lava rivers directly under the 4 bridges
  bridges.forEach((br, idx) => {
    channels.push({
      id: `ch_br_${idx}`,
      y: br.y,
      angle: idx % 2 === 0 ? -7 : 7,
      chapterIndex: br.chapterIndex,
    });
  });

  // Add subtle secondary natural contour channels spaced away from bridges
  let idx = 0;
  for (let y = 460; y < mapHeight - 360; y += 720) {
    if (bridges.some((br) => Math.abs(br.y - y) < 260)) continue;
    channels.push({
      id: `ch_sec_${idx}`,
      y,
      angle: idx % 2 === 0 ? 5.5 : -5.5,
      chapterIndex: getChapterIndexAtY(y, boundaries),
    });
    idx++;
  }
  return channels;
}

function generateAmbientGlows(
  coords: RoadPoint[],
  boundaries: BiomeBoundaries,
): AmbientGlow[] {
  const glows: AmbientGlow[] = [];
  for (let i = 2; i < coords.length; i += 6) {
    const pt = coords[i];
    glows.push({
      id: `ag_${i}`,
      x: pt.x + (i % 2 === 0 ? -125 : 125),
      y: pt.y,
      r: 205 + (i % 3) * 42,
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
    if (bridgeYs.some((by) => Math.abs(pt.y - by) < 54)) continue;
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
      x: pt.x + side * 43,
      y: pt.y,
      color,
      chapterIndex: ch,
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
  const step = 420;
  let idx = 0;
  for (let y = 240; y < mapHeight - 220; y += step) {
    const rx = sampleRoadXAtY(coords, y);
    const ch = getChapterIndexAtY(y, boundaries);
    const leftX = rx - (305 + ((idx * 43) % 110));
    const rightX = rx + (305 + ((idx * 61) % 110));
    if (leftX > 85) {
      items.push({
        id: `fl_l_${idx}`,
        x: leftX,
        y,
        scale: 0.94 + (idx % 3) * 0.09,
        chapterIndex: ch,
        variant: idx % 3,
        flip: idx % 2 === 0,
      });
    }
    if (rightX < worldWidth - 85) {
      items.push({
        id: `fl_r_${idx}`,
        x: rightX,
        y: y + 168,
        scale: 0.94 + ((idx + 1) % 3) * 0.09,
        chapterIndex: getChapterIndexAtY(y + 168, boundaries),
        variant: (idx + 1) % 3,
        flip: idx % 2 === 1,
      });
    }
    idx++;
  }
  return items;
}

/* ============================================================================
 * 1. TOPOGRAPHIC TERRAIN PATCHES (Per-Biome Elevation & Surface Strata)
 * ============================================================================ */

const renderTerrainPatch = (patch: TerrainPatch) => {
  const { x, y, rx, ry, rot, chapterIndex, variant } = patch;
  const tf = `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rot})`;

  if (chapterIndex === 0) {
    // ALPINE: Layered emerald forest hills & sunlit meadow contours
    return (
      <g key={patch.id} transform={tf}>
        <ellipse
          cx="0"
          cy="0"
          rx={rx}
          ry={ry}
          fill={variant === 0 ? '#123828' : '#0f2f22'}
          opacity="0.72"
        />
        <ellipse
          cx="-6"
          cy="-4"
          rx={rx * 0.72}
          ry={ry * 0.7}
          fill={variant === 1 ? '#1a4d36' : '#164430'}
          stroke="#34d399"
          strokeOpacity="0.16"
          strokeWidth="1.2"
        />
        <ellipse
          cx="-10"
          cy="-7"
          rx={rx * 0.4}
          ry={ry * 0.38}
          fill="#226143"
          opacity="0.65"
        />
      </g>
    );
  }

  if (chapterIndex === 1) {
    // DESERT: Sculpted red sandstone terraces & sweeping golden dunes
    return (
      <g key={patch.id} transform={tf}>
        <ellipse
          cx="0"
          cy="0"
          rx={rx}
          ry={ry}
          fill={variant === 0 ? '#5b2814' : '#4a2011'}
          opacity="0.68"
        />
        <path
          d={`M ${(-rx * 0.85).toFixed(1)} 4 Q 0 ${(-ry * 0.72).toFixed(1)} ${(rx * 0.85).toFixed(1)} 2`}
          fill="none"
          stroke="#fbbf24"
          strokeOpacity="0.24"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <ellipse
          cx="4"
          cy="-3"
          rx={rx * 0.56}
          ry={ry * 0.54}
          fill="#7c361a"
          stroke="#fdba74"
          strokeOpacity="0.18"
          strokeWidth="1.1"
        />
      </g>
    );
  }

  if (chapterIndex === 2) {
    // ARCTIC: Glacial snowdrifts, frost shelves & translucent ice basins
    return (
      <g key={patch.id} transform={tf}>
        <ellipse
          cx="0"
          cy="0"
          rx={rx}
          ry={ry}
          fill={variant === 0 ? '#153452' : '#102942'}
          opacity="0.74"
        />
        <ellipse
          cx="-5"
          cy="-4"
          rx={rx * 0.68}
          ry={ry * 0.65}
          fill="#1f4c73"
          stroke="#bae6fd"
          strokeOpacity="0.22"
          strokeWidth="1.2"
        />
        <path
          d={`M ${(-rx * 0.42).toFixed(1)} -2 L -4 6 L ${(rx * 0.35).toFixed(1)} -5`}
          fill="none"
          stroke="#e0f2fe"
          strokeOpacity="0.28"
          strokeWidth="1.1"
        />
      </g>
    );
  }

  // VOLCANIC: Charred basalt plates with glowing subterranean magma cracks
  return (
    <g key={patch.id} transform={tf}>
      <ellipse cx="0" cy="0" rx={rx} ry={ry} fill="#1b0b0f" opacity="0.82" />
      <ellipse
        cx="0"
        cy="0"
        rx={rx * 0.74}
        ry={ry * 0.7}
        fill="#271015"
        stroke="#f43f5e"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />
      <path
        d={`M ${(-rx * 0.48).toFixed(1)} 4 L -8 -6 L 12 2 L ${(rx * 0.44).toFixed(1)} -8`}
        fill="none"
        stroke="#fb923c"
        strokeOpacity="0.45"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
};

/* ============================================================================
 * 2. CROSS CHANNELS (Alpine River / Desert Canyon / Arctic Fjord / Lava River)
 * ============================================================================ */

const renderCrossChannel = (
  st: CrossChannel,
  worldWidth: number,
  renderWidth: number,
) => {
  const halfW = renderWidth * 0.68;
  const fullW = renderWidth * 1.36;
  const tf = `translate(${worldWidth * 0.5}, ${st.y}) rotate(${st.angle})`;

  if (st.chapterIndex === 0) {
    // Shimmering Turquoise Alpine Mountain River
    return (
      <g key={st.id} transform={tf} opacity="0.92">
        <rect x={-halfW} y="-22" width={fullW} height="44" fill="#0d2a23" opacity="0.65" />
        <rect x={-halfW} y="-15" width={fullW} height="30" fill="#0e5b68" />
        <rect x={-halfW} y="-9" width={fullW} height="18" fill="#148696" opacity="0.85" />
        <line
          x1={-halfW}
          y1="-4"
          x2={halfW}
          y2="-4"
          stroke="#99f6e4"
          strokeOpacity="0.48"
          strokeWidth="2.2"
          strokeDasharray="24 22"
          strokeLinecap="round"
        />
        <line
          x1={-halfW}
          y1="5"
          x2={halfW}
          y2="5"
          stroke="#ccfbf1"
          strokeOpacity="0.34"
          strokeWidth="1.6"
          strokeDasharray="16 28"
          strokeLinecap="round"
        />
      </g>
    );
  }

  if (st.chapterIndex === 1) {
    // Deep Red-Rock Desert Canyon Gorge
    return (
      <g key={st.id} transform={tf} opacity="0.92">
        <rect x={-halfW} y="-23" width={fullW} height="46" fill="#7c2d12" opacity="0.6" />
        <rect x={-halfW} y="-16" width={fullW} height="32" fill="#3a140a" />
        <rect x={-halfW} y="-9" width={fullW} height="18" fill="#1f0a05" />
        <line x1={-halfW} y1="-16" x2={halfW} y2="-16" stroke="#fb923c" strokeOpacity="0.55" strokeWidth="1.8" />
        <line x1={-halfW} y1="16" x2={halfW} y2="16" stroke="#fdba74" strokeOpacity="0.35" strokeWidth="1.5" />
        <line
          x1={-halfW}
          y1="0"
          x2={halfW}
          y2="0"
          stroke="#9a3412"
          strokeOpacity="0.55"
          strokeWidth="2"
          strokeDasharray="30 18"
        />
      </g>
    );
  }

  if (st.chapterIndex === 2) {
    // Frozen Glacial Fjord with Floating Ice Slabs
    return (
      <g key={st.id} transform={tf} opacity="0.94">
        <rect x={-halfW} y="-22" width={fullW} height="44" fill="#bae6fd" opacity="0.22" />
        <rect x={-halfW} y="-16" width={fullW} height="32" fill="#0b3b5c" />
        <rect x={-halfW} y="-10" width={fullW} height="20" fill="#145a82" opacity="0.85" />
        {[-320, -200, -110, 120, 220, 340].map((ix, k) => (
          <polygon
            key={k}
            points={`${ix - 18},-5 ${ix + 10},-9 ${ix + 22},3 ${ix - 8},7`}
            fill="#e0f2fe"
            opacity="0.72"
          />
        ))}
        <line x1={-halfW} y1="-16" x2={halfW} y2="-16" stroke="#e0f2fe" strokeOpacity="0.55" strokeWidth="1.8" />
        <line x1={-halfW} y1="16" x2={halfW} y2="16" stroke="#7dd3fc" strokeOpacity="0.45" strokeWidth="1.6" />
      </g>
    );
  }

  // Glowing Molten Magma River (Volcanic Summit)
  return (
    <g key={st.id} transform={tf} opacity="0.96">
      <rect x={-halfW} y="-24" width={fullW} height="48" fill="#7f1d1d" opacity="0.42" />
      <rect x={-halfW} y="-15" width={fullW} height="30" fill="#991b1b" />
      <rect x={-halfW} y="-9" width={fullW} height="18" fill="#ea580c" />
      <rect x={-halfW} y="-3.5" width={fullW} height="7" fill="#fde047" opacity="0.85" />
      <line
        x1={-halfW}
        y1="0"
        x2={halfW}
        y2="0"
        stroke="#fef9c3"
        strokeOpacity="0.85"
        strokeWidth="2.2"
        strokeDasharray="28 16"
        strokeLinecap="round"
      />
    </g>
  );
};

/* ============================================================================
 * 3. NEAR & MID ROADSIDE SCENERY PROPS (24 Unique Biome-Native Illustrations)
 * ============================================================================ */

const renderBiomeProp = (prop: SceneryProp) => {
  const sx = prop.flip ? -prop.scale : prop.scale;
  const sy = prop.scale;
  const tf = `translate(${prop.x.toFixed(1)}, ${prop.y.toFixed(1)}) scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`;

  /* -------- CHAPTER 0: YEŞİL VADİ (ALPINE) -------- */
  if (prop.chapterIndex === 0) {
    switch (prop.variant) {
      case 0:
        // Lush Multi-Tree Pine Grove
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="2" cy="8" rx="26" ry="16" fill="rgba(0,0,0,0.34)" />
            {/* Back pine */}
            <circle cx="-11" cy="-6" r="12" fill="#0d4a34" />
            <circle cx="-11" cy="-7" r="7.5" fill="#15734d" />
            <circle cx="-12" cy="-8" r="3.5" fill="#34d399" opacity="0.65" />
            {/* Right pine */}
            <circle cx="12" cy="-2" r="11" fill="#0b3f2c" />
            <circle cx="12" cy="-3" r="6.8" fill="#136544" />
            <circle cx="11" cy="-4" r="3" fill="#6ee7b7" opacity="0.55" />
            {/* Foreground hero spruce */}
            <circle cx="0" cy="5" r="14" fill="#10593d" />
            <circle cx="-1" cy="4" r="9.5" fill="#1a8559" />
            <circle cx="-2" cy="3" r="4.5" fill="#34d399" opacity="0.82" />
          </g>
        );

      case 1:
        // Alpine Timber Chalet with Glowing Warm Roof & Chimney
        return (
          <g key={prop.id} transform={tf}>
            <rect x="-22" y="-14" width="46" height="32" rx="4" fill="rgba(0,0,0,0.42)" transform="translate(3,4)" />
            <rect x="-22" y="-15" width="44" height="30" rx="3" fill="#5c3823" stroke="#925b38" strokeWidth="1.2" />
            {/* Pitched A-frame timber roof */}
            <polygon points="-24,-15 24,-15 24,0 -24,0" fill="#8b4d2b" />
            <polygon points="-24,0 24,0 24,15 -24,15" fill="#6b381e" />
            <line x1="-24" y1="0" x2="24" y2="0" stroke="#e2b48d" strokeWidth="2.2" />
            {/* Warm cabin skylight & stone chimney */}
            <rect x="8" y="-10" width="7" height="7" rx="1" fill="#475569" stroke="#cbd5e1" strokeWidth="0.9" />
            <rect x="-15" y="4" width="11" height="6" rx="1" fill="#fde68a" opacity="0.9" />
            <circle cx="12" cy="-14" r="4" fill="#e2e8f0" opacity="0.22" />
          </g>
        );

      case 2:
        // Mountain Wind Turbine
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="4" cy="6" rx="18" ry="10" fill="rgba(0,0,0,0.28)" />
            <circle cx="0" cy="0" r="6" fill="#0f2922" stroke="#34d399" strokeWidth="1.4" />
            <g stroke="#f8fafc" strokeWidth="3.2" strokeLinecap="round">
              <line x1="0" y1="0" x2="0" y2="-24" />
              <line x1="0" y1="0" x2="21" y2="12" />
              <line x1="0" y1="0" x2="-21" y2="12" />
            </g>
            <circle cx="0" cy="0" r="3.4" fill="#34d399" stroke="#ffffff" strokeWidth="1.2" />
          </g>
        );

      case 3:
        // Crystal Alpine Pond with Shoreline Stones
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="0" cy="0" rx="28" ry="18" fill="#0c4a55" stroke="#1f6f6d" strokeWidth="2" />
            <ellipse cx="-2" cy="-1" rx="21" ry="12.5" fill="#14919b" opacity="0.88" />
            <path d="M -12 -3 Q -2 -7 9 -2" fill="none" stroke="#99f6e4" strokeWidth="1.8" strokeLinecap="round" opacity="0.72" />
            <circle cx="-21" cy="8" r="5" fill="#64748b" />
            <circle cx="20" cy="-7" r="4.5" fill="#94a3b8" />
          </g>
        );

      case 4:
        // Mossy Alpine Granite Boulders & Wildflowers
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="2" cy="5" rx="22" ry="14" fill="rgba(0,0,0,0.34)" />
            <polygon points="-18,6 -10,-12 8,-10 18,4 6,13 -12,12" fill="#475569" stroke="#94a3b8" strokeWidth="1" />
            <polygon points="-10,-12 8,-10 3,0 -11,1" fill="#64748b" />
            <circle cx="-12" cy="8" r="3.5" fill="#10b981" />
            <circle cx="14" cy="-6" r="2.2" fill="#fde047" />
            <circle cx="19" cy="-1" r="1.9" fill="#f9a8d4" />
          </g>
        );

      default:
        // Scenic Alpine Lookout Deck
        return (
          <g key={prop.id} transform={tf}>
            <circle cx="2" cy="4" r="19" fill="rgba(0,0,0,0.38)" />
            <circle cx="0" cy="0" r="18" fill="#7c4a2a" stroke="#d9a06c" strokeWidth="1.6" />
            <circle cx="0" cy="0" r="12" fill="#5e361d" stroke="#f59e0b" strokeOpacity="0.45" strokeWidth="1" />
            <line x1="-15" y1="0" x2="15" y2="0" stroke="#9c613b" strokeWidth="1.2" />
            <line x1="0" y1="-15" x2="0" y2="15" stroke="#9c613b" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="4" fill="#34d399" />
          </g>
        );
    }
  }

  /* -------- CHAPTER 1: KIZIL ÇÖL (RED DESERT CANYON) -------- */
  if (prop.chapterIndex === 1) {
    switch (prop.variant) {
      case 0:
        // Terraced Red Sandstone Mesa Butte
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="4" cy="7" rx="27" ry="18" fill="rgba(20,5,0,0.45)" />
            <polygon points="-24,6 -16,-14 14,-15 24,3 14,15 -15,14" fill="#8f3618" stroke="#c2592c" strokeWidth="1.2" />
            <polygon points="-15,3 -9,-9 9,-9 15,1 8,9 -9,8" fill="#b84a22" />
            <polygon points="-8,0 -5,-5 5,-5 8,0 4,4 -5,4" fill="#ea7b42" opacity="0.9" />
          </g>
        );

      case 1:
        // Saguaro Cacti & Desert Agave Cluster
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="2" cy="6" rx="20" ry="12" fill="rgba(20,5,0,0.35)" />
            {/* Agave rosette */}
            <g transform="translate(-12, 4)">
              <polygon points="0,-9 3,-2 9,0 3,2 0,9 -3,2 -9,0 -3,-2" fill="#2f7d4d" />
              <circle cx="0" cy="0" r="3" fill="#6ee7b7" opacity="0.65" />
            </g>
            {/* Tall Saguaro top-down */}
            <g transform="translate(8, -2)">
              <rect x="-11" y="-3" width="22" height="6" rx="3" fill="#1f633a" />
              <circle cx="0" cy="0" r="6.5" fill="#2e8b52" stroke="#86efac" strokeOpacity="0.45" strokeWidth="1" />
              <circle cx="-10" cy="0" r="3.4" fill="#2e8b52" />
              <circle cx="10" cy="0" r="3.4" fill="#2e8b52" />
            </g>
          </g>
        );

      case 2:
        // Desert Oasis Pool with Lush Date Palms
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="0" cy="0" rx="27" ry="17" fill="#c27a3e" opacity="0.55" />
            <ellipse cx="0" cy="0" rx="21" ry="12.5" fill="#0e7490" />
            <ellipse cx="-2" cy="-1" rx="15" ry="8.5" fill="#22d3ee" opacity="0.72" />
            {/* Two palm canopies */}
            {[-17, 16].map((px, k) => (
              <g key={k} transform={`translate(${px}, ${k === 0 ? -9 : 7})`}>
                <polygon points="0,-10 2.5,-2.5 10,0 2.5,2.5 0,10 -2.5,2.5 -10,0 -2.5,-2.5" fill="#15803d" />
                <polygon points="-7,-7 -1,-2 7,-7 2,0 7,7 0,2 -7,7 -2,0" fill="#22c55e" opacity="0.85" />
                <circle cx="0" cy="0" r="2.2" fill="#92400e" />
              </g>
            ))}
          </g>
        );

      case 3:
        // Desert Route Pit-Stop Canopy
        return (
          <g key={prop.id} transform={tf}>
            <rect x="-25" y="-14" width="52" height="30" rx="4" fill="rgba(18,6,0,0.52)" transform="translate(3,4)" />
            <rect x="-25" y="-14" width="50" height="28" rx="3" fill="#451a03" stroke="#f59e0b" strokeWidth="1.5" />
            <rect x="-21" y="-10" width="42" height="20" rx="2" fill="#78350f" />
            <line x1="-21" y1="0" x2="21" y2="0" stroke="#fde047" strokeWidth="1.6" strokeDasharray="5 3" />
            <circle cx="-12" cy="-5" r="2.3" fill="#fbbf24" />
            <circle cx="12" cy="-5" r="2.3" fill="#fbbf24" />
            <circle cx="-12" cy="5" r="2.3" fill="#fb923c" />
            <circle cx="12" cy="5" r="2.3" fill="#fb923c" />
          </g>
        );

      case 4:
        // Solar Panel Array Station
        return (
          <g key={prop.id} transform={tf}>
            <rect x="-23" y="-13" width="46" height="26" rx="3" fill="rgba(0,0,0,0.4)" transform="translate(2,3)" />
            <rect x="-23" y="-13" width="21" height="26" rx="2" fill="#1e3a5f" stroke="#93c5fd" strokeWidth="1.2" />
            <rect x="2" y="-13" width="21" height="26" rx="2" fill="#1e3a5f" stroke="#93c5fd" strokeWidth="1.2" />
            <line x1="-23" y1="0" x2="-2" y2="0" stroke="#60a5fa" strokeOpacity="0.55" strokeWidth="1" />
            <line x1="2" y1="0" x2="23" y2="0" stroke="#60a5fa" strokeOpacity="0.55" strokeWidth="1" />
            <line x1="-12.5" y1="-13" x2="-12.5" y2="13" stroke="#60a5fa" strokeOpacity="0.55" strokeWidth="1" />
            <line x1="12.5" y1="-13" x2="12.5" y2="13" stroke="#60a5fa" strokeOpacity="0.55" strokeWidth="1" />
          </g>
        );

      default:
        // Natural Sandstone Arch & Red Boulders
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="2" cy="7" rx="24" ry="13" fill="rgba(25,7,0,0.44)" />
            <path
              d="M -22 6 Q -18 -14 0 -14 Q 18 -14 22 6 L 13 9 Q 10 -4 0 -4 Q -10 -4 -13 9 Z"
              fill="#b45309"
              stroke="#fdba74"
              strokeOpacity="0.45"
              strokeWidth="1.1"
            />
            <circle cx="-16" cy="9" r="5" fill="#9a3412" />
            <circle cx="17" cy="9" r="4.5" fill="#9a3412" />
          </g>
        );
    }
  }

  /* -------- CHAPTER 2: BUZUL KUTUPLAR (ARCTIC GLACIERS) -------- */
  if (prop.chapterIndex === 2) {
    switch (prop.variant) {
      case 0:
        // Snow-Dusted Arctic Pine Cluster
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="2" cy="7" rx="25" ry="15" fill="rgba(4,15,32,0.42)" />
            <circle cx="-11" cy="-5" r="11" fill="#164e63" />
            <circle cx="-12" cy="-6" r="7" fill="#bae6fd" opacity="0.82" />
            <circle cx="12" cy="-2" r="10.5" fill="#155e75" />
            <circle cx="11" cy="-3" r="6.4" fill="#e0f2fe" opacity="0.85" />
            <circle cx="0" cy="5" r="13.5" fill="#1e607c" />
            <circle cx="-1" cy="4" r="9" fill="#f0f9ff" opacity="0.92" />
            <circle cx="-2" cy="3" r="3.8" fill="#38bdf8" opacity="0.35" />
          </g>
        );

      case 1:
        // Faceted Glacial Ice Spire / Iceberg
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="3" cy="7" rx="24" ry="14" fill="rgba(5,18,38,0.45)" />
            <polygon points="-22,6 -10,-16 8,-14 22,5 6,14 -14,12" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.2" />
            <polygon points="-10,-16 8,-14 2,2 -14,4" fill="#e0f2fe" opacity="0.9" />
            <polygon points="8,-14 22,5 6,14 2,2" fill="#0284c7" opacity="0.82" />
          </g>
        );

      case 2:
        // Polar Geodesic Research Dome & Radar Mast
        return (
          <g key={prop.id} transform={tf}>
            <circle cx="3" cy="5" r="20" fill="rgba(4,14,30,0.48)" />
            <circle cx="0" cy="0" r="19" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="1.6" />
            <circle cx="-3" cy="-3" r="11" fill="#f8fafc" />
            <path d="M -18 0 L 18 0 M 0 -18 L 0 18 M -13 -13 L 13 13 M -13 13 L 13 -13" stroke="#94a3b8" strokeOpacity="0.45" strokeWidth="0.9" />
            <circle cx="0" cy="0" r="4.5" fill="#fb923c" />
            <circle cx="0" cy="0" r="2" fill="#fef08a" />
          </g>
        );

      case 3:
        // Frozen Glacial Melt Pool with Cracked Ice
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="0" cy="0" rx="28" ry="17" fill="#0c4a6e" stroke="#bae6fd" strokeWidth="2" />
            <ellipse cx="-2" cy="-1" rx="20" ry="11.5" fill="#38bdf8" opacity="0.55" />
            <path d="M -15 -4 L -3 2 L 12 -6 M -3 2 L 5 10" fill="none" stroke="#f0f9ff" strokeWidth="1.4" opacity="0.85" />
          </g>
        );

      case 4:
        // Snow-Capped Nordic Timber Lodge
        return (
          <g key={prop.id} transform={tf}>
            <rect x="-22" y="-14" width="46" height="30" rx="4" fill="rgba(4,12,28,0.5)" transform="translate(3,4)" />
            <rect x="-22" y="-14" width="44" height="28" rx="3" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="1.4" />
            <polygon points="-22,-14 22,-14 22,0 -22,0" fill="#f8fafc" />
            <polygon points="-22,0 22,0 22,14 -22,14" fill="#cbd5e1" />
            <line x1="-22" y1="0" x2="22" y2="0" stroke="#7dd3fc" strokeWidth="1.8" />
            <rect x="-14" y="4" width="10" height="6" rx="1" fill="#f59e0b" />
            <rect x="6" y="4" width="10" height="6" rx="1" fill="#fde047" />
          </g>
        );

      default:
        // Wind-Sculpted Snowdrift & Frost Crystals
        return (
          <g key={prop.id} transform={tf}>
            <ellipse cx="0" cy="2" rx="25" ry="13" fill="#dbeafe" opacity="0.22" />
            <path d="M -22 4 Q -6 -11 22 2 Q 4 11 -22 4 Z" fill="#e0f2fe" opacity="0.82" />
            <polygon points="8,-10 12,-2 6,2 2,-6" fill="#7dd3fc" />
            <polygon points="-12,-6 -8,1 -14,5 -18,-2" fill="#bae6fd" />
          </g>
        );
    }
  }

  /* -------- CHAPTER 3: VOLKANİK ZİRVE (VOLCANIC SUMMIT) -------- */
  switch (prop.variant) {
    case 0:
      // Active Mini Lava Crater / Volcanic Vent
      return (
        <g key={prop.id} transform={tf}>
          <circle cx="2" cy="4" r="22" fill="rgba(0,0,0,0.58)" />
          <circle cx="0" cy="0" r="21" fill="#271419" stroke="#57262d" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="13.5" fill="#7f1d1d" />
          <circle cx="0" cy="0" r="8.5" fill="#ea580c" />
          <circle cx="-1" cy="-1" r="4.5" fill="#fde047" />
        </g>
      );

    case 1:
      // Jagged Obsidian Spire Cluster with Red Magma Rim
      return (
        <g key={prop.id} transform={tf}>
          <ellipse cx="3" cy="7" rx="24" ry="15" fill="rgba(0,0,0,0.55)" />
          <polygon points="-22,6 -12,-15 4,-12 18,4 8,14 -14,12" fill="#18121a" stroke="#fb7185" strokeOpacity="0.6" strokeWidth="1.2" />
          <polygon points="-12,-15 4,-12 -1,2 -14,3" fill="#2e2130" />
          <polygon points="4,-12 18,4 8,14 -1,2" fill="#0f0a11" />
          <path d="M -8 -2 L 4 5 L 11 -1" fill="none" stroke="#f97316" strokeWidth="1.5" opacity="0.85" />
        </g>
      );

    case 2:
      // Molten Basalt Magma Pool
      return (
        <g key={prop.id} transform={tf}>
          <ellipse cx="0" cy="0" rx="28" ry="17" fill="#7f1d1d" opacity="0.72" />
          <ellipse cx="0" cy="0" rx="22" ry="12.5" fill="#ea580c" />
          <ellipse cx="-3" cy="-1" rx="13" ry="6.5" fill="#facc15" opacity="0.86" />
          {/* Dark floating basalt crust */}
          <polygon points="-14,-4 -4,-6 -1,2 -11,5" fill="#1c1116" />
          <polygon points="6,-2 16,-4 14,5 5,4" fill="#1c1116" />
        </g>
      );

    case 3:
      // Armored Geothermal Research Bunker
      return (
        <g key={prop.id} transform={tf}>
          <rect x="-24" y="-15" width="50" height="32" rx="4" fill="rgba(0,0,0,0.62)" transform="translate(3,4)" />
          <rect x="-24" y="-15" width="48" height="30" rx="3" fill="#1f161e" stroke="#f43f5e" strokeWidth="1.4" />
          <rect x="-18" y="-9" width="36" height="18" rx="2" fill="#120c12" />
          <circle cx="-8" cy="0" r="5" fill="#ea580c" stroke="#fde047" strokeWidth="1.2" />
          <circle cx="8" cy="0" r="5" fill="#ea580c" stroke="#fde047" strokeWidth="1.2" />
          <rect x="-20" y="-15" width="40" height="3" fill="#fb7185" />
        </g>
      );

    case 4:
      // Glowing Magma Fissure Seam
      return (
        <g key={prop.id} transform={tf}>
          <path d="M -24 8 L -8 -6 L 6 5 L 24 -9" fill="none" stroke="#991b1b" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" opacity="0.75" />
          <path d="M -24 8 L -8 -6 L 6 5 L 24 -9" fill="none" stroke="#f97316" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M -24 8 L -8 -6 L 6 5 L 24 -9" fill="none" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );

    default:
      // Hexagonal Basalt Columns & Ash Drift
      return (
        <g key={prop.id} transform={tf}>
          <ellipse cx="2" cy="6" rx="22" ry="14" fill="rgba(0,0,0,0.52)" />
          <polygon points="-14,-8 -5,-13 4,-8 4,2 -5,7 -14,2" fill="#291d24" stroke="#f97316" strokeOpacity="0.45" strokeWidth="1" />
          <polygon points="2,-4 11,-9 20,-4 20,6 11,11 2,6" fill="#1f151b" stroke="#fb7185" strokeOpacity="0.5" strokeWidth="1" />
          <polygon points="-6,2 3,-3 12,2 12,12 3,17 -6,12" fill="#36242c" stroke="#fdba74" strokeOpacity="0.4" strokeWidth="1" />
        </g>
      );
  }
};

/* ============================================================================
 * 4. WIDE FLANK PANORAMIC LANDMARKS (Mountains, Mesas, Glaciers, Volcanoes)
 * ============================================================================ */

const renderWideFlankLandmark = (item: FlankLandmark) => {
  const sx = item.flip ? -item.scale : item.scale;
  const sy = item.scale;
  const tf = `translate(${item.x.toFixed(1)}, ${item.y.toFixed(1)}) scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`;

  /* -------- CHAPTER 0: YEŞİL VADİ -------- */
  if (item.chapterIndex === 0) {
    if (item.variant === 0) {
      // Snow-Capped Alpine Mountain Peak Massif
      return (
        <g key={item.id} transform={tf}>
          <ellipse cx="4" cy="14" rx="64" ry="34" fill="rgba(0,0,0,0.35)" />
          <polygon points="-62,24 -12,-34 58,24 18,34 -32,32" fill="#1e3a32" stroke="#34d399" strokeOpacity="0.24" strokeWidth="1.4" />
          <polygon points="-12,-34 58,24 8,28 -4,4" fill="#142b25" />
          {/* Sunlit snow cap */}
          <polygon points="-12,-34 10,-9 -2,-3 -14,-11 -26,-10" fill="#f1f5f9" opacity="0.92" />
          <polygon points="-12,-34 10,-9 -2,-3" fill="#cbd5e1" opacity="0.88" />
        </g>
      );
    }
    if (item.variant === 1) {
      // Panoramic Alpine Turquoise Lake & Wooden Pier
      return (
        <g key={item.id} transform={tf}>
          <ellipse cx="0" cy="0" rx="64" ry="36" fill="#0d3b3e" stroke="#2dd4bf" strokeOpacity="0.35" strokeWidth="2" />
          <ellipse cx="-4" cy="-2" rx="50" ry="26" fill="#0e7490" opacity="0.88" />
          <ellipse cx="-10" cy="-5" rx="32" ry="15" fill="#22d3ee" opacity="0.35" />
          {/* Wooden pier */}
          <rect x="28" y="-4" width="32" height="8" rx="1.5" fill="#925b38" stroke="#e2b48d" strokeWidth="1" />
          {/* Pines on shore */}
          <circle cx="-46" cy="-20" r="11" fill="#136544" />
          <circle cx="-36" cy="-26" r="9" fill="#1a8559" />
          <circle cx="44" cy="22" r="10" fill="#10593d" />
        </g>
      );
    }
    // Dense Alpine Pine Forest Cluster
    return (
      <g key={item.id} transform={tf}>
        <ellipse cx="2" cy="8" rx="60" ry="32" fill="rgba(0,0,0,0.3)" />
        {[
          [-34, -8, 16, '#0d4a34', '#1a8559'],
          [-14, -18, 18, '#10593d', '#22c55e'],
          [12, -12, 16, '#0b3f2c', '#15803d'],
          [34, -2, 15, '#0d4a34', '#1a8559'],
          [-20, 12, 17, '#0f5138', '#34d399'],
          [6, 14, 18, '#136544', '#22c55e'],
        ].map(([cx, cy, r, c1, c2], idx) => (
          <g key={idx}>
            <circle cx={cx as number} cy={cy as number} r={r as number} fill={c1 as string} />
            <circle cx={(cx as number) - 2} cy={(cy as number) - 2} r={(r as number) * 0.56} fill={c2 as string} opacity="0.8" />
          </g>
        ))}
      </g>
    );
  }

  /* -------- CHAPTER 1: KIZIL ÇÖL -------- */
  if (item.chapterIndex === 1) {
    if (item.variant === 0) {
      // Grand Monument Valley Terraced Mesa
      return (
        <g key={item.id} transform={tf}>
          <ellipse cx="6" cy="12" rx="66" ry="36" fill="rgba(22,6,0,0.48)" />
          <polygon points="-60,16 -42,-28 38,-30 60,12 36,32 -38,30" fill="#7c2d12" stroke="#ea580c" strokeOpacity="0.48" strokeWidth="1.4" />
          <polygon points="-42,10 -28,-18 24,-20 42,8 22,20 -26,18" fill="#b44318" />
          <polygon points="-24,3 -14,-10 14,-10 24,2 12,10 -14,9" fill="#ea7a3d" />
        </g>
      );
    }
    if (item.variant === 1) {
      // Grand Desert Oasis & Palm Lagoon
      return (
        <g key={item.id} transform={tf}>
          <ellipse cx="0" cy="0" rx="62" ry="34" fill="#9a4a1c" opacity="0.55" />
          <ellipse cx="0" cy="0" rx="48" ry="25" fill="#0e7490" stroke="#fbbf24" strokeOpacity="0.4" strokeWidth="1.8" />
          <ellipse cx="-6" cy="-3" rx="34" ry="15" fill="#38bdf8" opacity="0.52" />
          {[
            [-40, -18],
            [-26, -24],
            [36, 16],
            [44, -8],
          ].map(([px, py], idx) => (
            <g key={idx} transform={`translate(${px}, ${py})`}>
              <polygon points="0,-11 3,-3 11,0 3,3 0,11 -3,3 -11,0 -3,-3" fill="#15803d" />
              <circle cx="0" cy="0" r="2.5" fill="#92400e" />
            </g>
          ))}
        </g>
      );
    }
    // Sweeping Golden Crescent Sand Dunes
    return (
      <g key={item.id} transform={tf}>
        <path d="M -62 18 Q -12 -32 62 10 Q 12 4 -62 18 Z" fill="#d97706" opacity="0.72" />
        <path d="M -52 26 Q -4 -14 54 22 Q 4 14 -52 26 Z" fill="#b45309" opacity="0.82" />
        <path d="M -58 14 Q -10 -28 58 8" fill="none" stroke="#fde68a" strokeOpacity="0.5" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    );
  }

  /* -------- CHAPTER 2: BUZUL KUTUPLAR -------- */
  if (item.chapterIndex === 2) {
    if (item.variant === 0) {
      // Jagged Arctic Glacier Mountain Massif
      return (
        <g key={item.id} transform={tf}>
          <ellipse cx="4" cy="14" rx="66" ry="34" fill="rgba(4,14,32,0.48)" />
          <polygon points="-64,22 -18,-36 18,-20 62,22 20,34 -34,30" fill="#0369a1" stroke="#bae6fd" strokeOpacity="0.42" strokeWidth="1.5" />
          <polygon points="-18,-36 10,8 -38,24" fill="#f0f9ff" opacity="0.94" />
          <polygon points="-18,-36 18,-20 26,22 10,8" fill="#7dd3fc" opacity="0.86" />
          <polygon points="18,-20 62,22 26,22" fill="#0284c7" opacity="0.9" />
        </g>
      );
    }
    if (item.variant === 1) {
      // Frozen Fjord Bay with Drifting Ice Floes
      return (
        <g key={item.id} transform={tf}>
          <ellipse cx="0" cy="0" rx="64" ry="35" fill="#082f49" stroke="#7dd3fc" strokeOpacity="0.42" strokeWidth="2" />
          <ellipse cx="0" cy="0" rx="52" ry="26" fill="#0c4a6e" />
          <polygon points="-34,-8 -10,-16 4,-2 -20,8" fill="#f0f9ff" opacity="0.88" />
          <polygon points="12,-10 38,-6 30,12 6,6" fill="#e0f2fe" opacity="0.82" />
          <polygon points="-14,10 8,8 4,20 -18,18" fill="#bae6fd" opacity="0.75" />
        </g>
      );
    }
    // Polar Outpost Station & Illuminated Ice Helipad
    return (
      <g key={item.id} transform={tf}>
        <rect x="-56" y="-28" width="112" height="56" rx="8" fill="#0c263f" stroke="#7dd3fc" strokeOpacity="0.5" strokeWidth="1.6" />
        <rect x="-48" y="-20" width="96" height="40" rx="5" fill="#133a5c" />
        <circle cx="-22" cy="0" r="16" fill="none" stroke="#38bdf8" strokeWidth="1.8" strokeDasharray="5 3" />
        <text x="-22" y="4.5" textAnchor="middle" fill="#e0f2fe" fontSize="13" fontWeight="900">
          H
        </text>
        <circle cx="24" cy="0" r="14" fill="#f8fafc" stroke="#38bdf8" strokeWidth="1.5" />
        <circle cx="24" cy="0" r="4" fill="#fb923c" />
      </g>
    );
  }

  /* -------- CHAPTER 3: VOLKANİK ZİRVE -------- */
  if (item.variant === 0) {
    // Active Volcanic Caldera Cone with Lava Rim & Magma Streams
    return (
      <g key={item.id} transform={tf}>
        <ellipse cx="4" cy="12" rx="68" ry="38" fill="rgba(0,0,0,0.62)" />
        <polygon points="-64,20 -36,-32 34,-30 64,18 32,36 -38,34" fill="#1a0d12" stroke="#f43f5e" strokeOpacity="0.45" strokeWidth="1.5" />
        <polygon points="-44,10 -24,-20 22,-18 44,10 20,24 -26,22" fill="#2b1219" />
        {/* Glowing caldera core */}
        <ellipse cx="0" cy="-2" rx="22" ry="14" fill="#991b1b" />
        <ellipse cx="0" cy="-2" rx="15" ry="9" fill="#ea580c" />
        <ellipse cx="-2" cy="-3" rx="8" ry="4.5" fill="#fef08a" />
        {/* Branching lava stream */}
        <path d="M 14 4 Q 30 10 46 22 M -16 4 Q -32 14 -48 24" fill="none" stroke="#f97316" strokeWidth="3.2" strokeLinecap="round" />
      </g>
    );
  }
  if (item.variant === 1) {
    // Molten Magma Sea with Dark Basalt Islands
    return (
      <g key={item.id} transform={tf}>
        <ellipse cx="0" cy="0" rx="64" ry="35" fill="#7f1d1d" stroke="#fb923c" strokeOpacity="0.55" strokeWidth="2" />
        <ellipse cx="0" cy="0" rx="52" ry="27" fill="#dc2626" opacity="0.92" />
        <ellipse cx="-6" cy="-2" rx="36" ry="17" fill="#f97316" opacity="0.88" />
        <ellipse cx="-10" cy="-3" rx="18" ry="8" fill="#fde047" opacity="0.72" />
        <polygon points="-36,-6 -14,-12 -8,4 -28,10" fill="#180d12" />
        <polygon points="14,-10 38,-4 30,12 8,6" fill="#180d12" />
      </g>
    );
  }
  // Obsidian Basalt Ridge Fortress
  return (
    <g key={item.id} transform={tf}>
      <ellipse cx="4" cy="10" rx="60" ry="32" fill="rgba(0,0,0,0.58)" />
      <polygon points="-54,14 -32,-26 0,-18 32,-28 56,14 20,28 -26,26" fill="#1d1118" stroke="#fb7185" strokeOpacity="0.4" strokeWidth="1.4" />
      <path d="M -38 8 L -10 -12 L 14 4 L 38 -10" fill="none" stroke="#ea580c" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M -38 8 L -10 -12 L 14 4 L 38 -10" fill="none" stroke="#fef08a" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
};

/* ============================================================================
 * 5. MICRO ROADSIDE DETAILS (Biome-Native Small Accents)
 * ============================================================================ */

const renderMicroTrackDetail = (item: MicroTrackDetail) => {
  const accent = CHAPTER_ACCENTS[item.chapterIndex] ?? '#f59e0b';
  const tf = `translate(${item.x.toFixed(1)}, ${item.y.toFixed(1)}) scale(${item.scale.toFixed(2)})`;

  if (item.chapterIndex === 0) {
    // Alpine: Pine sapling, wildflowers, mossy pebble, green trail chevron
    return (
      <g key={item.id} transform={tf}>
        {item.variant === 0 ? (
          <g>
            <circle cx="0" cy="0" r="6.5" fill="#136544" />
            <circle cx="-1" cy="-1" r="3.4" fill="#34d399" opacity="0.82" />
          </g>
        ) : item.variant === 1 ? (
          <g>
            <circle cx="-3" cy="-2" r="2.1" fill="#fde047" />
            <circle cx="3" cy="2" r="2" fill="#f9a8d4" />
            <circle cx="2" cy="-3" r="1.7" fill="#f8fafc" />
          </g>
        ) : item.variant === 2 ? (
          <path d="M -6 3 L 0 -3 L 6 3" fill="none" stroke="#34d399" strokeWidth="2.2" strokeLinecap="round" opacity="0.78" />
        ) : (
          <ellipse cx="0" cy="0" rx="5.5" ry="3.8" fill="#64748b" stroke="#94a3b8" strokeWidth="0.8" />
        )}
      </g>
    );
  }

  if (item.chapterIndex === 1) {
    // Desert: Scrub bush, red rock pebble, cactus sprout, amber chevron
    return (
      <g key={item.id} transform={tf}>
        {item.variant === 0 ? (
          <g>
            <circle cx="0" cy="0" r="5" fill="#4d7c0f" opacity="0.85" />
            <circle cx="-2" cy="-1" r="2.5" fill="#84cc16" opacity="0.7" />
          </g>
        ) : item.variant === 1 ? (
          <polygon points="-5,3 -2,-4 5,-2 4,4" fill="#b45309" stroke="#fdba74" strokeOpacity="0.45" strokeWidth="0.8" />
        ) : item.variant === 2 ? (
          <path d="M -6 3 L 0 -3 L 6 3" fill="none" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" opacity="0.82" />
        ) : (
          <g>
            <circle cx="0" cy="0" r="4" fill="#2e8b52" />
            <circle cx="0" cy="0" r="1.6" fill="#bbf7d0" />
          </g>
        )}
      </g>
    );
  }

  if (item.chapterIndex === 2) {
    // Arctic: Ice crystal shard, orange polar flag, snow mound, cyan chevron
    return (
      <g key={item.id} transform={tf}>
        {item.variant === 0 ? (
          <polygon points="0,-6 4,0 0,6 -4,0" fill="#bae6fd" stroke="#f0f9ff" strokeWidth="0.9" />
        ) : item.variant === 1 ? (
          <g>
            <line x1="-2" y1="5" x2="-2" y2="-6" stroke="#e2e8f0" strokeWidth="1.4" />
            <polygon points="-2,-6 6,-3.5 -2,-1" fill="#fb923c" />
          </g>
        ) : item.variant === 2 ? (
          <path d="M -6 3 L 0 -3 L 6 3" fill="none" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
        ) : (
          <ellipse cx="0" cy="1" rx="6.5" ry="3.5" fill="#e0f2fe" opacity="0.72" />
        )}
      </g>
    );
  }

  // Volcanic: Glowing ember spark, obsidian shard, crimson warning chevron, lava crack
  return (
    <g key={item.id} transform={tf}>
      {item.variant === 0 ? (
        <g>
          <circle cx="0" cy="0" r="6" fill="#f97316" opacity="0.28" />
          <circle cx="0" cy="0" r="2.6" fill="#fde047" />
        </g>
      ) : item.variant === 1 ? (
        <polygon points="-5,4 -1,-5 5,2 1,5" fill="#291d24" stroke="#fb7185" strokeWidth="0.9" />
      ) : item.variant === 2 ? (
        <path d="M -6 3 L 0 -3 L 6 3" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
      ) : (
        <path d="M -6 -2 L 0 2 L 6 -3" fill="none" stroke="#f97316" strokeWidth="2" strokeLinecap="round" />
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

    // 4 Iconic Biome Bridges positioned cleanly over rivers / canyons / fjords / lava
    const bridges = useMemo(
      () => [
        computeMidpointBridge(levelCoords, 9, '#132a24', '#34d399', '#10b981', 'VADİ VİYADÜĞÜ', 0),
        computeMidpointBridge(levelCoords, 34, '#36170b', '#fbbf24', '#f59e0b', 'KANYON KÖPRÜSÜ', 1),
        computeMidpointBridge(levelCoords, 60, '#0f2942', '#bae6fd', '#38bdf8', 'BUZUL GEÇİDİ', 2),
        computeMidpointBridge(levelCoords, 85, '#260c12', '#fb7185', '#f97316', 'MAGMA KÖPRÜSÜ', 3),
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

    const terrainPatches = useMemo(
      () => generateTerrainPatches(levelCoords, worldWidth, boundaries),
      [levelCoords, worldWidth, boundaries],
    );

    const crossChannels = useMemo(
      () => generateCrossChannels(bridges, mapHeight, boundaries),
      [bridges, mapHeight, boundaries],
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
        const pad = 165;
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

        const bandPatches = terrainPatches.filter(
          (p) =>
            p.y + p.ry >= yMin &&
            p.y - p.ry <= yMax &&
            p.x + p.rx >= xMin &&
            p.x - p.rx <= xMax,
        );
        const bandChannels = crossChannels.filter(
          (s) => s.y + 85 >= yMin && s.y - 85 <= yMax,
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
            l.x + 140 >= xMin &&
            l.x - 140 <= xMax,
        );
        const bandBeacons = roadsideBeacons.filter(
          (b) => b.y >= yMin && b.y <= yMax && b.x >= xMin && b.x <= xMax,
        );
        const bandBridges = bridges.filter(
          (br) => br.y >= yMin && br.y <= yMax,
        );

        const showSummit =
          summitPt &&
          summitPt.y >= yMin - 190 &&
          summitPt.y <= yMax + 190;

        return {
          band,
          fullRoadSeg,
          unlockedRoadSeg,
          bandPatches,
          bandChannels,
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
      terrainPatches,
      crossChannels,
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
            bandPatches,
            bandChannels,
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
                {/* Subtle organic topographic contour pattern */}
                <pattern
                  id={`topo-lines-${band.index}`}
                  width="180"
                  height="180"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 0 44 Q 45 26 90 44 T 180 44"
                    fill="none"
                    stroke="rgba(255,255,255,0.036)"
                    strokeWidth="1.1"
                  />
                  <path
                    d="M 0 112 Q 45 130 90 112 T 180 112"
                    fill="none"
                    stroke="rgba(255,255,255,0.028)"
                    strokeWidth="1"
                  />
                  <circle
                    cx="90"
                    cy="78"
                    r="28"
                    fill="none"
                    stroke="rgba(255,255,255,0.022)"
                    strokeWidth="0.9"
                  />
                </pattern>
                <radialGradient id={`biome-glow-0-${band.index}`}>
                  <stop offset="0%" stopColor="#34d399" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`biome-glow-1-${band.index}`}>
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`biome-glow-2-${band.index}`}>
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`biome-glow-3-${band.index}`}>
                  <stop offset="0%" stopColor="#f97316" stopOpacity="0.26" />
                  <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* 1. Subtle Topographic Elevation Lines */}
              <rect
                x={viewMinX}
                y={band.top}
                width={renderWidth}
                height={band.height}
                fill={`url(#topo-lines-${band.index})`}
              />

              {/* 2. Biome Atmospheric Light Pools (Sunbeams / Aurora / Magma Heat) */}
              {bandGlows.map((g) => (
                <circle
                  key={g.id}
                  cx={g.x}
                  cy={g.y}
                  r={g.r}
                  fill={`url(#biome-glow-${g.chapterIndex}-${band.index})`}
                />
              ))}

              {/* 3. Sculpted Topographic Terrain Strata (Hills / Mesas / Snowdrifts / Basalt) */}
              {bandPatches.map(renderTerrainPatch)}

              {/* 4. Crossing Natural Channels (Alpine River / Desert Canyon / Arctic Fjord / Lava River) */}
              {bandChannels.map((ch) =>
                renderCrossChannel(ch, worldWidth, renderWidth),
              )}

              {/* 5. Wide Panoramic Flank Landmarks (Peaks, Lakes, Dunes, Glaciers, Volcanoes) */}
              {bandFlanks.map(renderWideFlankLandmark)}

              {/* 6. Layered Scenic Grand Touring Highway */}
              {fullRoadSeg && (
                <g>
                  {/* Soft terrain embankment shadow */}
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="rgba(0,0,0,0.68)"
                    strokeWidth="92"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Gravel / shoulder verge */}
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="rgba(255,255,255,0.16)"
                    strokeWidth="78"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Crisp metallic highway guardrails */}
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="#cbd5e1"
                    strokeOpacity="0.45"
                    strokeWidth="72"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Outer asphalt lane bed */}
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="#181d26"
                    strokeWidth="65"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Darker worn racing surface */}
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="#10141c"
                    strokeWidth="44"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Center dashed lane divider */}
                  <path
                    d={fullRoadSeg}
                    fill="none"
                    stroke="rgba(255,255,255,0.28)"
                    strokeWidth="2.4"
                    strokeDasharray="16 14"
                    strokeLinecap="butt"
                  />
                </g>
              )}

              {/* 7. Unlocked Career Route Trail */}
              {unlockedRoadSeg && (
                <g>
                  <path
                    d={unlockedRoadSeg}
                    fill="none"
                    stroke="rgba(245, 158, 11, 0.28)"
                    strokeWidth="22"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={unlockedRoadSeg}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="4.2"
                    strokeDasharray="14 10"
                    strokeLinecap="round"
                    opacity="0.96"
                  />
                </g>
              )}

              {/* 8. Roadside Reflector Posts */}
              {bandBeacons.map((b) => (
                <g key={b.id}>
                  <circle cx={b.x} cy={b.y} r="7.5" fill={b.color} opacity="0.22" />
                  <circle cx={b.x} cy={b.y} r="2.6" fill={b.color} stroke="#090c12" strokeWidth="0.9" />
                </g>
              ))}

              {/* 9. Biome Micro Roadside Details */}
              {bandMicro.map(renderMicroTrackDetail)}

              {/* 10. Biome-Native Roadside Props (Pines, Chalets, Mesas, Oases, Glaciers, Craters) */}
              {bandProps.map(renderBiomeProp)}

              {/* 11. Regional Highway Bridges Spanning Rivers / Canyons / Fjords / Lava */}
              {bandBridges.map((br, idx) => (
                <g
                  key={`br_${band.index}_${idx}`}
                  transform={`translate(${br.x.toFixed(1)}, ${br.y.toFixed(1)}) rotate(${br.angleDeg.toFixed(1)})`}
                >
                  <rect x="-58" y="-19" width="120" height="46" rx="5" fill="rgba(0,0,0,0.62)" />
                  <rect x="-60" y="-22" width="120" height="44" rx="4" fill={br.deck} stroke={br.rail} strokeWidth="1.8" />
                  <line x1="-56" y1="-16" x2="56" y2="-16" stroke={br.glow} strokeWidth="2.4" />
                  <line x1="-56" y1="16" x2="56" y2="16" stroke={br.glow} strokeWidth="2.4" />
                  {/* Bridge truss rivets */}
                  {[-44, -22, 0, 22, 44].map((rx, k) => (
                    <g key={k}>
                      <circle cx={rx} cy="-16" r="1.6" fill="#f8fafc" opacity="0.85" />
                      <circle cx={rx} cy="16" r="1.6" fill="#f8fafc" opacity="0.85" />
                    </g>
                  ))}
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="7.4"
                    fontWeight="900"
                    letterSpacing="1.4"
                  >
                    {br.label}
                  </text>
                </g>
              ))}

              {/* 12. Volcanic Summit Grand Finish Arena at Level 100 */}
              {showSummit && summitPt && (
                <g transform={`translate(${summitPt.x.toFixed(1)}, ${(summitPt.y - 46).toFixed(1)})`}>
                  <ellipse cx="0" cy="18" rx="116" ry="34" fill="rgba(249,115,22,0.24)" />
                  <ellipse cx="0" cy="18" rx="86" ry="22" fill="rgba(250,204,21,0.16)" />
                  <rect x="-78" y="-15" width="156" height="30" rx="5" fill="#170a0e" stroke="#f59e0b" strokeWidth="2" />
                  <line x1="-75" y1="-15" x2="75" y2="-15" stroke="#f97316" strokeWidth="3.2" />
                  {/* Checkered racing accent blocks */}
                  {[-68, -60, 56, 64].map((cx, k) => (
                    <rect key={k} x={cx} y="-6" width="5" height="5" fill="#f8fafc" opacity="0.85" />
                  ))}
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="#fef08a"
                    fontSize="9.2"
                    fontWeight="900"
                    letterSpacing="1.8"
                  >
                    VOLKANİK ZİRVE FİNALİ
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
