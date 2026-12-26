import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Bot,
  Check,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileText,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { StoryEntrance } from './components/StoryEntrance';
import { NokturneFlame } from './components/NokturneFlame';
import { Footer } from './components/Footer';
import { unlockFlameAudio } from './utils/flameSynth';

type AppMode = 'standard' | 'developer';

const RELEASE_URL =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_NOKTURNE_RELEASE_URL ||
  'https://github.com/Lunar-Dev17/LunarBook/releases';

interface ShelfItem {
  id: string;
  name: string;
  size: string;
  tilt: number;
}

const SHELF_SAMPLES: ShelfItem[] = [
  { id: 'notes', name: 'notes.txt', size: '4 KB', tilt: -4 },
  { id: 'shot', name: 'shot.png', size: '312 KB', tilt: 3 },
  { id: 'build', name: 'build.exe', size: '1.8 MB', tilt: -2 },
];

const MS_SETTINGS = [
  { uri: 'ms-settings:network-wifi', label: 'Wi-Fi' },
  { uri: 'ms-settings:bluetooth', label: 'Bluetooth' },
  { uri: 'ms-settings:nightlight', label: 'Night Light' },
  { uri: 'ms-settings:notifications', label: 'Mute Notifs' },
  { uri: 'ms-settings:powersleep', label: 'Power' },
  { uri: 'ms-settings:startupapps', label: 'Autostart' },
];

const RIM_SWATCHES = [
  { id: 'ghost', label: 'Ghost 8%', value: 'rgba(255, 255, 255, 0.08)', dot: 'bg-white/20' },
  { id: 'obsidian', label: 'Obsidian 16%', value: 'rgba(255, 255, 255, 0.16)', dot: 'bg-white/40' },
  { id: 'silver', label: 'Silver 28%', value: 'rgba(255, 255, 255, 0.28)', dot: 'bg-white/65' },
  { id: 'chalk', label: 'Chalk 45%', value: 'rgba(255, 255, 255, 0.45)', dot: 'bg-white/90' },
];

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [introKey, setIntroKey] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mode, setMode] = useState<AppMode>('standard');
  const [flamePulseKey, setFlamePulseKey] = useState(0);

  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  const [agentRunCount, setAgentRunCount] = useState(0);
  const [agentLog, setAgentLog] = useState('claude-code · tsc + vite build passed');

  const [stashedIds, setStashedIds] = useState<string[]>([]);
  const [shelfHover, setShelfHover] = useState(false);
  const shelfRef = useRef<HTMLDivElement | null>(null);

  const [copiedUri, setCopiedUri] = useState<string | null>(null);
  const [activeRim, setActiveRim] = useState('obsidian');

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const handleCompleteIntro = useCallback(() => {
    setShowIntro(false);
  }, []);

  const handleReplayIntro = useCallback(() => {
    unlockFlameAudio();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setIntroKey((k) => k + 1);
    setShowIntro(true);
  }, []);

  useEffect(() => {
    const unlock = () => unlockFlameAudio();
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const handleModeSwitch = (nextMode: AppMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setFlamePulseKey((k) => k + 1);
  };

  const triggerAgentPulse = () => {
    const events = [
      'claude-code · tsc + vite build passed',
      'codex-cli · 14 tests green in 1.2s',
      'mcp-watcher · local schema synced',
    ];
    setAgentRunCount((c) => c + 1);
    setAgentLog(events[(agentRunCount + 1) % events.length]);
    setFlamePulseKey((k) => k + 1);
  };

  const handleSelectRim = (swatch: (typeof RIM_SWATCHES)[number]) => {
    setActiveRim(swatch.id);
    document.documentElement.style.setProperty('--nokturne-rim', swatch.value);
  };

  const handleCopyUri = (uri: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(uri).catch(() => {});
    }
    setCopiedUri(uri);
    window.setTimeout(() => {
      setCopiedUri((curr) => (curr === uri ? null : curr));
    }, 1300);
  };

  const isInShelf = (clientX: number, clientY: number) => {
    const el = shelfRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const pad = 28;
    return (
      clientX >= rect.left - pad &&
      clientX <= rect.right + pad &&
      clientY >= rect.top - pad &&
      clientY <= rect.bottom + pad
    );
  };

  const stashChip = (id: string) => {
    setStashedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setFlamePulseKey((k) => k + 1);
  };

  return (
    <LayoutGroup>
      <div className="relative min-h-screen bg-[#08080c] text-zinc-100">
        <div aria-hidden className="obsidian-dots pointer-events-none fixed inset-0 z-0" />
        <div aria-hidden className="obsidian-grain pointer-events-none fixed inset-0 z-40" />

        <AnimatePresence>
          {showIntro && (
            <StoryEntrance
              key={introKey}
              soundEnabled={soundEnabled}
              onComplete={handleCompleteIntro}
            />
          )}
        </AnimatePresence>

        <header className="relative z-10 mx-auto flex max-w-5xl items-center justify-between px-6 pt-7 pb-4">
          <div className="flex items-center gap-2.5">
            <NokturneFlame size="sm" soundEnabled={soundEnabled} />
            <span className="text-sm font-semibold tracking-tight text-white">Nokturne</span>
            <span className="rounded border rim-border bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
              v1.0.0
            </span>
          </div>

          <div className="flex items-center gap-4 font-mono text-xs text-zinc-400">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) unlockFlameAudio();
              }}
              aria-label={soundEnabled ? 'Mute flame sound' : 'Unmute flame sound'}
              className="inline-flex items-center gap-1.5 rounded-full border rim-border bg-white/[0.02] px-2.5 py-1 text-[11px] text-zinc-300 transition hover:text-white"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sound on</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-zinc-500" />
                  <span className="hidden sm:inline text-zinc-500">Sound off</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReplayIntro}
              className="hidden sm:inline transition hover:text-white"
            >
              Replay intro
            </button>
            <a
              href={RELEASE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border rim-border bg-white/[0.04] px-3 py-1 text-zinc-100 transition hover:bg-white/[0.09]"
            >
              <Download className="h-3 w-3" />
              <span>Download (.exe)</span>
            </a>
          </div>
        </header>

        <main className="relative z-10 mx-auto max-w-5xl px-6 pt-10 pb-20 space-y-16">
          <section className="grid grid-cols-1 items-center gap-10 md:grid-cols-12">
            <div className="md:col-span-8">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
                Windows 10 &amp; 11 · Top-Edge Utility
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-white sm:text-6xl lg:leading-[1.02]">
                A quiet obsidian flame at the top of your screen.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
                Nokturne lives in a single hairline rim above your windows—holding a focus timer, system pulse, file shelf, and developer agent signals without getting in the way.
              </p>

              <div className="mt-7 flex flex-col items-start gap-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={RELEASE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 font-mono text-xs font-medium text-[#08080c] transition hover:bg-zinc-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download (.exe)</span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
                  </a>

                  <span className="rounded-full border rim-border bg-white/[0.02] px-3 py-1.5 font-mono text-[11px] text-zinc-400">
                    v1.0.0 · Windows 10/11
                  </span>
                </div>

                <p className="font-mono text-[11px] text-zinc-500">
                  Links to GitHub Releases (no binary is bundled in /website; if a release isn&apos;t published yet, build locally with{' '}
                  <code className="text-zinc-300">npm run dist</code>).
                </p>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center md:col-span-4">
              <div className="relative flex h-36 w-36 items-center justify-center rounded-full border rim-border bg-white/[0.02] shadow-[0_0_50px_rgba(255,255,255,0.04)]">
                {!showIntro && (
                  <NokturneFlame
                    size="xl"
                    layoutId="nokturne-flame"
                    interactive
                    draggable
                    soundEnabled={soundEnabled}
                    pulseKey={flamePulseKey}
                    mood={mode === 'developer' ? 'agent' : 'active'}
                  />
                )}
              </div>
              <span className="mt-3 font-mono text-[11px] text-zinc-500">
                pull · rapid-click · shake cursor
              </span>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 border-t rim-border pt-12 md:grid-cols-12">
            <div className="md:col-span-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
                01 / Focus &amp; Mode
              </p>
              <h2 className="mt-2 text-2xl font-medium tracking-tight text-white">
                Timer &amp; Agent Switch
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Run a background Pomodoro or flip to Developer mode to test agent completion pulses on the flame.
              </p>
            </div>

            <div className="flex flex-col gap-4 md:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border rim-border bg-white/[0.02] px-5 py-4">
                <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-white">
                  {formatTime(secondsLeft)}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-mono text-xs font-medium text-[#08080c] transition hover:bg-zinc-200"
                  >
                    {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {timerRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSecondsLeft((s) => s + 5 * 60)}
                    className="inline-flex items-center gap-1 rounded-full border rim-border px-3 py-1.5 font-mono text-xs text-zinc-200 transition hover:bg-white/[0.06]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    5m
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setSecondsLeft(25 * 60);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border rim-border px-3 py-1.5 font-mono text-xs text-zinc-400 transition hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border rim-border bg-white/[0.02] px-5 py-3.5">
                <div className="inline-flex items-center rounded-full border rim-border p-0.5 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('standard')}
                    className={`rounded-full px-3 py-1 transition ${
                      mode === 'standard'
                        ? 'bg-white text-[#08080c] font-medium'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('developer')}
                    className={`rounded-full px-3 py-1 transition ${
                      mode === 'developer'
                        ? 'bg-white text-[#08080c] font-medium'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Developer
                  </button>
                </div>

                {mode === 'developer' ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-300">
                      <Bot className="h-3.5 w-3.5 text-zinc-400" />
                      {agentLog}
                    </span>
                    <button
                      type="button"
                      onClick={triggerAgentPulse}
                      className="inline-flex items-center gap-1.5 rounded-full border rim-border bg-white/[0.07] px-3 py-1 font-mono text-xs text-white transition hover:bg-white/[0.14]"
                    >
                      <Sparkles className="h-3 w-3" />
                      Test pulse
                    </button>
                  </div>
                ) : (
                  <span className="font-mono text-xs text-zinc-500">
                    Standard mode · flip to Developer to test agent pulses
                  </span>
                )}
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 border-t rim-border pt-12 md:grid-cols-12">
            <div className="md:col-span-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
                02 / Drag-and-Drop Shelf
              </p>
              <h2 className="mt-2 text-2xl font-medium tracking-tight text-white">
                Flick chips to stash
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Drag any loose file chip into the shelf row—or tap to toss it in—then clear with one click.
              </p>
            </div>

            <div className="space-y-4 md:col-span-8">
              <div className="flex min-h-[48px] flex-wrap items-center gap-3">
                <AnimatePresence>
                  {SHELF_SAMPLES.filter((item) => !stashedIds.includes(item.id)).map((item) => {
                    const Icon = item.name.endsWith('.png')
                      ? FileImage
                      : item.name.endsWith('.exe')
                        ? FileCode2
                        : FileText;
                    return (
                      <motion.div
                        key={item.id}
                        drag
                        dragSnapToOrigin
                        dragElastic={0.8}
                        dragTransition={{ bounceStiffness: 380, bounceDamping: 22 }}
                        initial={{ rotate: item.tilt, opacity: 0, scale: 0.9 }}
                        animate={{ rotate: item.tilt, opacity: 1, scale: 1 }}
                        exit={{ scale: 0.5, opacity: 0 }}
                        whileHover={{ scale: 1.05, rotate: 0 }}
                        whileDrag={{ scale: 1.08, rotate: 0, zIndex: 30 }}
                        onDrag={(_, info) => setShelfHover(isInShelf(info.point.x, info.point.y))}
                        onDragEnd={(_, info) => {
                          setShelfHover(false);
                          if (isInShelf(info.point.x, info.point.y) || info.offset.y > 36) {
                            stashChip(item.id);
                          }
                        }}
                        onClick={() => stashChip(item.id)}
                        className="inline-flex cursor-grab active:cursor-grabbing select-none touch-none items-center gap-2 rounded-full border rim-border bg-[#0d0d14] px-3.5 py-1.5 font-mono text-xs text-zinc-200 shadow-lg hover:text-white"
                      >
                        <Icon className="h-3.5 w-3.5 text-zinc-400" />
                        <span>{item.name}</span>
                        <span className="text-[10px] text-zinc-500">{item.size}</span>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>

              <div
                ref={shelfRef}
                className={`flex min-h-[58px] items-center justify-between gap-3 rounded-2xl border border-dashed px-4 py-3 transition ${
                  shelfHover
                    ? 'border-white/70 bg-white/[0.08]'
                    : 'rim-border bg-white/[0.015]'
                }`}
              >
                {stashedIds.length === 0 ? (
                  <span className="font-mono text-xs text-zinc-500">
                    {shelfHover ? 'Drop to stash' : 'Shelf empty · drag or click a chip above'}
                  </span>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {stashedIds.map((id) => {
                      const item = SHELF_SAMPLES.find((s) => s.id === id);
                      if (!item) return null;
                      return (
                        <motion.span
                          key={item.id}
                          layout
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                          className="inline-flex items-center gap-1.5 rounded-full border rim-border bg-white/[0.07] px-3 py-1 font-mono text-xs text-white"
                        >
                          {item.name}
                        </motion.span>
                      );
                    })}
                  </div>
                )}

                {stashedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setStashedIds([])}
                    className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-zinc-400 transition hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 border-t rim-border pt-12 md:grid-cols-12">
            <div className="md:col-span-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
                03 / Loadout &amp; Rim
              </p>
              <h2 className="mt-2 text-2xl font-medium tracking-tight text-white">
                Deep-links &amp; Rim Light
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Native{' '}
                <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-xs text-zinc-200">
                  ms-settings:
                </code>{' '}
                shortcuts without UAC elevation, plus live hairline rim tuning.
              </p>
            </div>

            <div className="space-y-5 md:col-span-8">
              <div className="flex flex-wrap gap-2">
                {MS_SETTINGS.map((item) => {
                  const isCopied = copiedUri === item.uri;
                  return (
                    <button
                      key={item.uri}
                      type="button"
                      onClick={() => handleCopyUri(item.uri)}
                      className="inline-flex items-center gap-2 rounded-full border rim-border bg-white/[0.02] px-3.5 py-1.5 font-mono text-xs text-zinc-300 transition hover:bg-white/[0.07] hover:text-white"
                    >
                      <span className="text-zinc-500">{item.label}</span>
                      <span>{item.uri}</span>
                      {isCopied ? (
                        <Check className="h-3 w-3 text-white" />
                      ) : (
                        <Copy className="h-3 w-3 text-zinc-500" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 mr-1">
                  Rim:
                </span>
                {RIM_SWATCHES.map((swatch) => {
                  const isActive = activeRim === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => handleSelectRim(swatch)}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] transition ${
                        isActive
                          ? 'border-white/50 bg-white/[0.09] text-white'
                          : 'rim-border bg-white/[0.02] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${swatch.dot}`} />
                      <span>{swatch.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </main>

        <Footer onReplayIntro={handleReplayIntro} />
      </div>
    </LayoutGroup>
  );
}

export default App;
