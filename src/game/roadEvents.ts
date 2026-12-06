import * as THREE from 'three';
import { RoadEventKind, UpcomingRoadEvent } from '../types/game';
import { EvaluatedRoadPoint, LANE_CENTERS, RoadSystem } from './roadSystem';

export interface ActiveRoadEvent {
  id: number;
  kind: RoadEventKind;
  s: number;
  laneIndex: number;
  lateral: number;
  barrelRollDir?: 1 | -1;
  slickHalfWidth?: number;
  slickHalfLength?: number;
  slickSpanLabel?: string;
  triggered: boolean;
  passed: boolean;
  group: THREE.Group;
}

export interface RoadEventHitResult {
  kind: RoadEventKind;
  eventId: number;
  clearedAirborne?: boolean;
  barrelRollDir?: 1 | -1;
  launchHeight?: number;
  launchRoll?: number;
  launchPitch?: number;
}

export interface BarrelRampContact {
  active: boolean;
  u: number;
  height: number;
  rollAngle: number;
  pitchAngle: number;
  dir: 1 | -1;
}

const LANE_LABELS = ['Sol Şerit', 'Orta Şerit', 'Sağ Şerit'] as const;

const EVENT_LABELS: Record<RoadEventKind, string> = {
  roadwork: 'Yol Çalışması',
  ramp: 'Zıplama Rampası',
  barrelRamp: '360° Takla Rampası',
  slick: 'Kaygan Zemin',
  boostpad: 'Turbo Şeridi',
};

const _evSample: EvaluatedRoadPoint = {
  s: 0,
  pos: new THREE.Vector3(),
  tangent: new THREE.Vector3(),
  right: new THREE.Vector3(),
  normal: new THREE.Vector3(),
  heading: 0,
  curvature: 0,
  bank: 0,
};
const _evNegTangent = new THREE.Vector3();
const _evBasis = new THREE.Matrix4();
const _evQuat = new THREE.Quaternion();
const _rampTmpA = new THREE.Vector3();
const _rampTmpB = new THREE.Vector3();
const _rampTmpC = new THREE.Vector3();

const BARREL_RAMP_HALF_LEN = 5.4;
const BARREL_RAMP_LEN = BARREL_RAMP_HALF_LEN * 2;

function createHazardStripeTexture(
  stripeA: string,
  stripeB: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = stripeA;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = stripeB;
    for (let x = -128; x < 384; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x - 16, 128);
      ctx.lineTo(x - 40, 128);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 124);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createChevronPadTexture(
  bg: string,
  chevronColor: string,
  glowColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 512);

    // Side rails
    ctx.fillStyle = glowColor;
    ctx.fillRect(6, 0, 12, 512);
    ctx.fillRect(238, 0, 12, 512);

    // Forward-pointing chevrons
    for (let y = 36; y < 490; y += 92) {
      ctx.strokeStyle = chevronColor;
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(46, y + 48);
      ctx.lineTo(128, y);
      ctx.lineTo(210, y + 48);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBarrelRampTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep carbon-violet racing deck gradient
    const bgGrad = ctx.createLinearGradient(0, 512, 0, 0);
    bgGrad.addColorStop(0, '#140c24');
    bgGrad.addColorStop(0.55, '#1e1038');
    bgGrad.addColorStop(1, '#3b0764');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle carbon grid lines
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.14)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }

    // Dual neon edge stripes (cyan low side + hot magenta high curling side)
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(4, 0, 14, 512);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(238, 0, 14, 512);

    // Sweeping twisted chevrons pointing toward takeoff lip (y=0)
    for (let y = 36; y < 480; y += 84) {
      ctx.strokeStyle = y < 220 ? '#f472b6' : '#e879f9';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(40, y + 48);
      ctx.quadraticCurveTo(134, y - 4, 214, y + 26);
      ctx.stroke();
    }

    // Bold 360° circular stunt emblem near top launch zone
    ctx.save();
    ctx.translate(128, 120);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0.35, Math.PI * 1.85);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('360°', 0, 2);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Evaluates a point on the curved helical barrel-roll ramp surface.
 * u: 0 (ground entry at +Z) -> 1 (high curled launch lip at -Z)
 * v: -1 (left edge) -> +1 (right edge)
 * dir: +1 = right edge curls high (CCW roll), -1 = left edge curls high (CW roll)
 */
function sampleBarrelDeckPoint(
  u: number,
  v: number,
  dir: 1 | -1,
  out: THREE.Vector3,
): THREE.Vector3 {
  const halfWidth = 1.5;
  const z = BARREL_RAMP_HALF_LEN - u * BARREL_RAMP_LEN;
  const s = v * dir; // -1 = low side, +1 = high curled side
  const w = (s + 1) * 0.5; // 0 -> 1

  const baseY = 0.03 + 0.62 * Math.pow(u, 1.72);
  const curlRise = Math.pow(u, 1.38) * (0.16 * w + 1.18 * Math.pow(w, 2.25));
  const y = baseY + curlRise;

  const curlInward = Math.pow(u, 1.6) * Math.pow(w, 2.5) * 0.36;
  const x = (s * halfWidth - curlInward) * dir;

  return out.set(x, y, z);
}

function sampleBarrelRampSurface(
  u: number,
  dir: 1 | -1,
  out: BarrelRampContact,
): void {
  const uc = THREE.MathUtils.clamp(u, 0, 1);
  sampleBarrelDeckPoint(uc, 0, dir, _rampTmpA);
  sampleBarrelDeckPoint(uc, -0.62, dir, _rampTmpB);
  sampleBarrelDeckPoint(uc, 0.62, dir, _rampTmpC);

  // Wheel-to-wheel bank angle across the curled deck (amplified slightly toward the launch lip)
  const rawRoll = Math.atan2(_rampTmpC.y - _rampTmpB.y, _rampTmpC.x - _rampTmpB.x);
  const rollAngle = rawRoll * (1.08 + uc * 0.24);

  // Longitudinal climb slope (nose-up pitch)
  const uPrev = Math.max(0, uc - 0.06);
  const uNext = Math.min(1, uc + 0.06);
  sampleBarrelDeckPoint(uPrev, 0, dir, _rampTmpB);
  sampleBarrelDeckPoint(uNext, 0, dir, _rampTmpC);
  const dz = Math.max(0.05, _rampTmpB.z - _rampTmpC.z);
  const pitchAngle = Math.atan2(_rampTmpC.y - _rampTmpB.y, dz);

  out.active = true;
  out.u = uc;
  out.height = _rampTmpA.y;
  out.rollAngle = rollAngle;
  out.pitchAngle = pitchAngle;
  out.dir = dir;
}

/**
 * Builds a closed, smooth indexed 3D BufferGeometry for the curved twisted barrel-roll ramp
 * (top driving deck + sloped underside + side walls + rear lip wall).
 */
function createBarrelRampGeometry(dir: 1 | -1): THREE.BufferGeometry {
  const segU = 20;
  const segV = 12;
  const cols = segV + 1;
  const rows = segU + 1;
  const thickness = 0.2;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();

  // 1) Top curved driving surface vertices [0 .. rows*cols - 1]
  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    for (let iv = 0; iv <= segV; iv++) {
      const v = -1 + (2 * iv) / segV;
      sampleBarrelDeckPoint(u, v, dir, p);
      positions.push(p.x, p.y, p.z);
      // Map UV so u=1 (launch lip) is at top of canvas (vTex = 1)
      const uTex = dir === 1 ? iv / segV : 1 - iv / segV;
      uvs.push(uTex, u);
    }
  }
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * cols + iv;
      const b = a + 1;
      const c = (iu + 1) * cols + iv;
      const d = c + 1;
      // Outward (+Y) winding
      indices.push(a, b, d, a, d, c);
    }
  }

  // 2) Underside curved surface vertices
  const bottomOffset = positions.length / 3;
  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    for (let iv = 0; iv <= segV; iv++) {
      const v = -1 + (2 * iv) / segV;
      sampleBarrelDeckPoint(u, v, dir, p);
      const bottomY = Math.max(0.01, p.y - thickness * (0.35 + 0.65 * u));
      positions.push(p.x, bottomY, p.z);
      uvs.push(0.1, 0.1);
    }
  }
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = bottomOffset + iu * cols + iv;
      const b = a + 1;
      const c = bottomOffset + (iu + 1) * cols + iv;
      const d = c + 1;
      // Downward (-Y) winding
      indices.push(a, d, b, a, c, d);
    }
  }

  // 3) Side skirt walls connecting top edges to ground/underside
  const addQuad = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    p3: THREE.Vector3,
  ) => {
    const base = positions.length / 3;
    positions.push(
      p0.x, p0.y, p0.z,
      p1.x, p1.y, p1.z,
      p2.x, p2.y, p2.z,
      p3.x, p3.y, p3.z,
    );
    uvs.push(0.05, 0.05, 0.05, 0.1, 0.1, 0.1, 0.1, 0.05);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const t0 = new THREE.Vector3();
  const t1 = new THREE.Vector3();
  const b0 = new THREE.Vector3();
  const b1 = new THREE.Vector3();

  // Left edge (v = -1) & Right edge (v = +1)
  for (const edgeV of [-1, 1] as const) {
    for (let iu = 0; iu < segU; iu++) {
      const u0 = iu / segU;
      const u1 = (iu + 1) / segU;
      sampleBarrelDeckPoint(u0, edgeV, dir, t0);
      sampleBarrelDeckPoint(u1, edgeV, dir, t1);
      b0.set(t0.x, Math.max(0.01, t0.y - thickness * (0.35 + 0.65 * u0)), t0.z);
      b1.set(t1.x, Math.max(0.01, t1.y - thickness * (0.35 + 0.65 * u1)), t1.z);
      if (edgeV === -1) {
        addQuad(t0, t1, b1, b0);
      } else {
        addQuad(t1, t0, b0, b1);
      }
    }
  }

  // Launch lip end cap (u = 1)
  for (let iv = 0; iv < segV; iv++) {
    const v0 = -1 + (2 * iv) / segV;
    const v1 = -1 + (2 * (iv + 1)) / segV;
    sampleBarrelDeckPoint(1, v0, dir, t0);
    sampleBarrelDeckPoint(1, v1, dir, t1);
    b0.set(t0.x, Math.max(0.01, t0.y - thickness), t0.z);
    b1.set(t1.x, Math.max(0.01, t1.y - thickness), t1.z);
    addQuad(t1, t0, b0, b1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function createBarrelEdgeTubeGeometry(
  dir: 1 | -1,
  edgeV: -1 | 1,
): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const p = sampleBarrelDeckPoint(u, edgeV, dir, new THREE.Vector3());
    p.y += 0.06;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 24, 0.065, 8, false);
}

function createSlickTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 512);

    // Organic irregular glossy slick puddle with subtle iridescent blue/violet sheen
    const grad = ctx.createRadialGradient(128, 256, 20, 128, 256, 175);
    grad.addColorStop(0, 'rgba(14, 165, 233, 0.72)');
    grad.addColorStop(0.45, 'rgba(30, 58, 138, 0.65)');
    grad.addColorStop(0.78, 'rgba(15, 23, 42, 0.56)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(128, 256, 108, 230, 0, 0, Math.PI * 2);
    ctx.fill();

    // Specular ice / oil streaks
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
    ctx.lineWidth = 6;
    for (let i = 0; i < 6; i++) {
      const y = 90 + i * 62;
      ctx.beginPath();
      ctx.moveTo(64 + (i % 2) * 24, y);
      ctx.quadraticCurveTo(128, y - 16, 184 - (i % 2) * 20, y + 8);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RoadEventSystem {
  public readonly group = new THREE.Group();
  private events: ActiveRoadEvent[] = [];
  private eventPool: Record<RoadEventKind, THREE.Group[]> = {
    roadwork: [],
    ramp: [],
    barrelRamp: [],
    slick: [],
    boostpad: [],
  };
  private barrelPoolNeg: THREE.Group[] = [];
  private nextEventId = 1;
  private nextSpawnS = 180;
  private blinkPhase = 0;
  private lastKind: RoadEventKind | null = null;
  private barrelFlipToggle = false;
  private barrelContact: BarrelRampContact = {
    active: false,
    u: 0,
    height: 0,
    rollAngle: 0,
    pitchAngle: 0,
    dir: 1,
  };

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  // Shared Geometries
  private coneBaseGeo: THREE.BoxGeometry;
  private coneBodyGeo: THREE.ConeGeometry;
  private coneStripeGeo: THREE.CylinderGeometry;
  private barrierBoardGeo: THREE.BoxGeometry;
  private barrierLegGeo: THREE.BoxGeometry;
  private beaconGeo: THREE.SphereGeometry;
  private rampWedgeGeo: THREE.ExtrudeGeometry;
  private rampSideRailGeo: THREE.BoxGeometry;
  private barrelDeckPosGeo: THREE.BufferGeometry;
  private barrelDeckNegGeo: THREE.BufferGeometry;
  private barrelRailPosHighGeo: THREE.TubeGeometry;
  private barrelRailPosLowGeo: THREE.TubeGeometry;
  private barrelRailNegHighGeo: THREE.TubeGeometry;
  private barrelRailNegLowGeo: THREE.TubeGeometry;
  private barrelStrutGeo: THREE.CylinderGeometry;
  private slickPlaneGeo: THREE.PlaneGeometry;
  private boostPlaneGeo: THREE.PlaneGeometry;
  private boostRailGeo: THREE.BoxGeometry;

  // Shared Materials
  private coneOrangeMat: THREE.MeshStandardMaterial;
  private coneWhiteMat: THREE.MeshStandardMaterial;
  private darkSteelMat: THREE.MeshStandardMaterial;
  private barrierFaceMat: THREE.MeshStandardMaterial;
  private beaconAmberMat: THREE.MeshStandardMaterial;
  private rampDeckMat: THREE.MeshStandardMaterial;
  private rampSideMat: THREE.MeshStandardMaterial;
  private barrelDeckMat: THREE.MeshStandardMaterial;
  private barrelHighRailMat: THREE.MeshStandardMaterial;
  private barrelLowRailMat: THREE.MeshStandardMaterial;
  private barrelBeaconMat: THREE.MeshStandardMaterial;
  private slickMat: THREE.MeshPhysicalMaterial;
  private boostPadMat: THREE.MeshStandardMaterial;
  private boostGlowMat: THREE.MeshStandardMaterial;

  constructor() {
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      this.textures.push(t);
      return t;
    };

    const barrierTex = trackTex(createHazardStripeTexture('#f8fafc', '#dc2626'));
    const rampTex = trackTex(
      createChevronPadTexture('#18181b', '#f59e0b', '#fbbf24'),
    );
    const barrelRampTex = trackTex(createBarrelRampTexture());
    const boostTex = trackTex(
      createChevronPadTexture('#082f49', '#38bdf8', '#22d3ee'),
    );
    const slickTex = trackTex(createSlickTexture());

    // Cone geometries
    this.coneBaseGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.06, 0.46));
    this.coneBodyGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.68, 10));
    this.coneStripeGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.125, 0.14, 10));

    // Roadwork barricade geometries
    this.barrierBoardGeo = trackGeo(new THREE.BoxGeometry(2.75, 0.56, 0.12));
    this.barrierLegGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.95, 0.14));
    this.beaconGeo = trackGeo(new THREE.SphereGeometry(0.13, 10, 8));

    // Stunt Jump Ramp wedge geometry (length 6.4m along -Z forward, height 0.95m at far lip)
    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(0, 0);
    wedgeShape.lineTo(6.4, 0);
    wedgeShape.lineTo(6.4, 0.95);
    wedgeShape.lineTo(5.9, 0.95);
    wedgeShape.lineTo(0, 0.06);
    wedgeShape.closePath();
    this.rampWedgeGeo = trackGeo(
      new THREE.ExtrudeGeometry(wedgeShape, {
        depth: 2.5,
        bevelEnabled: false,
      }),
    );
    // Align so width is along X (-1.25..+1.25), length is along Z (+3.2 rear entry -> -3.2 front takeoff lip)
    this.rampWedgeGeo.translate(-3.2, 0, -1.25);
    this.rampWedgeGeo.rotateY(Math.PI / 2);

    this.rampSideRailGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.18, 6.45));

    // Curved Helical 360° Barrel-Roll Ramp geometries (both right-curling +1 and left-curling -1)
    this.barrelDeckPosGeo = trackGeo(createBarrelRampGeometry(1));
    this.barrelDeckNegGeo = trackGeo(createBarrelRampGeometry(-1));
    this.barrelRailPosHighGeo = trackGeo(createBarrelEdgeTubeGeometry(1, 1));
    this.barrelRailPosLowGeo = trackGeo(createBarrelEdgeTubeGeometry(1, -1));
    this.barrelRailNegHighGeo = trackGeo(createBarrelEdgeTubeGeometry(-1, -1));
    this.barrelRailNegLowGeo = trackGeo(createBarrelEdgeTubeGeometry(-1, 1));
    this.barrelStrutGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.085, 1, 8));

    // Slick & Boostpad plane geometries
    this.slickPlaneGeo = trackGeo(new THREE.PlaneGeometry(3.2, 16.5));
    this.slickPlaneGeo.rotateX(-Math.PI / 2);

    this.boostPlaneGeo = trackGeo(new THREE.PlaneGeometry(2.75, 11.5));
    this.boostPlaneGeo.rotateX(-Math.PI / 2);
    this.boostRailGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.08, 11.5));

    // Materials
    this.coneOrangeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xc2410c,
        emissiveIntensity: 0.25,
        roughness: 0.48,
      }),
    );
    this.coneWhiteMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xe2e8f0,
        emissiveIntensity: 0.35,
        roughness: 0.32,
      }),
    );
    this.darkSteelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x27272a,
        roughness: 0.52,
        metalness: 0.65,
      }),
    );
    this.barrierFaceMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: barrierTex,
        emissiveMap: barrierTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.28,
        roughness: 0.42,
      }),
    );
    this.beaconAmberMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.8,
        roughness: 0.18,
      }),
    );
    this.rampDeckMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: rampTex,
        emissiveMap: rampTex,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35,
        roughness: 0.45,
        metalness: 0.35,
      }),
    );
    this.rampSideMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.55,
        roughness: 0.38,
        metalness: 0.45,
      }),
    );
    this.barrelDeckMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: barrelRampTex,
        emissiveMap: barrelRampTex,
        emissive: 0xd946ef,
        emissiveIntensity: 0.52,
        roughness: 0.36,
        metalness: 0.42,
      }),
    );
    this.barrelHighRailMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 1.9,
        roughness: 0.22,
        metalness: 0.5,
      }),
    );
    this.barrelLowRailMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.75,
        roughness: 0.22,
        metalness: 0.5,
      }),
    );
    this.barrelBeaconMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0abfc,
        emissive: 0xd946ef,
        emissiveIntensity: 2.6,
        roughness: 0.16,
      }),
    );
    this.slickMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: slickTex,
        transparent: true,
        opacity: 0.9,
        roughness: 0.05,
        metalness: 0.2,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
    this.boostPadMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: boostTex,
        emissiveMap: boostTex,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.35,
        roughness: 0.22,
        metalness: 0.4,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
    this.boostGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      }),
    );
  }

  private createConeMesh(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(this.coneBaseGeo, this.darkSteelMat);
    base.position.y = 0.03;
    g.add(base);

    const body = new THREE.Mesh(this.coneBodyGeo, this.coneOrangeMat);
    body.position.y = 0.38;
    g.add(body);

    const stripe = new THREE.Mesh(this.coneStripeGeo, this.coneWhiteMat);
    stripe.position.y = 0.44;
    g.add(stripe);
    return g;
  }

  private buildEventMesh(
    kind: RoadEventKind,
    barrelRollDir: 1 | -1 = 1,
  ): THREE.Group {
    const g = new THREE.Group();

    if (kind === 'roadwork') {
      // Main striped barricade perpendicular to traffic
      const board = new THREE.Mesh(this.barrierBoardGeo, this.barrierFaceMat);
      board.position.set(0, 0.82, 0);
      g.add(board);

      for (const lx of [-1.1, 1.1]) {
        const leg = new THREE.Mesh(this.barrierLegGeo, this.darkSteelMat);
        leg.position.set(lx, 0.48, 0);
        g.add(leg);

        const beacon = new THREE.Mesh(this.beaconGeo, this.beaconAmberMat);
        beacon.position.set(lx, 1.24, 0);
        g.add(beacon);
      }

      // Approach safety cones lining the closed lane ahead of the barrier (+Z is toward approaching player)
      const coneOffsets: [number, number][] = [
        [-1.15, 7.5],
        [1.15, 7.5],
        [-1.15, 3.8],
        [1.15, 3.8],
        [0, 10.8],
      ];
      for (const [cx, cz] of coneOffsets) {
        const cone = this.createConeMesh();
        cone.position.set(cx, 0, cz);
        g.add(cone);
      }
    } else if (kind === 'ramp') {
      const wedge = new THREE.Mesh(this.rampWedgeGeo, this.rampDeckMat);
      wedge.position.y = 0.02;
      g.add(wedge);

      // Sloped side guide rails along the ramp edges
      for (const sx of [-1.28, 1.28]) {
        const rail = new THREE.Mesh(this.rampSideRailGeo, this.rampSideMat);
        rail.position.set(sx, 0.56, 0);
        rail.rotation.x = 0.145;
        g.add(rail);
      }

      // Glowing top lip beacons so player sees ramp from afar
      for (const sx of [-1.15, 1.15]) {
        const beacon = new THREE.Mesh(this.beaconGeo, this.beaconAmberMat);
        beacon.position.set(sx, 1.05, -3.15);
        g.add(beacon);
      }
    } else if (kind === 'barrelRamp') {
      const isPos = barrelRollDir === 1;
      const deck = new THREE.Mesh(
        isPos ? this.barrelDeckPosGeo : this.barrelDeckNegGeo,
        this.barrelDeckMat,
      );
      g.add(deck);

      // Curved 3D neon edge tubes tracing the helical bank
      const highRail = new THREE.Mesh(
        isPos ? this.barrelRailPosHighGeo : this.barrelRailNegHighGeo,
        this.barrelHighRailMat,
      );
      g.add(highRail);

      const lowRail = new THREE.Mesh(
        isPos ? this.barrelRailPosLowGeo : this.barrelRailNegLowGeo,
        this.barrelLowRailMat,
      );
      g.add(lowRail);

      // Grounded brushed-steel structural support struts under the elevated twisted deck
      const tmp = new THREE.Vector3();
      const strutSpecs: Array<[number, number]> = [
        [0.58, 0.85 * barrelRollDir],
        [0.82, 0.88 * barrelRollDir],
        [0.98, 0.86 * barrelRollDir],
        [0.98, 0],
        [0.98, -0.82 * barrelRollDir],
      ];
      for (const [su, sv] of strutSpecs) {
        sampleBarrelDeckPoint(su, sv, barrelRollDir, tmp);
        const h = Math.max(0.25, tmp.y - 0.12);
        const strut = new THREE.Mesh(this.barrelStrutGeo, this.darkSteelMat);
        strut.scale.set(1, h, 1);
        strut.position.set(tmp.x, h * 0.5, tmp.z);
        g.add(strut);
      }

      // Glowing launch-lip beacons crowning both corners of the curled edge
      for (const bv of [-0.94, 0.94]) {
        sampleBarrelDeckPoint(1, bv, barrelRollDir, tmp);
        const beacon = new THREE.Mesh(this.beaconGeo, this.barrelBeaconMat);
        beacon.position.set(tmp.x, tmp.y + 0.2, tmp.z);
        g.add(beacon);
      }
    } else if (kind === 'slick') {
      const patch = new THREE.Mesh(this.slickPlaneGeo, this.slickMat);
      patch.position.set(0, 0.035, 0);
      g.add(patch);

      // Two warning cones framing entry to slick zone
      for (const sx of [-1.45, 1.45]) {
        const cone = this.createConeMesh();
        cone.position.set(sx, 0, 7.2);
        g.add(cone);
      }
    } else {
      // boostpad
      const pad = new THREE.Mesh(this.boostPlaneGeo, this.boostPadMat);
      pad.position.set(0, 0.04, 0);
      g.add(pad);

      for (const sx of [-1.4, 1.4]) {
        const rail = new THREE.Mesh(this.boostRailGeo, this.boostGlowMat);
        rail.position.set(sx, 0.06, 0);
        g.add(rail);
      }
    }

    // Freeze static child matrices once (only root event group moves)
    g.updateMatrixWorld(true);
    g.traverse((obj) => {
      if (obj !== g) {
        obj.matrixAutoUpdate = false;
      }
    });

    return g;
  }

  private acquireEventMesh(
    kind: RoadEventKind,
    barrelRollDir: 1 | -1 = 1,
  ): THREE.Group {
    const bucket =
      kind === 'barrelRamp' && barrelRollDir === -1
        ? this.barrelPoolNeg
        : this.eventPool[kind];
    if (bucket.length > 0) {
      const reused = bucket.pop()!;
      reused.visible = false;
      return reused;
    }
    const created = this.buildEventMesh(kind, barrelRollDir);
    created.visible = false;
    this.group.add(created);
    return created;
  }

  private configureSlickMesh(meshGroup: THREE.Group, isWide: boolean): void {
    const widthScale = isWide ? 1.68 : 1.0;
    const lenScale = isWide ? 1.12 : 1.0;
    const patch = meshGroup.children[0];
    if (patch) {
      patch.scale.set(widthScale, 1, lenScale);
      patch.updateMatrix();
    }
    const coneX = isWide ? 2.48 : 1.45;
    const coneZ = isWide ? 8.05 : 7.2;
    const coneLeft = meshGroup.children[1];
    const coneRight = meshGroup.children[2];
    if (coneLeft) {
      coneLeft.position.set(-coneX, 0, coneZ);
      coneLeft.updateMatrix();
    }
    if (coneRight) {
      coneRight.position.set(coneX, 0, coneZ);
      coneRight.updateMatrix();
    }
  }

  private releaseEventMesh(
    kind: RoadEventKind,
    meshGroup: THREE.Group,
    barrelRollDir: 1 | -1 = 1,
  ): void {
    meshGroup.visible = false;
    const bucket =
      kind === 'barrelRamp' && barrelRollDir === -1
        ? this.barrelPoolNeg
        : this.eventPool[kind];
    if (bucket.length < 4) {
      bucket.push(meshGroup);
    } else {
      this.group.remove(meshGroup);
    }
  }

  public reset(): void {
    for (const ev of this.events) {
      this.releaseEventMesh(ev.kind, ev.group, ev.barrelRollDir ?? 1);
    }
    this.events = [];
    this.nextSpawnS = 225;
    this.lastKind = null;
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public recenter(offset: THREE.Vector3): void {
    for (const ev of this.events) {
      ev.group.position.sub(offset);
    }
  }

  public isLaneBlockedNear(s: number, laneIndex: number): boolean {
    for (const ev of this.events) {
      if (ev.laneIndex === laneIndex && Math.abs(ev.s - s) < 22) {
        return true;
      }
    }
    return false;
  }

  public spawnAhead(maxS: number): void {
    const kinds: RoadEventKind[] = [
      'barrelRamp',
      'ramp',
      'boostpad',
      'roadwork',
      'slick',
    ];
    while (this.nextSpawnS < maxS) {
      if (this.events.length < 6) {
        // Make sure players see the signature curved 360° barrel-roll ramp early and regularly
        let kind: RoadEventKind;
        if (this.lastKind === null) {
          kind = 'barrelRamp';
        } else {
          const pool = kinds.filter((k) => k !== this.lastKind);
          kind = pool[Math.floor(Math.random() * pool.length)];
        }
        this.lastKind = kind;

        const laneIndex =
          this.events.length === 0 && this.nextSpawnS < 260
            ? Math.random() < 0.5
              ? 0
              : LANE_CENTERS.length - 1
            : Math.floor(Math.random() * LANE_CENTERS.length);
        let lateral = LANE_CENTERS[laneIndex];
        let barrelRollDir: 1 | -1 | undefined;
        let slickHalfWidth: number | undefined;
        let slickHalfLength: number | undefined;
        let slickSpanLabel: string | undefined;

        if (kind === 'barrelRamp') {
          this.barrelFlipToggle = !this.barrelFlipToggle;
          // Bank away from road edge when on outer lanes, alternate on center lane
          barrelRollDir =
            laneIndex === 0
              ? 1
              : laneIndex === LANE_CENTERS.length - 1
                ? -1
                : this.barrelFlipToggle
                  ? 1
                  : -1;
        } else if (kind === 'slick') {
          // ~45% of water puddles stretch wide across 1.5 lanes (staying cleanly inside asphalt)
          const isWidePuddle = Math.random() < 0.45;
          if (isWidePuddle) {
            const spillDir: 1 | -1 =
              laneIndex === 0
                ? 1
                : laneIndex === LANE_CENTERS.length - 1
                  ? -1
                  : Math.random() < 0.5
                    ? -1
                    : 1;
            lateral = LANE_CENTERS[laneIndex] + spillDir * 1.12;
            slickHalfWidth = 2.65;
            slickHalfLength = 8.6;
            slickSpanLabel =
              laneIndex === 0 || (laneIndex === 1 && spillDir === -1)
                ? 'Sol + Orta Şerit'
                : 'Orta + Sağ Şerit';
          } else {
            slickHalfWidth = 1.55;
            slickHalfLength = 7.8;
          }
        }

        const meshGroup = this.acquireEventMesh(kind, barrelRollDir ?? 1);
        if (kind === 'slick') {
          this.configureSlickMesh(meshGroup, (slickHalfWidth ?? 1.55) > 2.0);
        }

        this.events.push({
          id: this.nextEventId++,
          kind,
          s: this.nextSpawnS,
          laneIndex,
          lateral,
          barrelRollDir,
          slickHalfWidth,
          slickHalfLength,
          slickSpanLabel,
          triggered: false,
          passed: false,
          group: meshGroup,
        });
      }

      this.nextSpawnS += 135 + Math.random() * 75;
    }
  }

  public update(
    dt: number,
    road: RoadSystem,
    playerS: number,
    playerLateral: number,
    playerHeight: number,
    allowTriggers: boolean,
  ): {
    hits: RoadEventHitResult[];
    cleanRoadworkPasses: number;
    upcoming: UpcomingRoadEvent | null;
    barrelContact: BarrelRampContact;
  } {
    this.blinkPhase += dt * 7.5;
    const blinkIntensity = 1.4 + Math.max(0, Math.sin(this.blinkPhase)) * 2.6;
    this.beaconAmberMat.emissiveIntensity = blinkIntensity;
    this.barrelBeaconMat.emissiveIntensity =
      1.8 + Math.max(0, Math.sin(this.blinkPhase * 1.15 + 0.9)) * 2.4;
    this.boostGlowMat.emissiveIntensity =
      1.6 + (Math.sin(this.blinkPhase * 0.9) * 0.5 + 0.5) * 1.4;

    const hits: RoadEventHitResult[] = [];
    let cleanRoadworkPasses = 0;
    let closestUpcoming: UpcomingRoadEvent | null = null;
    let closestDist = Infinity;
    this.barrelContact.active = false;

    for (let i = this.events.length - 1; i >= 0; i--) {
      const ev = this.events[i];
      if (ev.s < playerS - 28) {
        this.releaseEventMesh(ev.kind, ev.group, ev.barrelRollDir ?? 1);
        this.events.splice(i, 1);
        continue;
      }

      if (road.sampleAtS(ev.s, _evSample)) {
        _evNegTangent.copy(_evSample.tangent).negate();
        _evBasis.makeBasis(_evSample.right, _evSample.normal, _evNegTangent);
        _evQuat.setFromRotationMatrix(_evBasis);

        ev.group.position
          .copy(_evSample.pos)
          .addScaledVector(_evSample.right, ev.lateral);
        ev.group.quaternion.copy(_evQuat);
        ev.group.visible = true;
      } else {
        ev.group.visible = false;
      }

      const distAhead = ev.s - playerS;
      if (distAhead > 12 && distAhead < 155 && distAhead < closestDist) {
        closestDist = distAhead;
        closestUpcoming = {
          kind: ev.kind,
          label: EVENT_LABELS[ev.kind],
          laneLabel: ev.slickSpanLabel ?? LANE_LABELS[ev.laneIndex] ?? 'Orta Şerit',
          distanceMeters: Math.round(distAhead),
        };
      }

      if (!allowTriggers || !ev.group.visible) continue;

      const latDist = Math.abs(playerLateral - ev.lateral);
      if (!ev.triggered) {
        if (ev.kind === 'roadwork') {
          if (Math.abs(distAhead) < 2.25 && latDist < 1.38) {
            ev.triggered = true;
            if (playerHeight > 0.85) {
              hits.push({
                kind: 'roadwork',
                eventId: ev.id,
                clearedAirborne: true,
              });
            } else {
              hits.push({
                kind: 'roadwork',
                eventId: ev.id,
                clearedAirborne: false,
              });
            }
          } else if (!ev.passed && distAhead < -3.5) {
            ev.passed = true;
            cleanRoadworkPasses++;
          }
        } else if (ev.kind === 'ramp') {
          if (
            distAhead < 2.5 &&
            distAhead > -2.6 &&
            latDist < 1.42 &&
            playerHeight < 0.45
          ) {
            ev.triggered = true;
            hits.push({ kind: 'ramp', eventId: ev.id });
          }
        } else if (ev.kind === 'barrelRamp') {
          const uRaw = (BARREL_RAMP_HALF_LEN - distAhead) / BARREL_RAMP_LEN;
          if (uRaw >= 0 && uRaw <= 1.32 && latDist < 1.58) {
            const dir = ev.barrelRollDir ?? 1;
            sampleBarrelRampSurface(uRaw, dir, this.barrelContact);
            if (playerHeight <= this.barrelContact.height + 0.7) {
              if (uRaw >= 0.86) {
                ev.triggered = true;
                hits.push({
                  kind: 'barrelRamp',
                  eventId: ev.id,
                  barrelRollDir: dir,
                  launchHeight: this.barrelContact.height,
                  launchRoll: this.barrelContact.rollAngle,
                  launchPitch: this.barrelContact.pitchAngle,
                });
                this.barrelContact.active = false;
              }
            } else {
              this.barrelContact.active = false;
            }
          }
        } else if (ev.kind === 'slick') {
          const halfLen = ev.slickHalfLength ?? 7.8;
          const halfWid = ev.slickHalfWidth ?? 1.55;
          if (
            Math.abs(distAhead) < halfLen &&
            latDist < halfWid &&
            playerHeight < 0.35
          ) {
            ev.triggered = true;
            hits.push({ kind: 'slick', eventId: ev.id });
          }
        } else if (ev.kind === 'boostpad') {
          if (Math.abs(distAhead) < 5.6 && latDist < 1.48 && playerHeight < 0.4) {
            ev.triggered = true;
            hits.push({ kind: 'boostpad', eventId: ev.id });
          }
        }
      }
    }

    return {
      hits,
      cleanRoadworkPasses,
      upcoming: closestUpcoming,
      barrelContact: this.barrelContact,
    };
  }

  public dispose(): void {
    this.reset();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
