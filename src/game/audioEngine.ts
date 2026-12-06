import { CarModelId } from '../types/game';
import { MusicTrack, SynthwavePlayer } from './synthwavePlayer';

export interface MusicPlayerState {
  playing: boolean;
  enabled: boolean;
  track: MusicTrack;
}

export interface AudioSettings {
  muted: boolean;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
}

export interface ScrapeSoundOptions {
  surface?: 'guardrail' | 'car' | 'barrier';
  intensity?: number; // 0.35..1.35
  speedRatio?: number; // 0..1.3
  pan?: number; // -1 (left) .. +1 (right)
}

const AUDIO_SETTINGS_KEY = 'viraj_audio_settings_v1';
const BASE_SFX_GAIN = 0.36;

interface EngineSoundProfile {
  osc1Type: OscillatorType;
  osc2Type: OscillatorType;
  idleHz: number;
  baseHz: number;
  rpmSpanHz: number;
  speedSpanHz: number;
  osc2Ratio: number;
  osc2Gain: number;
  filterBaseHz: number;
  filterRpmSpanHz: number;
  filterQ: number;
  gainBase: number;
}

const ENGINE_PROFILES: Record<CarModelId, EngineSoundProfile> = {
  dogan: {
    osc1Type: 'sawtooth',
    osc2Type: 'triangle',
    idleHz: 39,
    baseHz: 42,
    rpmSpanHz: 68,
    speedSpanHz: 18,
    osc2Ratio: 1.5,
    osc2Gain: 0.45,
    filterBaseHz: 175,
    filterRpmSpanHz: 360,
    filterQ: 3.1,
    gainBase: 0.17,
  },
  hatch: {
    osc1Type: 'sawtooth',
    osc2Type: 'triangle',
    idleHz: 46,
    baseHz: 52,
    rpmSpanHz: 94,
    speedSpanHz: 25,
    osc2Ratio: 1.98,
    osc2Gain: 0.48,
    filterBaseHz: 230,
    filterRpmSpanHz: 510,
    filterQ: 2.7,
    gainBase: 0.16,
  },
  gt: {
    osc1Type: 'sawtooth',
    osc2Type: 'triangle',
    idleHz: 44,
    baseHz: 50,
    rpmSpanHz: 98,
    speedSpanHz: 26,
    osc2Ratio: 2.0,
    osc2Gain: 0.55,
    filterBaseHz: 220,
    filterRpmSpanHz: 560,
    filterQ: 2.4,
    gainBase: 0.16,
  },
  rally: {
    osc1Type: 'square',
    osc2Type: 'sawtooth',
    idleHz: 42,
    baseHz: 46,
    rpmSpanHz: 88,
    speedSpanHz: 24,
    osc2Ratio: 1.33,
    osc2Gain: 0.6,
    filterBaseHz: 210,
    filterRpmSpanHz: 520,
    filterQ: 4.2,
    gainBase: 0.15,
  },
  pickup: {
    osc1Type: 'sawtooth',
    osc2Type: 'square',
    idleHz: 28,
    baseHz: 31,
    rpmSpanHz: 62,
    speedSpanHz: 18,
    osc2Ratio: 0.5,
    osc2Gain: 0.78,
    filterBaseHz: 135,
    filterRpmSpanHz: 340,
    filterQ: 3.4,
    gainBase: 0.19,
  },
  muscle: {
    osc1Type: 'sawtooth',
    osc2Type: 'square',
    idleHz: 32,
    baseHz: 34,
    rpmSpanHz: 72,
    speedSpanHz: 20,
    osc2Ratio: 0.5,
    osc2Gain: 0.72,
    filterBaseHz: 150,
    filterRpmSpanHz: 420,
    filterQ: 3.6,
    gainBase: 0.18,
  },
  m3gtr: {
    osc1Type: 'sawtooth',
    osc2Type: 'triangle',
    idleHz: 49,
    baseHz: 58,
    rpmSpanHz: 124,
    speedSpanHz: 32,
    osc2Ratio: 2.5,
    osc2Gain: 0.62,
    filterBaseHz: 270,
    filterRpmSpanHz: 780,
    filterQ: 4.1,
    gainBase: 0.16,
  },
  jdm: {
    osc1Type: 'sawtooth',
    osc2Type: 'triangle',
    idleHz: 48,
    baseHz: 56,
    rpmSpanHz: 112,
    speedSpanHz: 30,
    osc2Ratio: 2.0,
    osc2Gain: 0.58,
    filterBaseHz: 250,
    filterRpmSpanHz: 690,
    filterQ: 3.2,
    gainBase: 0.16,
  },
  porsche: {
    osc1Type: 'sawtooth',
    osc2Type: 'sawtooth',
    idleHz: 52,
    baseHz: 60,
    rpmSpanHz: 132,
    speedSpanHz: 34,
    osc2Ratio: 1.5,
    osc2Gain: 0.56,
    filterBaseHz: 280,
    filterRpmSpanHz: 820,
    filterQ: 2.9,
    gainBase: 0.16,
  },
  amggt: {
    osc1Type: 'sawtooth',
    osc2Type: 'square',
    idleHz: 36,
    baseHz: 42,
    rpmSpanHz: 102,
    speedSpanHz: 29,
    osc2Ratio: 0.75,
    osc2Gain: 0.68,
    filterBaseHz: 185,
    filterRpmSpanHz: 620,
    filterQ: 3.3,
    gainBase: 0.18,
  },
  hyper: {
    osc1Type: 'sawtooth',
    osc2Type: 'sine',
    idleHz: 54,
    baseHz: 62,
    rpmSpanHz: 122,
    speedSpanHz: 34,
    osc2Ratio: 2.5,
    osc2Gain: 0.52,
    filterBaseHz: 270,
    filterRpmSpanHz: 780,
    filterQ: 2.8,
    gainBase: 0.16,
  },
  laferrari: {
    osc1Type: 'sawtooth',
    osc2Type: 'sawtooth',
    idleHz: 64,
    baseHz: 74,
    rpmSpanHz: 162,
    speedSpanHz: 40,
    osc2Ratio: 2.01,
    osc2Gain: 0.64,
    filterBaseHz: 340,
    filterRpmSpanHz: 1040,
    filterQ: 3.1,
    gainBase: 0.16,
  },
  lambo: {
    osc1Type: 'sawtooth',
    osc2Type: 'sawtooth',
    idleHz: 60,
    baseHz: 68,
    rpmSpanHz: 148,
    speedSpanHz: 38,
    osc2Ratio: 2.02,
    osc2Gain: 0.62,
    filterBaseHz: 310,
    filterRpmSpanHz: 940,
    filterQ: 2.9,
    gainBase: 0.16,
  },
  mclarenp1: {
    osc1Type: 'sawtooth',
    osc2Type: 'sine',
    idleHz: 50,
    baseHz: 58,
    rpmSpanHz: 138,
    speedSpanHz: 38,
    osc2Ratio: 3.0,
    osc2Gain: 0.54,
    filterBaseHz: 290,
    filterRpmSpanHz: 920,
    filterQ: 3.4,
    gainBase: 0.16,
  },
  bugatti: {
    osc1Type: 'sawtooth',
    osc2Type: 'square',
    idleHz: 36,
    baseHz: 44,
    rpmSpanHz: 118,
    speedSpanHz: 36,
    osc2Ratio: 1.5,
    osc2Gain: 0.65,
    filterBaseHz: 200,
    filterRpmSpanHz: 760,
    filterQ: 2.6,
    gainBase: 0.17,
  },
  jesko: {
    osc1Type: 'sawtooth',
    osc2Type: 'sawtooth',
    idleHz: 58,
    baseHz: 66,
    rpmSpanHz: 168,
    speedSpanHz: 44,
    osc2Ratio: 1.99,
    osc2Gain: 0.66,
    filterBaseHz: 330,
    filterRpmSpanHz: 1120,
    filterQ: 3.0,
    gainBase: 0.16,
  },
  f1: {
    osc1Type: 'sawtooth',
    osc2Type: 'sawtooth',
    idleHz: 76,
    baseHz: 92,
    rpmSpanHz: 190,
    speedSpanHz: 48,
    osc2Ratio: 2.01,
    osc2Gain: 0.68,
    filterBaseHz: 420,
    filterRpmSpanHz: 1250,
    filterQ: 3.1,
    gainBase: 0.15,
  },
  pagani: {
    osc1Type: 'sawtooth',
    osc2Type: 'triangle',
    idleHz: 62,
    baseHz: 72,
    rpmSpanHz: 166,
    speedSpanHz: 44,
    osc2Ratio: 2.5,
    osc2Gain: 0.64,
    filterBaseHz: 330,
    filterRpmSpanHz: 1080,
    filterQ: 3.2,
    gainBase: 0.16,
  },
  bolide: {
    osc1Type: 'sawtooth',
    osc2Type: 'square',
    idleHz: 42,
    baseHz: 52,
    rpmSpanHz: 146,
    speedSpanHz: 42,
    osc2Ratio: 1.5,
    osc2Gain: 0.7,
    filterBaseHz: 240,
    filterRpmSpanHz: 960,
    filterQ: 3.0,
    gainBase: 0.17,
  },
  solaris: {
    osc1Type: 'sawtooth',
    osc2Type: 'sine',
    idleHz: 70,
    baseHz: 84,
    rpmSpanHz: 184,
    speedSpanHz: 50,
    osc2Ratio: 3.0,
    osc2Gain: 0.62,
    filterBaseHz: 380,
    filterRpmSpanHz: 1280,
    filterQ: 3.5,
    gainBase: 0.16,
  },
  phantom: {
    osc1Type: 'sawtooth',
    osc2Type: 'triangle',
    idleHz: 66,
    baseHz: 80,
    rpmSpanHz: 192,
    speedSpanHz: 52,
    osc2Ratio: 2.5,
    osc2Gain: 0.68,
    filterBaseHz: 360,
    filterRpmSpanHz: 1350,
    filterQ: 3.4,
    gainBase: 0.165,
  },
  nemesis: {
    osc1Type: 'sawtooth',
    osc2Type: 'sawtooth',
    idleHz: 62,
    baseHz: 76,
    rpmSpanHz: 205,
    speedSpanHz: 56,
    osc2Ratio: 2.0,
    osc2Gain: 0.72,
    filterBaseHz: 340,
    filterRpmSpanHz: 1420,
    filterQ: 3.6,
    gainBase: 0.17,
  },
};

function makeSoftClipCurve(drive = 2.4): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;

  // Multi-layer realistic combustion engine + exhaust + turbo nodes
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineSubGain: GainNode | null = null;
  private engineDeepGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private exhaustBodyFilter: BiquadFilterNode | null = null;
  private exhaustNoiseFilter: BiquadFilterNode | null = null;
  private exhaustNoiseGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;

  // Road, Aero Wind, Dual-Band Tire Screech & Rain continuous beds
  private windNoise: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private roadRumbleFilter: BiquadFilterNode | null = null;
  private roadRumbleGain: GainNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftFilterHi: BiquadFilterNode | null = null;
  private driftScrubFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  // Continuous real-time stereo metal-on-guardrail grinding channel
  private scrapeNoise: AudioBufferSourceNode | null = null;
  private scrapeScreechFilter: BiquadFilterNode | null = null;
  private scrapeBodyFilter: BiquadFilterNode | null = null;
  private scrapeSparkFilter: BiquadFilterNode | null = null;
  private scrapePostLfo: OscillatorNode | null = null;
  private scrapeGain: GainNode | null = null;
  private scrapePanner: StereoPannerNode | null = null;

  // Pre-computed reusable noise & shaper buffers (zero GC stalls in gameplay)
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private explosionNoiseBuffer: AudioBuffer | null = null;
  private scrapeNoiseBuffer: AudioBuffer | null = null;
  private softClipCurve: Float32Array<ArrayBuffer> | null = null;
  private scrapeClipCurve: Float32Array<ArrayBuffer> | null = null;
  private blastClipCurve: Float32Array<ArrayBuffer> | null = null;

  // Dynamic driving state trackers for automatic gear-shift exhaust pops & turbo blow-off
  private lastEngineUpdateMs = 0;
  private lastEngineActive = false;
  private prevRpmRatio = 0;
  private prevNitroActive = false;
  private lastBackfireMs = 0;
  private lastCarExplosionMs = 0;
  private coinPitchStreak = 0;
  private lastCoinPickupMs = 0;

  private rainWanted = false;
  private muted = false;
  private sfxVolume = 0.85;
  private musicVolume = 0.85;
  private initialized = false;
  private musicEnabled = true;
  private carModelId: CarModelId = 'dogan';
  public readonly music = new SynthwavePlayer();

  constructor() {
    this.loadPersistedAudioSettings();
    this.music.setVolume(this.musicVolume);
    this.music.setMuted(this.muted);
  }

  private loadPersistedAudioSettings(): void {
    try {
      const raw = window.localStorage.getItem(AUDIO_SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      if (typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)) {
        this.sfxVolume = Math.max(0, Math.min(1, parsed.sfxVolume));
      }
      if (typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)) {
        this.musicVolume = Math.max(0, Math.min(1, parsed.musicVolume));
      }
      if (typeof parsed.muted === 'boolean') {
        this.muted = parsed.muted;
      }
    } catch {
      // ignore storage errors
    }
  }

  private savePersistedAudioSettings(): void {
    try {
      const payload: AudioSettings = {
        muted: this.muted,
        sfxVolume: this.sfxVolume,
        musicVolume: this.musicVolume,
      };
      window.localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }

  public init(): void {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;
      this.softClipCurve = makeSoftClipCurve(2.4);
      this.scrapeClipCurve = makeSoftClipCurve(3.4);
      this.blastClipCurve = makeSoftClipCurve(4.4);

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 1.0;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Master bus dynamics compressor keeps intense explosions, nitro, and engine loud yet distortion-free
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -13;
      comp.knee.value = 18;
      comp.ratio.value = 4.0;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;
      comp.connect(master);
      this.compressor = comp;

      const sfxGain = ctx.createGain();
      sfxGain.gain.value = BASE_SFX_GAIN * this.sfxVolume;
      sfxGain.connect(comp);
      this.sfxGain = sfxGain;

      this.music.attach(ctx, master);
      this.music.setVolume(this.musicVolume);
      this.music.setMuted(this.muted);

      // Pre-compute reusable white, pink, brown & blast noise buffers
      const sr = ctx.sampleRate;
      const whiteLen = Math.floor(sr * 1.4);
      const whiteBuf = ctx.createBuffer(1, whiteLen, sr);
      const whiteData = whiteBuf.getChannelData(0);
      for (let i = 0; i < whiteLen; i++) {
        whiteData[i] = Math.random() * 2 - 1;
      }
      this.whiteNoiseBuffer = whiteBuf;

      const pinkLen = Math.floor(sr * 2.0);
      const pinkBuf = ctx.createBuffer(1, pinkLen, sr);
      const pinkData = pinkBuf.getChannelData(0);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < pinkLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        pinkData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.14;
        b6 = w * 0.115926;
      }
      this.pinkNoiseBuffer = pinkBuf;

      // Turbulent 1.6s billowing combustion + low-pressure roar + ember crackle buffer
      const expDur = 1.6;
      const expLen = Math.floor(sr * expDur);
      const expBuf = ctx.createBuffer(1, expLen, sr);
      const expData = expBuf.getChannelData(0);
      let lpExp = 0;
      let brownExp = 0;
      let turbMod = 1.0;
      for (let i = 0; i < expLen; i++) {
        const t = i / expLen;
        const sec = i / sr;
        const w = Math.random() * 2 - 1;
        // Organic turbulent fireball pressure flutter (~16-24 Hz random walk + wave)
        turbMod += ((Math.random() * 2 - 1) * 0.018) - (turbMod - 1.0) * 0.0025;
        const billow =
          0.74 +
          0.26 *
            Math.sin(sec * 2 * Math.PI * (19.5 - t * 9.5) + turbMod * 2.2) *
            Math.max(0.25, 1 - t * 0.65);
        // Fast-closing lowpass broadband roar + heavy rolling brown sub-rumble
        const alpha = Math.max(0.06, 0.72 - t * 0.56);
        lpExp = lpExp + alpha * (w - lpExp);
        brownExp = brownExp * 0.965 + w * 0.085;
        // Sparse sharp combustion crackles / sparks popping inside the tail
        const crackle =
          t > 0.08 && t < 0.85 && Math.random() < 0.0014
            ? (Math.random() * 2 - 1) * 0.85 * (1 - t)
            : 0;
        const env = Math.pow(1 - t, 1.28);
        expData[i] = Math.max(
          -1,
          Math.min(1, (lpExp * 0.78 + brownExp * 0.68) * billow * env + crackle),
        );
      }
      this.explosionNoiseBuffer = expBuf;

      // Seamless 1.6s rough metal-on-metal friction buffer (stick-slip chatter + spark grit)
      const scrapeDur = 1.6;
      const scrapeLen = Math.floor(sr * scrapeDur);
      const scrapeBuf = ctx.createBuffer(1, scrapeLen, sr);
      const scrapeData = scrapeBuf.getChannelData(0);
      let prevW = 0;
      let chatterState = 0.7;
      for (let i = 0; i < scrapeLen; i++) {
        const w = Math.random() * 2 - 1;
        // High-pass differentiated grit captures sharp microscopic steel tearing
        const grit = (w - prevW * 0.62) * 0.72;
        prevW = w;
        // Irregular stick-slip metallic chatter envelope (~45-95 Hz organic roughness)
        const sec = i / sr;
        chatterState += (Math.random() * 2 - 1) * 0.045 - (chatterState - 0.78) * 0.014;
        const clampedChatter = Math.max(0.28, Math.min(1.22, chatterState));
        const stickSlip =
          0.66 +
          0.22 * Math.sin(sec * 2 * Math.PI * 58) +
          0.12 * Math.sin(sec * 2 * Math.PI * 137);
        const sparkPop = Math.random() < 0.0022 ? (Math.random() * 2 - 1) * 0.95 : 0;
        scrapeData[i] = Math.max(
          -1,
          Math.min(1, grit * clampedChatter * stickSlip + sparkPop),
        );
      }
      // Crossfade last 256 samples into first 256 for click-free seamless looping
      const fadeSamples = Math.min(256, Math.floor(scrapeLen / 16));
      for (let i = 0; i < fadeSamples; i++) {
        const mix = i / fadeSamples;
        scrapeData[i] = scrapeData[i] * mix + scrapeData[scrapeLen - fadeSamples + i] * (1 - mix);
      }
      this.scrapeNoiseBuffer = scrapeBuf;

      // === Realistic Multi-Layer Internal Combustion Engine ===
      const profile = ENGINE_PROFILES[this.carModelId];

      const engineDrive = ctx.createWaveShaper();
      engineDrive.curve = makeSoftClipCurve(2.9);
      engineDrive.oversample = '2x';

      const exhaustBodyFilter = ctx.createBiquadFilter();
      exhaustBodyFilter.type = 'peaking';
      exhaustBodyFilter.frequency.value = 210;
      exhaustBodyFilter.Q.value = 1.6;
      exhaustBodyFilter.gain.value = 4.5;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = profile.filterBaseHz;
      filter.Q.value = Math.min(3.2, profile.filterQ * 0.85);

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;

      const osc1 = ctx.createOscillator();
      osc1.type = profile.osc1Type;
      osc1.frequency.value = profile.idleHz;

      const osc2 = ctx.createOscillator();
      osc2.type = profile.osc2Type;
      osc2.frequency.value = profile.idleHz * profile.osc2Ratio;

      // Half-order sub-harmonic cylinder rumble for rich mechanical exhaust growl
      const oscSub = ctx.createOscillator();
      oscSub.type = 'triangle';
      oscSub.frequency.value = profile.idleHz * 0.5;

      const subGain = ctx.createGain();
      subGain.gain.value = profile.osc2Gain * 0.72;

      const deepGain = ctx.createGain();
      deepGain.gain.value = 0.58;

      osc1.connect(engineDrive);
      osc2.connect(subGain);
      subGain.connect(engineDrive);
      oscSub.connect(deepGain);
      deepGain.connect(engineDrive);

      engineDrive.connect(exhaustBodyFilter);
      exhaustBodyFilter.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(sfxGain);

      osc1.start();
      osc2.start();
      oscSub.start();

      // Subtle high-RPM turbocharger spool whine
      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 1750;
      const turboBp = ctx.createBiquadFilter();
      turboBp.type = 'bandpass';
      turboBp.frequency.value = 2600;
      turboBp.Q.value = 1.8;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboBp);
      turboBp.connect(turboGain);
      turboGain.connect(sfxGain);
      turboOsc.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineOscSub = oscSub;
      this.engineSubGain = subGain;
      this.engineDeepGain = deepGain;
      this.engineFilter = filter;
      this.exhaustBodyFilter = exhaustBodyFilter;
      this.engineGain = engineGain;
      this.turboOsc = turboOsc;
      this.turboGain = turboGain;

      // === Continuous Pink Noise Bed for Exhaust Air, Road Rumble, Aero Wind, Tire Screech & Rain ===
      const noise = ctx.createBufferSource();
      noise.buffer = pinkBuf;
      noise.loop = true;

      // Exhaust tailpipe combustion air rush
      const exhaustNoiseFilter = ctx.createBiquadFilter();
      exhaustNoiseFilter.type = 'bandpass';
      exhaustNoiseFilter.frequency.value = 280;
      exhaustNoiseFilter.Q.value = 1.4;
      const exhaustNoiseGain = ctx.createGain();
      exhaustNoiseGain.gain.value = 0;
      noise.connect(exhaustNoiseFilter);
      exhaustNoiseFilter.connect(exhaustNoiseGain);
      exhaustNoiseGain.connect(sfxGain);

      // Low-end tire-on-asphalt highway rumble
      const roadRumbleFilter = ctx.createBiquadFilter();
      roadRumbleFilter.type = 'lowpass';
      roadRumbleFilter.frequency.value = 175;
      const roadRumbleGain = ctx.createGain();
      roadRumbleGain.gain.value = 0;
      noise.connect(roadRumbleFilter);
      roadRumbleFilter.connect(roadRumbleGain);
      roadRumbleGain.connect(sfxGain);

      // High-speed windshield aerodynamic rush
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 460;
      windFilter.Q.value = 0.65;
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      noise.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(sfxGain);

      // Realistic Dual-Formant Performance Tire Screech + Asphalt Scrub
      const driftFilter = ctx.createBiquadFilter();
      driftFilter.type = 'bandpass';
      driftFilter.frequency.value = 1220;
      driftFilter.Q.value = 9.5;

      const driftFilterHi = ctx.createBiquadFilter();
      driftFilterHi.type = 'bandpass';
      driftFilterHi.frequency.value = 2340;
      driftFilterHi.Q.value = 10.5;

      const driftScrubFilter = ctx.createBiquadFilter();
      driftScrubFilter.type = 'bandpass';
      driftScrubFilter.frequency.value = 520;
      driftScrubFilter.Q.value = 2.0;

      const driftHiScale = ctx.createGain();
      driftHiScale.gain.value = 0.58;
      const driftScrubScale = ctx.createGain();
      driftScrubScale.gain.value = 0.42;

      const driftGain = ctx.createGain();
      driftGain.gain.value = 0;

      noise.connect(driftFilter);
      noise.connect(driftFilterHi);
      noise.connect(driftScrubFilter);
      driftFilter.connect(driftGain);
      driftFilterHi.connect(driftHiScale);
      driftHiScale.connect(driftGain);
      driftScrubFilter.connect(driftScrubScale);
      driftScrubScale.connect(driftGain);
      driftGain.connect(sfxGain);

      // Ambient rain patter channel
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1850;
      rainFilter.Q.value = 0.55;
      const rainGain = ctx.createGain();
      rainGain.gain.value = this.rainWanted ? 0.065 : 0;
      noise.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(sfxGain);

      noise.start();

      // === Continuous Real-Time Stereo Steel-on-Guardrail Grinding Channel ===
      const scrapeNoise = ctx.createBufferSource();
      scrapeNoise.buffer = scrapeBuf;
      scrapeNoise.loop = true;

      const scrapeDrive = ctx.createWaveShaper();
      scrapeDrive.curve = this.scrapeClipCurve;
      scrapeDrive.oversample = '2x';

      // Band 1: Piercing sheet-metal screech formant (steel fender on W-beam rail)
      const scrapeScreechFilter = ctx.createBiquadFilter();
      scrapeScreechFilter.type = 'bandpass';
      scrapeScreechFilter.frequency.value = 2450;
      scrapeScreechFilter.Q.value = 4.6;
      const scrapeScreechScale = ctx.createGain();
      scrapeScreechScale.gain.value = 0.72;

      // Band 2: Hollow stamped-steel fender & door body friction resonance
      const scrapeBodyFilter = ctx.createBiquadFilter();
      scrapeBodyFilter.type = 'bandpass';
      scrapeBodyFilter.frequency.value = 880;
      scrapeBodyFilter.Q.value = 2.6;
      const scrapeBodyScale = ctx.createGain();
      scrapeBodyScale.gain.value = 0.62;

      // Band 3: High-frequency spark sizzle & clearcoat tearing
      const scrapeSparkFilter = ctx.createBiquadFilter();
      scrapeSparkFilter.type = 'highpass';
      scrapeSparkFilter.frequency.value = 4100;
      const scrapeSparkScale = ctx.createGain();
      scrapeSparkScale.gain.value = 0.34;

      // Guardrail post-pass rib flutter modulation (~10-28 Hz LFO)
      const scrapePostModGain = ctx.createGain();
      scrapePostModGain.gain.value = 0.84;
      const scrapePostLfo = ctx.createOscillator();
      scrapePostLfo.type = 'triangle';
      scrapePostLfo.frequency.value = 16;
      const scrapePostLfoDepth = ctx.createGain();
      scrapePostLfoDepth.gain.value = 0.16;
      scrapePostLfo.connect(scrapePostLfoDepth);
      scrapePostLfoDepth.connect(scrapePostModGain.gain);

      const scrapeGain = ctx.createGain();
      scrapeGain.gain.value = 0;

      scrapeNoise.connect(scrapeDrive);
      scrapeDrive.connect(scrapeScreechFilter);
      scrapeDrive.connect(scrapeBodyFilter);
      scrapeDrive.connect(scrapeSparkFilter);

      scrapeScreechFilter.connect(scrapeScreechScale);
      scrapeBodyFilter.connect(scrapeBodyScale);
      scrapeSparkFilter.connect(scrapeSparkScale);

      scrapeScreechScale.connect(scrapePostModGain);
      scrapeBodyScale.connect(scrapePostModGain);
      scrapeSparkScale.connect(scrapePostModGain);

      scrapePostModGain.connect(scrapeGain);

      let scrapePanner: StereoPannerNode | null = null;
      if (typeof ctx.createStereoPanner === 'function') {
        scrapePanner = ctx.createStereoPanner();
        scrapePanner.pan.value = 0;
        scrapeGain.connect(scrapePanner);
        scrapePanner.connect(sfxGain);
      } else {
        scrapeGain.connect(sfxGain);
      }

      scrapeNoise.start();
      scrapePostLfo.start();

      this.windNoise = noise;
      this.exhaustNoiseFilter = exhaustNoiseFilter;
      this.exhaustNoiseGain = exhaustNoiseGain;
      this.roadRumbleFilter = roadRumbleFilter;
      this.roadRumbleGain = roadRumbleGain;
      this.windFilter = windFilter;
      this.windGain = windGain;
      this.driftFilter = driftFilter;
      this.driftFilterHi = driftFilterHi;
      this.driftScrubFilter = driftScrubFilter;
      this.driftGain = driftGain;
      this.rainFilter = rainFilter;
      this.rainGain = rainGain;
      this.scrapeNoise = scrapeNoise;
      this.scrapeScreechFilter = scrapeScreechFilter;
      this.scrapeBodyFilter = scrapeBodyFilter;
      this.scrapeSparkFilter = scrapeSparkFilter;
      this.scrapePostLfo = scrapePostLfo;
      this.scrapeGain = scrapeGain;
      this.scrapePanner = scrapePanner;

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  public setMuted(muted: boolean, persist = true): void {
    this.muted = muted;
    this.music.setMuted(muted);
    if (persist) {
      this.savePersistedAudioSettings();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 1.0,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  public setSfxVolume(level: number): void {
    const clamped = Math.max(0, Math.min(1, level));
    this.sfxVolume = clamped;
    this.savePersistedAudioSettings();
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(
        BASE_SFX_GAIN * clamped,
        this.ctx.currentTime,
        0.03,
      );
    }
  }

  public setMusicVolume(level: number): void {
    const clamped = Math.max(0, Math.min(1, level));
    this.musicVolume = clamped;
    this.music.setVolume(clamped);
    this.savePersistedAudioSettings();
  }

  public getAudioSettings(): AudioSettings {
    return {
      muted: this.muted,
      sfxVolume: this.sfxVolume,
      musicVolume: this.musicVolume,
    };
  }

  public playVolumePreview(): void {
    this.init();
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    try {
      const now = this.ctx.currentTime;
      // Clean metallic switch + subtle exhaust rev blip preview
      this.triggerMetallicPing(now, 660, 0.16, 0.14);
      this.triggerMetallicPing(now + 0.055, 880, 0.14, 0.16);
    } catch {
      // ignore preview errors
    }
  }

  public setRainActive(active: boolean): void {
    this.rainWanted = active;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(
        active ? 0.065 : 0,
        this.ctx.currentTime,
        0.2,
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public startMusicIfEnabled(restartFromBeginning = false): void {
    this.init();
    if (this.musicEnabled) {
      this.music.start(restartFromBeginning);
    }
  }

  public pauseMusic(): void {
    this.music.pause();
  }

  public toggleMusic(): MusicPlayerState {
    this.init();
    if (this.music.isPlaying()) {
      this.musicEnabled = false;
      this.music.pause();
    } else {
      this.musicEnabled = true;
      this.music.start();
    }
    return this.getMusicState();
  }

  public getMusicState(): MusicPlayerState {
    return {
      playing: this.music.isPlaying(),
      enabled: this.musicEnabled,
      track: this.music.getCurrentTrack(),
    };
  }

  public setCarProfile(modelId: CarModelId): void {
    this.carModelId = modelId;
    const profile = ENGINE_PROFILES[modelId];
    if (this.engineOsc1) this.engineOsc1.type = profile.osc1Type;
    if (this.engineOsc2) this.engineOsc2.type = profile.osc2Type;
    if (this.engineSubGain && this.ctx) {
      this.engineSubGain.gain.setTargetAtTime(
        profile.osc2Gain * 0.72,
        this.ctx.currentTime,
        0.04,
      );
    }
    if (this.engineFilter && this.ctx) {
      this.engineFilter.Q.setTargetAtTime(
        Math.min(3.2, profile.filterQ * 0.85),
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  /** Helper: crisp metallic ping with realistic harmonic+inharmonic partial decay */
  private triggerMetallicPing(
    start: number,
    baseHz: number,
    gainLevel: number,
    decaySec: number,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const ratios = [1.0, 2.01, 3.04];
    const weights = [0.65, 0.28, 0.12];
    for (let i = 0; i < ratios.length; i++) {
      const freq = baseHz * ratios[i];
      if (freq > this.ctx.sampleRate * 0.42) continue;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      const d = decaySec * Math.pow(0.72, i);
      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(gainLevel * weights[i], start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + d);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(start);
      osc.stop(start + d + 0.02);
    }
  }

  /** Subtle crisp exhaust gear-shift crackle / turbo wastegate flutter ("pop-pssh!") */
  private triggerExhaustPop(isBlowOff: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted || !this.whiteNoiseBuffer) return;
    const now = this.ctx.currentTime;

    // 1. Exhaust backfire pop thump
    const pop = this.ctx.createBufferSource();
    pop.buffer = this.whiteNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isBlowOff ? 2400 : 320, now);
    bp.frequency.exponentialRampToValueAtTime(isBlowOff ? 820 : 120, now + 0.14);
    bp.Q.value = isBlowOff ? 2.4 : 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(isBlowOff ? 0.15 : 0.22, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, now + (isBlowOff ? 0.16 : 0.095));
    pop.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    pop.onended = () => {
      pop.disconnect();
      bp.disconnect();
      g.disconnect();
    };
    pop.start(now, Math.random() * 0.4, 0.18);

    // 2. Secondary turbo flutter pulse ("tu-tu") when lifting off nitro
    if (isBlowOff) {
      for (let i = 0; i < 2; i++) {
        const t = now + 0.045 + i * 0.048;
        const fl = this.ctx.createBufferSource();
        fl.buffer = this.whiteNoiseBuffer;
        const fbp = this.ctx.createBiquadFilter();
        fbp.type = 'bandpass';
        fbp.frequency.setValueAtTime(2900 - i * 480, t);
        fbp.Q.value = 5.2;
        const fg = this.ctx.createGain();
        fg.gain.setValueAtTime(0.0008, t);
        fg.gain.linearRampToValueAtTime(0.095 - i * 0.028, t + 0.006);
        fg.gain.exponentialRampToValueAtTime(0.0008, t + 0.042);
        fl.connect(fbp);
        fbp.connect(fg);
        fg.connect(this.sfxGain);
        fl.onended = () => {
          fl.disconnect();
          fbp.disconnect();
          fg.disconnect();
        };
        fl.start(t, Math.random() * 0.4, 0.05);
      }
    }
  }

  public updateEngine(
    speedRatio: number,
    rpmRatio: number,
    active: boolean,
    nitroActive = false,
    driftIntensity = 0,
    scrapeIntensity = 0,
    scrapePan = 0,
  ): void {
    if (!this.initialized || !this.ctx) return;
    const nowMs = performance.now();
    // Throttle continuous AudioParam updates to ~30Hz (indistinguishable with 50-80ms smoothing, saves 120Hz overhead)
    // Bypass throttle immediately when scrape intensity changes sharply so barrier touch feels instant
    if (
      active === this.lastEngineActive &&
      scrapeIntensity <= 0.01 &&
      nowMs - this.lastEngineUpdateMs < 32
    ) {
      return;
    }
    this.lastEngineUpdateMs = nowMs;
    this.lastEngineActive = active;
    const now = this.ctx.currentTime;
    const profile = ENGINE_PROFILES[this.carModelId];

    if (!active) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.exhaustNoiseGain?.gain.setTargetAtTime(0, now, 0.08);
      this.roadRumbleGain?.gain.setTargetAtTime(0, now, 0.08);
      this.windGain?.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain?.gain.setTargetAtTime(0, now, 0.06);
      this.turboGain?.gain.setTargetAtTime(0, now, 0.06);
      this.scrapeGain?.gain.setTargetAtTime(0, now, 0.035);
      this.engineOsc1?.frequency.setTargetAtTime(profile.idleHz, now, 0.1);
      this.engineOsc2?.frequency.setTargetAtTime(
        profile.idleHz * profile.osc2Ratio,
        now,
        0.1,
      );
      this.engineOscSub?.frequency.setTargetAtTime(profile.idleHz * 0.5, now, 0.1);
      this.prevRpmRatio = 0;
      this.prevNitroActive = false;
      return;
    }

    // Automatic realistic gear-shift exhaust crackle & turbo blow-off valve detection
    if (nowMs - this.lastBackfireMs > 460) {
      if (this.prevNitroActive && !nitroActive && speedRatio > 0.25) {
        this.lastBackfireMs = nowMs;
        this.triggerExhaustPop(true);
      } else if (
        this.prevRpmRatio - rpmRatio > 0.17 &&
        speedRatio > 0.22 &&
        this.prevRpmRatio > 0.52
      ) {
        this.lastBackfireMs = nowMs;
        this.triggerExhaustPop(false);
      }
    }
    this.prevRpmRatio = rpmRatio;
    this.prevNitroActive = nitroActive;

    const nitroPitchBoost = nitroActive ? 1.22 : 1.0;
    const baseFreq =
      (profile.baseHz +
        rpmRatio * profile.rpmSpanHz +
        speedRatio * profile.speedSpanHz) *
      nitroPitchBoost;

    this.engineOsc1?.frequency.setTargetAtTime(baseFreq, now, 0.048);
    this.engineOsc2?.frequency.setTargetAtTime(
      baseFreq * profile.osc2Ratio,
      now,
      0.048,
    );
    this.engineOscSub?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.052);

    this.exhaustBodyFilter?.frequency.setTargetAtTime(
      175 + rpmRatio * 290 + (nitroActive ? 95 : 0),
      now,
      0.06,
    );
    this.engineFilter?.frequency.setTargetAtTime(
      (profile.filterBaseHz +
        rpmRatio * profile.filterRpmSpanHz * 1.15 +
        speedRatio * 320) *
        (nitroActive ? 1.52 : 1),
      now,
      0.055,
    );
    this.engineGain?.gain.setTargetAtTime(
      profile.gainBase * 0.88 + rpmRatio * 0.105 + (nitroActive ? 0.065 : 0),
      now,
      0.055,
    );

    // Exhaust tailpipe air-roar texture grows with throttle/RPM & nitro
    this.exhaustNoiseFilter?.frequency.setTargetAtTime(
      240 + rpmRatio * 680 + (nitroActive ? 480 : 0),
      now,
      0.06,
    );
    this.exhaustNoiseGain?.gain.setTargetAtTime(
      0.045 + rpmRatio * 0.12 + (nitroActive ? 0.15 : 0),
      now,
      0.06,
    );

    // Subtle turbocharger compressor spool whine above mid-RPM / during nitro
    const turboSpool = Math.max(0, rpmRatio - 0.32) * (nitroActive ? 1.7 : 0.72);
    this.turboOsc?.frequency.setTargetAtTime(
      1650 + rpmRatio * 1850 + (nitroActive ? 780 : 0),
      now,
      0.07,
    );
    this.turboGain?.gain.setTargetAtTime(
      Math.min(0.052, turboSpool * 0.038),
      now,
      0.08,
    );

    // Low-frequency highway tire-on-asphalt road rumble
    this.roadRumbleFilter?.frequency.setTargetAtTime(
      125 + speedRatio * 165,
      now,
      0.08,
    );
    this.roadRumbleGain?.gain.setTargetAtTime(
      Math.min(0.28, speedRatio * 0.24),
      now,
      0.08,
    );

    // Windshield aerodynamic wind rush at highway speed
    this.windFilter?.frequency.setTargetAtTime(
      340 + speedRatio * 1120 + (nitroActive ? 520 : 0),
      now,
      0.08,
    );
    this.windGain?.gain.setTargetAtTime(
      Math.max(0, speedRatio - 0.14) * 0.34 + (nitroActive ? 0.2 : 0),
      now,
      0.08,
    );

    // Dual-band performance tire screech + asphalt scrub when sliding/drifting
    this.driftFilter?.frequency.setTargetAtTime(
      1140 + driftIntensity * 420 + speedRatio * 120,
      now,
      0.055,
    );
    this.driftFilterHi?.frequency.setTargetAtTime(
      2180 + driftIntensity * 640 + speedRatio * 180,
      now,
      0.055,
    );
    this.driftScrubFilter?.frequency.setTargetAtTime(
      460 + driftIntensity * 190,
      now,
      0.06,
    );
    this.driftGain?.gain.setTargetAtTime(
      Math.min(0.24, driftIntensity * 0.25),
      now,
      0.06,
    );

    // Continuous stereo metal-on-guardrail scraping resonance (scales pitch & post rhythm with speed)
    const clampedScrape = Math.max(0, Math.min(1.2, scrapeIntensity));
    if (clampedScrape > 0.01) {
      this.scrapeScreechFilter?.frequency.setTargetAtTime(
        1980 + speedRatio * 1450 + clampedScrape * 280,
        now,
        0.04,
      );
      this.scrapeBodyFilter?.frequency.setTargetAtTime(
        680 + speedRatio * 540,
        now,
        0.04,
      );
      this.scrapeSparkFilter?.frequency.setTargetAtTime(
        3900 + speedRatio * 1100,
        now,
        0.05,
      );
      this.scrapePostLfo?.frequency.setTargetAtTime(
        10.5 + speedRatio * 17.5,
        now,
        0.05,
      );
      this.scrapePanner?.pan.setTargetAtTime(
        Math.max(-0.82, Math.min(0.82, scrapePan)),
        now,
        0.025,
      );
      this.scrapeGain?.gain.setTargetAtTime(
        Math.min(0.54, clampedScrape * (0.28 + speedRatio * 0.22)),
        now,
        0.022,
      );
    } else {
      this.scrapeGain?.gain.setTargetAtTime(0, now, 0.048);
    }
  }

  /** Realistic NOS solenoid burst + roaring jet afterburner ignition + sub-punch */
  public playNitroIgnite(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Deep combustion ignition sub-thump
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(108, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.28);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.42, now + 0.014);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.onended = () => {
      sub.disconnect();
      subGain.disconnect();
    };
    sub.start(now);
    sub.stop(now + 0.34);

    // 2. Pressurized NOS valve hiss + sweeping afterburner jet roar
    if (this.pinkNoiseBuffer) {
      const roar = this.ctx.createBufferSource();
      roar.buffer = this.pinkNoiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(360, now);
      bp.frequency.exponentialRampToValueAtTime(1850, now + 0.14);
      bp.frequency.exponentialRampToValueAtTime(760, now + 0.48);
      bp.Q.value = 1.1;

      const rGain = this.ctx.createGain();
      rGain.gain.setValueAtTime(0.001, now);
      rGain.gain.linearRampToValueAtTime(0.55, now + 0.025);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

      roar.connect(bp);
      bp.connect(rGain);
      rGain.connect(this.sfxGain);
      roar.onended = () => {
        roar.disconnect();
        bp.disconnect();
        rGain.disconnect();
      };
      roar.start(now, Math.random() * 0.4, 0.52);
    }

    // 3. Subtle turbine spool-up whistle
    const turbine = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    turbine.type = 'sine';
    turbine.frequency.setValueAtTime(920, now);
    turbine.frequency.exponentialRampToValueAtTime(2480, now + 0.34);
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(0.075, now + 0.06);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    turbine.connect(tGain);
    tGain.connect(this.sfxGain);
    turbine.onended = () => {
      turbine.disconnect();
      tGain.disconnect();
    };
    turbine.start(now);
    turbine.stop(now + 0.4);
  }

  /** Authentic high-speed Doppler wind-displacement whoosh when threading past traffic */
  public playNearMiss(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Broadband Doppler air-displacement whoosh ("VVVOOOOSH!")
    if (this.pinkNoiseBuffer) {
      const whoosh = this.ctx.createBufferSource();
      whoosh.buffer = this.pinkNoiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(1580, now + 0.065);
      bp.frequency.exponentialRampToValueAtTime(195, now + 0.28);
      bp.Q.value = 1.5;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.46, now + 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      whoosh.connect(bp);
      bp.connect(gain);
      gain.connect(this.sfxGain);
      whoosh.onended = () => {
        whoosh.disconnect();
        bp.disconnect();
        gain.disconnect();
      };
      whoosh.start(now, Math.random() * 0.5, 0.32);
    }

    // 2. Aerodynamic pressure buffeting thump as slipstreams collide
    const airThump = this.ctx.createOscillator();
    const aGain = this.ctx.createGain();
    airThump.type = 'sine';
    airThump.frequency.setValueAtTime(115, now + 0.025);
    airThump.frequency.exponentialRampToValueAtTime(42, now + 0.19);
    aGain.gain.setValueAtTime(0.001, now + 0.025);
    aGain.gain.linearRampToValueAtTime(0.18, now + 0.05);
    aGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    airThump.connect(aGain);
    aGain.connect(this.sfxGain);
    airThump.onended = () => {
      airThump.disconnect();
      aGain.disconnect();
    };
    airThump.start(now + 0.025);
    airThump.stop(now + 0.23);
  }

  /**
   * Realistic multi-layered vehicular scraping for guardrail slams, car-to-car side swipes,
   * paint-swapping fender rubs, and roadwork barrier impacts.
   */
  public playScrape(options: ScrapeSoundOptions = {}): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const surface = options.surface ?? 'car';
    const intensity = Math.max(0.32, Math.min(1.35, options.intensity ?? 0.82));
    const speedRatio = Math.max(0.15, Math.min(1.35, options.speedRatio ?? 0.68));
    const pan = Math.max(-0.85, Math.min(0.85, options.pan ?? 0));
    const pitchVar = 0.93 + Math.random() * 0.14;

    // Shared saturated stereo bus glues metal crunch + friction drag + spark crackles
    const scrapeBus = ctx.createGain();
    scrapeBus.gain.setValueAtTime(0.95 * Math.min(1.18, 0.65 + intensity * 0.42), now);

    const shaper = ctx.createWaveShaper();
    if (this.scrapeClipCurve) {
      shaper.curve = this.scrapeClipCurve;
      shaper.oversample = '2x';
    }

    let panner: StereoPannerNode | null = null;
    scrapeBus.connect(shaper);
    if (typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, now);
      shaper.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      shaper.connect(this.sfxGain);
    }

    const dragDur =
      surface === 'car'
        ? 0.22 + intensity * 0.16
        : surface === 'guardrail'
          ? 0.26 + intensity * 0.14
          : 0.3 + intensity * 0.14;

    // === LAYER 1: Non-Tonal Chassis Body Knock / Door Panel Buckling Thump ===
    const thumpLevel =
      surface === 'car'
        ? intensity < 0.52
          ? 0.16
          : 0.44 * Math.min(1.2, intensity)
        : surface === 'guardrail'
          ? 0.48 * Math.min(1.2, intensity)
          : 0.58 * Math.min(1.25, intensity);

    const thud = ctx.createOscillator();
    const thudLp = ctx.createBiquadFilter();
    const thudGain = ctx.createGain();
    thud.type = 'sawtooth';
    const thudStartHz =
      surface === 'guardrail' ? 104 : surface === 'barrier' ? 112 : 126;
    thud.frequency.setValueAtTime(thudStartHz * pitchVar, now);
    thud.frequency.exponentialRampToValueAtTime(36, now + 0.11);
    thudLp.type = 'lowpass';
    thudLp.frequency.setValueAtTime(surface === 'car' ? 320 : 280, now);
    thudLp.frequency.exponentialRampToValueAtTime(95, now + 0.12);
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.linearRampToValueAtTime(thumpLevel, now + 0.005);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    thud.connect(thudLp);
    thudLp.connect(thudGain);
    thudGain.connect(scrapeBus);
    thud.onended = () => {
      thud.disconnect();
      thudLp.disconnect();
      thudGain.disconnect();
    };
    thud.start(now);
    thud.stop(now + 0.145);

    // Mid-low compressed sheet-metal crunch burst (doors/fenders flexing on contact)
    if (this.pinkNoiseBuffer && intensity >= 0.48) {
      const crunch = ctx.createBufferSource();
      crunch.buffer = this.pinkNoiseBuffer;
      const crunchBp = ctx.createBiquadFilter();
      crunchBp.type = 'bandpass';
      crunchBp.frequency.setValueAtTime(
        (surface === 'barrier' ? 420 : 540) * pitchVar,
        now,
      );
      crunchBp.frequency.exponentialRampToValueAtTime(165, now + 0.14);
      crunchBp.Q.value = 1.3;
      const crunchGain = ctx.createGain();
      crunchGain.gain.setValueAtTime(0.001, now);
      crunchGain.gain.linearRampToValueAtTime(
        0.48 * Math.min(1.2, intensity),
        now + 0.006,
      );
      crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      crunch.connect(crunchBp);
      crunchBp.connect(crunchGain);
      crunchGain.connect(scrapeBus);
      crunch.onended = () => {
        crunch.disconnect();
        crunchBp.disconnect();
        crunchGain.disconnect();
      };
      crunch.start(now, Math.random() * 0.7, 0.165);
    }

    // === LAYER 2: Dual-Formant Steel-on-Steel Scraping Drag (Paint & Fender Shear) ===
    const frictionBuf = this.scrapeNoiseBuffer ?? this.whiteNoiseBuffer;
    if (frictionBuf) {
      const drag = ctx.createBufferSource();
      drag.buffer = frictionBuf;
      drag.playbackRate.setValueAtTime(
        (0.84 + speedRatio * 0.34) * pitchVar,
        now,
      );

      // Formant A: Hollow car-fender / door panel mid-body scrape
      const bodyBp = ctx.createBiquadFilter();
      bodyBp.type = 'bandpass';
      const bodyStartHz =
        (surface === 'barrier' ? 760 : surface === 'guardrail' ? 980 : 1120) *
        (0.85 + speedRatio * 0.35) *
        pitchVar;
      bodyBp.frequency.setValueAtTime(bodyStartHz, now);
      bodyBp.frequency.exponentialRampToValueAtTime(bodyStartHz * 0.46, now + dragDur);
      bodyBp.Q.value = surface === 'car' ? 2.4 : 2.9;

      // Formant B: Sharp steel-on-steel screech & tearing paint shear
      const screechBp = ctx.createBiquadFilter();
      screechBp.type = 'bandpass';
      const screechStartHz =
        (surface === 'barrier' ? 1850 : surface === 'guardrail' ? 2580 : 2880) *
        (0.82 + speedRatio * 0.36) *
        pitchVar;
      screechBp.frequency.setValueAtTime(screechStartHz, now);
      screechBp.frequency.exponentialRampToValueAtTime(
        screechStartHz * 0.52,
        now + dragDur,
      );
      screechBp.Q.value = surface === 'car' ? 3.8 : 4.4;

      // Formant C: Fine spark hiss & clearcoat stripping
      const sparkHp = ctx.createBiquadFilter();
      sparkHp.type = 'highpass';
      sparkHp.frequency.setValueAtTime(4200, now);

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.001, now);
      bodyGain.gain.linearRampToValueAtTime(0.54 * intensity, now + 0.012);
      bodyGain.gain.exponentialRampToValueAtTime(0.18 * intensity, now + dragDur * 0.58);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + dragDur);

      const screechGain = ctx.createGain();
      screechGain.gain.setValueAtTime(0.001, now);
      screechGain.gain.linearRampToValueAtTime(
        (surface === 'barrier' ? 0.36 : 0.62) * intensity,
        now + 0.014,
      );
      screechGain.gain.exponentialRampToValueAtTime(0.2 * intensity, now + dragDur * 0.54);
      screechGain.gain.exponentialRampToValueAtTime(0.001, now + dragDur);

      const sparkGain = ctx.createGain();
      sparkGain.gain.setValueAtTime(0.001, now);
      sparkGain.gain.linearRampToValueAtTime(0.28 * intensity, now + 0.01);
      sparkGain.gain.exponentialRampToValueAtTime(0.001, now + dragDur * 0.85);

      drag.connect(bodyBp);
      drag.connect(screechBp);
      drag.connect(sparkHp);

      bodyBp.connect(bodyGain);
      screechBp.connect(screechGain);
      sparkHp.connect(sparkGain);

      bodyGain.connect(scrapeBus);
      screechGain.connect(scrapeBus);
      sparkGain.connect(scrapeBus);

      drag.onended = () => {
        drag.disconnect();
        bodyBp.disconnect();
        screechBp.disconnect();
        sparkHp.disconnect();
        bodyGain.disconnect();
        screechGain.disconnect();
        sparkGain.disconnect();
        scrapeBus.disconnect();
        shaper.disconnect();
        panner?.disconnect();
      };
      drag.start(now, Math.random() * 0.65, dragDur + 0.02);
    }

    // === LAYER 3: Damped Inharmonic Stamped-Steel Panel Clank (Zero Musical Ringing) ===
    const clankBase =
      (surface === 'guardrail' ? 330 : surface === 'barrier' ? 245 : 295) * pitchVar;
    const clankDur = surface === 'guardrail' ? 0.095 : 0.075;
    const c1 = ctx.createOscillator();
    const c2 = ctx.createOscillator();
    const cBp = ctx.createBiquadFilter();
    const cGain = ctx.createGain();
    c1.type = 'triangle';
    c2.type = 'square';
    c1.frequency.setValueAtTime(clankBase, now);
    c1.frequency.exponentialRampToValueAtTime(clankBase * 0.84, now + clankDur);
    // Strong inharmonic ratio (2.69x) emulates stiff bent automotive steel / guardrail beam
    c2.frequency.setValueAtTime(clankBase * 2.69, now);
    cBp.type = 'bandpass';
    cBp.frequency.setValueAtTime(clankBase * 1.95, now);
    cBp.Q.value = 1.9;
    cGain.gain.setValueAtTime(0.001, now);
    cGain.gain.linearRampToValueAtTime(0.15 * Math.min(1.15, intensity), now + 0.004);
    cGain.gain.exponentialRampToValueAtTime(0.0008, now + clankDur);
    c1.connect(cBp);
    c2.connect(cBp);
    cBp.connect(cGain);
    cGain.connect(scrapeBus);
    c1.onended = () => {
      c1.disconnect();
      c2.disconnect();
      cBp.disconnect();
      cGain.disconnect();
    };
    c1.start(now);
    c2.start(now);
    c1.stop(now + clankDur + 0.015);
    c2.stop(now + clankDur + 0.015);

    // === LAYER 4: Mirror / Trim Plastic Crack & High-Velocity Spark Spits ===
    if (this.whiteNoiseBuffer) {
      const spitCount = surface === 'car' ? (intensity > 0.75 ? 4 : 2) : 3;
      for (let i = 0; i < spitCount; i++) {
        const st = now + 0.015 + i * 0.042 + Math.random() * 0.025;
        const sDur = 0.018 + Math.random() * 0.022;
        const spit = ctx.createBufferSource();
        spit.buffer = this.whiteNoiseBuffer;
        const spitBp = ctx.createBiquadFilter();
        spitBp.type = 'bandpass';
        spitBp.frequency.setValueAtTime(3400 + Math.random() * 3400, st);
        spitBp.Q.value = 2.5;
        const spitGain = ctx.createGain();
        spitGain.gain.setValueAtTime(0.001, st);
        spitGain.gain.linearRampToValueAtTime(
          (0.18 - i * 0.028) * Math.min(1.15, intensity),
          st + 0.003,
        );
        spitGain.gain.exponentialRampToValueAtTime(0.0008, st + sDur);
        spit.connect(spitBp);
        spitBp.connect(spitGain);
        spitGain.connect(scrapeBus);
        spit.onended = () => {
          spit.disconnect();
          spitBp.disconnect();
          spitGain.disconnect();
        };
        spit.start(st, Math.random() * 0.7, sDur + 0.01);
      }
    }
  }

  /** Crisp stereo steel guardrail-post tick & spark spit synced with ongoing rail grinding */
  public playGuardrailPostTick(side: number, speedRatio = 0.65): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = Math.max(-0.82, Math.min(0.82, side * 0.72));
    const clampedSpeed = Math.max(0.2, Math.min(1.3, speedRatio));
    const pitchVar = 0.9 + Math.random() * 0.2;

    let dest: AudioNode = this.sfxGain;
    let panner: StereoPannerNode | null = null;
    if (typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, now);
      panner.connect(this.sfxGain);
      dest = panner;
    }

    // 1. Short metallic W-beam post knock (heavily damped inharmonic steel tick)
    const fBase = (290 + clampedSpeed * 110) * pitchVar;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc1.type = 'triangle';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(fBase, now);
    osc1.frequency.exponentialRampToValueAtTime(fBase * 0.82, now + 0.048);
    osc2.frequency.setValueAtTime(fBase * 2.74, now);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(fBase * 2.1, now);
    bp.Q.value = 2.2;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11 + clampedSpeed * 0.05, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.052);
    osc1.connect(bp);
    osc2.connect(bp);
    bp.connect(g);
    g.connect(dest);
    osc1.onended = () => {
      osc1.disconnect();
      osc2.disconnect();
      bp.disconnect();
      g.disconnect();
    };
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.06);
    osc2.stop(now + 0.06);

    // 2. High-velocity spark burst spit
    const buf = this.scrapeNoiseBuffer ?? this.whiteNoiseBuffer;
    if (buf) {
      const spit = ctx.createBufferSource();
      spit.buffer = buf;
      const sBp = ctx.createBiquadFilter();
      sBp.type = 'bandpass';
      sBp.frequency.setValueAtTime((2400 + clampedSpeed * 1800) * pitchVar, now);
      sBp.Q.value = 2.1;
      const sG = ctx.createGain();
      sG.gain.setValueAtTime(0.001, now);
      sG.gain.linearRampToValueAtTime(0.2 + clampedSpeed * 0.1, now + 0.005);
      sG.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
      spit.connect(sBp);
      sBp.connect(sG);
      sG.connect(dest);
      spit.onended = () => {
        spit.disconnect();
        sBp.disconnect();
        sG.disconnect();
        panner?.disconnect();
      };
      spit.start(now, Math.random() * 0.7, 0.105);
    } else if (panner) {
      osc1.onended = () => {
        osc1.disconnect();
        osc2.disconnect();
        bp.disconnect();
        g.disconnect();
        panner?.disconnect();
      };
    }
  }

  /**
   * Clean, weighty, realistic sports-car touchdown on highway asphalt:
   *  1) Instant front-axle rubber-on-asphalt contact smack + tight low-end tire thump
   *  2) Micro-staggered (+26ms) rear-axle & full chassis weight settle ("THUD-DUMF")
   *  3) Subtle, natural wide-band hydraulic coilover compression
   *  4) Brief dry splitter/diffuser tarmac kiss only on extreme heavy stunt landings
   */
  public playLanding(intensity = 0.82, isHeavyStunt = false): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const lvl = Math.max(0.4, Math.min(1.18, intensity));
    const pitchVar = 0.95 + Math.random() * 0.1;

    // Clean bus straight into master compressor (no harsh waveshaper intermodulation!)
    const landGain = ctx.createGain();
    landGain.gain.setValueAtTime(isHeavyStunt ? 1.44 : 1.28, now);
    landGain.connect(this.sfxGain);

    // === LAYER 1: Instant Front-Axle Rubber Contact & Tight Low-End Thump (0ms) ===
    const frontSub = ctx.createOscillator();
    const frontSubGain = ctx.createGain();
    frontSub.type = 'sine';
    frontSub.frequency.setValueAtTime(108 * pitchVar, now);
    frontSub.frequency.exponentialRampToValueAtTime(44, now + 0.028);
    frontSub.frequency.exponentialRampToValueAtTime(32, now + 0.115);
    frontSubGain.gain.setValueAtTime(0.001, now);
    frontSubGain.gain.linearRampToValueAtTime(0.68 * lvl, now + 0.0018);
    frontSubGain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
    frontSub.connect(frontSubGain);
    frontSubGain.connect(landGain);
    frontSub.onended = () => {
      frontSub.disconnect();
      frontSubGain.disconnect();
    };
    frontSub.start(now);
    frontSub.stop(now + 0.135);

    if (this.pinkNoiseBuffer) {
      // Dry pneumatic rubber-on-asphalt smack (instant 1.5ms transient)
      const slap = ctx.createBufferSource();
      slap.buffer = this.pinkNoiseBuffer;
      const slapHp = ctx.createBiquadFilter();
      slapHp.type = 'highpass';
      slapHp.frequency.setValueAtTime(95, now);
      const slapLp = ctx.createBiquadFilter();
      slapLp.type = 'lowpass';
      slapLp.frequency.setValueAtTime(720 * pitchVar, now);
      slapLp.frequency.exponentialRampToValueAtTime(175, now + 0.055);
      slapLp.Q.value = 0.75;
      const slapGain = ctx.createGain();
      slapGain.gain.setValueAtTime(0.001, now);
      slapGain.gain.linearRampToValueAtTime(0.7 * lvl, now + 0.0015);
      slapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.078);
      slap.connect(slapHp);
      slapHp.connect(slapLp);
      slapLp.connect(slapGain);
      slapGain.connect(landGain);
      slap.onended = () => {
        slap.disconnect();
        slapHp.disconnect();
        slapLp.disconnect();
        slapGain.disconnect();
      };
      slap.start(now, Math.random() * 0.65, 0.09);
    }

    // === LAYER 2: Rear-Axle & Full Chassis Weight Settle (+26ms -> 195ms) ===
    const tSettle = now + 0.026;
    const bodySub = ctx.createOscillator();
    const bodySubGain = ctx.createGain();
    bodySub.type = 'sine';
    bodySub.frequency.setValueAtTime((isHeavyStunt ? 88 : 82) * pitchVar, tSettle);
    bodySub.frequency.exponentialRampToValueAtTime(36, tSettle + 0.044);
    bodySub.frequency.exponentialRampToValueAtTime(28, tSettle + 0.155);
    bodySubGain.gain.setValueAtTime(0.001, tSettle);
    bodySubGain.gain.linearRampToValueAtTime(0.76 * lvl, tSettle + 0.0025);
    bodySubGain.gain.exponentialRampToValueAtTime(0.18 * lvl, tSettle + 0.075);
    bodySubGain.gain.exponentialRampToValueAtTime(0.001, tSettle + 0.175);
    bodySub.connect(bodySubGain);
    bodySubGain.connect(landGain);
    bodySub.onended = () => {
      bodySub.disconnect();
      bodySubGain.disconnect();
      landGain.disconnect();
    };
    bodySub.start(tSettle);
    bodySub.stop(tSettle + 0.195);

    if (this.pinkNoiseBuffer) {
      // Warm car-body / cabin cavity whump (gives genuine 1.5-ton physical mass)
      const cavity = ctx.createBufferSource();
      cavity.buffer = this.pinkNoiseBuffer;
      const cavityLp = ctx.createBiquadFilter();
      cavityLp.type = 'lowpass';
      cavityLp.frequency.setValueAtTime(285 * pitchVar, tSettle);
      cavityLp.frequency.exponentialRampToValueAtTime(92, tSettle + 0.13);
      cavityLp.Q.value = 1.05;
      const cavityGain = ctx.createGain();
      cavityGain.gain.setValueAtTime(0.001, tSettle);
      cavityGain.gain.linearRampToValueAtTime(0.66 * lvl, tSettle + 0.003);
      cavityGain.gain.exponentialRampToValueAtTime(0.001, tSettle + 0.155);
      cavity.connect(cavityLp);
      cavityLp.connect(cavityGain);
      cavityGain.connect(landGain);
      cavity.onended = () => {
        cavity.disconnect();
        cavityLp.disconnect();
        cavityGain.disconnect();
      };
      cavity.start(tSettle, Math.random() * 0.65, 0.165);

      // === LAYER 3: Damped Hydraulic Coilover Compression (wide, natural, non-whistling) ===
      const tShock = now + 0.014;
      const shock = ctx.createBufferSource();
      shock.buffer = this.pinkNoiseBuffer;
      const shockBp = ctx.createBiquadFilter();
      shockBp.type = 'bandpass';
      shockBp.frequency.setValueAtTime(490 * pitchVar, tShock);
      shockBp.frequency.exponentialRampToValueAtTime(235, tShock + 0.125);
      shockBp.Q.value = 0.85;
      const shockGain = ctx.createGain();
      shockGain.gain.setValueAtTime(0.001, tShock);
      shockGain.gain.linearRampToValueAtTime(0.28 * lvl, tShock + 0.008);
      shockGain.gain.exponentialRampToValueAtTime(0.001, tShock + 0.135);
      shock.connect(shockBp);
      shockBp.connect(shockGain);
      shockGain.connect(landGain);
      shock.onended = () => {
        shock.disconnect();
        shockBp.disconnect();
        shockGain.disconnect();
      };
      shock.start(tShock, Math.random() * 0.65, 0.145);
    }

    // === LAYER 4: Subtle Dry Diffuser Tarmac Kiss (heavy barrel-roll / max drop only) ===
    if (this.whiteNoiseBuffer && (isHeavyStunt || lvl >= 1.04)) {
      const tKiss = now + 0.022;
      const kiss = ctx.createBufferSource();
      kiss.buffer = this.whiteNoiseBuffer;
      const kissBp = ctx.createBiquadFilter();
      kissBp.type = 'bandpass';
      kissBp.frequency.setValueAtTime(1650 * pitchVar, tKiss);
      kissBp.frequency.exponentialRampToValueAtTime(920, tKiss + 0.062);
      kissBp.Q.value = 1.4;
      const kissGain = ctx.createGain();
      kissGain.gain.setValueAtTime(0.001, tKiss);
      kissGain.gain.linearRampToValueAtTime(
        (isHeavyStunt ? 0.15 : 0.1) * lvl,
        tKiss + 0.003,
      );
      kissGain.gain.exponentialRampToValueAtTime(0.001, tKiss + 0.068);
      kiss.connect(kissBp);
      kissBp.connect(kissGain);
      kissGain.connect(landGain);
      kiss.onended = () => {
        kiss.disconnect();
        kissBp.disconnect();
        kissGain.disconnect();
      };
      kiss.start(tKiss, Math.random() * 0.5, 0.075);
    }
  }

  /** Multi-layered violent vehicular wreck: saturated impact + crumpled metal + shattering glass */
  public playCrash(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Massive soft-clipped low-end chassis impact punch
    const sub = this.ctx.createOscillator();
    const shaper = this.ctx.createWaveShaper();
    if (this.softClipCurve) shaper.curve = this.softClipCurve;
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(138, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.46);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.76, now + 0.008);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
    sub.connect(shaper);
    shaper.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.onended = () => {
      sub.disconnect();
      shaper.disconnect();
      subGain.disconnect();
    };
    sub.start(now);
    sub.stop(now + 0.56);

    // 2. Heavy crumpled sheet-metal crunch roar
    if (this.explosionNoiseBuffer) {
      const crunch = this.ctx.createBufferSource();
      crunch.buffer = this.explosionNoiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650, now);
      bp.frequency.exponentialRampToValueAtTime(260, now + 0.52);
      bp.Q.value = 0.85;
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.68, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
      crunch.connect(bp);
      bp.connect(cGain);
      cGain.connect(this.sfxGain);
      crunch.onended = () => {
        crunch.disconnect();
        bp.disconnect();
        cGain.disconnect();
      };
      crunch.start(now, 0, 0.58);
    }

    // 3. Scattered windshield glass shatter & tinkling shards (30ms -> 280ms)
    const shardFreqs = [3420, 4890, 5760, 4180, 6540];
    shardFreqs.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + 0.025 + idx * 0.044 + Math.random() * 0.02;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t + 0.08);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085 - idx * 0.011, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.085);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  /** Realistic minted heavy gold coin clink with subtle combo-streak pitch lift */
  public playCoinPickup(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const nowMs = performance.now();

    if (nowMs - this.lastCoinPickupMs < 620) {
      this.coinPitchStreak = Math.min(8, this.coinPitchStreak + 1);
    } else {
      this.coinPitchStreak = 0;
    }
    this.lastCoinPickupMs = nowMs;

    const pitchScale = Math.pow(1.035, this.coinPitchStreak);

    // 1. Tiny 4ms minted-metal contact click
    if (this.whiteNoiseBuffer) {
      const tap = this.ctx.createBufferSource();
      tap.buffer = this.whiteNoiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4200, now);
      const tGain = this.ctx.createGain();
      tGain.gain.setValueAtTime(0.11, now);
      tGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.014);
      tap.connect(hp);
      hp.connect(tGain);
      tGain.connect(this.sfxGain);
      tap.onended = () => {
        tap.disconnect();
        hp.disconnect();
        tGain.disconnect();
      };
      tap.start(now, Math.random() * 0.4, 0.018);
    }

    // 2. Real metallic gold coin modal chime partials
    const base = 1760 * pitchScale;
    const partials = [
      { mult: 1.0, amp: 0.13, dur: 0.19 },
      { mult: 1.5, amp: 0.1, dur: 0.16 },
      { mult: 2.34, amp: 0.06, dur: 0.11 },
    ];
    for (const p of partials) {
      const f = base * p.mult;
      if (f > this.ctx.sampleRate * 0.44) continue;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0008, now);
      g.gain.linearRampToValueAtTime(p.amp, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, now + p.dur);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(now);
      osc.stop(now + p.dur + 0.015);
    }
  }

  /** Warm celebratory garage ignition & harmonic chord on car unlock */
  public playCarUnlock(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.triggerMetallicPing(now + i * 0.068, freq, 0.22, 0.38);
    });
  }

  /** Crystalline faceted diamond shimmer with delicate glassy attack */
  public playDiamondPickup(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [1318.5, 1661.2, 1975.5, 2637.0];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.044;
      [-5, 5].forEach((detune) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.detune.setValueAtTime(detune, t);
        gain.gain.setValueAtTime(0.0008, t);
        gain.gain.linearRampToValueAtTime(0.095, t + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };
        osc.start(t);
        osc.stop(t + 0.34);
      });
    });
  }

  /** Pressurized NOS bottle snap-in + compressed gas hiss + rising turbine hum */
  public playNitroPickup(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Metallic bottle valve latch click
    this.triggerMetallicPing(now, 920, 0.18, 0.06);

    // 2. Pressurized gas charge hiss
    if (this.whiteNoiseBuffer) {
      const hiss = this.ctx.createBufferSource();
      hiss.buffer = this.whiteNoiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, now + 0.015);
      bp.frequency.exponentialRampToValueAtTime(5600, now + 0.24);
      bp.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + 0.015);
      g.gain.linearRampToValueAtTime(0.28, now + 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      hiss.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      hiss.onended = () => {
        hiss.disconnect();
        bp.disconnect();
        g.disconnect();
      };
      hiss.start(now + 0.015, Math.random() * 0.4, 0.3);
    }

    // 3. Clean rising turbine pressure charge
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now + 0.01);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.26);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now + 0.01);
    gain.gain.setValueAtTime(0.001, now + 0.01);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      lp.disconnect();
      gain.disconnect();
    };
    osc.start(now + 0.01);
    osc.stop(now + 0.32);
  }

  /** Pit-stop pneumatic impact wrench ("brrt-brrt!") + clean chassis repair chime */
  public playRepairPickup(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Twin rapid pneumatic impact-wrench bursts
    [0, 0.085].forEach((offset) => {
      if (!this.ctx || !this.sfxGain || !this.whiteNoiseBuffer) return;
      const t = now + offset;
      const air = this.ctx.createBufferSource();
      air.buffer = this.whiteNoiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1850, t);
      bp.frequency.exponentialRampToValueAtTime(3400, t + 0.055);
      bp.Q.value = 3.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.26, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.068);
      air.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      air.onended = () => {
        air.disconnect();
        bp.disconnect();
        g.disconnect();
      };
      air.start(t, Math.random() * 0.4, 0.075);
    });

    // 2. Warm confirmation harmonic chime
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      this.triggerMetallicPing(now + 0.09 + idx * 0.042, freq, 0.17, 0.22);
    });
  }

  /** Liquid glug + bright fuel-tank refill chime */
  public playFuelPickup(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    [0, 0.065].forEach((offset, idx) => {
      const t = now + offset;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      const base = idx === 0 ? 290 : 380;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.055);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(t);
      osc.stop(t + 0.08);
    });

    [587.33, 783.99].forEach((freq, idx) => {
      this.triggerMetallicPing(now + 0.09 + idx * 0.045, freq, 0.14, 0.19);
    });
  }

  /** Heavy electromagnetic relay clunk + deep resonant magnetic field hum */
  public playMagnetPickup(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Heavy metallic relay engage snap
    this.triggerMetallicPing(now, 410, 0.22, 0.08);

    // 2. Resonant electromagnetic coil hum
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(160, now);
    osc1.frequency.exponentialRampToValueAtTime(520, now + 0.16);
    osc1.frequency.exponentialRampToValueAtTime(360, now + 0.32);
    osc2.frequency.setValueAtTime(322, now);
    osc2.frequency.exponentialRampToValueAtTime(1044, now + 0.16);
    osc2.frequency.exponentialRampToValueAtTime(724, now + 0.32);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1500, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxGain);
    osc1.onended = () => {
      osc1.disconnect();
      osc2.disconnect();
      lp.disconnect();
      gain.disconnect();
    };
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.38);
    osc2.stop(now + 0.38);
  }

  /** High-voltage electric arc crackles + thunderous sub-boom for Lightning Rampage activation */
  public playRampagePickup(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Thunderous sub-bass shockwave boom
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.62, now + 0.012);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.onended = () => {
      sub.disconnect();
      subGain.disconnect();
    };
    sub.start(now);
    sub.stop(now + 0.48);

    // 2. Rapid high-voltage electric arc crackle bursts
    if (this.whiteNoiseBuffer) {
      [0, 0.055, 0.125, 0.19].forEach((offset, idx) => {
        if (!this.ctx || !this.sfxGain || !this.whiteNoiseBuffer) return;
        const t = now + offset;
        const arc = this.ctx.createBufferSource();
        arc.buffer = this.whiteNoiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2600 + idx * 750, t);
        bp.Q.value = 3.8;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.38 - idx * 0.05, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.052);
        arc.connect(bp);
        bp.connect(g);
        g.connect(this.sfxGain);
        arc.onended = () => {
          arc.disconnect();
          bp.disconnect();
          g.disconnect();
        };
        arc.start(t, Math.random() * 0.4, 0.06);
      });
    }

    // 3. Charged metallic power surge chord
    [220, 329.63, 440, 659.25].forEach((freq, idx) => {
      this.triggerMetallicPing(now + 0.04 + idx * 0.038, freq, 0.18, 0.34);
    });
  }

  /**
   * Realistic multi-stage vehicular detonation:
   *  1) Instant steel-crush + supersonic air-overpressure shockwave crack
   *  2) Tight chest-thumping sub-bass impulse (no arcade laser sweep)
   *  3) Two-stage fuel tank ignition bloom + turbulent billowing fireball roar
   *  4) Earth-shaking sub-95Hz non-tonal pressure rumble
   *  5) Windshield glass shatter micro-bursts + tearing sheet-metal rip
   *  6) Stereo tumbling wreckage clanks bouncing on highway asphalt + open-air tail
   */
  public playCarExplosion(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const ctx = this.ctx;
    const nowMs = performance.now();
    // Natural micro-stagger if two vehicles detonate simultaneously (prevents phase cancellation)
    const rapidBackToBack = nowMs - this.lastCarExplosionMs < 90;
    const stagger = rapidBackToBack ? 0.024 + Math.random() * 0.018 : 0;
    this.lastCarExplosionMs = nowMs;

    const t0 = ctx.currentTime + stagger;
    // Slight organic timbre variation per blast so chained takedowns feel alive
    const pitchVar = 0.92 + Math.random() * 0.16;
    const levelScale = rapidBackToBack ? 0.84 : 1.0;

    // Shared saturated blast bus glues transient + sub + fireball like a real overloaded mic
    const blastBus = ctx.createGain();
    blastBus.gain.setValueAtTime(1.15 * levelScale, t0);

    const blastShaper = ctx.createWaveShaper();
    if (this.blastClipCurve) {
      blastShaper.curve = this.blastClipCurve;
      blastShaper.oversample = '2x';
    }

    const blastOutGain = ctx.createGain();
    blastOutGain.gain.setValueAtTime(0.86, t0);

    blastBus.connect(blastShaper);
    blastShaper.connect(blastOutGain);
    blastOutGain.connect(this.sfxGain);

    // Optional helper to lightly pan debris across the stereo field
    const connectWithPan = (node: AudioNode, dest: AudioNode, pan: number): StereoPannerNode | null => {
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), t0);
        node.connect(panner);
        panner.connect(dest);
        return panner;
      }
      node.connect(dest);
      return null;
    };

    // === LAYER 1: Supersonic Pressure-Front Crack + Instant Chassis Crush (0 -> 65ms) ===
    if (this.whiteNoiseBuffer) {
      const crack = ctx.createBufferSource();
      crack.buffer = this.whiteNoiseBuffer;
      crack.playbackRate.setValueAtTime(0.95 + Math.random() * 0.14, t0);

      const crackHp = ctx.createBiquadFilter();
      crackHp.type = 'highpass';
      crackHp.frequency.setValueAtTime(340, t0);

      const crackBp = ctx.createBiquadFilter();
      crackBp.type = 'bandpass';
      crackBp.frequency.setValueAtTime(1750 * pitchVar, t0);
      crackBp.frequency.exponentialRampToValueAtTime(480, t0 + 0.06);
      crackBp.Q.value = 0.68;

      const crackGain = ctx.createGain();
      crackGain.gain.setValueAtTime(0.001, t0);
      crackGain.gain.linearRampToValueAtTime(1.05, t0 + 0.003);
      crackGain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.022);
      crackGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.068);

      crack.connect(crackHp);
      crackHp.connect(crackBp);
      crackBp.connect(crackGain);
      crackGain.connect(blastBus);
      crack.onended = () => {
        crack.disconnect();
        crackHp.disconnect();
        crackBp.disconnect();
        crackGain.disconnect();
      };
      crack.start(t0, Math.random() * 0.5, 0.075);
    }

    // Dull heavy steel body-panel crunch grunt (heavily filtered so it never sounds tonal)
    const crush = ctx.createOscillator();
    const crushLp = ctx.createBiquadFilter();
    const crushGain = ctx.createGain();
    crush.type = 'sawtooth';
    crush.frequency.setValueAtTime(118 * pitchVar, t0);
    crush.frequency.exponentialRampToValueAtTime(38, t0 + 0.085);
    crushLp.type = 'lowpass';
    crushLp.frequency.setValueAtTime(390, t0);
    crushLp.frequency.exponentialRampToValueAtTime(120, t0 + 0.085);
    crushGain.gain.setValueAtTime(0.001, t0);
    crushGain.gain.linearRampToValueAtTime(0.58, t0 + 0.005);
    crushGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.095);
    crush.connect(crushLp);
    crushLp.connect(crushGain);
    crushGain.connect(blastBus);
    crush.onended = () => {
      crush.disconnect();
      crushLp.disconnect();
      crushGain.disconnect();
    };
    crush.start(t0);
    crush.stop(t0 + 0.11);

    // === LAYER 2: Tight Chest-Thumping Detonation Sub-Impulse (0 -> 260ms) ===
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92 * pitchVar, t0);
    sub.frequency.exponentialRampToValueAtTime(32, t0 + 0.09);
    sub.frequency.exponentialRampToValueAtTime(22, t0 + 0.28);
    subGain.gain.setValueAtTime(0.001, t0);
    subGain.gain.linearRampToValueAtTime(0.96, t0 + 0.009);
    subGain.gain.exponentialRampToValueAtTime(0.32, t0 + 0.11);
    subGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.31);
    sub.connect(subGain);
    subGain.connect(blastBus);
    sub.onended = () => {
      sub.disconnect();
      subGain.disconnect();
    };
    sub.start(t0);
    sub.stop(t0 + 0.33);

    // === LAYER 3: Two-Stage Fuel Tank Ignition & Billowing Fireball Roar (10ms -> 1.45s) ===
    if (this.explosionNoiseBuffer) {
      const fireDur = 1.48;
      const fire = ctx.createBufferSource();
      fire.buffer = this.explosionNoiseBuffer;
      fire.playbackRate.setValueAtTime(0.88 + Math.random() * 0.2, t0);

      // Sweeping lowpass opens briefly at +38ms when fuel tank ignites, then darkens as smoke rises
      const fireLp = ctx.createBiquadFilter();
      fireLp.type = 'lowpass';
      fireLp.frequency.setValueAtTime(1450 * pitchVar, t0);
      fireLp.frequency.linearRampToValueAtTime(2150 * pitchVar, t0 + 0.038);
      fireLp.frequency.exponentialRampToValueAtTime(420, t0 + 0.42);
      fireLp.frequency.exponentialRampToValueAtTime(110, t0 + fireDur);
      fireLp.Q.value = 1.05;

      // Low-mid chest resonance shelf (140 Hz) adds thick combustible punch
      const fireBody = ctx.createBiquadFilter();
      fireBody.type = 'peaking';
      fireBody.frequency.setValueAtTime(145, t0);
      fireBody.Q.value = 1.1;
      fireBody.gain.setValueAtTime(5.5, t0);

      const fireGain = ctx.createGain();
      fireGain.gain.setValueAtTime(0.001, t0);
      fireGain.gain.linearRampToValueAtTime(0.62, t0 + 0.012);
      // Secondary fuel-tank fireball bloom at ~42ms ("CRUNCH-KABOOM!")
      fireGain.gain.linearRampToValueAtTime(0.95, t0 + 0.044);
      fireGain.gain.exponentialRampToValueAtTime(0.42, t0 + 0.36);
      fireGain.gain.exponentialRampToValueAtTime(0.001, t0 + fireDur);

      fire.connect(fireLp);
      fireLp.connect(fireBody);
      fireBody.connect(fireGain);
      fireGain.connect(blastBus);
      fire.onended = () => {
        fire.disconnect();
        fireLp.disconnect();
        fireBody.disconnect();
        fireGain.disconnect();
        // Longest node connected to blastBus -> safely release shared blast bus nodes
        blastBus.disconnect();
        blastShaper.disconnect();
        blastOutGain.disconnect();
      };
      fire.start(t0, 0, fireDur);
    }

    // === LAYER 4: Deep Non-Tonal Sub-95Hz Pressure Wave Rumble + Outdoor Highway Tail ===
    if (this.pinkNoiseBuffer) {
      const rumbleDur = 1.18;
      const rumble = ctx.createBufferSource();
      rumble.buffer = this.pinkNoiseBuffer;

      const rumbleLp = ctx.createBiquadFilter();
      rumbleLp.type = 'lowpass';
      rumbleLp.frequency.setValueAtTime(115, t0);
      rumbleLp.frequency.exponentialRampToValueAtTime(58, t0 + rumbleDur);
      rumbleLp.Q.value = 0.8;

      const rumbleGain = ctx.createGain();
      rumbleGain.gain.setValueAtTime(0.001, t0);
      rumbleGain.gain.linearRampToValueAtTime(0.76, t0 + 0.032);
      rumbleGain.gain.exponentialRampToValueAtTime(0.001, t0 + rumbleDur);

      rumble.connect(rumbleLp);
      rumbleLp.connect(rumbleGain);
      rumbleGain.connect(blastBus);
      rumble.onended = () => {
        rumble.disconnect();
        rumbleLp.disconnect();
        rumbleGain.disconnect();
      };
      rumble.start(t0, Math.random() * 0.6, rumbleDur);

      // Open-air highway acoustic slap / rolling thunder reflection tail
      const tailStart = t0 + 0.095;
      const tailDur = 1.15;
      const tail = ctx.createBufferSource();
      tail.buffer = this.pinkNoiseBuffer;

      const tailBp = ctx.createBiquadFilter();
      tailBp.type = 'bandpass';
      tailBp.frequency.setValueAtTime(310 * pitchVar, tailStart);
      tailBp.frequency.exponentialRampToValueAtTime(140, tailStart + tailDur);
      tailBp.Q.value = 0.85;

      const tailGain = ctx.createGain();
      tailGain.gain.setValueAtTime(0.001, tailStart);
      tailGain.gain.linearRampToValueAtTime(0.24 * levelScale, tailStart + 0.14);
      tailGain.gain.exponentialRampToValueAtTime(0.001, tailStart + tailDur);

      tail.connect(tailBp);
      tailBp.connect(tailGain);
      tailGain.connect(this.sfxGain);
      tail.onended = () => {
        tail.disconnect();
        tailBp.disconnect();
        tailGain.disconnect();
      };
      tail.start(tailStart, Math.random() * 0.6, tailDur);
    }

    // === LAYER 5: Sheet-Metal Rip & Broadband Windshield Glass Shatter ===
    if (this.whiteNoiseBuffer) {
      // Tearing sheet-metal chassis rip (15ms -> 200ms)
      const rip = ctx.createBufferSource();
      rip.buffer = this.whiteNoiseBuffer;
      const ripBp = ctx.createBiquadFilter();
      ripBp.type = 'bandpass';
      ripBp.frequency.setValueAtTime(1480 * pitchVar, t0 + 0.012);
      ripBp.frequency.exponentialRampToValueAtTime(520, t0 + 0.19);
      ripBp.Q.value = 2.8;
      const ripGain = ctx.createGain();
      ripGain.gain.setValueAtTime(0.001, t0 + 0.012);
      ripGain.gain.linearRampToValueAtTime(0.46, t0 + 0.028);
      ripGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.21);
      rip.connect(ripBp);
      ripBp.connect(ripGain);
      ripGain.connect(blastBus);
      rip.onended = () => {
        rip.disconnect();
        ripBp.disconnect();
        ripGain.disconnect();
      };
      rip.start(t0 + 0.012, Math.random() * 0.5, 0.22);

      // Scattered high-frequency windshield glass bursts (crisp noise shards, never sine bells)
      const shardCount = 5;
      for (let i = 0; i < shardCount; i++) {
        const st = t0 + 0.018 + i * 0.032 + Math.random() * 0.022;
        const sDur = 0.022 + Math.random() * 0.028;
        const shard = ctx.createBufferSource();
        shard.buffer = this.whiteNoiseBuffer;

        const shardBp = ctx.createBiquadFilter();
        shardBp.type = 'bandpass';
        shardBp.frequency.setValueAtTime(4200 + Math.random() * 3400, st);
        shardBp.Q.value = 2.4;

        const shardGain = ctx.createGain();
        const amp = (0.2 - i * 0.026) * levelScale;
        shardGain.gain.setValueAtTime(0.001, st);
        shardGain.gain.linearRampToValueAtTime(Math.max(0.04, amp), st + 0.003);
        shardGain.gain.exponentialRampToValueAtTime(0.0008, st + sDur);

        shard.connect(shardBp);
        shardBp.connect(shardGain);
        const panner = connectWithPan(shardGain, this.sfxGain, (Math.random() - 0.5) * 1.4);
        shard.onended = () => {
          shard.disconnect();
          shardBp.disconnect();
          shardGain.disconnect();
          panner?.disconnect();
        };
        shard.start(st, Math.random() * 0.7, sDur + 0.01);
      }

      // === LAYER 6: Tumbling Metallic Wreckage & Hood/Bumper Clatter on Asphalt ===
      const debrisCount = 4;
      for (let i = 0; i < debrisCount; i++) {
        const dt = t0 + 0.16 + i * 0.135 + Math.random() * 0.065;
        const pan = (i % 2 === 0 ? -1 : 1) * (0.22 + Math.random() * 0.52);
        const dAmp = (0.16 - i * 0.028) * levelScale;

        // Short gritty asphalt hit burst
        const hit = ctx.createBufferSource();
        hit.buffer = this.whiteNoiseBuffer;
        const hitBp = ctx.createBiquadFilter();
        hitBp.type = 'bandpass';
        hitBp.frequency.setValueAtTime(1150 + Math.random() * 1450, dt);
        hitBp.Q.value = 2.6;
        const hitGain = ctx.createGain();
        hitGain.gain.setValueAtTime(0.001, dt);
        hitGain.gain.linearRampToValueAtTime(Math.max(0.035, dAmp), dt + 0.004);
        hitGain.gain.exponentialRampToValueAtTime(0.0008, dt + 0.055);
        hit.connect(hitBp);
        hitBp.connect(hitGain);
        const hitPan = connectWithPan(hitGain, this.sfxGain, pan);
        hit.onended = () => {
          hit.disconnect();
          hitBp.disconnect();
          hitGain.disconnect();
          hitPan?.disconnect();
        };
        hit.start(dt, Math.random() * 0.7, 0.065);

        // Dull inharmonic sheet-metal clank (heavily damped, never rings like a chime)
        const fBase = (210 + Math.random() * 290) * pitchVar;
        const clank1 = ctx.createOscillator();
        const clank2 = ctx.createOscillator();
        const clankBp = ctx.createBiquadFilter();
        const clankGain = ctx.createGain();
        clank1.type = 'triangle';
        clank2.type = 'square';
        clank1.frequency.setValueAtTime(fBase, dt);
        clank1.frequency.exponentialRampToValueAtTime(fBase * 0.86, dt + 0.065);
        // Strongly inharmonic ratio (2.73x) produces dull bent-steel scrap clank
        clank2.frequency.setValueAtTime(fBase * 2.73, dt);
        clankBp.type = 'bandpass';
        clankBp.frequency.setValueAtTime(fBase * 1.9, dt);
        clankBp.Q.value = 1.6;
        clankGain.gain.setValueAtTime(0.001, dt);
        clankGain.gain.linearRampToValueAtTime(Math.max(0.025, dAmp * 0.55), dt + 0.003);
        clankGain.gain.exponentialRampToValueAtTime(0.0008, dt + 0.072);

        clank1.connect(clankBp);
        clank2.connect(clankBp);
        clankBp.connect(clankGain);
        const clankPan = connectWithPan(clankGain, this.sfxGain, pan);
        clank1.onended = () => {
          clank1.disconnect();
          clank2.disconnect();
          clankBp.disconnect();
          clankGain.disconnect();
          clankPan?.disconnect();
        };
        clank1.start(dt);
        clank2.start(dt);
        clank1.stop(dt + 0.08);
        clank2.stop(dt + 0.08);
      }
    }
  }

  public playCountdownBeep(step: 3 | 2 | 1): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freq = step === 1 ? 880 : step === 2 ? 660 : 520;
    this.triggerMetallicPing(now, freq, 0.24, 0.19);
  }

  public playRaceStartLight(step: 3 | 2 | 1): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freq = step === 1 ? 659.25 : step === 2 ? 523.25 : 440;
    this.triggerMetallicPing(now, freq, 0.24, 0.22);

    const thumpOsc = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(110, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(55, now + 0.11);
    thumpGain.gain.setValueAtTime(0.18, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(this.sfxGain);
    thumpOsc.onended = () => {
      thumpOsc.disconnect();
      thumpGain.disconnect();
    };
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.13);
  }

  public playRaceStartGo(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.triggerMetallicPing(now, 880, 0.26, 0.34);
    this.triggerMetallicPing(now + 0.03, 1318.51, 0.22, 0.38);

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.31);
  }

  /** Capacitor discharge + turbine spin-down when Lightning Rampage ends */
  public playRampageEnd(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.38);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(200, now + 0.38);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.44);

    if (this.pinkNoiseBuffer) {
      const vent = this.ctx.createBufferSource();
      vent.buffer = this.pinkNoiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.34);
      bp.Q.value = 1.6;
      const vGain = this.ctx.createGain();
      vGain.gain.setValueAtTime(0.18, now);
      vGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      vent.connect(bp);
      bp.connect(vGain);
      vGain.connect(this.sfxGain);
      vent.onended = () => {
        vent.disconnect();
        bp.disconnect();
        vGain.disconnect();
      };
      vent.start(now, Math.random() * 0.4, 0.38);
    }
  }

  /** Garage pneumatic socket wrench zip + solid mechanical ratchet click + confirmation chord */
  public playUpgrade(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Short pneumatic impact wrench zip ("vzzzt!")
    if (this.whiteNoiseBuffer) {
      const zip = this.ctx.createBufferSource();
      zip.buffer = this.whiteNoiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(3600, now + 0.085);
      bp.Q.value = 3.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      zip.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      zip.onended = () => {
        zip.disconnect();
        bp.disconnect();
        g.disconnect();
      };
      zip.start(now, Math.random() * 0.4, 0.11);
    }

    // 2. Ratchet torque lock click + clean confirmation notes
    this.triggerMetallicPing(now + 0.075, 587.33, 0.2, 0.16);
    this.triggerMetallicPing(now + 0.13, 880.0, 0.18, 0.24);
  }

  public playAchievementUnlock(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((freq, idx) => {
      this.triggerMetallicPing(now + idx * 0.055, freq, 0.2, 0.3);
    });
  }

  public playCheckpoint(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.triggerMetallicPing(now + idx * 0.052, freq, 0.2, 0.28);
    });
  }

  public playBombBeep(urgent: boolean): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(urgent ? 1320 : 920, now);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(urgent ? 1900 : 1250, now);
    bp.Q.value = 3.0;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(urgent ? 0.18 : 0.13, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.088);
    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      bp.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public dispose(): void {
    try {
      this.music.dispose();
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineOscSub?.stop();
      this.turboOsc?.stop();
      this.windNoise?.stop();
      this.scrapeNoise?.stop();
      this.scrapePostLfo?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.initialized = false;
  }
}
