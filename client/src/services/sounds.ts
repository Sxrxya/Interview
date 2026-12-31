/**
 * Lightweight Web Audio cartoon sound effects for the captain's run-in.
 * Zero audio files needed; fails silently when AudioContext is unavailable or blocked.
 */

let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

function playTone(
  context: AudioContext,
  startTime: number,
  duration: number,
  type: OscillatorType,
  freqStart: number,
  freqEnd: number,
  volume: number,
) {
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 20), startTime + duration);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.015, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(context.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

/** Tiny bouncy cartoon footstep ("pitter-pat"). */
export function playFootstep(stepIndex: number) {
  const context = getContext();
  if (!context) return;
  try {
    const now = context.currentTime;
    const base = stepIndex % 2 === 0 ? 340 : 410;
    playTone(context, now, 0.065, 'triangle', base, base * 1.65, 0.07);
  } catch {
    // Ignore audio errors
  }
}

/** Spring-loaded anticipation zip + soaring leap slide-whistle ("whoop!"). */
export function playLeap() {
  const context = getContext();
  if (!context) return;
  try {
    const now = context.currentTime;
    // Quick coil-down zip then comical upward whistle
    playTone(context, now, 0.14, 'sine', 420, 180, 0.06);
    playTone(context, now + 0.12, 0.34, 'sine', 240, 880, 0.08);
  } catch {
    // Ignore audio errors
  }
}

/** Slapstick plinth thud + wobbly cartoon "BOING!" on landing. */
export function playLandingBoing() {
  const context = getContext();
  if (!context) return;
  try {
    const now = context.currentTime;
    // Soft punchy thud
    playTone(context, now, 0.12, 'sine', 150, 48, 0.18);

    // Classic wobbling spring "boing"
    const osc = context.createOscillator();
    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    const gain = context.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.42);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(18, now + 0.03);
    lfoGain.gain.setValueAtTime(48, now + 0.03);
    lfoGain.gain.exponentialRampToValueAtTime(4, now + 0.55);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, now + 0.03);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

    osc.connect(gain);
    gain.connect(context.destination);

    lfo.start(now + 0.03);
    osc.start(now + 0.03);
    lfo.stop(now + 0.6);
    osc.stop(now + 0.6);
  } catch {
    // Ignore audio errors
  }
}
