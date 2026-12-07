/**
 * A camera shutter, synthesized on the fly.
 *
 * No audio asset is needed: a very short burst of filtered noise reads as a
 * mechanical click. The AudioContext is created lazily on the first play so
 * browsers that block audio before a gesture stay happy, and re-used after.
 */

let context: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;

  if (!context || context.state === "closed") context = new Ctor();
  if (context.state === "suspended") void context.resume();
  return context;
}

function getNoise(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;

  const length = Math.floor(ctx.sampleRate * 0.09);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    // Exponentially decaying white noise gives the "clack".
    const decay = Math.pow(1 - i / length, 3);
    data[i] = (Math.random() * 2 - 1) * decay;
  }

  noiseBuffer = buffer;
  return buffer;
}

/** Play one shutter click. Safe to call from anywhere; never throws. */
export function playShutter() {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const noise = ctx.createBufferSource();
  noise.buffer = getNoise(ctx);

  // A band-pass keeps the click bright rather than a low thud.
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 2600;
  band.Q.value = 0.9;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0001, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.35, now + 0.004);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

  // A tiny pitched body underneath gives it weight on small phone speakers.
  const thump = ctx.createOscillator();
  thump.type = "triangle";
  thump.frequency.setValueAtTime(320, now);
  thump.frequency.exponentialRampToValueAtTime(120, now + 0.07);

  const thumpGain = ctx.createGain();
  thumpGain.gain.setValueAtTime(0.0001, now);
  thumpGain.gain.exponentialRampToValueAtTime(0.18, now + 0.005);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

  noise.connect(band).connect(noiseGain).connect(ctx.destination);
  thump.connect(thumpGain).connect(ctx.destination);

  noise.start(now);
  noise.stop(now + 0.1);
  thump.start(now);
  thump.stop(now + 0.09);
}

/** Warm the audio pipeline from a user gesture so the first click is instant. */
export function primeShutter() {
  getContext();
}
