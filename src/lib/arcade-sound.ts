// Pure Web Audio API arcade sound synthesizer (no external audio assets required)

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playCatch(combo: number) {
    const base = 420 + Math.min(combo, 16) * 32;
    this.tone(base, base * 1.32, 0.09, "triangle", 0.14);
    this.tone(base * 1.5, base * 1.85, 0.07, "sine", 0.08, 0.035);
  }

  public playGoldenCatch() {
    this.tone(587.33, 660, 0.09, "triangle", 0.16, 0);
    this.tone(880, 987.77, 0.11, "triangle", 0.16, 0.06);
    this.tone(1174.66, 1318.5, 0.16, "sine", 0.14, 0.12);
  }

  public playShield() {
    this.tone(360, 720, 0.18, "sine", 0.14, 0);
    this.tone(720, 1080, 0.22, "triangle", 0.11, 0.07);
  }

  public playGraze() {
    this.tone(920, 1480, 0.06, "sine", 0.09);
  }

  public playDash() {
    this.tone(240, 620, 0.11, "sawtooth", 0.07);
    this.tone(520, 180, 0.13, "triangle", 0.06, 0.03);
  }

  public playWarning() {
    this.tone(880, 740, 0.065, "square", 0.045, 0);
    this.tone(880, 740, 0.065, "square", 0.045, 0.09);
  }

  public playHit() {
    this.tone(175, 48, 0.26, "sawtooth", 0.22);
    this.tone(120, 38, 0.22, "square", 0.12, 0.02);
  }

  public playShieldBreak() {
    this.tone(620, 220, 0.18, "triangle", 0.16);
    this.tone(420, 140, 0.2, "sine", 0.12, 0.05);
  }

  public playTierUp() {
    this.tone(440, 440, 0.09, "triangle", 0.14, 0);
    this.tone(554.37, 554.37, 0.09, "triangle", 0.14, 0.08);
    this.tone(659.25, 659.25, 0.09, "triangle", 0.14, 0.16);
    this.tone(880, 932, 0.22, "sawtooth", 0.11, 0.24);
  }

  public playPurchase() {
    this.tone(523.25, 523.25, 0.08, "triangle", 0.15, 0);
    this.tone(659.25, 659.25, 0.08, "triangle", 0.15, 0.07);
    this.tone(783.99, 783.99, 0.1, "triangle", 0.15, 0.14);
    this.tone(1046.5, 1100, 0.24, "sine", 0.16, 0.22);
  }

  public playGameOver() {
    this.tone(360, 290, 0.16, "sawtooth", 0.13, 0);
    this.tone(280, 210, 0.18, "sawtooth", 0.13, 0.14);
    this.tone(200, 95, 0.34, "sawtooth", 0.15, 0.3);
  }
}

export const arcadeSound = new ArcadeSoundEngine();
