// All sound is synthesised with WebAudio — no audio files ship with the game.
// Every effect is a few oscillators or a short burst of filtered noise, kept quiet
// enough to sit under the garden. Created lazily on the first user gesture, so
// browsers never block it; M toggles mute.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, at, dur, type = 'sine', vol = 0.18) {
    if (!ensure() || muted) return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, context.currentTime + at);
      gain.gain.linearRampToValueAtTime(vol, context.currentTime + at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + at + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(context.currentTime + at);
      osc.stop(context.currentTime + at + dur + 0.05);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  function noise(at, dur, vol = 0.12, freq = 1200) {
    if (!ensure() || muted) return;
    try {
      const len = Math.max(1, Math.floor(context.sampleRate * dur));
      const buffer = context.createBuffer(1, len, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const gain = context.createGain();
      gain.gain.value = vol;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(context.currentTime + at);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    plant() {
      tone(180, 0, 0.09, 'triangle', 0.22);
      noise(0, 0.07, 0.08, 500);
    },
    water() {
      noise(0, 0.28, 0.14, 2400);
      noise(0.08, 0.22, 0.1, 1800);
    },
    harvest() {
      tone(523, 0, 0.12, 'sine', 0.2);
      tone(659, 0.07, 0.12, 'sine', 0.2);
      tone(784, 0.14, 0.18, 'sine', 0.22);
    },
    coin() {
      tone(988, 0, 0.1, 'sine', 0.14);
      tone(1319, 0.06, 0.16, 'sine', 0.14);
    },
    buy() {
      tone(392, 0, 0.08, 'square', 0.08);
      tone(523, 0.07, 0.12, 'square', 0.08);
    },
    weed() {
      noise(0, 0.12, 0.16, 700);
      tone(140, 0.02, 0.1, 'triangle', 0.16);
    },
    error() {
      tone(130, 0, 0.16, 'sawtooth', 0.1);
    },
    day() {
      tone(440, 0, 0.14, 'sine', 0.14);
      tone(554, 0.12, 0.2, 'sine', 0.14);
    },
    rain() {
      noise(0, 0.5, 0.07, 900);
    },
    festival() {
      [523, 659, 784, 1047].forEach((freq, i) => tone(freq, i * 0.11, 0.22, 'triangle', 0.18));
    },
  };
}
