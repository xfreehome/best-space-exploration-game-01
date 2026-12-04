
export function createAudio() {
  let audioCtx = null;
  let muted = false;

  function ensure() {
    if (muted) return;
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        audioCtx = new AudioContext();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.08) {
    if (muted || !audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, audioCtx.currentTime);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(freqEnd, audioCtx.currentTime + duration);
      }

      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) {
      // Audio playback safety catch
    }
  }

  function playEvent(name) {
    if (muted) return;
    ensure();

    switch (name) {
      case 'scan':
        // Two-note chime 880 -> 1320Hz sine, 0.12s each
        playTone(880, 880, 0.12, 'sine', 0.08);
        setTimeout(() => playTone(1320, 1320, 0.12, 'sine', 0.08), 120);
        break;

      case 'harvest':
        // Short 220Hz square blip + 330Hz
        playTone(220, 330, 0.1, 'square', 0.06);
        break;

      case 'hit':
        // Low 90Hz sawtooth thud 0.25s + noise via oscillator freq drop
        playTone(90, 30, 0.25, 'sawtooth', 0.12);
        break;

      case 'victory':
        // Arpeggio 523, 659, 784, 1047Hz sine
        [523, 659, 784, 1047].forEach((freq, i) => {
          setTimeout(() => playTone(freq, freq, 0.2, 'sine', 0.08), i * 100);
        });
        break;

      case 'stranded':
        // Descending 400 -> 150Hz, 0.6s
        playTone(400, 150, 0.6, 'sawtooth', 0.1);
        break;

      case 'trade':
        // Coin: 1200Hz then 1600Hz short
        playTone(1200, 1200, 0.08, 'sine', 0.08);
        setTimeout(() => playTone(1600, 1600, 0.12, 'sine', 0.08), 80);
        break;

      case 'repair':
        // Soft 500Hz
        playTone(500, 600, 0.15, 'triangle', 0.08);
        break;

      case 'click':
        // Tiny 900Hz tick 0.03s
        playTone(900, 900, 0.03, 'sine', 0.05);
        break;

      default:
        break;
    }
  }

  function setMuted(m) {
    muted = m;
  }

  function toggleMuted() {
    muted = !muted;
    return muted;
  }

  return {
    get muted() { return muted; },
    ensure,
    playEvent,
    setMuted,
    toggleMuted
  };
}
