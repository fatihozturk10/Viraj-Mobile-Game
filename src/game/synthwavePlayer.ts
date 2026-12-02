export interface MusicTrack {
  id: string;
  title: string;
  subtitle: string;
  src: string;
}

export const GAME_MUSIC_TRACK: MusicTrack = {
  id: 'night-racing',
  title: 'Night Racing',
  subtitle: 'Oyun Müziği',
  src: '/assets/aistudio/Night_Racing__Instrumental__c5e9fd64.mp3',
};

const MAX_MUSIC_GAIN = 0.56;

export class SynthwavePlayer {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private pendingStopNode: AudioBufferSourceNode | null = null;
  private buffer: AudioBuffer | null = null;
  private rawBytesPromise: Promise<ArrayBuffer | null> | null = null;
  private decoding = false;
  private decodeFailed = false;
  private startedAtCtxTime = 0;
  private pausedOffset = 0;
  private stopTimer: number | null = null;

  // Fallback HTMLAudioElement used only if Web Audio decode fails (e.g. restricted offline protocol)
  private fallbackAudio: HTMLAudioElement | null = null;

  private wantedPlaying = false;
  private playing = false;
  private muted = false;
  private volumeLevel = 0.85; // 0..1 user slider setting
  private unlockBound = false;

  constructor() {
    this.prefetchRawBytes();
  }

  private prefetchRawBytes(): Promise<ArrayBuffer | null> {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return Promise.resolve(null);
    }
    if (!this.rawBytesPromise) {
      this.rawBytesPromise = fetch(GAME_MUSIC_TRACK.src)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.arrayBuffer();
        })
        .catch(() => null);
    }
    return this.rawBytesPromise;
  }

  private getTargetGain(): number {
    if (this.muted) return 0;
    return Math.max(0, Math.min(1, this.volumeLevel)) * MAX_MUSIC_GAIN;
  }

  private disposeNode(node: AudioBufferSourceNode | null): void {
    if (!node) return;
    try {
      node.onended = null;
      node.stop();
    } catch {
      // Ignore already-stopped source
    }
    try {
      node.disconnect();
    } catch {
      // Ignore disconnect error
    }
  }

  private clearStopTimer(): void {
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (this.pendingStopNode) {
      this.disposeNode(this.pendingStopNode);
      this.pendingStopNode = null;
    }
  }

  private readonly handleUnlockGesture = (): void => {
    this.unbindUnlockListeners();
    if (!this.wantedPlaying) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx
        .resume()
        .then(() => {
          if (!this.wantedPlaying || !this.ctx) return;
          if (this.buffer && !this.sourceNode) {
            this.startBufferNode(false);
          } else if (this.sourceNode && this.musicGain) {
            const now = this.ctx.currentTime;
            this.musicGain.gain.cancelScheduledValues(now);
            this.musicGain.gain.setTargetAtTime(this.getTargetGain(), now, 0.05);
          }
        })
        .catch(() => {
          this.bindUnlockListeners();
        });
    } else if (this.ctx && this.buffer && !this.sourceNode) {
      this.startBufferNode(false);
    } else if (this.decodeFailed) {
      this.startFallbackAudio(false);
    }
  };

  private bindUnlockListeners(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    window.addEventListener('pointerdown', this.handleUnlockGesture, {
      passive: true,
    });
    window.addEventListener('touchstart', this.handleUnlockGesture, {
      passive: true,
    });
    window.addEventListener('keydown', this.handleUnlockGesture, {
      passive: true,
    });
  }

  private unbindUnlockListeners(): void {
    if (!this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = false;
    window.removeEventListener('pointerdown', this.handleUnlockGesture);
    window.removeEventListener('touchstart', this.handleUnlockGesture);
    window.removeEventListener('keydown', this.handleUnlockGesture);
  }

  public attach(ctx: AudioContext, destination: AudioNode): void {
    if (this.ctx === ctx && this.musicGain) {
      this.ensureDecoded();
      return;
    }
    this.ctx = ctx;
    const gain = ctx.createGain();
    gain.gain.value = this.getTargetGain();
    gain.connect(destination);
    this.musicGain = gain;
    this.ensureDecoded();
  }

  private decodeBuffer(
    ctx: AudioContext,
    rawCopy: ArrayBuffer,
  ): Promise<AudioBuffer> {
    return new Promise<AudioBuffer>((resolve, reject) => {
      try {
        const maybePromise = ctx.decodeAudioData(rawCopy, resolve, reject);
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then(resolve, reject);
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  private ensureDecoded(): void {
    if (!this.ctx || this.buffer || this.decoding || this.decodeFailed) return;
    this.decoding = true;
    const activeCtx = this.ctx;

    void this.prefetchRawBytes()
      .then((raw) => {
        if (!raw || !this.ctx || this.ctx !== activeCtx) {
          throw new Error('Missing audio bytes');
        }
        return this.decodeBuffer(activeCtx, raw.slice(0));
      })
      .then((decoded) => {
        this.decoding = false;
        if (this.ctx !== activeCtx) return;
        this.buffer = decoded;
        if (this.wantedPlaying) {
          this.stopFallbackAudio();
          this.startBufferNode(false);
        }
      })
      .catch(() => {
        this.decoding = false;
        this.decodeFailed = true;
        if (this.wantedPlaying) {
          this.startFallbackAudio(false);
        }
      });
  }

  private stopBufferNodeImmediate(): void {
    this.clearStopTimer();
    if (this.sourceNode) {
      this.disposeNode(this.sourceNode);
      this.sourceNode = null;
    }
  }

  private startBufferNode(restartFromBeginning: boolean): void {
    if (!this.ctx || !this.musicGain || !this.buffer) return;

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        this.bindUnlockListeners();
      });
      this.bindUnlockListeners();
    }

    this.stopBufferNodeImmediate();

    const dur = Math.max(0.1, this.buffer.duration);
    const offset = restartFromBeginning
      ? 0
      : ((this.pausedOffset % dur) + dur) % dur;

    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.loop = true;
    src.connect(this.musicGain);

    const now = this.ctx.currentTime;
    const targetGain = this.getTargetGain();
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(
      Math.min(this.musicGain.gain.value, targetGain * 0.12),
      now,
    );
    this.musicGain.gain.linearRampToValueAtTime(targetGain, now + 0.16);

    try {
      src.start(0, offset);
      this.sourceNode = src;
      this.startedAtCtxTime = now - offset;
      this.playing = true;
    } catch {
      this.playing = false;
    }
  }

  private ensureFallbackAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return null;
    }
    if (!this.fallbackAudio) {
      const el = new Audio(GAME_MUSIC_TRACK.src);
      el.loop = true;
      el.preload = 'auto';
      el.muted = this.muted;
      el.volume = this.getTargetGain();
      this.fallbackAudio = el;
    }
    return this.fallbackAudio;
  }

  private startFallbackAudio(restartFromBeginning: boolean): void {
    const el = this.ensureFallbackAudio();
    if (!el) return;

    el.muted = this.muted;
    el.volume = this.getTargetGain();

    if (restartFromBeginning && el.readyState >= 1 && el.currentTime > 0.05) {
      try {
        el.currentTime = 0;
      } catch {
        // Ignore seek errors
      }
    }

    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (!this.wantedPlaying) {
            el.pause();
            return;
          }
          el.muted = this.muted;
          el.volume = this.getTargetGain();
          this.playing = true;
        })
        .catch(() => {
          // Retry automatically on next user gesture instead of staying silent
          this.bindUnlockListeners();
        });
    } else {
      this.playing = true;
    }
  }

  private stopFallbackAudio(): void {
    if (this.fallbackAudio) {
      try {
        this.fallbackAudio.pause();
      } catch {
        // Ignore
      }
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this.getTargetGain(), now, 0.03);
    }
    if (this.fallbackAudio) {
      this.fallbackAudio.muted = muted;
      this.fallbackAudio.volume = this.getTargetGain();
    }
  }

  public setVolume(level: number): void {
    const clamped = Math.max(0, Math.min(1, level));
    this.volumeLevel = clamped;
    if (this.musicGain && this.ctx && this.wantedPlaying) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this.getTargetGain(), now, 0.03);
    }
    if (this.fallbackAudio) {
      this.fallbackAudio.volume = this.getTargetGain();
    }
  }

  public getVolume(): number {
    return this.volumeLevel;
  }

  public start(restartFromBeginning = false): void {
    this.wantedPlaying = true;
    this.playing = true;

    if (restartFromBeginning) {
      this.pausedOffset = 0;
    }

    if (this.buffer && this.ctx && this.musicGain) {
      if (!restartFromBeginning && this.sourceNode) {
        // Already playing — just ensure context is running and gain is at target
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {
            this.bindUnlockListeners();
          });
          this.bindUnlockListeners();
        }
        const now = this.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setTargetAtTime(this.getTargetGain(), now, 0.04);
        return;
      }
      this.startBufferNode(restartFromBeginning);
      return;
    }

    // If Web Audio context is attached and not failed, kick off decode;
    // once decoded it will auto-start cleanly from pausedOffset (0 on restart).
    if (this.ctx && !this.decodeFailed) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          this.bindUnlockListeners();
        });
        this.bindUnlockListeners();
      }
      this.ensureDecoded();
      return;
    }

    // Fallback path when Web Audio is unavailable or failed to decode
    this.startFallbackAudio(restartFromBeginning);
  }

  public pause(): void {
    this.wantedPlaying = false;
    this.playing = false;
    this.unbindUnlockListeners();

    if (this.sourceNode && this.ctx && this.buffer && this.musicGain) {
      const dur = Math.max(0.1, this.buffer.duration);
      this.pausedOffset =
        (((this.ctx.currentTime - this.startedAtCtxTime) % dur) + dur) % dur;

      const nodeToStop = this.sourceNode;
      this.sourceNode = null;

      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
      this.musicGain.gain.linearRampToValueAtTime(0, now + 0.12);

      this.clearStopTimer();
      this.pendingStopNode = nodeToStop;
      this.stopTimer = window.setTimeout(() => {
        this.stopTimer = null;
        if (this.pendingStopNode === nodeToStop) {
          this.pendingStopNode = null;
        }
        this.disposeNode(nodeToStop);
      }, 135);
    }

    this.stopFallbackAudio();
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getCurrentTrack(): MusicTrack {
    return GAME_MUSIC_TRACK;
  }

  public dispose(): void {
    this.wantedPlaying = false;
    this.playing = false;
    this.unbindUnlockListeners();
    this.stopBufferNodeImmediate();
    if (this.musicGain) {
      try {
        this.musicGain.disconnect();
      } catch {
        // Ignore
      }
      this.musicGain = null;
    }
    this.buffer = null;
    this.ctx = null;
    if (this.fallbackAudio) {
      this.fallbackAudio.pause();
      this.fallbackAudio.removeAttribute('src');
      this.fallbackAudio.load();
      this.fallbackAudio = null;
    }
  }
}
