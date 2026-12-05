// STARLIGHT SURVEY — synthesized sound.
//
// No audio files: every effect is a small WebAudio oscillator phrase,
// built lazily on the first user gesture (browsers block audio before
// one). The game calls one method per event; mute silences the master bus.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
  };

  // Build the context and the master gain on first use. Safe to call from
  // anywhere; if the browser has no WebAudio it simply stays silent.
  audio.ensure = function () {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.5;
      audio.master.connect(audio.ctx.destination);
      return true;
    } catch {
      return false;
    }
  };

  // One note: an oscillator that slides from `from` to `to` Hz over `dur`
  // seconds, fading out at the end.
  audio.tone = function (from, dur, opts = {}) {
    if (!audio.ensure() || audio.muted) return;
    const { type = 'sine', gain = 0.2, to = null, delay = 0 } = opts;
    const t0 = audio.ctx.currentTime + delay;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  };

  audio.click = function () {
    audio.tone(1200, 0.06, { type: 'square', gain: 0.08 });
  };

  audio.scan = function () {
    audio.tone(880, 0.14, { to: 1320, gain: 0.16 });
    audio.tone(1320, 0.18, { delay: 0.1, gain: 0.12 });
  };

  audio.harvest = function () {
    audio.tone(220, 0.12, { type: 'triangle', to: 110, gain: 0.2 });
    audio.tone(660, 0.1, { delay: 0.08, gain: 0.1 });
  };

  audio.hit = function () {
    audio.tone(140, 0.25, { type: 'sawtooth', to: 55, gain: 0.28 });
    audio.tone(90, 0.3, { type: 'square', to: 45, gain: 0.18 });
  };

  audio.trade = function () {
    audio.tone(990, 0.09, { gain: 0.14 });
    audio.tone(1480, 0.12, { delay: 0.09, gain: 0.14 });
  };

  audio.victory = function () {
    [523, 659, 784, 1046].forEach((f, i) => {
      audio.tone(f, 0.35, { delay: i * 0.13, gain: 0.16 });
    });
  };

  audio.stranded = function () {
    [330, 262, 196].forEach((f, i) => {
      audio.tone(f, 0.5, { type: 'triangle', delay: i * 0.22, gain: 0.16 });
    });
  };

  audio.toggleMute = function () {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  };

  return audio;
}
