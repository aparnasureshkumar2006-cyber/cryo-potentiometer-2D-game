'use strict';

window.CryoAudio = (function () {
  let audioCtx = null;
  let muted = false;

  function ensureContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function setMuted(isMuted) {
    muted = Boolean(isMuted);
  }

  function tone(freq, duration, type, volume, delay) {
    if (muted) return;
    try {
      const ctx = ensureContext();
      if (!ctx) return;
      const start = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.value = volume || 0.06;
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    } catch (e) {}
  }

  return {
    setMuted,
    tone,
    playHit() {
      tone(140, 0.25, 'sawtooth', 0.07);
    },
    playClick() {
      tone(440, 0.05, 'triangle', 0.035);
    },
    playLaneSwitch() {
      tone(520, 0.06, 'sine', 0.03);
    },
    playLockChime() {
      tone(587.33, 0.14, 'sine', 0.045);
    },
    playWinFanfare() {
      tone(523.25, 0.16, 'sine', 0.055, 0);
      tone(659.25, 0.18, 'sine', 0.055, 0.11);
      tone(783.99, 0.34, 'sine', 0.06, 0.22);
    }
  };
})();
