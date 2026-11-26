// Sound, synthesised live with WebAudio: no audio files, nothing to load.
// A jump chirp, a pickup ding that climbs with the combo, a hit thud, a dash
// whoosh, a gobble, a caught sting and a win fanfare, over a quiet bass walk
// while the turkey runs. The context starts on the first gesture.

export function createAudio() {
  let context = null;
  let master = null;
  let musicTimer = null;
  let musicStep = 0;
  let enabled = true;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return context;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, when, length, type, volume, slideTo) {
    if (!context || !enabled) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, context.currentTime + when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + when + length);
    gain.gain.setValueAtTime(0, context.currentTime + when);
    gain.gain.linearRampToValueAtTime(volume, context.currentTime + when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + when + length);
    osc.connect(gain);
    gain.connect(master);
    osc.start(context.currentTime + when);
    osc.stop(context.currentTime + when + length + 0.05);
  }

  function noise(when, length, volume, lowpass) {
    if (!context || !enabled) return;
    const size = Math.floor(context.sampleRate * length);
    const buffer = context.createBuffer(1, size, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, context.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + when + length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(context.currentTime + when);
  }

  const BASS = [110, 0, 130.8, 0, 98, 0, 146.8, 0, 110, 0, 130.8, 0, 164.8, 146.8, 130.8, 98];

  function startMusic() {
    if (!context || musicTimer !== null) return;
    musicStep = 0;
    musicTimer = window.setInterval(() => {
      if (!context || !enabled) return;
      const note = BASS[musicStep % BASS.length];
      musicStep += 1;
      if (note > 0) tone(note, 0, 0.22, 'triangle', 0.1);
    }, 170);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    unlock() {
      ensure();
    },
    jump() {
      ensure();
      tone(280, 0, 0.16, 'square', 0.12, 620);
    },
    pickup(combo) {
      ensure();
      const base = 660 + Math.min(combo, 12) * 40;
      tone(base, 0, 0.09, 'sine', 0.16);
      tone(base * 1.5, 0.06, 0.12, 'sine', 0.14);
    },
    golden() {
      ensure();
      tone(880, 0, 0.1, 'sine', 0.16);
      tone(1174, 0.08, 0.1, 'sine', 0.16);
      tone(1568, 0.16, 0.18, 'sine', 0.14);
    },
    hit() {
      ensure();
      tone(160, 0, 0.22, 'sawtooth', 0.2, 60);
      noise(0, 0.18, 0.22, 900);
    },
    dash() {
      ensure();
      noise(0, 0.3, 0.16, 2400);
    },
    hide() {
      ensure();
      tone(520, 0, 0.1, 'sine', 0.12, 340);
      tone(340, 0.1, 0.14, 'sine', 0.1, 520);
    },
    gobble() {
      ensure();
      tone(300, 0, 0.09, 'square', 0.14, 180);
      tone(300, 0.12, 0.09, 'square', 0.14, 180);
      tone(420, 0.24, 0.16, 'square', 0.14, 240);
    },
    caught() {
      ensure();
      tone(392, 0, 0.18, 'sawtooth', 0.16);
      tone(311, 0.18, 0.18, 'sawtooth', 0.16);
      tone(233, 0.36, 0.4, 'sawtooth', 0.16);
    },
    escaped() {
      ensure();
      [523, 659, 784, 1046].forEach((freq, index) => tone(freq, index * 0.13, 0.22, 'triangle', 0.18));
    },
    startMusic,
    stopMusic,
    toggle() {
      enabled = !enabled;
      if (!enabled) stopMusic();
      return enabled;
    },
  };
}
