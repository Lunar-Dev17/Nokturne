let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function unlockFlameAudio(): void {
  getAudioContext();
}

function canPlay(soundEnabled: boolean): AudioContext | null {
  if (!soundEnabled) return null;
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return null;
  return ctx;
}

export function playGreetingChirp(soundEnabled: boolean): void {
  const ctx = canPlay(soundEnabled);
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [
    { freq: 587.33, start: 0, dur: 0.11 },
    { freq: 880.0, start: 0.11, dur: 0.16 },
  ];

  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(note.freq, now + note.start);
    osc.frequency.exponentialRampToValueAtTime(note.freq * 1.03, now + note.start + note.dur);

    gain.gain.setValueAtTime(0.0001, now + note.start);
    gain.gain.linearRampToValueAtTime(0.055, now + note.start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + note.start);
    osc.stop(now + note.start + note.dur + 0.02);
  }
}

export function playPetChirp(soundEnabled: boolean): void {
  const ctx = canPlay(soundEnabled);
  if (!ctx) return;

  const now = ctx.currentTime;
  const base = 860 + Math.random() * 240;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.045);
  osc.frequency.exponentialRampToValueAtTime(base * 1.06, now + 0.09);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.032, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.11);
}

export function playBoop(soundEnabled: boolean): void {
  const ctx = canPlay(soundEnabled);
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(320, now);
  osc.frequency.exponentialRampToValueAtTime(560, now + 0.055);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.065, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}

export function playZipSnap(soundEnabled: boolean): void {
  const ctx = canPlay(soundEnabled);
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.15);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.06, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}
