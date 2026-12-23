let sharedWallAudioCtx: AudioContext | null = null;

export type WallSoundType = "snap" | "peel" | "pop" | "chime";

/**
 * Subtle tactile Web Audio foley for the Shared Wall (magnetic clacks, paper peel, warm chime).
 * Reuses a single AudioContext and silently no-ops when muted or blocked by autoplay policy.
 */
export function playWallSound(type: WallSoundType, enabled = true): void {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!sharedWallAudioCtx || sharedWallAudioCtx.state === "closed") {
      sharedWallAudioCtx = new AudioCtx();
    }
    const ctx = sharedWallAudioCtx;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "snap") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.055);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === "peel") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(270, now);
      osc.frequency.linearRampToValueAtTime(395, now + 0.075);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === "pop") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(310, now + 0.07);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.075);
    } else {
      // Gentle whimsical two-note chime for Tidy / Scatter
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.07); // E5
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    }
  } catch {
    // Ignore autoplay/audio restrictions gracefully
  }
}
