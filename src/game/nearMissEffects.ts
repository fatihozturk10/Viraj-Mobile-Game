import * as THREE from 'three';

const _fwdVec = new THREE.Vector3();

const HELIX_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HELIX_FRAGMENT_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uOpacity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    // Traveling luminous slipstream pulse shooting front-to-back along the 3D corkscrew
    float head = mix(-0.18, 1.28, uProgress);
    float distBehind = head - vUv.x;
    float pulse = smoothstep(-0.08, 0.04, distBehind) * smoothstep(0.68, 0.02, distBehind);

    // Sharp glowing filament core across the ribbon width
    float edgeMask = 1.0 - abs(vUv.y * 2.0 - 1.0);
    float core = pow(clamp(edgeMask, 0.0, 1.0), 1.65);
    float hotCore = pow(clamp(edgeMask, 0.0, 1.0), 5.5);

    // Subtle longitudinal high-speed flutter striations
    float flicker = 0.82 + 0.18 * sin(vUv.x * 38.0 - uProgress * 28.0);

    vec3 col = mix(uColorA, uColorB, smoothstep(0.0, 0.55, distBehind));
    col = mix(col, vec3(1.0), hotCore * 0.85);

    float alpha = pulse * core * flicker * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const GROUND_CHEVRON_FRAGMENT_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uOpacity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    // Angled supersonic V-chevron sweeping along the asphalt between both cars' wheels
    float lat = abs(vUv.x * 2.0 - 1.0);
    float sweepPos = vUv.y - lat * 0.42;
    float waveFront = mix(-0.22, 1.22, uProgress);
    float d = waveFront - sweepPos;

    float mainBand = smoothstep(-0.06, 0.02, d) * smoothstep(0.32, 0.01, d);
    float secondBand = smoothstep(0.14, 0.2, d) * smoothstep(0.46, 0.2, d) * 0.52;

    float sideFade = smoothstep(1.0, 0.35, lat);
    float lenFade = smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.72, vUv.y);

    float intensity = (mainBand + secondBand) * sideFade * lenFade;
    vec3 col = mix(uColorB, uColorA, clamp(mainBand * 1.4, 0.0, 1.0));
    col = mix(col, vec3(1.0), smoothstep(0.65, 1.0, mainBand) * 0.75);

    float alpha = intensity * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

interface HelixMaterialUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uProgress: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
  uColorA: THREE.IUniform<THREE.Color>;
  uColorB: THREE.IUniform<THREE.Color>;
}

interface NearMissSideRig {
  side: -1 | 1;
  group: THREE.Group;
  vortexPivot: THREE.Group;
  helixMeshA: THREE.Mesh;
  helixMeshB: THREE.Mesh;
  helixMatA: THREE.ShaderMaterial;
  helixMatB: THREE.ShaderMaterial;
  helixUniformsA: HelixMaterialUniforms;
  helixUniformsB: HelixMaterialUniforms;
  arcGeoA: THREE.BufferGeometry;
  arcGeoB: THREE.BufferGeometry;
  arcMeshA: THREE.Mesh;
  arcMeshB: THREE.Mesh;
  arcMatA: THREE.MeshBasicMaterial;
  arcMatB: THREE.MeshBasicMaterial;
  groundMesh: THREE.Mesh;
  groundMat: THREE.ShaderMaterial;
  groundUniforms: HelixMaterialUniforms;
  motesGeo: THREE.BufferGeometry;
  motesPositions: Float32Array;
  motesSeeds: Float32Array;
  motesMat: THREE.PointsMaterial;
  motesPoints: THREE.Points;
  badgeSprite: THREE.Sprite;
  badgeMat: THREE.SpriteMaterial;
  badgeCanvas: HTMLCanvasElement;
  badgeCtx: CanvasRenderingContext2D | null;
  badgeTexture: THREE.CanvasTexture;
  active: boolean;
  life: number;
  maxLife: number;
  isOncoming: boolean;
  gapMidX: number;
  gapSpanX: number;
  arcPhaseSeed: number;
}

interface FloatingActionRig {
  kind: 'boom' | 'takla';
  sprite: THREE.Sprite;
  spriteMat: THREE.SpriteMaterial;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  texture: THREE.CanvasTexture;
  burstSprite: THREE.Sprite;
  burstMat: THREE.SpriteMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  sideOffset: number;
}

interface StreetTextStyle {
  text: string;
  fontSize: number;
  faceTop: string;
  faceMid: string;
  faceBottom: string;
  extrudeAccent: string;
  slashColor: string;
  accentStyle: 'slashes' | 'shards' | 'arc';
}

const ARC_SEGMENTS = 10;
const MOTE_COUNT = 22;

/** Builds a true 3D helical slipstream ribbon spiraling along the Z axis */
function createHelixRibbonGeometry(
  length: number,
  turns: number,
  radiusStart: number,
  radiusEnd: number,
  ribbonWidth: number,
  phaseOffset: number,
  segments = 56,
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const z = -length * 0.42 + t * length;
    const angle = phaseOffset + t * Math.PI * 2 * turns;
    const r = radiusStart + (radiusEnd - radiusStart) * t;
    // Taper ribbon width at nose and tail for sleek aerodynamic look
    const halfW = ribbonWidth * 0.5 * Math.sin(t * Math.PI);

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const cx = cosA * r;
    const cy = sinA * r * 1.18; // slightly taller oval matching car door height

    // Ribbon normal points radially outward so it catches view from chase & side angles
    const vx0 = cx - cosA * halfW;
    const vy0 = cy - sinA * halfW;
    const vx1 = cx + cosA * halfW;
    const vy1 = cy + sinA * halfW;

    const base = i * 6;
    positions[base] = vx0;
    positions[base + 1] = vy0;
    positions[base + 2] = z;
    positions[base + 3] = vx1;
    positions[base + 4] = vy1;
    positions[base + 5] = z;

    const uvBase = i * 4;
    uvs[uvBase] = t;
    uvs[uvBase + 1] = 0;
    uvs[uvBase + 2] = t;
    uvs[uvBase + 3] = 1;

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Pre-allocates a jagged electric/kinetic discharge ribbon bridging across the gap between both cars */
function createStaticArcGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array((ARC_SEGMENTS + 1) * 2 * 3);
  const indices: number[] = [];
  for (let i = 0; i < ARC_SEGMENTS; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

/** Updates jagged 3D lightning-arc ribbon vertices in-place (zero allocations) */
function updateStaticArcVertices(
  geo: THREE.BufferGeometry,
  side: -1 | 1,
  innerX: number,
  outerX: number,
  baseY: number,
  baseZ: number,
  sweepZ: number,
  width: number,
  seed: number,
): void {
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;

  for (let i = 0; i <= ARC_SEGMENTS; i++) {
    const t = i / ARC_SEGMENTS;
    const envelope = Math.sin(t * Math.PI);
    const x = side * THREE.MathUtils.lerp(innerX, outerX, t);

    // Deterministic sharp zigzag jaggedness across the air gap
    const j1 = Math.sin(t * 23.7 + seed * 11.3) * 0.22;
    const j2 = Math.cos(t * 41.1 + seed * 5.7) * 0.14;
    const y = baseY + (j1 + j2 * 0.6) * envelope;
    // Slight backward aerodynamic bow in the middle of the gap
    const z = baseZ + envelope * sweepZ + j2 * 0.9 * envelope;

    const halfW = width * (0.35 + 0.65 * envelope);
    const base = i * 6;
    arr[base] = x;
    arr[base + 1] = y - halfW;
    arr[base + 2] = z;
    arr[base + 3] = x;
    arr[base + 4] = y + halfW;
    arr[base + 5] = z;
  }

  posAttr.needsUpdate = true;
}

function createSparkMoteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0.0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.75, 'rgba(255,255,255,0.2)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createShockRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const cx = 128;
    const cy = 128;

    const grad = ctx.createRadialGradient(cx, cy, 42, cx, cy, 122);
    grad.addColorStop(0.0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.08)');
    grad.addColorStop(0.76, 'rgba(255,255,255,0.92)');
    grad.addColorStop(0.84, 'rgba(255,255,255,1)');
    grad.addColorStop(0.93, 'rgba(255,255,255,0.32)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 122, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp high-DPI Underground street-tuner 3D extruded typography (no background card,
 * true geometric shear, stepped solid 3D extrusion, split chrome-horizon face,
 * and sharp kinetic street-decal accents).
 */
function drawUndergroundStreetText(
  ctx: CanvasRenderingContext2D,
  style: StreetTextStyle,
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.52;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(1, 0, -0.23, 1, 0, 0);

  ctx.font = `400 ${style.fontSize}px "Russo One", "Chakra Petch", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 2.5;

  const textWidth = ctx.measureText(style.text).width;

  if (style.accentStyle === 'slashes') {
    const startX = -textWidth * 0.5 - 38;
    ctx.fillStyle = style.slashColor;
    for (let i = 0; i < 2; i++) {
      const sx = startX + i * 16;
      ctx.fillRect(sx, -style.fontSize * 0.34, 8, style.fontSize * 0.68);
    }
  } else if (style.accentStyle === 'shards') {
    ctx.fillStyle = style.slashColor;
    const edge = textWidth * 0.5 + 16;
    const shards: Array<[number, number, number, number]> = [
      [-edge - 34, -28, 30, 8],
      [-edge - 24, 16, 22, 6],
      [edge + 4, -24, 32, 8],
      [edge + 6, 18, 24, 6],
    ];
    for (const [sx, sy, sw, sh] of shards) {
      ctx.fillRect(sx, sy, sw, sh);
    }
  } else if (style.accentStyle === 'arc') {
    ctx.strokeStyle = style.slashColor;
    ctx.lineWidth = 6;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(-textWidth * 0.44, -style.fontSize * 0.48);
    ctx.quadraticCurveTo(
      0,
      -style.fontSize * 0.72,
      textWidth * 0.46,
      -style.fontSize * 0.44,
    );
    ctx.stroke();
  }

  const depthSteps = 7;
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#05070c';
  ctx.fillStyle = '#05070c';
  for (let d = depthSteps; d >= 2; d--) {
    const ox = d * 1.45;
    const oy = d * 1.85;
    ctx.strokeText(style.text, ox, oy);
    ctx.fillText(style.text, ox, oy);
  }

  ctx.fillStyle = style.extrudeAccent;
  ctx.strokeStyle = style.extrudeAccent;
  ctx.lineWidth = 3.5;
  ctx.strokeText(style.text, 3.2, 4.0);
  ctx.fillText(style.text, 3.2, 4.0);

  const halfH = style.fontSize * 0.44;
  const faceGrad = ctx.createLinearGradient(0, -halfH, 0, halfH);
  faceGrad.addColorStop(0.0, style.faceTop);
  faceGrad.addColorStop(0.49, style.faceMid);
  faceGrad.addColorStop(0.52, style.faceBottom);
  faceGrad.addColorStop(1.0, style.faceBottom);

  ctx.lineWidth = 4.2;
  ctx.strokeStyle = '#07090f';
  ctx.strokeText(style.text, 0, 0);

  ctx.fillStyle = faceGrad;
  ctx.fillText(style.text, 0, 0);

  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.strokeText(style.text, 0, -0.8);

  ctx.restore();
}

function drawNearMissText(
  ctx: CanvasRenderingContext2D,
  isOncoming: boolean,
): void {
  drawUndergroundStreetText(
    ctx,
    isOncoming
      ? {
          text: 'TERS MAKAS!',
          fontSize: 66,
          faceTop: '#ffffff',
          faceMid: '#f8fafc',
          faceBottom: '#ffd6de',
          extrudeAccent: '#ff1744',
          slashColor: '#ff1744',
          accentStyle: 'slashes',
        }
      : {
          text: 'YAKIN GEÇİŞ',
          fontSize: 66,
          faceTop: '#ffffff',
          faceMid: '#f1f5f9',
          faceBottom: '#d9ff00',
          extrudeAccent: '#00e5ff',
          slashColor: '#d9ff00',
          accentStyle: 'slashes',
        },
  );
}

function drawActionText(
  ctx: CanvasRenderingContext2D,
  kind: 'boom' | 'takla',
): void {
  drawUndergroundStreetText(
    ctx,
    kind === 'boom'
      ? {
          text: 'BOOOM!',
          fontSize: 94,
          faceTop: '#ffffff',
          faceMid: '#fef08a',
          faceBottom: '#ff9500',
          extrudeAccent: '#ff2400',
          slashColor: '#ff5500',
          accentStyle: 'shards',
        }
      : {
          text: 'TAKLA!',
          fontSize: 88,
          faceTop: '#ffffff',
          faceMid: '#e0fbff',
          faceBottom: '#00f0ff',
          extrudeAccent: '#d9ff00',
          slashColor: '#d9ff00',
          accentStyle: 'arc',
        },
  );
}

export class NearMissSideEffects {
  public readonly root = new THREE.Group();

  private readonly sideAnchor = new THREE.Group();
  private readonly actionGroup = new THREE.Group();
  private readonly helixGeoA: THREE.BufferGeometry;
  private readonly helixGeoB: THREE.BufferGeometry;
  private readonly groundChevronGeo: THREE.PlaneGeometry;
  private readonly shockTexture: THREE.CanvasTexture;
  private readonly sparkMoteTexture: THREE.CanvasTexture;
  private readonly rigs: [NearMissSideRig, NearMissSideRig];
  private readonly actionRigs: [FloatingActionRig, FloatingActionRig];
  private disposed = false;

  constructor() {
    this.root.frustumCulled = false;
    this.sideAnchor.frustumCulled = false;
    this.actionGroup.frustumCulled = false;
    this.root.add(this.sideAnchor);
    this.root.add(this.actionGroup);

    this.shockTexture = createShockRingTexture();
    this.sparkMoteTexture = createSparkMoteTexture();

    // Twin intertwined 3D aerodynamic corkscrew ribbons spiraling through the air gap
    this.helixGeoA = createHelixRibbonGeometry(5.6, 2.35, 0.14, 0.56, 0.24, 0);
    this.helixGeoB = createHelixRibbonGeometry(5.6, 2.35, 0.14, 0.56, 0.16, Math.PI);

    // Asphalt-hugging supersonic V-chevron shockwave plane in the wheel gap
    this.groundChevronGeo = new THREE.PlaneGeometry(1.45, 5.4);
    this.groundChevronGeo.rotateX(-Math.PI * 0.5);

    this.rigs = [this.createSideRig(-1), this.createSideRig(1)];
    this.actionRigs = [
      this.createActionRig('boom'),
      this.createActionRig('takla'),
    ];

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (this.disposed) return;
        for (const a of this.actionRigs) {
          if (a.ctx) {
            drawActionText(a.ctx, a.kind);
            a.texture.needsUpdate = true;
          }
        }
      });
    }
  }

  private createActionRig(kind: 'boom' | 'takla'): FloatingActionRig {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 224;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawActionText(ctx, kind);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;

    const spriteMat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.visible = false;
    sprite.frustumCulled = false;
    sprite.renderOrder = 16;
    this.actionGroup.add(sprite);

    const burstMat = new THREE.SpriteMaterial({
      color: kind === 'boom' ? 0xff4500 : 0x00e5ff,
      map: this.shockTexture,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    const burstSprite = new THREE.Sprite(burstMat);
    burstSprite.visible = false;
    burstSprite.frustumCulled = false;
    burstSprite.renderOrder = 15;
    this.actionGroup.add(burstSprite);

    return {
      kind,
      sprite,
      spriteMat,
      canvas,
      ctx,
      texture,
      burstSprite,
      burstMat,
      active: false,
      life: 0,
      maxLife: kind === 'boom' ? 0.54 : 0.62,
      sideOffset: 0,
    };
  }

  private createSideRig(side: -1 | 1): NearMissSideRig {
    const group = new THREE.Group();
    group.visible = false;
    group.frustumCulled = false;

    const vortexPivot = new THREE.Group();
    vortexPivot.frustumCulled = false;
    group.add(vortexPivot);

    // 1. Twin 3D Helical Slipstream Vortex Ribbons
    const helixUniformsA: HelixMaterialUniforms = {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: new THREE.Color(0x00e5ff) },
      uColorB: { value: new THREE.Color(0xd9ff00) },
    };
    const helixMatA = new THREE.ShaderMaterial({
      uniforms: helixUniformsA,
      vertexShader: HELIX_VERTEX_SHADER,
      fragmentShader: HELIX_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const helixMeshA = new THREE.Mesh(this.helixGeoA, helixMatA);
    helixMeshA.frustumCulled = false;
    helixMeshA.renderOrder = 9;
    vortexPivot.add(helixMeshA);

    const helixUniformsB: HelixMaterialUniforms = {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: new THREE.Color(0xffffff) },
      uColorB: { value: new THREE.Color(0x00e5ff) },
    };
    const helixMatB = new THREE.ShaderMaterial({
      uniforms: helixUniformsB,
      vertexShader: HELIX_VERTEX_SHADER,
      fragmentShader: HELIX_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const helixMeshB = new THREE.Mesh(this.helixGeoB, helixMatB);
    helixMeshB.frustumCulled = false;
    helixMeshB.renderOrder = 10;
    vortexPivot.add(helixMeshB);

    // 2. Twin High-Voltage Static-Discharge Arcs snapping across the gap between both cars
    const arcGeoA = createStaticArcGeometry();
    const arcMatA = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const arcMeshA = new THREE.Mesh(arcGeoA, arcMatA);
    arcMeshA.frustumCulled = false;
    arcMeshA.renderOrder = 12;
    group.add(arcMeshA);

    const arcGeoB = createStaticArcGeometry();
    const arcMatB = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const arcMeshB = new THREE.Mesh(arcGeoB, arcMatB);
    arcMeshB.frustumCulled = false;
    arcMeshB.renderOrder = 11;
    group.add(arcMeshB);

    // 3. Asphalt-Hugging Ground-Effect Shock Chevron right between the tires
    const groundUniforms: HelixMaterialUniforms = {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: new THREE.Color(0x00e5ff) },
      uColorB: { value: new THREE.Color(0xd9ff00) },
    };
    const groundMat = new THREE.ShaderMaterial({
      uniforms: groundUniforms,
      vertexShader: HELIX_VERTEX_SHADER,
      fragmentShader: GROUND_CHEVRON_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const groundMesh = new THREE.Mesh(this.groundChevronGeo, groundMat);
    groundMesh.frustumCulled = false;
    groundMesh.renderOrder = 7;
    group.add(groundMesh);

    // 4. Swirling Ionized Wake Motes spiraling through the gap
    const motesGeo = new THREE.BufferGeometry();
    const motesPositions = new Float32Array(MOTE_COUNT * 3);
    const motesSeeds = new Float32Array(MOTE_COUNT * 3);
    for (let i = 0; i < MOTE_COUNT; i++) {
      motesSeeds[i * 3] = (i / MOTE_COUNT) * Math.PI * 2; // start angle
      motesSeeds[i * 3 + 1] = 0.25 + (i % 5) * 0.17; // radius scale
      motesSeeds[i * 3 + 2] = (i / MOTE_COUNT) * 0.85; // longitudinal stagger
    }
    motesGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(motesPositions, 3),
    );
    const motesMat = new THREE.PointsMaterial({
      color: 0xd9ff00,
      map: this.sparkMoteTexture,
      size: 0.24,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const motesPoints = new THREE.Points(motesGeo, motesMat);
    motesPoints.frustumCulled = false;
    motesPoints.renderOrder = 11;
    group.add(motesPoints);

    // 5. Crisp Underground Floating Side Text Sprite ("YAKIN GEÇİŞ" / "TERS MAKAS!")
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 768;
    badgeCanvas.height = 224;
    const badgeCtx = badgeCanvas.getContext('2d');
    const badgeTexture = new THREE.CanvasTexture(badgeCanvas);
    badgeTexture.colorSpace = THREE.SRGBColorSpace;

    const badgeMat = new THREE.SpriteMaterial({
      map: badgeTexture,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    const badgeSprite = new THREE.Sprite(badgeMat);
    badgeSprite.frustumCulled = false;
    badgeSprite.renderOrder = 14;
    group.add(badgeSprite);

    this.sideAnchor.add(group);

    return {
      side,
      group,
      vortexPivot,
      helixMeshA,
      helixMeshB,
      helixMatA,
      helixMatB,
      helixUniformsA,
      helixUniformsB,
      arcGeoA,
      arcGeoB,
      arcMeshA,
      arcMeshB,
      arcMatA,
      arcMatB,
      groundMesh,
      groundMat,
      groundUniforms,
      motesGeo,
      motesPositions,
      motesSeeds,
      motesMat,
      motesPoints,
      badgeSprite,
      badgeMat,
      badgeCanvas,
      badgeCtx,
      badgeTexture,
      active: false,
      life: 0,
      maxLife: 0.48,
      isOncoming: false,
      gapMidX: 1.28,
      gapSpanX: 0.72,
      arcPhaseSeed: 1,
    };
  }

  public trigger(
    side: -1 | 1,
    _bonus: number,
    _multiplier: number,
    isOncoming: boolean,
    gapMidMeters = 1.28,
  ): void {
    const rig = side < 0 ? this.rigs[0] : this.rigs[1];
    rig.active = true;
    rig.life = 0;
    rig.maxLife = isOncoming ? 0.56 : 0.48;
    rig.isOncoming = isOncoming;
    rig.gapMidX = THREE.MathUtils.clamp(gapMidMeters, 1.02, 1.85);
    rig.gapSpanX = Math.max(0.32, (rig.gapMidX - 0.88) * 2.0);
    rig.arcPhaseSeed = Math.random() * 100;
    rig.group.visible = true;

    if (isOncoming) {
      rig.helixUniformsA.uColorA.value.setHex(0xff1744);
      rig.helixUniformsA.uColorB.value.setHex(0xff9100);
      rig.helixUniformsB.uColorA.value.setHex(0xffffff);
      rig.helixUniformsB.uColorB.value.setHex(0xff2e63);
      rig.arcMatA.color.setHex(0xfff1f2);
      rig.arcMatB.color.setHex(0xff1744);
      rig.groundUniforms.uColorA.value.setHex(0xff1744);
      rig.groundUniforms.uColorB.value.setHex(0xff7b00);
      rig.motesMat.color.setHex(0xff5252);
    } else {
      rig.helixUniformsA.uColorA.value.setHex(0x00e5ff);
      rig.helixUniformsA.uColorB.value.setHex(0xd9ff00);
      rig.helixUniformsB.uColorA.value.setHex(0xffffff);
      rig.helixUniformsB.uColorB.value.setHex(0x00e5ff);
      rig.arcMatA.color.setHex(0xffffff);
      rig.arcMatB.color.setHex(0x00f0ff);
      rig.groundUniforms.uColorA.value.setHex(0x00f0ff);
      rig.groundUniforms.uColorB.value.setHex(0xd9ff00);
      rig.motesMat.color.setHex(0xd9ff00);
    }

    if (rig.badgeCtx) {
      drawNearMissText(rig.badgeCtx, isOncoming);
      rig.badgeTexture.needsUpdate = true;
    }
  }

  public triggerBoom(sideBias = 0): void {
    const rig = this.actionRigs[0];
    rig.active = true;
    rig.life = 0;
    rig.maxLife = 0.54;
    rig.sideOffset = sideBias;
    rig.sprite.visible = true;
    rig.burstSprite.visible = true;
  }

  public triggerTakla(dir: -1 | 1 = 1): void {
    const rig = this.actionRigs[1];
    rig.active = true;
    rig.life = 0;
    rig.maxLife = 0.62;
    rig.sideOffset = dir * 0.32;
    rig.sprite.visible = true;
    rig.burstSprite.visible = true;
  }

  public update(
    dt: number,
    anchorPos: THREE.Vector3,
    anchorQuat: THREE.Quaternion,
    cockpitOrHood: boolean,
  ): void {
    this.root.position.copy(anchorPos);
    this.sideAnchor.quaternion.copy(anchorQuat);

    for (let i = 0; i < this.rigs.length; i++) {
      const rig = this.rigs[i];
      if (!rig.active) continue;

      rig.life += dt;
      if (rig.life >= rig.maxLife) {
        rig.active = false;
        rig.group.visible = false;
        continue;
      }

      const t = rig.life / rig.maxLife;
      const s = rig.side;
      const gapCenter = cockpitOrHood
        ? Math.min(1.18, rig.gapMidX * 0.88)
        : rig.gapMidX;

      // === 1. 3D Double-Helix Aerodynamic Vortex Spinning Between Both Cars ===
      const vortexT = Math.min(1, t / 0.88);
      const vortexEase = 1 - Math.pow(1 - vortexT, 2.0);
      const vortexFade =
        vortexT < 0.1
          ? vortexT / 0.1
          : Math.max(0, 1 - Math.pow((vortexT - 0.1) / 0.9, 1.5));

      rig.vortexPivot.position.set(
        s * (gapCenter + vortexEase * 0.18),
        0.64,
        THREE.MathUtils.lerp(cockpitOrHood ? -0.95 : -0.35, 1.85, vortexEase),
      );
      // Spin opposite directions on left vs right pass like real Karman shear vortices
      rig.vortexPivot.rotation.z = s * (-vortexEase * Math.PI * 3.6);
      const radialExpand = 0.72 + vortexEase * 0.62;
      rig.vortexPivot.scale.set(radialExpand, radialExpand, 0.88 + vortexEase * 0.32);

      rig.helixUniformsA.uProgress.value = vortexEase;
      rig.helixUniformsA.uOpacity.value = vortexFade * (rig.isOncoming ? 0.96 : 0.92);
      rig.helixUniformsB.uProgress.value = Math.min(1, vortexEase * 1.12);
      rig.helixUniformsB.uOpacity.value = vortexFade * 0.78;

      // === 2. High-Voltage Static-Discharge Arcs Snapping Across the Door Gap ===
      const arcT = Math.min(1, t / 0.52);
      const arcVisible = t < 0.54;
      rig.arcMeshA.visible = arcVisible;
      rig.arcMeshB.visible = arcVisible;
      if (arcVisible) {
        // Strobe/snap double-crack flicker like real static plasma discharging across air
        const snapPulse =
          arcT < 0.38
            ? 1.0
            : arcT < 0.52
              ? 0.25
              : arcT < 0.78
                ? 0.92
                : Math.max(0, 1 - (arcT - 0.78) / 0.22);
        const stepSeed = rig.arcPhaseSeed + Math.floor(rig.life * 32) * 3.7;
        const innerDoorX = cockpitOrHood ? 0.82 : 0.9;
        const outerCarX = Math.max(
          innerDoorX + 0.45,
          gapCenter * 2 - 0.86 + arcT * 0.45,
        );
        const arcZ = THREE.MathUtils.lerp(cockpitOrHood ? -1.45 : -0.9, 2.35, arcT);

        updateStaticArcVertices(
          rig.arcGeoA,
          s,
          innerDoorX,
          outerCarX,
          0.74,
          arcZ,
          0.55 + arcT * 0.7,
          0.065 * (1 - arcT * 0.45),
          stepSeed,
        );
        updateStaticArcVertices(
          rig.arcGeoB,
          s,
          innerDoorX,
          outerCarX,
          0.44,
          arcZ + 0.55,
          0.45 + arcT * 0.65,
          0.095 * (1 - arcT * 0.35),
          stepSeed + 19.4,
        );
        rig.arcMatA.opacity = snapPulse * 0.98;
        rig.arcMatB.opacity = snapPulse * 0.84;
      }

      // === 3. Asphalt-Hugging Supersonic Ground-Effect Chevron Wave ===
      const groundT = Math.min(1, t / 0.78);
      const groundFade =
        groundT < 0.1
          ? groundT / 0.1
          : Math.max(0, 1 - Math.pow((groundT - 0.1) / 0.9, 1.45));
      rig.groundMesh.position.set(
        s * gapCenter,
        0.07,
        THREE.MathUtils.lerp(cockpitOrHood ? -1.1 : -0.45, 1.9, groundT),
      );
      rig.groundMesh.scale.set(
        Math.max(0.75, rig.gapSpanX * 1.15) * (0.85 + groundT * 0.45),
        1,
        1.0 + groundT * 0.28,
      );
      rig.groundUniforms.uProgress.value = groundT;
      rig.groundUniforms.uOpacity.value = groundFade * 0.88;

      // === 4. Swirling Ionized Wake Motes Inside the Gap Vortex ===
      const motesPos = rig.motesPositions;
      const seeds = rig.motesSeeds;
      for (let m = 0; m < MOTE_COUNT; m++) {
        const baseAngle = seeds[m * 3];
        const radScale = seeds[m * 3 + 1];
        const stagger = seeds[m * 3 + 2];
        const mt = Math.max(0, Math.min(1, t * 1.35 - stagger * 0.35));
        const angle = baseAngle + s * (-mt * Math.PI * 4.5);
        const r = (0.16 + mt * 0.68) * radScale;
        motesPos[m * 3] = s * gapCenter + Math.cos(angle) * r;
        motesPos[m * 3 + 1] = Math.max(0.08, 0.58 + Math.sin(angle) * r * 1.15);
        motesPos[m * 3 + 2] = THREE.MathUtils.lerp(
          cockpitOrHood ? -1.6 : -1.25,
          3.95,
          mt,
        );
      }
      (rig.motesGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate =
        true;
      rig.motesMat.opacity = vortexFade * 0.95;

      // === 5. Snappy Underground Floating Side Text ("YAKIN GEÇİŞ" / "TERS MAKAS!") ===
      const popIn =
        t < 0.14
          ? THREE.MathUtils.lerp(0.52, 1.14, t / 0.14)
          : t < 0.28
            ? THREE.MathUtils.lerp(1.14, 1.0, (t - 0.14) / 0.14)
            : 1.0;
      const badgeOpacity =
        t < 0.1
          ? t / 0.1
          : t < 0.56
            ? 1.0
            : Math.max(0, 1 - (t - 0.56) / 0.44);

      if (cockpitOrHood) {
        rig.badgeSprite.position.set(
          s * (1.06 + t * 0.24),
          1.12 + t * 0.24,
          -2.15 + t * 0.15,
        );
        const sc = 0.94 * popIn;
        rig.badgeSprite.scale.set(sc * 1.78, sc * 0.52, 1);
      } else {
        rig.badgeSprite.position.set(
          s * (1.72 + t * 0.36),
          1.18 + Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5) * 0.52,
          0.12 + t * 0.55,
        );
        const sc = 1.2 * popIn;
        rig.badgeSprite.scale.set(sc * 2.12, sc * 0.62, 1);
      }
      rig.badgeMat.opacity = badgeOpacity;
    }

    // Update world-upright Underground floating action texts ("BOOOM!" & "TAKLA!")
    for (let i = 0; i < this.actionRigs.length; i++) {
      const a = this.actionRigs[i];
      if (!a.active) continue;

      a.life += dt;
      if (a.life >= a.maxLife) {
        a.active = false;
        a.sprite.visible = false;
        a.burstSprite.visible = false;
        continue;
      }

      const t = a.life / a.maxLife;
      const isBoom = a.kind === 'boom';

      const popScale =
        t < 0.13
          ? THREE.MathUtils.lerp(0.38, isBoom ? 1.3 : 1.18, t / 0.13)
          : t < 0.28
            ? THREE.MathUtils.lerp(isBoom ? 1.3 : 1.18, 1.02, (t - 0.13) / 0.15)
            : 1.02 + (t - 0.28) * 0.08;

      const opacity =
        t < 0.09
          ? t / 0.09
          : t < 0.56
            ? 1.0
            : Math.max(0, 1 - (t - 0.56) / 0.44);

      const jitterX =
        isBoom && t < 0.22 ? (Math.random() - 0.5) * 0.16 * (1 - t / 0.22) : 0;
      const jitterY =
        isBoom && t < 0.22 ? (Math.random() - 0.5) * 0.12 * (1 - t / 0.22) : 0;

      if (cockpitOrHood) {
        _fwdVec.set(0, 0, -1).applyQuaternion(anchorQuat);
        const dist = isBoom ? 2.6 : 2.85;
        const yOff = (isBoom ? 1.46 : 1.62) + t * 0.3 + jitterY;
        a.sprite.position.set(
          _fwdVec.x * dist + jitterX,
          yOff,
          _fwdVec.z * dist,
        );
        const sc = (isBoom ? 1.12 : 1.04) * popScale;
        a.sprite.scale.set(sc * 1.98, sc * 0.58, 1);
      } else {
        const baseY = isBoom ? 1.72 : 1.96;
        const riseY = Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * 0.72;
        const lateralShift = a.sideOffset * (0.58 + t * 0.42) + jitterX;
        a.sprite.position.set(lateralShift, baseY + riseY + jitterY, 0);
        const sc = (isBoom ? 1.48 : 1.36) * popScale;
        a.sprite.scale.set(sc * 2.24, sc * 0.65, 1);
      }
      a.spriteMat.opacity = opacity;

      const burstT = Math.min(1, t / 0.55);
      const burstEase = 1 - Math.pow(1 - burstT, 2.3);
      const burstFade =
        burstT < 0.12
          ? burstT / 0.12
          : Math.max(0, 1 - Math.pow((burstT - 0.12) / 0.88, 1.5));
      a.burstSprite.position.copy(a.sprite.position);
      const burstSize = (isBoom ? 0.95 : 0.8) + burstEase * (isBoom ? 2.2 : 1.75);
      a.burstSprite.scale.set(burstSize * 1.25, burstSize * 0.85, 1);
      a.burstMat.opacity = burstFade * (isBoom ? 0.74 : 0.6);
    }
  }

  public reset(): void {
    for (const rig of this.rigs) {
      rig.active = false;
      rig.life = 0;
      rig.group.visible = false;
    }
    for (const a of this.actionRigs) {
      a.active = false;
      a.life = 0;
      a.sprite.visible = false;
      a.burstSprite.visible = false;
    }
  }

  public recenter(offset: THREE.Vector3): void {
    this.root.position.sub(offset);
  }

  public dispose(): void {
    this.disposed = true;
    this.helixGeoA.dispose();
    this.helixGeoB.dispose();
    this.groundChevronGeo.dispose();
    this.shockTexture.dispose();
    this.sparkMoteTexture.dispose();
    for (const rig of this.rigs) {
      rig.helixMatA.dispose();
      rig.helixMatB.dispose();
      rig.arcGeoA.dispose();
      rig.arcGeoB.dispose();
      rig.arcMatA.dispose();
      rig.arcMatB.dispose();
      rig.groundMat.dispose();
      rig.motesGeo.dispose();
      rig.motesMat.dispose();
      rig.badgeMat.dispose();
      rig.badgeTexture.dispose();
    }
    for (const a of this.actionRigs) {
      a.spriteMat.dispose();
      a.texture.dispose();
      a.burstMat.dispose();
    }
  }
}
