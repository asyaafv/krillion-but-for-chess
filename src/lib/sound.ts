/**
 * Tiny Web Audio synth: every sound is generated, no audio files (nothing to license or load).
 *
 * iOS only lets audio start inside a user gesture, so the AudioContext is created/resumed
 * lazily: call `installAudioUnlock()` once at startup and the first tap/click/key unlocks it.
 * Before that, `playSound` is a silent no-op. Everything is wrapped so a browser without Web
 * Audio (or one that throws) never breaks the game.
 */

export type SoundName = 'move' | 'capture' | 'correct' | 'wrong' | 'win' | 'lose';

type AudioContextCtor = typeof AudioContext;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

const MASTER_VOLUME = 0.5;

export function setMuted(value: boolean): void {
  muted = value;
}

export function isMuted(): boolean {
  return muted;
}

function getCtor(): AudioContextCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext;
}

/**
 * Creates (or resumes) the AudioContext. Must run inside a user gesture on iOS.
 * Returns true when audio is ready to play.
 */
export function unlockAudio(): boolean {
  try {
    if (!ctx) {
      const Ctor = getCtor();
      if (!Ctor) return false;
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = MASTER_VOLUME;
      master.connect(ctx.destination);
      // Older iOS needs a sound started inside the gesture to fully unlock: play 1 silent sample.
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return true;
  } catch {
    return false;
  }
}

let unlockInstalled = false;

/** Unlocks audio on the first pointer/key/touch gesture. Safe to call more than once. */
export function installAudioUnlock(target: EventTarget = window): void {
  if (unlockInstalled || typeof window === 'undefined') return;
  unlockInstalled = true;
  const events = ['pointerdown', 'touchend', 'keydown'] as const;
  const handler = () => {
    if (unlockAudio() && ctx?.state !== 'suspended') {
      for (const e of events) target.removeEventListener(e, handler, true);
    }
  };
  for (const e of events) target.addEventListener(e, handler, true);
}

// --- synth building blocks -------------------------------------------------------------------

type ToneOptions = {
  freq: number;
  /** Glide to this frequency over the note. */
  freqEnd?: number;
  start?: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  /** Optional low-pass cutoff to soften harsh waveforms. */
  lowpass?: number;
};

function tone(ac: AudioContext, out: AudioNode, o: ToneOptions) {
  const t0 = ac.currentTime + (o.start ?? 0);
  const t1 = t0 + o.duration;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(o.freqEnd, t1);
  // Quick attack, exponential decay: a soft "pluck" without clicks.
  const peak = o.volume ?? 0.3;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t1);
  let node: AudioNode = osc;
  if (o.lowpass) {
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = o.lowpass;
    osc.connect(filter);
    node = filter;
  }
  node.connect(gain);
  gain.connect(out);
  osc.start(t0);
  osc.stop(t1 + 0.02);
}

function noise(ac: AudioContext, out: AudioNode, duration: number, freq: number, volume: number) {
  const t0 = ac.currentTime;
  const length = Math.max(1, Math.floor(ac.sampleRate * duration));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ac.createBufferSource();
  source.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const gain = ac.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  source.start(t0);
}

// Note frequencies (Hz).
const C4 = 261.63,
  E4 = 329.63,
  G4 = 392.0,
  C5 = 523.25,
  E5 = 659.25,
  G5 = 783.99,
  C6 = 1046.5,
  E6 = 1318.51;

const SOUNDS: Record<SoundName, (ac: AudioContext, out: AudioNode) => void> = {
  // Wooden "tock" of a piece landing.
  move: (ac, out) => {
    tone(ac, out, { freq: 620, freqEnd: 380, duration: 0.07, type: 'triangle', volume: 0.35 });
  },
  // Sharper clack: a noise burst over a low thump.
  capture: (ac, out) => {
    noise(ac, out, 0.09, 2200, 0.5);
    tone(ac, out, { freq: 220, freqEnd: 120, duration: 0.11, type: 'sine', volume: 0.4 });
  },
  // Bright two-note chime.
  correct: (ac, out) => {
    tone(ac, out, { freq: C6, duration: 0.18, volume: 0.25 });
    tone(ac, out, { freq: E6, start: 0.08, duration: 0.3, volume: 0.25 });
  },
  // Low, soft buzz (filtered so it isn't harsh).
  wrong: (ac, out) => {
    tone(ac, out, {
      freq: 160,
      freqEnd: 105,
      duration: 0.28,
      type: 'sawtooth',
      volume: 0.3,
      lowpass: 900,
    });
  },
  // Rising arpeggio ending on a bright chord.
  win: (ac, out) => {
    [C5, E5, G5].forEach((freq, i) =>
      tone(ac, out, { freq, start: i * 0.1, duration: 0.18, type: 'triangle', volume: 0.25 }),
    );
    [C5, E5, G5, C6].forEach((freq) =>
      tone(ac, out, { freq, start: 0.32, duration: 0.7, type: 'triangle', volume: 0.16 }),
    );
  },
  // Gentle descending phrase: calm, not punishing.
  lose: (ac, out) => {
    [G4, E4, C4].forEach((freq, i) =>
      tone(ac, out, {
        freq,
        start: i * 0.18,
        duration: i === 2 ? 0.6 : 0.22,
        type: 'triangle',
        volume: 0.22,
      }),
    );
  },
};

/** Plays a sound effect. No-op when muted, before audio is unlocked, or without Web Audio. */
export function playSound(name: SoundName): void {
  if (muted) return;
  try {
    if (!ctx || !master) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    SOUNDS[name](ctx, master);
  } catch {
    // Never let audio break the game.
  }
}

/**
 * Vibrates the device where supported (Android Chrome). iOS Safari has no Vibration API, so
 * this is a no-op there. Returns whether a vibration was requested.
 */
export function vibrate(pattern: number | number[]): boolean {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

/** Tests only: forget the AudioContext and listeners state. */
export function __resetSoundForTests(): void {
  ctx = null;
  master = null;
  muted = false;
  unlockInstalled = false;
}
