import { LootRarity } from './storeCatalog';

const AUDIO_SETTINGS_KEY = 'viraj_audio_settings_v1';

interface CrateAudioBus {
  ctx: AudioContext;
  dryBus: GainNode;
  wetBus: GainNode;
  gainScale: number;
}

let sharedCtx: AudioContext | null = null;
let sharedDryBus: GainNode | null = null;
let sharedWetBus: GainNode | null = null;
let sharedTapeCurve: Float32Array<ArrayBuffer> | null = null;
let cachedPinkNoiseBuf: AudioBuffer | null = null;
let cachedWhiteNoiseBuf: AudioBuffer | null = null;
let cachedBrownNoiseBuf: AudioBuffer | null = null;

function readAudioSettings(): { muted: boolean; volume: number } {
  try {
    const raw = window.localStorage.getItem(AUDIO_SETTINGS_KEY);
    if (!raw) return { muted: false, volume: 0.85 };
    const parsed = JSON.parse(raw) as { muted?: boolean; sfxVolume?: number };
    const muted = Boolean(parsed.muted);
    const vol =
      typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
        ? Math.max(0, Math.min(1, parsed.sfxVolume))
        : 0.85;
    return { muted, volume: vol };
  } catch {
    return { muted: false, volume: 0.85 };
  }
}

function getTapeCurve(): Float32Array<ArrayBuffer> {
  if (sharedTapeCurve) return sharedTapeCurve;
  const samples = 1024;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const drive = 2.0;
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  sharedTapeCurve = curve;
  return curve;
}

/** Dry, tight concrete garage room impulse (realistic physical space, zero metallic ring) */
function createConcreteGarageImpulse(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const durationSec = 0.55;
  const length = Math.max(1, Math.floor(sr * durationSec));
  const ir = ctx.createBuffer(2, length, sr);

  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lp = 0;
    const earlyTaps =
      ch === 0
        ? [
            { t: 0.009, g: 0.28 },
            { t: 0.021, g: 0.17 },
            { t: 0.036, g: 0.1 },
          ]
        : [
            { t: 0.012, g: 0.26 },
            { t: 0.026, g: 0.15 },
            { t: 0.042, g: 0.09 },
          ];
    for (const tap of earlyTaps) {
      const idx = Math.floor(tap.t * sr);
      if (idx < length) data[idx] += tap.g;
    }

    for (let i = 0; i < length; i++) {
      const t = i / sr;
      const fadeIn = Math.min(1, t / 0.012);
      const decay = Math.exp(-t * 6.8);
      const white = Math.random() * 2 - 1;
      const alpha = Math.max(0.05, 0.28 - t * 0.35);
      lp = lp + alpha * (white - lp);
      data[i] += lp * fadeIn * decay * 0.34;
    }
  }
  return ir;
}

function getBus(): CrateAudioBus | null {
  if (typeof window === 'undefined') return null;
  const { muted, volume } = readAudioSettings();
  if (muted || volume <= 0.01) return null;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!sharedCtx) {
      sharedCtx = new AudioCtx();

      const lowShelf = sharedCtx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 110;
      lowShelf.gain.value = 3.8;

      const highShelf = sharedCtx.createBiquadFilter();
      highShelf.type = 'highshelf';
      highShelf.frequency.value = 5500;
      highShelf.gain.value = -1.5;

      const comp = sharedCtx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 4.0;
      comp.attack.value = 0.002;
      comp.release.value = 0.11;

      lowShelf.connect(highShelf);
      highShelf.connect(comp);
      comp.connect(sharedCtx.destination);

      const dry = sharedCtx.createGain();
      dry.gain.value = 1.0;
      dry.connect(lowShelf);
      sharedDryBus = dry;

      const wet = sharedCtx.createGain();
      wet.gain.value = 0.22;
      const wetHp = sharedCtx.createBiquadFilter();
      wetHp.type = 'highpass';
      wetHp.frequency.value = 180;
      const wetLp = sharedCtx.createBiquadFilter();
      wetLp.type = 'lowpass';
      wetLp.frequency.value = 2600;
      const convolver = sharedCtx.createConvolver();
      convolver.buffer = createConcreteGarageImpulse(sharedCtx);

      wet.connect(wetHp);
      wetHp.connect(wetLp);
      wetLp.connect(convolver);
      convolver.connect(lowShelf);
      sharedWetBus = wet;
    }

    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }

    if (!sharedDryBus || !sharedWetBus) return null;

    return {
      ctx: sharedCtx,
      dryBus: sharedDryBus,
      wetBus: sharedWetBus,
      gainScale: volume * 0.68,
    };
  } catch {
    return null;
  }
}

function routeToBus(
  node: AudioNode,
  bus: CrateAudioBus,
  reverbSend = 0.22,
): void {
  node.connect(bus.dryBus);
  if (reverbSend > 0.01) {
    const send = bus.ctx.createGain();
    send.gain.value = reverbSend;
    node.connect(send);
    send.connect(bus.wetBus);
  }
}

function getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedPinkNoiseBuf && cachedPinkNoiseBuf.sampleRate === ctx.sampleRate) {
    return cachedPinkNoiseBuf;
  }
  const len = Math.max(1, Math.floor(ctx.sampleRate * 1.6));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.14;
    b6 = w * 0.115926;
  }
  cachedPinkNoiseBuf = buffer;
  return buffer;
}

function getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (
    cachedWhiteNoiseBuf &&
    cachedWhiteNoiseBuf.sampleRate === ctx.sampleRate
  ) {
    return cachedWhiteNoiseBuf;
  }
  const len = Math.max(1, Math.floor(ctx.sampleRate * 1.2));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedWhiteNoiseBuf = buffer;
  return buffer;
}

function getBrownNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (
    cachedBrownNoiseBuf &&
    cachedBrownNoiseBuf.sampleRate === ctx.sampleRate
  ) {
    return cachedBrownNoiseBuf;
  }
  const len = Math.max(1, Math.floor(ctx.sampleRate * 1.6));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    last = (last + 0.045 * w) / 1.045;
    data[i] = Math.max(-1, Math.min(1, last * 3.8));
  }
  cachedBrownNoiseBuf = buffer;
  return buffer;
}

/**
 * Heavy, dead-damped iron/sheet-metal impact (concrete drop or steel lid hitting stop).
 * Uses low-Q damped resonances so it sounds like thick iron — NEVER rings like a bell.
 */
function triggerHeavyIronImpact(
  bus: CrateAudioBus,
  start: number,
  gainLevel: number,
  pitchScale = 1.0,
  weightSec = 0.15,
): void {
  const { ctx } = bus;

  // 1. Concrete floor / heavy box low-end thump
  const sub = ctx.createOscillator();
  const shaper = ctx.createWaveShaper();
  shaper.curve = getTapeCurve();
  const subLp = ctx.createBiquadFilter();
  subLp.type = 'lowpass';
  subLp.frequency.setValueAtTime(240, start);
  subLp.frequency.exponentialRampToValueAtTime(70, start + weightSec);

  const subGain = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(115 * pitchScale, start);
  sub.frequency.exponentialRampToValueAtTime(34, start + weightSec * 0.65);

  subGain.gain.setValueAtTime(0.0008, start);
  subGain.gain.linearRampToValueAtTime(gainLevel * 1.35, start + 0.0025);
  subGain.gain.exponentialRampToValueAtTime(0.0008, start + weightSec);

  sub.connect(shaper);
  shaper.connect(subLp);
  subLp.connect(subGain);
  routeToBus(subGain, bus, 0.2);
  sub.start(start);
  sub.stop(start + weightSec + 0.02);

  // 2. Gritty concrete + air compression body (brown noise)
  const thud = ctx.createBufferSource();
  thud.buffer = getBrownNoiseBuffer(ctx);
  const tLp = ctx.createBiquadFilter();
  tLp.type = 'lowpass';
  tLp.frequency.setValueAtTime(480 * pitchScale, start);
  tLp.frequency.exponentialRampToValueAtTime(110, start + 0.09);

  const tGain = ctx.createGain();
  tGain.gain.setValueAtTime(0.0008, start);
  tGain.gain.linearRampToValueAtTime(gainLevel * 0.92, start + 0.002);
  tGain.gain.exponentialRampToValueAtTime(0.0008, start + 0.1);

  thud.connect(tLp);
  tLp.connect(tGain);
  routeToBus(tGain, bus, 0.24);
  thud.start(start, Math.random() * 0.5, 0.12);

  // 3. Damped hollow sheet-metal clank (strictly low-Q 2.4–3.2 so ZERO bell ringing)
  const metalNoise = ctx.createBufferSource();
  metalNoise.buffer = getPinkNoiseBuffer(ctx);
  const mEnv = ctx.createGain();
  mEnv.gain.setValueAtTime(0.0008, start);
  mEnv.gain.linearRampToValueAtTime(gainLevel * 1.65, start + 0.0018);
  mEnv.gain.exponentialRampToValueAtTime(gainLevel * 0.24, start + 0.026);
  mEnv.gain.exponentialRampToValueAtTime(0.0008, start + 0.072);
  metalNoise.connect(mEnv);

  const mix = ctx.createGain();
  mix.gain.value = 1.0;
  routeToBus(mix, bus, 0.22);

  const ironBands = [
    { hz: 290 * pitchScale, q: 2.6, g: 1.0 },
    { hz: 640 * pitchScale, q: 3.1, g: 0.85 },
    { hz: 1320 * pitchScale, q: 3.2, g: 0.62 },
    { hz: 2450 * pitchScale, q: 2.4, g: 0.34 },
  ];

  for (const b of ironBands) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(b.hz, start);
    bp.Q.value = b.q;
    const bg = ctx.createGain();
    bg.gain.value = b.g;
    mEnv.connect(bp);
    bp.connect(bg);
    bg.connect(mix);
  }
  metalNoise.start(start, Math.random() * 0.5, 0.085);
}

/**
 * Dry, crisp single mechanical metal click ("çıt" / "tık").
 * Pure filtered micro-transient — zero pitch, zero bell ring.
 */
function triggerDryMetalClick(
  bus: CrateAudioBus,
  start: number,
  centerHz: number,
  gainLevel: number,
  durSec = 0.011,
): void {
  const { ctx } = bus;

  const src = ctx.createBufferSource();
  src.buffer = getWhiteNoiseBuffer(ctx);

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(Math.max(600, centerHz * 0.45), start);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(centerHz, start);
  bp.frequency.exponentialRampToValueAtTime(centerHz * 0.65, start + durSec);
  bp.Q.value = 1.65;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0008, start);
  g.gain.linearRampToValueAtTime(gainLevel, start + 0.001);
  g.gain.exponentialRampToValueAtTime(0.0008, start + durSec);

  src.connect(hp);
  hp.connect(bp);
  bp.connect(g);
  routeToBus(g, bus, 0.14);
  src.start(start, Math.random() * 0.6, durSec + 0.008);
}

/**
 * Authentic heavy steel crate draw-latch unbuckling ("çıt-KLAK ... tık"):
 * Spring clip release + metal bail unhooking from catch + loose bail tap on box wall.
 */
function triggerMetalLatchUnbuckle(
  bus: CrateAudioBus,
  start: number,
  pitchScale: number,
  gainLevel: number,
): void {
  const { ctx } = bus;

  // 1. First crisp spring-clip snap ("çıt")
  triggerDryMetalClick(bus, start, 2850 * pitchScale, gainLevel * 1.15, 0.009);
  triggerDryMetalClick(bus, start, 1280 * pitchScale, gainLevel * 0.72, 0.012);

  // 2. Main latch bail snapping off the steel catch ("KLAK", 28ms later)
  const snapTime = start + 0.028;
  triggerDryMetalClick(bus, snapTime, 1950 * pitchScale, gainLevel * 1.38, 0.014);
  triggerDryMetalClick(bus, snapTime, 860 * pitchScale, gainLevel * 0.95, 0.019);

  // Tiny hollow steel wall knock when the tensioned latch pops open
  const knock = ctx.createOscillator();
  const kGain = ctx.createGain();
  knock.type = 'sine';
  knock.frequency.setValueAtTime(165 * pitchScale, snapTime);
  knock.frequency.exponentialRampToValueAtTime(62, snapTime + 0.024);
  kGain.gain.setValueAtTime(0.0008, snapTime);
  kGain.gain.linearRampToValueAtTime(gainLevel * 0.62, snapTime + 0.0018);
  kGain.gain.exponentialRampToValueAtTime(0.0008, snapTime + 0.028);
  knock.connect(kGain);
  routeToBus(kGain, bus, 0.16);
  knock.start(snapTime);
  knock.stop(snapTime + 0.036);

  // 3. Loose metal bail dropping back lightly against the crate wall ("tık", 66ms later)
  triggerDryMetalClick(
    bus,
    start + 0.068,
    2250 * pitchScale,
    gainLevel * 0.44,
    0.008,
  );
}

/**
 * Silky upward pneumatic/air swell as the prize rises out of the opened steel crate.
 * Builds cleanly into the reveal crest without whistling or sounding cartoonish.
 */
function triggerItemRiseSwell(
  bus: CrateAudioBus,
  start: number,
  durationSec: number,
  gainLevel: number,
): void {
  const { ctx } = bus;
  const src = ctx.createBufferSource();
  src.buffer = getPinkNoiseBuffer(ctx);

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(160, start);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(220, start);
  bp.frequency.exponentialRampToValueAtTime(1650, start + durationSec * 0.92);
  bp.frequency.exponentialRampToValueAtTime(520, start + durationSec + 0.14);
  bp.Q.value = 1.35;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0008, start);
  g.gain.exponentialRampToValueAtTime(gainLevel, start + durationSec * 0.88);
  g.gain.exponentialRampToValueAtTime(0.0008, start + durationSec + 0.16);

  src.connect(hp);
  hp.connect(bp);
  bp.connect(g);
  routeToBus(g, bus, 0.34);
  src.start(start, Math.random() * 0.4, durationSec + 0.2);
}

/**
 * Mature, luxury garage item-reveal resonance (Forza / Gran Turismo / CS2 vibe):
 * Deep chest-felt bass bloom + dark velvety low-mid chord (strictly low-passed, zero bells or arpeggios).
 */
function triggerRevealVelvetBloom(
  bus: CrateAudioBus,
  start: number,
  freqs: number[],
  gainLevel: number,
  durationSec: number,
  maxFilterHz: number,
): void {
  const { ctx } = bus;

  // 1. Deep, ultra-clean chest-felt reveal bass drop
  const sub = ctx.createOscillator();
  const shaper = ctx.createWaveShaper();
  shaper.curve = getTapeCurve();
  const subLp = ctx.createBiquadFilter();
  subLp.type = 'lowpass';
  subLp.frequency.setValueAtTime(220, start);
  subLp.frequency.exponentialRampToValueAtTime(68, start + durationSec * 0.72);

  const subGain = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(98, start);
  sub.frequency.exponentialRampToValueAtTime(36, start + 0.2);

  subGain.gain.setValueAtTime(0.0008, start);
  subGain.gain.linearRampToValueAtTime(gainLevel * 1.95, start + 0.006);
  subGain.gain.exponentialRampToValueAtTime(
    Math.max(0.0008, gainLevel * 0.55),
    start + durationSec * 0.36,
  );
  subGain.gain.exponentialRampToValueAtTime(0.0008, start + durationSec * 0.85);

  sub.connect(shaper);
  shaper.connect(subLp);
  subLp.connect(subGain);
  routeToBus(subGain, bus, 0.28);
  sub.start(start);
  sub.stop(start + durationSec + 0.04);

  // 2. Dark, wide, velvety single-swell acoustic resonance (low-mid only, never high/ringy)
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(240, start);
  lp.frequency.exponentialRampToValueAtTime(maxFilterHz, start + 0.09);
  lp.frequency.exponentialRampToValueAtTime(210, start + durationSec);
  lp.Q.value = 0.7;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0008, start);
  env.gain.linearRampToValueAtTime(gainLevel * 0.72, start + 0.032);
  env.gain.linearRampToValueAtTime(gainLevel * 0.52, start + durationSec * 0.38);
  env.gain.exponentialRampToValueAtTime(0.0008, start + durationSec);

  lp.connect(env);
  routeToBus(env, bus, 0.52);

  const scale = 1 / Math.sqrt(Math.max(1, freqs.length));
  freqs.forEach((f, idx) => {
    const panner =
      typeof ctx.createStereoPanner === 'function'
        ? ctx.createStereoPanner()
        : null;
    if (panner) {
      panner.pan.value =
        freqs.length <= 1 ? 0 : (idx / (freqs.length - 1)) * 0.65 - 0.325;
      panner.connect(lp);
    }
    const dest: AudioNode = panner ?? lp;

    // Warm velvety triangle + subtle detuned low sawtooth (heavily smoothed by lp)
    const layers: Array<{ type: OscillatorType; detune: number; amp: number }> = [
      { type: 'triangle', detune: -4, amp: 0.52 * scale },
      { type: 'triangle', detune: 4, amp: 0.52 * scale },
      { type: 'sawtooth', detune: 0, amp: 0.24 * scale },
    ];
    for (const l of layers) {
      const osc = ctx.createOscillator();
      const lg = ctx.createGain();
      osc.type = l.type;
      osc.frequency.setValueAtTime(f, start);
      osc.detune.setValueAtTime(l.detune, start);
      lg.gain.value = l.amp;
      osc.connect(lg);
      lg.connect(dest);
      osc.start(start);
      osc.stop(start + durationSec + 0.05);
    }
  });
}

/** Subtle dark interior air rush */
function triggerLidAirWhoosh(
  bus: CrateAudioBus,
  start: number,
  durationSec: number,
  gainLevel: number,
): void {
  const { ctx } = bus;
  const src = ctx.createBufferSource();
  src.buffer = getPinkNoiseBuffer(ctx);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(320, start);
  bp.frequency.exponentialRampToValueAtTime(920, start + durationSec * 0.42);
  bp.frequency.exponentialRampToValueAtTime(260, start + durationSec);
  bp.Q.value = 0.9;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0008, start);
  g.gain.linearRampToValueAtTime(gainLevel, start + durationSec * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0008, start + durationSec);

  src.connect(bp);
  bp.connect(g);
  routeToBus(g, bus, 0.26);
  src.start(start, Math.random() * 0.4, durationSec + 0.03);
}

/**
 * 1. CRATE DROP: Real heavy iron cargo crate slamming onto a concrete garage floor
 *    + secondary heavy corner settle + loose metal handle rattle.
 */
export function playCrateDropSfx(): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    // Main heavy iron chest drop onto concrete
    triggerHeavyIronImpact(bus, now, gainScale * 1.25, 0.92, 0.17);

    // Secondary corner rock / heavy weight settle
    triggerHeavyIronImpact(bus, now + 0.095, gainScale * 0.52, 1.06, 0.1);

    // Loose iron carry-handle / clasp settle rattle ("tık-tık")
    triggerDryMetalClick(bus, now + 0.145, 2100, gainScale * 0.38, 0.009);
    triggerDryMetalClick(bus, now + 0.178, 1750, gainScale * 0.26, 0.008);
  } catch {
    // ignore Web Audio failure
  }
}

/**
 * 2. LATCH UNLOCK (per tap): Realistic steel draw-latch "çıt-çıt / klak" unbuckling.
 *    Each clasp has subtle natural pitch variation; ZERO bell/chime tones.
 */
export function playCrateTapChargeSfx(
  stage: number,
  _rarity: LootRarity,
  upgraded = false,
): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    const stageIdx = Math.max(0, Math.min(4, stage));
    // Slight natural physical variation between the 4 iron clasps (not a musical scale)
    const latchPitchTable = [0.94, 1.03, 0.98, 1.07, 1.01];
    const pitchScale = latchPitchTable[stageIdx];

    triggerMetalLatchUnbuckle(bus, now, pitchScale, gainScale * 0.98);

    // On rarity upgrade, add a heavier double-bolt tension release snap (still pure metal foley)
    if (upgraded) {
      triggerDryMetalClick(bus, now + 0.055, 1600, gainScale * 0.82, 0.014);
      triggerHeavyIronImpact(bus, now + 0.06, gainScale * 0.42, 1.15, 0.09);
    }
  } catch {
    // ignore Web Audio failure
  }
}

/** Rapid mechanical metal clasp clicks for legacy charge calls */
export function playCrateChargeSfx(durationSec = 1.25): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    const tickCount = Math.max(5, Math.min(12, Math.round(durationSec * 8)));
    for (let i = 0; i < tickCount; i++) {
      const frac = i / tickCount;
      const t = now + Math.pow(frac, 1.3) * (durationSec * 0.88);
      triggerDryMetalClick(
        bus,
        t,
        1800 + (i % 3) * 280,
        gainScale * (0.42 + frac * 0.45),
        0.01,
      );
    }
  } catch {
    // ignore Web Audio failure
  }
}

/**
 * 3. CRATE OPEN & ITEM REVEAL:
 *    Steel lid unseal pop -> smooth rising air/turbine item-emergence swell ->
 *    tactile lock-in snap + deep, velvety AAA luxury reveal drop (ZERO creaks, ZERO bells, ZERO cartoon sounds!).
 */
export function playCrateBurstSfx(rarity: LootRarity): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    const isLegendary = rarity === 'legendary';
    const isEpic = rarity === 'epic';

    // 1. Clean heavy steel lid pop & seal release right after final latch clicks
    triggerHeavyIronImpact(bus, now + 0.015, gainScale * 0.72, 0.96, 0.12);
    triggerLidAirWhoosh(bus, now + 0.025, 0.24, gainScale * 0.36);

    // 2. Smooth upward air/turbine swell as the reward emerges out of the crate
    const riseDur = isLegendary ? 0.26 : 0.22;
    triggerItemRiseSwell(
      bus,
      now + 0.045,
      riseDur,
      gainScale * (isLegendary ? 0.62 : isEpic ? 0.54 : 0.46),
    );

    // 3. Item reveal peak: crisp mechanical presentation lock-in + deep velvety luxury drop
    const revealAt = now + 0.045 + riseDur - 0.015;
    triggerDryMetalClick(bus, revealAt, 1850, gainScale * 0.68, 0.012);

    const revealSpecs: Record<
      LootRarity,
      { freqs: number[]; maxFilterHz: number; dur: number; amp: number }
    > = {
      common: {
        freqs: [73.42, 146.83, 220.0], // D2 - D3 - A3 (clean open fifth)
        maxFilterHz: 620,
        dur: 0.72,
        amp: 0.72,
      },
      rare: {
        freqs: [82.41, 164.81, 246.94, 329.63], // E2 - E3 - B3 - E4
        maxFilterHz: 780,
        dur: 0.92,
        amp: 0.82,
      },
      epic: {
        freqs: [73.42, 146.83, 220.0, 277.18], // D2 - D3 - A3 - C#4 (deep dark maj7)
        maxFilterHz: 940,
        dur: 1.18,
        amp: 0.92,
      },
      legendary: {
        freqs: [65.41, 130.81, 196.0, 246.94, 329.63], // C2 - C3 - G3 - B3 - E4 (monumental velvety reveal)
        maxFilterHz: 1120,
        dur: 1.48,
        amp: 1.04,
      },
    };

    const spec = revealSpecs[rarity];
    triggerRevealVelvetBloom(
      bus,
      revealAt,
      spec.freqs,
      gainScale * spec.amp,
      spec.dur,
      spec.maxFilterHz,
    );
  } catch {
    // ignore Web Audio failure
  }
}

/** Dry, crisp mechanical snap when each loot item card lands (no bell tones) */
export function playLootCardTickSfx(_rarity: LootRarity, index: number): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    const pitch = 1950 + (index % 4) * 140;
    triggerDryMetalClick(bus, now, pitch, gainScale * 0.56, 0.009);
    triggerHeavyIronImpact(bus, now, gainScale * 0.28, 1.25, 0.06);
  } catch {
    // ignore Web Audio failure
  }
}

/** Solid, deep low-end impact + crisp latch lock on Level Up (no toy bells) */
export function playLevelUpFanfareSfx(isMilestone = false): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    triggerHeavyIronImpact(
      bus,
      now,
      gainScale * (isMilestone ? 1.2 : 0.95),
      0.9,
      0.22,
    );
    triggerMetalLatchUnbuckle(bus, now + 0.04, 1.05, gainScale * 0.72);
    if (isMilestone) {
      triggerLidAirWhoosh(bus, now + 0.06, 0.32, gainScale * 0.38);
    }
  } catch {
    // ignore Web Audio failure
  }
}

/** Crisp mechanical latch snap when claiming a Level Road reward */
export function playLevelRewardClaimSfx(isExclusive = false): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    triggerMetalLatchUnbuckle(
      bus,
      now,
      isExclusive ? 0.96 : 1.06,
      gainScale * (isExclusive ? 0.86 : 0.72),
    );
    if (isExclusive) {
      triggerHeavyIronImpact(bus, now + 0.03, gainScale * 0.45, 1.05, 0.11);
    }
  } catch {
    // ignore Web Audio failure
  }
}
