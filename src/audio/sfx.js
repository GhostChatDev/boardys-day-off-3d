// Lightweight Web Audio arcade sound synthesizer.
// Starts strictly after the first user tap/key and supports instant mute.

export function createSfx() {
  let ctx = null;
  let muted = false;

  function unlock() {
    if (muted) return;
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function tone(freqStart, freqEnd, duration, type = 'square', gainPeak = 0.14) {
    if (muted || !ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore audio errors in headless environments
    }
  }

  return {
    unlock,
    setMuted(v) {
      muted = Boolean(v);
      return muted;
    },
    isMuted: () => muted,
    select: () => tone(520, 780, 0.07, 'triangle', 0.1),
    confirm: () => tone(440, 880, 0.14, 'square', 0.12),
    lightHit: () => tone(290, 95, 0.08, 'square', 0.13),
    heavyHit: () => tone(190, 48, 0.18, 'sawtooth', 0.18),
    specialHit: () => tone(640, 110, 0.24, 'sawtooth', 0.18),
    switchTag: () => tone(360, 620, 0.12, 'triangle', 0.12),
    ko: () => tone(220, 40, 0.42, 'sawtooth', 0.22),
  };
}
