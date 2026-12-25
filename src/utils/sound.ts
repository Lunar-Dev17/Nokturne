let audioCtx: AudioContext | null = null;
let soundEnabled = true;

export function setSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
}

export function isSoundEnabled() {
  return soundEnabled;
}

function getContext(): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') return null;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
    return null;
  }
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freqStart: number, freqEnd: number, durationSec: number, gainPeak = 0.03) {
  const ctx = getContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  } catch {
    // ignore audio errors
  }
}

export function playTick() {
  playTone(680, 520, 0.045, 0.025);
}

export function playExpand() {
  playTone(360, 580, 0.08, 0.03);
}

export function playCollapse() {
  playTone(520, 320, 0.075, 0.025);
}

export function playToast() {
  playTone(540, 760, 0.09, 0.028);
}

export function playRecordStart() {
  playTone(420, 660, 0.09, 0.03);
}

export function playPastePop() {
  playTone(580, 860, 0.065, 0.03);
}

export function playDropPop() {
  playTone(460, 780, 0.08, 0.028);
}

export function playTimerDone() {
  playTone(660, 660, 0.09, 0.03);
  setTimeout(() => playTone(880, 880, 0.12, 0.03), 115);
}

export function playSpin() {
  playTone(520, 920, 0.11, 0.025);
}
