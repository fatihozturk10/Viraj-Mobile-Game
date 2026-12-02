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
let sharedWarmCurve: Float32Array<ArrayBuffer> | null = null;
let cachedPinkNoiseBuf: AudioBuffer | null = null;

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

function getWarmCurve(): Float32Array<ArrayBuffer> {
  if (sharedWarmCurve) return sharedWarmCurve;
  const samples = 1024;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const norm = Math.tanh(1.85);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * 1.85) / norm;
  }
  sharedWarmCurve = curve;
  return curve;
}

/** Dark, warm, silky studio room reverb tailored for deep, weighty ("tok") cinema audio */
function createWarmRoomImpulse(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const durationSec = 0.88;
  const length = Math.max(1, Math.floor(sr * durationSec));
  const ir = ctx.createBuffer(2, length, sr);

  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / sr;
      const fadeIn = Math.min(1, t / 0.014);
      const decay = Math.exp(-t * 4.8);
      const white = Math.random() * 2 - 1;
      // Warm dark tail so reverb adds richness & body rather than high-frequency hiss
      const alpha = Math.max(0.04, 0.22 - t * 0.19);
      lp = lp + alpha * (white - lp);
      data[i] = lp * fadeIn * decay * 0.5;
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

      // Master EQ shaping: warm low-end weight (+4.5dB @ 115Hz) + silky top-end rolloff (-3.5dB @ 4.5kHz)
      const lowShelf = sharedCtx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 115;
      lowShelf.gain.value = 4.5;

      const highShelf = sharedCtx.createBiquadFilter();
      highShelf.type = 'highshelf';
      highShelf.frequency.value = 4500;
      highShelf.gain.value = -3.5;

      const comp = sharedCtx.createDynamicsCompressor();
      comp.threshold.value = -13;
      comp.knee.value = 18;
      comp.ratio.value = 3.6;
      comp.attack.value = 0.006;
      comp.release.value = 0.16;

      lowShelf.connect(highShelf);
      highShelf.connect(comp);
      comp.connect(sharedCtx.destination);

      const dry = sharedCtx.createGain();
      dry.gain.value = 1.0;
      dry.connect(lowShelf);
      sharedDryBus = dry;

      const wet = sharedCtx.createGain();
      wet.gain.value = 0.3;
      const wetHp = sharedCtx.createBiquadFilter();
      wetHp.type = 'highpass';
      wetHp.frequency.value = 140;
      const wetLp = sharedCtx.createBiquadFilter();
      wetLp.type = 'lowpass';
      wetLp.frequency.value = 2300;
      const convolver = sharedCtx.createConvolver();
      convolver.buffer = createWarmRoomImpulse(sharedCtx);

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
      gainScale: volume * 0.46,
    };
  } catch {
    return null;
  }
}

function routeToBus(
  node: AudioNode,
  bus: CrateAudioBus,
  reverbSend = 0.3,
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
  const len = Math.max(1, Math.floor(ctx.sampleRate * 1.4));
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

/** Deep, punchy, chest-felt sub-bass drop with warm analog soft saturation */
function triggerDeepSubPunch(
  bus: CrateAudioBus,
  start: number,
  freqStart: number,
  freqEnd: number,
  gainLevel: number,
  durationSec: number,
  reverbSend = 0.22,
): void {
  const { ctx } = bus;
  const osc = ctx.createOscillator();
  const shaper = ctx.createWaveShaper();
  shaper.curve = getWarmCurve();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(240, start);
  lp.frequency.exponentialRampToValueAtTime(85, start + durationSec);

  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freqStart, start);
  osc.frequency.exponentialRampToValueAtTime(freqEnd, start + durationSec * 0.65);

  gain.gain.setValueAtTime(0.0008, start);
  gain.gain.linearRampToValueAtTime(gainLevel, start + 0.007);
  gain.gain.exponentialRampToValueAtTime(0.0008, start + durationSec);

  osc.connect(shaper);
  shaper.connect(lp);
  lp.connect(gain);
  routeToBus(gain, bus, reverbSend);

  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

/** Solid, damped, heavyweight luxury lock thud ("TOK!" — like a forged vault bolt or luxury car door) */
function triggerTokLatch(
  bus: CrateAudioBus,
  start: number,
  bodyHz: number,
  gainLevel: number,
): void {
  const { ctx } = bus;

  // 1. Tight damped low-mid mechanical body knock (pure "tok" character)
  const knock = ctx.createOscillator();
  const kGain = ctx.createGain();
  knock.type = 'triangle';
  knock.frequency.setValueAtTime(bodyHz, start);
  knock.frequency.exponentialRampToValueAtTime(bodyHz * 0.38, start + 0.048);

  const kLp = ctx.createBiquadFilter();
  kLp.type = 'lowpass';
  kLp.frequency.setValueAtTime(bodyHz * 2.4, start);

  kGain.gain.setValueAtTime(0.0008, start);
  kGain.gain.linearRampToValueAtTime(gainLevel * 0.92, start + 0.003);
  kGain.gain.exponentialRampToValueAtTime(0.0008, start + 0.062);

  knock.connect(kLp);
  kLp.connect(kGain);
  routeToBus(kGain, bus, 0.24);
  knock.start(start);
  knock.stop(start + 0.075);

  // 2. Short damped tactile contact thump (low-mid filtered pink impulse, zero shrill hiss)
  const snap = ctx.createBufferSource();
  snap.buffer = getPinkNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(bodyHz * 3.2, start);
  bp.frequency.exponentialRampToValueAtTime(bodyHz * 1.4, start + 0.025);
  bp.Q.value = 1.6;

  const sGain = ctx.createGain();
  sGain.gain.setValueAtTime(0.0008, start);
  sGain.gain.linearRampToValueAtTime(gainLevel * 0.72, start + 0.002);
  sGain.gain.exponentialRampToValueAtTime(0.0008, start + 0.028);

  snap.connect(bp);
  bp.connect(sGain);
  routeToBus(sGain, bus, 0.2);
  snap.start(start, Math.random() * 0.5, 0.035);
}

/** Deep warm air cushion / hydraulic pressure bloom (low-mid silky whoosh, never shrill) */
function triggerWarmPressureBloom(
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
  bp.frequency.setValueAtTime(220, start);
  bp.frequency.exponentialRampToValueAtTime(860, start + durationSec * 0.35);
  bp.frequency.exponentialRampToValueAtTime(260, start + durationSec);
  bp.Q.value = 1.0;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0008, start);
  g.gain.linearRampToValueAtTime(gainLevel, start + durationSec * 0.16);
  g.gain.exponentialRampToValueAtTime(0.0008, start + durationSec);

  src.connect(bp);
  bp.connect(g);
  routeToBus(g, bus, 0.42);
  src.start(start, Math.random() * 0.4, durationSec + 0.03);
}

/** Warm, muscular cinematic brass / analog horn voice (rich low-mid bloom, zero harsh buzz) */
function triggerCinemaBrassVoice(
  bus: CrateAudioBus,
  start: number,
  freq: number,
  gainLevel: number,
  durationSec: number,
  brightness = 1.0,
): void {
  const { ctx } = bus;

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  // Classic French horn / trailer brass filter bloom: starts warm, opens smoothly, settles dark
  lp.frequency.setValueAtTime(freq * 1.8, start);
  lp.frequency.exponentialRampToValueAtTime(
    Math.min(2200, freq * (4.2 * brightness)),
    start + Math.min(0.16, durationSec * 0.22),
  );
  lp.frequency.exponentialRampToValueAtTime(freq * 1.45, start + durationSec);
  lp.Q.value = 0.85;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0008, start);
  env.gain.linearRampToValueAtTime(gainLevel, start + 0.048);
  env.gain.linearRampToValueAtTime(gainLevel * 0.78, start + durationSec * 0.42);
  env.gain.exponentialRampToValueAtTime(0.0008, start + durationSec);

  lp.connect(env);
  routeToBus(env, bus, 0.56);

  // Twin slightly detuned sawtooth + pure fundamental warmth
  const layers: Array<{ type: OscillatorType; detune: number; amp: number }> = [
    { type: 'sawtooth', detune: -5, amp: 0.42 },
    { type: 'sawtooth', detune: 5, amp: 0.42 },
    { type: 'triangle', detune: 0, amp: 0.55 },
  ];

  for (const layer of layers) {
    const osc = ctx.createOscillator();
    const lg = ctx.createGain();
    osc.type = layer.type;
    osc.frequency.setValueAtTime(freq, start);
    osc.detune.setValueAtTime(layer.detune, start);
    lg.gain.value = layer.amp;
    osc.connect(lg);
    lg.connect(lp);
    osc.start(start);
    osc.stop(start + durationSec + 0.05);
  }
}

/** Mellow, woody Rhodes / acoustic warm bell tone (grounded low-mid body, refined overtone) */
function triggerWarmRhodesTone(
  bus: CrateAudioBus,
  start: number,
  freq: number,
  gainLevel: number,
  durationSec: number,
  reverbSend = 0.48,
): void {
  const { ctx } = bus;
  const mix = ctx.createGain();
  mix.gain.value = 1.0;
  routeToBus(mix, bus, reverbSend);

  const partials: Array<{ mult: number; amp: number; decayMult: number }> = [
    { mult: 1.0, amp: 0.78, decayMult: 1.0 },
    { mult: 2.0, amp: 0.22, decayMult: 0.52 },
    { mult: 3.0, amp: 0.06, decayMult: 0.24 },
  ];

  for (const p of partials) {
    const f = freq * p.mult;
    if (f > 3800) continue;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, start);

    const d = Math.max(0.08, durationSec * p.decayMult);
    g.gain.setValueAtTime(0.0008, start);
    g.gain.linearRampToValueAtTime(gainLevel * p.amp, start + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, start + d);

    osc.connect(g);
    g.connect(mix);
    osc.start(start);
    osc.stop(start + d + 0.03);
  }
}

/** Heavyweight, solid, tok crate landing thump on the hangar floor */
export function playCrateDropSfx(): void {
  const bus = getBus();
  if (!bus) return;
  const { ctx, gainScale } = bus;
  const now = ctx.currentTime;

  try {
    // 1. Massive chest-thumping concrete floor impact
    triggerDeepSubPunch(bus, now, 112, 26, gainScale * 1.65, 0.34, 0.35);

    // 2. Heavy solid forged-hull body knock
    triggerTokLatch(bus, now, 195, gainScale * 1.05);

    // 3. Dark concrete dust cushion
    const dust = ctx.createBufferSource();
    dust.buffer = getPinkNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(380, now);
    lp.frequency.exponentialRampToValueAtTime(110, now + 0.16);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(gainScale * 0.65, now);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
    dust.connect(lp);
    lp.connect(nGain);
    routeToBus(nGain, bus, 0.32);
    dust.start(now, 0, 0.2);

    // 4. Heavy secondary weight-settle double thud
    triggerDeepSubPunch(bus, now + 0.09, 82, 30, gainScale * 0.56, 0.15, 0.25);
    triggerTokLatch(bus, now + 0.09, 250, gainScale * 0.38);
  } catch {
    // ignore Web Audio failure
  }
}

/** Solid, tok forged-latch click + deep rising bass/Rhodes tension pulse per tap */
export function playCrateTapChargeSfx(
  stage: number,
  rarity: LootRarity,
  upgraded = false,
): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    const stageIdx = Math.max(0, Math.min(4, stage));
    // Rich baritone/tenor anticipation steps (D3 -> E3 -> F#3 -> A3 -> B3) — warm & tok!
    const stageNotes = [146.83, 164.81, 185.0, 220.0, 246.94];
    const pitch = stageNotes[stageIdx];

    // 1. Heavy, ultra-tok lock bolt disengagement thud
    triggerTokLatch(bus, now, 220 + stageIdx * 24, gainScale * 0.96);
    triggerDeepSubPunch(
      bus,
      now,
      122 + stageIdx * 10,
      38,
      gainScale * (0.95 + stageIdx * 0.1),
      0.16,
      0.22,
    );

    // 2. Warm woody low-mid resonance building momentum
    triggerWarmRhodesTone(
      bus,
      now + 0.006,
      pitch * 2,
      gainScale * (0.28 + stageIdx * 0.04),
      0.34,
      0.42,
    );

    // 3. Rich warm brass fifth swell when crate rarity upgrades mid-unlock
    if (upgraded) {
      const root =
        rarity === 'legendary' ? 220.0 : rarity === 'epic' ? 196.0 : 174.61;
      triggerWarmPressureBloom(bus, now + 0.01, 0.28, gainScale * 0.34);
      triggerCinemaBrassVoice(bus, now + 0.03, root, gainScale * 0.24, 0.56, 0.95);
      triggerCinemaBrassVoice(
        bus,
        now + 0.08,
        root * 1.5,
        gainScale * 0.22,
        0.62,
        1.05,
      );
    }
  } catch {
    // ignore Web Audio failure
  }
}

/** Deep mechanical dial clicks + warm dark pressure build */
export function playCrateChargeSfx(durationSec = 1.25): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    const tickCount = Math.max(6, Math.min(16, Math.round(durationSec * 10)));
    for (let i = 0; i < tickCount; i++) {
      const frac = i / tickCount;
      const t = now + Math.pow(frac, 1.32) * (durationSec * 0.9);
      triggerTokLatch(bus, t, 210 + frac * 170, gainScale * (0.35 + frac * 0.42));
    }
    triggerWarmPressureBloom(bus, now, durationSec, gainScale * 0.36);
  } catch {
    // ignore Web Audio failure
  }
}

/** Signature Tok & Premium Crate Opening: solid forged double-latch -> chest-thumping sub-drop -> warm pressure bloom -> cinematic low-mid brass & mellow Rhodes chord */
export function playCrateBurstSfx(rarity: LootRarity): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    const isLegendary = rarity === 'legendary';
    const isEpic = rarity === 'epic';

    // 1. Solid, unmistakable double forged-vault latch release ("TOK-THUNK!")
    triggerTokLatch(bus, now, 260, gainScale * 0.92);
    triggerTokLatch(bus, now + 0.048, 175, gainScale * 1.15);

    // 2. Massive chest-felt sub-bass cinema impact (the core "tok" weight!)
    triggerDeepSubPunch(
      bus,
      now + 0.042,
      isLegendary ? 118 : 110,
      isLegendary ? 27 : 31,
      gainScale * (isLegendary ? 1.85 : isEpic ? 1.68 : 1.48),
      isLegendary ? 0.68 : 0.52,
      0.32,
    );

    // 3. Silky low-mid pressurized air cushion bloom (warm & expensive, zero harsh hiss)
    triggerWarmPressureBloom(
      bus,
      now + 0.036,
      isLegendary ? 0.58 : 0.42,
      gainScale * (isLegendary ? 0.48 : 0.36),
    );

    // 4. Muscular, warm cinematic baritone/tenor brass chord bloom
    const brassChords: Record<LootRarity, number[]> = {
      common: [130.81, 196.0, 261.63], // C3 - G3 - C4 (solid, noble)
      rare: [146.83, 220.0, 293.66, 369.99], // D3 - A3 - D4 - F#4
      epic: [130.81, 196.0, 246.94, 329.63], // C3 - G3 - B3 - E4 (maj7 cinema)
      legendary: [110.0, 164.81, 220.0, 277.18, 329.63], // A2 - E3 - A3 - C#4 - E4 (epic heavyweight)
    };

    const brassDur = isLegendary ? 1.55 : isEpic ? 1.25 : 0.88;
    brassChords[rarity].forEach((freq, idx) => {
      triggerCinemaBrassVoice(
        bus,
        now + 0.055 + idx * 0.022,
        freq,
        gainScale * (isLegendary ? 0.23 : 0.2),
        brassDur,
        isLegendary ? 1.18 : isEpic ? 1.05 : 0.9,
      );
    });

    // 5. Refined warm Rhodes/woody harmonic resolve (grounded mid-register, never piercing!)
    const accentNotes: Record<LootRarity, number[]> = {
      common: [261.63, 329.63, 392.0], // C4 E4 G4
      rare: [293.66, 369.99, 440.0, 587.33], // D4 F#4 A4 D5
      epic: [329.63, 392.0, 493.88, 523.25, 659.25], // E4 G4 B4 C5 E5
      legendary: [277.18, 329.63, 440.0, 554.37, 659.25, 880.0], // C#4 -> A5 warm golden resolve
    };

    const accents = accentNotes[rarity];
    const stepSec = isLegendary ? 0.058 : 0.055;
    accents.forEach((freq, idx) => {
      const start = now + 0.08 + idx * stepSec;
      const isLast = idx === accents.length - 1;
      triggerWarmRhodesTone(
        bus,
        start,
        freq,
        gainScale * (isLast ? 0.34 : 0.24),
        isLast ? (isLegendary ? 1.35 : 0.95) : 0.62,
        0.55,
      );
    });
  } catch {
    // ignore Web Audio failure
  }
}

/** Solid, tactile muted card knock + warm Rhodes mid-tone tick */
export function playLootCardTickSfx(rarity: LootRarity, index: number): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    triggerTokLatch(bus, now, 280 + Math.min(index, 6) * 18, gainScale * 0.48);

    const basePitch =
      rarity === 'legendary'
        ? 440.0
        : rarity === 'epic'
          ? 392.0
          : rarity === 'rare'
            ? 329.63
            : 293.66;
    const freq = basePitch * Math.pow(1.045, Math.min(index, 8));
    triggerWarmRhodesTone(bus, now + 0.005, freq, gainScale * 0.28, 0.26, 0.42);
  } catch {
    // ignore Web Audio failure
  }
}

/** Weighty, triumphant warm brass & mellow Rhodes fanfare when leveling up */
export function playLevelUpFanfareSfx(isMilestone = false): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    triggerDeepSubPunch(bus, now, 118, 30, gainScale * 1.48, 0.48, 0.32);
    triggerTokLatch(bus, now, 230, gainScale * 0.68);
    triggerWarmPressureBloom(bus, now, 0.38, gainScale * 0.28);

    // Warm low-brass bed
    [130.81, 196.0, 261.63].forEach((pf) => {
      triggerCinemaBrassVoice(bus, now + 0.04, pf, gainScale * 0.2, 1.22, 1.0);
    });

    const notes = isMilestone
      ? [261.63, 329.63, 392.0, 493.88, 523.25, 659.25]
      : [261.63, 329.63, 392.0, 523.25];

    notes.forEach((freq, idx) => {
      const start = now + 0.04 + idx * 0.068;
      const isLast = idx === notes.length - 1;
      triggerWarmRhodesTone(
        bus,
        start,
        freq,
        gainScale * (isLast ? 0.38 : 0.26),
        isLast ? 1.15 : 0.52,
        0.55,
      );
    });
  } catch {
    // ignore Web Audio failure
  }
}

/** Solid tok unlock click + warm harmonic reward claim chime */
export function playLevelRewardClaimSfx(isExclusive = false): void {
  const bus = getBus();
  if (!bus) return;
  const { gainScale } = bus;
  const now = bus.ctx.currentTime;

  try {
    triggerTokLatch(bus, now, 240, gainScale * 0.62);
    triggerDeepSubPunch(bus, now, 110, 38, gainScale * 0.72, 0.2, 0.22);

    const freqs = isExclusive
      ? [329.63, 440.0, 554.37, 659.25]
      : [293.66, 440.0, 587.33];
    freqs.forEach((f, idx) => {
      const start = now + 0.014 + idx * 0.056;
      triggerWarmRhodesTone(
        bus,
        start,
        f,
        gainScale * (isExclusive ? 0.32 : 0.26),
        0.44,
        0.5,
      );
    });
  } catch {
    // ignore Web Audio failure
  }
}
