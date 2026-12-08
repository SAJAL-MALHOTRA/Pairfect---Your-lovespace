"use client";

// Shared Web Audio Context
let sharedAudioCtx: AudioContext | null = null;
let radioMuted = false;
export function setRadioMuted(muted: boolean) { radioMuted = muted; }

export function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined" || radioMuted) return null;
  try {
    if (!sharedAudioCtx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        sharedAudioCtx = new AudioCtx();
      }
    }
    if (sharedAudioCtx && sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Realistic vintage FM static swoosh sound when turning between frequencies
 */
export function playStaticNoise(durationSec = 0.22, volume = 0.12) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const sampleRate = ctx.sampleRate;
    const bufferSize = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const output = buffer.getChannelData(0);

    // Generate white noise with random grain
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * 0.5;
    }

    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = buffer;

    // Bandpass filter to sound like an old transistor radio tuner
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(1.8, now);

    // Gain envelope with rapid attack and smooth exponential decay
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.001, now);
    gainNode.gain.linearRampToValueAtTime(volume, now + 0.03);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    whiteNoise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);

    whiteNoise.start(now);
    whiteNoise.stop(now + durationSec);
  } catch (err) {
    console.debug("Audio FX playStaticNoise error:", err);
  }
}

/**
 * Tactile mechanical radio push-button click
 */
export function playRadioClick() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.04);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.04);
  } catch (err) {
    console.debug("Audio FX playRadioClick error:", err);
  }
}

/**
 * Gentle melodic chime when tuning locks onto a loved one's whisper
 */
export function playStationLockChime() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [587.33, 880.0]; // D5, A5 warm bell harmonic

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);

      gain.gain.setValueAtTime(0.001, now + idx * 0.06);
      gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.36);
    });
  } catch (err) {
    console.debug("Audio FX playStationLockChime error:", err);
  }
}

/**
 * Expressive acoustic analog radio synthesizer playback fallback
 * Used when voice file link has expired, is blocked by codecs, or offline.
 * Plays a warm, soothing chord sequence in sync with the progress bar.
 */
export function playSynthesizedWhisper(
  durationSec = 2.5,
  onProgress?: (progressSec: number) => void,
  onEnd?: () => void
): () => void {
  const ctx = getAudioContext();
  if (!ctx) {
    if (onEnd) onEnd();
    return () => {};
  }

  const safeDuration = Math.max(1, durationSec);
  const now = ctx.currentTime;
  const chordFrequencies = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99]; // C4, E4, G4, C5, E5, G5
  const totalNotes = Math.max(3, Math.floor(safeDuration * 2.2));
  const step = safeDuration / totalNotes;

  const activeNodes: OscillatorNode[] = [];
  let isStopped = false;

  for (let i = 0; i < totalNotes; i++) {
    const noteTime = now + i * step;
    const noteFreq = chordFrequencies[i % chordFrequencies.length];

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      // Soft musical bell-like acoustic tone
      osc.type = i % 2 === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(noteFreq, noteTime);

      gain.gain.setValueAtTime(0.001, noteTime);
      gain.gain.linearRampToValueAtTime(0.12, noteTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, noteTime + step * 0.94);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(noteTime);
      osc.stop(noteTime + step);
      activeNodes.push(osc);
    } catch {
      // ignore
    }
  }

  const startTime = Date.now();
  const interval = setInterval(() => {
    if (isStopped) {
      clearInterval(interval);
      return;
    }
    const elapsed = (Date.now() - startTime) / 1000;
    if (elapsed >= safeDuration) {
      clearInterval(interval);
      if (onProgress) onProgress(safeDuration);
      if (onEnd) onEnd();
    } else {
      if (onProgress) onProgress(elapsed);
    }
  }, 100);

  return () => {
    isStopped = true;
    clearInterval(interval);
    activeNodes.forEach((node) => {
      try {
        node.stop();
        node.disconnect();
      } catch {}
    });
  };
}
