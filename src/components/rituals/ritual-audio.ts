type Material = "wax" | "paper" | "cork" | "glass";

let audio: AudioContext | undefined;
let noise: AudioBuffer | undefined;

const sounds = {
  wax: { length: 0.085, band: 2800, gain: 0.22 },
  paper: { length: 0.19, band: 1250, gain: 0.12 },
  cork: { length: 0.105, band: 420, gain: 0.19 },
  glass: { length: 0.23, band: 3100, gain: 0.045 },
};

/** A sound score can only be obtained from a local interaction. Each score belongs to one gesture. */
export function beginMaterialSound(): (material: Material) => void {
  try {
    audio ??= new AudioContext();
    const context = audio;
    if (context.state === "suspended") void context.resume().catch(() => {});
    if (!noise) {
      noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.3), context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }

    const buffer = noise;
    const started = performance.now();
    return (material) => {
      if (context.state !== "running" || document.hidden || performance.now() - started > 6000) return;
      const { length, band, gain } = sounds[material];
      const time = context.currentTime;
      const volume = context.createGain();
      volume.gain.setValueAtTime(0.001, time);
      volume.gain.exponentialRampToValueAtTime(gain, time + 0.006);
      volume.gain.exponentialRampToValueAtTime(0.001, time + length);
      volume.connect(context.destination);

      const texture = context.createBufferSource();
      texture.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = band;
      filter.Q.value = material === "wax" ? 0.7 : 1.2;
      texture.connect(filter).connect(volume);
      texture.start(time, Math.random() * 0.06);
      texture.stop(time + length);

      if (material === "cork" || material === "glass") {
        const tone = context.createOscillator();
        tone.frequency.setValueAtTime(material === "glass" ? 1900 : 240, time);
        tone.frequency.exponentialRampToValueAtTime(material === "glass" ? 1870 : 80, time + length);
        const resonance = context.createGain();
        resonance.gain.value = material === "glass" ? 0.55 : 0.3;
        tone.connect(resonance).connect(volume);
        tone.start(time);
        tone.stop(time + length);
      }
    };
  } catch {
    return () => {};
  }
}
