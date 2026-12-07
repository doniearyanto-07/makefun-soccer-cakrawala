// Synthesised sound only (WebAudio, no audio files): a kick thump, a
// whistle, a goal cheer and a UI click. The context is created lazily on
// the first sound, so loading the page never needs a user gesture, and
// every call is guarded — silence is always better than a crash.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let cheerNodes = [];

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noise(dur, vol, lowpass) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const len = Math.floor(ac.sampleRate * dur);
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start();
      cheerNodes.push(src);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (muted) {
        for (const src of cheerNodes) { try { src.stop(); } catch { /* already stopped */ } }
        cheerNodes = [];
      }
      return muted;
    },
    unlock() { ensure(); },
    /** Ball kicked: a low sine drop, harder for a harder shot. */
    kick(power) {
      tone(150 + 60 * power, 0.12, 'sine', 0.5, 55);
      noise(0.06, 0.18, 900);
    },
    /** Short pass: a soft tick. */
    pass() { tone(420, 0.07, 'triangle', 0.22, 300); },
    /** The referee's whistle: two short blasts, or one long one. */
    whistle(long) {
      tone(2350, long ? 0.9 : 0.16, 'square', 0.12);
      if (!long) setTimeout(() => tone(2350, 0.16, 'square', 0.12), 200);
    },
    /** A goal: crowd noise swelling, then the long whistle. */
    goal() {
      noise(2.2, 0.5, 1400);
      tone(660, 0.18, 'sine', 0.25, 880);
      setTimeout(() => this.whistle(true), 300);
    },
    /** A UI click. */
    click() { tone(880, 0.05, 'sine', 0.15); },
  };
}
