// Procedural WebAudio sound effects for kicks, passes, post impacts, whistles, and goal roar.

/**
 * Create a guarded WebAudio synthesizer that never throws when audio is blocked or unavailable.
 */
export function createAudio() {
  let ctx = null;
  let noiseBuffer = null;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    const len = Math.floor(ctx.sampleRate * 1.4);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = ((i * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff * 2 - 1;
    }
    return ctx;
  }

  function unlock() {
    try {
      const c = ensureContext();
      if (c && c.state === 'suspended') {
        c.resume().catch(() => {});
      }
    } catch {
      // Ignore audio restrictions in headless or muted browsers.
    }
  }

  function playTone(freqStart, freqEnd, duration, gainPeak, type = 'sine', delay = 0) {
    try {
      const c = ensureContext();
      if (!c || c.state !== 'running') return;
      const now = c.currentTime + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Guarded against suspended or restricted WebAudio states.
    }
  }

  function playPass() {
    playTone(210, 95, 0.09, 0.14, 'triangle');
  }

  function playShot() {
    playTone(170, 58, 0.15, 0.24, 'triangle');
    playTone(320, 120, 0.07, 0.1, 'sine');
  }

  function playPost() {
    playTone(690, 520, 0.22, 0.2, 'square');
    playTone(1040, 880, 0.18, 0.12, 'triangle');
  }

  function playWhistle(kind = 'kickoff') {
    if (kind === 'fulltime') {
      playTone(2780, 2650, 0.16, 0.11, 'sine', 0);
      playTone(2780, 2650, 0.16, 0.11, 'sine', 0.22);
      playTone(2820, 2600, 0.42, 0.13, 'sine', 0.44);
    } else if (kind === 'halftime') {
      playTone(2760, 2640, 0.18, 0.11, 'sine', 0);
      playTone(2790, 2600, 0.34, 0.12, 'sine', 0.24);
    } else {
      playTone(2820, 2640, 0.26, 0.12, 'sine', 0);
    }
  }

  function playGoalRoar() {
    try {
      const c = ensureContext();
      if (!c || c.state !== 'running' || !noiseBuffer) return;
      const now = c.currentTime;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.linearRampToValueAtTime(880, now + 0.45);
      filter.Q.value = 0.85;
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(now);
      src.stop(now + 1.38);
      playWhistle('kickoff');
    } catch {
      // Guarded against suspended or restricted WebAudio states.
    }
  }

  return { unlock, playPass, playShot, playPost, playWhistle, playGoalRoar };
}
