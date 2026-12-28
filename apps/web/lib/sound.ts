"use client";

// Tones are synthesized with the Web Audio API instead of shipping audio
// files, so there's nothing to host or lazy-load before the very first
// notification can play.
let audioCtx: AudioContext | null = null;

function getContext() {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
}

function beep(ctx: AudioContext, frequency: number, startAt: number, duration: number, volume = 0.25) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0, startAt);
  gain.gain.linearRampToValueAtTime(volume, startAt + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

/** A short, upbeat two-note chime for a new message. */
export function playMessageTone() {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  beep(ctx, 880, now, 0.12, 0.2);
  beep(ctx, 1320, now + 0.1, 0.16, 0.2);
}

/** Loops a classic two-tone ring until stop() is called — used for
 * incoming calls, which must never be silent. */
export function startRingtone(): () => void {
  const ctx = getContext();
  if (!ctx) return () => {};
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;

  function ringOnce() {
    if (stopped || !ctx) return;
    const now = ctx.currentTime;
    beep(ctx, 987, now, 0.35, 0.3);
    beep(ctx, 740, now + 0.4, 0.35, 0.3);
    timer = setTimeout(ringOnce, 1600);
  }
  ringOnce();

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
